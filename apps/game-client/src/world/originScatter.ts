import { mulberry32 } from '@polyheim/atmosphere';
import { WORLD_OBSTACLES } from '@polyheim/shared';
import { surfaceHeightAt } from '@polyheim/terrain';

/**
 * Scatter decorativo del claro-ORIGEN (F4 S4.1-H4) — pasto y rocas sembrados alrededor de (0,0),
 * POSADOS sobre el campo de altura procedural (`surfaceHeightAt`), la misma fuente única que usan el
 * suelo por chunks, el avatar y la sim 2.5D del server. Puro y determinista (mulberry32, sin
 * `Math.random` §1.3): cada residente ve exactamente el mismo claro.
 *
 * El claro-origen es PLANO (máscara de origen `rInner`), así que estas referencias nacen a ~y=0 cerca
 * del centro y siguen el relieve solo al borde del claro. Transitorio: S4.2-H4 lo reemplaza por el
 * scatter POR BIOMA a nivel de anillo (jittered-grid), que cubrirá todo el mundo streameado.
 */

export type ScatterInstance = {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  /** Inclinación leve (pasto vivo, rocas asentadas). */
  tiltX: number;
  tiltZ: number;
};

const SCATTER = {
  grassSeed: 0x05ca7,
  grassCount: 700,
  grassMin: 2.8, // fuera de la plaza
  grassMax: 25.2,
  rockSeed: 0x0c0de,
  rockCount: 48,
  rockMin: 3.4,
  rockMax: 24.5,
} as const;

/** ¿(x,z) pisa un obstáculo? (tronco/monolito — el pasto no nace dentro de un árbol). */
function onObstacle(x: number, z: number, margin: number): boolean {
  for (const o of WORLD_OBSTACLES) {
    const dx = x - o.x;
    const dz = z - o.z;
    const clear = o.radius * margin;
    if (dx * dx + dz * dz < clear * clear) return true;
  }
  return false;
}

/**
 * Puntos sembrados con densidad radial uniforme (r por √u), evitando obstáculos y posados sobre el
 * relieve. `placementSeed` fija el layout (x/z/escala); `worldSeed` fija la altura del terreno.
 * Determinista en ambos.
 */
function scatter(
  placementSeed: number,
  worldSeed: number,
  count: number,
  rMin: number,
  rMax: number,
  obstacleMargin: number,
  scaleMin: number,
  scaleMax: number,
  tiltAmp: number,
): ScatterInstance[] {
  const rng = mulberry32(placementSeed);
  const out: ScatterInstance[] = [];
  let guard = count * 12; // rechazo acotado: nunca cuelga aunque cambie el layout
  while (out.length < count && guard-- > 0) {
    const r = Math.sqrt(rng()) * (rMax - rMin) + rMin;
    const a = rng() * Math.PI * 2;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (onObstacle(x, z, obstacleMargin)) continue;
    out.push({
      x,
      // Asentado 4 cm: la altura analítica difiere de la malla FACETADA (flatShading) unos centímetros
      // en las celdas grandes de los anillos lejanos — hundirse un pelo se ve natural; flotar se ve roto.
      y: surfaceHeightAt(worldSeed, x, z) - 0.04,
      z,
      scale: scaleMin + rng() * (scaleMax - scaleMin),
      rotY: rng() * Math.PI * 2,
      tiltX: (rng() - 0.5) * 2 * tiltAmp,
      tiltZ: (rng() - 0.5) * 2 * tiltAmp,
    });
  }
  return out;
}

/** Matas de pasto (briznas low-poly). Se tiñen con la estación ('grass'). */
export function grassInstances(worldSeed: number): ScatterInstance[] {
  return scatter(SCATTER.grassSeed, worldSeed, SCATTER.grassCount, SCATTER.grassMin, SCATTER.grassMax, 0.9, 0.55, 1.25, 0.14);
}

/** Rocas menores (decorativas: el avatar pasa por encima, NO son obstáculos). Tinte 'ground'. */
export function rockInstances(worldSeed: number): ScatterInstance[] {
  // margen 1.5×: la roca respira alrededor de troncos y monolito (no nace pegada a nada).
  return scatter(SCATTER.rockSeed, worldSeed, SCATTER.rockCount, SCATTER.rockMin, SCATTER.rockMax, 1.5, 0.28, 1, 0.1);
}
