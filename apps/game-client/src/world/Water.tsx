'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { waterLevelAt, waterBaseLinearAt, LAKES, SHORE_AMP, type LakeDesc } from '@polyheim/terrain';
import { SEASON_STRENGTH } from '@polyheim/atmosphere';
import { useWorldSeed } from '../net/useNet';
import { tintBySeason, currentSeasonTints } from './seasonScene';
import { atmo } from './atmosphereRuntime';
import { createWaterMaterial } from './waterMaterial';
import { SPECIES } from './chunks/scatterSpecies';

/**
 * Water (S5 — REBUILD #2, clon del low-poly water de Unity) — la SUPERFICIE del agua. Renderiza UN cuerpo por
 * cada lago de `LAKES` (@polyheim/terrain). Cada uno es una malla REJILLA REGULAR (los «triángulos» del look
 * low-poly son los del grid; las olas Gerstner del material las inclinan y con `flatShading` cada faceta capta
 * la luz). La malla es SOLO geometría plana: el COLOR, la ORILLA y la ESPUMA se derivan del DEPTH-BUFFER dentro
 * de `waterMaterial.ts` (no de atributos por-vértice). El color respira BIOMA (`waterBaseAt`, distinto por lago)
 * + ESTACIÓN (superficie 'water', vía `composeSeasonTint` — patrón D117). Coord ABSOLUTA (D112). La generación
 * (nivel/cuenca) vive en `@polyheim/terrain` (`water.ts`, puro/determinista).
 */

/** Rejilla REGULAR (solo position + index) sobre el disco del lago (radio `rWater`), con margen para la orilla
 *  orgánica. `flatShading` deriva la normal por cara en el shader → look faceteado con las olas. */
