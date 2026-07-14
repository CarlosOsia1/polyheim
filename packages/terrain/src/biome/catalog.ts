/**
 * Catálogo de biomas (S4.2-H1) — la tabla de Whittaker de OSIA como DATOS. Cada bioma se ubica por su
 * centro en el espacio de clima (temperatura × humedad × altitud); el mundo asigna a cada punto el
 * bioma más cercano (`biomeAt`) y mezcla parámetros por pesos continuos (`biomeWeights`) en las
 * fronteras. Afinar el mundo = mover estos centros (dato), no tocar lógica.
 *
 * v1 = 10 biomas (secos y templados). La ribera/humedal llega con S4.3 (necesita la hidrología).
 * Las columnas de suelo/especies las añaden S4.2-H3/H4 sobre estas mismas filas.
 */

import type { SoilBaseId, SpeciesDensity, TerrainBiome } from './types';

/** Constructor breve de una densidad de especie (S4.2-H4) para mantener el catálogo legible. */
const sp = (id: string, perChunk: number, maxSlope: number, minScale: number, maxScale: number): SpeciesDensity => ({
  id,
  perChunk,
  maxSlope,
  minScale,
  maxScale,
});

// Los 3 colores BASE que Carlos ama (los 3 biomas originales) — TODO suelo es una variación de una de
// estas (regla de Carlos 2026-07-05). Trazados de la identidad de cada mundo original: el verde del claro
// (bosque-celeste), el pálido frío de la tundra, el dorado cálido de las dunas. Afinables como dato.
export const SOIL_BASES: Record<SoilBaseId, string> = {
  templado: '#1d2a24', // verde del claro/bosque-celeste (el que ya existía)
  tundra: '#c3ccd4', //   pálido frío nevado
  desierto: '#cbb488', // dorado cálido de arena
};

/**
 * Color BASE del AGUA por familia de bioma (S4.3/D116) — el agua reacciona al bioma como todo lo natural
 * (regla D-agua). 3 familias que reflejan las 3 bases de suelo (regla de Carlos): agua clara teal en lo
 * templado, fría pálida en tundra, turbia verde-teal en desierto. La ESTACIÓN la desplaza aparte
 * (superficie 'agua' en @polyheim/atmosphere). Afinable como dato (sin tocar lógica).
 */
export const WATER_BASES: Record<SoilBaseId, string> = {
  templado: '#2f8fb0', // AZUL-teal claro y vivo (lagos templados de bosque)
  tundra: '#8fb2cf', //   AZUL-GRIS pálido glacial (deshielo/hielo)
  desierto: '#5f8a4e', // VERDE turbio de charca/oasis (mineral/algas) — claramente distinto del teal
};

