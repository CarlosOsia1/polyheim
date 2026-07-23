import * as THREE from 'three';
import { type RGB } from '@polyheim/atmosphere';
import { CHUNK_SIZE } from '@polyheim/terrain';
import { createGrassMaterial } from '../scatter/scatterMaterial';
import { type GrassBlade } from './grassPlacement';
import { genPool } from './genPool';

/**
 * WorldGrassManager (S4.2-H4b · reescrito S5 a STREAMING INCREMENTAL, D112) — el CÉSPED del mundo entero:
 * reusa la brizna low-poly del pasto del claro (cono de 3 caras), la siembra por bioma alrededor del jugador
 * con el MISMO fade en GPU (se encoge hacia el suelo por distancia) y el MISMO tinte de estación 'grass'.
 * 1 InstancedMesh = 1 draw call (§7). Detalle CERCANO: densidad alta pero fade corto (~26→40 m).
 *
 * INCREMENTAL, como el bosque (misma causa raíz, D112): cada chunk escribe sus briznas en un RANGO de slots
 * propio UNA vez al cargar (sub-asignador free-list); al descargar, esos slots se DEGENERAN (escala 0) y el
 * rango vuelve a la lista libre. Solo el chunk que entra/sale se escribe, con SUBIDA PARCIAL a GPU
 * (`addUpdateRange`) → caminar por chunks cargados no toca la GPU (antes re-horneaba el pasto entero cada
 * 64 m = hitch). El color de estación es un UNIFORM (no per-instancia) → cambiarlo es instantáneo.
 */

const LOAD_RADIUS = 1; // chunks: cobertura garantizada ~64 m ≥ fade END (40 m) → sin pop
const KEEP_RADIUS = 2; // histéresis
const CAPACITY = 2600; // peor caso (KEEP 5×5 chunks × densidad máx ~85) con margen
const FADE_START = 26;
const FADE_END = 40;
const MAX_BUILDS_PER_UPDATE = 4;

/** Un tramo LIBRE de slots (sub-asignador), ordenado por `start` y coalescido. */
type FreeSpan = { start: number; len: number };
/** Un chunk cargado: el rango [start, start+len) que ocupa. */
type LoadedChunk = { start: number; len: number };

export class WorldGrassManager {
  private readonly group = new THREE.Group();
  private readonly mesh: THREE.InstancedMesh;
  private readonly setGrassTint: (grass: RGB) => void;
  private readonly originAttr: THREE.InstancedBufferAttribute;
  private readonly loaded = new Map<string, LoadedChunk>();
  private readonly free: FreeSpan[] = [];
  private top = 0;
  private live = 0;
  private overflowed = false;
  private seed: number;
  private centerX = 0;
  private centerZ = 0;
  /** Chunks cuya siembra corre en un worker (D151): no re-despachar mientras llega. */
  private readonly inflight = new Set<string>();
  /** Época de mundo (D151): sube al cambiar semilla/dispose — invalida siembras en vuelo. */
  private epoch = 0;
  private disposed = false;
  private readonly _m = new THREE.Matrix4();
  private readonly _p = new THREE.Vector3();
  private readonly _q = new THREE.Quaternion();
  private readonly _e = new THREE.Euler();
  private readonly _s = new THREE.Vector3();

  constructor(scene: THREE.Scene, seed: number) {
    this.seed = seed;
    this.group.name = 'grass';

    // Brizna = el cono fino del pasto del claro (base en y=0, sin tapa: contra el suelo).
    const geo = new THREE.ConeGeometry(0.05, 0.42, 3, 1, true).translate(0, 0.21, 0);
    const originData = new Float32Array(CAPACITY * 3);
    this.originAttr = new THREE.InstancedBufferAttribute(originData, 3);
    geo.setAttribute('instOrigin', this.originAttr);

    // Material desde la FÁBRICA ÚNICA (color de estación uniforme + viento + fade): la MISMA del claro.
    const { material, setSeasonTint } = createGrassMaterial({ fadeStart: FADE_START, fadeEnd: FADE_END });
    this.setGrassTint = setSeasonTint;

    this.mesh = new THREE.InstancedMesh(geo, material, CAPACITY);
    this.mesh.count = 0;
    this.mesh.castShadow = false; // cientos de briznas = ruido de sombra
    this.mesh.frustumCulled = false;
    // B4 (D149): el PASTO no va al reflejo del agua (miles de briznas invisibles en el espejo con
    // olas; los ÁRBOLES sí se reflejan — decisión de Carlos). Mismo flag que sol/luna/estrellas.
    this.mesh.userData.hideFromReflection = true;
    this.group.add(this.mesh);
    scene.add(this.group);
  }

