'use client';

import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import { atmo } from './atmosphereRuntime';

/**
 * SunMoon (S0.7 v2) — disco de SOL y LUNA visibles que cruzan el cielo con la hora,
 * + un HALO propio del sol (resplandor suave) que reemplaza al bloom de pantalla
 * (Carlos no quiere bloom). El halo brilla un poco más al amanecer/atardecer.
 *
 * OCLUSIÓN POR EL TERRENO (fix del LOD, F4): son cuerpos de cielo (infinito), así que se pintan como
 * FONDO — `depthTest=false` + `renderOrder` NEGATIVO → van ANTES que el terreno en la pasada opaca, y
 * este los cubre siempre. Se hace por ORDEN, no por profundidad: con el `far` a kilómetros, el disco a
 * `DIST` quedaba MÁS CERCA que las montañas lejanas y se pintaba delante (bug que reportó Carlos). El
 * halo, aditivo, se saca de la pasada transparente (`transparent=false`) — si no, three lo dibuja
 * DESPUÉS del terreno y su resplandor se sumaba por delante de las montañas.
 */

const DIST = 165; // el radio ya no decide la oclusión (la decide el renderOrder); solo la posición en pantalla
const SKY_RENDER_ORDER = -0.6; // discos: tras el domo (-1), antes del terreno (0)
const HALO_RENDER_ORDER = -0.5; // el halo va sobre los discos, aún antes del terreno

function makeBody(radius: number): THREE.Mesh {
  const geo = new THREE.SphereGeometry(radius, 24, 16);
  const mat = new MeshBasicNodeMaterial();
  mat.fog = false;
  mat.depthWrite = false;
  mat.depthTest = false; // no compite en profundidad con el terreno lejano; el orden lo pone detrás
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = SKY_RENDER_ORDER;
  mesh.userData.hideFromReflection = true; // ⭐ S7 (D123): el agua refleja el CIELO pero NO el sol/luna → se ocultan del reflector
  return mesh;
}

/** Textura radial suave (blanco al centro → transparente) para el halo. */
function makeGlowTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(255,255,255,0.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function SunMoon() {
  const camera = useThree((s) => s.camera);
  const sun = useMemo(() => makeBody(3.6), []);
  const moon = useMemo(() => makeBody(3.6), []);
  const halo = useMemo(() => {
    const mat = new MeshBasicNodeMaterial();
    mat.map = makeGlowTexture();
    // transparent=false → el resplandor aditivo se pinta en la pasada OPACA (antes del terreno), no en la
    // transparente (que three dibuja al final, por delante de todo). El blending aditivo sigue aplicando.
    mat.transparent = false;
    mat.depthWrite = false;
    mat.depthTest = false;
    mat.fog = false;
    mat.blending = THREE.AdditiveBlending;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    m.frustumCulled = false;
    m.renderOrder = HALO_RENDER_ORDER;
    m.userData.hideFromReflection = true; // ⭐ S7 (D123): el halo aditivo del sol NO va al reflejo (era el overdraw que trababa)
    return m;
  }, []);

  useFrame(() => {
    const p = atmo.current;
    const c = camera.position;

    const smat = sun.material as MeshBasicNodeMaterial;
    smat.color.setRGB(p.sunColor[0], p.sunColor[1], p.sunColor[2], THREE.SRGBColorSpace);
    sun.position.set(c.x + p.sunDir[0] * DIST, c.y + p.sunDir[1] * DIST, c.z + p.sunDir[2] * DIST);
    sun.visible = p.sunIntensity > 0.02 && p.sunDir[1] > -0.08;

    // halo del sol: resplandor aditivo, más fuerte al amanecer/atardecer (proxy: bloom)
    const glowK = 0.18 + p.bloom * 0.38;
    const hmat = halo.material as MeshBasicNodeMaterial;
    hmat.color.setRGB(p.sunColor[0] * glowK, p.sunColor[1] * glowK, p.sunColor[2] * glowK, THREE.SRGBColorSpace);
    halo.position.copy(sun.position);
    halo.lookAt(c);
    halo.scale.setScalar(34);
    halo.visible = sun.visible;

    const mmat = moon.material as MeshBasicNodeMaterial;
    mmat.color.setRGB(p.moonColor[0], p.moonColor[1], p.moonColor[2], THREE.SRGBColorSpace);
    moon.position.set(c.x + p.moonDir[0] * DIST, c.y + p.moonDir[1] * DIST, c.z + p.moonDir[2] * DIST);
    moon.visible = p.moonIntensity > 0.02 && p.moonDir[1] > -0.08;
  });

  useEffect(
    () => () => {
      for (const m of [sun, moon, halo]) {
        m.geometry.dispose();
        const mt = m.material as MeshBasicNodeMaterial & { map?: THREE.Texture | null };
        mt.map?.dispose();
        mt.dispose();
      }
    },
    [sun, moon, halo],
  );

  return (
    <>
      <primitive object={sun} />
      <primitive object={halo} />
      <primitive object={moon} />
    </>
  );
}
