/**
 * Domain warping de iq (S4.1-H1) — el cambio de MAYOR impacto visual por línea de código.
 *
 * En vez de evaluar la altura en `(x, z)`, se evalúa en `(x, z) + W·(field(x+offA), field(x+offB))`:
 * distorsionar el DOMINIO antes de muestrear hace que las curvas de nivel dejen de ser blobs
 * redondeados y empiecen a fluir, ramificarse y meandrear como erosión real — "gratis" comparado con
 * simular erosión. Los offsets son CONSTANTES literales (nunca aleatorios): todo sigue siendo puro.
 * `W` moderado (0.5–1.5 × tamaño de feature): un W alto crea overhangs imposibles en 2.5D.
 */

import type { Noise2 } from '../types';

export type WarpParams = {
  /** Fuerza del desplazamiento (en metros; comparable al tamaño de feature). */
  strength: number;
  /** Offsets constantes `[ax, az, bx, bz]` para descorrelacionar las dos componentes del warp. */
  offsets: readonly [number, number, number, number];
};

/** Coordenadas warpeadas: `(x, z)` desplazado por el propio `field`. 1 nivel de warp (iq). */
export function warpCoords(
  field: Noise2,
  x: number,
  z: number,
  p: WarpParams,
): { x: number; z: number } {
  const ox = field(x + p.offsets[0], z + p.offsets[1]);
  const oz = field(x + p.offsets[2], z + p.offsets[3]);
  return { x: x + p.strength * ox, z: z + p.strength * oz };
}
