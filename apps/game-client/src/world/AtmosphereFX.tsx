'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PostProcessing } from 'three/webgpu';
import { pass, mix, uv, smoothstep, float, uniform, vec3, vec4, screenUV, normalize, dot, min, exp } from 'three/tsl';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { waterLevelAt, waterBaseAt } from '@polyheim/terrain';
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
 *   · **LA LÍNEA DE SUPERFICIE EMERGE SOLA**: el techo va de T≈0.78 arriba del encuadre a T≈0.02 al rasante. No
 *     es una línea pintada, es una CONVERGENCIA — que es justo lo que se ve en el agua real. Y como no parte la
 *     pantalla, la «opción 1» de Carlos NO se reabre: el conmutador decide SI hay medio, el fog decide CUÁNTO.
 *   · D117: σ y la murk DERIVAN del color de agua del BIOMA (el canal que FALTA en el color es el que absorbe).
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

/** Extinción de referencia (m⁻¹) del agua: el DIAL principal. ↑ turbio/claustrofóbico · ↓ abierto y claro.
 *  Visibilidad ≈ 3/σ_azul: 0.06→50 m · 0.12→25 m (arranque) · 0.35→8 m (ciénaga). */
const UW_SIGMA_REF = 0.36;
/** Piso de extinción: ningún canal es perfectamente transparente (si no, el agua clara no teñiría nada). */
const UW_SIGMA_MIN = 0.04;
/** Piso día/noche de la murk: sin esto el lago BRILLARÍA de noche (la murk es luz dispersada, no pintura). */
const UW_NIGHT_FLOOR = 0.22;
/** Velocidad de la rampa del cruce (1/s). Alto = conmutación casi seca (opción 1), sin pop de 1 frame. */
const UW_LAMBDA = 16;
/** HISTÉRESIS del cruce (m) ≈ la amplitud Gerstner real (Σamp·WAVE_SCALE = 0.11 m). El chequeo usa el nivel EN
 *  REPOSO, pero lo que se VE es la lámina desplazada por las olas: sin banda, una cresta que lama la cámara hace
 *  parpadear el efecto a 60 Hz. (Replicar el Gerstner en CPU rompería la frontera de D116 por 11 cm: no vale.) */
const UW_HYST = 0.12;

