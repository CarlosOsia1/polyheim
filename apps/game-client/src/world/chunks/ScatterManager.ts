import * as THREE from 'three';
import { hexToRGB, SEASON_STRENGTH, type RGB } from '@polyheim/atmosphere';
import { CHUNK_SIZE } from '@polyheim/terrain';
import { bakeFoliageTint, bakeRockTint, createFoliageMaterial, createRockMaterial } from '../scatter/scatterMaterial';
import { placeScatterInto, type ScatterItem } from './scatterPlacement';
import { SPECIES, type SpeciesDef } from './scatterSpecies';

/**
 * ScatterManager (S4.2-H4) — el BOSQUE del mundo entero, con fade estilo Distant Horizons. Siembra
 * árboles/rocas por bioma alrededor del jugador; cada especie es UN pool de InstancedMesh (1 draw call),
 * y cada instancia se DESVANECE por distancia a la cámara EN GPU (se encoge hacia su base) → de cerca se
 * ven, a lo lejos se apagan y más allá el terreno queda como relieve+color sólido (el trade de DH).
 *
 * SIEMBRA SOBRE UNA GRILLA FIJA DE 64 m (independiente del LOD del terreno): un mismo punto lo siembra
 * SIEMPRE el mismo chunk con la MISMA semilla global → posiciones INVARIANTES a dónde esté el jugador (sin
 * el "salto" que daba sembrar en 2 niveles del clipmap). Streaming por radio de chunks con histéresis; los
 * árboles entran/salen ya INVISIBLES (más allá del fade) → sin pop.
 *
 * COLOR = el modelo del BOSQUE DEL CLARO (que Carlos ama): la copa parte del color de la ESTACIÓN, variado
 * POR ÁRBOL en OKLCH (DataTexture, muestreada por instanceIndex) + un sesgo por especie (roble dorado…).
 * El TRONCO va marrón por el atributo `isFoliage`. Se re-hornea el color al cambiar la estación (raro), no
 * por frame. Las rocas parten de su color de piedra mezclado con el suelo de la estación.
 */

const LOAD_RADIUS = 3;
const KEEP_RADIUS = 4;
const CAPACITY = 4096;
const FADE_START = 120;
const FADE_END = 165;
const MAX_BUILDS_PER_UPDATE = 4;
/** Re-hornear el color solo cuando el follaje de la estación cambió algo PERCEPTIBLE (no por frame). */
const FOLIAGE_REBAKE_EPS = 0.0015;

const UP = new THREE.Vector3(0, 1, 0);

type SpeciesPool = {
  def: SpeciesDef;
  mesh: THREE.InstancedMesh;
  baseRGB: RGB;
  tintTex: THREE.DataTexture;
  tintData: Float32Array;
  originAttr: THREE.InstancedBufferAttribute;
  overflowed: boolean;
};

export class ScatterManager {
  private readonly group = new THREE.Group();
  private readonly pools: SpeciesPool[] = [];
  private readonly poolIndex = new Map<string, number>();
  private readonly tileCache = new Map<string, ScatterItem[]>();
  private seed: number;
  // Estación (rgb sRGB 0..1). Se hornea al color; se re-hornea al cambiar de forma perceptible.
  private readonly seasonFoliage: [number, number, number] = [0.22, 0.32, 0.2];
  private readonly seasonGround: [number, number, number] = [0.3, 0.3, 0.3];
  private readonly lastBaked: [number, number, number] = [-1, -1, -1];
  // Reutilizables del rebuild (§7: sin asignar por frame).
  private readonly _m = new THREE.Matrix4();
  private readonly _p = new THREE.Vector3();
  private readonly _q = new THREE.Quaternion();
  private readonly _s = new THREE.Vector3();

  constructor(scene: THREE.Scene, seed: number) {
    this.seed = seed;
    this.group.name = 'scatter';
    SPECIES.forEach((def) => {
      this.poolIndex.set(def.id, this.pools.length);
      this.pools.push(this.createPool(def));
    });
    scene.add(this.group);
  }

  private createPool(def: SpeciesDef): SpeciesPool {
    const geo = def.geometry();
    const originData = new Float32Array(CAPACITY * 3);
    const originAttr = new THREE.InstancedBufferAttribute(originData, 3);
    geo.setAttribute('instOrigin', originAttr);

    const tintData = new Float32Array(CAPACITY * 4);
    const tintTex = new THREE.DataTexture(tintData, CAPACITY, 1, THREE.RGBAFormat, THREE.FloatType);
    tintTex.magFilter = THREE.NearestFilter;
    tintTex.minFilter = THREE.NearestFilter;

    // Material desde la FÁBRICA ÚNICA (color + viento + oclusión/dither + fade DH): la MISMA que el claro.
    // `phaseMode:'origin'` desfasa el mecido por posición-mundo (estable ante los rebuilds del streaming).
    const isRock = def.family === 'rock';
    const mat = isRock
      ? createRockMaterial({ tintTex, capacity: CAPACITY, fadeStart: FADE_START, fadeEnd: FADE_END })
      : createFoliageMaterial({
          tintTex,
          capacity: CAPACITY,
          phaseMode: 'origin',
          canopyRadius: def.canopyRadius,
          fadeStart: FADE_START,
          fadeEnd: FADE_END,
        });

    const mesh = new THREE.InstancedMesh(geo, mat, CAPACITY);
    mesh.count = 0;
    mesh.castShadow = false; // cientos de instancias: la sombra sería ruido y coste
    mesh.frustumCulled = false; // el fade lo gestiona el shader; evita parpadeo por bounding
    this.group.add(mesh);

    return { def, mesh, baseRGB: hexToRGB(def.base), tintTex, tintData, originAttr, overflowed: false };
  }

