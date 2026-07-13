/**
 * Configuración GLOBAL de textura del terreno (S4.1-H1; S4.2-H2 movió lo modulable al bioma). Aquí
 * viven solo los parámetros que NO cambian por bioma: la "textura" del ruido (octavas, lacunaridad,
 * frecuencias base, warp, ridged) y la máscara del claro. La amplitud, la montañosidad, la rugosidad
 * (gain), el sesgo de elevación y la escala de features salen ahora del bioma (`reliefAt`), mezclados
 * por pesos continuos → cada región su propio carácter, sin costura. Se AFINA con el panel y se CONGELA.
 *
 * Unidades: metros. Frecuencias en 1/metros (una feature grande cada ~1/frequency m).
 */

import type { WarpParams } from './field/domainWarp';
import type { RidgedParams } from './field/ridged';

/** fBm base: octavas/lacunaridad/frecuencia. El `gain` (rugosidad) lo aporta el bioma (`reliefAt`). */
export type BaseFbmParams = { octaves: number; lacunarity: number; frequency: number };

export type TerrainConfig = {
  /** fBm base (colinas rodantes) — textura global; la amplitud/rugosidad las pone el bioma. */
  fbm: BaseFbmParams;
  /** Domain warp (organicidad del relieve). */
  warp: WarpParams;
  /** Capa ridged (cordilleras) — textura global; su amplitud/mezcla las pone el bioma. */
  ridge: RidgedParams;
  /** Máscara del claro-origen: plano dentro de `rInner`, relieve pleno pasado `rOuter` (m desde (0,0)). */
  clearing: { rInner: number; rOuter: number };
};

/** Sub-semillas (XOR) para descorrelacionar capas que comparten `WORLD_SEED`. Constantes fijas. */
export const SUBSEED = {
  base: 0x00000000,
  ridge: 0x1b56c4f9,
  // Clima (S4.2): tres campos independientes por sub-semilla distinta (temp ⟂ humedad). La altitud
  // climática subsume la continentalidad (dónde hay montañas): la decide el bioma, no un campo aparte.
  climateTemp: 0x3c6ef372,
  climateHumid: 0x9e3779b1,
  climateAlt: 0x2545f491,
  // Selección por CELDAS (Voronoi + Perlin, S4.2 — modelo elegido por Carlos): jitter del centro de
  // celda, jitter de clima por celda (coherencia suave) y warp Perlin del punto de consulta.
  cellJitterX: 0x27d4eb2f,
  cellJitterZ: 0x165667b1,
  cellClimateT: 0x85ebca6b,
  cellClimateH: 0xc2b2ae35,
  cellClimateA: 0x27d4eb2d,
  cellWarp: 0x9e3779b9,
  // Agua (S4.3 / D116): descorrelacionan la red fluvial y la siembra de cuencas de lago del resto.
  river: 0x6a09e667,
  lakeBasin: 0xbb67ae85,
  // Forma ORGÁNICA de la orilla del lago (S5): warp determinista de la distancia radial → el cuerpo del
  // agua deja de ser un círculo. Sub-stream propio para no heredar patrones de otra capa.
  lakeShore: 0x94d049bb,
} as const;

/** Configuración por defecto — punto de partida afinable/congelable. */
export const DEFAULT_TERRAIN: TerrainConfig = {
  fbm: { octaves: 5, lacunarity: 2, frequency: 1 / 320 },
  warp: { strength: 55, offsets: [5.2, 1.3, 8.3, 2.8] },
  ridge: { octaves: 4, lacunarity: 2, gain: 0.5, frequency: 1 / 460, offset: 1 },
  clearing: { rInner: 24, rOuter: 92 },
};
