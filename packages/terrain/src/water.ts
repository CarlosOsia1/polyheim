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
 * ESTADO: P1/P2 — el LAGO-TEST. Es una CUENCA CONTENIDA de ORILLA ORGÁNICA (S5): el vaso hunde el centro
 * y TALLA un labio que sube SOBRE el nivel en todo el perímetro, y su orilla NO es un círculo — la
 * distancia radial que rige todo el vaso se deforma con `shoreWarp` (fBm determinista acotado) → bahías
 * y penínsulas, sin islas (dEff monótona por rayo). Así el agua queda contenida y NUNCA flota — el
 * enfoque «cavar un hueco diseñado» (stamp de Capa 2, D99). Los lagos PROCEDURALES reales (P4) usarán
 * Priority-Flood: nivel = punto de derrame de la cuenca → contenido por construcción.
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

/**
 * LAGO-TEST (P1/P2): una CUENCA diseñada y CONTENIDA, sembrada pasado el claro (rOuter=92) para probar
 * el nado. El vaso se DISEÑA entero (fondo + labio) dentro de `rRim` — ignora el relieve natural ahí, así
 * el labio queda SIEMPRE sobre el nivel y el agua no flota — y se funde al terreno natural en [rRim,rBlend].
 * Centro LIBRE de todos los puntos de los golden de `height.test.ts` y a ~133 m del origen (caminable).
 * La detección de cuencas reales (Priority-Flood) llega con los ríos, P4.
 */
export const LAKE_TEST = {
  cx: 130,
  cz: -30,
  /** Radio de la lámina de agua: dentro, el suelo diseñado está bajo el nivel (hay agua). */
  rWater: 22,
  /** Radio del LABIO/orilla: el suelo sube hasta `level + rim` (contiene el agua). */
  rRim: 32,
  /** Radio de fundido: en [rRim, rBlend] el vaso diseñado se mezcla al terreno NATURAL. */
  rBlend: 52,
  /** Fondo del vaso bajo el nivel (m) → nadable (≥3 m, D46). */
  depth: 5,
  /** Cuánto sube el labio sobre el nivel (m) → contiene el agua desde todos los ángulos. */
  rim: 1.5,
} as const;

/** smoothstep clásico (C1): 0 en edge0, 1 en edge1, suave (derivada 0 en ambos extremos). */
function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Nivel congelado del lago-test = altura NATURAL del centro (memoizado por semilla; determinista). */
let _lvlSeed: number | null = null;
let _lvl = 0;
function lakeTestLevel(seed: number): number {
  if (_lvlSeed !== seed) {
    _lvl = heightAt(seed, LAKE_TEST.cx, LAKE_TEST.cz);
    _lvlSeed = seed;
  }
  return _lvl;
}

/**
 * Warp de ORILLA (S5, «ningún cuerpo de agua es circular»): fBm determinista de baja frecuencia que
 * deforma la distancia radial → la orilla (y con ella lámina + labio + fundido, que se calculan sobre
 * ESA distancia) se vuelve ORGÁNICA. Amplitud ACOTADA para que |∇shoreWarp| < 1 en todo el anillo (medido
 * ≈0,70 con esta config, margen bajo 1,0) → dEff = d + shoreWarp es MONÓTONA por rayo ⇒ un solo contorno
 * de agua, NUNCA islas/anillos (garantía del test de forma). ⚠️ Subir `amp` OBLIGA a bajar `frequency` y
 * re-medir |∇| (el test lo veta). EXPORTADA: el render hornea el MISMO offset por vértice (cliente=servidor).
 */
const SHORE = { amp: 3.5, frequency: 0.028, octaves: 2, lacunarity: 2, gain: 0.4 } as const;

/** Amplitud del warp de orilla (m): el render acota su búsqueda de la isolínea a [rWater±SHORE_AMP]. */
export const SHORE_AMP = SHORE.amp;

export function shoreWarp(seed: number, x: number, z: number): number {
  const n = (fx: number, fz: number): number => noise2(seed ^ SUBSEED.lakeShore, fx, fz);
  return SHORE.amp * fbm(n, x, z, SHORE);
}

