/**
 * Agua procedural (S4.3 / D116) — la FUENTE ÚNICA DE VERDAD del nivel de agua, PURA y DETERMINISTA
 * (bit a bit cliente=servidor, como todo el paquete: sin Three, sin red, sin `Math.random`/`Date.now`).
 * La consumen los TRES: la física de nado (server), la predicción (cliente) y el render (superficie +
 * banda de espuma). El oleaje/espuma es COSMÉTICO y vive solo en el cliente — jamás toca esta capa.
 *
 * Modelo (D116, dirección de Carlos «realista dentro de la lógica del mundo»): híbrido con RÍOS como
 * motor (drenaje acotado por región) + LAGOS raros en CUENCAS reales. Todo BOUNDED por región,
 * re-derivable por hash — JAMÁS flood global.
 *
 * ESTADO: P1/P2 — LAGOS-TEST. Cada uno es una CUENCA CONTENIDA de ORILLA ORGÁNICA (S5): el vaso hunde el
 * centro y TALLA un labio que sube SOBRE el nivel en todo el perímetro, y su orilla NO es un círculo — la
 * distancia radial que rige el vaso se deforma con `shoreWarp` (fBm determinista acotado) → bahías y
 * penínsulas, sin islas. Así el agua queda contenida y NUNCA flota. Hay DOS lagos (S5) en biomas distintos
 * para comparar el color por bioma (D117): el 1 en `badlands` (desierto) y el 2 en `bosque-abedules`
 * (templado). Los lagos PROCEDURALES reales (P4) usarán Priority-Flood (nivel = punto de derrame).
 *
 * NOTA de dependencias: ciclo A NIVEL DE FUNCIÓN con `height.ts` (water importa `heightAt` para el
 * nivel; height importa `composeLakeTest` para tallar `surfaceHeightAt`). SEGURO en ESM: ninguna se
 * llama en la carga del módulo, solo dentro de funciones (binding vivo, resuelto al invocar).
 */

import { heightAt, surfaceHeightAt } from './height';
import { noise2 } from './noise/openSimplex2';
import { fbm } from './field/fbm';
import { SUBSEED } from './config';
import { nearestRiverAt, riverFloorAt, smin, RIVER_RIM_SOFT, RIVER_VALLEY_HALF, RIVER_CONTAIN_SLACK } from './riverNet';

/** Tipo de cuerpo de agua (u8 compacto para el cable/lógica). */
export const WATER_KIND = { lake: 0, river: 1 } as const;
export type WaterKind = (typeof WATER_KIND)[keyof typeof WATER_KIND];

/** Muestra de agua en (x,z): cota de la superficie + tipo + profundidad (nivel − suelo). */
export type WaterSample = {
  /** Cota Y de la SUPERFICIE del agua (determinista, congelada por semilla de cuenca/región). */
  level: number;
  /** 0 = lago · 1 = río. */
  kind: WaterKind;
  /** Profundidad = level − surfaceHeightAt(x,z), ≥ 0. Alimenta el gradiente de color del render. */
  depth: number;
};

/** Descriptor de un LAGO diseñado (cuenca contenida). Todos comparten la forma del vaso; cambia el centro. */
export type LakeDesc = {
  /** Centro del lago (mundo). */
  cx: number;
  cz: number;
  /** Radio de la lámina de agua: dentro, el suelo diseñado está bajo el nivel (hay agua). */
  rWater: number;
  /** Radio del LABIO/orilla: el suelo sube hasta `level + rim` (contiene el agua). */
  rRim: number;
  /** Radio de fundido: en [rRim, rBlend] el vaso diseñado se mezcla al terreno NATURAL. */
  rBlend: number;
  /** Fondo del vaso bajo el nivel (m) → nadable (≥3 m, D46). */
  depth: number;
  /** Cuánto sube el labio sobre el nivel (m) → contiene el agua desde todos los ángulos. */
  rim: number;
};

/**
 * LAGO-TEST 1 (P1/P2): cuenca diseñada y CONTENIDA en (130,−30), ~133 m del origen. Cae en el bioma
 * `badlands` (familia DESIERTO) → agua turbia verde-teal. Centro LIBRE de todos los puntos de los golden
 * de `height.test.ts` (el carve vive en `surfaceHeightAt`, no en `heightAt`).
 */
export const LAKE_TEST: LakeDesc = { cx: 130, cz: -30, rWater: 22, rRim: 32, rBlend: 52, depth: 5, rim: 1.5 };

/**
 * LAGO-TEST 2 (S5): mismo vaso en (224,74), bioma `bosque-abedules` (familia TEMPLADO) → agua teal clara —
 * sirve para COMPARAR el color del agua por bioma (D117). A ~140 m del lago 1: NO se solapan (rBlend·2=104 <
 * 140) y su carve NO alcanza los puntos dorados de `height.test.ts` ni la caja del golden de `water.test.ts`.
 */
export const LAKE_TEST_2: LakeDesc = { cx: 224, cz: 74, rWater: 22, rRim: 32, rBlend: 52, depth: 5, rim: 1.5 };

