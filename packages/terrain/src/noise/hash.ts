/**
 * Hashing entero determinista para `@polyheim/terrain` (S4.1-H1).
 *
 * TODO el hashing es en enteros u32 con `Math.imul` + `>>> 0`: son las ÚNICAS operaciones que dan
 * bit a bit lo mismo en Node y en el navegador (§1.3 de CLAUDE.md, determinismo cliente=servidor).
 * Un LCG ingenuo (`x*31 + z`) produce correlaciones diagonales visibles en el scatter; este mezclador
 * (constantes de avalancha estilo MurmurHash3) rompe esas correlaciones entre celdas vecinas.
 *
 * Separación clave (de la investigación): el TERRENO es un campo global continuo (no se siembra por
 * chunk); solo el scatter / la variación DISCRETA por celda usa un PRNG local sembrado por `hash2i`.
 */

import { mulberry32 } from '@polyheim/atmosphere';

/** Mezcla `(seed, ix, iz)` (enteros) → u32 bien distribuido. Puro, bit a bit reproducible. */
export function hash2i(seed: number, ix: number, iz: number): number {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (ix | 0), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13) ^ (iz | 0), 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * Hash de un nodo para el DESEMPATE ESTABLE de colas de prioridad / BFS / Dijkstra / A* (S4.3).
 * Ordenar por `(costo, hashNode(nodo))` — nunca por orden de inserción — es lo que evita que cliente
 * y servidor tracen ríos/caminos distintos con la misma semilla (el bug #1 de generación derivada).
 */
export function hashNode(seed: number, ix: number, iz: number): number {
  return hash2i(seed ^ 0x51ed270b, ix, iz);
}

/** Un `float` en [0, 1) derivado del hash (para descartes/probabilidades deterministas). */
export function hashToUnit(h: number): number {
  return (h >>> 0) / 4294967296;
}

/**
 * PRNG local por chunk, sembrado por `hash2i(seed, cx, cz)` → `mulberry32`. Reproducible e
 * INDEPENDIENTE por chunk (el scatter de un chunk no depende de sus vecinos), lo que permite generar
 * chunks en workers sin estado compartido. `salt` separa sub-streams (p. ej. árboles vs rocas).
 */
export function chunkRng(seed: number, cx: number, cz: number, salt = 0): () => number {
  return mulberry32(hash2i((seed ^ Math.imul(salt, 0x9e3779b9)) >>> 0, cx, cz));
}
