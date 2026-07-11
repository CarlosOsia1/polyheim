/**
 * Clipmap LOD del terreno (S4.2, estilo Distant Horizons) — decide QUÉ tiles dibujar alrededor del
 * jugador y a qué escala: cerca, tiles chicos y finos; lejos, tiles GRANDES (el lado se DUPLICA por
 * nivel) con triángulos gruesos y color promediado (más sólido). Cada nivel llega ~2× más lejos por
 * ~el mismo nº de tiles → el coste crece LOGARÍTMICO con la distancia de visión, no cuadrático (que es
 * lo que mataba a los chunks de tamaño fijo: 2× más lejos = 4× más chunks).
 *
 * Modelo: un QUADTREE centrado en el jugador. Un nodo se subdivide en 4 mientras el jugador esté cerca
 * (dist < lodFactor·lado); si no, se dibuja como una HOJA a esa escala. Las hojas PARTICIONAN el plano
 * EXACTO (cada punto en una y solo una hoja) → sin solape (z-fighting) ni hueco. Los T-junctions entre
 * hojas de distinto nivel los tapan las FALDAS del mallado (`buildTileGeometry`). Como todo muestrea el
 * MISMO campo global (`surfaceHeightAt`), los vértices compartidos casan por construcción.
 *
 * PURO: sin Three, sin estado. Entra (px,pz) del jugador → sale la lista de hojas {level,tx,tz}. Es
 * render-only (client-local): NO exige determinismo bit a bit cliente=servidor (el server no hace LOD).
 */

/** Una hoja del quadtree: un tile de `baseTile·2^level` m con esquina mínima en (tx·size, tz·size). */
export type ClipmapLeaf = { level: number; tx: number; tz: number };

export type ClipmapConfig = {
  /** Nivel más grueso (raíz). La distancia de visión ≈ baseTile·2^maxLevel. Es el knob del usuario. */
  maxLevel: number;
  /** Subdivide un nodo si el jugador está a < lodFactor·lado de él. Mayor = detalle fino más lejos. */
  lodFactor: number;
  /** Lado del tile de LOD0 (m). = CHUNK_SIZE. */
  baseTile: number;
  /** Celdas por lado según el nivel (index = level; se satura al último para niveles mayores). */
  resolution: readonly number[];
};

/**
 * Config por defecto: 7 niveles (LOD0..6) → visión ~64·2^6 ≈ 4 km. Medido: ~96 tiles peor-caso (draw
 * calls ≤ presupuesto §7) con ~206 m de detalle fino (LOD0) alrededor del jugador — de sobra para el
 * scatter de árboles/rocas. `lodFactor` 0.6 adelgaza los anillos lejanos sin sacrificar el detalle
 * cercano (el tile del jugador SIEMPRE se subdivide a LOD0, sea cual sea el factor).
 */
export const DEFAULT_CLIPMAP: ClipmapConfig = {
  maxLevel: 6,
  lodFactor: 0.6,
  baseTile: 64, // = CHUNK_SIZE
  resolution: [32, 32, 24, 20, 16, 12, 10],
};

/** maxLevel por preset de "distancia de visión" (ajustes del usuario). Todos caben en presupuesto. */
export const VIEW_DISTANCE_LEVELS = { cerca: 4, media: 5, lejos: 6, epica: 7 } as const;
export type ViewDistancePreset = keyof typeof VIEW_DISTANCE_LEVELS;

/** Config de clipmap para un preset de distancia (cambia solo el maxLevel; el resto es el default). */
export function clipmapForPreset(preset: ViewDistancePreset): ClipmapConfig {
  return { ...DEFAULT_CLIPMAP, maxLevel: VIEW_DISTANCE_LEVELS[preset] };
}

/** Plano lejano de cámara (m) que CONTIENE la vecindad 3×3 de raíces desde cualquier punto del root
 *  central: la esquina más lejana está a < 3·S. Margen incluido; evita que los tiles lejanos se recorten. */
export function cameraFarFor(cfg: ClipmapConfig): number {
  return viewDistanceOf(cfg) * 3;
}

/** Distancia de visión (m) aproximada de un maxLevel dado — para HUD/ajustes (no para geometría). */
export function viewDistanceOf(cfg: ClipmapConfig): number {
  return cfg.baseTile * 2 ** cfg.maxLevel;
}

/** Celdas por lado para un nivel (satura al último valor de la tabla). */
export function resolutionForLevel(cfg: ClipmapConfig, level: number): number {
  const r = cfg.resolution;
  return r[Math.min(level, r.length - 1)] ?? 16;
}

/** Distancia euclídea del punto (px,pz) al cuadrado [ox,ox+s]×[oz,oz+s] (0 si está dentro). */
function distToSquare(px: number, pz: number, ox: number, oz: number, s: number): number {
  const dx = Math.max(ox - px, 0, px - (ox + s));
  const dz = Math.max(oz - pz, 0, pz - (oz + s));
  return Math.sqrt(dx * dx + dz * dz);
}

/** Subdivide recursivamente el nodo (ox,oz,level) y empuja sus HOJAS a `out`. */
function subdivide(
  out: ClipmapLeaf[],
  px: number,
  pz: number,
  ox: number,
  oz: number,
  level: number,
  cfg: ClipmapConfig,
): void {
  const s = cfg.baseTile * 2 ** level;
  // Hoja si es el nivel más fino o el jugador está lo bastante lejos para no necesitar más detalle.
  if (level === 0 || distToSquare(px, pz, ox, oz, s) >= cfg.lodFactor * s) {
    out.push({ level, tx: Math.round(ox / s), tz: Math.round(oz / s) });
    return;
  }
  const h = s / 2;
  subdivide(out, px, pz, ox, oz, level - 1, cfg);
  subdivide(out, px, pz, ox + h, oz, level - 1, cfg);
  subdivide(out, px, pz, ox, oz + h, level - 1, cfg);
  subdivide(out, px, pz, ox + h, oz + h, level - 1, cfg);
}

/**
 * Hojas a dibujar alrededor de (px,pz), ESCRITAS en `out` (se vacía primero; sin asignar array nuevo).
 * Arranca de una vecindad 3×3 de tiles-raíz (nivel maxLevel) para que el jugador quede holgado dentro
 * de la cobertura en toda dirección; la recursión afina cerca del jugador.
 */
export function collectLeavesInto(out: ClipmapLeaf[], px: number, pz: number, cfg: ClipmapConfig): void {
  out.length = 0;
  const S = cfg.baseTile * 2 ** cfg.maxLevel;
  const rtx = Math.floor(px / S);
  const rtz = Math.floor(pz / S);
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      subdivide(out, px, pz, (rtx + dx) * S, (rtz + dz) * S, cfg.maxLevel, cfg);
    }
  }
}

/** Versión que asigna (para tests/observabilidad). */
export function collectLeaves(px: number, pz: number, cfg: ClipmapConfig): ClipmapLeaf[] {
  const out: ClipmapLeaf[] = [];
  collectLeavesInto(out, px, pz, cfg);
  return out;
}
