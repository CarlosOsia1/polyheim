import * as THREE from 'three';
import { hexToRGB, SEASON_STRENGTH, type RGB } from '@polyheim/atmosphere';
import { CHUNK_SIZE } from '@polyheim/terrain';
import { detailFade, uDetailFadeStart, uDetailFadeEnd } from '../lod';
import type { FloatNode } from '../scatter/nodeTypes';
import { bakeFoliageTint, bakeRockTint, createFoliageMaterial, createRockMaterial } from '../scatter/scatterMaterial';
import { type ScatterItem } from './scatterPlacement';
import { genPool } from './genPool';
import { SPECIES, type SpeciesDef } from './scatterSpecies';

/**
 * ScatterManager (S4.2-H4 · reescrito S5 a STREAMING INCREMENTAL, «como Minecraft») — el BOSQUE del mundo
 * entero con fade estilo Distant Horizons. Siembra árboles/rocas por bioma alrededor del jugador; cada
 * especie es UN pool de InstancedMesh (1 draw call) y cada instancia se desvanece por distancia EN GPU.
 *
 * POR QUÉ INCREMENTAL (la causa raíz del último parpadeo, D112): la versión anterior RE-HORNEABA el bosque
 * ENTERO (los ~81 chunks cacheados: miles de matrices + hashes + re-subida del buffer completo) en CADA
 * cruce de chunk (64 m) → un hitch de varios ms cada 64 m = «salto casi invisible cada 50-100 m». Minecraft
 * NUNCA hace eso: construye la malla de cada chunk UNA vez y no la toca mientras caminas por chunks cargados.
 * Aquí igual: cada chunk escribe sus instancias en un RANGO DE SLOTS propio (sub-asignador free-list) UNA vez
 * al cargar; al descargar, esos slots se DEGENERAN (escala 0 → cero fragmentos) y el rango vuelve a la lista
 * libre. Solo el chunk que entra/sale se escribe, con SUBIDA PARCIAL a GPU (`addUpdateRange`) → caminar por
 * chunks ya cargados no toca la GPU. Sin hitch, sin parpadeo.
 *
 * SIEMBRA SOBRE LA GRILLA FIJA DE 64 m (= CHUNK_SIZE): un punto lo siembra SIEMPRE el mismo chunk con la
 * MISMA semilla global → posiciones INVARIANTES a dónde esté el jugador. Streaming por radio con histéresis;
 * los árboles entran/salen ya INVISIBLES (más allá del fade) → sin pop.
 *
 * COLOR = el modelo del BOSQUE DEL CLARO: la copa parte del color de la ESTACIÓN, variado POR ÁRBOL en OKLCH
 * (DataTexture, muestreada por instanceIndex) + sesgo por especie. Se hornea UNA vez al cargar el chunk (ya
 * no cada cruce → el trig de OKLCH deja de ser un costo recurrente); se re-hornea todo solo al cambiar la
 * estación (raro). Las rocas parten de su piedra mezclada con el suelo de la estación.
 */

/**
 * Capacidad por pool (D151 — fix del bug de árboles invisibles-pero-sólidos): la COTA DURA de
 * instancias simultáneas de UNA especie es CHUNK_CELLS (64: una por celda de 8 m) × máx. chunks
 * cargados (keepRadius=6 → 13²=169) = 10 816. Con CAPACITY por encima de esa cota, `allocRange`
 * NUNCA desborda → el render jamás deja de dibujar lo que la colisión sí conserva (invariante
 * SAGRADO D143: «todos ven lo mismo; los árboles tienen colisión»). Antes 4096 < 10 816 → en
 * alto/ultra sobre bosque denso se caían instancias del InstancedMesh pero la colisión seguía →
 * pared invisible. 12288 = 2048×6 (ver TINT_W/TINT_H): >cota, con margen.
 */
const CAPACITY = 12288;
/** Textura de tinte 2D: ancho SEGURO (≤8192 px, límite de GPUs G4) × alto = capacidad/ancho. El índice
 *  lineal de la instancia mapea row-major a (i%TINT_W, i/TINT_W); el material muestrea con `tintUV`. */
