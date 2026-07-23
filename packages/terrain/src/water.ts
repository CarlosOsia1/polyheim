/**
 * Agua procedural (S4.3 / D116 · D145-REVERTIDA) — la FUENTE ÚNICA DE VERDAD del nivel de agua, PURA y
 * DETERMINISTA (bit a bit cliente=servidor, como todo el paquete: sin Three, sin red, sin `Math.random`/
 * `Date.now`). La consumen los TRES: la física de nado (server), la predicción (cliente) y el render
 * (superficie + banda de espuma). El oleaje/espuma es COSMÉTICO y vive solo en el cliente.
 *
 * Modelo vigente (decisión de Carlos, D145: «quitemos todos los lagos, quedémonos solo con los ríos»):
 * SOLO RÍOS por drenaje (D125): polilíneas por el grafo (`riverNet.ts`) → valles tallados → lámina horneada,
 * con el cierre redondo de extremos del render (D144). Los 2 lagos-test de S5 y los lagos procedurales
 * (D145 v1-v3) fueron ELIMINADOS; `WATER_KIND.lake` se conserva en el protocolo por si los lagos regresan.
 * Todo BOUNDED por el piso, re-derivable por semilla — JAMÁS flood global.
 *
 * NOTA de dependencias: ciclo A NIVEL DE FUNCIÓN con `height.ts` (water importa `heightAt`; height compone
 * `composeRiver` en `surfaceHeightAt`). SEGURO en ESM: ninguna se llama en la carga del módulo.
 */

import { heightAt, surfaceHeightAt } from './height';
import { nearestRiverAt, riverFloorAt, smin, RIVER_RIM_SOFT, RIVER_CONTAIN_SLACK } from './riverNet';

/** Tipo de cuerpo de agua (u8 compacto para el cable/lógica). `lake` reservado (sin lagos hoy, D145). */
export const WATER_KIND = { lake: 0, river: 1 } as const;
export type WaterKind = (typeof WATER_KIND)[keyof typeof WATER_KIND];

/** Muestra de agua en (x,z): cota de la superficie + tipo + profundidad (nivel − suelo). */
export type WaterSample = {
  /** Cota Y de la SUPERFICIE del agua (determinista, congelada por semilla de cuenca/región). */
  level: number;
  /** 0 = lago (reservado) · 1 = río. */
  kind: WaterKind;
  /** Profundidad = level − surfaceHeightAt(x,z), ≥ 0. Alimenta el gradiente de color del render. */
  depth: number;
};

/** Margen (m) del CORREDOR de agua de RÍO tras el semiancho = el PIE DEL VALLE completo (D126: el agua es el
 *  paso final SOBRE el valle). La FÍSICA (`riverAt`) y el RENDER (malla del cliente) usan EXACTAMENTE este
 *  mismo ancho → lo que VES es con lo que INTERACTÚAS. El cliente importa esta constante.
 *  ⚠️ LITERAL a propósito (== RIVER_VALLEY_HALF, test-guardián en water.test.ts): leer el binding de riverNet
 *  AQUÍ (nivel de módulo) revienta por TDZ cuando la evaluación del ciclo height↔water↔riverNet entra por
 *  riverNet (p. ej. su test). La regla del ciclo es: bindings solo DENTRO de funciones, jamás en la carga. */
export const RIVER_WATER_MARGIN = 10;

/**
 * Talla el valle del río en `base` (surfaceHeightAt): `smin(pisoMultiRío, terreno)`. SOLO HUNDE (smin ≤ base →
 * sin «montañas»); el piso combina TODOS los ríos cercanos (`riverFloorAt`) → sin acantilado en confluencias;
 * la unión valle↔terreno la redondea el smin. C1 → normal continua.
 */
export function composeRiver(seed: number, x: number, z: number, base: number): number {
  const floor = riverFloorAt(seed, x, z);
  if (floor === null) return base;
  return smin(floor, base, RIVER_RIM_SOFT);
}

/**
 * Muestra de agua de RÍO en (x,z), o `null`. El agua vive DENTRO del cauce (`dist ≤ half`); el valle es tierra.
 * La profundidad se mide contra `surfaceHeightAt` (que ya incluye la talla) → > 0 en el cauce, 0 en la orilla.
 */
function riverAt(seed: number, x: number, z: number): WaterSample | null {
  const hit = nearestRiverAt(seed, x, z);
  if (hit === null || hit.dist > hit.half + RIVER_WATER_MARGIN) return null; // fuera del CORREDOR (mismo ancho que la malla)
  // CONTENCIÓN NATURAL (D126, fix «agua en el aire»): sin agua donde el terreno ORIGINAL no podía contenerla
  // (laderas/bordes de meseta bajo la lámina). `heightAt` va ANTES que `surfaceHeightAt` (mucho más barato).
  if (heightAt(seed, x, z) < hit.level - RIVER_CONTAIN_SLACK) return null;
  const surf = surfaceHeightAt(seed, x, z);
  const depth = hit.level - surf;
  if (depth <= 0) return null; // el terreno alcanza/supera la lámina → seco (mismo criterio que el depth-clip del render)
  return { level: hit.level, kind: WATER_KIND.river, depth };
}

/**
 * Nivel de agua en (x,z), o `null` si es tierra seca. FUENTE ÚNICA de verdad del agua (física + render).
 * Hoy = solo RÍOS (D145: los lagos se eliminaron por decisión de Carlos).
 */
export function waterLevelAt(seed: number, x: number, z: number): WaterSample | null {
  return riverAt(seed, x, z);
}
