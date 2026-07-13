'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { waterLevelAt, surfaceHeightAt, waterBaseAt, LAKE_TEST, SHORE_AMP } from '@polyheim/terrain';
import { sunDirFor } from '@polyheim/atmosphere';
import { getNetClient } from '../net/useNet';
import { composeSeasonTint, tintBySeason } from './seasonScene';
import { worldClock } from './worldClockRuntime';
import { createWaterMaterial } from './waterMaterial';
import { SPECIES } from './chunks/scatterSpecies';

/**
 * Water (S5 — REBUILD #2, clon del low-poly water de Unity) — la SUPERFICIE del agua. Malla REJILLA REGULAR
 * (los «triángulos» del look low-poly son los del grid; las olas Gerstner del material las inclinan y con
 * `flatShading` cada faceta capta la luz distinto). La malla es SOLO geometría plana: el COLOR, la ORILLA y la
 * ESPUMA se derivan del DEPTH-BUFFER dentro de `waterMaterial.ts` (NO de atributos por-vértice); el único
 * parámetro geométrico que recibe el material es el backstop radial (rRim). El color respira BIOMA (`waterBaseAt`)
 * + ESTACIÓN (superficie 'water', vía `composeSeasonTint` — el patrón D117 compartido con suelo/follaje/pasto).
 * Coord ABSOLUTA (D112). La generación (nivel/cuenca) vive en `@polyheim/terrain` (`water.ts`, puro/determinista).
 */

/** Rejilla REGULAR (solo position + index) sobre el disco del lago, con margen para cubrir la orilla orgánica.
 *  `flatShading` deriva la normal por cara en el shader → look faceteado con las olas Gerstner. Sin atributos
 *  por-vértice: el color/orilla/espuma salen del depth-buffer (el terreno REAL), no de datos horneados aquí. */
function buildLakeGrid(): THREE.BufferGeometry {
  const R = LAKE_TEST.rWater + SHORE_AMP + 4; // cubre la orilla orgánica (rWater ± warp) con margen
  const cell = 1.3; // m — ~5 vértices por longitud de ola corta → las olas se resuelven (∼4k tris, 1 draw call)
  const cols = Math.ceil((2 * R) / cell);
  const verts = cols + 1;
  const position = new Float32Array(verts * verts * 3);
  for (let j = 0; j < verts; j++) {
    for (let i = 0; i < verts; i++) {
      const vi = j * verts + i;
      position[vi * 3] = -R + i * cell;
      position[vi * 3 + 1] = 0;
      position[vi * 3 + 2] = -R + j * cell;
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < cols; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * verts + i;
      const b = j * verts + i + 1;
      const c = (j + 1) * verts + i;
      const d = (j + 1) * verts + i + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geo.setIndex(idx);
  return geo;
}

/**
 * Rocas cosméticas DENTRO del lago-test (S5 — showcase de la referencia low-poly): asoman sobre el agua y el
 * material del agua (depth-buffer) las ENVUELVE CON ESPUMA automáticamente — la firma del asset de Unity. Son
 * DETERMINISTAS (posiciones fijas, sin RNG), SOLO-cliente y SIN colisión (decoración del lago de prueba; si el
 * nado D46 las necesita como obstáculo, se promueven a la capa compartida después). Se dibujan en el pase OPACO
 * (renderOrder 0, por defecto) antes que el agua (renderOrder 1) → el agua lee su profundidad para el foam.
 * REUSAN la especie `roca` del mundo (geometría + color base) y RESPIRAN la estación como las rocas del mundo
 * (superficie 'ground'; en este repo las rocas NO toman color de bioma — solo suelo/follaje/pasto/agua lo hacen).
 */
const LAKE_ROCK_SPOTS: readonly [number, number][] = [
  [-13, 5],
  [15, 7],
  [6, -15],
  [-7, -13],
  [17, -3],
  [-16, -7],
  [3, 12],
  [11, 11],
];

function LakeRocks({ seed }: { seed: number }) {
  // Color base de la especie `roca` (misma que el mundo). Reusable (sin alloc/frame).
  const rockBase = useRef(new THREE.Color(SPECIES.find((s) => s.id === 'roca')!.base)).current;
  const matRef = useRef<THREE.MeshStandardMaterial | null>(null);

  const mesh = useMemo(() => {
    const roca = SPECIES.find((s) => s.id === 'roca')!; // canto rodado facetado del mundo (base en y=0)
    const geo = roca.geometry();
    const mat = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.92, metalness: 0 });
    matRef.current = mat;
    // Solo los spots con agua; cada roca se asienta en el LECHO y se escala para asomar ~poke m sobre el nivel.
    const live = LAKE_ROCK_SPOTS.map(([lx, lz]) => {
      const wx = LAKE_TEST.cx + lx;
      const wz = LAKE_TEST.cz + lz;
      const w = waterLevelAt(seed, wx, wz);
      if (!w) return null;
      const poke = 0.55; // m que asoma sobre la lámina
      const scale = Math.min(3.4, Math.max(1.3, (w.depth + poke) / 0.7));
      return { wx, wz, bed: surfaceHeightAt(seed, wx, wz), scale, rotY: (lx * 0.7 + lz * 1.3) % Math.PI };
    }).filter((s): s is NonNullable<typeof s> => s !== null);
    const im = new THREE.InstancedMesh(geo, mat, live.length);
    im.castShadow = true;
    im.receiveShadow = true;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    live.forEach((r, i) => {
      e.set(0, r.rotY, 0);
      q.setFromEuler(e);
      p.set(r.wx, r.bed, r.wz); // base sobre el lecho del lago (coord ABSOLUTA, D112)
      s.setScalar(r.scale);
      im.setMatrixAt(i, m.compose(p, q, s));
    });
    im.instanceMatrix.needsUpdate = true;
    return im;
  }, [seed, rockBase]);

  // Respiran la ESTACIÓN igual que todo lo natural (D117): tinte 'ground' sobre el color base de la roca. Una
  // línea, el mismo helper que el agua/suelo/follaje — el patrón vivo que los props futuros copian.
  useFrame(() => {
    if (matRef.current) tintBySeason(matRef.current, rockBase, 'ground');
  });

  useEffect(
    () => () => {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      mesh.dispose();
    },
    [mesh],
  );

  return <primitive object={mesh} />;
}

