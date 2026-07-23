'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { riverNet } from '@polyheim/terrain';
import { useWorldSeed } from '../net/useNet';

/**
 * RiverLines (D126.7, regla D114 — pedido de Carlos: «para eso estaba la generación de líneas») — overlay DEV
 * de VERIFICACIÓN: dibuja las polilíneas REALES de `riverNet` (las MISMAS de las que salen los valles y el
 * agua) FLOTANDO apenas sobre la LÁMINA (`ch.wlevel`, D126.9): antes iban a la cota de referencia (terreno
 * natural PRE-tallado) y quedaban metros en el aire sobre el valle ya cavado — reporte de Carlos. NO es un
 * «modo» (D126.2b): la generación corre SIEMPRE completa; esto solo muestra/oculta líneas. Toggle: tecla `l`.
 * Coloreadas por ancho (arroyo teal → río tronco claro). Solo-cliente, DEV. Coord ABSOLUTA (D112).
 */

const LIFT = 0.3; // m — sube la línea de `ch.wlevel` (la lámina) → visible flotando justo sobre el agua
const COL_CREEK = new THREE.Color('#46e0c8');
const COL_RIVER = new THREE.Color('#eafdff');
const EMPTY_GEO = new THREE.BufferGeometry();

function buildLines(seed: number): THREE.BufferGeometry {
  const net = riverNet(seed);
  const pos: number[] = [];
  const col: number[] = [];
  const tmp = new THREE.Color();
  const colorAt = (half: number): void => {
    tmp.copy(COL_CREEK).lerp(COL_RIVER, Math.min(1, half / 16));
    col.push(tmp.r, tmp.g, tmp.b);
  };
  for (const ch of net.chains) {
    const k = ch.xs.length;
    for (let i = 0; i < k - 1; i++) {
      pos.push(ch.xs[i]!, ch.wlevel[i]! + LIFT, ch.zs[i]!, ch.xs[i + 1]!, ch.wlevel[i + 1]! + LIFT, ch.zs[i + 1]!);
      colorAt(ch.half[i]!);
      colorAt(ch.half[i + 1]!);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  return geo;
}

export default function RiverLines() {
  const worldSeed = useWorldSeed();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'l' || e.key === 'L') setVisible((v) => !v);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Solo se computan las líneas cuando se muestran (ocultas no cuesta nada).
  const geo = useMemo(() => (visible ? buildLines(worldSeed) : EMPTY_GEO), [visible, worldSeed]);
  useEffect(
    () => () => {
      if (geo !== EMPTY_GEO) geo.dispose();
    },
    [geo],
  );

  // depthTest:true → DRAPED: una línea pegada al suelo se ve hugging; una que flotara asomaría sobre las lomas.
  const mat = useRef(
    new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 1, depthTest: true, depthWrite: false }),
  ).current;
  useEffect(() => () => mat.dispose(), [mat]);

  if (!visible) return null;
  return <lineSegments geometry={geo} material={mat} renderOrder={4} />;
}
