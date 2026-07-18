'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PostProcessing } from 'three/webgpu';
import { pass, mix, uv, smoothstep, float, uniform, vec2, vec3, vec4, screenUV, normalize, dot, min, max, saturate, exp } from 'three/tsl';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { waterLevelAt, waterBaseLinearAt } from '@polyheim/terrain';
import { composeSeasonTint } from './seasonScene';
import { atmo } from './atmosphereRuntime';
import { useWorldSeed } from '../net/useNet';
import { swimDebug } from './swimDebug';
import type { FloatNode, Vec3Node } from './scatter/nodeTypes';

/**
 * AtmosphereFX — post-procesado TSL (WebGPU-native). SIN bloom (decisión de Carlos): solo una viñeta sutil. El
 * "brillo" del sol lo da su halo propio (SunMoon). Toma el control del render (useFrame priority 1), por eso debe
 * ser el único que pinta el frame.
 *
 * ⚠️ GOTCHA (D120): al tomar el render con un useFrame de priority, `state.clock.elapsedTime` queda CONGELADO.
 * Para animar, acumular el `delta` de useFrame — NUNCA `elapsedTime`.
 *
 * 🌊 CÁMARA SUBMARINA (P3, D46/D116 — reabre la cláusula «cámara submarina: NO» de D116, que la descartó porque
 * «D46 es superficial»: ese razonamiento ignoraba que la cámara es de TERCERA PERSONA y se hunde igual).
 *
 * ── POR QUÉ EL PRIMER INTENTO FALLÓ (Carlos: «solo aplica un filtro a la pantalla, no se distingue la superficie»)
 * Era `mix(escena, colorAgua, 0.62)` UNIFORME: un mapa afín por píxel, INDEPENDIENTE DE LA POSICIÓN. El píxel a
 * 1 m y el de 200 m recibían exactamente el mismo 0.62 ⇒ no puede CREAR información espacial. No era un filtro mal
 * calibrado: era un cambio de base de color — gafas de sol, no un medio. Ninguna perilla lo arreglaba.
 *
 * ── LA RECETA CORRECTA (investigación D114, verificada contra el fuente de three@0.184)
 * NIEBLA POR DISTANCIA (Beer-Lambert) POR CANAL: `T = exp(−σ·d)`, y el color = `mix(murk, escena, T)`. Eso SÍ
 * depende de la posición ⇒ da profundidad, y el rojo muere antes que el azul (σ vectorial) = lee como agua.
 *   · `d` = distancia RADIAL a lo PRIMERO que encuentra el rayo: `min(escena, TECHO)`.
 *   · El TECHO se resuelve **ANALÍTICAMENTE** (la lámina es un PLANO de nivel conocido) ⇒ **no hace falta que el
 *     agua escriba depth** (que sería una trampa: el agua es UN mesh, así que alternar depthWrite EVICTA su
 *     pipeline y forzaría un `createRenderPipeline` SÍNCRONO en cada cruce = hitch; además rompería la lluvia).
 *   · **EL TECHO (up-rays) ES UN ESPEJO TIR OPACO** (⭐ S6, bug 3): donde el rayo pega la lámina antes que la
 *     escena, el fondo de la niebla es `uwCeilU` (agua honda del bioma), NUNCA `composed` (que dejaba pasar el
 *     CIELO = el «transparentado con el cielo» de Carlos). El post es la autoridad GLOBAL del techo (infinito, sin
 *     borde de disco que discrepe con la cara trasera del mesh). La línea de superficie emerge de la convergencia
 *     niebla↔techo, ahora SIN fuga de cielo.
 *   · **EL CRUCE ES CONTINUO** (⭐ S6, bug 1): `uwAmt` = smoothstep sobre la profundidad de cámara, NO un booleano
 *     con banda muerta (que dejaba una franja bajo la lámina sin niebla = muro verde). La histéresis queda SOLO
 *     para el estado grueso del HUD/nado, jamás para el efecto visual.
 *   · D117: σ, la murk y el TECHO DERIVAN del color de agua del BIOMA (el canal que FALTA en el color es el que absorbe).
 *
 * ⚠️ API (verificada, no de memoria): `scenePass.getViewZNode()` da METROS NEGATIVOS hacia adelante.
 * `getDepthNode()` NO EXISTE en PassNode, y `getLinearDepthNode()` da [0,1] NORMALIZADO — ese es LITERALMENTE el
 * bug del «todo blanco» que costó 3 sesiones (D118). El `fog()` de TSL tampoco sirve aquí: aplasta la densidad a
 * escalar (mata el RGB) y lee un `getViewZ` de contexto que el post no define.
 */

