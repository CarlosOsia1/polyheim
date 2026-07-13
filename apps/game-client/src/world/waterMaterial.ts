'use client';

import * as THREE from 'three';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import {
  uniform,
  float,
  vec2,
  vec3,
  color,
  mix,
  max,
  saturate,
  smoothstep,
  length,
  sin,
  cos,
  pow,
  oneMinus,
  cross,
  normalize,
  dot,
  sign,
  step,
  cameraPosition,
  cameraNear,
  cameraFar,
  dFdx,
  dFdy,
  mx_noise_float,
  positionLocal,
  positionWorld,
  screenUV,
  viewportSharedTexture,
  viewportDepthTexture,
  perspectiveDepthToViewZ,
  depth,
  linearDepth,
} from 'three/tsl';
import type { FloatNode, Vec3Node } from './scatter/nodeTypes';

/**
 * Material del AGUA LOW-POLY (S5 — REBUILD #2, clon del asset «Low Poly Water | 100% GPU» de Unity que eligió
 * Carlos). La investigación D114 halló que el look ES el depth-buffer; el «todo blanco» de los 3 intentos
 * previos eran DOS bugs: (a) `linearDepth()` da [0,1] NORMALIZADO, no metros → se saturaba a 1; (b) MSAA → el
 * depth de escena era multisample e ilegible con `textureSample`. FIX (a): ruta viewZ (`perspectiveDepthToViewZ`).
 * FIX (b): `pass(..., {samples:0})` en AtmosphereFX.
 *
 * ⭐ CORRECCIÓN CLAVE (el «gran problema» que reportó Carlos con líneas rojas): la ORILLA del agua se define
 * por el DEPTH-BUFFER (el MISMO terreno poligonal que se ve en pantalla), NO por una fórmula analítica. Antes
 * el agua se recortaba con un disco orgánico analítico que NO casa con la malla del terreno (dos aproximaciones
 * distintas del mismo campo) → cortes RECTOS donde un triángulo del terreno «se comía» el agua y la espuma no
 * envolvía la intrusión. Ahora: el depth-test oculta el agua tras el terreno alto y el borde se desvanece justo
 * donde el terreno alcanza la superficie (waterMeters→0) → la silueta del agua == la silueta del terreno,
 * pixel-perfect. La generación (nivel/cuenca) NO se toca: sigue siendo `surfaceHeightAt`/`waterLevelAt` (D116).
 *
 * Frontera de determinismo INTACTA: el NIVEL/profundidad para la FÍSICA vive en `waterLevelAt` (puro, bit-exacto
 * cliente=servidor). TODO lo de aquí es COSMÉTICO y solo-cliente → lee libremente el framebuffer (color+depth).
 *
 * Material UNLIT (`MeshBasicNodeMaterial`): el color sale del gradiente de profundidad + la escena refractada
 * (que ya trae la luz), NO de la iluminación directa → no se enturbia de noche. Receta:
 *   PROFUNDIDAD en METROS: waterMeters = fragViewZ − sceneViewZ (ruta viewZ verificada).
 *   REFRACCIÓN: `viewportSharedTexture(uv)` (escena opaca ya pintada, UV desplazada por la ola) → se ve el fondo.
 *   FOAM DE INTERSECCIÓN (Roystan): línea blanca donde waterMeters→0 = orilla real Y contorno de cada roca.
 *   COLOR por profundidad (cian somero → teal hondo, teñido por BIOMA+ESTACIÓN D117) + olas calmas.
 */

// ── DEBUG (gate observable D114): true → pinta waterMeters en GRIS para confirmar que el depth se lee en metros.
const DEBUG_DEPTH = false;

