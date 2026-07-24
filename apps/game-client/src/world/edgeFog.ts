import * as THREE from 'three';
import { uniform, mix, smoothstep, length, vec2, float } from 'three/tsl';
import { WORLD_RADIUS, WORLD_FOG_START } from '@polyheim/shared';
import type { FloatNode, Vec3Node } from './scatter/nodeTypes';

/**
 * ANILLO DE NIEBLA del borde del mundo (D49/D152) — uniform SINGLETON compartido por TODOS los materiales del
 * mundo (suelo, árboles, rocas, pasto, agua), como los nodos de viento/oclusión. En [WORLD_FOG_START,
 * WORLD_RADIUS] el color de cada material se funde a la niebla luminosa del horizonte → «el relieve muere en
 * la niebla», anclado al MUNDO (positionWorld.xz, no a la cámara). Puramente visual; la sim/generación no lo ven.
 * El color se pone UNA vez por frame (`setEdgeFogColor`, desde `atmo.skyHorizon`) y todos los materiales lo leen.
 */

/** Color de la niebla del borde (LINEAR). Lo actualiza `setEdgeFogColor` cada frame = horizonte del cielo. */
const edgeFogColorU = uniform(new THREE.Color(0.6, 0.7, 0.8));

/** Pone el color del anillo de niebla (rgb LINEAR — `atmo.skyHorizon` ya viene linear). Una vez por frame. */
export function setEdgeFogColor(r: number, g: number, b: number): void {
  edgeFogColorU.value.setRGB(r, g, b);
}

/**
 * Funde `color` hacia la niebla del borde según la distancia de mundo (wx,wz) al centro. Devuelve el color
 * fogueado. `wx`/`wz` son las coords de MUNDO del fragmento (positionWorld.xz para el suelo/agua; instOrigin
 * para las instancias de scatter/pasto). Factor 0 dentro, 1 en el borde (smoothstep en la banda estrecha).
 */
export function edgeFogMix(color: Vec3Node, wx: FloatNode, wz: FloatNode): Vec3Node {
  const rWorld = length(vec2(wx, wz)) as unknown as FloatNode;
  const t = smoothstep(float(WORLD_FOG_START), float(WORLD_RADIUS), rWorld);
  return mix(color, edgeFogColorU as unknown as Vec3Node, t) as unknown as Vec3Node;
}