  /** Tinte de estación (rgb sRGB 0..1). Re-hornea el color solo si el follaje cambió algo perceptible. */
  setSeasonTint(foliage: RGB, ground: RGB): void {
    this.seasonFoliage[0] = foliage[0];
    this.seasonFoliage[1] = foliage[1];
    this.seasonFoliage[2] = foliage[2];
    this.seasonGround[0] = ground[0];
    this.seasonGround[1] = ground[1];
    this.seasonGround[2] = ground[2];
    if (
      Math.abs(foliage[0] - this.lastBaked[0]) > FOLIAGE_REBAKE_EPS ||
      Math.abs(foliage[1] - this.lastBaked[1]) > FOLIAGE_REBAKE_EPS ||
      Math.abs(foliage[2] - this.lastBaked[2]) > FOLIAGE_REBAKE_EPS
    ) {
      this.rebuild();
    }
  }

  private static parseKey(k: string): [number, number] {
    const c = k.indexOf(',');
    return [Number(k.slice(0, c)), Number(k.slice(c + 1))];
  }

  update(px: number, pz: number, seed: number): void {
    if (seed !== this.seed) {
      this.seed = seed;
      this.tileCache.clear();
      this.rebuild();
    }
    const pcx = Math.floor(px / CHUNK_SIZE);
    const pcz = Math.floor(pz / CHUNK_SIZE);
    let dirty = false;

    for (const key of this.tileCache.keys()) {
      const [cx, cz] = ScatterManager.parseKey(key);
      if (Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz)) > KEEP_RADIUS) {
        this.tileCache.delete(key);
        dirty = true;
      }
    }

    const pending: { cx: number; cz: number; key: string; dist: number }[] = [];
    for (let dz = -LOAD_RADIUS; dz <= LOAD_RADIUS; dz++) {
      for (let dx = -LOAD_RADIUS; dx <= LOAD_RADIUS; dx++) {
        const cx = pcx + dx;
        const cz = pcz + dz;
        const key = `${cx},${cz}`;
        if (this.tileCache.has(key)) continue;
        pending.push({ cx, cz, key, dist: Math.hypot((cx + 0.5) * CHUNK_SIZE - px, (cz + 0.5) * CHUNK_SIZE - pz) });
      }
    }
    pending.sort((a, b) => a.dist - b.dist);
    for (let i = 0; i < pending.length && i < MAX_BUILDS_PER_UPDATE; i++) {
      const p = pending[i]!;
      const items: ScatterItem[] = [];
      placeScatterInto(items, this.seed, p.cx, p.cz);
      this.tileCache.set(p.key, items);
      dirty = true;
    }

    if (dirty) this.rebuild();
  }

  /** Re-agrega TODOS los chunks cacheados en los pools (matriz + origen + color desde la estación actual). */
  private rebuild(): void {
    this.lastBaked[0] = this.seasonFoliage[0];
    this.lastBaked[1] = this.seasonFoliage[1];
    this.lastBaked[2] = this.seasonFoliage[2];
    const gm = SEASON_STRENGTH.ground; // mezcla de la roca hacia el suelo de la estación
    const n = new Array<number>(this.pools.length).fill(0);
    for (const items of this.tileCache.values()) {
      for (const it of items) {
        const pi = this.poolIndex.get(it.species);
        if (pi === undefined) continue;
        const pool = this.pools[pi]!;
        const i = n[pi]!;
        if (i >= CAPACITY) {
          if (!pool.overflowed) {
            pool.overflowed = true;
            console.warn(`[scatter] pool "${pool.def.id}" lleno (${CAPACITY}); se recortan instancias lejanas`);
          }
          continue;
        }
        this._p.set(it.x, it.y, it.z);
        this._q.setFromAxisAngle(UP, it.rotY);
        this._s.setScalar(it.scale);
        pool.mesh.setMatrixAt(i, this._m.compose(this._p, this._q, this._s));
        pool.originAttr.array[i * 3] = it.x;
        pool.originAttr.array[i * 3 + 1] = it.y;
        pool.originAttr.array[i * 3 + 2] = it.z;

        // Color por instancia — fórmula ÚNICA en `scatterMaterial` (la comparten claro y mundo): follaje =
        // estación variada por árbol + sesgo de especie; roca = piedra + tinte de suelo (solo luminosidad).
        const t = pool.def.tint;
        if (pool.def.family === 'rock') {
          bakeRockTint(pool.tintData, i, pool.baseRGB, this.seasonGround, gm, it.dL);
        } else {
          bakeFoliageTint(pool.tintData, i, this.seasonFoliage, it.dL + t.dL, it.dC * t.dCmul, it.dH + t.dH);
        }
        n[pi] = i + 1;
      }
    }
    this.pools.forEach((pool, i) => {
      pool.mesh.count = n[i]!;
      pool.mesh.instanceMatrix.needsUpdate = true;
      pool.originAttr.needsUpdate = true;
      pool.tintTex.needsUpdate = true;
    });
  }

  /** Nº total de instancias vivas (para tests/observabilidad). */
  get instanceCount(): number {
    let t = 0;
    for (const pool of this.pools) t += pool.mesh.count;
    return t;
  }

  dispose(): void {
    for (const pool of this.pools) {
      this.group.remove(pool.mesh);
      pool.mesh.geometry.dispose();
      (pool.mesh.material as THREE.Material).dispose();
      pool.tintTex.dispose();
      pool.mesh.dispose();
    }
    this.pools.length = 0;
    this.group.parent?.remove(this.group);
    this.tileCache.clear();
  }
}
