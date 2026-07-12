'use client';

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { getNetClient } from '../net/useNet';
import { currentSeasonTints } from './seasonScene';
import { WorldGrassManager } from './chunks/WorldGrassManager';
import { localPlayer } from './localPlayer';

/**
 * WorldGrass (S4.2-H4b) — el CÉSPED del mundo por bioma (reusa la brizna del claro). Componente R3F FINO:
 * instancia el `WorldGrassManager` (fuera de React) y por frame le pide streaming alrededor de la cámara +
 * el tinte de la estación 'grass'. Detalle cercano del suelo (fade corto) que da la riqueza del claro a
 * todo el mundo. `dispose()` disciplinado al desmontar (§7).
 */
export default function WorldGrass() {
  const scene = useThree((s) => s.scene);
  const net = useRef(getNetClient()).current;
  const managerRef = useRef<WorldGrassManager | null>(null);

  useEffect(() => {
    const manager = new WorldGrassManager(scene, net.worldSeed);
    managerRef.current = manager;
    return () => {
      manager.dispose();
      managerRef.current = null;
    };
  }, [scene, net]);

  useFrame(() => {
    const manager = managerRef.current;
    if (!manager) return;
    manager.update(localPlayer.x, localPlayer.z, net.worldSeed); // centro ABSOLUTO (la cámara ya es relativa)
    manager.setSeasonTint(currentSeasonTints().grass);
  });

  return null;
}
