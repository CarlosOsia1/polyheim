/**
 * Siembra de especies — CAPA DE RENDER (S4.2-H4): envuelve el núcleo PURO compartido (`scatterChunkInto`
 * de `@polyheim/terrain`, que también usa la colisión del server) y le AÑADE el color por instancia. El color
 * no vive en el núcleo (evita que `@polyheim/terrain` dependa de `@polyheim/shared`): el núcleo devuelve las semillas
 * crudas del rng (`c0..c2`) y aquí se mapean a OKLCH con los MISMOS rangos del bosque del claro
 * (`FOREST_LAYOUT`, fuente única §1.1-O). Determinista por (seed, chunk): mismas posiciones que la colisión.
 */

import { scatterChunkInto, type ScatterInstance } from '@polyheim/terrain';
import { FOREST_LAYOUT } from '@polyheim/shared';

export type ScatterItem = {
  /** id de especie del catálogo (pino/roble/abedul/acacia/aguja/roca). */
  species: string;
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  /** Variación de color OKLCH por instancia (los rangos del claro): dL luminosidad, dC FACTOR de croma, dH matiz. */
  dL: number;
  dC: number;
  dH: number;
};

const _scratch: ScatterInstance[] = [];

/** Siembra el chunk `(cx,cz)` para el RENDER (con color); escribe en `out` (sin asignar). */
export function placeScatterInto(out: ScatterItem[], seed: number, cx: number, cz: number): void {
  scatterChunkInto(_scratch, seed, cx, cz);
  out.length = 0;
  for (const it of _scratch) {
    out.push({
      species: it.species,
      x: it.x,
      y: it.y,
      z: it.z,
      scale: it.scale,
      rotY: it.rotY,
      dL: (it.c0 - 0.5) * 2 * FOREST_LAYOUT.tintLight,
      dC: FOREST_LAYOUT.tintChromaMin + it.c1 * (FOREST_LAYOUT.tintChromaMax - FOREST_LAYOUT.tintChromaMin),
      dH: (it.c2 - 0.5) * 2 * FOREST_LAYOUT.tintHueDeg + FOREST_LAYOUT.tintHueBiasDeg,
    });
  }
}

/** Versión que asigna (para tests/observabilidad). */
export function placeScatter(seed: number, cx: number, cz: number): ScatterItem[] {
  const out: ScatterItem[] = [];
  placeScatterInto(out, seed, cx, cz);
  return out;
}