// ── Olas Gerstner (GPU, en vertex). Calmas (referencia = estanque gentil). ──
// Espectro de olas: 2 ONDAS GRANDES y lentas (ZONAS del lago que suben y bajan — movimiento VISIBLE) + 2 de
// detalle. Pocas y gentiles (lago pequeño). El movimiento se VE en las facetas (flatShading tilta con la ola)
// y se REFLEJA en la espuma (la banda se empuja con `waveY`, abajo).
const WAVES = [
  { dx: 0.9, dz: 0.44, lambda: 15.0, amp: 0.26, speed: 0.33 }, // ondulación grande y lenta (zona sube/baja)
  { dx: -0.44, dz: 0.9, lambda: 9.0, amp: 0.15, speed: 0.4 }, //   segunda dirección
  { dx: 0.71, dz: -0.71, lambda: 5.0, amp: 0.06, speed: 0.6 }, //  detalle medio
  { dx: -0.89, dz: -0.45, lambda: 2.8, amp: 0.028, speed: 0.85 }, // rizo fino
] as const;
const WAVE_SCALE = 0.9; // amplitud global del oleaje; ↑ marcado · ↓ estanque de espejo
const STEEP = 0.45; // pico de cresta low-poly (0 seno suave → 1 cresta pinchada; ΣQ·w·A ≤ 1 = sin auto-corte)

// ── Color por profundidad. Cianes brillantes del asset, TEÑIDOS por el color de bioma+estación (D117). ──
// COLOR REALISTA POR BIOMA + ESTACIÓN/CLIMA (D117), IGUAL QUE LOS ÁRBOLES: el bajío y el hondo DERIVAN de la
// base del bioma (`waterBaseAt` + tinte de estación 'water', que llega por `setWaterColor` cada frame) — NO de
// cianes fijos. Así cada bioma da su agua realista: templado teal · tundra azul-gris glacial · desierto turbio
// verde-teal · y respira con la estación. Perillas: cuánto aclara el bajío / oscurece el hondo esa base.
const SHALLOW_LIFT = 1.55; // el bajío ACLARA la base del bioma (agua somera, clara y viva)
const DEEP_DARK = 0.5; //     el hondo OSCURECE la base del bioma (agua profunda)
const DEPTH_MAX = 3.5; // m — a esta profundidad el color llega a «hondo»
const TINT_MIN = 0.15; // opacidad del tinte de agua en la orilla (casi transparente → se ve el fondo)
const TINT_MAX = 0.9; //  opacidad del tinte de agua en lo hondo (casi opaco al color de agua)

// ── Refracción ──
const REFRACT_STR = 0.03; // desplazamiento en UV de pantalla por la normal de ola (0.02–0.05)

// ── Espuma de intersección (receta Roystan) ──
const FOAM_COLOR = 0xffffff; // blanco puro (nitidez toon)
const FOAM_DISTANCE = 0.6; // m — ancho BASE de la banda de espuma (orilla/roca). La ola lo modula (sube/baja).
const WAVE_FOAM_PUSH = 0.9; // cuánto EMPUJA la ola la espuma: la cresta la extiende, el valle la retrae → viva
const FOAM_NOISE = 0.5; // cuánto MUERDE el ruido el borde → penínsulas/burbujas irregulares (no una línea limpia)
const FOAM_EDGE_LO = 0.34; // umbral bajo del borde roto (> FOAM_NOISE/2 = 0.25 → 0 espuma GARANTIZADO en hondo)
const FOAM_EDGE_HI = 0.5; //  umbral alto (banda de AA del borde)

// ── Recorte de orilla CONFORMADO al terreno (depth-buffer) ──
const EDGE_M = 0.06; // m — banda de desvanecimiento del borde: el agua se apaga donde el terreno llega a la
//                      superficie. Pequeño = orilla nítida. Mata el z-fighting de la línea de agua.
const RADIAL_FEATHER = 3; // m — suavizado del backstop radial (ver abajo)

const FRESNEL_STR = 0.35; // reflejo de cielo al rasante (el «brillo de agua»); gateado de día
const SKY_TINT = 0xbcd4e6; // color del cielo que refleja el agua al rasante (azul pálido)

// Glint del sol por-faceta (destello, no espejo). Solo al RASANTE y solo de DÍA (gateado).
const GLINT_E0 = 0.9;
const GLINT_BAND = 0.04;
const GLINT_INT = 0.55;
const SPARKLE_INT = 0.1;
const SPARKLE_CUTOFF = 1.05;

