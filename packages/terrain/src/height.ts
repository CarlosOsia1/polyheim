/**
 * Campo de altura del mundo (S4.1-H1) — el CORAZÓN puro de `@polyheim/terrain`.
 *
 * `heightAt(seed, x, z)` es un campo GLOBAL continuo (no se siembra por chunk → dos chunks vecinos
 * casan en su borde compartido por construcción, sin coser nada). Composición (S4.2-H2, bioma-aware):
 *   rel    = reliefAt(x,z)                              → params de relieve MEZCLADOS por bioma
 *   base   = fBm(domain-warp(x,z)) · rel.amplitude      → colinas rodantes (amplitud/rugosidad por bioma)
 *   ridge  = ridged(x,z) · rel.ridgeAmplitude · rel.mountain → cordilleras según la montañosidad del bioma
 *   h      = (base + rel.baseBias + ridge) · clearingFactor → aplanado hacia el claro-origen
 *
 * `normalAt` se deriva por GRADIENTE ANALÍTICO (diferencias finitas de `heightAt`), no por
 * `computeVertexNormals` aislado por chunk: así la normal es continua entre chunks (sin costura de
 * iluminación en los bordes). PURO: sin Three, sin red, sin `Math.random`, sin `Date.now`.
 *
 * S4.3 completará `surfaceHeightAt` con el tallado de ríos/lagos/caminos. Hoy == relieve por bioma.
 */

import { noise2 } from './noise/openSimplex2';
import { fbm, type FbmParams } from './field/fbm';
import { warpCoords } from './field/domainWarp';
import { ridged, type RidgedParams } from './field/ridged';
import { clearingFactor } from './originClearing';
import { reliefAt } from './biome/relief';
import { composeLakeTest, composeRiver } from './water';
import { DEFAULT_TERRAIN, SUBSEED, type TerrainConfig } from './config';
import type { Noise2, Vec3, HeightNormal } from './types';

/** Paso de las diferencias finitas para la normal (m). Fijo → normal continua y determinista. */
export const EPS_NORMAL = 0.5;

function sampler(seed: number): Noise2 {
  return (x, z) => noise2(seed, x, z);
}

// Scratches de params por vértice (§7: se mutan, no se asignan; el mallado corre en un solo hilo).
const _fbmP: FbmParams = { octaves: 0, lacunarity: 0, gain: 0, frequency: 0 };
const _ridgeP: RidgedParams = { octaves: 0, lacunarity: 0, gain: 0, frequency: 0, offset: 0 };

/**
 * Altura base modulada por BIOMA (S4.2-H2): `reliefAt` mezcla amplitud/montañosidad/rugosidad/sesgo por
 * pesos de bioma continuos, y aquí se aplican sobre la textura global (`cfg`). El bioma decide la
 * AMPLITUD de las colinas, cuánta cordillera (ridged) y su ELEVACIÓN; la frecuencia es global (no se
 * modula por bioma para no plegar el ruido lejos del origen). Continuo en fronteras → sin costura.
 */
function heightWith(seed: number, x: number, z: number, cfg: TerrainConfig): number {
  const rel = reliefAt(seed, x, z); // scratch compartido: se lee de inmediato (mono-hilo)
  const baseNoise = sampler(seed ^ SUBSEED.base);

  // fBm base a frecuencia GLOBAL (fija) con la rugosidad (gain) del bioma. La frecuencia NO se modula
  // por bioma: escalar la frecuencia contra coordenadas absolutas plegaría el ruido lejos del origen.
  _fbmP.octaves = cfg.fbm.octaves;
  _fbmP.lacunarity = cfg.fbm.lacunarity;
  _fbmP.gain = rel.gain;
  _fbmP.frequency = cfg.fbm.frequency;
  const fbmField: Noise2 = (fx, fz) => fbm(baseNoise, fx, fz, _fbmP);

  // Colinas rodantes con domain warp (iq): warp global por referencia (cero asignaciones, §7).
  const q = warpCoords(fbmField, x, z, cfg.warp);
  const base = fbmField(q.x, q.z) * rel.amplitude;

  // Cordilleras: capa ridged mezclada por la MONTAÑOSIDAD del bioma (0 llano … 1 cordillera plena).
  _ridgeP.octaves = cfg.ridge.octaves;
  _ridgeP.lacunarity = cfg.ridge.lacunarity;
  _ridgeP.gain = cfg.ridge.gain;
  _ridgeP.frequency = cfg.ridge.frequency;
  _ridgeP.offset = cfg.ridge.offset;
  const ridge = ridged(sampler(seed ^ SUBSEED.ridge), x, z, _ridgeP) * rel.ridgeAmplitude * rel.mountain;

  const h = base + rel.baseBias + ridge;
  // Aplanado hacia el claro-origen (plaza plana en (0,0)).
  const y = h * clearingFactor(cfg, x, z);
  // Normaliza -0 → +0 (negativo × 0 da -0): limpio para posiciones/normales/igualdades aguas abajo.
  return y === 0 ? 0 : y;
}