/** DEBUG (gate observable D114): true → pinta la MÁSCARA del techo (blanco = el rayo choca con la lámina antes
 *  que con la escena). Debe verse blanco el ~67 % superior y negro el resto. Si sale INVERTIDO, `ndc.y` está
 *  volteado. Es el chequeo que atrapa el bug silencioso de signos (el que pasa typecheck y falla solo en runtime). */
const DEBUG_UW_MASK = false;

/** Extinción de referencia (m⁻¹) del VIEW-path: el DIAL de VISIBILIDAD (cuánto VES), NO de color (rebuild S6,
 *  truco Subnautica: σ_view baja y separada; el COLOR/oscurecimiento lo pone el gradiente vertical, no σ).
 *  d_half = ln2/σ_azul: 0.12→σ_azul≈0.05→~14 m (fondo del lago de 22 m visible) · 0.36→~2 m (sopa = el bug). */
const UW_SIGMA_REF = 0.12;
/** Piso de extinción: ningún canal es perfectamente transparente (si no, el agua clara no teñiría nada). */
const UW_SIGMA_MIN = 0.04;
/** Piso día/noche de la murk: sin esto el lago BRILLARÍA de noche (la murk es luz dispersada, no pintura). */
const UW_NIGHT_FLOOR = 0.22;
/** Velocidad de la rampa del cruce (1/s). Alto = conmutación casi seca (opción 1), sin pop de 1 frame. */
const UW_LAMBDA = 16;
/** HISTÉRESIS del cruce (m) ≈ la amplitud Gerstner real (Σamp·WAVE_SCALE = 0.11 m). El chequeo usa el nivel EN
 *  REPOSO, pero lo que se VE es la lámina desplazada por las olas: sin banda, una cresta que lama la cámara hace
 *  parpadear el efecto a 60 Hz. (Replicar el Gerstner en CPU rompería la frontera de D116 por 11 cm: no vale.)
 *  ⭐ Bug 1: la banda ya NO es un dead-band booleano (dejaba una franja bajo la lámina con el fog en 0 = muro
 *  verde). Ahora es el ANCHO del smoothstep del cruce continuo (ver `target` en el useFrame). */
const UW_HYST = 0.12;
/** Piso de transmitancia: el fondo/orilla NUNCA se disuelve del todo en murk (rebuild S6). Sin esto, aun con σ
 *  baja, lo lejano se apagaría a murk plano = vacío. Con piso, el lecho del lago siempre se lee. */
const UW_T_FLOOR = 0.12;
/** GRADIENTE VERTICAL (rebuild S6, el fix del «vacío verde»): la murk NO es plana — va de una tinta CLARA cerca
 *  de la superficie a una OSCURA en el fondo, ambas del MISMO color de agua del lago (bioma+estación, D117). Da
 *  el arriba-claro / abajo-oscuro que convierte la sopa en un espacio con tope y piso. */
const UW_SHALLOW_LIFT = 1.35; // la murk SOMERA aclara el color del lago (por ahí entra la luz)
const UW_DEEP_DARK = 0.4; //     la murk HONDA lo oscurece (pero con HUE, nunca negro)
/** Escala (m) del gradiente vertical: profundidad a la que la murk llega a «honda». ~ profundidad de los lagos. */
const UW_GRAD_DEPTH = 4.5;