  /** Tinte de estación 'grass' (rgb sRGB 0..1) — uniform del material (instantáneo, no per-instancia). */
  setSeasonTint(grass: RGB): void {
    this.setGrassTint(grass);
  }

  // ---------- Sub-asignador de slots (free-list) — idéntico en espíritu al del ScatterManager ----------

  private allocRange(k: number): number {
    let best = -1;
    let bestLen = Infinity;
    for (let i = 0; i < this.free.length; i++) {
      const len = this.free[i]!.len;
      if (len >= k && len < bestLen) {
        best = i;
        bestLen = len;
      }
    }
    if (best >= 0) {
      const span = this.free[best]!;
      const start = span.start;
      if (span.len === k) this.free.splice(best, 1);
      else {
        span.start += k;
        span.len -= k;
      }
      return start;
    }
    if (this.top + k <= CAPACITY) {
      const start = this.top;
      this.top += k;
      this.mesh.count = this.top;
      return start;
    }
    return -1;
  }

  private freeRange(start: number, len: number): void {
    let i = 0;
    while (i < this.free.length && this.free[i]!.start < start) i++;
    this.free.splice(i, 0, { start, len });
    let j = Math.max(0, i - 1);
    while (j + 1 < this.free.length) {
      const a = this.free[j]!;
      const b = this.free[j + 1]!;
      if (a.start + a.len === b.start) {
        a.len += b.len;
        this.free.splice(j + 1, 1);
      } else j++;
    }
    const last = this.free[this.free.length - 1];
    if (last && last.start + last.len === this.top) {
      this.top = last.start;
      this.free.pop();
      this.mesh.count = this.top;
    }
  }

  private writeBlade(i: number, b: GrassBlade): void {
    // Coord ABSOLUTA del piso (D112): sin floating-origin; Three hace el camera-relative en fp64 (modelView).
    this._p.set(b.x, b.y, b.z);
    this._q.setFromEuler(this._e.set(b.tiltX, b.rotY, b.tiltZ));
    this._s.setScalar(b.scale);
    this.mesh.setMatrixAt(i, this._m.compose(this._p, this._q, this._s));
    this.originAttr.array[i * 3] = b.x;
    this.originAttr.array[i * 3 + 1] = b.y;
    this.originAttr.array[i * 3 + 2] = b.z;
  }

  private degenerate(i: number): void {
    this._p.set(0, 0, 0);
    this._q.identity();
    this._s.setScalar(0);
    this.mesh.setMatrixAt(i, this._m.compose(this._p, this._q, this._s));
  }

