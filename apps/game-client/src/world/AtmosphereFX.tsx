'use client';

import { useEffect, useMemo } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import { PostProcessing } from 'three/webgpu';
import { pass, mix, uv, smoothstep, float } from 'three/tsl';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';

/**
 * AtmosphereFX — post-procesado TSL (WebGPU-native). SIN bloom (decisión de
 * Carlos): solo una viñeta sutil para enfocar la mirada. El "brillo" del sol lo
 * da su halo propio (SunMoon), no un bloom de pantalla. Toma el control del render
 * (useFrame priority 1), por eso debe ser el único que pinta el frame.
 *
 * ⚠️ GOTCHA (D120): al tomar el render con un useFrame de priority, `state.clock.elapsedTime` queda
 * CONGELADO en este cliente. Para animar algo, acumular el `delta` de useFrame (`tRef.current += delta`),
 * NUNCA `state.clock.elapsedTime` (el agua no se movía por esto y pasaba todos los checks en verde).
 */

export default function AtmosphereFX() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);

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
    // FXAA (F5 del rebuild del agua): restaura el antialiasing de bordes del MUNDO sobre la imagen ya compuesta.
    // El MSAA se apagó arriba (samples:0) para poder leer el depth de escena en el agua; este AA de post lo
    // compensa. Si algún día se quiere más nitidez, SMAA/TRAA de addons son el upgrade.
    pp.outputNode = fxaa(composed);
    return pp;
  }, [gl, scene, camera]);

  useFrame(() => {
    post.render();
  }, 1);

  useEffect(() => () => post.dispose(), [post]);

  return null;
}
