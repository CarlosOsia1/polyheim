/**
 * Campos de clima (S4.2-H1) — temperatura, humedad y altitud como campos de ruido de MUY baja
 * frecuencia (a lo Minecraft: multi-noise, NO Voronoi → fronteras orgánicas y continuas que casan
 * entre chunks sin estado). Puros y deterministas (misma disciplina que el relieve).
 *
 * Cada campo se remapea a [0,1]. El fBm se concentra cerca de 0, así que se aplica un `spread`
 * (contraste) medido para que el campo cubra bien [0,1] y TODOS los biomas —incluidos los extremos
 * (dunas tórridas, cumbres gélidas)— sean alcanzables. La temperatura además se enfría con la altitud
 * (lapse rate perceptual) usando el campo de altitud INDEPENDIENTE del relieve detallado → sin
 * dependencia circular (el relieve por bioma de H2 no realimenta el clima).
 */

import { clamp01 } from '@polyheim/atmosphere';
import { noise2 } from '../noise/openSimplex2';
import { fbm, type FbmParams } from '../field/fbm';
import { SUBSEED } from '../config';
import type { Noise2 } from '../types';

export type ClimateConfig = {
  temp: FbmParams;
  humid: FbmParams;
  alt: FbmParams;
  /** Contraste del remapeo a [0,1]: >1 ensancha el campo hacia los extremos (medido, no adivinado). */
  spread: number;
  /** Cuánto enfría la altitud a la temperatura (0..1): tierras altas más frías. */
  altCooling: number;
};

/**
 * Config por defecto. En el modelo por CELDAS (S4.2), el clima se muestrea en el CENTRO de cada celda
 * para decidir su bioma (coherencia suave); ya NO se muestrea continuo por punto → las frecuencias
 * pueden ser más altas (regiones de clima más chicas → más variedad de zonas). Frecuencias en 1/metros.
 */
export const DEFAULT_CLIMATE: ClimateConfig = {
  temp: { octaves: 3, lacunarity: 2, gain: 0.5, frequency: 1 / 1200 },
  humid: { octaves: 3, lacunarity: 2, gain: 0.5, frequency: 1 / 1400 },
  alt: { octaves: 3, lacunarity: 2, gain: 0.5, frequency: 1 / 1700 },
  // spread MEDIDO (§7): ensancha el campo hacia los extremos para que los 10 biomas sean alcanzables.
  spread: 2.2,
  altCooling: 0.5,
};

/** Clima en un punto: los tres ejes 0..1. */
export type Climate = { temp: number; humid: number; alt: number };

// Sampler de módulo (§7: sin closure por llamada). Mono-hilo: `_cseed` se fija antes de cada fbm.
let _cseed = 0;
const _csampler: Noise2 = (x, z) => noise2(_cseed, x, z);

/** Campo de ruido remapeado a [0,1] con contraste `spread`, por sub-semilla propia (sin asignar). */
function field01(seed: number, sub: number, x: number, z: number, p: FbmParams, spread: number): number {
  _cseed = seed ^ sub;
  return clamp01(fbm(_csampler, x, z, p) * spread * 0.5 + 0.5);
}

/**
 * Clima combinado (S4.2) — calcula los tres ejes de una vez ESCRIBIENDO en `out`, evaluando la altitud
 * UNA sola vez (la temperatura la reusa para el enfriamiento). Puro. Lo usan las CELDAS para asignar el
 * bioma de cada celda por el clima de su centro.
 */
export function climateInto(out: Climate, seed: number, x: number, z: number, cfg: ClimateConfig = DEFAULT_CLIMATE): void {
  const alt = field01(seed, SUBSEED.climateAlt, x, z, cfg.alt, cfg.spread);
  const humid = field01(seed, SUBSEED.climateHumid, x, z, cfg.humid, cfg.spread);
  const base = field01(seed, SUBSEED.climateTemp, x, z, cfg.temp, cfg.spread);
  out.alt = alt;
  out.humid = humid;
  out.temp = clamp01(base - cfg.altCooling * (alt - 0.5)); // tierras altas más frías
}

/** Altitud/continentalidad climática 0..1 — campo INDEPENDIENTE del relieve detallado (rompe el ciclo). */
export function altitudeAt(seed: number, x: number, z: number, cfg: ClimateConfig = DEFAULT_CLIMATE): number {
  return field01(seed, SUBSEED.climateAlt, x, z, cfg.alt, cfg.spread);
}

/** Humedad 0..1 — independiente de la temperatura (sub-semilla distinta). */
export function humidityAt(seed: number, x: number, z: number, cfg: ClimateConfig = DEFAULT_CLIMATE): number {
  return field01(seed, SUBSEED.climateHumid, x, z, cfg.humid, cfg.spread);
}

/** Temperatura 0..1 — ruido base enfriado por la altitud (las tierras altas son más frías). */
export function temperatureAt(seed: number, x: number, z: number, cfg: ClimateConfig = DEFAULT_CLIMATE): number {
  const base = field01(seed, SUBSEED.climateTemp, x, z, cfg.temp, cfg.spread);
  const alt = altitudeAt(seed, x, z, cfg);
  return clamp01(base - cfg.altCooling * (alt - 0.5));
}
