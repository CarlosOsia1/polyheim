/**
 * Mallado de un chunk de terreno (S4.1-H2) — PURO: devuelve typed arrays, sin Three (se ejecuta en un
 * Web Worker y el hilo principal arma el BufferGeometry). Malla regular (N×N celdas) muestreada del
 * campo GLOBAL `@polyheim/terrain`; como la altura es global-continua, los vértices del borde de dos
 * chunks vecinos coinciden EXACTO → cero costura sin coser nada.
 *
 * Posiciones en coordenadas LOCALES (0..CHUNK_SIZE en X/Z) con la Y en altura de mundo: el mesh se
 * coloca en el origen del chunk, así los chunks lejanos no pierden precisión de coma flotante.
 *
 * SIN normales: el material del terreno es `flatShading` (identidad low-poly de OSIA, como el suelo/
 * árboles/monolito actuales). Con flatShading, Three deriva la normal por fragmento desde las
 * posiciones e IGNORA el atributo de normales → computarlas serían 4 muestreos de altura extra por
 * vértice (5×) desperdiciados. El look facetado casa entre chunks por construcción (posiciones
 * continuas), sin costura. (La pendiente para el scatter de S4.2 sale de `slopeAt`, no de aquí.)
 *
 * SKIRTS (faldas): un borde vertical que cuelga hacia abajo en el perímetro. Tapa las grietas
 * (T-junctions) donde un chunk de resolución alta linda con uno de resolución baja, SIN stitching
 * (la trampa AAA que el anti-alcance prohíbe): la falda + la niebla ocultan la grieta.
 */

import { CHUNK_SIZE, surfaceHeightAt, soilLinearAt } from '@polyheim/terrain';

export type ChunkMesh = {
  /** [x,y,z] por vértice (X/Z locales 0..CHUNK_SIZE, Y en altura de mundo). */
  positions: Float32Array;
  /** Color de suelo por bioma (S4.2-H3): [r,g,b] LINEAR por vértice (atributo `soilColor`). */
  colors: Float32Array;
  /** Índices de triángulos (grilla + faldas). Uint16 cuando caben (<65536 vértices) para halvar el buffer
   *  de VRAM/subida (D151); Uint32 solo si un tile enorme lo exigiera. `THREE.BufferAttribute` acepta ambos. */
  indices: Uint16Array | Uint32Array;
  /** Nº total de vértices (grilla + skirt). */
  vertexCount: number;
  /** Nº de vértices de la grilla (los primeros del buffer; el resto son skirt). */
  gridVertexCount: number;
};

/** Profundidad por defecto de la falda (m): mayor que el mayor salto de altura entre resoluciones
 *  vecinas (near/mid/far). Con margen para picos empinados — la falda es geometría oculta que cuelga
 *  recta hacia abajo detrás de la superficie, así que sobrar es barato y faltar deja ver el cielo. */
export const DEFAULT_SKIRT_DEPTH = 6;

/**
 * Construye la malla del chunk `(cx, cz)` de `CHUNK_SIZE` m con `resolution` celdas por lado. Wrapper
 * de LOD0 sobre `buildTileGeometry` (tile de 64 m anclado a la grilla de chunks). Determinista.
 */
export function buildChunkGeometry(
  seed: number,
  cx: number,
  cz: number,
  resolution: number,
  skirtDepth: number = DEFAULT_SKIRT_DEPTH,
): ChunkMesh {
  return buildTileGeometry(seed, cx * CHUNK_SIZE, cz * CHUNK_SIZE, CHUNK_SIZE, resolution, skirtDepth);
}

/**
 * Construye la malla de un TILE cuadrado de `tileSize` m con esquina mínima en el mundo (`originX`,
 * `originZ`) y `resolution` celdas por lado. Es la primitiva del clipmap (S4.2 LOD estilo Distant
 * Horizons): el mismo campo global `@polyheim/terrain` muestreado a distintas escalas — cerca tiles chicos
 * y finos, lejos tiles GRANDES con triángulos gruesos y color promediado (más sólido) → mismo coste de
 * vértices por tile pero cada nivel llega 2× más lejos. Posiciones LOCALES 0..tileSize (el mesh se ancla
 * en el origen del tile → sin pérdida de precisión lejos). Determinista: mismos args ⇒ mismos arrays.
 */
