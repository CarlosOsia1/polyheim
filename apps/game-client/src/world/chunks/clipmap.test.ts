/**
 * Clipmap LOD (S4.2, estilo Distant Horizons) — el contrato de correctitud del streaming de terreno:
 *  · PARTICIÓN EXACTA: cada punto cae en 1 y solo 1 hoja (sin hueco → no se ve el cielo; sin solape →
 *    no hay z-fighting). Es la garantía que reemplaza al "anillo de chunks" por una cobertura infinita.
 *  · DETERMINISTA: misma posición ⇒ mismas hojas (render estable, sin parpadeo espurio).
 *  · PRESUPUESTO (§7): el nº de tiles (draw calls de terreno) cabe holgado bajo 150 en todos los presets.
 *  · LOD por distancia: fino bajo el jugador, grueso a lo lejos (el "trade detalle por alcance" de DH).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  collectLeaves,
  DEFAULT_CLIPMAP,
  VIEW_DISTANCE_LEVELS,
  viewDistanceOf,
  resolutionForLevel,
  type ClipmapConfig,
  type ClipmapLeaf,
} from './clipmap';

const cfg = DEFAULT_CLIPMAP;
const POSITIONS: [number, number][] = [
  [0, 0],
  [137.4, -88.9],
  [2048, 2048],
  [4095, 10],
  [-1500, 900],
  [1000, -3000],
  [50000.3, -9999.7], // lejos del origen: el clipmap es un campo infinito, no un anillo centrado en (0,0)
];

/** Lado (m) de un tile de un nivel. */
const sizeOf = (level: number): number => cfg.baseTile * 2 ** level;
/** Hoja que CONTIENE (x,z) — semi-abierto [origen, origen+lado). */
function leafAt(leaves: ClipmapLeaf[], x: number, z: number): ClipmapLeaf | null {
  for (const l of leaves) {
    const s = sizeOf(l.level);
    const ox = l.tx * s;
    const oz = l.tz * s;
    if (x >= ox && x < ox + s && z >= oz && z < oz + s) return l;
  }
  return null;
}

test('partición exacta: cada punto del root central cae en 1 y solo 1 hoja (sin hueco ni solape)', () => {
  for (const [px, pz] of POSITIONS) {
    const S = cfg.baseTile * 2 ** cfg.maxLevel;
    const rtx = Math.floor(px / S);
    const rtz = Math.floor(pz / S);
    const leaves = collectLeaves(px, pz, cfg);
    for (let i = 1; i < 32; i++) {
      for (let j = 1; j < 32; j++) {
        // Offsets fraccionarios: evitan caer justo en un borde (ambigüedad semi-abierta).
        const sx = rtx * S + ((i + 0.37) / 32) * S;
        const sz = rtz * S + ((j + 0.51) / 32) * S;
        let hits = 0;
        for (const l of leaves) {
          const s = sizeOf(l.level);
          const ox = l.tx * s;
          const oz = l.tz * s;
          if (sx >= ox && sx < ox + s && sz >= oz && sz < oz + s) hits++;
        }
        assert.equal(hits, 1, `(${px},${pz}) punto (${sx.toFixed(1)},${sz.toFixed(1)}): ${hits} hojas (≠1)`);
      }
    }
  }
});

test('sin solape: ningún par de hojas se intersecta con área positiva', () => {
  const leaves = collectLeaves(137.4, -88.9, cfg);
  for (let a = 0; a < leaves.length; a++) {
    for (let b = a + 1; b < leaves.length; b++) {
      const la = leaves[a]!;
      const lb = leaves[b]!;
      const sa = sizeOf(la.level);
      const sb = sizeOf(lb.level);
      const ax = la.tx * sa;
      const az = la.tz * sa;
      const bx = lb.tx * sb;
      const bz = lb.tz * sb;
      const overlap = ax < bx + sb && bx < ax + sa && az < bz + sb && bz < az + sa;
      assert.ok(!overlap, `solape entre L${la.level}(${la.tx},${la.tz}) y L${lb.level}(${lb.tx},${lb.tz})`);
    }
  }
});

test('determinista: misma posición ⇒ mismas hojas', () => {
  for (const [px, pz] of POSITIONS) {
    assert.deepEqual(collectLeaves(px, pz, cfg), collectLeaves(px, pz, cfg));
  }
});

test('presupuesto §7: nº de tiles ≤ 130 en TODOS los presets de distancia (draw calls holgados < 150)', () => {
  for (const maxLevel of Object.values(VIEW_DISTANCE_LEVELS)) {
    const c: ClipmapConfig = { ...cfg, maxLevel };
    for (const [px, pz] of POSITIONS) {
      const n = collectLeaves(px, pz, c).length;
      assert.ok(n <= 130, `maxLevel=${maxLevel} en (${px},${pz}): ${n} tiles (> 130)`);
    }
  }
});

test('LOD por distancia: fino (L0) bajo el jugador, grueso a lo lejos', () => {
  const px = 137.4;
  const pz = -88.9;
  const leaves = collectLeaves(px, pz, cfg);
  const under = leafAt(leaves, px, pz);
  assert.ok(under && under.level === 0, 'el jugador debe pisar el nivel más fino (L0)');
  // A ~1.5 km, dentro de la visión de 4 km, el terreno es de un nivel grueso (triángulos grandes).
  const far = leafAt(leaves, px + 1500, pz + 1500);
  assert.ok(far && far.level >= 2, `lejos debería ser grueso (fue L${far?.level ?? 'null'})`);
});

test('distancia de visión crece con maxLevel; resolución satura al último nivel', () => {
  assert.equal(viewDistanceOf({ ...cfg, maxLevel: 5 }), 64 * 2 ** 5);
  assert.ok(viewDistanceOf({ ...cfg, maxLevel: 7 }) > viewDistanceOf({ ...cfg, maxLevel: 6 }));
  // Un nivel más allá de la tabla usa la última resolución (no rompe).
  assert.equal(resolutionForLevel(cfg, 99), cfg.resolution[cfg.resolution.length - 1]);
});