  /**
   * Carga el chunk `key` (D151): la SIEMBRA (muestreo de altura por brizna) va al pool de workers si hay
   * (async → `commitChunk` al llegar, con descartes); inline si no (tests/fallback: síncrono como antes,
   * bit-idéntico por determinismo). La escritura de instancias siempre queda en el hilo principal.
   */
  private loadChunk(key: string, cx: number, cz: number): boolean {
    const res = genPool.requestGrass(this.seed, cx, cz);
    if (res instanceof Promise) {
      this.inflight.add(key);
      const epoch = this.epoch;
      void res.then((blades) => {
        this.inflight.delete(key);
        if (this.disposed || epoch !== this.epoch || this.loaded.has(key)) return;
        // ¿Sigue en radio KEEP? (el jugador pudo alejarse mientras el worker sembraba)
        const pcx = Math.floor(this.centerX / CHUNK_SIZE);
        const pcz = Math.floor(this.centerZ / CHUNK_SIZE);
        if (Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz)) > KEEP_RADIUS) return;
        if (this.commitChunk(key, blades)) {
          this.mesh.instanceMatrix.needsUpdate = true;
          this.originAttr.needsUpdate = true;
        }
      });
      return false; // el commit (y su needsUpdate) llega después, en el `.then`
    }
    return this.commitChunk(key, res); // fallback síncrono: tocó la GPU en este frame
  }

  /** Reserva rango y escribe las briznas YA sembradas. Devuelve true si tocó la GPU. */
  private commitChunk(key: string, blades: GrassBlade[]): boolean {
    if (blades.length === 0) {
      this.loaded.set(key, { start: 0, len: 0 });
      return false;
    }
    const start = this.allocRange(blades.length);
    if (start < 0) {
      if (!this.overflowed) {
        this.overflowed = true;
        console.warn(`[grass] pool lleno (${CAPACITY}); no cabe un chunk cercano`);
      }
      this.loaded.set(key, { start: 0, len: 0 });
      return false;
    }
    for (let k = 0; k < blades.length; k++) this.writeBlade(start + k, blades[k]!);
    this.live += blades.length;
    this.mesh.instanceMatrix.addUpdateRange(start * 16, blades.length * 16);
    this.originAttr.addUpdateRange(start * 3, blades.length * 3);
    this.loaded.set(key, { start, len: blades.length });
    return true;
  }

  private unloadChunk(key: string): boolean {
    const chunk = this.loaded.get(key);
    if (!chunk) return false;
    this.loaded.delete(key);
    if (chunk.len === 0) return false;
    for (let k = 0; k < chunk.len; k++) this.degenerate(chunk.start + k);
    this.mesh.instanceMatrix.addUpdateRange(chunk.start * 16, chunk.len * 16);
    this.live -= chunk.len;
    this.freeRange(chunk.start, chunk.len);
    return true;
  }

  private static parseKey(k: string): [number, number] {
    const c = k.indexOf(',');
    return [Number(k.slice(0, c)), Number(k.slice(c + 1))];
  }

  private keyDist(cx: number, cz: number): number {
    const dx = (cx + 0.5) * CHUNK_SIZE - this.centerX;
    const dz = (cz + 0.5) * CHUNK_SIZE - this.centerZ;
    return dx * dx + dz * dz;
  }

  update(px: number, pz: number, seed: number): void {
    this.centerX = px;
    this.centerZ = pz;

    if (seed !== this.seed) {
      this.seed = seed;
      this.epoch++; // D151: siembras en vuelo del mundo viejo → descartadas al llegar
      this.inflight.clear();
      for (const key of [...this.loaded.keys()]) this.unloadChunk(key);
      this.mesh.instanceMatrix.needsUpdate = true;
    }

    const pcx = Math.floor(px / CHUNK_SIZE);
    const pcz = Math.floor(pz / CHUNK_SIZE);

    let touched = false;
    for (const key of [...this.loaded.keys()]) {
      const [cx, cz] = WorldGrassManager.parseKey(key);
      if (Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz)) > KEEP_RADIUS) touched = this.unloadChunk(key) || touched;
    }

    const pending: { cx: number; cz: number; key: string; dist: number }[] = [];
    for (let dz = -LOAD_RADIUS; dz <= LOAD_RADIUS; dz++) {
      for (let dx = -LOAD_RADIUS; dx <= LOAD_RADIUS; dx++) {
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
      touched = this.loadChunk(p.key, p.cx, p.cz) || touched;
    }

    if (touched) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.originAttr.needsUpdate = true;
    }
  }

  get instanceCount(): number {
    return this.live;
  }

  dispose(): void {
    this.disposed = true; // D151: siembras en vuelo no deben escribir sobre un mesh dispuesto
    this.epoch++;
    this.inflight.clear();
    this.group.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
    this.group.parent?.remove(this.group);
    this.loaded.clear();
  }
}
