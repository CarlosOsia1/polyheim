import * as THREE from 'three';
import { mergeParts, trunk, coneCenter, blobAt } from './treeGeometry';

/**
 * Roster de especies del scatter (S4.2-H4) — el binding de RENDER. La BASE de todos los árboles es el
 * PINO DEL CLARO que Carlos diseñó y ama (tronco + 3 conos apilados): no se reinventa, se reutiliza y las
 * demás especies son variaciones fieles de esa familia. Cada árbol se mergea en UNA geometría → 1
 * InstancedMesh = 1 draw call (§7). El atributo `isFoliage` (1 copa / 0 tronco) deja pintar el tronco
 * marrón y la copa con el color por instancia. Base al ras del suelo (y=0): el fade del LOD la encoge
 * hacia su base. Datos, no lógica.
 *
 * `tint` = sesgo de color por especie (sobre la variación por árbol, con los rangos del claro): pino base,
 * roble dorado (matiz cálido + más croma), abedul claro y algo apagado, acacia cálida.
 */

export type SpeciesFamily = 'foliage' | 'rock';

export type SpeciesDef = {
  id: string;
  family: SpeciesFamily;
  /** Color de la ROCA (sRGB hex). En árboles no se usa: la copa parte del color de la ESTACIÓN (como el claro). */
  base: string;
  /** Sesgo de color por especie (OKLCH): dL luminosidad, dCmul FACTOR de croma, dH giro de matiz (grados). */
  tint: { dL: number; dCmul: number; dH: number };
  /** Radio de copa (m) — el corredor de OCLUSIÓN (S4.2-H4). Dato por especie, no lógica. */
  canopyRadius: number;
  /** Altura de copa (m) — reservado para el corte de oclusión por altura (follow-up). */
  canopyTop: number;
  geometry: () => THREE.BufferGeometry;
};

export const SPECIES: readonly SpeciesDef[] = [
  // PINO = el pino del claro EXACTO (tronco Cyl 0.12/0.16/1 + conos 0.9/0.68/0.46 centrados en 1.1/1.8/2.5).
  {
    id: 'pino',
    family: 'foliage',
    base: '#2c4a34',
    tint: { dL: 0, dCmul: 1, dH: 0 },
    canopyRadius: 0.9,
    canopyTop: 3.05,
    geometry: () =>
      mergeParts([
        { geo: trunk(0.12, 0.16, 1.0, 6), foliage: false },
        { geo: coneCenter(0.9, 1.1, 7, 1.1), foliage: true },
        { geo: coneCenter(0.68, 1.1, 7, 1.8), foliage: true },
        { geo: coneCenter(0.46, 1.1, 7, 2.5), foliage: true },
      ]),
  },
  // ROBLE: copa ancha y REDONDEADA (falda + domo), dorada.
  {
    id: 'roble',
    family: 'foliage',
    base: '#5c6a30',
    tint: { dL: 0, dCmul: 1.12, dH: -30 },
    canopyRadius: 1.1,
    canopyTop: 2.9,
    geometry: () =>
      mergeParts([
        { geo: trunk(0.15, 0.2, 0.9, 6), foliage: false },
        { geo: coneCenter(1.1, 1.1, 8, 1.05), foliage: true },
        { geo: blobAt(0.9, 1.15, 0.9, 2.05), foliage: true },
      ]),
  },
  // ABEDUL: esbelto y ALTO (tronco fino + 3 conos estrechos).
  {
    id: 'abedul',
    family: 'foliage',
    base: '#7c8a54',
    tint: { dL: 0.05, dCmul: 0.9, dH: 7 },
    canopyRadius: 0.62,
    canopyTop: 3.1,
    geometry: () =>
      mergeParts([
        { geo: trunk(0.09, 0.13, 1.15, 6), foliage: false },
        { geo: coneCenter(0.62, 1.15, 6, 1.15), foliage: true },
        { geo: coneCenter(0.46, 1.1, 6, 1.9), foliage: true },
        { geo: coneCenter(0.32, 1.05, 5, 2.6), foliage: true },
      ]),
  },
  // ACACIA: sombrilla plana sobre tronco alto (sabana).
  {
    id: 'acacia',
    family: 'foliage',
    base: '#8a7d44',
    tint: { dL: -0.03, dCmul: 1.05, dH: -18 },
    canopyRadius: 1.55,
    canopyTop: 2.7,
    geometry: () =>
      mergeParts([
        { geo: trunk(0.13, 0.18, 1.55, 6), foliage: false },
        { geo: coneCenter(1.55, 0.75, 8, 1.95), foliage: true },
        { geo: coneCenter(1.05, 0.55, 7, 2.3), foliage: true },
      ]),
  },
  // Aguja de roca afilada (una sola primitiva; sin tronco).
  { id: 'aguja', family: 'rock', base: '#8b909a', tint: { dL: 0, dCmul: 1, dH: 0 }, canopyRadius: 0.34, canopyTop: 3.0, geometry: () => new THREE.ConeGeometry(0.34, 3.0, 5).translate(0, 1.5, 0) },
  // Canto rodado facetado.
  {
    id: 'roca',
    family: 'rock',
    base: '#4d4a52',
    tint: { dL: 0, dCmul: 1, dH: 0 },
    canopyRadius: 0.5,
    canopyTop: 0.5,
    geometry: () => new THREE.DodecahedronGeometry(0.5, 0).scale(1, 0.7, 1).translate(0, 0.34, 0),
  },
] as const;

export const SPECIES_IDS: readonly string[] = SPECIES.map((s) => s.id);