/** Altura del terreno base en (x, z). Campo global, continuo, determinista. */
export function heightAt(seed: number, x: number, z: number): number {
  return heightWith(seed, x, z, DEFAULT_TERRAIN);
}

/**
 * Altura ACABADA del suelo: base modulada por bioma + agua compuesta (D116). S4.3 en curso — hoy compone
 * la CUENCA CONTENIDA del LAGO-TEST (P1/P2, `composeLakeTest`: fondo + labio que contiene el agua); P4
 * sumará la talla de los ríos por drenaje y el conforme de camino. Es la fuente ÚNICA de verdad de altura
 * que usan el mallado, el posado de scatter/POIs, la sim del server y el `y` derivado del cliente. La
 * composición es smoothstep (C1) → `normalAt` sigue continua (sin costura de iluminación).
 */
export function surfaceHeightAt(seed: number, x: number, z: number): number {
  // Agua compuesta: primero las cuencas de LAGO (D116), luego la talla de los RÍOS por drenaje (D124, P4b).
  return composeRiver(seed, x, z, composeLakeTest(seed, x, z, heightAt(seed, x, z)));
}

/** Normal del terreno en (x, z) por gradiente analítico (dif. finitas). Escribe en `out` si se pasa. */
export function normalAt(seed: number, x: number, z: number, out?: Vec3): Vec3 {
  const hL = surfaceHeightAt(seed, x - EPS_NORMAL, z);
  const hR = surfaceHeightAt(seed, x + EPS_NORMAL, z);
  const hD = surfaceHeightAt(seed, x, z - EPS_NORMAL);
  const hU = surfaceHeightAt(seed, x, z + EPS_NORMAL);
  // gradiente ∇h = (dh/dx, dh/dz); la normal es (-dh/dx, 1, -dh/dz) normalizada.
  const nx = (hL - hR) / (2 * EPS_NORMAL);
  const nz = (hD - hU) / (2 * EPS_NORMAL);
  const ny = 1;
  const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
  const inv = len > 0 ? 1 / len : 0;
  const v = out ?? { x: 0, y: 0, z: 0 };
  v.x = nx * inv;
  v.y = ny * inv;
  v.z = nz * inv;
  return v;
}

/** Altura + normal en un solo cómputo (sin-alloc: escribe en `out`). Para el mallado por vértice. */
export function heightAndNormal(seed: number, x: number, z: number, out: HeightNormal): void {
  const h = surfaceHeightAt(seed, x, z);
  const hL = surfaceHeightAt(seed, x - EPS_NORMAL, z);
  const hR = surfaceHeightAt(seed, x + EPS_NORMAL, z);
  const hD = surfaceHeightAt(seed, x, z - EPS_NORMAL);
  const hU = surfaceHeightAt(seed, x, z + EPS_NORMAL);
  const nx = (hL - hR) / (2 * EPS_NORMAL);
  const nz = (hD - hU) / (2 * EPS_NORMAL);
  const len = Math.sqrt(nx * nx + 1 + nz * nz);
  const inv = len > 0 ? 1 / len : 0;
  out.h = h;
  out.nx = nx * inv;
  out.ny = inv;
  out.nz = nz * inv;
}

/** Pendiente del terreno en (x, z): ángulo (rad) entre la normal y la vertical. 0 = plano. */
export function slopeAt(seed: number, x: number, z: number): number {
  const n = normalAt(seed, x, z);
  // ny normalizado = cos(pendiente); clamp defensivo por si el redondeo lo saca de [-1,1].
  const cosSlope = n.y < -1 ? -1 : n.y > 1 ? 1 : n.y;
  return Math.acos(cosSlope);
}
