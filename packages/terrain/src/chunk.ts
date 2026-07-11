/**
 * Grilla de chunks del mundo (S4.1-H2). El mundo se tesela en chunks cuadrados de `CHUNK_SIZE`
 * anclados en (0,0) = el claro-origen. El terreno NO se siembra por chunk (es un campo global
 * continuo, `heightAt`): el chunk es solo la unidad de STREAMING/mallado. Estas utilidades son
 * puras y las comparten el mallador del cliente (S4.1-H2) y la partición por región (S4.3).
 */

/** Lado del chunk en metros. 64 m equilibra draw calls (1/chunk) y coste de generación. */
export const CHUNK_SIZE = 64;

/** Coordenada entera de chunk que contiene la posición mundial (x | z). */
export function chunkIndex(worldCoord: number): number {
  return Math.floor(worldCoord / CHUNK_SIZE);
}

/** Origen mundial (esquina mínima) del chunk `(cx, cz)`. */
export function chunkOrigin(cx: number, cz: number): { x: number; z: number } {
  return { x: cx * CHUNK_SIZE, z: cz * CHUNK_SIZE };
}
