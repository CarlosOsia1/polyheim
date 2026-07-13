/**
 * Selección de bioma por CELDAS (Voronoi + Perlin, S4.2) — el modelo elegido por Carlos: el mundo se
 * parte en REGIONES celulares distorsionadas, cada una con SU bioma, con COHERENCIA SUAVE (las zonas de
 * clima parecido se agrupan) pero mucha variedad. Reemplaza al muestreo clima→bioma continuo (que daba
 * "mares de bosque"). "El bioma primero": aquí se decide la región/bioma; el relieve/color/cielo se
 * construyen DESPUÉS a partir de estos pesos (relief.ts / soil.ts / sky.ts).
 *
 * Cómo:
 *  1. CELDAS: grilla de `size` m; cada celda tiene un centro JITTEREADO (Voronoi relajado, hash u32).
 *  2. PERLIN: el punto de consulta se DISTORSIONA con un warp de ruido → bordes orgánicos (el "+Perlin").
 *  3. BIOMA DE CELDA: clima en el centro de la celda + un JITTER por celda → coherencia suave (la zona
 *     manda, pero celdas vecinas de clima parecido eligen biomas distintos → variedad, no bandas).
 *  4. MEZCLA SIN COSTURA: en vez de un ganador duro por celda, se ponderan las celdas del vecindario por
 *     un kernel con VENTANA (peso y derivada 0 en el radio → al entrar/salir una celda no hay salto) →
 *     pesos CONTINUOS sobre los 10 biomas. En el interior manda una celda; en la frontera se mezclan.
 *  5. HOGAR: cerca del origen los pesos se jalan a pradera (el claro sigue siendo casa).
 *
 * PURO y DETERMINISTA (cliente=servidor bit a bit): hash u32 (`Math.imul`/`>>>0`), fbm, y solo +,*,/ en
 * los pesos. Memoiza el bioma por celda (misma celda ⇒ mismo bioma) para no re-muestrear el clima por
 * vértice — transparente (no cambia el resultado, solo la velocidad). La memo asume la config POR DEFECTO
 * (`DEFAULT_CELLS`/`DEFAULT_CLIMATE`), la única que se usa; el panel de afinado de H7 añadirá invalidación
 * explícita si algún día tunea en vivo (por eso las funciones NO toman cfg: evita una memo envenenable).
 */

import { clamp01 } from '@polyheim/atmosphere';
import { noise2 } from '../noise/openSimplex2';
import { fbm, type FbmParams } from '../field/fbm';
import { warpCoords, type WarpParams } from '../field/domainWarp';
import { hash2i, hashToUnit } from '../noise/hash';
import { SUBSEED } from '../config';
import { climateInto, type Climate, DEFAULT_CLIMATE } from './climate';
import { biomeIndexForClimate } from './select';
import { TERRAIN_BIOMES, WATER_BASES } from './catalog';
import type { TerrainBiome } from './types';
import type { Noise2 } from '../types';

export type CellConfig = {
  /** Tamaño de celda (m) ≈ tamaño típico de región de bioma. Menor = más variedad al caminar. */
  size: number;
  /** Celdas a cada lado que se consideran (2 → vecindario 5×5). Debe cubrir todo lo que pese > 0. */
  neighborRadius: number;
  /** Radio de la ventana del kernel en múltiplos de `size` (peso 0 más allá). */
  kernelR: number;
  /** Coherencia suave: cuánto varía el clima por celda al asignar su bioma (0 = bandas; alto = caótico). */
  climateJitter: number;
  /** Distorsión Perlin del punto de consulta → bordes de región orgánicos. */
  warp: WarpParams;
  warpFreq: number;
  /** Máscara de hogar: pradera garantizada dentro de `rInner`, natural pasado `rOuter` (m). */
  home: { rInner: number; rOuter: number };
};

