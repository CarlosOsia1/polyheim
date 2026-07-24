'use client';

import { useMemo, useRef } from 'react';
import type { MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { AvatarParts } from './avatarMotion';
import { BLADE_BASE_Y, BLADE_TIP_Y } from './avatarCombat';

/**
 * SwordTrail (F2·A, D155) — la ESTELA del slash: una cinta que sigue el FILO del arma durante el swing
 * y se desvanece, como el arco de la referencia de Carlos. Es lo que hace que el corte se lea como un
 * espadazo y no como una cachetada. 100% cliente, cosmético.
 *
 * Cómo: cada frame, si el arma está visible (hay acción), muestrea las posiciones de MUNDO de la guarda
 * (BASE) y la punta (TIP) del filo; solo AÑADE muestra si la punta se movió rápido (> MIN_STEP) → traza
 * únicamente en el tramo RÁPIDO del golpe (no en el windup lento). Construye una tira de triángulos entre
 * la línea-guarda y la línea-punta; el color se atenúa de la muestra más vieja (invisible) a la más nueva
 * (brillante) y, con blending ADITIVO, la cola se desvanece sola. Al terminar el golpe, la cinta se
 * encoge muestra a muestra hasta desaparecer. Se renderiza en el ESPACIO DE MUNDO (raíz de escena).
 *
 * Placeholder: color/ancho/vida son BASE, a afinar con los OJOS de Carlos (D120/D101 VFX contenidos).
 */

const MAX = 16; // muestras (guarda,punta) del búfer → largo máx. de la estela
const MIN_STEP = 0.06; // m: la punta debe moverse esto entre muestras para trazar (gate del swing rápido)
const COLOR = new THREE.Color(0.35, 0.62, 1.0); // azul-frío (referencia de Carlos); afinar al gamut

export default function SwordTrail({ partsRef }: { partsRef: MutableRefObject<AvatarParts> }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const geom = useMemo(() => new THREE.BufferGeometry(), []);
  const positions = useMemo(() => new Float32Array(MAX * 2 * 3), []); // 2 vértices (guarda,punta) por muestra
  const colors = useMemo(() => new Float32Array(MAX * 2 * 3), []);
  const indices = useMemo(() => {
    const idx: number[] = [];
    for (let i = 0; i < MAX - 1; i++) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      idx.push(a, b, c, b, d, c); // dos triángulos por segmento (doble cara: winding indiferente)
    }
    return new Uint16Array(idx);
  }, []);
  // Búferes de muestras en MUNDO (refs rotadas con shift/push; count = usadas). Preasignados (§7).
  const tips = useMemo(() => Array.from({ length: MAX }, () => new THREE.Vector3()), []);
  const bases = useMemo(() => Array.from({ length: MAX }, () => new THREE.Vector3()), []);
  const count = useRef(0);
  const lastTip = useRef(new THREE.Vector3());
  const seeded = useRef(false);
  const tmpTip = useMemo(() => new THREE.Vector3(), []);
  const tmpBase = useMemo(() => new THREE.Vector3(), []);

  // Enlaza los atributos una sola vez.
  useMemo(() => {
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.setIndex(new THREE.BufferAttribute(indices, 1));
    geom.setDrawRange(0, 0);
  }, [geom, positions, colors, indices]);

  useFrame(() => {
    const weapon = partsRef.current.weapon;
    let added = false;
    // Durante la CARGA (D159) el arma está visible pero la subida al windup es un ALZADO, no un espadazo:
    // no se traza estela (si no, la carga dejaría un arco falso). Solo trazan los swings comprometidos.
    if (weapon && weapon.visible && !partsRef.current.charging) {
      weapon.updateWorldMatrix(true, false); // fuerza el mundo actual (Player ya fijó la orientación este frame)
      tmpTip.set(0, BLADE_TIP_Y, 0).applyMatrix4(weapon.matrixWorld);
      tmpBase.set(0, BLADE_BASE_Y, 0).applyMatrix4(weapon.matrixWorld);
      if (!seeded.current || tmpTip.distanceTo(lastTip.current) > MIN_STEP) {
        if (count.current >= MAX) {
          const t0 = tips.shift()!;
          const b0 = bases.shift()!;
          tips.push(t0);
          bases.push(b0); // recicla el vector más viejo al final
          count.current = MAX - 1;
        }
        tips[count.current]!.copy(tmpTip);
        bases[count.current]!.copy(tmpBase);
        count.current++;
        lastTip.current.copy(tmpTip);
        seeded.current = true;
        added = true;
      }
    } else {
      seeded.current = false; // el próximo golpe empieza limpio
    }
    // Envejecer: si este frame no se trazó (windup lento, recovery o sin acción), soltar la muestra más
    // vieja → la estela se encoge y desaparece.
    if (!added && count.current > 0) {
      const t0 = tips.shift()!;
      const b0 = bases.shift()!;
      tips.push(t0);
      bases.push(b0);
      count.current--;
    }

    const n = count.current;
    for (let i = 0; i < n; i++) {
      const b = bases[i]!;
      const t = tips[i]!;
      const bo = i * 6;
      const to = i * 6 + 3;
      positions[bo] = b.x;
      positions[bo + 1] = b.y;
      positions[bo + 2] = b.z;
      positions[to] = t.x;
      positions[to + 1] = t.y;
      positions[to + 2] = t.z;
      const a = n > 1 ? i / (n - 1) : 1; // 0 = más vieja (oscura ≈ invisible en aditivo) → 1 = más nueva (brillante)
      const r = COLOR.r * a;
      const g = COLOR.g * a;
      const bl = COLOR.b * a;
      colors[bo] = r;
      colors[bo + 1] = g;
      colors[bo + 2] = bl;
      colors[to] = r;
      colors[to + 1] = g;
      colors[to + 2] = bl;
    }
    (geom.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (geom.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    geom.setDrawRange(0, n >= 2 ? (n - 1) * 6 : 0);
    if (meshRef.current) meshRef.current.visible = n >= 2;
  });

  return (
    <mesh ref={meshRef} geometry={geom} frustumCulled={false} visible={false}>
      <meshBasicMaterial
        vertexColors
        transparent
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        side={THREE.DoubleSide}
        toneMapped={false}
      />
    </mesh>
  );
}
