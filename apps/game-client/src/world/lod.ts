/**
 * LOD DEL MUNDO (D137) — fuente ÚNICA del umbral de DETALLE por distancia. A esta distancia el mundo pierde su
 * detalle «vivo»: los ÁRBOLES se desvanecen (ScatterManager) y el AGUA se congela (olas→0, reflejo→mate, espuma/
 * destellos→0, malla gruesa — waterMaterial.ts / Water.tsx). Alinear ambos en UNA línea perceptual (donde termina
 * el bosque, termina el detalle del agua) concentra el costo caro del agua (reflectores que re-renderizan la
 * escena, vértices de olas, ruidos de espuma) SOLO en el radio donde el ojo lo aprecia.
 */
export const DETAIL_FADE_START = 120; // m — aquí empieza a desvanecerse el detalle (árboles y agua viva)
export const DETAIL_FADE_END = 165; //   m — aquí el detalle terminó: sin árboles; agua quieta, mate y gruesa