export const DEFAULT_CELLS: CellConfig = {
  size: 204, // biomas 40% más pequeños (pedido de Carlos): 340 × 0.6. El warp abajo se escaló igual.
  neighborRadius: 2,
  // kernelR·size = R = 510 m. COBERTURA garantizada: el peor caso (consulta en una esquina de 4 celdas
  // con sus centros jittereados al rincón opuesto) deja el centro más cercano a √2·size ≈ 481 m < R → la
  // suma NUNCA es 0 (el fallback degenerado no dispara → sin costura). Y con radio 2 toda celda con
  // peso>0 (centro a <R) cae dentro del 5×5: una celda a índice ±3 está a ≥2·size = 680 m > R.
  kernelR: 1.5,
  climateJitter: 0.22, // "suave": la zona manda, pero hay variedad de biomas dentro de una zona
  warp: { strength: 105, offsets: [3.1, 8.7, 1.9, 5.3] }, // ~0.6× (proporcional al tamaño de celda)
  warpFreq: 1 / 156, // 260 × 0.6 → el rizo del borde conserva su fracción de celda
  home: { rInner: 30, rOuter: 200 }, // el hogar es absoluto (el claro no encoge)
};

const PRADERA_IDX = TERRAIN_BIOMES.findIndex((b) => b.id === 'pradera');

// — Warp Perlin del punto de consulta (field de módulo, sin closure por llamada) —
let _wseed = 0;
const _wsampler: Noise2 = (x, z) => noise2(_wseed, x, z);
const _warpP: FbmParams = { octaves: 3, lacunarity: 2, gain: 0.5, frequency: 0 };
const _warpField: Noise2 = (x, z) => fbm(_wsampler, x, z, _warpP);

// — Memo del bioma por celda (transparente/determinista): clave `${cx},${cz}` → índice de bioma —
const _cellBiome = new Map<string, number>();
let _cellSeed = Number.NaN;
const _cellClimate: Climate = { temp: 0, humid: 0, alt: 0 };
const CELL_MEMO_CAP = 16384;

/** Componente [0,1) del jitter del centro de una celda (determinista por hash u32). */
function jitter01(seed: number, sub: number, cx: number, cz: number): number {
  return hashToUnit(hash2i(seed ^ sub, cx, cz));
}

/** Bioma de la celda (cx,cz): clima de su centro + jitter por celda (coherencia suave). Memoizado. */
function cellBiomeIndex(seed: number, cx: number, cz: number): number {
  if (seed !== _cellSeed) {
    _cellBiome.clear();
    _cellSeed = seed;
  }
  const key = cx + ',' + cz;
  const hit = _cellBiome.get(key);
  if (hit !== undefined) return hit;

  const cfg = DEFAULT_CELLS;
  const centerX = (cx + jitter01(seed, SUBSEED.cellJitterX, cx, cz)) * cfg.size;
  const centerZ = (cz + jitter01(seed, SUBSEED.cellJitterZ, cx, cz)) * cfg.size;
  climateInto(_cellClimate, seed, centerX, centerZ, DEFAULT_CLIMATE);
  const j = cfg.climateJitter;
  const t = clamp01(_cellClimate.temp + (jitter01(seed, SUBSEED.cellClimateT, cx, cz) - 0.5) * 2 * j);
  const h = clamp01(_cellClimate.humid + (jitter01(seed, SUBSEED.cellClimateH, cx, cz) - 0.5) * 2 * j);
  const a = clamp01(_cellClimate.alt + (jitter01(seed, SUBSEED.cellClimateA, cx, cz) - 0.5) * 2 * j);
  const idx = biomeIndexForClimate(t, h, a);

  if (_cellBiome.size >= CELL_MEMO_CAP) _cellBiome.clear();
  _cellBiome.set(key, idx);
  return idx;
}

/** Factor de HOGAR en (x,z): 1 en el origen (jala a pradera), 0 pasado `rOuter`. Sin transcendentales. */
function homeFactor(x: number, z: number, home: CellConfig['home']): number {
  const dist = Math.sqrt(x * x + z * z);
  if (dist <= home.rInner) return 1;
  if (dist >= home.rOuter) return 0;
  const k = (dist - home.rInner) / (home.rOuter - home.rInner); // 0..1
  const s = k * k * (3 - 2 * k); // smoothstep
  return 1 - s;
}

/**
 * Pesos de bioma en (x,z) del mundo por el modelo de celdas (Σ=1), ESCRITOS en `out` (sin asignar). Es
 * la fuente ÚNICA de pesos que consumen relieve/color/cielo. Continuo → sin costura.
 */