export default function AtmosphereFX() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const worldSeed = useWorldSeed(); // REACTIVO: la semilla real llega en el WELCOME (D121)

  // Uniforms del efecto submarino (se crean UNA vez; se animan por frame).
  const uwAmtU = useMemo(() => uniform(0), []); //                        0 fuera del agua → 1 sumergido
  const uwSigmaU = useMemo(() => uniform(new THREE.Vector3(0.3, 0.16, 0.12)), []); // extinción RGB (m⁻¹), del bioma
  const uwMurkU = useMemo(() => uniform(new THREE.Color('#2f8fb0')), []); // in-scatter = color de agua del bioma × día
  const uwHU = useMemo(() => uniform(0), []); //                          altura de la lámina SOBRE la cámara (m)
  const upViewU = useMemo(() => uniform(new THREE.Vector3(0, 1, 0)), []); // UP del mundo, en espacio de VISTA
  const projU = useMemo(() => uniform(new THREE.Vector2(1, 1)), []); //   (tanHalfFov·aspect, tanHalfFov)

  const uwAmt = useRef(0); //   valor suavizado de la rampa
  const submergedRef = useRef(false); // estado con histéresis (memoria: por eso es un ref)
  const waterBase = useRef(new THREE.Color()).current; // reusables: cero asignaciones por frame (§7)
  const waterOut = useRef(new THREE.Color()).current;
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
    const ndc = screenUV.mul(2).sub(1);
    const dirV = normalize(vec3(ndc.mul(projU), float(-1)));
    const cosF = dirV.z.negate() as unknown as FloatNode; // = dot(dirV, forward) ∈ (0,1]

    // ── Distancia RADIAL a la escena. getViewZNode() = metros NEGATIVOS hacia adelante → negate + planar→radial.
    //    RADIAL (no planar) a propósito: con FOV 50 y 16:9, cosF en la esquina = 0.725 ⇒ planar erraría 38 % ahí
    //    (viñeta falsa de niebla). Cuesta un divide.
    const dScene = (scenePass.getViewZNode() as unknown as FloatNode).negate().div(cosF) as unknown as FloatNode;

    // ── Distancia RADIAL al TECHO, ANALÍTICA (plano horizontal a `uwHU` sobre la cámara): d = h / dir·up.
    //    Rayos que no suben (up ≤ 0) nunca lo tocan → distancia "infinita".
    const upY = dot(dirV, upViewU) as unknown as FloatNode;
    const dCeil = upY.greaterThan(float(0.001)).select(uwHU.div(upY), float(1e6)) as unknown as FloatNode;

    // ── El medio termina en LO PRIMERO que encuentre el rayo. AQUÍ NACE LA LÍNEA DE SUPERFICIE.
    const d = min(dScene, dCeil) as unknown as FloatNode;

    if (DEBUG_UW_MASK) {
      // Gate observable: blanco donde el rayo choca ANTES con el techo que con la escena.
      pp.outputNode = vec4(vec3(dCeil.lessThan(dScene).select(float(1), float(0))), float(1));
      return pp;
    }

    // ── Beer-Lambert POR CANAL: el rojo muere antes que el azul (σ es vec3).
    //    ⚠️ Los TIPOS de three declaran `exp`/`mix` con escalar, pero en RUNTIME operan component-wise sobre vec3
    //    (MathNode construye el tercer arg con el inputType cuando su longitud ≠ 1). Ese comportamiento es lo que
    //    hace posible la σ vectorial → los casts son deliberados, no un parche.
    const sigmaD = uwSigmaU.negate().mul(d) as unknown as FloatNode; // vec3 en runtime
    const T = exp(sigmaD) as unknown as FloatNode; // vec3 en runtime: transmitancia por canal
    const fogged = mix(uwMurkU as unknown as Vec3Node, composed as unknown as Vec3Node, T); // ≡ escena·T + murk·(1−T)
    const under = mix(composed as unknown as Vec3Node, fogged, uwAmtU as unknown as FloatNode);
    pp.outputNode = fxaa(vec4(under, float(1)));
    return pp;
  }, [gl, scene, camera, uwAmtU, uwSigmaU, uwMurkU, uwHU, upViewU, projU]);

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
      // Color del agua de ESTE bioma + estación (D117). Se refresca aunque no estemos sumergidos: si se esperara
      // a `submerged`, el primer frame del cruce teñiría con el valor viejo (un flash del color equivocado).
      waterBase.set(waterBaseAt(worldSeed, camera.position.x, camera.position.z));
      composeSeasonTint(waterBase, 'water', waterOut);
      // σ POR CANAL derivada del BIOMA (D117): el canal que FALTA en el color del agua es justo el que el agua
      // ABSORBE. Un teal (0.18, 0.56, 0.66) da σ ≈ (0.30, 0.16, 0.12) → el rojo muere ~2.4× antes que el azul.
      // (El agua real es 37:1 — injugable: el rojo moriría a 3 m y todo sería cian plano. 2.4:1 lo deja legible.)
      uwSigmaU.value.set(
        Math.max(UW_SIGMA_MIN, (1 - waterOut.r) * UW_SIGMA_REF),
        Math.max(UW_SIGMA_MIN, (1 - waterOut.g) * UW_SIGMA_REF),
        Math.max(UW_SIGMA_MIN, (1 - waterOut.b) * UW_SIGMA_REF),
      );
      // La murk es luz DISPERSADA → se apaga de noche (si no, el lago brilla en la oscuridad).
      const dayF = Math.max(UW_NIGHT_FLOOR, Math.max(0, atmo.current.sunDir[1]));
      uwMurkU.value.copy(waterOut).multiplyScalar(dayF);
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

    // Rampa exponencial del cruce (D120: con `delta`, jamás `elapsedTime` — este useFrame es el de priority).
    const target = submerged ? 1 : 0;
    let next = uwAmt.current + (target - uwAmt.current) * (1 - Math.exp(-UW_LAMBDA * delta));
    if (Math.abs(target - next) <= 1e-3) next = target; // aterriza EXACTO: fuera del agua debe ser 0 puro = no-op
    uwAmt.current = next;
    uwAmtU.value = next;

    post.render();
  }, 1);

  useEffect(() => () => post.dispose(), [post]);

  return null;
}
