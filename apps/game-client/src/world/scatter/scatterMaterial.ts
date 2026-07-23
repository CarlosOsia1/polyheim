import * as THREE from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import {
  attribute,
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
import { avatarPosXZ, ditherHash, occlusionFactor, OCCLUDER_ALPHA } from './occlusionNode';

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
/** Seed estable por instancia ([0,512), hash de la posición absoluta) — semilla object-space del dither (D110). */
const attrSeed = (): FloatNode => attribute('instSeed', 'float') as unknown as FloatNode;

/**
 * Fade Distant Horizons: 1 cerca → 0 pasado `fadeEnd` (la instancia se colapsa a su base). Mide la
 * distancia HORIZONTAL al AVATAR (no a la cámara): la cámara de 3ª persona hace SNAP instantáneo al
 * ocluirse (caminar tras un árbol/loma) y cambia con la órbita del mouse → medir desde ahí desplazaba el
 * fade de TODA la banda lejana a la vez cada frame = el bosque «respiraba»/parpadeaba. El avatar y el
 * `origin` de la instancia están en coord ABSOLUTA (D112 — sin floating-origin); a ≤4 km la resta es
 * fp32-exacta (0,24 mm).
 */
function distanceVis(origin: Vec3Node, fadeStart: number | FloatNode, fadeEnd: number | FloatNode): FloatNode {
  // D142: acepta NÚMERO (constante horneada — pasto/claro) o NODO (uniform vivo — el fade de árboles/rocas
  // del mundo sigue `lod.ts` y el slider de «distancia de detalle» del menú lo mueve SIN rebuild).
  const s = typeof fadeStart === 'number' ? (float(fadeStart) as unknown as FloatNode) : fadeStart;
  const e = typeof fadeEnd === 'number' ? (float(fadeEnd) as unknown as FloatNode) : fadeEnd;
  const dist = vec2(origin.x, origin.z).sub(avatarPosXZ()).length();
  return float(1).sub(smoothstep(s, e, dist));
}

/**
 * Modo del FADE LEJANO del follaje (DEBUG A/B del rediseño anti-parpadeo). Compartido por TODOS los
 * materiales de árbol (claro + mundo). Lo togglea `setFoliageFadeMode` con una tecla en dev.
 *  0 = DETERMINISTA (estilo Minecraft, el rediseño): el árbol lejano se apaga SOLO por colapso de
 *      geometría (como el pasto/rocas, que no llevan dither y no parpadean). El dither actúa únicamente
 *      sobre la OCLUSIÓN, cuya opacidad es estable → el grano NO hierve al caminar.
 *  1 = LEGADO: el dither estocástico sobre la opacidad que DESLIZA con la distancia (`·vis`) → hierve sin
 *      TAA. Es el comportamiento que Carlos veía parpadear; se conserva solo para comparar en vivo.
 */
const foliageFadeMode = uniform(0);

/** DEBUG: alterna el fade lejano del follaje entre determinista (false) y el dither legado (true). */
export function setFoliageFadeMode(legacy: boolean): void {
  foliageFadeMode.value = legacy ? 1 : 0;
}

export type FoliageMaterialOpts = {
  /** DataTexture 2D (tintW×tintH, RGBA float lineal, row-major) con el color por instancia (D151).
   *  2D (no 1×N) para que la capacidad supere el límite de 8192 px de ancho de textura de GPUs de
   *  gama baja (G4): el índice lineal `i` de la instancia mapea a (i%tintW, i/tintW). */
  tintTex: THREE.DataTexture;
  /** Dimensiones de la DataTexture 2D (para muestrear el píxel de la instancia por índice lineal). */
  tintW: number;
  tintH: number;
  /** Desfase del mecido: 'index' (claro curado) | 'origin' (mundo streameado). */
  phaseMode: 'index' | 'origin';
  /** Radio de copa (m) para el corredor de oclusión (dato por especie). */
  canopyRadius: number;
  fadeStart: number | FloatNode;
  fadeEnd: number | FloatNode;
};

/** UV 2D del píxel de la instancia en la textura de tinte row-major (D151): índice lineal → (col,row). */
function tintUV(tintW: number, tintH: number) {
  const idx = instanceIndex.toFloat();
  const u = idx.mod(tintW).add(0.5).div(tintW);
  const v = idx.div(tintW).floor().add(0.5).div(tintH);
  return vec2(u, v);
}

/** Material de ÁRBOL: color por instancia + viento + oclusión/dither + fade. Lo usan claro y mundo. */
export function createFoliageMaterial(opts: FoliageMaterialOpts): MeshStandardNodeMaterial {
  const mat = new MeshStandardNodeMaterial({ flatShading: true, roughness: 0.85 });
  const origin = attrOrigin();
  const isFoliage = attrIsFoliage();

  // Color: copa = píxel de la instancia en la DataTexture 2D; tronco = corteza (isFoliage 1/0 por vértice).
  const texel = texture(opts.tintTex, tintUV(opts.tintW, opts.tintH));
  mat.colorNode = mix(color(BARK_HEX), texel.rgb, isFoliage);

  // Viento (vertex) + fade: se mece la posición y luego se colapsa hacia la base por distancia.
  // Fase del mundo streameado = seed estable por instancia (D110): NO la posición-mundo, que a gran escala
  // congela el mecido (el enorme argumento del sin traga el avance de windTime en fp32) y salta en el
  // rebase del floating origin. El seed acotado descorrelaciona árboles y es invariante a escala y rebase.
  const phase =
    opts.phaseMode === 'index' ? instanceIndex.toFloat().mul(WIND.phaseStep) : attrSeed();
  const sway = windSwayOffset(phase, localHeight());
  const vis = distanceVis(origin, opts.fadeStart, opts.fadeEnd);
  mat.positionNode = positionLocal.add(sway).mul(vis);

  // Oclusión: lo que tapa al avatar baja a OCCLUDER_ALPHA; el dither estable lo vuelve "granulado".
  const occ = occlusionFactor(origin, float(opts.canopyRadius));
  // FADE LEJANO DETERMINISTA (rediseño anti-parpadeo, estilo Minecraft — decisión de Carlos): la opacidad
  // ya NO se multiplica por el fade de distancia (`vis`). El árbol lejano se apaga SOLO por COLAPSO DE
  // GEOMETRÍA (`positionNode·vis`, abajo), exactamente como el pasto y las rocas — que no llevan dither y
  // JAMÁS parpadean. Así el dither (alphaTest) solo actúa sobre la OCLUSIÓN, cuya opacidad es ESTABLE
  // (0.18 constante mientras el árbol tapa al avatar) → el grano no "hierve". El hervor que Carlos veía
  // venía de multiplicar la opacidad por `vis`: `vis` desliza con cada paso y arrastra el umbral del
  // alphaTest a través del hash de cada píxel (Hashed Alpha Testing necesita TAA para promediar eso, y
  // este renderer es monosample). Modo LEGADO (`foliageFadeMode=1`, tecla debug) re-multiplica por `vis`
  // para comparar A/B en vivo. Pasto/rocas ya eran deterministas; ahora el árbol también.
  const occOpacity = mix(float(1), float(OCCLUDER_ALPHA), occ);
  mat.opacityNode = occOpacity.mul(mix(float(1), vis, foliageFadeMode));
  // Dither en OBJECT-SPACE (D110): el hash se siembra en un seed pequeño y estable por instancia
  // (positionLocal + instSeed acotado), NO en la posición-mundo (que hierve por fp32 lejos del origen).
  // Sigue siendo la técnica correcta para la OCLUSIÓN (grano granulado sin sorting, estable monosample);
  // lo que se corrigió arriba es que ya no lo pisa el fade de distancia deslizante.
  mat.alphaTestNode = opts.phaseMode === 'origin' ? ditherHash(attrSeed()) : ditherHash();

  return mat;
}

export type RockMaterialOpts = {
  tintTex: THREE.DataTexture;
  tintW: number;
  tintH: number;
  fadeStart: number | FloatNode;
  fadeEnd: number | FloatNode;
};

/** Material de ROCA: color por instancia + fade. Sin viento (la piedra no se mece) ni oclusión. */
export function createRockMaterial(opts: RockMaterialOpts): MeshStandardNodeMaterial {
  const mat = new MeshStandardNodeMaterial({ flatShading: true, roughness: 0.9 });
  const origin = attrOrigin();
  mat.colorNode = texture(opts.tintTex, tintUV(opts.tintW, opts.tintH)).rgb;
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
