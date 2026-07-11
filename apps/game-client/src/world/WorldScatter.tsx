'use client';

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { getNetClient } from '../net/useNet';
import { currentSeasonTints } from './seasonScene';
import { prefersReducedMotion } from './motionPrefs';
import { localPlayer } from './localPlayer';
import { advanceWind } from './scatter/windNode';
import { setAvatar } from './scatter/occlusionNode';
import { ScatterManager } from './chunks/ScatterManager';

/**
 * WorldScatter (S4.2-H4) — el BOSQUE del mundo entero por bioma, con fade estilo Distant Horizons.
 * Componente R3F FINO: instancia el `ScatterManager` (fuera de React) y por frame le pide streaming de
 * árboles/rocas alrededor de la cámara + le pasa el tinte de la ESTACIÓN. La siembra es por grilla FIJA de
 * 64 m (misma semilla global → posiciones estables), independiente del preset de distancia de visión del
 * terreno. El manager hace `dispose()` disciplinado al desmontar (§7).
 */
export default function WorldScatter() {
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const net = useRef(getNetClient()).current;
  const managerRef = useRef<ScatterManager | null>(null);

  useEffect(() => {
    const manager = new ScatterManager(scene, net.worldSeed);
    managerRef.current = manager;
    return () => {
      manager.dispose();
      managerRef.current = null;
    };
  }, [scene, net]);

  useFrame((_, delta) => {
    // Reloj del VIENTO y posición del AVATAR para la OCLUSIÓN: uniforms SINGLETON compartidos por todos
    // los materiales de scatter (árbol + pasto). Se avanzan UNA vez por frame aquí (WorldScatter siempre
    // está montado). `windAmp=0` con reduced-motion (§9). El avatar es la posición RENDERIZADA (localPlayer).
    advanceWind(delta, prefersReducedMotion());
    setAvatar(localPlayer.x, localPlayer.z);

    const manager = managerRef.current;
    if (!manager) return;
    manager.update(camera.position.x, camera.position.z, net.worldSeed);
    const t = currentSeasonTints();
    manager.setSeasonTint(t.foliage, t.ground);
  });

  return null;
}