// Relieve por bioma (S4.2-H2): amplitud/cordillera en metros; mountain 0..1; gain rugosidad; baseBias
// elevación (m). El carácter (llano/rodante/montañoso, suave/rugoso, bajo/alto) sale de estos 5
// parámetros; se mezclan por pesos continuos (`reliefAt`). Punto de partida afinable/congelable (panel H7).
//
// `skyId` (S4.2-H2.5): a qué CIELO pertenece el bioma (preset en `@polyheim/atmosphere`). v1 reusa los 3
// cielos ya aprobados por Carlos, asignados por clima: templados → `celeste`, tierras altas frías →
// `tundra`, secos cálidos → `dunas`. Añadir un cielo propio por bioma = crear su preset (dato) y
// apuntar aquí; el mundo lo mezcla en las fronteras (`skyBlendAt`). Sin costura: el cielo cruza suave.
// `soil` = variación OKLCH sobre una de las 3 bases (regla de Carlos): los 3 'héroe' (pradera,
// taiga-nevada, dunas-doradas) van con offset CERO = la base exacta; los demás son desplazamientos
// suaves de su familia (verde templado / frío tundra / dorado desierto). Afinar = mover estos números.
// `species` (S4.2-H4): árboles/rocas/plantas propios de cada bioma (dato; el render los mapea). El
// "dorado" del bosque-dorado, la nieve de la taiga, lo pelado del desierto: la IDENTIDAD la dan las
// especies (por eso el suelo puede ser cohesivo). `perChunk` = instancias por chunk de 64 m a densidad plena.
export const TERRAIN_BIOMES: readonly TerrainBiome[] = [
  // Llanos suaves (el hogar): colinas bajas, casi sin cordillera. — familia TEMPLADO (verde del claro).
  { id: 'pradera', skyId: 'celeste', soil: { base: 'templado', dL: 0, dC: 1, dHdeg: 0 }, species: [sp('pino', 2, 0.62, 0.8, 1.3), sp('roca', 1, 1.2, 0.6, 1.1)], climate: { temp: 0.55, humid: 0.5, alt: 0.35 }, relief: { amplitude: 8, ridgeAmplitude: 10, mountain: 0.05, gain: 0.5, baseBias: 0 }, grass: 70 },
  { id: 'campo-flores', skyId: 'celeste', soil: { base: 'templado', dL: 0.07, dC: 1.3, dHdeg: -12 }, species: [sp('roble', 3, 0.62, 0.8, 1.3), sp('pino', 1, 0.62, 0.8, 1.2)], climate: { temp: 0.62, humid: 0.58, alt: 0.3 }, relief: { amplitude: 6, ridgeAmplitude: 6, mountain: 0.03, gain: 0.42, baseBias: 0 }, grass: 85 },
  // Bosques: colinas rodantes con algo de relieve. Familia templada COHESIVA (verdes), pero con una
  // ESCALERA de luminosidad perceptible; el "dorado" del bosque-dorado lo dan sus ÁRBOLES (roble), no el suelo.
  { id: 'bosque-templado', skyId: 'celeste', soil: { base: 'templado', dL: -0.05, dC: 1, dHdeg: 6 }, species: [sp('pino', 46, 0.62, 0.85, 1.5)], climate: { temp: 0.5, humid: 0.86, alt: 0.4 }, relief: { amplitude: 14, ridgeAmplitude: 22, mountain: 0.22, gain: 0.5, baseBias: 2 }, grass: 45 },
  { id: 'bosque-dorado', skyId: 'celeste', soil: { base: 'templado', dL: 0.05, dC: 1.4, dHdeg: -32 }, species: [sp('roble', 34, 0.62, 0.85, 1.45), sp('pino', 8, 0.62, 0.8, 1.3)], climate: { temp: 0.56, humid: 0.68, alt: 0.42 }, relief: { amplitude: 12, ridgeAmplitude: 16, mountain: 0.15, gain: 0.5, baseBias: 1 }, grass: 50 },
  { id: 'bosque-abedules', skyId: 'celeste', soil: { base: 'templado', dL: 0.03, dC: 0.7, dHdeg: 10 }, species: [sp('abedul', 40, 0.6, 0.9, 1.5)], climate: { temp: 0.4, humid: 0.78, alt: 0.52 }, relief: { amplitude: 13, ridgeAmplitude: 20, mountain: 0.25, gain: 0.5, baseBias: 4 }, grass: 48 },
  // Tierras altas frías → cielo de tundra (azul frío, estrellas brillantes). — familia TUNDRA (frío).
  { id: 'taiga-nevada', skyId: 'tundra', soil: { base: 'tundra', dL: 0, dC: 1, dHdeg: 0 }, species: [sp('pino', 18, 0.66, 0.8, 1.4), sp('roca', 3, 1.2, 0.6, 1.2)], climate: { temp: 0.22, humid: 0.45, alt: 0.62 }, relief: { amplitude: 18, ridgeAmplitude: 42, mountain: 0.5, gain: 0.52, baseBias: 9 }, grass: 22 },
  // Alta montaña: cordilleras afiladas y altas (nieve/roca aún más pálida). Sin árboles: rocas y agujas.
  { id: 'cumbre', skyId: 'tundra', soil: { base: 'tundra', dL: 0.04, dC: 0.7, dHdeg: 0 }, species: [sp('aguja', 10, 1.35, 0.9, 1.8), sp('roca', 14, 1.3, 0.7, 1.5)], climate: { temp: 0.12, humid: 0.5, alt: 0.95 }, relief: { amplitude: 22, ridgeAmplitude: 98, mountain: 1, gain: 0.58, baseBias: 22 }, grass: 3 },
  // Secos → cielo de dunas (cálido, ocre, púrpura de noche). — familia DESIERTO (dorado).
  { id: 'sabana-seca', skyId: 'dunas', soil: { base: 'desierto', dL: -0.06, dC: 1.1, dHdeg: 18 }, species: [sp('acacia', 5, 0.5, 0.9, 1.4), sp('roca', 2, 1.2, 0.6, 1.1)], climate: { temp: 0.76, humid: 0.3, alt: 0.3 }, relief: { amplitude: 7, ridgeAmplitude: 8, mountain: 0.05, gain: 0.42, baseBias: 0 }, grass: 18 },
  { id: 'badlands', skyId: 'dunas', soil: { base: 'desierto', dL: -0.1, dC: 1.3, dHdeg: -35 }, species: [sp('roca', 16, 1.3, 0.7, 1.5), sp('aguja', 4, 1.35, 0.9, 1.7)], climate: { temp: 0.82, humid: 0.16, alt: 0.48 }, relief: { amplitude: 16, ridgeAmplitude: 46, mountain: 0.5, gain: 0.6, baseBias: 6 }, grass: 5 },
  { id: 'dunas-doradas', skyId: 'dunas', soil: { base: 'desierto', dL: 0, dC: 1, dHdeg: 0 }, species: [sp('roca', 2, 1.1, 0.6, 1)], climate: { temp: 0.92, humid: 0.08, alt: 0.24 }, relief: { amplitude: 12, ridgeAmplitude: 4, mountain: 0, gain: 0.32, baseBias: 0 }, grass: 0 },
] as const;

/** Índice de un bioma por id (para tests/observabilidad). −1 si no existe. */
export function biomeIndex(id: string): number {
  return TERRAIN_BIOMES.findIndex((b) => b.id === id);
}