export function biomeWeightsAtInto(out: Float64Array, seed: number, x: number, z: number): void {
  const cfg = DEFAULT_CELLS;
  out.fill(0);

  // 1) distorsión Perlin del punto → bordes de región orgánicos
  _wseed = seed ^ SUBSEED.cellWarp;
  _warpP.frequency = cfg.warpFreq;
  const q = warpCoords(_warpField, x, z, cfg.warp);
  const wx = q.x;
  const wz = q.z;

  const icx = Math.floor(wx / cfg.size);
  const icz = Math.floor(wz / cfg.size);
  const R = cfg.kernelR * cfg.size;
  const invR = 1 / R;
  const rad = cfg.neighborRadius;
  let sum = 0;

  // 2) ponderar el vecindario por cercanía al centro jittereado (ventana C1 → sin costura)
  for (let dz = -rad; dz <= rad; dz++) {
    for (let dx = -rad; dx <= rad; dx++) {
      const cx = icx + dx;
      const cz = icz + dz;
      const centerX = (cx + jitter01(seed, SUBSEED.cellJitterX, cx, cz)) * cfg.size;
      const centerZ = (cz + jitter01(seed, SUBSEED.cellJitterZ, cx, cz)) * cfg.size;
      const ex = wx - centerX;
      const ez = wz - centerZ;
      const dist = Math.sqrt(ex * ex + ez * ez);
      if (dist >= R) continue;
      const tt = 1 - dist * invR; // 1 en el centro → 0 en R
      const w = tt * tt; // ventana: peso y derivada 0 en R → entrar/salir del vecindario no da salto
      out[cellBiomeIndex(seed, cx, cz)]! += w;
      sum += w;
    }
  }
  if (sum <= 0) {
    // degenerado: con kernelR=1.5 (R≥√2·size) NO puede pasar; queda como red de seguridad defensiva.
    out[cellBiomeIndex(seed, icx, icz)] = 1;
    sum = 1;
  }

  // 3) normaliza a Σ=1, luego jala a pradera cerca del origen (el claro es casa)
  const invSum = 1 / sum;
  const home = homeFactor(x, z, cfg.home);
  const keep = 1 - home;
  for (let i = 0; i < out.length; i++) {
    out[i]! = out[i]! * invSum * keep + (i === PRADERA_IDX ? home : 0);
  }
}

// Scratch para las lecturas discretas (winner). Mono-hilo.
const _wat = new Float64Array(TERRAIN_BIOMES.length);

/** Bioma GANADOR en (x,z) del mundo (mayor peso). Para HUD/sonido/vida menor/culling. */
export function biomeAt(seed: number, x: number, z: number): TerrainBiome {
  biomeWeightsAtInto(_wat, seed, x, z);
  let bi = 0;
  for (let i = 1; i < _wat.length; i++) if (_wat[i]! > _wat[bi]!) bi = i;
  return TERRAIN_BIOMES[bi]!;
}

/**
 * Color BASE del AGUA (hex sRGB) por bioma en (x,z) — la FAMILIA de color del agua de ese reino (D116/D117).
 * FAMILY-ONLY a propósito: pick del bioma GANADOR, sin blend en fronteras (el agua toma la identidad de su
 * reino: teal templado · glacial tundra · turbio desierto), a diferencia del suelo (`soilLinearAt`, que mezcla).
 * La ESTACIÓN lo desplaza aparte (superficie 'water' en @polyheim/atmosphere). PURO/determinista; COSMÉTICO
 * (el color NO toca la física — el nivel/profundidad viven en `water.ts`). Es el análogo de `soilLinearAt`
 * para el agua: TODO elemento natural declara así su color por bioma (regla D117).
 */
export function waterBaseAt(seed: number, x: number, z: number): string {
  return WATER_BASES[biomeAt(seed, x, z).soil.base];
}

/** Pesos de bioma en (x,z) (versión que asigna, para tests/observabilidad). */
export function biomeWeights(seed: number, x: number, z: number): Float64Array {
  const out = new Float64Array(TERRAIN_BIOMES.length);
  biomeWeightsAtInto(out, seed, x, z);
  return out;
}
