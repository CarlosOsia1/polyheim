/**
 * Ruido de gradiente 2D SIMPLEX con selección de gradiente por HASH (S4.1-H1).
 *
 * Familia OpenSimplex/simplex: isotrópico, sin el cuadriculado direccional de Perlin (la
 * investigación descartó Perlin por eso). NOTA de implementación (honestidad §0.5): el OpenSimplex2
 * canónico siembra con un LCG de 64 bits POR MUESTRA — imposible de reproducir bit a bit en JS sin
 * BigInt (lento) o emulación frágil. Aquí el gradiente de cada vértice del retículo se elige con
 * `hash2i` (u32, `Math.imul`/`>>>0`), lo que ES bit a bit idéntico Node=navegador (el requisito duro
 * §1.3) y además hace el ruido SEMBRABLE por diseño. Algoritmo: simplex 2D de Gustavson/Ashima
 * (esquina-por-esquina con la constante de escala 70), gradientes = grad3 proyectado a 2D.
 *
 * PURO: sin estado global, sin `Math.random`, sin `Date.now`. `noise2(seed,x,z) ∈ ~[-1, 1]`.
 */

import { hash2i } from './hash';

const F2 = 0.5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;

/** 12 gradientes (componentes x,y de grad3). `Int8Array` → indexado sin `undefined` (no aplica
 *  `noUncheckedIndexedAccess` a los typed arrays), y bit-exacto. */
// prettier-ignore
const GRAD2 = new Int8Array([
  1, 1,  -1, 1,   1, -1,  -1, -1,
  1, 0,  -1, 0,   1,  0,  -1,  0,
  0, 1,   0, -1,  0,  1,   0, -1,
]);

function corner(seed: number, i: number, j: number, x: number, y: number): number {
  let t = 0.5 - x * x - y * y;
  if (t < 0) return 0;
  const g = (hash2i(seed, i, j) % 12) * 2;
  t *= t;
  // g ∈ {0,2,…,22}, siempre dentro de GRAD2 (len 24); `!` satisface noUncheckedIndexedAccess.
  return t * t * (GRAD2[g]! * x + GRAD2[g + 1]! * y);
}

/** Ruido simplex 2D sembrado, en ~[-1, 1]. */
export function noise2(seed: number, xin: number, zin: number): number {
  // Sesgo al espacio simplex y celda contenedora.
  const s = (xin + zin) * F2;
  const i = Math.floor(xin + s);
  const j = Math.floor(zin + s);
  const t = (i + j) * G2;
  // Desplazamientos de la esquina 0 respecto al origen de la celda, en espacio (x,z).
  const x0 = xin - (i - t);
  const y0 = zin - (j - t);
  // ¿En qué triángulo del simplex cae? (inferior o superior).
  const i1 = x0 > y0 ? 1 : 0;
  const j1 = x0 > y0 ? 0 : 1;
  // Esquinas 1 y 2 (desplazadas en espacio no sesgado).
  const x1 = x0 - i1 + G2;
  const y1 = y0 - j1 + G2;
  const x2 = x0 - 1 + 2 * G2;
  const y2 = y0 - 1 + 2 * G2;
  const n0 = corner(seed, i, j, x0, y0);
  const n1 = corner(seed, i + i1, j + j1, x1, y1);
  const n2 = corner(seed, i + 1, j + 1, x2, y2);
  // 70 lleva la suma de las 3 contribuciones a ~[-1, 1] (constante estándar del simplex 2D).
  return 70 * (n0 + n1 + n2);
}
