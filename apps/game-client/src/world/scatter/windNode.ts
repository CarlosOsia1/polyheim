import { positionLocal, sin, uniform, vec3 } from 'three/tsl';
import type { FloatNode, Vec3Node } from './nodeTypes';
import { WIND } from './windMath';

/**
 * windNode (F4 S4.2-H4 · fuente ÚNICA del VIENTO en GPU) — el mecido de la vegetación en el VERTEX stage.
 *
 * Antes el claro mecía sus 14 pinos en CPU (un bucle por árbol/frame reescribiendo `instanceMatrix`):
 * sirve para 14, se muere con miles. Aquí el mismo mecido corre en la GPU (gratis para miles): cada
 * vértice se desplaza según su ALTURA local (0 en la base → máximo en la copa) y un desfase por instancia
 * (para que el bosque NO esté sincronizado). Es el patrón de la industria (SpeedTree/Crytek "vegetation
 * bending"): flexión del árbol entero pesada por altura.
 *
 * La matemática (constantes + fórmula) vive en `windMath` (pura, testeable). Traducir el mecido por
 * rotación-de-base (CPU) a desplazamiento-por-altura (GPU) es idéntico a primer orden: una rotación
 * rígida de ángulo pequeño (θx,0,θz) desplaza un punto a altura h en (−h·θz, 0, +h·θx) — ese es el offset
 * de abajo. Los uniforms `windTime`/`windAmp` son SINGLETONS compartidos por todos los materiales de
 * follaje/pasto: 1 escritura de tiempo por frame para TODO el mundo (no por instancia).
 */

export { WIND, swayAngles } from './windMath';

/** Tiempo global del viento (s). Lo avanza `advanceWind` una vez por frame; lo leen TODOS los materiales. */
const windTime = uniform(0);
/** Amplitud global 1=normal, 0=movimiento reducido (§9): apaga el viento SIN recompilar el shader. */
const windAmp = uniform(1);

/** Avanza el reloj del viento y aplica la preferencia de movimiento reducido. Una llamada por frame. */
export function advanceWind(delta: number, reducedMotion: boolean): void {
  windTime.value += delta;
  windAmp.value = reducedMotion ? 0 : 1;
}

/**
 * Offset de mecido (vec3, espacio local) para el vértice actual: pesado por `heightNode`
 * (= `positionLocal.y`, 0 en la base) y modulado por `phaseNode` (desfase por instancia). Se SUMA a
 * `positionLocal` antes del fade. Apagable por `windAmp` (reduced-motion) sin recompilar.
 */
export function windSwayOffset(phaseNode: FloatNode, heightNode: FloatNode): Vec3Node {
  const thetaX = sin(windTime.mul(WIND.freqPrimary).add(phaseNode)).mul(WIND.swayAmp);
  const thetaZ = sin(windTime.mul(WIND.freqSecondary).add(phaseNode).add(WIND.secondaryPhase)).mul(
    WIND.swaySecondaryAmp,
  );
  // Δx = −h·θz, Δz = +h·θx (rotación rígida de base, ángulo pequeño). Y intacto → silueta preservada.
  return vec3(thetaZ.mul(-1), 0, thetaX).mul(heightNode).mul(windAmp);
}

/** Desfase de fase por posición-mundo (para el scatter streameado: estable ante rebuild, no usa índice). */
export function phaseFromOrigin(originNode: Vec3Node): FloatNode {
  return originNode.x.mul(0.15).add(originNode.z.mul(0.12));
}

/** Altura local del vértice (peso del mecido): 0 en la base del tronco/brizna, máx en la copa. */
export const localHeight = (): FloatNode => positionLocal.y;
