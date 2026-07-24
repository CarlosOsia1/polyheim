'use client';

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { RGB } from '@polyheim/atmosphere';
import { getNetClient } from '../net/useNet';
import { currentSeasonTints } from './seasonScene';
import { TerrainManager } from './chunks/TerrainManager';
import { createTerrainMaterial } from './chunks/terrainMaterial';
import { clipmapForPreset, cameraFarFor } from './chunks/clipmap';
import { getSettings, subscribeSettings } from '../settings/settingsStore';
import { localPlayer } from './localPlayer';
import { atmo } from './atmosphereRuntime';
import { setEdgeFogColor } from './edgeFog';

/**
 * Terrain (S4.1-H2 · S4.2-H3 · LOD clipmap S4.2) — el SUELO del mundo procedural. Componente R3F FINO:
 * crea el node material de suelo (color por bioma, S4.2-H3), instancia el `TerrainManager` (fuera de
 * React) con ese material y la config de LOD del preset de DISTANCIA DE VISIÓN elegido en los ajustes, y
 * por frame le pide streaming de tiles alrededor de la cámara + le pasa el tinte de la ESTACIÓN. Cuando el
 * jugador cambia la distancia de visión, re-configura el manager y AJUSTA el plano lejano de la cámara
 * para contener los tiles nuevos. El manager hace el `dispose()` disciplinado al desmontar (§7).
 *
 * Se streamea alrededor de la CÁMARA (a pocos metros del avatar): el jugador siempre queda holgado dentro
 * de los tiles cargados, sin compartir su posición entre componentes hermanos.
 */
export default function Terrain() {
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const net = useRef(getNetClient()).current;
  const managerRef = useRef<TerrainManager | null>(null);
  const setSeasonRef = useRef<((t: RGB) => void) | null>(null);

  useEffect(() => {
    const { material, setSeasonTint } = createTerrainMaterial();
    const cfg = clipmapForPreset(getSettings().viewDistance);
    const manager = new TerrainManager(scene, net.worldSeed, material, cfg);
    managerRef.current = manager;
    setSeasonRef.current = setSeasonTint;

    // El plano lejano sigue a la distancia de visión: cerca = más preciso; épica = ve kilómetros.
    const applyView = (): void => {
      const c = clipmapForPreset(getSettings().viewDistance);
      manager.setConfig(c);
      const cam = camera as THREE.PerspectiveCamera;
      cam.far = cameraFarFor(c);
      cam.updateProjectionMatrix();
    };
    applyView();
    const unsubscribe = subscribeSettings(applyView);

    return () => {
      unsubscribe();
      manager.dispose(); // dispone la geometría Y el material inyectado
      managerRef.current = null;
      setSeasonRef.current = null;
    };
  }, [scene, camera, net]);

  useFrame(() => {
    const manager = managerRef.current;
    if (!manager) return;
    // Centro de streaming = posición ABSOLUTA del jugador (floating origin D110): la cámara ahora es
    // RELATIVA (pequeña), así que ya no sirve como centro; localPlayer es la coord absoluta real.
    manager.update(localPlayer.x, localPlayer.z, net.worldSeed);
    setSeasonRef.current?.(currentSeasonTints().ground); // estación → uniform (cacheado, barato)
    // Color del ANILLO DE NIEBLA (D152) = horizonte del cielo (bus atmo, LINEAR) → casa con el cielo. Singleton
    // compartido por TODOS los materiales del mundo (suelo/árboles/pasto/agua); se pone UNA vez aquí por frame.
    const h = atmo.current.skyHorizon;
    setEdgeFogColor(h[0], h[1], h[2]);
  });

  return null;
}
