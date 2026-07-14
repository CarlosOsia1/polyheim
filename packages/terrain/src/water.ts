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

import { heightAt } from './height';
import { noise2 } from './noise/openSimplex2';
import { fbm } from './field/fbm';
import { SUBSEED } from './config';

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
  const d = Math.hypot(dx, dz);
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
  const d = Math.hypot(dx, dz);
  if (d >= lake.rWater + SHORE.amp) return null; // cota geométrica barata: dEff > rWater seguro (sin fbm)
  if (d + shoreWarp(seed, x, z) >= lake.rWater) return null; // agua solo dentro de la lámina orgánica
  const surf = composeLakeTest(seed, x, z, heightAt(seed, x, z)); // suelo tallado == surfaceHeightAt
  const depth = level - surf;
  if (depth <= 0) return null;
  return { level, kind: WATER_KIND.lake, depth };
}

/**
 * Nivel de agua en (x,z), o `null` si es tierra seca. FUENTE ÚNICA de verdad del agua (física + render).
 * P1/P2: los lagos-test (2). P4 lo compondrá con los ríos: `<lago> ?? riverAt(...)`.
 */
export function waterLevelAt(seed: number, x: number, z: number): WaterSample | null {
  for (let i = 0; i < LAKES.length; i++) {
    const s = lakeAtOne(seed, x, z, LAKES[i]!, lakeLevel(seed, i));
    if (s) return s;
  }
  return null;
}
