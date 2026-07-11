import * as THREE from 'three';
import { type RGB } from '@polyheim/atmosphere';
import { CHUNK_SIZE } from '@polyheim/terrain';
import { createGrassMaterial } from '../scatter/scatterMaterial';
import { placeGrassInto, type GrassBlade } from './grassPlacement';

/**
 * WorldGrassManager (S4.2-H4b) — el CÉSPED del mundo entero: reusa la brizna low-poly del pasto del CLARO
 * (cono de 3 caras) y la siembra por bioma alrededor del jugador, con el MISMO fade en GPU (se encoge hacia
 * el suelo por distancia a la cámara) y el MISMO tinte de estación 'grass' (que en otoño se apaga a oliva,
 * no copia el naranja del follaje — pedido de Carlos). 1 InstancedMesh = 1 draw call (§7). Detalle CERCANO:
 * densidad alta pero fade corto (~26→40 m) → radio de streaming pequeño; los que entran/salen del radio ya
 * son invisibles → sin pop. Vive FUERA de React; `dispose()` disciplinado.
 */

const LOAD_RADIUS = 1; // chunks: cobertura garantizada ~64 m ≥ fade END (40 m) → sin pop
const KEEP_RADIUS = 2; // histéresis
const CAPACITY = 2600; // peor caso (KEEP 5×5 chunks × densidad máx ~85) con margen
const FADE_START = 26;
const FADE_END = 40;
const MAX_BUILDS_PER_UPDATE = 4;

export class WorldGrassManager {
  private readonly group = new THREE.Group();
  private readonly mesh: THREE.InstancedMesh;
  private readonly setGrassTint: (grass: RGB) => void;
  private readonly originAttr: THREE.InstancedBufferAttribute;
  private readonly tileCache = new Map<string, GrassBlade[]>();
  private seed: number;
  private overflowed = false;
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

    // Material desde la FÁBRICA ÚNICA (color de estación + viento + fade): la MISMA del claro. El pasto
    // ahora se MECE con el viento (antes quieto), con el mismo desfase por posición del mundo.
    const { material, setSeasonTint } = createGrassMaterial({ fadeStart: FADE_START, fadeEnd: FADE_END });
    this.setGrassTint = setSeasonTint;

    this.mesh = new THREE.InstancedMesh(geo, material, CAPACITY);
    this.mesh.count = 0;
    this.mesh.castShadow = false; // cientos de briznas = ruido de sombra
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
    scene.add(this.group);
  }

  /** Tinte de estación 'grass' (rgb sRGB 0..1). La fórmula vive en la fábrica (fuente única). */
  setSeasonTint(grass: RGB): void {
    this.setGrassTint(grass);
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
      const [cx, cz] = WorldGrassManager.parseKey(key);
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
      const items: GrassBlade[] = [];
      placeGrassInto(items, this.seed, p.cx, p.cz);
      this.tileCache.set(p.key, items);
      dirty = true;
    }

    if (dirty) this.rebuild();
  }

  private rebuild(): void {
    let n = 0;
    for (const items of this.tileCache.values()) {
      for (const b of items) {
        if (n >= CAPACITY) {
          if (!this.overflowed) {
            this.overflowed = true;
            console.warn(`[grass] pool lleno (${CAPACITY}); se recortan briznas lejanas`);
          }
          break;
        }
        this._p.set(b.x, b.y, b.z);
        this._q.setFromEuler(this._e.set(b.tiltX, b.rotY, b.tiltZ));
        this._s.setScalar(b.scale);
        this.mesh.setMatrixAt(n, this._m.compose(this._p, this._q, this._s));
        this.originAttr.array[n * 3] = b.x;
        this.originAttr.array[n * 3 + 1] = b.y;
        this.originAttr.array[n * 3 + 2] = b.z;
        n++;
      }
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.originAttr.needsUpdate = true;
  }

  get instanceCount(): number {
    return this.mesh.count;
  }

  dispose(): void {
    this.group.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
    this.group.parent?.remove(this.group);
    this.tileCache.clear();
  }
}