/** Todos los lagos diseñados. `waterLevelAt`/`composeLakeTest` iteran sobre ellos (no se solapan → orden estable). */
export const LAKES: readonly LakeDesc[] = [LAKE_TEST, LAKE_TEST_2];

/** smoothstep clásico (C1): 0 en edge0, 1 en edge1, suave (derivada 0 en ambos extremos). */
function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Nivel congelado de cada lago = altura NATURAL de su centro (memoizado por semilla; determinista). */
let _lvlSeed: number | null = null;
let _lvls: number[] = [];
function lakeLevel(seed: number, i: number): number {
  if (_lvlSeed !== seed) {
    _lvls = LAKES.map((l) => heightAt(seed, l.cx, l.cz));
    _lvlSeed = seed;
  }
  return _lvls[i]!;
}

/**
 * Warp de ORILLA (S5, «ningún cuerpo de agua es circular»): fBm determinista de baja frecuencia que
 * deforma la distancia radial → la orilla (y con ella lámina + labio + fundido) se vuelve ORGÁNICA.
 * Amplitud ACOTADA para que |∇shoreWarp| < 1 → dEff = d + shoreWarp es MONÓTONA por rayo ⇒ un solo contorno
 * de agua, NUNCA islas/anillos. ⚠️ Subir `amp` OBLIGA a bajar `frequency` y re-medir |∇| (el test lo veta).
 * Campo GLOBAL: cada lago lo muestrea en su posición (determinista). EXPORTADA: el render hornea el mismo offset.
 */
const SHORE = { amp: 3.5, frequency: 0.028, octaves: 2, lacunarity: 2, gain: 0.4 } as const;

/** Amplitud del warp de orilla (m): el render acota su búsqueda de la isolínea a [rWater±SHORE_AMP]. */
export const SHORE_AMP = SHORE.amp;

export function shoreWarp(seed: number, x: number, z: number): number {
  const n = (fx: number, fz: number): number => noise2(seed ^ SUBSEED.lakeShore, fx, fz);
  return SHORE.amp * fbm(n, x, z, SHORE);
}

/**
 * Perfil del vaso de UN lago RELATIVO a su nivel (m): −depth en el centro, 0 en `rWater` (la lámina toca el
 * suelo), +rim en `rRim` (el labio contenedor). Opera sobre la distancia EFECTIVA `dEff` (radial + warp) → los
 * isocontornos siguen la forma orgánica. Todo smoothstep → C1 (no rompe `normalAt`/scatter).
 */
function basinProfile(dEff: number, lake: LakeDesc): number {
  if (dEff <= lake.rWater) {
    return -lake.depth * (1 - smoothstep01(0, lake.rWater, dEff));
  }
  return lake.rim * smoothstep01(lake.rWater, lake.rRim, dEff);
}

/**
 * Compone la cuenca de UN lago (fondo + labio) sobre `base`. Devuelve `base` intacto si el punto está fuera de
 * su alcance (early-out barato). GARANTIZA la contención: dentro de `rRim` el suelo es 100 % diseñado (labio
 * sobre el nivel), en [rRim, rBlend] se funde al terreno natural.
 */
function composeOneLake(seed: number, x: number, z: number, base: number, lake: LakeDesc, level: number): number {
  const dx = x - lake.cx;
  const dz = z - lake.cz;
  const d = Math.sqrt(dx * dx + dz * dz); // NO Math.hypot: implementation-defined → desync C=S (D125)
  if (d >= lake.rBlend + SHORE.amp) return base; // muy lejos: terreno natural intacto
  const dEff = d + shoreWarp(seed, x, z); // distancia radial ORGÁNICA (orilla no-circular)
  if (dEff >= lake.rBlend) return base; // fuera del vaso orgánico
  const designed = level + basinProfile(dEff, lake);
  const w = 1 - smoothstep01(lake.rRim, lake.rBlend, dEff);
  return base * (1 - w) + designed * w;
}

/**
 * Compone TODAS las cuencas diseñadas sobre el terreno natural `base`. Los lagos no se solapan, así que el
 * orden de aplicación es estable y cada punto lo afecta a lo sumo un lago. `height.ts` la llama para `surfaceHeightAt`.
 */
export function composeLakeTest(seed: number, x: number, z: number, base: number): number {
  let h = base;
  for (let i = 0; i < LAKES.length; i++) h = composeOneLake(seed, x, z, h, LAKES[i]!, lakeLevel(seed, i));
  return h;
}

/**
 * Muestra de agua de UN lago en (x,z) o `null` (seco). El agua vive SOLO en la lámina ORGÁNICA
 * (`dEff < rWater`), donde el suelo diseñado cae bajo el nivel; el labio de fuera la contiene.
 */
function lakeAtOne(seed: number, x: number, z: number, lake: LakeDesc, level: number): WaterSample | null {
  const dx = x - lake.cx;
  const dz = z - lake.cz;
  const d = Math.sqrt(dx * dx + dz * dz); // NO Math.hypot: implementation-defined → desync C=S (D125)
  if (d >= lake.rWater + SHORE.amp) return null; // cota geométrica barata: dEff > rWater seguro (sin fbm)
  if (d + shoreWarp(seed, x, z) >= lake.rWater) return null; // agua solo dentro de la lámina orgánica
  const surf = composeLakeTest(seed, x, z, heightAt(seed, x, z)); // suelo tallado == surfaceHeightAt
  const depth = level - surf;
  if (depth <= 0) return null;
  return { level, kind: WATER_KIND.lake, depth };
}

