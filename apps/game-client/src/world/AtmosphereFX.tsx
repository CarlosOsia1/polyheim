'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PostProcessing } from 'three/webgpu';
import { pass, mix, uv, smoothstep, float, uniform, vec2, vec3, vec4, screenUV, normalize, dot, min, max, saturate, pow, exp, mx_noise_float } from 'three/tsl';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { waterLevelAt, waterBaseLinearAt } from '@polyheim/terrain';
import { composeSeasonTint } from './seasonScene';
import { atmo } from './atmosphereRuntime';
import { useWorldSeed } from '../net/useNet';
import { swimDebug } from './swimDebug';
import { underwater } from './underwater';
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

/** DEBUG del shimmer (S6): true → pinta el ruido del shimmer en gris sobre el techo. Debe verse un patrón de ondas
 *  que SE MUEVE (confirma que `uwTimeU` corre) y se QUEDA pegado al agua al girar la cámara (confirma la
 *  reconstrucción cámara→mundo). Si sale ESTÁTICO → el reloj no corre; si sale UNIFORME/basura → reconstrucción mal. */
const DEBUG_UW_SHIMMER = false;

/** Extinción de referencia (m⁻¹) del VIEW-path: el DIAL de VISIBILIDAD (cuánto VES), NO de color (rebuild S6,
 *  truco Subnautica: σ_view baja y separada; el COLOR/oscurecimiento lo pone el gradiente vertical, no σ).
 *  d_half = ln2/σ_azul: 0.12→σ_azul≈0.05→~14 m (fondo del lago de 22 m visible) · 0.36→~2 m (sopa = el bug). */
const UW_SIGMA_REF = 0.12;
/** Piso de extinción: ningún canal es perfectamente transparente (si no, el agua clara no teñiría nada). */
const UW_SIGMA_MIN = 0.04;
/** BRILLO del submarino según la hora — el par NOCHE/DÍA (dial doble). `dayF` interpola de NIGHT→DAY con la
 *  elevación del sol y multiplica murk + techo + cáusticas. Sube/baja estos dos para el brillo global:
 *   · UW_NIGHT_FLOOR = brillo de NOCHE (la murk es luz DISPERSADA → sin sol casi no hay; 0.06 = resplandor mínimo
 *     de luna, no el 0.22 que hacía glow nocturno). ↑ noche más clara · ↓ más oscura.
 *   · UW_DAY_LEVEL = brillo de DÍA a pleno sol (mediodía). 1.0 = como está. ↑ día más brillante · ↓ más apagado.
 *  (Para afinar SOLO el techo/cáusticas sin tocar la murk: UW_CEIL_LIFT y UW_SHIMMER, más abajo.) */
const UW_NIGHT_FLOOR = 0.06;
const UW_DAY_LEVEL = 0.5;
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
/** TECHO LUMINOSO (Fase 2): la superficie desde abajo es lo MÁS brillante (por ahí entra la luz). Brillo que sube
 *  hacia la VERTICAL (glow art-directed por `upY` — NO la ventana de Snell física, inalcanzable con nuestra
 *  cámara). Color = agua del bioma ACLARADA (nunca el cielo, D117). */
const UW_CEIL_LIFT = 1.8; //  cuánto se aclara el color de agua para el techo (brillo de la luz que entra)
const UW_SNELL_LO = 0.15; //  upY bajo el que el techo es como la murk somera
const UW_SNELL_HI = 0.7; //   upY sobre el que el techo llega a pleno brillo (mirando hacia la vertical)
/** Opacidad MÁX del medio submarino: <1 → el agua nunca es 100% opaca = levemente TRANSPARENTE (se ve un pelín
 *  la escena cruda a través). 0.95 = «5% transparente» (pedido de Carlos, S6). */
const UW_MAX_OPACITY = 0.95;
/** TECHO TRASLÚCIDO (S6, pedido de Carlos): cuánto del mundo de AFUERA (luz/cielo) se ve a través de la superficie
 *  al mirar hacia arriba → agua traslúcida vista desde abajo, no un techo sólido. 0.1 = 10%. (Es TRANSMISIÓN, no
 *  color de cielo: se ve a través, sutil; se desvanece con la profundidad por la niebla del techo.) */
