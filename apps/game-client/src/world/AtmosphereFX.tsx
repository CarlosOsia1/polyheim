'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PostProcessing } from 'three/webgpu';
import { pass, mix, uv, smoothstep, float, uniform } from 'three/tsl';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { waterLevelAt, waterBaseAt } from '@polyheim/terrain';
import { composeSeasonTint } from './seasonScene';
import { useWorldSeed } from '../net/useNet';
import { swimDebug } from './swimDebug';
import type { FloatNode, Vec3Node } from './scatter/nodeTypes';

/**
 * AtmosphereFX — post-procesado TSL (WebGPU-native). SIN bloom (decisión de
 * Carlos): solo una viñeta sutil para enfocar la mirada. El "brillo" del sol lo
 * da su halo propio (SunMoon), no un bloom de pantalla. Toma el control del render
 * (useFrame priority 1), por eso debe ser el único que pinta el frame.
 *
 * ⚠️ GOTCHA (D120): al tomar el render con un useFrame de priority, `state.clock.elapsedTime` queda
 * CONGELADO en este cliente. Para animar algo, acumular el `delta` de useFrame (`tRef.current += delta`),
 * NUNCA `state.clock.elapsedTime` (el agua no se movía por esto y pasaba todos los checks en verde).
 *
 * 🌊 CÁMARA SUBMARINA (P3, D46/D116 — reabre la cláusula «cámara submarina: NO» de D116): cuando la CÁMARA
 * cruza bajo la lámina, la escena entera se tiñe del color del agua y se oscurece → «estamos dentro». Aquí es
 * el sitio correcto: es un efecto de PANTALLA, no del material del agua.
 *   · Decisión de Carlos: **opción 1** = conmutado en el CENTRO de la cámara (barato y estándar), NO la «línea
 *     de agua» que parte la pantalla (Subnautica/Sea of Thieves), que exigiría la lámina desde abajo + máscara
 *     screen-space. Se suaviza con una rampa corta para que el cruce no sea un pop de 1 frame.
 *   · El TINTE DERIVA DEL BIOMA + ESTACIÓN (D117: prohibido hardcodear color de un elemento natural) — se
 *     muestrea `waterBaseAt` en la cámara y se compone la estación con el helper único, igual que la superficie.
 */

/** Cuánto tiñe el agua la escena bajo el agua (0 = nada · 1 = solo color de agua). */
const UW_DENSITY = 0.62;
/** Cuánto se oscurece la escena bajo el agua (la luz se pierde con la columna). */
const UW_DARK = 0.72;
/** Velocidad de la rampa del cruce (1/s). Alto = conmutación casi seca (opción 1), sin pop de 1 frame. */
const UW_LAMBDA = 16;

export default function AtmosphereFX() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const worldSeed = useWorldSeed(); // REACTIVO: la semilla real llega en el WELCOME (D121)

  // Uniforms del efecto submarino (se crean UNA vez; se animan por frame).
  const uwAmtU = useMemo(() => uniform(0), []); // 0 fuera del agua → 1 sumergido
  const uwColU = useMemo(() => uniform(new THREE.Color('#2f8fb0')), []); // color de agua BIOMA+ESTACIÓN (D117)
  const uwAmt = useRef(0); // valor suavizado (rampa del cruce)
  const waterBase = useRef(new THREE.Color()).current; // reusables: cero asignaciones por frame (§7)
  const waterOut = useRef(new THREE.Color()).current;

  const post = useMemo(() => {
    const pp = new PostProcessing(gl as unknown as ConstructorParameters<typeof PostProcessing>[0]);
    // `samples: 0` → el frame se pinta SIN MSAA. Imprescindible para el AGUA (D116-rebuild): con MSAA el
    // depth de escena es `texture_depth_multisampled_2d` y `viewportDepthTexture()` NO puede leerlo con
    // `textureSample` → daba «todo blanco» (la causa raíz de las 3 sesiones fallidas). Contrapartida: el
    // mundo pierde el antialiasing de bordes hasta que se cablee un AA de post-proceso (FXAA/SMAA/TAA) aquí
    // mismo en el `outputNode` (fase F5 del rebuild del agua). El pass es dueño del frame, así que este es
    // el único lugar donde vive esa decisión.
    const scenePass = pass(scene, camera, { samples: 0 });
    const dist = uv().sub(0.5).length();
    const vignette = smoothstep(0.34, 0.92, dist).oneMinus();
    const amount = float(0.4);
    const composed = scenePass.mul(mix(float(1).sub(amount), float(1), vignette));
    // SUBMARINO: tiñe hacia el color del agua del bioma y oscurece, ambos escalados por `uwAmtU` (0 fuera →
    // no-op EXACTO en la superficie). Va ANTES del FXAA para que el AA trabaje sobre la imagen final.
    const uwAmtN = uwAmtU as unknown as FloatNode;
    const uwColN = uwColU as unknown as Vec3Node;
    const scene3 = composed as unknown as Vec3Node;
    const under = mix(scene3, uwColN, uwAmtN.mul(UW_DENSITY)).mul(mix(float(1), float(UW_DARK), uwAmtN));
    pp.outputNode = fxaa(under);
    return pp;
  }, [gl, scene, camera, uwAmtU, uwColU]);

  useFrame((_, delta) => {
    // ¿La CÁMARA está bajo la lámina? Misma fuente única determinista que la sim y la superficie (`waterLevelAt`).
    const w = waterLevelAt(worldSeed, camera.position.x, camera.position.z);
    const submerged = w !== null && camera.position.y < w.level;
    // DEBUG observable (P3): lo que decide el tinte, visible en el PerfHUD.
    swimDebug.camY = camera.position.y;
    swimDebug.camWaterY = w !== null ? w.level : NaN;
    swimDebug.submerged = submerged;
    if (w !== null) {
      // Color del agua de ESTE bioma + estación (D117), muestreado donde está la cámara. Se refresca en cuanto
      // hay agua bajo la cámara (NO solo al estar sumergido): si se esperara a `submerged`, el primer frame del
      // cruce tiñe con el valor viejo del uniform (el teal templado inicial) → un flash AZUL al entrar.
      waterBase.set(waterBaseAt(worldSeed, camera.position.x, camera.position.z));
      composeSeasonTint(waterBase, 'water', waterOut);
      uwColU.value.copy(waterOut);
    }
    // Rampa exponencial (D120: con `delta`, jamás `elapsedTime` — este useFrame es el de priority).
    const target = submerged ? 1 : 0;
    let next = uwAmt.current + (target - uwAmt.current) * (1 - Math.exp(-UW_LAMBDA * delta));
    if (Math.abs(target - next) <= 1e-3) next = target; // aterriza EXACTO (fuera del agua debe ser 0 puro = no-op)
    uwAmt.current = next;
    uwAmtU.value = next;

    post.render();
  }, 1);

  useEffect(() => () => post.dispose(), [post]);

  return null;
}
