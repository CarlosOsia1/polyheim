import * as THREE from 'three';

/**
 * Geometría de árbol low-poly (S4.2-H4) — el problema: un árbol de UNA sola primitiva (cono) "no parece
 * árbol". La solución: TRONCO + copa apilada, pero MERGEADO en UNA BufferGeometry para que cada especie
 * siga siendo 1 InstancedMesh (1 draw call, §7). `BufferGeometryUtils` no está en el repo → merge MANUAL
 * (concatena position/normal/index de cada parte con su offset). Se añade un atributo por vértice
 * `isFoliage` (1 copa, 0 tronco) para que el material pinte el tronco marrón y la copa con el tinte por
 * instancia. Toda parte se hornea con la BASE en y=0 (`translate`): el fade del LOD encoge el árbol hacia
 * su origen local = su pie sobre el terreno.
 */

export type TreePart = { geo: THREE.BufferGeometry; foliage: boolean };

/**
 * Mergea las partes en una sola geometría indexada con `isFoliage`. Maneja partes INDEXADAS (Cone/
 * Cylinder en r184) y NO indexadas (Icosaedro/Dodecaedro): la salida siempre es indexada (a las no
 * indexadas se les sintetiza un índice secuencial). Conserva normales (para sombras/fallback).
 */
export function mergeParts(parts: TreePart[]): THREE.BufferGeometry {
  const prepared = parts.map(({ geo, foliage }) => {
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();
    const position = geo.getAttribute('position') as THREE.BufferAttribute;
    const normal = geo.getAttribute('normal') as THREE.BufferAttribute;
    const index = geo.getIndex();
    return { position, normal, index, vertexCount: position.count, indexCount: index ? index.count : position.count, foliage };
  });

  let totalVerts = 0;
  let totalIndices = 0;
  for (const p of prepared) {
    totalVerts += p.vertexCount;
    totalIndices += p.indexCount;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const isFoliage = new Float32Array(totalVerts);
  const indices = totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);

  let vBase = 0;
  let iBase = 0;
  for (const p of prepared) {
    positions.set(p.position.array as ArrayLike<number>, vBase * 3);
    normals.set(p.normal.array as ArrayLike<number>, vBase * 3);
    isFoliage.fill(p.foliage ? 1 : 0, vBase, vBase + p.vertexCount);

    if (p.index) {
      const src = p.index.array;
      for (let k = 0; k < p.indexCount; k++) indices[iBase + k] = src[k]! + vBase;
    } else {
      for (let k = 0; k < p.indexCount; k++) indices[iBase + k] = vBase + k;
    }
    vBase += p.vertexCount;
    iBase += p.indexCount;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('isFoliage', new THREE.BufferAttribute(isFoliage, 1));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  merged.computeBoundingSphere();
  return merged;
}

/** Tronco: cilindro SIN tapas (openEnded: la base va en tierra y la copa lo tapa → mitad de triángulos). */
export const trunk = (rTop: number, rBot: number, h: number, sides: number): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(rTop, rBot, h, sides, 1, true).translate(0, h / 2, 0);

/** Cono CENTRADO en y=centerY (como los pinos del claro: `.translate(0, centerY, 0)`). Copa apilada. */
export const coneCenter = (r: number, h: number, sides: number, centerY: number): THREE.BufferGeometry =>
  new THREE.ConeGeometry(r, h, sides).translate(0, centerY, 0);

/** Blob redondeado (copa esférica low-poly), centrado en y=centerY. */
export const blobAt = (r: number, scaleXZ: number, scaleY: number, centerY: number): THREE.BufferGeometry =>
  new THREE.IcosahedronGeometry(r, 0).scale(scaleXZ, scaleY, scaleXZ).translate(0, centerY, 0);
