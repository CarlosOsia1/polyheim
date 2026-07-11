/**
 * Relieve por bioma (S4.2) — mezcla los `ReliefParams` de los biomas por sus pesos CONTINUOS (los de las
 * celdas, `biomeWeightsAtInto`), de modo que el terreno cambia de carácter según el bioma SIN costura de
 * altura en las fronteras (se interpolan PARÁMETROS, no se elige un ganador). `heightAt` consume esto en
 * vez de una config fija → cada región tiene su amplitud, montañosidad, rugosidad y elevación propias.
 *
 * SIN asignar en el hot path (§7): usa un scratch de pesos y escribe en un `out` provisto.
 * Pura y determinista (cliente=servidor bit a bit): mismos pesos ⇒ mismo relieve.
 */

import { TERRAIN_BIOMES } from './catalog';
import { biomeWeightsAtInto } from './cells';
import type { ReliefParams } from './types';

/** Scratch de pesos (mono-hilo: el mallado corre en un solo hilo/worker → reutilizar es seguro). */
const _w = new Float64Array(TERRAIN_BIOMES.length);

/** Mezcla los `relief` de todos los biomas por un vector de pesos (Σ=1). Escribe en `out`. */
export function blendReliefFromWeights(out: ReliefParams, w: Float64Array): void {
  let amplitude = 0,
    ridgeAmplitude = 0,
    mountain = 0,
    gain = 0,
    baseBias = 0;
  for (let i = 0; i < TERRAIN_BIOMES.length; i++) {
    const wi = w[i]!;
    const r = TERRAIN_BIOMES[i]!.relief;
    amplitude += wi * r.amplitude;
    ridgeAmplitude += wi * r.ridgeAmplitude;
    mountain += wi * r.mountain;
    gain += wi * r.gain;
    baseBias += wi * r.baseBias;
  }
  out.amplitude = amplitude;
  out.ridgeAmplitude = ridgeAmplitude;
  out.mountain = mountain;
  out.gain = gain;
  out.baseBias = baseBias;
}

/**
 * Scratch por defecto (mono-hilo). OJO/footgun: `reliefAt` devuelve por defecto `_relief` COMPARTIDO; el
 * llamador debe leer los campos ANTES de la próxima llamada, o pasar su propio `out`.
 */
const _relief: ReliefParams = { amplitude: 0, ridgeAmplitude: 0, mountain: 0, gain: 0, baseBias: 0 };

/** Relieve mezclado en (x,z) del mundo (por el modelo de celdas). Escribe en `out` (scratch por defecto). */
export function reliefAt(seed: number, x: number, z: number, out: ReliefParams = _relief): ReliefParams {
  biomeWeightsAtInto(_w, seed, x, z);
  blendReliefFromWeights(out, _w);
  return out;
}
