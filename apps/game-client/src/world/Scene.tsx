'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { forestTrees, MONOLITH } from '@polyheim/shared';
import { surfaceHeightAt } from '@polyheim/terrain';
import { WORLD_COLORS } from './worldColors';
import { currentSeasonTints } from './seasonScene';
import { cameraRayHitsCylinder } from './cameraRay';
import { bakeFoliageTint, createFoliageMaterial } from './scatter/scatterMaterial';
import { SPECIES } from './chunks/scatterSpecies';
import { useWorldSeed } from '../net/useNet';
import Scatter from './Scatter';
import Water from './Water';
import RiverLines from './RiverLines';

/**
 * Scene — contenido de la primera escena de OSIA (S0.2).
 *
 * Geometría low-poly (suelo + pinos de conos apilados) e iluminación celestial
 * (luna fría + luz champán cálida + hemisférica). Sin assets externos todavía:
 * son primitivas con flatShading para el look low-poly intencional.
 */

type Tree = { position: [number, number, number]; scale: number; dL: number; dC: number; dH: number };

/** Recolorea las copas solo si el follaje de la estación cambió algo PERCEPTIBLE (no por frame). */
const FOLIAGE_REBAKE_EPS = 0.0015;

/**
 * Fade de OCLUSIÓN del MONOLITO (M5): si se interpone entre cámara y avatar se DESVANECE (dither), en vez
 * de empujar la cámara — patrón de la industria (Genshin/Zelda/Fortnite). Los ÁRBOLES ya NO lo hacen en
 * CPU: su oclusión (y su viento) viven en la fábrica GPU compartida (`scatterMaterial`), como en el mundo.
 */
const OCCLUDER_ALPHA = 0.18;
const OCCLUDER_FADE_LAMBDA = 12;

/** El claro NUNCA hace fade por distancia (vis≡1): consume la fábrica única solo por su viento + oclusión. */
const CLARO_FADE_START = 1e6;
const CLARO_FADE_END = 1e6 + 1;

/**
 * Forest — los pinos curados del claro (S0.2), ahora con el MISMO "look" que el mundo (S4.2-H4): UN
 * InstancedMesh con la geometría de la especie `pino` (tronco + 3 conos mergeados, `isFoliage`) y la
 * FÁBRICA ÚNICA `createFoliageMaterial` (color por instancia + viento + oclusión/granulado + fade). El
 * viento y la oclusión ya NO son CPU (antes un bucle por árbol/frame): viven en GPU, alimentados por el
 * driver de `WorldScatter` (reloj de viento + avatar). El claro desfasa el mecido por ÍNDICE (`phaseMode:
 * 'index'`, el shimmer aprobado; seguro porque nunca re-hornea el orden) y no hace fade lejano (vis≡1).
 * Los 14 árboles siguen siendo colisión + spawn-safety en `@polyheim/shared` (intactos: esto es cosmético).
 */
function Forest({ trees }: { trees: Tree[] }) {
  const { mesh, tintTex, tintData } = useMemo(() => {
    const pino = SPECIES.find((s) => s.id === 'pino')!; // el pino del claro = la especie base del mundo
    const geo = pino.geometry();
    const n = trees.length;

    // Origen-mundo por instancia (lo lee la oclusión de la fábrica: cápsula cámara→avatar).
    const originData = new Float32Array(n * 3);
    trees.forEach((t, i) => {
      originData[i * 3] = t.position[0];
      originData[i * 3 + 1] = t.position[1];
      originData[i * 3 + 2] = t.position[2];
    });
    geo.setAttribute('instOrigin', new THREE.InstancedBufferAttribute(originData, 3));

    // Color por instancia (DataTexture, 1×n, lineal): lo llena el horneado por estación (useFrame).
    const tintData = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) tintData[i * 4 + 3] = 1;
    const tintTex = new THREE.DataTexture(tintData, n, 1, THREE.RGBAFormat, THREE.FloatType);
    tintTex.magFilter = THREE.NearestFilter;
    tintTex.minFilter = THREE.NearestFilter;

    const mat = createFoliageMaterial({
      tintTex,
      tintW: n, // textura 1×n del claro (D151): tintH=1 → tintUV equivale al 1D de antes
      tintH: 1,
      phaseMode: 'index', // el shimmer del claro (desfase por índice), no la ráfaga espacial del mundo
      canopyRadius: pino.canopyRadius,
      fadeStart: CLARO_FADE_START,
      fadeEnd: CLARO_FADE_END,
    });

    const mesh = new THREE.InstancedMesh(geo, mat, n);
    mesh.castShadow = true; // solo 14 árboles: la sombra es barata y da peso al claro
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    trees.forEach((t, i) => {
      // Sin rotación en la matriz: el mecido lo hace el shader (antes se reescribía la matriz por frame).
      p.set(t.position[0], t.position[1], t.position[2]);
      s.setScalar(t.scale);
      mesh.setMatrixAt(i, m.compose(p, q, s));
    });
    mesh.instanceMatrix.needsUpdate = true;
    return { mesh, tintTex, tintData };
  }, [trees]);

  // Estación → recolorea las copas SOLO cuando el follaje cambió algo perceptible (no por frame, §7). Es
  // color, no movimiento (se aplica aunque haya reduced-motion). El VIENTO y la OCLUSIÓN son GPU ahora.
  const lastFoliage = useRef<[number, number, number]>([-1, -1, -1]);
  useFrame(() => {
    const f = currentSeasonTints().foliage;
    const lf = lastFoliage.current;
    if (
      Math.abs(f[0] - lf[0]) > FOLIAGE_REBAKE_EPS ||
      Math.abs(f[1] - lf[1]) > FOLIAGE_REBAKE_EPS ||
      Math.abs(f[2] - lf[2]) > FOLIAGE_REBAKE_EPS
    ) {
      lf[0] = f[0];
      lf[1] = f[1];
      lf[2] = f[2];
      for (let i = 0; i < trees.length; i++) {
        const t = trees[i]!;
        // Fórmula ÚNICA (la misma del mundo): follaje de estación variado por árbol → lineal. Pino sin sesgo.
        bakeFoliageTint(tintData, i, f, t.dL, t.dC, t.dH);
      }
      tintTex.needsUpdate = true;
    }
  });

  useEffect(
    () => () => {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      mesh.dispose();
      tintTex.dispose();
    },
    [mesh, tintTex],
  );

  return <primitive object={mesh} />;
}