const UW_CEIL_SEETHROUGH = 0.1;
/** CÁUSTICAS del techo (Fase 2b): PARCHES BRILLANTES de luz en la superficie vista desde abajo (el sol refractado
 *  por la lámina ondulada), world-locked y fluyendo — como la referencia de Carlos. Dos capas de ruido que fluyen,
 *  multiplicadas y AGUDIZADAS (pow) → dapples nítidos, no un ruido suave. Aditivas encima de la niebla. */
const UW_SHIMMER = 0.9; //       fuerza de las cáusticas (0 = techo liso)
const UW_SHIMMER_SCALE = 0.35; // celdas/m del patrón (frecuencia espacial de los dapples)
const UW_SHIMMER_SPEED = 0.4; //  deriva (scroll) — los parches FLUYEN visiblemente
const UW_CAUSTIC_SHARP = 2.2; //  agudeza (pow): ↑ dapples más chicos y definidos · ↓ manchas suaves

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
  const uwCeilLightU = useMemo(() => uniform(new THREE.Color('#8fd8e8')), []); // techo luminoso = agua del bioma aclarada
  // Base de cámara→MUNDO (vectores columna de la orientación de cámara) + posición → reconstruye la XZ de mundo
  // del fragmento SIN matrices (solo ops vec3, seguro). Para el shimmer del techo (y luego cáusticas del lecho).
  const uwCamRightU = useMemo(() => uniform(new THREE.Vector3(1, 0, 0)), []);
  const uwCamUpU = useMemo(() => uniform(new THREE.Vector3(0, 1, 0)), []);
  const uwCamBackU = useMemo(() => uniform(new THREE.Vector3(0, 0, 1)), []); // +z de cámara en mundo (mira hacia −z)
  const uwCamWSU = useMemo(() => uniform(new THREE.Vector3()), []); //          posición de cámara en mundo
  const uwTimeU = useMemo(() => uniform(0), []); //                            reloj = delta ACUMULADO (jamás elapsedTime)
  const uwHU = useMemo(() => uniform(0), []); //                          altura de la lámina SOBRE la cámara (m)
  const upViewU = useMemo(() => uniform(new THREE.Vector3(0, 1, 0)), []); // UP del mundo, en espacio de VISTA
  const projU = useMemo(() => uniform(new THREE.Vector2(1, 1)), []); //   (tanHalfFov·aspect, tanHalfFov)

  const uwAmt = useRef(0); //   valor suavizado de la rampa
  const submergedRef = useRef(false); // estado con histéresis (memoria: por eso es un ref)
  const waterBase = useRef(new THREE.Color()).current; // reusables: cero asignaciones por frame (§7)
  const waterOut = useRef(new THREE.Color()).current;
  const wcol = useRef(new Float32Array(3)).current; // salida LINEAR de waterBaseLinearAt (mezcla por bioma)
  const qInv = useRef(new THREE.Quaternion()).current;
  const m4 = useRef(new THREE.Matrix4()).current; //  rotación de cámara (para extraer sus columnas)
  const uwTime = useRef(0); //                        acumulador de delta (reloj del shimmer/cáusticas)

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

    // ── TECHO LUMINOSO (⭐ Fase 2, S6): mirar arriba es lo más LUMINOSO del encuadre (por ahí entra la luz), NO
    //    un espejo oscuro (el «verde plano»). El brillo SUBE hacia la vertical (`snell` por upY) — glow art-directed,
    //    NO la ventana de Snell física (inalcanzable con nuestra cámara). Color = agua del bioma ACLARADA
    //    (uwCeilLightU), NUNCA el cielo (D117). El POST es la autoridad global del techo (infinito, sin borde de
    //    disco). Rayos abajo/horizontal: fondo = escena. (Falta: shimmer de ondas + god rays + cáusticas.)
    const snell = smoothstep(float(UW_SNELL_LO), float(UW_SNELL_HI), upY) as unknown as FloatNode;
    // SHIMMER world-locked: reconstruyo la XZ de MUNDO donde el rayo cruza la lámina (dirWorld = base cámara·dirV;
    // hit = camWS + dirWorld·dCeil) y muestreo un ruido animado → ondas de luz que titilan en la superficie. Si al
    // mover/girar la cámara el shimmer «nada» con la pantalla en vez de quedarse en el agua, la reconstrucción está
    // mal (gate observable). Animado con uwTimeU (delta acumulado, jamás elapsedTime — gotcha D120).
    const dirWorld = uwCamRightU
      .mul(dirV.x)
      .add(uwCamUpU.mul(dirV.y))
      .add(uwCamBackU.mul(dirV.z)) as unknown as Vec3Node;
    const ceilHitWS = uwCamWSU.add((dirWorld as unknown as Vec3Node).mul(dCeil)) as unknown as Vec3Node;
    // CÁUSTICAS: dos capas de ruido que FLUYEN en sentidos distintos (world-locked: la base `xz·scale` queda pegada
    // al agua al girar; el `drift` las hace fluir), multiplicadas y AGUDIZADAS (pow) → PARCHES BRILLANTES nítidos
    // (el sol refractado por la superficie ondulada), no un ruido suave. Animado con uwTimeU (delta acumulado, D120).
    const drift = uwTimeU.mul(UW_SHIMMER_SPEED) as unknown as FloatNode;
    const cbase = ceilHitWS.xz.mul(UW_SHIMMER_SCALE);
    const n1 = mx_noise_float(vec3(cbase.add(vec2(drift, drift.mul(0.5))), float(0))).mul(0.5).add(0.5);
    const n2 = mx_noise_float(vec3(cbase.mul(1.7).sub(vec2(drift.mul(0.7), drift)), float(4.2))).mul(0.5).add(0.5);
    const shim = saturate(pow(n1.mul(n2).mul(2.6), float(UW_CAUSTIC_SHARP))) as unknown as FloatNode;
    // Techo = brillo por `snell` (el SHIMMER se suma aparte, ADITIVO encima de la niebla — ver abajo).
    const ceilCol = mix(uwMurkU as unknown as Vec3Node, uwCeilLightU as unknown as Vec3Node, snell);
    // TECHO TRASLÚCIDO: deja ver ~10% del mundo de AFUERA (`composed` = la escena real sobre el agua, ahora que el
    // mesh es FrontSide y no la tapa) → agua traslúcida desde abajo. La niebla del techo (T abajo) lo desvanece
    // con la profundidad, así que solo se «asoma» cerca de la superficie.
    const ceilSeeThrough = mix(ceilCol, composed as unknown as Vec3Node, float(UW_CEIL_SEETHROUGH));
    const background = ceilHitFirst.select(ceilSeeThrough, composed as unknown as Vec3Node);

    // ── Beer-Lambert POR CANAL (σ_view BAJA = visibilidad) con PISO de transmitancia (UW_T_FLOOR) → el fondo NUNCA
    //    se disuelve del todo. El color/oscurecimiento lo pone el GRADIENTE (arriba), no σ → se VE el fondo, no sopa.
    //    ⚠️ Los TIPOS de three declaran `exp`/`mix` con escalar, pero en RUNTIME operan component-wise sobre vec3
    //    (MathNode construye el tercer arg con el inputType cuando su longitud ≠ 1). Los casts son deliberados.
    const sigmaD = uwSigmaU.negate().mul(d) as unknown as FloatNode; // vec3 en runtime
    const T = max(exp(sigmaD), float(UW_T_FLOOR)) as unknown as FloatNode; // vec3 en runtime: transmitancia (con piso)
    const fogged = mix(murk, background, T); // ≡ fondo·T + murk·(1−T)
    // 5% TRANSPARENTE (pedido de Carlos): el medio nunca es 100% opaco → se ve un pelín la escena cruda a través.
    const under = mix(composed as unknown as Vec3Node, fogged, (uwAmtU as unknown as FloatNode).mul(UW_MAX_OPACITY));

    if (DEBUG_UW_SHIMMER) {
      // Diagnóstico crudo: el ruido del shimmer en gris sobre el techo (negro fuera). Debe MOVERSE y quedarse
      // pegado al agua al girar. Atrapa el bug silencioso (reloj congelado / reconstrucción volteada).
      pp.outputNode = vec4(vec3(shim.mul(ceilHitFirst.select(float(1), float(0)))), float(1));
      return pp;
    }

    // ── SHIMMER ADITIVO (⭐ ondas de luz del techo): va ENCIMA de la niebla (antes iba DENTRO del `background`, y
    //    `T` lo atenuaba → se lavaba salvo mirando recto arriba; POR ESO no se veía). Gate: es techo (ceilHitFirst),
    //    sumergido (uwAmtU), y suave por upY (más fuerte hacia la vertical). Color = techo luminoso del bioma
    //    (nunca cielo). Animado por uwTimeU. Es el MISMO patrón aditivo que usarán los god rays y las cáusticas.
    const shimGate = ceilHitFirst.select(saturate(upY), float(0)).mul(uwAmtU as unknown as FloatNode) as unknown as FloatNode;
    const shimAdd = (uwCeilLightU as unknown as Vec3Node).mul(shim.mul(UW_SHIMMER).mul(shimGate));
    pp.outputNode = fxaa(vec4((under as unknown as Vec3Node).add(shimAdd), float(1)));
    return pp;
  }, [gl, scene, camera, uwAmtU, uwSigmaU, uwMurkU, uwMurkDeepU, uwCeilLightU, uwCamRightU, uwCamUpU, uwCamBackU, uwCamWSU, uwTimeU, uwHU, upViewU, projU]);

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
    underwater.submerged = submerged; // los efectos aéreos (lluvia/nieve/arena) se ocultan sumergido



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
      // BRILLO por hora: interpola NIGHT_FLOOR→DAY_LEVEL con la elevación del sol (0 bajo el horizonte → 1 cenit).
      const sunUp = Math.min(1, Math.max(0, atmo.current.sunDir[1]));
      const dayF = UW_NIGHT_FLOOR + (UW_DAY_LEVEL - UW_NIGHT_FLOOR) * sunUp;
      uwMurkU.value.copy(waterOut).multiplyScalar(dayF * UW_SHALLOW_LIFT);
      uwMurkDeepU.value.copy(waterOut).multiplyScalar(dayF * UW_DEEP_DARK);
      uwCeilLightU.value.copy(waterOut).multiplyScalar(dayF * UW_CEIL_LIFT); // techo: agua del bioma ACLARADA (la luz)
      uwHU.value = Math.max(0, w.level - camera.position.y);
    }

    // UP del mundo en espacio de VISTA, sin depender del orden de update de matrices: Player corre en priority 0
    // y su `camera.lookAt()` ya fijó el quaternion antes de este useFrame (priority 1).
    qInv.copy(camera.quaternion).invert();
    upViewU.value.set(0, 1, 0).applyQuaternion(qInv);
    // Base cámara→MUNDO (columnas de la rotación de cámara, ya fijada por Player en priority 0) + posición, para
    // reconstruir la XZ de mundo del shimmer/cáusticas. `setFromMatrixColumn`: col 0=right, 1=up, 2=+z (back).
    m4.makeRotationFromQuaternion(camera.quaternion);
    uwCamRightU.value.setFromMatrixColumn(m4, 0);
    uwCamUpU.value.setFromMatrixColumn(m4, 1);
    uwCamBackU.value.setFromMatrixColumn(m4, 2);
    uwCamWSU.value.copy(camera.position);
    uwTime.current += delta; // reloj del shimmer (delta acumulado — el clock del renderer se congela, D120)
    uwTimeU.value = uwTime.current;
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