// ── RÍO POR DRENAJE (rework D125 — reemplaza el río-por-RUIDO «look Minecraft» de D124, que daba cuadrados
//    dispersos). El cauce, su ANCHO y su NIVEL salen de la RED TRAZADA (`riverNet.ts`: polilíneas por el grafo de
//    drenaje + Chaikin + ancho ∝ √caudal). Aquí solo se TALLA el valle en `surfaceHeightAt` y se muestrea el agua
//    para `waterLevelAt`, REUSANDO el patrón del LAGO: la cuenca se diseña RELATIVA AL NIVEL (el lecho queda bajo
//    la lámina GARANTIZADO, sin depender de bumps del terreno) y un labio la contiene. C1 (smoothstep) → normal
//    continua. PURO/bit-exacto: la geometría del río la da `riverNet` (solo + − * / sqrt); el nivel desciende
//    (running-min en `riverNet`) → el agua nunca corre cuesta arriba. Los ríos son ESTÉTICOS: no mueven al jugador.
// Cauce = VALLE que SOLO HUNDE (D125, dirección de Carlos: «el agua CAVA valles, no MONTAÑAS»). El TALLADO en sí —
// combinar con smooth-min TODOS los ríos cercanos (mata el acantilado entre segmentos/confluencias) — vive en
// `riverNet.riverFloorAt`. Aquí quedan: la supresión por lago y el smin FINAL contra el terreno. SIEMPRE activo
// (D126: la generación de ríos ES la generación — el flag/modos de debug dejaron de existir).

/** Margen (m) del CORREDOR de agua tras el semiancho = el PIE DEL VALLE completo (D126: el agua es el paso final
 *  SOBRE el valle — puede existir en cualquier punto del valle que quede bajo la lámina; la orilla real la pone el
 *  criterio depth>0 en la física y el depth-clip en el render). La FÍSICA (`riverAt`) y el RENDER (malla del
 *  cliente) usan EXACTAMENTE este mismo ancho → lo que VES es con lo que INTERACTÚAS. El cliente importa esta constante.
 *  ⚠️ LITERAL a propósito (== RIVER_VALLEY_HALF, test-guardián en water.test.ts): leer el binding de riverNet AQUÍ
 *  (nivel de módulo) revienta por TDZ cuando la evaluación del ciclo height↔water↔riverNet entra por riverNet
 *  (p. ej. su test). La regla del ciclo es: bindings solo DENTRO de funciones, jamás en la carga. */
export const RIVER_WATER_MARGIN = 10;

/** ¿El río está SUPRIMIDO en (x,z)? Solo dentro de la huella de un LAGO (los lagos ganan; la unión río↔lago de
 *  verdad llega con los lagos procedurales P4e/P5). Ya NO se suprime en el claro-origen: eso cortaba el valle
 *  donde la línea seguía (violaba «línea = valle siempre», D125). */
function riverSuppressed(x: number, z: number): boolean {
  for (let i = 0; i < LAKES.length; i++) {
    const l = LAKES[i]!;
    const dx = x - l.cx;
    const dz = z - l.cz;
    const rr = l.rBlend + SHORE.amp;
    if (dx * dx + dz * dz < rr * rr) return true; // dentro de un lago: el lago manda (unión río↔lago = P4e/P5)
  }
  return false;
}

/**
 * Talla el valle del río en `base` (surfaceHeightAt): `smin(pisoMultiRío, terreno)`. SOLO HUNDE (smin ≤ base → sin
 * «montañas»); el piso combina TODOS los ríos cercanos (`riverFloorAt`) → sin acantilado en confluencias; la unión
 * valle↔terreno la redondea el smin. C1 → normal continua.
 */
export function composeRiver(seed: number, x: number, z: number, base: number): number {
  if (riverSuppressed(x, z)) return base;
  const floor = riverFloorAt(seed, x, z);
  if (floor === null) return base;
  return smin(floor, base, RIVER_RIM_SOFT);
}

/**
 * Muestra de agua de RÍO en (x,z), o `null`. El agua vive DENTRO del cauce (`dist ≤ half`); el valle es tierra.
 * La profundidad se mide contra `surfaceHeightAt` (que ya incluye la talla) → > 0 en el cauce, 0 en la orilla.
 */
function riverAt(seed: number, x: number, z: number): WaterSample | null {
  if (riverSuppressed(x, z)) return null;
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
 * Los LAGOS ganan primero (orden estable, no se solapan); si ningún lago moja, se prueba el RÍO (D124).
 */
export function waterLevelAt(seed: number, x: number, z: number): WaterSample | null {
  for (let i = 0; i < LAKES.length; i++) {
    const s = lakeAtOne(seed, x, z, LAKES[i]!, lakeLevel(seed, i));
    if (s) return s;
  }
  return riverAt(seed, x, z);
}
