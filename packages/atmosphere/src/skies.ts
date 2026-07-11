/**
 * Cielos por bioma (S4.2-H2.5) — catálogo de presets de CIELO como DATO, indexados por `skyId`.
 *
 * Decisión de Carlos (2026-07-03): el MOTOR de atmósfera se congela; los CIELOS se extienden como datos
 * por bioma. Esto es el registro que lo hace posible sin tocar el motor (Open/Closed): cada bioma de
 * `@polyheim/terrain` referencia un `skyId`, y el cliente resuelve el ciclo correspondiente con la MISMA
 * `resolveAtmosphere`. v1 = los 3 ciclos ya aprobados (celeste/tundra/dunas), preservados bit a bit;
 * añadir un cielo propio de un bioma es agregar una fila aquí (+ el linter de gamut lo valida) y
 * apuntar su `skyId` en el catálogo de terreno.
 */

import { CELESTIAL_CYCLE } from './presets';
import { TUNDRA_CYCLE, DUNES_CYCLE } from './biomes';
import type { AtmosphereKeyframe } from './types';

/** Presets de cielo por id. Las claves son los `skyId` que referencia el catálogo de biomas. */
export const SKIES: Readonly<Record<string, AtmosphereKeyframe[]>> = {
  celeste: CELESTIAL_CYCLE,
  tundra: TUNDRA_CYCLE,
  dunas: DUNES_CYCLE,
};

/** Ids de cielo disponibles (para linter/tests de contrato con el catálogo de terreno). */
export const SKY_PRESET_IDS: readonly string[] = Object.keys(SKIES);

/** Ciclo de un cielo por id; cae al cielo celeste (baseline) si el id no existe (nunca rompe el render). */
export function skyCycleById(id: string): AtmosphereKeyframe[] {
  return SKIES[id] ?? CELESTIAL_CYCLE;
}