/** Monolito con fade de oclusión (M5): si tapa al avatar se desvanece — la cámara no lo esquiva. */
function Monolith() {
  const matRef = useRef<THREE.MeshStandardMaterial>(null);
  const alpha = useRef(1);
  useFrame((_, delta) => {
    const hit = cameraRayHitsCylinder(MONOLITH.x, MONOLITH.z, MONOLITH.radius + 0.15, 2.6);
    const target = hit ? OCCLUDER_ALPHA : 1;
    // Aterriza EXACTO al converger (mismo motivo que el bosque: alfa ~0.999 + alphaHash = puntitos).
    let next = alpha.current + (target - alpha.current) * (1 - Math.exp(-OCCLUDER_FADE_LAMBDA * delta));
    if (Math.abs(target - next) <= 1e-3) next = target;
    if (next !== alpha.current && matRef.current) {
      alpha.current = next;
      matRef.current.opacity = next;
    }
  });
  return (
    <mesh position={[0, 1.5, 0]} castShadow>
      <icosahedronGeometry args={[1, 0]} />
      <meshStandardMaterial
        ref={matRef}
        color={WORLD_COLORS.champan}
        flatShading
        metalness={0.3}
        roughness={0.4}
        emissive={WORLD_COLORS.champan}
        emissiveIntensity={0.08}
        alphaHash
      />
    </mesh>
  );
}

export function Scene() {
  // Semilla del mundo (F4 S4.1): el bosque vive dentro del claro-origen (r ≤ ~11 m < rInner) → posa a
  // y≈0 sea cual sea la semilla; se lee al montar (lista estática, misma fuente que el server).
  const worldSeed = useWorldSeed(); // REACTIVO: re-hornea el bosque al llegar el WELCOME (D-worldSeed)
  // El claro vive en coord de mundo ABSOLUTA (~origen del piso); D112 — sin floating-origin, el grupo NO se
  // desplaza. Three lo dibuja camera-relative por su modelView fp64.
  // Bosquecillo determinista (sin Math.random): anillo de pinos alrededor del claro.
  const trees = useMemo<Tree[]>(
    // Bosque desde la FUENTE ÚNICA compartida (@polyheim/shared/layout): misma posición/escala que el
    // server usa para spawnear despejado. El render solo lleva el offset de color por árbol (dL/dC/dH,
    // perceptual en OKLCH) que desplaza el follaje de la estación → bosque natural, igual para todos.
    () =>
      forestTrees().map((t) => ({
        // Posado sobre el campo de altura procedural (F4 S4.1-H4): la base del tronco nace en la
        // altura ÚNICA del terreno (`surfaceHeightAt`), la misma que el suelo por chunks y el avatar.
        position: [t.x, surfaceHeightAt(worldSeed, t.x, t.z), t.z] as [number, number, number],
        scale: t.scale,
        dL: t.dL,
        dC: t.dC,
        dH: t.dH,
      })),
    [worldSeed],
  );

  return (
    <group>
      {/* Las luces (sol/luna/ambiente) las provee y anima <Atmosphere>. */}
      {/* El SUELO lo provee <WorldTerrain> (mundo procedural por chunks, F4 S4.1-H2), montado en
          WorldCanvas. El disco polar de F0 se retiró y el bosque/scatter ya posan sobre el campo de
          altura único (`surfaceHeightAt`, S4.1-H4). */}

      {/* Un monolito celeste en el centro del claro (punto focal) */}
      <Monolith />

      <Forest trees={trees} />

      <Scatter />

      {/* Superficie del agua (S4.3/D116): lagos-test + ríos por drenaje. Los valles/cauces los talla
          `surfaceHeightAt` SIEMPRE (D126: la generación de ríos ES la generación, sin modos). */}
      <Water />

      {/* Verificador de LÍNEAS de río (D126.7, tecla `l`): overlay puro, no toca la generación. */}
      <RiverLines />
    </group>
  );
}
