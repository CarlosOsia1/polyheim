'use client';

import type { MutableRefObject } from 'react';
import type * as THREE from 'three';
import { WORLD_COLORS } from './worldColors';
import type { AvatarParts } from './avatarMotion';
import { BLADE_BASE_Y, BLADE_TIP_Y } from './avatarCombat';

/**
 * AvatarMesh — el cuerpo visual del avatar celestial (manto + cabeza + chispa).
 * Compartido por el jugador local (Player) y los remotos (RemotePlayers).
 * El color del manto distingue self (champán) de los demás (taupe).
 *
 * M3: el cuerpo vive en un grupo INTERIOR (bob/lean en espacio local, sin pelear con el heading
 * del grupo exterior) y expone sus partes vía `partsRef` para la animación procedural
 * (avatarMotion). Sigue siendo "tonto": no anima nada por sí mismo.
 */
export default function AvatarMesh({
  cloakColor = WORLD_COLORS.champan,
  partsRef,
}: {
  cloakColor?: string;
  partsRef?: MutableRefObject<AvatarParts>;
}) {
  return (
    <group
      ref={(g) => {
        if (partsRef) partsRef.current.body = g;
      }}
    >
      <mesh
        ref={(m: THREE.Mesh | null) => {
          if (partsRef) partsRef.current.cloak = m;
        }}
        position={[0, 0.7, 0]}
        castShadow
      >
        <coneGeometry args={[0.5, 1.4, 8]} />
        <meshStandardMaterial color={cloakColor} flatShading roughness={0.7} metalness={0.1} />
      </mesh>
      <mesh position={[0, 1.62, 0]} castShadow>
        <icosahedronGeometry args={[0.27, 1]} />
        <meshStandardMaterial color={WORLD_COLORS.marfil} flatShading roughness={0.6} />
      </mesh>
      <mesh
        ref={(m: THREE.Mesh | null) => {
          if (partsRef) partsRef.current.spark = m;
        }}
        position={[0, 2.16, 0]}
      >
        <octahedronGeometry args={[0.1, 0]} />
        <meshStandardMaterial
          color={WORLD_COLORS.champan}
          emissive={WORLD_COLORS.champan}
          emissiveIntensity={0.9}
          flatShading
        />
      </mesh>
      {/* ARMA (F2·A, D154/D155) — placeholder honesto: sin rig ni asset de ataque. El grupo pivota en el
          HOMBRO (no en la mano): así el swing viaja en un ARCO amplio (no una «cachetada» — feedback de
          Carlos). La hoja apunta a +Y desde el hombro (guarda a ~BASE, punta a ~TIP). Invisible en reposo;
          `avatarCombat` la muestra y la orienta durante la acción, y SwordTrail traza su filo. */}
      <group
        ref={(g: THREE.Group | null) => {
          if (partsRef) partsRef.current.weapon = g;
        }}
        position={[0.12, 1.32, 0]}
        visible={false}
      >
        {/* guarda / cruz */}
        <mesh position={[0, BLADE_BASE_Y - 0.03, 0]} castShadow>
          <boxGeometry args={[0.34, 0.07, 0.09]} />
          <meshStandardMaterial color={WORLD_COLORS.champan} flatShading roughness={0.4} metalness={0.6} />
        </mesh>
        {/* hoja: de la guarda a la punta */}
        <mesh position={[0, (BLADE_BASE_Y + BLADE_TIP_Y) / 2, 0]} castShadow>
          <boxGeometry args={[0.07, BLADE_TIP_Y - BLADE_BASE_Y, 0.13]} />
          <meshStandardMaterial color={WORLD_COLORS.marfil} flatShading roughness={0.3} metalness={0.55} />
        </mesh>
      </group>
    </group>
  );
}
