/**
 * Ridged multifractal (Musgrave) — cordilleras con crestas afiladas (S4.1-H1).
 *
 * `n = offset - |noise|` invierte los valles en crestas; elevarlo al cuadrado las afila; y modular la
 * amplitud de cada octava por el resultado de la anterior (`weight`) hace que lo rugoso se vuelva más
 * rugoso y lo liso más liso — cordilleras nítidas con valles planos, imposible con fBm puro. El clamp
 * del `weight` a [0, 1] es OBLIGATORIO o la realimentación explota. Se usa como una CAPA que se mezcla
 * con el fBm base según la "montañosidad" (continentalidad) — no para TODO el terreno.
 *
 * Salida en ~[0, 1] (no [-1, 1]): son crestas, no ondulación centrada en cero.
 */

import { clamp01 } from '@polyheim/atmosphere';
import type { Noise2 } from '../types';

export type RidgedParams = {
  octaves: number;
  lacunarity: number;
  gain: number;
  frequency: number;
  /** Nitidez del pico: ~1.0. Muy alto = espigas imposibles; muy bajo = todo se aplana. */
  offset: number;
};

export function ridged(noise: Noise2, x: number, z: number, p: RidgedParams): number {
  let freq = p.frequency;
  let amp = 1;
  let sum = 0;
  let norm = 0;
  let weight = 1;
  for (let o = 0; o < p.octaves; o++) {
    let n = p.offset - Math.abs(noise(x * freq, z * freq));
    n *= n; // afila la cresta
    n *= weight; // realimentación multifractal
    weight = clamp01(n * p.gain); // clamp OBLIGATORIO (si no, explota)
    sum += n * amp;
    norm += amp;
    freq *= p.lacunarity;
    amp *= p.gain;
  }
  return norm > 0 ? sum / norm : 0;
}
