'use client';

import * as THREE from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { attribute, uniform, mix, float, positionWorld } from 'three/tsl';
import { SEASON_STRENGTH, type RGB } from '@polyheim/atmosphere';
import { edgeFogMix } from '../edgeFog';
import type { FloatNode, Vec3Node } from '../scatter/nodeTypes';

/**
 * Material del SUELO (S4.2-H3) — node material (TSL/WebGPU). El color de cada fragmento es:
 *   mix(color de suelo del bioma [atributo `soilColor`, linear], tinte de la ESTACIÓN [uniform], fuerza)
 * con la MISMA fuerza que el resto de la escena (`SEASON_STRENGTH.ground`). Así conservamos el "respiro"
 * estacional (S2-B1) Y sumamos el color por bioma (H3) sin doble-oscurecer: es la MISMA operación que hacía
 * `tintBySeason` (lerp base→estación), pero con el `base` ahora VARIABLE por vértice en vez de fijo.
 * `flatShading` = identidad low-poly de OSIA (Three deriva la normal por cara).
 *
 * Se crea en el CLIENTE (importa `three/webgpu`) y se INYECTA en `TerrainManager`; su test headless de
 * fugas construye el manager SIN material → usa un `MeshStandardMaterial` plano y NO toca `three/webgpu`.
 */
export function createTerrainMaterial(): {
  material: THREE.Material;
  /** Actualiza el tinte de estación (rgb sRGB 0..1) cada frame. Convierte a linear al asignar. */
  setSeasonTint: (t: RGB) => void;
} {
  const seasonU = uniform(new THREE.Color('#1d2a24'));
  const material = new MeshStandardNodeMaterial({ flatShading: true, roughness: 1 });
  const soil = mix(attribute('soilColor', 'vec3'), seasonU, float(SEASON_STRENGTH.ground)) as unknown as Vec3Node;
  // ⭐ ANILLO DE NIEBLA del borde (D49/D152): el suelo se funde al horizonte cerca del límite del mundo. El color
  // lo pone el singleton `edgeFog` (una vez/frame, desde `atmo.skyHorizon`); anclado al MUNDO (positionWorld.xz).
  material.colorNode = edgeFogMix(soil, positionWorld.x as unknown as FloatNode, positionWorld.z as unknown as FloatNode);
  return {
    material,
    setSeasonTint: (t) => {
      seasonU.value.setRGB(t[0], t[1], t[2], THREE.SRGBColorSpace);
    },
  };
}
