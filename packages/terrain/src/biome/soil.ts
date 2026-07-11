/**
 * Color de suelo por bioma (S4.2-H3) — de la posición del mundo al color de tierra, mezclado por los
 * pesos de bioma de las CELDAS en OKLab (sin costura, como el relieve). Cada bioma define su color como
 * una VARIACIÓN sobre una de las 3 BASES que Carlos ama (templado/tundra/desierto): aquí las resolvemos
 * una vez (`varyFoliage`, OKLCH) y las guardamos en OKLab; el color de un punto = Σ pesos·oklab(bioma) →
 * linear (el espacio de trabajo del renderer). PURO/determinista; COSMÉTICO (client-only) con disciplina.
 */

import { hexToRGB, rgbToOklab, oklabToRGB, srgbToLinear, varyFoliage } from '@polyheim/atmosphere';
import { biomeWeightsAtInto } from './cells';
import { TERRAIN_BIOMES, SOIL_BASES } from './catalog';

/** Color de suelo RESUELTO de cada bioma en OKLab [L,a,b] (base + variación OKLCH), en orden del catálogo. */
const SOIL_OKLAB: readonly [number, number, number][] = TERRAIN_BIOMES.map((b) => {
  const baseRgb = hexToRGB(SOIL_BASES[b.soil.base]);
  return rgbToOklab(varyFoliage(baseRgb, b.soil.dL, b.soil.dC, b.soil.dHdeg));
});

/** Scratch de pesos (mono-hilo). */
const _w = new Float64Array(TERRAIN_BIOMES.length);

/**
 * Color de suelo LINEAR (r,g,b ∈ [0,1]) para un vector de pesos de bioma (Σ=1), ESCRITO en `out[o..o+2]`.
 * Mezcla el color de cada bioma EN OKLab (convex → sin costura) y pasa a linear. Puro/testeable.
 */
export function soilLinearFromWeights(out: Float32Array, o: number, w: Float64Array): void {
  let L = 0;
  let a = 0;
  let b = 0;
  for (let i = 0; i < TERRAIN_BIOMES.length; i++) {
    const wi = w[i]!;
    const s = SOIL_OKLAB[i]!;
    L += wi * s[0];
    a += wi * s[1];
    b += wi * s[2];
  }
  const srgb = oklabToRGB(L, a, b); // sRGB clampado al cubo
  out[o] = srgbToLinear(srgb[0]);
  out[o + 1] = srgbToLinear(srgb[1]);
  out[o + 2] = srgbToLinear(srgb[2]);
}

/** Color de suelo LINEAR en (x,z) del mundo (por el modelo de celdas) → `out[o..o+2]`. */
export function soilLinearAt(seed: number, x: number, z: number, out: Float32Array, o: number): void {
  biomeWeightsAtInto(_w, seed, x, z);
  soilLinearFromWeights(out, o, _w);
}
