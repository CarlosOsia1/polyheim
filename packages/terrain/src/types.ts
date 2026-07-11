/** Tipos compartidos de `@polyheim/terrain` (S4.1). */

/** Muestreador de ruido 2D puro: `(x, z) → valor`. Abstracción (DIP) sobre la que operan fBm/warp. */
export type Noise2 = (x: number, z: number) => number;

/** Vector 3D mutable (normales, sin asignar en el hot path). */
export type Vec3 = { x: number; y: number; z: number };

/** Altura + normal en un punto (versión sin-alloc para el mallado por vértice). */
export type HeightNormal = { h: number; nx: number; ny: number; nz: number };
