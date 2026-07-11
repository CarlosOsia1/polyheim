/**
 * Máscara del claro-ORIGEN (S4.1-H1). El claro actual (plaza del monolito) es el ORIGEN del mundo
 * continuo: el spawn en (0,0) debe quedar PLANO e indistinguible del claro que ya gusta. Se consigue
 * atenuando el relieve hacia cero cerca del origen con un `smoothstep` radial: 0 dentro de `rInner`
 * (plano), 1 pasado `rOuter` (relieve pleno), transición suave entre medias.
 *
 * Es el "island falloff" de Sebastian Lague pero INVERTIDO: plaza plana en el centro en vez de isla.
 */

import { smoothstep } from '@polyheim/atmosphere';
import type { TerrainConfig } from './config';

/** Factor de relieve en (x,z): 0 en el claro (plano), 1 lejos del origen. */
export function clearingFactor(cfg: TerrainConfig, x: number, z: number): number {
  const dist = Math.sqrt(x * x + z * z);
  const { rInner, rOuter } = cfg.clearing;
  const span = rOuter - rInner;
  return span > 0 ? smoothstep((dist - rInner) / span) : dist < rInner ? 0 : 1;
}
