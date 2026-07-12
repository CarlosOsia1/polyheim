'use client';

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { getNetClient } from '../net/useNet';
import { currentSeasonTints } from './seasonScene';
import { prefersReducedMotion } from './motionPrefs';
import { localPlayer } from './localPlayer';
import { advanceWind } from './scatter/windNode';
import { setAvatar } from './scatter/occlusionNode';
import { setFoliageFadeMode } from './scatter/scatterMaterial';
import { scatterDebug } from './scatter/scatterDebug';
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

  // DEBUG anti-parpadeo: tecla `9` alterna el fade del follaje entre DETERMINISTA (estilo Minecraft, el
  // rediseño) y el DITHER LEGADO (el que hervía) — para comparar A/B en vivo, con los ojos. El estado se
  // refleja en el PerfHUD (fila «fade»). Se puede quitar cuando el rediseño quede confirmado.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === '9') {
        scatterDebug.fadeLegacy = !scatterDebug.fadeLegacy;
        setFoliageFadeMode(scatterDebug.fadeLegacy);
        console.info(
          `[scatter] fade follaje = ${scatterDebug.fadeLegacy ? 'LEGADO (dither, hierve)' : 'DETERMINISTA (Minecraft)'}`,
        );
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useFrame((_, delta) => {
    // Reloj del VIENTO y posición del AVATAR para la OCLUSIÓN: uniforms SINGLETON compartidos por todos
    // los materiales de scatter (árbol + pasto). Se avanzan UNA vez por frame aquí (WorldScatter siempre
    // está montado). `windAmp=0` con reduced-motion (§9). El avatar es la posición RENDERIZADA (localPlayer).
    advanceWind(delta, prefersReducedMotion());
    // Avatar para la OCLUSIÓN + fade, en coord ABSOLUTA (D112 — sin floating-origin): el shader lo compara
    // contra cameraPosition e instOrigin, que ahora también son absolutos → todo en el mismo espacio.
    setAvatar(localPlayer.x, localPlayer.z);

    const manager = managerRef.current;
    if (!manager) return;
    // Centro de streaming = posición ABSOLUTA del jugador (la cámara ya es relativa).
    manager.update(localPlayer.x, localPlayer.z, net.worldSeed);
    const t = currentSeasonTints();
    manager.setSeasonTint(t.foliage, t.ground);

    // Instrumentación para el PerfHUD (dev): llenado del pool + desborde (H1 — blink de árbol entero).
    const fill = manager.debugFill();
    scatterDebug.fillMaxPct = fill.maxPct;
    scatterDebug.overflow = fill.overflow;
    scatterDebug.treeTotal = fill.total;
  });

  return null;
}
