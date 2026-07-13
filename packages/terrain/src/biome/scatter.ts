/**
 * Siembra de especies — NÚCLEO PURO y COMPARTIDO (S4.2-H4) — la MISMA fuente para el RENDER (world-client
 * le pone color) y la COLISIÓN (el server y el cliente frenan contra los troncos). Vive en `@polyheim/terrain`
 * (no en world-client) porque el server también la necesita: los árboles del mundo son SÓLIDOS, y para que
 * el servidor autoritativo y la predicción del cliente coincidan, sus posiciones deben salir del MISMO
 * cálculo determinista (mulberry32 + hash + biomeAt/slopeAt/surfaceHeightAt, todo bit a bit cliente=servidor,
 * como ya lo es la sim 2.5D). El color NO vive aquí (evita depender de `@polyheim/shared`): se devuelven los
 * valores CRUDOS del rng (`c0..c2`) y world-client los mapea a OKLCH.
 */

import { mulberry32 } from '@polyheim/atmosphere';
import { biomeAt } from './cells';
import { slopeAt, surfaceHeightAt } from '../height';
import { waterLevelAt } from '../water';
import { hash2i } from '../noise/hash';
import { chunkIndex, CHUNK_SIZE } from '../chunk';

/** Instancia sembrada (sin color resuelto): posición, escala, giro y 3 semillas crudas de color [0,1). */
export type ScatterInstance = {
  species: string;
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  c0: number;
  c1: number;
  c2: number;
};

/** Lado de celda del jittered-grid (m). 8 m → 64 celdas por chunk: cabe densidad ≤ 64/chunk sin saturar. */
const CELL_M = 8;
const CHUNK_CELLS = (CHUNK_SIZE / CELL_M) ** 2;
const SCATTER_SUBSEED = 0x5ca77e2;

/**
 * Siembra el chunk `(cx,cz)` y ESCRIBE las instancias en `out` (se vacía; sin asignar). Determinista por
 * (seed, chunk). El orden de consumo del rng es FIJO (jitter, place, pick, scale, rotY, c0, c1, c2) → las
 * posiciones son idénticas para render y colisión.
 */
export function scatterChunkInto(out: ScatterInstance[], seed: number, cx: number, cz: number): void {
  out.length = 0;
  const originX = cx * CHUNK_SIZE;
  const originZ = cz * CHUNK_SIZE;
  const g = Math.max(1, Math.round(CHUNK_SIZE / CELL_M));
  const cell = CHUNK_SIZE / g;
  const rng = mulberry32(hash2i(seed ^ SCATTER_SUBSEED, cx, cz) ^ (CHUNK_SIZE | 0));

  for (let j = 0; j < g; j++) {
    for (let i = 0; i < g; i++) {
      const wx = originX + (i + rng()) * cell;
      const wz = originZ + (j + rng()) * cell;

      const biome = biomeAt(seed, wx, wz);
      const species = biome.species;
      if (species.length === 0) {
        continue;
      }
      let total = 0;
      for (const s of species) total += s.perChunk;
      const place = rng();
      if (place >= total / CHUNK_CELLS) continue;

      let pick = rng() * total;
      let chosen = species[0]!;
      for (const s of species) {
        pick -= s.perChunk;
        if (pick <= 0) {
          chosen = s;
          break;
        }
      }

      const scale = chosen.minScale + rng() * (chosen.maxScale - chosen.minScale);
      const rotY = rng() * Math.PI * 2;
      const c0 = rng();
      const c1 = rng();
      const c2 = rng();

      if (slopeAt(seed, wx, wz) > chosen.maxSlope) continue;
      // No sembrar DENTRO del agua (D116): ni árboles ni pasto ni rocas en el lago. El check va DESPUÉS de
      // consumir todo el rng (como la pendiente) → el stream determinista no cambia; solo se omite el push.
      if (waterLevelAt(seed, wx, wz) !== null) continue;

      out.push({ species: chosen.id, x: wx, y: surfaceHeightAt(seed, wx, wz), z: wz, scale, rotY, c0, c1, c2 });
    }
  }
}

/** Versión que asigna (para el render de world-client y tests). */
export function scatterChunk(seed: number, cx: number, cz: number): ScatterInstance[] {
  const out: ScatterInstance[] = [];
  scatterChunkInto(out, seed, cx, cz);
  return out;
}

// ---------- Colisión de árboles (world-tree obstacles) ----------

/** Un obstáculo de árbol (mismo shape que `Obstacle` de @polyheim/shared: x,z,radius). */
export type TreeCollider = { x: number; z: number; radius: number };

/** Especies que COLISIONAN (troncos). Las rocas/agujas NO: el avatar pasa por encima (como el claro). */
const TREE_IDS = new Set(['pino', 'roble', 'abedul', 'acacia']);
/** Radio de colisión del tronco por unidad de escala (entre el tronco y la copa; deja rozar las hojas). */
export const TREE_COLLISION_R = 0.35;

// Memo de colisionadores por chunk (determinista; misma disciplina que la memo de biomas de celda).
const _colliderCache = new Map<string, TreeCollider[]>();
let _colliderSeed = Number.NaN;
const COLLIDER_CACHE_CAP = 2048;
const _scatterScratch: ScatterInstance[] = [];

/** Colisionadores de árbol del chunk `(cx,cz)` (memoizado por chunk). */
function treeCollidersInChunk(seed: number, cx: number, cz: number): TreeCollider[] {
  if (seed !== _colliderSeed) {
    _colliderCache.clear();
    _colliderSeed = seed;
  }
  const key = cx + ',' + cz;
  const hit = _colliderCache.get(key);
  if (hit !== undefined) return hit;

  scatterChunkInto(_scatterScratch, seed, cx, cz);
  const colliders: TreeCollider[] = [];
  for (const it of _scatterScratch) {
    if (TREE_IDS.has(it.species)) colliders.push({ x: it.x, z: it.z, radius: TREE_COLLISION_R * it.scale });
  }
  if (_colliderCache.size >= COLLIDER_CACHE_CAP) _colliderCache.clear();
  _colliderCache.set(key, colliders);
  return colliders;
}

/**
 * Añade a `out` (NO lo vacía: el caller ya metió los obstáculos estáticos) los árboles-obstáculo dentro de
 * `cull` metros de (x,z). Barre la vecindad 3×3 de chunks (un tronco cercano puede estar en el chunk vecino).
 * `out` acepta cualquier `{x,z,radius}[]` (p. ej. el `Obstacle[]` scratch del server/cliente). Determinista.
 */
export function treeCollidersNearInto(
  out: { x: number; z: number; radius: number }[],
  seed: number,
  x: number,
  z: number,
  cull: number,
): void {
  const pcx = chunkIndex(x);
  const pcz = chunkIndex(z);
  const cull2 = cull * cull;
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const colliders = treeCollidersInChunk(seed, pcx + dx, pcz + dz);
      for (const c of colliders) {
        const ex = c.x - x;
        const ez = c.z - z;
        if (ex * ex + ez * ez <= cull2) out.push(c);
      }
    }
  }
}