/**
 * Perfil del vaso RELATIVO al nivel del agua (m): −depth en el centro, 0 en `rWater` (la lámina toca el
 * suelo), +rim en `rRim` (el labio contenedor). Opera sobre la distancia EFECTIVA `dEff` (radial + warp
 * de orilla) → los isocontornos siguen la forma orgánica. Todo smoothstep → C1 (no rompe `normalAt`/scatter).
 */
function basinProfile(dEff: number): number {
  if (dEff <= LAKE_TEST.rWater) {
    // Fondo del vaso: −depth en el centro → 0 en la lámina (derivada 0 en ambos extremos, C1).
    return -LAKE_TEST.depth * (1 - smoothstep01(0, LAKE_TEST.rWater, dEff));
  }
  // Labio: 0 en la lámina → +rim en el borde (se mantiene en +rim más allá; el fundido lo baja).
  return LAKE_TEST.rim * smoothstep01(LAKE_TEST.rWater, LAKE_TEST.rRim, dEff);
}

/**
 * Compone la CUENCA diseñada (fondo + labio) sobre el terreno natural `base`. GARANTIZA la contención:
 * dentro de `rRim` el suelo es 100 % diseñado (labio sobre el nivel), en [rRim, rBlend] se funde al
 * terreno natural. `height.ts` la llama con la altura base para formar `surfaceHeightAt`.
 */
export function composeLakeTest(seed: number, x: number, z: number, base: number): number {
  const dx = x - LAKE_TEST.cx;
  const dz = z - LAKE_TEST.cz;
  const d = Math.hypot(dx, dz);
  // Early-out en DOS etapas (no rompe C1 ni computa fBm lejos): (1) cota geométrica barata — como
  // shoreWarp ∈ [−amp, +amp], si d ya pasó rBlend+amp entonces dEff > rBlend seguro; (2) el dEff real.
  if (d >= LAKE_TEST.rBlend + SHORE.amp) return base; // muy lejos: terreno natural intacto (golden de relieve seguro)
  const dEff = d + shoreWarp(seed, x, z); // distancia radial ORGÁNICA (orilla no-circular)
  if (dEff >= LAKE_TEST.rBlend) return base; // fuera del vaso orgánico
  const designed = lakeTestLevel(seed) + basinProfile(dEff);
  // Dentro de rRim: 100 % diseñado (labio garantizado). [rRim, rBlend]: mezcla diseñado → natural.
  const w = 1 - smoothstep01(LAKE_TEST.rRim, LAKE_TEST.rBlend, dEff);
  return base * (1 - w) + designed * w;
}

/**
 * Lago-test: muestra de agua en (x,z) o `null` (seco). El agua vive SOLO en la lámina ORGÁNICA
 * (`dEff < rWater`), donde el suelo diseñado cae bajo el nivel; el labio de fuera la contiene.
 */
export function lakeAt(seed: number, x: number, z: number): WaterSample | null {
  const dx = x - LAKE_TEST.cx;
  const dz = z - LAKE_TEST.cz;
  const d = Math.hypot(dx, dz);
  if (d >= LAKE_TEST.rWater + SHORE.amp) return null; // cota geométrica barata: dEff > rWater seguro (sin fbm)
  if (d + shoreWarp(seed, x, z) >= LAKE_TEST.rWater) return null; // agua solo dentro de la lámina orgánica
  const level = lakeTestLevel(seed);
  const surf = composeLakeTest(seed, x, z, heightAt(seed, x, z)); // suelo tallado == surfaceHeightAt
  const depth = level - surf;
  if (depth <= 0) return null;
  return { level, kind: WATER_KIND.lake, depth };
}

/**
 * Nivel de agua en (x,z), o `null` si es tierra seca. FUENTE ÚNICA de verdad del agua (física + render).
 * P1/P2: solo el lago-test. P4 lo compondrá con los ríos: `lakeAt(...) ?? riverAt(...)`.
 */
export function waterLevelAt(seed: number, x: number, z: number): WaterSample | null {
  return lakeAt(seed, x, z);
}
