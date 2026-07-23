'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { hexToRGB, SEASON_STRENGTH } from '@polyheim/atmosphere';
import { grassInstances, rockInstances, type ScatterInstance } from './originScatter';
import { useWorldSeed } from '../net/useNet';
import { currentSeasonTints } from './seasonScene';
import { bakeRockTint, createGrassMaterial, createRockMaterial } from './scatter/scatterMaterial';
import { SPECIES } from './chunks/scatterSpecies';

/**
 * Scatter (Ola 2 M2/M5 · unificado S4.2-H4) — pasto y rocas del claro-ORIGEN, ahora con el MISMO "look"
 * que el mundo entero: el pasto usa la fábrica de césped (color de estación + VIENTO nuevo + fade) y las
 * rocas la fábrica de roca (color por instancia + fade) con la geometría de la especie `roca` (fuente
 * única). Es fuente fina CURADA de instancias (la densidad del claro que Carlos ama), enrutada por los
 * materiales compartidos: ajustar el look del pasto/roca se hace en UN lugar (`scatterMaterial`) y cambia
 * aquí y en todo el mundo. Determinista (sembrado en `originScatter`).
 */

/** Brizna: cono fino de 3 caras (low-poly honesto — lee como hierba a distancia). */
const GRASS_GEO = { radius: 0.05, height: 0.42, sides: 3 } as const;
/** Fade del pasto por distancia a la cámara (m): el claro llega a ~25 m del origen → fade solo al borde. */
const GRASS_FADE_START = 28;
const GRASS_FADE_END = 40;
/** Las rocas del claro NO hacen fade por distancia (como antes): usan la fábrica solo por su look. */
const ROCK_FADE_START = 1e6;
const ROCK_FADE_END = 1e6 + 1;
/** Re-hornear el color de roca solo cuando el suelo de la estación cambió algo perceptible (no por frame). */
const GROUND_REBAKE_EPS = 0.0015;

/** InstancedMesh con matriz + `instOrigin` por instancia (lo lee el fade/oclusión de la fábrica). */
function buildInstanced(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  items: ScatterInstance[],
  castShadow: boolean,
): THREE.InstancedMesh {
  const origins = new Float32Array(items.length * 3);
  items.forEach((it, i) => {
    origins[i * 3] = it.x;
    origins[i * 3 + 1] = it.y;
    origins[i * 3 + 2] = it.z;
  });
  geo.setAttribute('instOrigin', new THREE.InstancedBufferAttribute(origins, 3));

  const inst = new THREE.InstancedMesh(geo, mat, items.length);
  inst.castShadow = castShadow;
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const s = new THREE.Vector3();
  items.forEach((it, i) => {
    p.set(it.x, it.y, it.z);
    q.setFromEuler(e.set(it.tiltX, it.rotY, it.tiltZ));
    s.setScalar(it.scale);
    inst.setMatrixAt(i, m.compose(p, q, s));
  });
  inst.instanceMatrix.needsUpdate = true;
  return inst;
}

export default function Scatter() {
  // Semilla del mundo (F4 S4.1): posa el scatter sobre el MISMO campo de altura que el suelo y el avatar.
  const worldSeed = useWorldSeed(); // REACTIVO: re-hornea al llegar el WELCOME con la semilla real (D-worldSeed)
  const { grass, rocks, grassTint, rockTintTex, rockTintData, rockBaseRGB } = useMemo(() => {
    // Pasto: la brizna del claro + la fábrica de césped (color de estación + viento + fade).
    const grassGeo = new THREE.ConeGeometry(GRASS_GEO.radius, GRASS_GEO.height, GRASS_GEO.sides, 1, true).translate(
      0,
      GRASS_GEO.height / 2,
      0,
    );
    const { material: grassMat, setSeasonTint: grassTint } = createGrassMaterial({
      fadeStart: GRASS_FADE_START,
      fadeEnd: GRASS_FADE_END,
    });

    // Rocas: la MISMA especie `roca` del mundo (geometría única) + la fábrica de roca. El claro no siembra
    // variación de color de roca → color uniforme (dL=0) por la DataTexture, como el mundo.
    const roca = SPECIES.find((s) => s.id === 'roca')!;
    const rockItems = rockInstances(worldSeed);
    const w = Math.max(1, rockItems.length);
    const rockTintData = new Float32Array(w * 4);
    const rockTintTex = new THREE.DataTexture(rockTintData, w, 1, THREE.RGBAFormat, THREE.FloatType);
    rockTintTex.magFilter = THREE.NearestFilter;
    rockTintTex.minFilter = THREE.NearestFilter;
    const rockMat = createRockMaterial({
      tintTex: rockTintTex,
      tintW: w, // textura 1×w del claro (D151): tintH=1 → tintUV equivale al 1D de antes
      tintH: 1,
      fadeStart: ROCK_FADE_START,
      fadeEnd: ROCK_FADE_END,
    });

    return {
      grass: buildInstanced(grassGeo, grassMat, grassInstances(worldSeed), false), // sin sombra: cientos de briznas = ruido
      rocks: buildInstanced(roca.geometry(), rockMat, rockItems, true),
      grassTint,
      rockTintTex,
      rockTintData,
      rockBaseRGB: hexToRGB(roca.base),
    };
  }, [worldSeed]);

  // Estación: el pasto por la fórmula de la fábrica; la roca = piedra + suelo de estación (misma fórmula
  // del mundo), re-horneada solo cuando el suelo cambia algo perceptible (§7).
  const lastGround = useRef<[number, number, number]>([-1, -1, -1]);
  useFrame(() => {
    const t = currentSeasonTints();
    grassTint(t.grass);
    const g = t.ground;
    const lg = lastGround.current;
    if (
      Math.abs(g[0] - lg[0]) > GROUND_REBAKE_EPS ||
      Math.abs(g[1] - lg[1]) > GROUND_REBAKE_EPS ||
      Math.abs(g[2] - lg[2]) > GROUND_REBAKE_EPS
    ) {
      lg[0] = g[0];
      lg[1] = g[1];
      lg[2] = g[2];
      const gm = SEASON_STRENGTH.ground;
      for (let i = 0; i < rocks.count; i++) bakeRockTint(rockTintData, i, rockBaseRGB, g, gm, 0);
      rockTintTex.needsUpdate = true;
    }
  });

  useEffect(
    () => () => {
      grass.geometry.dispose();
      rocks.geometry.dispose();
      (grass.material as THREE.Material).dispose();
      (rocks.material as THREE.Material).dispose();
      rockTintTex.dispose();
      grass.dispose();
      rocks.dispose();
    },
    [grass, rocks, rockTintTex],
  );

  return (
    <>
      <primitive object={grass} />
      <primitive object={rocks} />
    </>
  );
}
