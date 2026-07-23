'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { getNetClient, useNetState } from '../net/useNet';
import type { Sample } from '../net/NetClient';
import { surfaceHeightAt } from '@polyheim/terrain';
import { prefersReducedMotion } from './motionPrefs';
import { createAvatarMotionState, stepAvatarMotion, type AvatarParts } from './avatarMotion';
import AvatarMesh from './AvatarMesh';

/**
 * RemotePlayers (S0.5-H3 / S1.8-H2) — un avatar por entidad remota, interpolado con render-delay
 * ADAPTATIVO (D147: `net.remoteRenderTime()`, timeline del tick del server) entre snapshots. El
 * roster (join/leave + identidad) viene del store; las posiciones, por refs en useFrame (sin
 * re-render). La animación se alimenta de la VELOCIDAD AUTORITATIVA interpolada del cable
 * (s.vx/s.vz) — la misma señal suave que anima al jugador local. PROHIBIDO volver a derivarla de
 * la posición por diferencias finitas: ese ruido era el «montón de movimientos raros» (D147).
 */

/** Umbral de "se está moviendo" (m/s)²: por debajo, la velocidad residual del frenado/ruido no
 *  debe girar el cuerpo ni disparar el paso. 0.3 m/s (≈6 % de la marcha base). */
const MOVING_SPEED_SQ = 0.3 * 0.3;

function RemoteAvatar({
  id,
  handle,
  accentColor,
}: {
  id: number;
  handle: string;
  accentColor: string;
}) {
  const group = useRef<THREE.Group | null>(null);
  const net = useRef(getNetClient()).current;
  const s = useRef<Sample>({ t: 0, x: 0, z: 0, yaw: 0, vx: 0, vz: 0 }).current; // muestra reutilizable (sin alloc/frame)
  const parts = useRef<AvatarParts>({ outer: null, body: null, cloak: null, spark: null });
  const motion = useRef(createAvatarMotionState()).current;

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    if (!net.sampleRemote(id, net.remoteRenderTime(), s)) return;
    // Altura del avatar (D112 — coord ABSOLUTA; Three lo lleva camera-relative por su modelView fp64).
    // v10 (D115): EN EL AIRE o NADANDO se usa la altura del CABLE interpolada (s.y); en tierra, la del
    // relieve procedural (barata y oculta el ruido sub-píxel del cable). `y`/`grounded` llegan en el DELTA.
    const y =
      s.grounded === false ? s.y ?? surfaceHeightAt(net.worldSeed, s.x, s.z) : surfaceHeightAt(net.worldSeed, s.x, s.z);
    g.position.set(s.x, y, s.z);
    // Animación procedural (M3) con la velocidad del CABLE (D147): bob/lean/manto/chispa reciben la
    // misma señal limpia que el avatar local; el heading persigue la dirección del movimiento real.
    // (s.swimming queda disponible aquí para la pose de nado y futuras animaciones por estado.)
    const moving = s.vx * s.vx + s.vz * s.vz > MOVING_SPEED_SQ;
    stepAvatarMotion(
      motion,
      parts.current,
      s.vx,
      s.vz,
      moving ? Math.atan2(s.vx, s.vz) : null,
      delta,
      prefersReducedMotion(),
    );
  });

  return (
    <group
      ref={(g) => {
        group.current = g;
        parts.current.outer = g;
      }}
    >
      <AvatarMesh cloakColor={accentColor} partsRef={parts} />
      {handle ? (
        <Html position={[0, 2.6, 0]} center distanceFactor={11} zIndexRange={[10, 0]}>
          {/* Nameplate mínimo de F1 (el de OSIA era componente de marca @osia/ui). zIndexRange: el
              default de drei (~16 M) flotaba el nameplate SOBRE el menú/HUD (zIndex 20, reporte de
              Carlos) — el HUD del jugador SIEMPRE va encima de lo del mundo → tope 10. */}
          <div
            style={{
              padding: '2px 8px',
              borderRadius: 6,
              font: '11px/1.4 system-ui, sans-serif',
              color: '#f5f1e8',
              background: 'rgba(10, 9, 7, 0.6)',
              border: `1px solid ${accentColor}55`,
              whiteSpace: 'nowrap',
              userSelect: 'none',
            }}
          >
            {handle}
          </div>
        </Html>
      ) : null}
    </group>
  );
}

export default function RemotePlayers() {
  const { remotes } = useNetState();
  return (
    <>
      {remotes.map((r) => (
        <RemoteAvatar key={r.id} id={r.id} handle={r.handle} accentColor={r.accentColor} />
      ))}
    </>
  );
}
