/**
 * Cielo por bioma (S4.2-H2.5) — de la posición del mundo a los PESOS de cada cielo, agregando los pesos
 * de bioma de las CELDAS por su `skyId`. Cruce SIN COSTURA en las fronteras (mezcla continua por pesos).
 * El cliente resuelve cada ciclo con `resolveAtmosphere` y los promedia por estos pesos (motor intacto).
 * PURO/determinista; COSMÉTICO (client-only) con la misma disciplina que el resto de `@polyheim/terrain`.
 */

import { biomeWeightsAtInto } from './cells';
import { TERRAIN_BIOMES } from './catalog';

/** Cielos DISTINTOS referenciados por el catálogo, en orden de primera aparición (determinista). */
export const SKY_IDS: readonly string[] = (() => {
  const seen: string[] = [];
  for (const b of TERRAIN_BIOMES) if (!seen.includes(b.skyId)) seen.push(b.skyId);
  return seen;
})();

/** Índice de cielo (en `SKY_IDS`) de cada bioma, mismo orden que `TERRAIN_BIOMES`. */
const BIOME_SKY: readonly number[] = TERRAIN_BIOMES.map((b) => SKY_IDS.indexOf(b.skyId));

/** Scratch de pesos de bioma (mono-hilo). */
const _w = new Float64Array(TERRAIN_BIOMES.length);

/**
 * Pesos de cielo (mismo orden e igual longitud que `SKY_IDS`, Σ=1), ESCRITOS en `out`. Agrega un vector
 * de pesos de bioma por cielo. `out.length` debe ser `SKY_IDS.length`.
 */
export function skyWeightsFromBiomeWeights(out: Float64Array, w: Float64Array): void {
  out.fill(0);
  for (let i = 0; i < w.length; i++) out[BIOME_SKY[i]!]! += w[i]!;
}

/** Pesos de cielo en (x,z) del mundo (por el modelo de celdas) → `out` (`out.length === SKY_IDS.length`). */
export function skyWeightsAt(seed: number, x: number, z: number, out: Float64Array): void {
  biomeWeightsAtInto(_w, seed, x, z);
  skyWeightsFromBiomeWeights(out, _w);
}
