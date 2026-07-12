/**
 * TerrainManager (S4.1-H2 · LOD clipmap S4.2) — streaming del terreno procedural con LOD estilo Distant
 * Horizons: cerca tiles chicos y finos, lejos tiles GRANDES (×2 por nivel) con triángulos gruesos →
 * distancia de visión enorme por coste ~logarítmico. Vive FUERA de React (`Terrain.tsx` lo maneja por
 * refs en useFrame): monta/desmonta meshes y hace `dispose()` disciplinado (§7: la GC del navegador NO
 * libera VRAM). El material es COMPARTIDO por todos los tiles (1 instancia, teñida por estación) → NO se
 * dispone por tile. Las faldas + la niebla ocultan las fronteras entre niveles.
 *
 * El clipmap (`collectLeavesInto`) decide QUÉ tiles y a qué escala; este manager solo materializa el
 * diff (construir los que faltan — los MÁS CERCANOS primero, con throttle; desmontar los que sobran).
 * `buildTileGeometry` es puro y devuelve typed arrays → migrable a un pool de Web Workers sin tocar esto.
 */

import * as THREE from 'three';
import { buildTileGeometry, DEFAULT_SKIRT_DEPTH } from './chunkGeometry';
import {
  collectLeavesInto,
  resolutionForLevel,
  DEFAULT_CLIPMAP,
  type ClipmapConfig,
  type ClipmapLeaf,
} from './clipmap';

/** Chunks construidos como máximo por update (anti-hitch: reparte el coste entre frames). */
const MAX_BUILDS_PER_UPDATE = 3;
/** Profundidad de falda = celda·factor, para tapar el T-junction con el nivel vecino (más grueso). */
const SKIRT_CELL_FACTOR = 1.5;
/** Tope de falda (m): geometría oculta que cuelga; pasado esto no compensa (tiles lejanos tras niebla). */
const MAX_SKIRT_DEPTH = 48;
/** Color del material PLANO por defecto (solo el camino de test headless; en el juego se INYECTA el
 *  node material con color de suelo por bioma). Coincide con la base templada (el verde del claro). */
const GROUND_BASE_HEX = '#1d2a24';

type ChunkEntry = { mesh: THREE.Mesh; key: string; level: number; tx: number; tz: number };

export class TerrainManager {
  private readonly group = new THREE.Group();
  /**
   * Material COMPARTIDO por todos los tiles. Se INYECTA (S4.2-H3): el juego pasa el node material con
   * color de suelo por bioma (`createTerrainMaterial`); si no se inyecta (test headless de fugas), cae a
   * un `MeshStandardMaterial` plano que NO importa `three/webgpu`. TerrainManager es dueño de disponerlo.
   */
  readonly material: THREE.Material;
  /** Tiles VISIBLES (incluye los "stale": ya no deseados pero aún cubriendo su área hasta el swap). */
  private readonly chunks = new Map<string, ChunkEntry>();
  /** Tiles CONSTRUIDOS pero INVISIBLES: esperan el swap atómico contra el/los stale que solapan (D108). */
  private readonly staging = new Map<string, ChunkEntry>();
  private seed: number;
  private cfg: ClipmapConfig;
  private readonly scratch: ClipmapLeaf[] = [];

  constructor(
    private readonly scene: THREE.Scene,
    seed: number,
    material?: THREE.Material,
    cfg: ClipmapConfig = DEFAULT_CLIPMAP,
  ) {
    this.seed = seed;
    this.cfg = cfg;
    this.material =
      material ?? new THREE.MeshStandardMaterial({ color: GROUND_BASE_HEX, flatShading: true, roughness: 1 });
    this.group.name = 'terrain';
    scene.add(this.group);
  }

  private static key(leaf: ClipmapLeaf): string {
    return `${leaf.level},${leaf.tx},${leaf.tz}`;
  }

  private build(leaf: ClipmapLeaf, key: string): ChunkEntry {
    const tileSize = this.cfg.baseTile * 2 ** leaf.level;
    const resolution = resolutionForLevel(this.cfg, leaf.level);
    const skirt = Math.min(Math.max((tileSize / resolution) * SKIRT_CELL_FACTOR, DEFAULT_SKIRT_DEPTH), MAX_SKIRT_DEPTH);
    const originX = leaf.tx * tileSize;
    const originZ = leaf.tz * tileSize;
    const { positions, colors, indices } = buildTileGeometry(this.seed, originX, originZ, tileSize, resolution, skirt);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('soilColor', new THREE.BufferAttribute(colors, 3)); // color de suelo por bioma (H3)
    geo.setIndex(new THREE.BufferAttribute(indices, 1));
    geo.computeBoundingSphere(); // frustum culling
    const mesh = new THREE.Mesh(geo, this.material);
    mesh.position.set(originX, 0, originZ); // vértices LOCALES; el mesh se ancla en el origen del tile
    mesh.receiveShadow = true;
    this.group.add(mesh);
    return { mesh, key, level: leaf.level, tx: leaf.tx, tz: leaf.tz };
  }

  /** ¿Se solapan los rects de dos tiles? (alineados a potencias de 2: o anidados o disjuntos). */
  private overlaps(a: ChunkEntry, b: ClipmapLeaf): boolean {
    const sa = this.cfg.baseTile * 2 ** a.level;
    const sb = this.cfg.baseTile * 2 ** b.level;
    const ax0 = a.tx * sa, ax1 = ax0 + sa, az0 = a.tz * sa, az1 = az0 + sa;
    const bx0 = b.tx * sb, bx1 = bx0 + sb, bz0 = b.tz * sb, bz1 = bz0 + sb;
    return ax0 < bx1 && bx0 < ax1 && az0 < bz1 && bz0 < az1;
  }

