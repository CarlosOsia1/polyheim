/**
 * fBm (fractional Brownian motion) — apila octavas de ruido para relieve auto-similar (S4.1-H1).
 *
 * Patrón canónico (Book of Shaders / iq / Musgrave): por octava, `frequency *= lacunarity` y
 * `amplitude *= gain`, sumando `amplitude · noise(freq·p)`. Se NORMALIZA por la suma de amplitudes
 * para mantener el rango ~[-1, 1] (olvidarlo satura la altura). La suma va SIEMPRE en el mismo orden
 * (baja→alta frecuencia) para que el resultado en coma flotante sea idéntico cliente=servidor.
 */

import type { Noise2 } from '../types';

export type FbmParams = {
  octaves: number;
  lacunarity: number;
  gain: number;
  /** Frecuencia de la primera octava (1/metros): una feature grande cada ~1/frequency m. */
  frequency: number;
};

/** fBm de `noise` en `(x, z)`, normalizado a ~[-1, 1]. Puro y determinista. */
export function fbm(noise: Noise2, x: number, z: number, p: FbmParams): number {
  let freq = p.frequency;
  let amp = 1;
  let sum = 0;
  let norm = 0;
  for (let o = 0; o < p.octaves; o++) {
    sum += amp * noise(x * freq, z * freq);
    norm += amp;
    freq *= p.lacunarity;
    amp *= p.gain;
  }
  return norm > 0 ? sum / norm : 0;
}
