import * as THREE from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import {
  attribute,
  cameraPosition,
  color,
  float,
  instanceIndex,
  mix,
  positionLocal,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import { hexToRGB, SEASON_STRENGTH, srgbToLinear, varyFoliage, type RGB } from '@polyheim/atmosphere';
import type { FloatNode, Vec3Node } from './nodeTypes';
import { localHeight, phaseFromOrigin, windSwayOffset, WIND } from './windNode';
import { ditherHash, occlusionFactor, OCCLUDER_ALPHA } from './occlusionNode';

/**
 * scatterMaterial (F4 S4.2-H4 · fuente ÚNICA del LOOK) — el material de árbol/pasto/roca de OSIA, en UN
 * lugar. Compone las cuatro piezas: (1) COLOR por instancia (copa = DataTexture muestreada por
 * `instanceIndex`; tronco = corteza; roca = su color), (2) VIENTO (windNode), (3) OCLUSIÓN + dither
 * (occlusionNode) y (4) FADE lejano estilo Distant Horizons (se encoge hacia la base por distancia). El
 * claro y el mundo consumen la MISMA fábrica: ajustar el aspecto de un árbol se hace SOLO aquí.
 *
 * `phaseMode`: el claro desfasa el mecido por índice de instancia ('index', reproduce el shimmer que
 * Carlos aprobó — seguro porque el claro nunca re-hornea el orden); el mundo streameado lo desfasa por
 * posición-mundo ('origin', estable ante los re-builds del streaming).
 */

/** Corteza: marrón cálido low-poly (constante; el nodo `color` lo pasa a linear). */
const BARK_HEX = 0x3a2c20;

const attrOrigin = (): Vec3Node => attribute('instOrigin', 'vec3') as unknown as Vec3Node;
const attrIsFoliage = (): FloatNode => attribute('isFoliage', 'float') as unknown as FloatNode;

/** Fade Distant Horizons: 1 cerca → 0 pasado `fadeEnd` (la instancia se colapsa a su base). */
function distanceVis(origin: Vec3Node, fadeStart: number, fadeEnd: number): FloatNode {
  const dist = origin.sub(cameraPosition).length();
  return float(1).sub(smoothstep(float(fadeStart), float(fadeEnd), dist));
}

export type FoliageMaterialOpts = {
  /** DataTexture (1×capacity, RGBA float lineal) con el color por instancia. */
  tintTex: THREE.DataTexture;
  /** Ancho de la DataTexture (para muestrear el píxel de la instancia). */
  capacity: number;
  /** Desfase del mecido: 'index' (claro curado) | 'origin' (mundo streameado). */
  phaseMode: 'index' | 'origin';
  /** Radio de copa (m) para el corredor de oclusión (dato por especie). */
  canopyRadius: number;
  fadeStart: number;
  fadeEnd: number;
};

/** Material de ÁRBOL: color por instancia + viento + oclusión/dither + fade. Lo usan claro y mundo. */
export function createFoliageMaterial(opts: FoliageMaterialOpts): MeshStandardNodeMaterial {
  const mat = new MeshStandardNodeMaterial({ flatShading: true, roughness: 0.85 });
  const origin = attrOrigin();
  const isFoliage = attrIsFoliage();

  // Color: copa = píxel de la instancia en la DataTexture; tronco = corteza (isFoliage 1/0 por vértice).
  const u = instanceIndex.toFloat().add(0.5).div(opts.capacity);
  const texel = texture(opts.tintTex, vec2(u, 0.5));
  mat.colorNode = mix(color(BARK_HEX), texel.rgb, isFoliage);

  // Viento (vertex) + fade: se mece la posición y luego se colapsa hacia la base por distancia.
  const phase =
    opts.phaseMode === 'index' ? instanceIndex.toFloat().mul(WIND.phaseStep) : phaseFromOrigin(origin);
  const sway = windSwayOffset(phase, localHeight());
  const vis = distanceVis(origin, opts.fadeStart, opts.fadeEnd);
  mat.positionNode = positionLocal.add(sway).mul(vis);

  // Oclusión: lo que tapa al avatar baja a OCCLUDER_ALPHA; el dither estable lo vuelve "granulado".
  const occ = occlusionFactor(origin, float(opts.canopyRadius));
  mat.opacityNode = mix(float(1), float(OCCLUDER_ALPHA), occ).mul(vis);
  // Semilla del dither ESTABLE ante los rebuilds del streaming (D109): el mundo la siembra en la
  // posición-mundo (positionLocal + instOrigin) — invariante a la reasignación de índices que hace
  // ScatterManager.rebuild al cruzar chunks, que antes re-sorteaba el grano de TODO el bosque lejano
  // en un frame (el parpadeo). El claro curado (index) nunca re-hornea el orden → grano ya estable.
  mat.alphaTestNode =
    opts.phaseMode === 'origin' ? ditherHash(positionLocal.add(origin)) : ditherHash();

  return mat;
}

export type RockMaterialOpts = {
  tintTex: THREE.DataTexture;
  capacity: number;
  fadeStart: number;
  fadeEnd: number;
};

/** Material de ROCA: color por instancia + fade. Sin viento (la piedra no se mece) ni oclusión. */
export function createRockMaterial(opts: RockMaterialOpts): MeshStandardNodeMaterial {
  const mat = new MeshStandardNodeMaterial({ flatShading: true, roughness: 0.9 });
  const origin = attrOrigin();
  const u = instanceIndex.toFloat().add(0.5).div(opts.capacity);
  mat.colorNode = texture(opts.tintTex, vec2(u, 0.5)).rgb;
  mat.positionNode = positionLocal.mul(distanceVis(origin, opts.fadeStart, opts.fadeEnd));
  return mat;
}

/** Base del pasto del claro (fuente única): el color natural antes del tinte de estación 'grass'. */
const GRASS_BASE = '#25402e';

export type GrassMaterialOpts = { fadeStart: number; fadeEnd: number };
export type GrassMaterial = {
  material: MeshStandardNodeMaterial;
  /** Aplica el tinte de estación 'grass' (rgb sRGB 0..1): base mezclada con el pasto estacional → lineal. */
  setSeasonTint: (grass: RGB) => void;
};

/**
 * Material de CÉSPED: color de estación (uniforme) + viento (la brizna ahora se mece) + fade vertical
 * (encoge hacia el suelo). La fórmula del color de pasto vive AQUÍ (fuente única): la comparten el claro
 * y el mundo, mezclada en UN espacio (sRGB → lineal), así ambos coinciden (resuelve el MED-14 del review).
 */
export function createGrassMaterial(opts: GrassMaterialOpts): GrassMaterial {
  const baseRGB = hexToRGB(GRASS_BASE);
  const colorU = uniform(new THREE.Color(GRASS_BASE));
  const mat = new MeshStandardNodeMaterial({ flatShading: true, roughness: 0.95 });
  mat.colorNode = colorU;
  const origin = attrOrigin();
  const sway = windSwayOffset(phaseFromOrigin(origin), localHeight());
  const vis = distanceVis(origin, opts.fadeStart, opts.fadeEnd);
  mat.positionNode = positionLocal.add(sway).mul(vec3(1, vis, 1));

  const s = SEASON_STRENGTH.grass;
  return {
    material: mat,
    setSeasonTint: (grass) => {
      colorU.value.setRGB(
        srgbToLinear(baseRGB[0] * (1 - s) + grass[0] * s),
        srgbToLinear(baseRGB[1] * (1 - s) + grass[1] * s),
        srgbToLinear(baseRGB[2] * (1 - s) + grass[2] * s),
      );
    },
  };
}

// ---------- Horneado del COLOR por instancia (fórmula única; se mezcla en espacio LINEAL) ----------

/**
 * Escribe en `tintData` (RGBA float, lineal) el color de la COPA de la instancia `i`: el follaje de la
 * ESTACIÓN variado por árbol en OKLCH (`varyFoliage`) → linear. Fuente única de la fórmula de color de
 * árbol (la comparten claro y mundo).
 */
export function bakeFoliageTint(
  tintData: Float32Array,
  i: number,
  seasonFoliage: RGB,
  dL: number,
  dC: number,
  dH: number,
): void {
  const c = varyFoliage(seasonFoliage, dL, dC, dH); // sRGB 0..1, "en familia" con la estación
  tintData[i * 4] = srgbToLinear(c[0]);
  tintData[i * 4 + 1] = srgbToLinear(c[1]);
  tintData[i * 4 + 2] = srgbToLinear(c[2]);
  tintData[i * 4 + 3] = 1;
}

/**
 * Escribe en `tintData` (lineal) el color de la ROCA `i`: su piedra base mezclada con el suelo de la
 * estación (en sRGB, `groundStrength`) + una variación SOLO de luminosidad por instancia (la piedra es
 * casi acromática). Fuente única del color de roca.
 */
export function bakeRockTint(
  tintData: Float32Array,
  i: number,
  baseRGB: RGB,
  seasonGround: RGB,
  groundStrength: number,
  dL: number,
): void {
  const g = groundStrength;
  const b: RGB = [
    baseRGB[0] * (1 - g) + seasonGround[0] * g,
    baseRGB[1] * (1 - g) + seasonGround[1] * g,
    baseRGB[2] * (1 - g) + seasonGround[2] * g,
  ];
  const c = varyFoliage(b, dL, 1, 0);
  tintData[i * 4] = srgbToLinear(c[0]);
  tintData[i * 4 + 1] = srgbToLinear(c[1]);
  tintData[i * 4 + 2] = srgbToLinear(c[2]);
  tintData[i * 4 + 3] = 1;
}