  private disposeChunk(entry: ChunkEntry): void {
    this.group.remove(entry.mesh);
    entry.mesh.geometry.dispose(); // el material es COMPARTIDO: NO se dispone por chunk
  }

  /** Cambia la config de LOD (p. ej. la distancia de visión de los ajustes). El diff del próximo update
   *  reconstruye lo que cambie de escala. */
  setConfig(cfg: ClipmapConfig): void {
    this.cfg = cfg;
  }

  /**
   * Actualiza los tiles alrededor de (px,pz). Si la semilla cambió (WELCOME), reconstruye el mundo.
   *
   * SWAP ATÓMICO (D108 — fix del parpadeo al caminar): un tile que dejó de desearse (split/merge del
   * quadtree) NO se desmonta hasta que TODOS sus reemplazos estén construidos; los reemplazos se
   * construyen INVISIBLES (staging) y se promueven en el MISMO update en que el viejo se desmonta.
   * Resultado: cero frames con hueco (el parpadeo de terreno/niebla) y cero frames con doble
   * geometría (z-fighting). Un stale que no solapa ningún tile deseado (teleport lejos) se desmonta
   * de inmediato.
   */
  update(px: number, pz: number, seed: number): void {
    if (seed !== this.seed) {
      this.seed = seed;
      this.clear();
    }
    // Coord ABSOLUTA del piso (D112 — sin floating-origin): los tiles ya tienen vértices LOCALES +
    // mesh.position en el origen ABSOLUTO del tile (la geometría se genera con surfaceHeightAt en absoluto →
    // determinismo intacto). Three calcula la matriz-mundo del tile en fp64 (modelView = inv(cámara)·tile),
    // así que el vértice llega a la GPU en coord pequeña relativa a la cámara — preciso a CUALQUIER escala,
    // sin rebase ni «línea». `px,pz` son ABSOLUTOS (centro real).
    collectLeavesInto(this.scratch, px, pz, this.cfg);
    const desired = new Set<string>();
    for (const leaf of this.scratch) desired.add(TerrainManager.key(leaf));

    // 1) staging que dejó de desearse mientras esperaba su swap (churn) → dispose directo (nunca fue visible).
    for (const [k, entry] of this.staging) {
      if (!desired.has(k)) {
        this.disposeChunk(entry);
        this.staging.delete(k);
      }
    }

    // 2) construir los deseados que faltan — los MÁS CERCANOS primero, con throttle — hacia staging
    //    (invisibles hasta el swap).
    const pending: { leaf: ClipmapLeaf; key: string; dist: number }[] = [];
    for (const leaf of this.scratch) {
      const key = TerrainManager.key(leaf);
      if (this.chunks.has(key) || this.staging.has(key)) continue;
      const s = this.cfg.baseTile * 2 ** leaf.level;
      const cx = (leaf.tx + 0.5) * s;
      const cz = (leaf.tz + 0.5) * s;
      pending.push({ leaf, key, dist: Math.hypot(cx - px, cz - pz) });
    }
    pending.sort((a, b) => a.dist - b.dist);
    for (let i = 0; i < pending.length && i < MAX_BUILDS_PER_UPDATE; i++) {
      const p = pending[i]!;
      const entry = this.build(p.leaf, p.key);
      entry.mesh.visible = false;
      this.staging.set(p.key, entry);
    }

    // 3) desmontar cada stale cuya área ya está COMPLETAMENTE cubierta por tiles listos (visibles o
    //    en staging). Un stale sin solape con lo deseado (salto lejano) se desmonta de una.
    for (const [k, entry] of this.chunks) {
      if (desired.has(k)) continue;
      let ready = true;
      for (const leaf of this.scratch) {
        if (!this.overlaps(entry, leaf)) continue;
        const lk = TerrainManager.key(leaf);
        if (!this.chunks.has(lk) && !this.staging.has(lk)) {
          ready = false;
          break;
        }
      }
      if (ready) {
        this.disposeChunk(entry);
        this.chunks.delete(k);
      }
    }

    // 4) promover el staging que ya no solapa ningún stale restante (el swap: mismo frame que el paso 3).
    if (this.staging.size > 0) {
      let hasStale = false;
      for (const k of this.chunks.keys()) {
        if (!desired.has(k)) {
          hasStale = true;
          break;
        }
      }
      for (const [k, entry] of this.staging) {
        let blocked = false;
        if (hasStale) {
          for (const [sk, stale] of this.chunks) {
            if (!desired.has(sk) && this.overlaps(entry, { level: stale.level, tx: stale.tx, tz: stale.tz })) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked) {
          entry.mesh.visible = true;
          this.chunks.set(k, entry);
          this.staging.delete(k);
        }
      }
    }
  }

  private clear(): void {
    for (const entry of this.chunks.values()) this.disposeChunk(entry);
    this.chunks.clear();
    for (const entry of this.staging.values()) this.disposeChunk(entry);
    this.staging.clear();
  }

  /** Nº de tiles montados (visibles + en staging) — el invariante de memoria de los tests. */
  get loadedCount(): number {
    return this.chunks.size + this.staging.size;
  }

  dispose(): void {
    this.clear();
    this.scene.remove(this.group);
    this.material.dispose();
  }
}