/**
 * @param rClip radio (m) del BACKSTOP radial — más allá se recorta el agua para que NO flote en las esquinas
 *   del grid (zona de fundido al terreno natural, fuera de la cuenca contenida). NO define la orilla (eso lo
 *   hace el depth); solo acota el disco muy por fuera de la orilla real. Pasar `LAKE_TEST.rRim`.
 */
export function createWaterMaterial(rClip: number): {
  material: MeshBasicNodeMaterial;
  tick: (t: number, sunDir?: THREE.Vector3, sunInt?: number) => void;
  setWaterColor: (c: THREE.Color) => void;
} {
  const timeU = uniform(0);
  const rClipU = uniform(rClip);
  const waterColU = uniform(new THREE.Color('#3d7d86')); // base bioma+estación (set por frame)
  const waterColNode = waterColU as unknown as Vec3Node;
  const sunDirU = uniform(new THREE.Vector3(0, 1, 0));
  const sunColU = uniform(new THREE.Color('#fff3d8'));
  const sunIntU = uniform(1);

  // UNLIT: el color final ES el colorNode. transparent → cae en el pase tras los opacos, así
  // `viewportSharedTexture`/`viewportDepthTexture` ya tienen el terreno+rocas pintados. depthWrite=false: el
  // agua no se ocluye a sí misma; depthTest (default true) SÍ → el terreno alto oculta el agua = orilla real.
  const mat = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
  });

  // ── OLAS GERSTNER (suma de 4). La fase usa la posición LOCAL SIN desplazar. ──
  const px = positionLocal.x;
  const pz = positionLocal.z;
  let dispX = float(0) as unknown as FloatNode;
  let dispZ = float(0) as unknown as FloatNode;
  let waveY = float(0) as unknown as FloatNode;
  for (const wv of WAVES) {
    const w = (2 * Math.PI) / wv.lambda;
    const a = wv.amp * WAVE_SCALE;
    const q = STEEP / (w * a * WAVES.length);
    const phase = px
      .mul(wv.dx * w)
      .add(pz.mul(wv.dz * w))
      .add(timeU.mul(wv.speed * w));
    dispX = dispX.add(cos(phase).mul(q * a * wv.dx));
    dispZ = dispZ.add(cos(phase).mul(q * a * wv.dz));
    waveY = waveY.add(sin(phase).mul(a));
  }
  mat.positionNode = positionLocal.add(vec3(dispX, waveY, dispZ));

  // ── Normal PLANA por faceta (de la superficie OLADA, por derivadas) + vista + gate de sol ──
  const pw = positionWorld;
  const nRaw = normalize(cross(dFdy(pw), dFdx(pw)));
  const nFlat = nRaw.mul(sign(nRaw.y)); // fuerza .y>0 (el signo del cross depende del winding en pantalla)
  const viewDir = normalize(cameraPosition.sub(pw));
  const sunOn = max(float(0), sunDirU.y).mul(sunIntU); // 0 de noche

  // ── PROFUNDIDAD DEL AGUA EN METROS (ruta viewZ VERIFICADA — evita la normalización [0,1] del «todo blanco»).
  //    viewZ es NEGATIVO hacia adelante; la escena (fondo) está más lejos = más negativa → fragViewZ − sceneViewZ
  //    ≥ 0 = grosor de la columna de agua en metros. El depth de escena INCLUYE las rocas (opacas, pintadas
  //    antes), así que waterMeters→0 pegado a CADA roca. ──
  const sceneViewZ = perspectiveDepthToViewZ(viewportDepthTexture(), cameraNear, cameraFar) as unknown as FloatNode;
  const fragViewZ = perspectiveDepthToViewZ(depth, cameraNear, cameraFar) as unknown as FloatNode;
  // max(0, …): la columna de agua nunca es negativa; clamparla evita NaN en la orilla/z-fight que se propagaría
  // por saturate/mix y pintaría basura (parte del bug «bajo el agua me veo psicodélico»).
  const waterMeters = max(float(0), fragViewZ.sub(sceneViewZ)) as unknown as FloatNode;

  // ── RECORTE DE ORILLA CONFORMADO AL TERRENO (la corrección del «gran problema»). El depth-test ya oculta el
  //    agua tras el terreno alto; aquí SOLO desvanecemos el borde donde el terreno alcanza la superficie
  //    (waterMeters→0) → la orilla sigue EXACTAMENTE la silueta del terreno renderizado (mismos polígonos), sin
  //    cortes rectos por desajuste malla-agua vs malla-terreno. + backstop radial LOOSE anti-agua-flotante en
  //    las esquinas del grid (no define la orilla). ──
  const r = length(vec2(positionLocal.x, positionLocal.z)) as unknown as FloatNode;
  const terrainEdge = smoothstep(float(0), float(EDGE_M), waterMeters); // 0 en/tras la línea de agua → 1 adentro
  const radialOk = smoothstep(rClipU, rClipU.sub(RADIAL_FEATHER), r); // 1 dentro del disco seguro → 0 en la esquina
  const clip = terrainEdge.mul(radialOk);

  // ── F1 GATE: visualiza la profundidad en gris (D114). ──
  if (DEBUG_DEPTH) {
    mat.colorNode = vec3(saturate(waterMeters.div(5)));
    mat.opacityNode = clip;
    return {
      material: mat,
      tick: (t, sunDir, sunInt) => {
        timeU.value = t;
        if (sunDir) sunDirU.value.copy(sunDir);
        if (sunInt !== undefined) sunIntU.value = sunInt;
      },
      setWaterColor: (c) => {
        waterColU.value.copy(c);
      },
    };
  }

  // ── REFRACCIÓN: ver el fondo a través del agua. UV de pantalla desplazada por la normal de ola. Rechaza lo
  //    que esté DELANTE del agua (un objeto entre cámara y agua no debe «sangrar» hacia adentro). ──
  // Refracción ESCALADA por profundidad: casi nula en bajíos (no “arrastra” objetos apenas sumergidos como el
  // avatar → sin smear psicodélico) y plena en lo hondo → distorsión creíble donde hay columna de agua.
  const refractUV = screenUV.add(nFlat.xz.mul(REFRACT_STR).mul(saturate(waterMeters.mul(0.6))));
  const dTest = linearDepth(viewportDepthTexture(refractUV)).sub(linearDepth()) as unknown as FloatNode; // solo el SIGNO
  const finalUV = dTest.lessThan(0).select(screenUV, refractUV);
  const sceneBehind = viewportSharedTexture(finalUV) as unknown as Vec3Node;

  // ── COLOR por profundidad: cian somero → teal hondo, TEÑIDO por la base BIOMA+ESTACIÓN (D117). ──
  const depthT = saturate(waterMeters.div(DEPTH_MAX)) as unknown as FloatNode;
  // La BASE = bioma + estación/clima (waterColNode, set por frame). El bajío la aclara, el hondo la oscurece
  // → gradiente de profundidad REALISTA y propio de CADA bioma (D117), sin cianes fijos.
  const shallow = waterColNode.mul(SHALLOW_LIFT);
  const deep = waterColNode.mul(DEEP_DARK);
  const waterCol = mix(shallow, deep, depthT);

  // Cuerpo TRANSLÚCIDO por MUESTREO (no por alpha): mezcla la escena refractada con el color de agua según la
  // profundidad (orilla casi transparente → hondo casi opaco). El fondo oscuro de noche oscurece el agua solo.
  const tintAmt = mix(float(TINT_MIN), float(TINT_MAX), depthT);
  const body = mix(sceneBehind, waterCol, tintAmt);

  // Fresnel de cielo al rasante (el «brillo de agua»); gateado de día.
  const fres = pow(oneMinus(saturate(dot(nFlat, viewDir))), float(5)).mul(FRESNEL_STR).mul(sunOn);
  const withSky = mix(body, color(SKY_TINT), fres);

  // ── FOAM DE INTERSECCIÓN (Roystan): donde waterMeters→0 (orilla + contorno de cada roca) pasa todo el ruido
  //    = línea blanca; en lo hondo el umbral sube y no pasa. Sigue el terreno REAL (misma fuente que el recorte). ──
  // Ruido en DOS octavas scrolleadas → borde ROTO y burbujeante (no una línea limpia; pedido de Carlos).
  const foamNzA = mx_noise_float(
    vec3(pw.x.mul(0.55).add(timeU.mul(0.05)), pw.z.mul(0.55).sub(timeU.mul(0.04)), timeU.mul(0.02)),
  )
    .mul(0.5)
    .add(0.5);
  const foamNzB = mx_noise_float(
    vec3(pw.x.mul(1.7).sub(timeU.mul(0.1)), pw.z.mul(1.7).add(timeU.mul(0.08)), timeU.mul(0.05)),
  )
    .mul(0.5)
    .add(0.5);
  const foamNz = foamNzA.mul(0.6).add(foamNzB.mul(0.4));
  // La OLA EMPUJA la espuma: la cresta (waveY>0) extiende la banda, el valle la retrae → la espuma SUBE/BAJA y
  // cambia de forma con el oleaje (el «movimiento reflejado en la espuma» que pidió Carlos). Clamp >0 anti-degenere.
  const shoreBand = max(float(0.2), float(FOAM_DISTANCE).add(waveY.mul(WAVE_FOAM_PUSH))) as unknown as FloatNode;
  // Proximidad a la orilla: 1 pegado al terreno → 0 a shoreBand y MÁS ALLÁ ⇒ 0 espuma en agua honda (mata los manchones).
  const shoreProx = saturate(shoreBand.sub(waterMeters).div(shoreBand)) as unknown as FloatNode;
  // El ruido MUERDE la proximidad → borde irregular con burbujas y penínsulas, no una línea limpia.
  const foam = smoothstep(float(FOAM_EDGE_LO), float(FOAM_EDGE_HI), shoreProx.add(foamNz.sub(0.5).mul(FOAM_NOISE)));

  // Glint del sol por-faceta (destello al rasante) + sparkle. Solo de día. UNLIT → se SUMA al color.
  const graze = smoothstep(float(0.85), float(0.4), saturate(dot(nFlat, viewDir)));
  const half = normalize(sunDirU.add(viewDir));
  const ndh = saturate(dot(nFlat, half));
  const jit = mx_noise_float(vec3(pw.x.mul(0.6), pw.z.mul(0.6), timeU.mul(0.5))).mul(0.05);
  const e0 = float(GLINT_E0).add(jit);
  const glint = smoothstep(e0, e0.add(GLINT_BAND), ndh).mul(graze);
  const s1 = mx_noise_float(vec3(pw.x.mul(0.9).add(timeU.mul(0.08)), pw.z.mul(0.9), timeU.mul(0.06)));
  const s2 = mx_noise_float(vec3(pw.x.mul(1.3), pw.z.mul(1.3).sub(timeU.mul(0.07)), timeU.mul(0.05)));
  const sparkle = step(float(SPARKLE_CUTOFF), s1.add(s2));
  const glow = glint.mul(GLINT_INT).add(sparkle.mul(SPARKLE_INT)).mul(sunOn);

  // Composición final: cuerpo+cielo → espuma → glint. `saturate`: el agua es ESTILIZADA (LDR) → impide que el
  // glint aditivo sobre objetos brillantes bajo el agua (el avatar) reviente >1 y ACES le meta un viraje de
  // matiz psicodélico (morado/naranja) — el bug que reportó Carlos. Clip CONFORMADO al terreno (orilla real).
  mat.colorNode = saturate(mix(withSky, color(FOAM_COLOR), foam).add(sunColU.mul(glow)));
  mat.opacityNode = clip;

  return {
    material: mat,
    tick: (t, sunDir, sunInt) => {
      timeU.value = t;
      if (sunDir) sunDirU.value.copy(sunDir);
      if (sunInt !== undefined) sunIntU.value = sunInt;
    },
    setWaterColor: (c) => {
      waterColU.value.copy(c);
    },
  };
}
