'use client';

import { Canvas, useThree } from '@react-three/fiber';
import { KeyboardControls, type KeyboardControlsEntry } from '@react-three/drei';
import { useMemo, useEffect, useSyncExternalStore } from 'react';
import { getSettings, subscribeSettings } from '../settings/settingsStore';
import * as THREE from 'three';
import { WebGPURenderer } from 'three/webgpu';
import { Scene } from './Scene';
import WorldTerrain from './WorldTerrain';
import WorldScatter from './WorldScatter';
import WorldGrass from './WorldGrass';
import Starfield from './Starfield';
import AtmosphereFX from './AtmosphereFX';
import PerfProbe from './PerfProbe';
import Player, { type Controls } from './Player';
import RemotePlayers from './RemotePlayers';
import Atmosphere from './Atmosphere';
import SkyDome from './SkyDome';
import SunMoon from './SunMoon';
import Precipitation from './Precipitation';
import RainStreaks from './RainStreaks';
import { getNetClient } from '../net/useNet';

/** Conecta/desconecta el cliente de red al montar/desmontar el mundo.
 *  (La voz P2P del prototipo se quedó en OSIA; llegará con D95 sobre los opcodes VOICE_*.) */
function WorldNet() {
  useEffect(() => {
    const net = getNetClient();
    net.connect();
    return () => net.disconnect();
  }, []);
  return null;
}

/** ESCALA DE RESOLUCIÓN (D143, menú de gráficos): dpr efectivo = dpr nativo (clamp 2, como el `dpr={[1,2]}`
 *  del Canvas) × `settings.renderScale` (0.5–1). La palanca de fps más grande que existe; se aplica EN VIVO
 *  al mover el slider (redimensiona el drawing buffer — R3F propaga a renderer y post). */
function RenderScaleApplier() {
  const setDpr = useThree((s) => s.setDpr);
  const cfg = useSyncExternalStore(subscribeSettings, getSettings);
  useEffect(() => {
    setDpr(Math.min(window.devicePixelRatio || 1, 2) * cfg.renderScale);
  }, [cfg.renderScale, setDpr]);
  return null;
}

/**
 * WorldCanvas — el lienzo R3F de EL MUNDO (OSIA-S0.3, "El Cuerpo").
 *
 * WebGPU-native con fallback automático a WebGL2 (lo decide el WebGPURenderer).
 * Mundo low-poly celestial recorrible A PIE: avatar + cámara orbital de seguimiento
 * (WASD/flechas para caminar, arrastrar para mirar), niebla ónix, cielo estrellado
 * node-based, post-procesado TSL y HUD de perf. Base sobre la que se montará la
 * presencia multijugador (S0.5) y el Motor de Atmósfera server-authoritative (S0.7).
 */
export default function WorldCanvas() {
  const map = useMemo<KeyboardControlsEntry<Controls>[]>(
    () => [
      { name: 'forward', keys: ['ArrowUp', 'KeyW'] },
      { name: 'back', keys: ['ArrowDown', 'KeyS'] },
      { name: 'left', keys: ['ArrowLeft', 'KeyA'] },
      { name: 'right', keys: ['ArrowRight', 'KeyD'] },
      { name: 'sprint', keys: ['ShiftLeft', 'ShiftRight'] }, // sprint (Shift; Ctrl+W cerraba la pestaña) (F4)
      { name: 'jump', keys: ['Space'] }, // subir al VOLAR en modo god (creativo, panel de TEST)
      { name: 'dash', keys: ['KeyF'] }, // dash «Paso del Cazador» (D10/D159, F2·A) — tecla F (provisional/rebindable, P-C13)
    ],
    [],
  );

  return (
    <KeyboardControls map={map}>
      <WorldNet />
      <Canvas
        shadows
        dpr={[1, 2]}
        // `far` inicial = preset por defecto de distancia de visión (LOD clipmap S4.2); <Terrain> lo
        // ajusta al preset real (localStorage) al montar y cada vez que se cambia en los ajustes.
        camera={{ position: [6, 4, 13], fov: 50, near: 0.1, far: 12288 }}
        gl={async (props) => {
          // WebGPU si está disponible; si no, WebGPURenderer cae solo a WebGL2.
          const renderer = new WebGPURenderer(
            props as unknown as ConstructorParameters<typeof WebGPURenderer>[0],
          );
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.toneMappingExposure = 1.1;
          await renderer.init(); // imprescindible: sin esto el render falla en silencio.
          return renderer;
        }}
        onCreated={({ scene }) => {
          // Fondo inicial; la niebla la monta <Atmosphere> como height-fog (scene.fogNode).
          scene.background = new THREE.Color('#14120f');
        }}
      >
        <RenderScaleApplier />
        <Atmosphere />
        <SkyDome />
        <SunMoon />
        <WorldTerrain />
        <WorldScatter />
        <WorldGrass />
        <Scene />
        <Player />
        <RemotePlayers />
        <Starfield count={1600} radius={120} />
        <Precipitation />
        <RainStreaks />
        {/* Eventos efímeros (meteoros/aurora) desmontados por ahora — código preservado. */}
        {/* Post-procesado TSL: toma el control del render (debe ir al final). */}
        <AtmosphereFX />
        {/* Muestreo de rendimiento (priority 2: corre tras el render). */}
        <PerfProbe />
      </Canvas>
    </KeyboardControls>
  );
}