export default function Water() {
  const worldSeed = useRef(getNetClient()).current.worldSeed;
  const tickRef = useRef<(t: number, sunDir?: THREE.Vector3, sunInt?: number) => void>(() => {});
  const setColorRef = useRef<(c: THREE.Color) => void>(() => {});
  // Reusables (sin alloc/frame).
  const waterBase = useRef(new THREE.Color()).current;
  const outColor = useRef(new THREE.Color()).current;
  const sunDirVec = useRef(new THREE.Vector3()).current;

  const water = useMemo(() => {
    const seed = worldSeed;
    // Color BASE del agua por BIOMA del lago (family-only, D117; la estación lo desplaza por frame, abajo).
    waterBase.set(waterBaseAt(seed, LAKE_TEST.cx, LAKE_TEST.cz));

    const center = waterLevelAt(seed, LAKE_TEST.cx, LAKE_TEST.cz);
    const level = center ? center.level : 0;

    const geo = buildLakeGrid();
    // La ORILLA la define el terreno vía depth-buffer (en el material); a `createWaterMaterial` solo se le pasa
    // el radio del BACKSTOP radial (rRim) que impide agua flotante en las esquinas del grid, fuera de la cuenca.
    const { material, tick, setWaterColor } = createWaterMaterial(LAKE_TEST.rRim);
    tickRef.current = tick;
    setColorRef.current = setWaterColor;
    const waterMesh = new THREE.Mesh(geo, material);
    waterMesh.position.set(LAKE_TEST.cx, level, LAKE_TEST.cz);
    waterMesh.renderOrder = 1; // transparente: tras el terreno opaco
    return waterMesh;
  }, [worldSeed, waterBase]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    // Sol del reloj del mundo → el glint por-faceta y el Fresnel encienden de día, se apagan de noche.
    const d = sunDirFor(worldClock.tod);
    sunDirVec.set(d[0], d[1], d[2]);
    const sunInt = Math.max(0, Math.min(1, d[1])); // intensidad ≈ elevación del sol (0 de noche)
    tickRef.current(t, sunDirVec, sunInt);
    // Color = base del bioma mezclada hacia el tinte de estación 'water' (patrón D117 compartido, `composeSeasonTint`).
    composeSeasonTint(waterBase, 'water', outColor);
    setColorRef.current(outColor);
  });

  useEffect(
    () => () => {
      water.geometry.dispose();
      (water.material as THREE.Material).dispose();
    },
    [water],
  );

  return (
    <>
      <primitive object={water} />
      <LakeRocks seed={worldSeed} />
    </>
  );
}