const TINT_W = 2048;
const TINT_H = CAPACITY / TINT_W; // 6
// Umbral de detalle COMPARTIDO con el agua (lod.ts, D137) y GOBERNADO por el jugador (menú Escape, D142):
// el fade va en UNIFORMS vivos (el slider lo mueve sin rebuild) y los RADIOS de streaming se DERIVAN de la
// distancia en cada update (más detalle ⇒ cargar chunks más lejos; a 165 m da el 3/4 histórico).
const FADE_START = uDetailFadeStart as unknown as FloatNode;
const FADE_END = uDetailFadeEnd as unknown as FloatNode;
function loadRadius(): number {
  return Math.min(5, Math.max(3, Math.ceil((detailFade.end + 27) / CHUNK_SIZE)));
}
function keepRadius(): number {
  return loadRadius() + 1;
}
const MAX_BUILDS_PER_UPDATE = 4;

const UP = new THREE.Vector3(0, 1, 0);

/** Un tramo LIBRE de slots dentro de un pool (sub-asignador). Se mantiene ordenado por `start` y coalescido. */
type FreeSpan = { start: number; len: number };

type SpeciesPool = {
  def: SpeciesDef;
  mesh: THREE.InstancedMesh;
  baseRGB: RGB;
  tintTex: THREE.DataTexture;
  tintData: Float32Array;
  originAttr: THREE.InstancedBufferAttribute;
  seedData: Float32Array;
  seedAttr: THREE.InstancedBufferAttribute;
  /** Tramos libres por debajo de `top` (huecos de chunks descargados, reutilizables). */
  free: FreeSpan[];
  /** Marca de agua alta: slots [0, top) están gestionados; = `mesh.count`. */
  top: number;
  /** Instancias VIVAS (no degeneradas) — para observabilidad. */
  live: number;
  overflowed: boolean;
  /** La matriz cambió este frame (carga O descarga) → subir (parcial vía updateRanges). */
  dirtyMatrix: boolean;
  /** origin+seed cambiaron (solo en CARGA) → subir (parcial). La descarga no los toca (slot degenerado). */
  dirtyAttr: boolean;
  /** El color (tintTex) cambió este frame → subir la textura (completa; es pequeña). */
  dirtyTint: boolean;
};

/** Rango de slots que un chunk ocupa dentro de un pool concreto. */
type PoolRange = { pool: number; start: number; len: number };
/** Un chunk cargado: sus items (para re-hornear estación) y los rangos que ocupa por pool. */
type LoadedChunk = { items: ScatterItem[]; ranges: PoolRange[] };

/**
 * Seed ESTABLE por instancia para el dither (D110): hash determinista de la posición-mundo ABSOLUTA →
 * [0, 512). Calculado en fp64 (sin pérdida ni a 1e8 m) → semilla OBJECT-SPACE del Hashed Alpha Testing.
 * Invariante a la coordenada de render y a los rebuilds. La misma posición da siempre el mismo seed.
 */
