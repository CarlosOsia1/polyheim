/**
 * Siembra de CÉSPED (S4.2-H4b) — PURO y determinista: reparte briznas sobre un chunk de 64 m con la
 * densidad de césped del bioma (`biome.grass`, dato del catálogo). Es el detalle cercano del suelo que
 * hace que el mundo se sienta vivo como el CLARO (que ya tenía sus 700 briznas). Barato: la densidad se
 * lee del bioma en el CENTRO del chunk (el césped es cosmético; no vale un `biomeAt` por brizna), y las
 * briznas se reparten uniformes con rng sembrado por chunk → estable al caminar y volver.
 */

import { mulberry32 } from '@polyheim/atmosphere';
import { biomeAt, surfaceHeightAt, hash2i, CHUNK_SIZE } from '@polyheim/terrain';

export type GrassBlade = {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  /** Inclinación leve (brizna viva) — como el pasto del claro. */
  tiltX: number;
  tiltZ: number;
};

const GRASS_SUBSEED = 0x9a557e;
const SCALE_MIN = 0.7;
const SCALE_MAX = 1.35;
const TILT_AMP = 0.14; // igual que el pasto del claro

/** Siembra el chunk `(cx,cz)` con la densidad de césped de su bioma; escribe en `out` (sin asignar). */
export function placeGrassInto(out: GrassBlade[], seed: number, cx: number, cz: number): void {
  out.length = 0;
  const originX = cx * CHUNK_SIZE;
  const originZ = cz * CHUNK_SIZE;
  const biome = biomeAt(seed, originX + CHUNK_SIZE / 2, originZ + CHUNK_SIZE / 2);
  const count = biome.grass;
  if (count <= 0) return;
  const rng = mulberry32(hash2i(seed ^ GRASS_SUBSEED, cx, cz));
  for (let i = 0; i < count; i++) {
    const x = originX + rng() * CHUNK_SIZE;
    const z = originZ + rng() * CHUNK_SIZE;
    const scale = SCALE_MIN + rng() * (SCALE_MAX - SCALE_MIN);
    const rotY = rng() * Math.PI * 2;
    const tiltX = (rng() - 0.5) * 2 * TILT_AMP;
    const tiltZ = (rng() - 0.5) * 2 * TILT_AMP;
    out.push({ x, y: surfaceHeightAt(seed, x, z) - 0.02, z, scale, rotY, tiltX, tiltZ });
  }
}

/** Versión que asigna (para tests/observabilidad). */
export function placeGrass(seed: number, cx: number, cz: number): GrassBlade[] {
  const out: GrassBlade[] = [];
  placeGrassInto(out, seed, cx, cz);
  return out;
}