export default function AtmosphereFX() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const worldSeed = useWorldSeed(); // REACTIVO: la semilla real llega en el WELCOME (D121)

  // Uniforms del efecto submarino (se crean UNA vez; se animan por frame).
  const uwAmtU = useMemo(() => uniform(0), []); //                        0 fuera del agua → 1 sumergido
  const uwSigmaU = useMemo(() => uniform(new THREE.Vector3(0.3, 0.16, 0.12)), []); // extinción RGB (m⁻¹), del bioma
  // Murk SOMERA (superficie, aclarada) y HONDA (fondo, oscura): las DOS puntas del gradiente vertical (rebuild
  // S6). Mismo color de agua del LAGO (bioma+estación, D117); la superficie es lo más claro del encuadre.
  const uwMurkU = useMemo(() => uniform(new THREE.Color('#3fb0d0')), []); //    in-scatter SOMERO (claro)
  const uwMurkDeepU = useMemo(() => uniform(new THREE.Color('#123842')), []); // in-scatter HONDO (oscuro, con hue)
  const uwHU = useMemo(() => uniform(0), []); //                          altura de la lámina SOBRE la cámara (m)
  const upViewU = useMemo(() => uniform(new THREE.Vector3(0, 1, 0)), []); // UP del mundo, en espacio de VISTA
  const projU = useMemo(() => uniform(new THREE.Vector2(1, 1)), []); //   (tanHalfFov·aspect, tanHalfFov)

  const uwAmt = useRef(0); //   valor suavizado de la rampa
  const submergedRef = useRef(false); // estado con histéresis (memoria: por eso es un ref)
  const waterBase = useRef(new THREE.Color()).current; // reusables: cero asignaciones por frame (§7)
  const waterOut = useRef(new THREE.Color()).current;
  const wcol = useRef(new Float32Array(3)).current; // salida LINEAR de waterBaseLinearAt (mezcla por bioma)
  const qInv = useRef(new THREE.Quaternion()).current;

  const post = useMemo(() => {
    const pp = new PostProcessing(gl as unknown as ConstructorParameters<typeof PostProcessing>[0]);
    // `samples: 0` → SIN MSAA. Imprescindible para el AGUA (D118): con MSAA el depth de escena es
    // `texture_depth_multisampled_2d` e ilegible con `textureSample`. El fog submarino NECESITA lo mismo (lee el
    // depth del pass) → la restricción y la solución empujan en el mismo sentido. FXAA abajo compensa el AA.
    const scenePass = pass(scene, camera, { samples: 0 });
    const dist = uv().sub(0.5).length();
    const vignette = smoothstep(0.34, 0.92, dist).oneMinus();
    const amount = float(0.4);
    const composed = scenePass.mul(mix(float(1).sub(amount), float(1), vignette));

    // ── Rayo en espacio de VISTA, reconstruido de la UV (sin matrices en el shader) ──
    // ⚠️ CAUSA RAÍZ (S6, revelada por las imágenes): `screenUV.y` va de 0 ARRIBA a 1 ABAJO en este pipeline →
    //    `ndc.y` sale VOLTEADO (arriba = −1). Sin negarlo, `upY` y TODO el eje vertical (detección de techo +
    //    gradiente) quedan INVERTIDOS: mirar arriba daba `upY<0` → el techo no se detectaba (= el «cielo al mirar
    //    arriba», bug 3 original) y el gradiente salía al revés (oscuro arriba / claro abajo). Se niega ndc.y →
    //    +y = ARRIBA real. (Es justo el volteo que el comentario de DEBUG_UW_MASK anticipaba.)
    const ndc = screenUV.mul(2).sub(1);
    const dirV = normalize(vec3(vec2(ndc.x, ndc.y.negate()).mul(projU), float(-1)));
    const cosF = dirV.z.negate() as unknown as FloatNode; // = dot(dirV, forward) ∈ (0,1]

    // ── Distancia RADIAL a la escena. getViewZNode() = metros NEGATIVOS hacia adelante → negate + planar→radial.
    //    RADIAL (no planar) a propósito: con FOV 50 y 16:9, cosF en la esquina = 0.725 ⇒ planar erraría 38 % ahí
    //    (viñeta falsa de niebla). Cuesta un divide.
    const dScene = (scenePass.getViewZNode() as unknown as FloatNode).negate().div(cosF) as unknown as FloatNode;

    // ── Distancia RADIAL al TECHO, ANALÍTICA (plano horizontal a `uwHU` sobre la cámara): d = h / dir·up.
    //    Rayos que no suben (up ≤ 0) nunca lo tocan → distancia "infinita".
    const upY = dot(dirV, upViewU) as unknown as FloatNode;
    const dCeil = upY.greaterThan(float(0.001)).select(uwHU.div(upY), float(1e6)) as unknown as FloatNode;

    // ── ¿El rayo golpea el TECHO antes que la escena? (up-rays bajo el agua). El medio termina en LO PRIMERO
    //    que encuentre el rayo.
    const ceilHitFirst = dCeil.lessThan(dScene);
    const d = min(dScene, dCeil) as unknown as FloatNode;

    if (DEBUG_UW_MASK) {
      // Gate observable: blanco donde el rayo choca ANTES con el techo que con la escena.
      pp.outputNode = vec4(vec3(ceilHitFirst.select(float(1), float(0))), float(1));
      return pp;
    }

    // ── GRADIENTE VERTICAL DE MURK (⭐ rebuild S6, el fix del «vacío verde»). La murk NO es plana: va de la SOMERA
    //    (clara) en la superficie a la HONDA (oscura) en el fondo. `depthBelow` = metros de agua SOBRE el fragmento
    //    = (nivel−camY) − (altura del fragmento sobre la cámara) = uwHU − dScene·upY. Sale de lo que YA tengo (uwHU,
    //    dScene, upY) — cero uniforms de posición. Normalizado por la profundidad del lago → 0 superficie, 1 fondo.
    const depthBelow = uwHU.sub(dScene.mul(upY)) as unknown as FloatNode;
    const heightFrac = saturate(depthBelow.div(float(UW_GRAD_DEPTH))) as unknown as FloatNode;
    const murk = mix(uwMurkU as unknown as Vec3Node, uwMurkDeepU as unknown as Vec3Node, heightFrac);

    // ── EL TECHO (up-rays) = la murk SOMERA CLARA (⭐ rebuild S6): mirar arriba es lo más LUMINOSO del encuadre
    //    (por ahí entra la luz), NO un espejo oscuro (el «verde plano»). Tampoco el cielo (D117: el agua no refleja
    //    el cielo). El POST es la autoridad global del techo (infinito, sin borde de disco). Rayos abajo/horizontal:
    //    fondo = escena. (Fase 2 le sumará el disco de Snell + shimmer para venderlo más.)
    const background = ceilHitFirst.select(uwMurkU as unknown as Vec3Node, composed as unknown as Vec3Node);

    // ── Beer-Lambert POR CANAL (σ_view BAJA = visibilidad) con PISO de transmitancia (UW_T_FLOOR) → el fondo NUNCA
    //    se disuelve del todo. El color/oscurecimiento lo pone el GRADIENTE (arriba), no σ → se VE el fondo, no sopa.
    //    ⚠️ Los TIPOS de three declaran `exp`/`mix` con escalar, pero en RUNTIME operan component-wise sobre vec3
    //    (MathNode construye el tercer arg con el inputType cuando su longitud ≠ 1). Los casts son deliberados.
    const sigmaD = uwSigmaU.negate().mul(d) as unknown as FloatNode; // vec3 en runtime
    const T = max(exp(sigmaD), float(UW_T_FLOOR)) as unknown as FloatNode; // vec3 en runtime: transmitancia (con piso)
    const fogged = mix(murk, background, T); // ≡ fondo·T + murk·(1−T)
    const under = mix(composed as unknown as Vec3Node, fogged, uwAmtU as unknown as FloatNode);
    pp.outputNode = fxaa(vec4(under, float(1)));
    return pp;
  }, [gl, scene, camera, uwAmtU, uwSigmaU, uwMurkU, uwMurkDeepU, uwHU, upViewU, projU]);

  useFrame((_, delta) => {
    // ¿La CÁMARA está bajo la lámina? Misma fuente única determinista que la sim (`waterLevelAt`). Con HISTÉRESIS:
    // el nivel es el de REPOSO y la lámina real oscila ±0.11 m con las olas → sin banda, parpadearía en el borde.
    const w = waterLevelAt(worldSeed, camera.position.x, camera.position.z);
    const submerged =
      w !== null &&
      (submergedRef.current ? camera.position.y < w.level + UW_HYST : camera.position.y < w.level - UW_HYST);
    submergedRef.current = submerged;

    swimDebug.camY = camera.position.y;
    swimDebug.camWaterY = w !== null ? w.level : NaN;
    swimDebug.submerged = submerged;

    if (w !== null) {
      // ⭐ FIX FLIP VERDE/AZUL (rebuild S6): color MEZCLADO POR POSICIÓN. Antes se picaba el bioma GANADOR bajo la
      // cámara (winner-take-all), que salta de golpe al cruzar fronteras DENTRO del cuerpo de agua → el «flip
      // verde↔azul». Ahora `waterBaseLinearAt` mezcla las familias de agua por los pesos de bioma (continuos sobre
      // ~300 m, OKLab) → el color DEGRADA lento y natural, sin cortes (y listo para ríos que cruzan biomas, P4).
      waterBaseLinearAt(worldSeed, camera.position.x, camera.position.z, wcol, 0);
      waterBase.setRGB(wcol[0]!, wcol[1]!, wcol[2]!, THREE.LinearSRGBColorSpace);
      composeSeasonTint(waterBase, 'water', waterOut);
      // σ_VIEW POR CANAL derivada del BIOMA (D117): el canal que FALTA en el color del agua es el que ABSORBE.
      // BAJA (visibilidad): con UW_SIGMA_REF 0.12 el fondo del lago de 22 m se ve; el COLOR lo pone el gradiente
      // vertical, no σ (antes σ 0.36 hacía doble trabajo teñir+profundidad → ahogaba todo en sopa a ~2 m).
      uwSigmaU.value.set(
        Math.max(UW_SIGMA_MIN, (1 - waterOut.r) * UW_SIGMA_REF),
        Math.max(UW_SIGMA_MIN, (1 - waterOut.g) * UW_SIGMA_REF),
        Math.max(UW_SIGMA_MIN, (1 - waterOut.b) * UW_SIGMA_REF),
      );
      // La murk es luz DISPERSADA → se apaga de noche (si no, el lago brilla en la oscuridad). Dos puntas del
      // gradiente vertical: SOMERA (aclarada, la luz entra arriba) y HONDA (oscura, con hue). Mismo color de lago.
      const dayF = Math.max(UW_NIGHT_FLOOR, Math.max(0, atmo.current.sunDir[1]));
      uwMurkU.value.copy(waterOut).multiplyScalar(dayF * UW_SHALLOW_LIFT);
      uwMurkDeepU.value.copy(waterOut).multiplyScalar(dayF * UW_DEEP_DARK);
      uwHU.value = Math.max(0, w.level - camera.position.y);
    }

    // UP del mundo en espacio de VISTA, sin depender del orden de update de matrices: Player corre en priority 0
    // y su `camera.lookAt()` ya fijó el quaternion antes de este useFrame (priority 1).
    qInv.copy(camera.quaternion).invert();
    upViewU.value.set(0, 1, 0).applyQuaternion(qInv);
    // ⚠️ Recalcular cada frame: el ZOOM cambia `camera.fov` → cachearlo desalinearía el efecto al hacer zoom.
    const cam = camera as THREE.PerspectiveCamera;
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(cam.fov * 0.5));
    projU.value.set(tanHalf * cam.aspect, tanHalf);

    // ⭐ FIX BUG 1 (muro verde en la línea media): el objetivo del efecto es CONTINUO, no un booleano con banda
    // muerta. La histéresis dejaba una franja (0–12 cm bajo la lámina) con el fog en 0 mientras la cámara YA
    // estaba bajo el plano → se veía la cara trasera CRUDA (muro verde). Ahora un smoothstep sobre la profundidad
    // de la cámara respecto al nivel de REPOSO: dentro de la banda ±UW_HYST el efecto está SIEMPRE parcialmente
    // encendido → jamás un frame bajo el agua sin niebla. Estable ante olas (usa el nivel de reposo, no la lámina
    // olada, misma razón que la histéresis original). `submerged` (arriba, con histéresis) se conserva SOLO para
    // el estado grueso del HUD/nado — nunca vuelve a gatear el efecto visual.
    // Rampa exponencial temporal encima (D120: con `delta`, jamás `elapsedTime` — este useFrame es el de priority).
    const target = w !== null ? THREE.MathUtils.smoothstep(w.level - camera.position.y, -UW_HYST, UW_HYST) : 0;
    let next = uwAmt.current + (target - uwAmt.current) * (1 - Math.exp(-UW_LAMBDA * delta));
    if (Math.abs(target - next) <= 1e-3) next = target; // aterriza EXACTO: fuera del agua debe ser 0 puro = no-op
    uwAmt.current = next;
    uwAmtU.value = next;

    post.render();
  }, 1);

  useEffect(() => () => post.dispose(), [post]);

  return null;
}