function stableInstanceSeed(x: number, z: number): number {
  const ix = Math.round(x * 8) | 0; // resolución 0,125 m, envuelto a int32
  const iz = Math.round(z * 8) | 0;
  let h = Math.imul(ix, 0x27d4eb2d) ^ Math.imul(iz, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h ^= h >>> 12;
  return ((h >>> 0) / 0xffffffff) * 512;
}

export class ScatterManager {
  private readonly group = new THREE.Group();
  private readonly pools: SpeciesPool[] = [];
  private readonly poolIndex = new Map<string, number>();
  /** Chunks cargados: key `${cx},${cz}` → items + rangos de slot ocupados. */
  private readonly loaded = new Map<string, LoadedChunk>();
  private seed: number;
  // Estación (rgb sRGB 0..1). Se hornea al cargar el chunk; se re-hornea todo al cambiar de forma perceptible.
  private readonly seasonFoliage: [number, number, number] = [0.22, 0.32, 0.2];
  private readonly seasonGround: [number, number, number] = [0.3, 0.3, 0.3];
  private readonly lastBaked: [number, number, number] = [-1, -1, -1];
  private static readonly REBAKE_EPS = 0.0015;
  // Reutilizables (§7: sin asignar por frame).
  private readonly _m = new THREE.Matrix4();
  private readonly _p = new THREE.Vector3();
  private readonly _q = new THREE.Quaternion();
  private readonly _s = new THREE.Vector3();
  private readonly _byPool: ScatterItem[][] = []; // agrupación temporal de items por pool en loadChunk
  private centerX = 0;
  private centerZ = 0;
  /** Chunks cuya SIEMBRA corre en un worker (D149): no re-despachar mientras llega. */
  private readonly inflight = new Set<string>();
  /** Época de mundo (D149): sube al cambiar la semilla/dispose — invalida siembras en vuelo. */
  private epoch = 0;
  private disposed = false;

  constructor(scene: THREE.Scene, seed: number) {
    this.seed = seed;
    this.group.name = 'scatter';
    SPECIES.forEach((def) => {
      this.poolIndex.set(def.id, this.pools.length);
      this._byPool.push([]);
      this.pools.push(this.createPool(def));
    });
    scene.add(this.group);
  }

  private createPool(def: SpeciesDef): SpeciesPool {
    const geo = def.geometry();
    const originData = new Float32Array(CAPACITY * 3);
    const originAttr = new THREE.InstancedBufferAttribute(originData, 3);
    geo.setAttribute('instOrigin', originAttr);

    const seedData = new Float32Array(CAPACITY);
    const seedAttr = new THREE.InstancedBufferAttribute(seedData, 1);
    geo.setAttribute('instSeed', seedAttr);

    // Textura de tinte 2D (D151): row-major TINT_W×TINT_H; `tintData[i*4..]` es el píxel de la instancia
    // `i` porque el índice lineal row-major coincide con `i`. El material la muestrea con `tintUV`.
    const tintData = new Float32Array(CAPACITY * 4);
    const tintTex = new THREE.DataTexture(tintData, TINT_W, TINT_H, THREE.RGBAFormat, THREE.FloatType);
    tintTex.magFilter = THREE.NearestFilter;
    tintTex.minFilter = THREE.NearestFilter;

    // Material desde la FÁBRICA ÚNICA (color + viento + oclusión/dither + fade DH): la MISMA que el claro.
    const isRock = def.family === 'rock';
    const mat = isRock
      ? createRockMaterial({ tintTex, tintW: TINT_W, tintH: TINT_H, fadeStart: FADE_START, fadeEnd: FADE_END })
      : createFoliageMaterial({
          tintTex,
          tintW: TINT_W,
          tintH: TINT_H,
          phaseMode: 'origin',
          canopyRadius: def.canopyRadius,
          fadeStart: FADE_START,
          fadeEnd: FADE_END,
        });

    const mesh = new THREE.InstancedMesh(geo, mat, CAPACITY);
    mesh.count = 0;
    // B4 (D149, aprobado por Carlos): el REFLEJO del agua omite la vegetación FINA (rocas/agujas)
    // pero CONSERVA los árboles («déjame los árboles»). En agua con olas la diferencia es invisible
    // y se ahorra dibujar miles de instancias en el pase espejo. Mismo mecanismo que sol/estrellas.
    mesh.userData.hideFromReflection = isRock;
    // Sombras del scatter CERCANO (pedido de Carlos): las instancias dentro del frustum de sombra del sol
    // (±SHADOW_ORTHO m alrededor del jugador, ver Atmosphere) proyectan sombra → el mundo deja de verse plano lejos
    // del claro. El frustum se mantiene POR DEBAJO de FADE_START (120 m) para que solo caigan árboles OPACOS: sin el
    // dither del fade lejano no hay «ruido» de sombra (la razón por la que estaba apagado). Coste: el pase de sombra
    // dibuja las instancias cargadas, pero es INSTANCIADO (pocos draw calls); vigilar fps sobre bosque denso.
    mesh.castShadow = true;
    mesh.frustumCulled = false; // el fade lo gestiona el shader; evita parpadeo por bounding
    this.group.add(mesh);

    return {
      def,
      mesh,
      baseRGB: hexToRGB(def.base),
      tintTex,
      tintData,
      originAttr,
      seedData,
      seedAttr,
      free: [],
      top: 0,
      live: 0,
      overflowed: false,
      dirtyMatrix: false,
      dirtyAttr: false,
      dirtyTint: false,
    };
  }

  // ---------- Sub-asignador de slots (free-list) ----------

  /** Reserva `k` slots contiguos en `pool`. Devuelve el `start` o -1 si no cabe (overflow). */
  private allocRange(pool: SpeciesPool, k: number): number {
    // 1) reutilizar un hueco (chunk descargado) — el más pequeño que sirva (best-fit) reduce fragmentación.
    let best = -1;
    let bestLen = Infinity;
    for (let i = 0; i < pool.free.length; i++) {
      const len = pool.free[i]!.len;
      if (len >= k && len < bestLen) {
        best = i;
        bestLen = len;
      }
    }
    if (best >= 0) {
      const span = pool.free[best]!;
      const start = span.start;
      if (span.len === k) pool.free.splice(best, 1);
      else {
        span.start += k;
        span.len -= k;
      }
      return start;
    }
    // 2) crecer la marca de agua (cola).
    if (pool.top + k <= CAPACITY) {
      const start = pool.top;
      pool.top += k;
      pool.mesh.count = pool.top;
      return start;
    }
    return -1; // overflow
  }

  /** Libera el rango [start, start+len) de `pool`: coalesce con vecinos y baja `top` si toca la cola. */
  private freeRange(pool: SpeciesPool, start: number, len: number): void {
    // insertar ordenado por start
    let i = 0;
    while (i < pool.free.length && pool.free[i]!.start < start) i++;
    pool.free.splice(i, 0, { start, len });
    // coalesce hacia adelante desde i-1
    let j = Math.max(0, i - 1);
    while (j + 1 < pool.free.length) {
      const a = pool.free[j]!;
      const b = pool.free[j + 1]!;
      if (a.start + a.len === b.start) {
        a.len += b.len;
        pool.free.splice(j + 1, 1);
      } else j++;
    }
    // si el último tramo libre llega a `top`, absorberlo en la cola (baja el count real de dibujo)
    const last = pool.free[pool.free.length - 1];
    if (last && last.start + last.len === pool.top) {
      pool.top = last.start;
      pool.free.pop();
      pool.mesh.count = pool.top;
    }
  }

  // ---------- Escritura de instancias ----------

  /** Escribe la instancia `it` en el slot `i` de `pool` (matriz+origen+seed+color) en coord ABSOLUTA. */
  private writeInstance(pool: SpeciesPool, i: number, it: ScatterItem, gm: number): void {
    // Coord ABSOLUTA del piso (D112 — se borró el floating-origin): el mesh vive en el origen de escena y
    // las instancias llevan su posición de mundo. Three calcula el modelView (inv(cámara)·mundo) en fp64 en
    // CPU → el árbol llega a la GPU en coord pequeña relativa a la cámara. A ≤4 km el quantum fp32 es 0,24 mm
    // (perfecto); sin rebase = sin la «línea» de parpadeo. La instancia se escribe UNA vez y no se re-ancla.
    this._p.set(it.x, it.y, it.z);
    this._q.setFromAxisAngle(UP, it.rotY);
    this._s.setScalar(it.scale);
    pool.mesh.setMatrixAt(i, this._m.compose(this._p, this._q, this._s));
    pool.originAttr.array[i * 3] = it.x;
    pool.originAttr.array[i * 3 + 1] = it.y;
    pool.originAttr.array[i * 3 + 2] = it.z;
    pool.seedData[i] = stableInstanceSeed(it.x, it.z);
    if (pool.def.family === 'rock') {
      bakeRockTint(pool.tintData, i, pool.baseRGB, this.seasonGround, gm, it.dL);
    } else {
      const t = pool.def.tint;
      bakeFoliageTint(pool.tintData, i, this.seasonFoliage, it.dL + t.dL, it.dC * t.dCmul, it.dH + t.dH);
    }
  }

  /** Degenera el slot `i` (escala 0 → cero fragmentos): así un hueco liberado no dibuja nada. */
  private degenerate(pool: SpeciesPool, i: number): void {
    this._p.set(0, 0, 0);
    this._q.identity();
    this._s.setScalar(0);
    pool.mesh.setMatrixAt(i, this._m.compose(this._p, this._q, this._s));
  }

  // ---------- Carga / descarga de chunks ----------

  /**
   * Carga el chunk `key` (D149): la SIEMBRA (muestreo procedural, lo caro) va al pool de workers si
   * hay (async → `commitChunk` al llegar, con descartes); inline si no (tests: síncrono como siempre,
   * bit-idéntico por determinismo). Escribir instancias/rangos SIEMPRE queda en el hilo principal.
   */
  private loadChunk(key: string, cx: number, cz: number): void {
    const res = genPool.requestScatter(this.seed, cx, cz);
    if (res instanceof Promise) {
      this.inflight.add(key);
      const epoch = this.epoch;
      void res.then((items) => {
        this.inflight.delete(key);
        if (this.disposed || epoch !== this.epoch || this.loaded.has(key)) return;
        // ¿Sigue dentro del radio de carga? (el jugador pudo alejarse mientras el worker sembraba)
        const pcx = Math.floor(this.centerX / CHUNK_SIZE);
        const pcz = Math.floor(this.centerZ / CHUNK_SIZE);
        if (Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz)) > keepRadius()) return;
        this.commitChunk(key, items);
      });
      return;
    }
    this.commitChunk(key, res);
  }

  /** Agrupa por especie, reserva rangos y escribe (subida PARCIAL) — con los items YA sembrados. */
  private commitChunk(key: string, items: ScatterItem[]): void {
    // agrupar por pool
    for (const g of this._byPool) g.length = 0;
    for (const it of items) {
      const pi = this.poolIndex.get(it.species);
      if (pi !== undefined) this._byPool[pi]!.push(it);
    }
    const gm = SEASON_STRENGTH.ground;
    const ranges: PoolRange[] = [];
    for (let pi = 0; pi < this.pools.length; pi++) {
      const group = this._byPool[pi]!;
      if (group.length === 0) continue;
      const pool = this.pools[pi]!;
      const start = this.allocRange(pool, group.length);
      if (start < 0) {
        if (!pool.overflowed) {
          pool.overflowed = true;
          console.warn(`[scatter] pool "${pool.def.id}" lleno (${CAPACITY}); no cabe un chunk cercano`);
        }
        continue;
      }
      for (let k = 0; k < group.length; k++) this.writeInstance(pool, start + k, group[k]!, gm);
      pool.live += group.length;
      pool.mesh.instanceMatrix.addUpdateRange(start * 16, group.length * 16);
      pool.originAttr.addUpdateRange(start * 3, group.length * 3);
      pool.seedAttr.addUpdateRange(start, group.length);
      pool.dirtyMatrix = true;
      pool.dirtyAttr = true;
      pool.dirtyTint = true; // el color de la textura cambió en [start, start+len)
      ranges.push({ pool: pi, start, len: group.length });
    }
    this.loaded.set(key, { items, ranges });
  }

  /** Descarga el chunk `key`: degenera sus slots (subida PARCIAL de la matriz) y libera los rangos. */
  private unloadChunk(key: string): void {
    const chunk = this.loaded.get(key);
    if (!chunk) return;
    for (const r of chunk.ranges) {
      const pool = this.pools[r.pool]!;
      for (let k = 0; k < r.len; k++) this.degenerate(pool, r.start + k);
      pool.mesh.instanceMatrix.addUpdateRange(r.start * 16, r.len * 16);
      pool.dirtyMatrix = true;
      pool.live -= r.len;
      this.freeRange(pool, r.start, r.len);
    }
    this.loaded.delete(key);
  }

  /** Re-hornea el color de TODAS las instancias vivas (cambio de estación — raro). Subida completa del tinte. */
  private rebakeSeason(): void {
    const gm = SEASON_STRENGTH.ground;
    for (const chunk of this.loaded.values()) {
      for (const r of chunk.ranges) {
        const pool = this.pools[r.pool]!;
        const group: ScatterItem[] = [];
        for (const it of chunk.items) {
          if (this.poolIndex.get(it.species) === r.pool) group.push(it);
        }
        for (let k = 0; k < r.len && k < group.length; k++) {
          const it = group[k]!;
          const i = r.start + k;
          if (pool.def.family === 'rock') bakeRockTint(pool.tintData, i, pool.baseRGB, this.seasonGround, gm, it.dL);
          else {
            const t = pool.def.tint;
            bakeFoliageTint(pool.tintData, i, this.seasonFoliage, it.dL + t.dL, it.dC * t.dCmul, it.dH + t.dH);
          }
        }
        pool.dirtyTint = true;
      }
    }
  }

  /** Tinte de estación (rgb sRGB 0..1). Re-hornea el color de todo solo si el follaje cambió perceptible. */
  setSeasonTint(foliage: RGB, ground: RGB): void {
    this.seasonFoliage[0] = foliage[0];
    this.seasonFoliage[1] = foliage[1];
    this.seasonFoliage[2] = foliage[2];
    this.seasonGround[0] = ground[0];
    this.seasonGround[1] = ground[1];
    this.seasonGround[2] = ground[2];
    if (
      Math.abs(foliage[0] - this.lastBaked[0]) > ScatterManager.REBAKE_EPS ||
      Math.abs(foliage[1] - this.lastBaked[1]) > ScatterManager.REBAKE_EPS ||
      Math.abs(foliage[2] - this.lastBaked[2]) > ScatterManager.REBAKE_EPS
    ) {
      this.lastBaked[0] = foliage[0];
      this.lastBaked[1] = foliage[1];
      this.lastBaked[2] = foliage[2];
      this.rebakeSeason();
      this.flushUploads();
    }
  }

  private static parseKey(k: string): [number, number] {
    const c = k.indexOf(',');
    return [Number(k.slice(0, c)), Number(k.slice(c + 1))];
  }

  /** Distancia² del centro del chunk `k` al jugador (para cargar los más cercanos primero). */
  private keyDist(cx: number, cz: number): number {
    const dx = (cx + 0.5) * CHUNK_SIZE - this.centerX;
    const dz = (cz + 0.5) * CHUNK_SIZE - this.centerZ;
    return dx * dx + dz * dz;
  }

  /** Sube a la GPU lo que se marcó sucio este frame (matriz/origen/seed en rangos parciales; tinte completo). */
  private flushUploads(): void {
    for (const pool of this.pools) {
      if (pool.dirtyMatrix) {
        pool.mesh.instanceMatrix.needsUpdate = true;
        pool.dirtyMatrix = false;
      }
      if (pool.dirtyAttr) {
        pool.originAttr.needsUpdate = true;
        pool.seedAttr.needsUpdate = true;
        pool.dirtyAttr = false;
      }
      if (pool.dirtyTint) {
        pool.tintTex.needsUpdate = true; // textura pequeña (4096×1): subida completa barata
        pool.dirtyTint = false;
      }
    }
  }

  update(px: number, pz: number, seed: number): void {
    this.centerX = px;
    this.centerZ = pz;

    if (seed !== this.seed) {
      this.seed = seed;
      this.epoch++; // D149: siembras en vuelo del mundo viejo → descartadas al llegar
      this.inflight.clear();
      // mundo nuevo: descargar todo y reiniciar los pools.
      for (const key of [...this.loaded.keys()]) this.unloadChunk(key);
      this.flushUploads();
    }

    const pcx = Math.floor(px / CHUNK_SIZE);
    const pcz = Math.floor(pz / CHUNK_SIZE);

    // Radios VIVOS (D142): derivados de la distancia de detalle del jugador en cada update — subir el
    // slider carga chunks más lejos; bajarlo los descarga (histéresis keep = load + 1, como siempre).
    const loadR = loadRadius();
    const keepR = keepRadius();
    // 1) descargar los chunks fuera del radio KEEP (degenera + libera; subida parcial).
    for (const key of [...this.loaded.keys()]) {
      const [cx, cz] = ScatterManager.parseKey(key);
      if (Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz)) > keepR) this.unloadChunk(key);
    }

    // 2) cargar los chunks nuevos dentro del radio LOAD, los MÁS CERCANOS primero (throttle por frame).
    const pending: { cx: number; cz: number; key: string; dist: number }[] = [];
    for (let dz = -loadR; dz <= loadR; dz++) {
      for (let dx = -loadR; dx <= loadR; dx++) {
        const cx = pcx + dx;
        const cz = pcz + dz;
        const key = `${cx},${cz}`;
        if (this.loaded.has(key) || this.inflight.has(key)) continue;
        pending.push({ cx, cz, key, dist: this.keyDist(cx, cz) });
      }
    }
    pending.sort((a, b) => a.dist - b.dist);
    for (let i = 0; i < pending.length && i < MAX_BUILDS_PER_UPDATE; i++) {
      const p = pending[i]!;
      this.loadChunk(p.key, p.cx, p.cz);
    }

    // 3) subir solo lo que cambió este frame (cero si no entró/salió ningún chunk → caminar es gratis).
    this.flushUploads();
  }

  /** Nº total de instancias vivas (para tests/observabilidad). */
  get instanceCount(): number {
    let t = 0;
    for (const pool of this.pools) t += pool.live;
    return t;
  }

  /** DEBUG (PerfHUD): llenado del pool más cargado (%, por marca de agua), si algún pool desbordó, y total vivo. */
  debugFill(): { maxPct: number; overflow: boolean; total: number } {
    let max = 0;
    let overflow = false;
    let total = 0;
    for (const pool of this.pools) {
      total += pool.live;
      if (pool.top > max) max = pool.top;
      if (pool.overflowed) overflow = true;
    }
    return { maxPct: (max / CAPACITY) * 100, overflow, total };
  }

  dispose(): void {
    this.disposed = true; // D149: siembras en vuelo no deben escribir sobre pools muertos
    this.epoch++;
    this.inflight.clear();
    for (const pool of this.pools) {
      this.group.remove(pool.mesh);
      pool.mesh.geometry.dispose();
      (pool.mesh.material as THREE.Material).dispose();
      pool.tintTex.dispose();
      pool.mesh.dispose();
    }
    this.pools.length = 0;
    this.group.parent?.remove(this.group);
    this.loaded.clear();
  }
}
