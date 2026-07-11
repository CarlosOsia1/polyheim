/**
 * Selección de bioma en el ESPACIO DE CLIMA (S4.2) — de un clima (temp, humedad, altitud) al bioma.
 * Puro y determinista; independiente del ruido/posición (testeable con climas sintéticos).
 *
 * En el modelo por CELDAS (Voronoi + Perlin, `cells.ts`) esto se usa para asignar el bioma de CADA celda
 * por el clima de su centro (`biomeForClimate`/`biomeIndexForClimate`). El reparto ESPACIAL de pesos
 * (con mezcla sin costura) vive en `cells.ts`, no aquí.
 */

import { TERRAIN_BIOMES } from './catalog';
import type { TerrainBiome } from './types';

/** Peso de cada eje de clima en la distancia. La altitud es secundaria (desempata montaña/llano). */
const AXIS_WEIGHTS = { temp: 1, humid: 1, alt: 0.6 } as const;

/**
 * Kernel de mezcla INVERSO-POTENCIA `w ∝ 1/(dist² + ε)³` (normalizado a Σ=1) — NO softmax.
 * Motivo (determinismo §1.3): `Math.exp`/`Math.pow` son transcendentales NO correctamente redondeadas
 * → difieren en el último ULP entre motores JS y romperían el terreno bit a bit. Este kernel usa solo
 * +,*,/ (correctamente redondeados) y potencia ENTERA por multiplicación → idéntico Node=navegador.
 * (Se conserva para `biomeWeightsForClimate`, útil en tests/observabilidad.)
 */
export const BIOME_BLEND_EPS = 0.004;

function dist2(b: TerrainBiome, temp: number, humid: number, alt: number): number {
  const dt = (b.climate.temp - temp) * AXIS_WEIGHTS.temp;
  const dh = (b.climate.humid - humid) * AXIS_WEIGHTS.humid;
  const da = (b.climate.alt - alt) * AXIS_WEIGHTS.alt;
  return dt * dt + dh * dh + da * da;
}

/** Peso sin normalizar de un bioma: 1/(dist²+ε)³ (potencia entera por multiplicación → bit-exacto). */
function kernel(d2: number): number {
  const v = d2 + BIOME_BLEND_EPS;
  return 1 / (v * v * v);
}

/** Índice del bioma ganador (más cercano en el espacio de clima). Puro. */
export function biomeIndexForClimate(temp: number, humid: number, alt: number): number {
  let bi = 0;
  let bestD = Infinity;
  for (let i = 0; i < TERRAIN_BIOMES.length; i++) {
    const d = dist2(TERRAIN_BIOMES[i]!, temp, humid, alt);
    if (d < bestD) {
      bestD = d;
      bi = i;
    }
  }
  return bi;
}

/** Bioma ganador (más cercano en el espacio de clima). Puro. */
export function biomeForClimate(temp: number, humid: number, alt: number): TerrainBiome {
  return TERRAIN_BIOMES[biomeIndexForClimate(temp, humid, alt)]!;
}

/** Pesos continuos por bioma (mismo orden que `TERRAIN_BIOMES`), Σ=1, vía kernel inverso-potencia. */
export function biomeWeightsInto(out: Float64Array, temp: number, humid: number, alt: number): void {
  const n = TERRAIN_BIOMES.length;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const w = kernel(dist2(TERRAIN_BIOMES[i]!, temp, humid, alt));
    out[i] = w;
    sum += w;
  }
  const inv = 1 / sum;
  for (let i = 0; i < n; i++) out[i]! *= inv;
}

/** Pesos continuos por bioma (versión que asigna, para tests/panel). */
export function biomeWeightsForClimate(temp: number, humid: number, alt: number): Float64Array {
  const out = new Float64Array(TERRAIN_BIOMES.length);
  biomeWeightsInto(out, temp, humid, alt);
  return out;
}
