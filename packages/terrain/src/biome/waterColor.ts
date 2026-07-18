/**
 * Color de AGUA por bioma MEZCLADO POR POSICIÓN (S6) — el análogo de `soil.ts` para el agua. De la posición
 * del mundo al color base del agua, mezclado por los pesos de bioma de las CELDAS en OKLab (sin costura, con
 * transiciones LARGAS y naturales: los pesos de bioma se difuminan sobre ~300 m, ver `cells.ts`).
 *
 * ⭐ Reemplaza el WINNER-TAKE-ALL de `waterBaseAt` (que picaba el bioma GANADOR → saltaba de golpe en las
 * fronteras = el «flip verde↔azul» dentro de un mismo cuerpo de agua que confundía a Carlos). Aquí el color
 * DEGRADA lento: el agua de un río que cruza biomas pasa de un color al otro en un tramo largo, sin cortes
 * (pedido de Carlos, S6; pensado para los RÍOS de P4). Cada bioma aporta su FAMILIA de agua (`WATER_BASES`).
 *
 * PURO/determinista (cliente=servidor bit a bit); COSMÉTICO (client-only, D117). El NIVEL/profundidad para la
 * FÍSICA NO se toca: vive en `water.ts` (D116). Es a `waterBaseAt` lo que `soilLinearAt` es a la familia de suelo.
 */

import { hexToRGB, rgbToOklab, oklabToRGB, srgbToLinear } from '@polyheim/atmosphere';
import { biomeWeightsAtInto } from './cells';
import { TERRAIN_BIOMES, WATER_BASES } from './catalog';

/** Color de agua de cada bioma en OKLab [L,a,b] (su familia `WATER_BASES`), en orden del catálogo (resuelto 1×). */
const WATER_OKLAB: readonly [number, number, number][] = TERRAIN_BIOMES.map((b) =>
  rgbToOklab(hexToRGB(WATER_BASES[b.soil.base])),
);

/** Scratch de pesos (mono-hilo). */
const _w = new Float64Array(TERRAIN_BIOMES.length);

/**
 * Color de agua LINEAR (r,g,b ∈ [0,1]) para un vector de pesos de bioma (Σ=1) → `out[o..o+2]`. Mezcla el color
 * de cada bioma EN OKLab (convex → sin costura ni barro) y pasa a linear (espacio de trabajo del renderer).
 * Puro/testeable, igual que `soilLinearFromWeights`.
 */
export function waterBaseLinearFromWeights(out: Float32Array, o: number, w: Float64Array): void {
  let L = 0;
  let a = 0;
  let b = 0;
  for (let i = 0; i < TERRAIN_BIOMES.length; i++) {
    const wi = w[i]!;
    const s = WATER_OKLAB[i]!;
    L += wi * s[0];
    a += wi * s[1];
    b += wi * s[2];
  }
  const srgb = oklabToRGB(L, a, b); // sRGB clampado al cubo
  out[o] = srgbToLinear(srgb[0]);
  out[o + 1] = srgbToLinear(srgb[1]);
  out[o + 2] = srgbToLinear(srgb[2]);
}

/** Color de agua LINEAR en (x,z) del mundo (mezclado por pesos de bioma) → `out[o..o+2]`. Degradado largo/natural. */
export function waterBaseLinearAt(seed: number, x: number, z: number, out: Float32Array, o: number): void {
  biomeWeightsAtInto(_w, seed, x, z);
  waterBaseLinearFromWeights(out, o, _w);
}