export function buildTileGeometry(
  seed: number,
  originX: number,
  originZ: number,
  tileSize: number,
  resolution: number,
  skirtDepth: number = DEFAULT_SKIRT_DEPTH,
): ChunkMesh {
  const N = resolution;
  const side = N + 1;
  const gridVertexCount = side * side;
  const step = tileSize / N;

  // Grilla (N+1)² + faldas (4 bordes × (N+1) vértices).
  const skirtVerts = 4 * side;
  const totalVerts = gridVertexCount + skirtVerts;
  const positions = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3); // color de suelo por bioma (linear), 1 por vértice
  // 2 triángulos por celda + 2 por segmento de falda (4 bordes × N segmentos). Índices en Uint16 cuando
  // el tile cabe (<65536 vértices, el caso normal: N≤254) → mitad de bytes de VRAM y de subida (D151).
  const indexCount = N * N * 6 + 4 * N * 6;
  const indices = totalVerts < 65536 ? new Uint16Array(indexCount) : new Uint32Array(indexCount);

  let vp = 0; // puntero de vértices
  let ip = 0; // puntero de índices

  // --- vértices de la grilla (1 muestreo de altura + 1 de color de suelo por vértice) ---
  for (let j = 0; j <= N; j++) {
    for (let i = 0; i <= N; i++) {
      const lx = i * step;
      const lz = j * step;
      const o = vp * 3;
      const wx = originX + lx;
      const wz = originZ + lz;
      positions[o] = lx;
      positions[o + 1] = surfaceHeightAt(seed, wx, wz);
      positions[o + 2] = lz;
      // Color de suelo por bioma (S4.2-H3): mezcla de suelos por pesos, en linear. Se interpola suave
      // entre vértices (flatShading solo aplana la NORMAL, no el color) → gradiente de bioma sin costura.
      soilLinearAt(seed, wx, wz, colors, o);
      vp++;
    }
  }

  const grid = (i: number, j: number): number => j * side + i;

  // --- triángulos de la grilla (winding CCW visto desde arriba) ---
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const a = grid(i, j);
      const b = grid(i + 1, j);
      const c = grid(i, j + 1);
      const d = grid(i + 1, j + 1);
      indices[ip++] = a;
      indices[ip++] = c;
      indices[ip++] = b;
      indices[ip++] = b;
      indices[ip++] = c;
      indices[ip++] = d;
    }
  }

  // --- faldas: una cortina por cada uno de los 4 bordes, colgando `skirtDepth` hacia abajo ---
  // El winding se elige para que la cara MIRE HACIA AFUERA del chunk. Si mirara hacia adentro, el
  // culling de cara trasera (FrontSide) la descartaría y la grieta del T-junction dejaría ver el cielo
  // (bug real cazado por Carlos, S4.1): los 4 bordes miran a direcciones opuestas, así que dos de ellos
  // necesitan el orden de triángulos invertido (`flip`).
  const addSkirtEdge = (edgeGridIndex: (k: number) => number, flip: boolean): void => {
    const firstSkirt = vp;
    for (let k = 0; k < side; k++) {
      const g = edgeGridIndex(k);
      const go = g * 3;
      const so = vp * 3;
      positions[so] = positions[go]!;
      positions[so + 1] = positions[go + 1]! - skirtDepth;
      positions[so + 2] = positions[go + 2]!;
      // La falda hereda el color del vértice de grilla del que cuelga (misma tierra, sin costura).
      colors[so] = colors[go]!;
      colors[so + 1] = colors[go + 1]!;
      colors[so + 2] = colors[go + 2]!;
      vp++;
    }
    for (let k = 0; k < N; k++) {
      const g0 = edgeGridIndex(k);
      const g1 = edgeGridIndex(k + 1);
      const s0 = firstSkirt + k;
      const s1 = firstSkirt + k + 1;
      if (flip) {
        indices[ip++] = g0;
        indices[ip++] = s0;
        indices[ip++] = g1;
        indices[ip++] = g1;
        indices[ip++] = s0;
        indices[ip++] = s1;
      } else {
        indices[ip++] = g0;
        indices[ip++] = g1;
        indices[ip++] = s0;
        indices[ip++] = s1;
        indices[ip++] = s0;
        indices[ip++] = g1;
      }
    }
  };

  addSkirtEdge((k) => grid(k, 0), false); // borde z=0   → normal −Z (afuera) ✓
  addSkirtEdge((k) => grid(k, N), true); //  borde z=máx → afuera es +Z → invertir
  addSkirtEdge((k) => grid(0, k), true); //  borde x=0   → afuera es −X → invertir
  addSkirtEdge((k) => grid(N, k), false); // borde x=máx → normal +X (afuera) ✓

  return { positions, colors, indices, vertexCount: vp, gridVertexCount };
}