function buildLakeGrid(rWater: number, seed: number, cx: number, cz: number): THREE.BufferGeometry {
  const R = rWater + SHORE_AMP + 4; // cubre la orilla orgánica (rWater ± warp) con margen
  const cell = 1.3; // m — ~5 vértices por longitud de ola corta → las olas se resuelven (∼4k tris, 1 draw call)
  const cols = Math.ceil((2 * R) / cell);
  const verts = cols + 1;
  const position = new Float32Array(verts * verts * 3);
  // ⭐ Color de agua del BIOMA por vértice (LINEAR, MEZCLADO por posición → degradado natural, sin cortes; ríos
  // que cruzan biomas, P4). Estático (el bioma no cambia); la ESTACIÓN la aplica el shader por-fragmento. Coord
  // de MUNDO del vértice = centro del lago + posición local (la malla se posa en `lake.cx/cz`).
  const aWaterBase = new Float32Array(verts * verts * 3);
  for (let j = 0; j < verts; j++) {
    for (let i = 0; i < verts; i++) {
      const vi = j * verts + i;
      const lx = -R + i * cell;
      const lz = -R + j * cell;
      position[vi * 3] = lx;
      position[vi * 3 + 1] = 0;
      position[vi * 3 + 2] = lz;
      waterBaseLinearAt(seed, cx + lx, cz + lz, aWaterBase, vi * 3);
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
  geo.setAttribute('aWaterBase', new THREE.BufferAttribute(aWaterBase, 3)); // color de bioma por vértice (LINEAR)
  geo.setIndex(idx);
  return geo;
}

/**
 * Rocas cosméticas DENTRO de un lago (S5 — showcase de la referencia low-poly): asoman sobre el agua y el
 * material (depth-buffer) las ENVUELVE CON ESPUMA automáticamente — la firma del asset. DETERMINISTAS
 * (posiciones fijas, sin RNG), SOLO-cliente y SIN colisión (decoración; si el nado D46 las necesita como
 * obstáculo, se promueven a la capa compartida). Pase OPACO (renderOrder 0) antes que el agua (renderOrder 1).
 * REUSAN la especie `roca` del mundo y RESPIRAN la estación como las rocas del mundo (superficie 'ground', D117).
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

function LakeRocks({ lake, seed }: { lake: LakeDesc; seed: number }) {
  const rockBase = useRef(new THREE.Color(SPECIES.find((s) => s.id === 'roca')!.base)).current;

  const mesh = useMemo(() => {
    const roca = SPECIES.find((s) => s.id === 'roca')!; // canto rodado facetado del mundo (base en y=0)
    const geo = roca.geometry();
    const mat = new THREE.MeshStandardMaterial({ color: roca.base, flatShading: true, roughness: 0.92, metalness: 0 });
    // Solo los spots con agua. La roca se ANCLA DESDE LA SUPERFICIE (no desde el lecho): su cima queda SIEMPRE
    // a `level + poke` sin importar la profundidad; el resto lo esconden el agua (depth-buffer) y el terreno.
    // Antes se anclaba al lecho + clamp de escala 3.4 → en spots hondos la roca se HUNDÍA y perdía el anillo de
    // espuma (bug). TOP = cima de la geometría `roca` (dodeca 0.5·0.7 + translate 0.34) por unidad de escala.
    const TOP = 0.68;
    const live = LAKE_ROCK_SPOTS.map(([lx, lz]) => {
      const wx = lake.cx + lx;
      const wz = lake.cz + lz;
      const w = waterLevelAt(seed, wx, wz);
      if (!w) return null;
      const poke = 0.5; // m que la CIMA asoma sobre la lámina (constante)
      const scale = Math.min(2.2, Math.max(1.3, (w.depth + poke) / TOP)); // tamaño creíble; la cima no depende de él
      const py = w.level + poke - TOP * scale; // ancla desde la superficie → cima en level+poke, base oculta
      return { wx, wz, py, scale, rotY: (lx * 0.7 + lz * 1.3) % Math.PI };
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
      p.set(r.wx, r.py, r.wz); // anclada desde la superficie (coord ABSOLUTA, D112)
      s.setScalar(r.scale);
      im.setMatrixAt(i, m.compose(p, q, s));
    });
    im.instanceMatrix.needsUpdate = true;
    return im;
  }, [seed, lake, rockBase]);

  // Respiran la ESTACIÓN igual que todo lo natural (D117): tinte 'ground' sobre el color base de la roca. Se
  // tiñe `mesh.material` (el material RENDERIZADO, consistente bajo StrictMode) — no un ref seteado en useMemo.
  useFrame(() => {
    tintBySeason(mesh.material as THREE.MeshStandardMaterial, rockBase, 'ground');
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

/** Un cuerpo de agua (superficie + rocas) para un lago. */
function WaterBody({ lake }: { lake: LakeDesc }) {
  const worldSeed = useWorldSeed(); // REACTIVO: re-hornea al llegar el WELCOME con la semilla real (D-worldSeed)
  // Reusables (sin alloc/frame).
  const sunDirVec = useRef(new THREE.Vector3()).current;
  const sunColVec = useRef(new THREE.Color()).current;
  const moonDirVec = useRef(new THREE.Vector3()).current;
  const moonColVec = useRef(new THREE.Color()).current;
  const seasonTintVec = useRef(new THREE.Color()).current; // tinte 'water' de la estación (LINEAR) por frame

  // `mesh`, `tick` y `setSeason` salen del MISMO `useMemo` → SIEMPRE consistentes: el material renderizado ES el
  // que se actualiza. (Antes se seteaban refs como efecto dentro del useMemo; bajo StrictMode el useMemo se invoca
  // 2× y las closures podían apuntar a un material que NO se renderiza → agua congelada / color pegado.)
  const body = useMemo(() => {
    const seed = worldSeed;
    const center = waterLevelAt(seed, lake.cx, lake.cz);
    const level = center ? center.level : 0;
    // Malla con color de agua del BIOMA POR VÉRTICE (mezclado por posición → degradado natural, sin cortes). El
    // color nace correcto desde el frame 1 (el atributo es estático); la estación la aplica el shader.
    const geo = buildLakeGrid(lake.rWater, seed, lake.cx, lake.cz);
    const { material, tick, setSeason, reflector } = createWaterMaterial(lake.rWater, lake.rRim);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(lake.cx, level, lake.cz);
    mesh.renderOrder = 1; // transparente: tras el terreno opaco
    mesh.userData.isWaterSurface = true; // ⭐ TODA superficie de agua se OCULTA del reflejo planar (evita el feedback
    //   del framebuffer que trababa al ver 2 lagos). El reflector solo excluye su propio mesh; esto excluye los demás.
    // ⭐ REFLEXIÓN PLANAR: el `.target` del reflector define el PLANO ESPEJO (su +Z local = normal). La malla está
    // en XZ sin rotar (normal +Y); rotar el target −90° en X pone su +Z → +Y mundo. Como HIJO del mesh, hereda la
    // posición al nivel del lago → plano espejo en y=level. Patrón oficial `plane.add(reflector.target)`.
    reflector.target.rotation.x = -Math.PI / 2;
    mesh.add(reflector.target);
    return { mesh, tick, setSeason, reflector };
  }, [worldSeed, lake]);

  useFrame(() => {
    // La ANIMACIÓN (olas/espuma) la mueve el nodo `time` del renderer DENTRO del material — no depende de este
    // useFrame. Aquí se refresca el SOL REAL de la atmósfera (el MISMO que ilumina el mundo) → el agua respira la
    // HORA como el terreno (color/intensidad del sol + elevación de la luna), en vez de un día/noche binario.
    const p = atmo.current;
    sunDirVec.set(p.sunDir[0], p.sunDir[1], p.sunDir[2]);
    sunColVec.setRGB(p.sunColor[0], p.sunColor[1], p.sunColor[2], THREE.SRGBColorSpace);
    // La LUNA real: su elevación varía el brillo nocturno con la hora, y su dirección+color dan su REFLEJO en el lago.
    moonDirVec.set(p.moonDir[0], p.moonDir[1], p.moonDir[2]);
    moonColVec.setRGB(p.moonColor[0], p.moonColor[1], p.moonColor[2], THREE.SRGBColorSpace);
    body.tick(sunDirVec, p.sunIntensity, sunColVec, moonDirVec, moonColVec, p.moonIntensity);
    // Estación 'water' → el shader la mezcla por-fragmento sobre el color de bioma por-vértice (D117). LINEAR:
    // `setRGB(SRGB)` deja el color en el espacio de trabajo lineal (igual que `composeSeasonTint`), que es lo que
    // consume el nodo. La MEZCLA por bioma la trae el atributo; la estación solo la desplaza globalmente.
    const t = currentSeasonTints().water;
    seasonTintVec.setRGB(t[0], t[1], t[2], THREE.SRGBColorSpace);
    body.setSeason(seasonTintVec, SEASON_STRENGTH.water);
  });

  useEffect(
    () => () => {
      body.mesh.geometry.dispose();
      (body.mesh.material as THREE.Material).dispose();
      body.reflector.dispose(); // libera los render targets del reflector
    },
    [body],
  );

  return (
    <>
      <primitive object={body.mesh} />
      <LakeRocks lake={lake} seed={worldSeed} />
    </>
  );
}

export default function Water() {
  // Un cuerpo por lago (hoy 2, en biomas distintos → color de agua distinto, D117). Cuando lleguen los ríos
  // (P4) esto crecerá con las masas de agua procedurales.
  return (
    <>
      {LAKES.map((lake, i) => (
        <WaterBody key={i} lake={lake} />
      ))}
    </>
  );
}
