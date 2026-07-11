/**
 * Mallado de chunk (S4.1-H2): determinismo bit a bit, conteos correctos, CONTINUIDAD entre chunks
 * vecinos (el borde compartido casa exacto — es un campo global), faldas por debajo del perímetro, y
 * claro-origen plano. Los índices deben referenciar vértices válidos.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { CHUNK_SIZE, SOIL_BASES } from '@polyheim/terrain';
import { hexToRGB, srgbToLinear } from '@polyheim/atmosphere';
import { buildChunkGeometry, DEFAULT_SKIRT_DEPTH } from './chunkGeometry';

const SEED = 1337;

test('buildChunkGeometry: determinista (mismos args ⇒ mismos arrays)', () => {
  const a = buildChunkGeometry(SEED, 2, -3, 16);
  const b = buildChunkGeometry(SEED, 2, -3, 16);
  assert.deepEqual(a.positions, b.positions);
  assert.deepEqual(a.colors, b.colors);
  assert.deepEqual(a.indices, b.indices);
});

test('color de suelo (S4.2-H3): 1 por vértice, en [0,1], y la falda hereda el color de su grilla', () => {
  const N = 16;
  const m = buildChunkGeometry(SEED, 3, -2, N);
  assert.equal(m.colors.length, m.vertexCount * 3);
  for (let i = 0; i < m.colors.length; i++) {
    const c = m.colors[i]!;
    assert.ok(c >= 0 && c <= 1, `color fuera de [0,1] en ${i}: ${c}`);
  }
  // El primer vértice de falda (índice gridVertexCount) hereda el color de grid(0,0).
  const g = 0;
  const s = m.gridVertexCount;
  for (let k = 0; k < 3; k++) assert.equal(m.colors[s * 3 + k], m.colors[g * 3 + k], `falda no heredó color ${k}`);
});

test('el CLARO conserva su verde: el vértice world (0,0) tiene el color base templado', () => {
  const m = buildChunkGeometry(SEED, 0, 0, 16); // grid(0,0) = world (0,0) = pradera
  const want = hexToRGB(SOIL_BASES.templado).map(srgbToLinear);
  let d = 0;
  for (let k = 0; k < 3; k++) d += Math.abs(m.colors[k]! - want[k]!);
  assert.ok(d < 0.03, `el claro cambió de color: Δ=${d.toFixed(4)}`);
});

test('continuidad de color entre chunks: el borde compartido casa EXACTO (sin costura de color)', () => {
  const N = 16;
  const left = buildChunkGeometry(SEED, 0, 0, N);
  const right = buildChunkGeometry(SEED, 1, 0, N);
  const side = N + 1;
  for (let j = 0; j <= N; j++) {
    const li = (j * side + N) * 3;
    const ri = (j * side + 0) * 3;
    for (let k = 0; k < 3; k++) {
      assert.equal(left.colors[li + k], right.colors[ri + k], `costura de color en j=${j}, canal ${k}`);
    }
  }
});

test('buildChunkGeometry: conteos e índices válidos', () => {
  const N = 16;
  const m = buildChunkGeometry(SEED, 0, 0, N);
  assert.equal(m.gridVertexCount, (N + 1) * (N + 1));
  assert.equal(m.vertexCount, (N + 1) * (N + 1) + 4 * (N + 1)); // grilla + 4 bordes de falda
  assert.equal(m.positions.length, m.vertexCount * 3);
  assert.equal(m.indices.length, N * N * 6 + 4 * N * 6); // celdas + faldas
  for (let i = 0; i < m.indices.length; i++) {
    assert.ok(m.indices[i]! < m.vertexCount, `índice fuera de rango en ${i}`);
  }
});

test('continuidad entre chunks: el borde compartido casa EXACTO (sin costura)', () => {
  const N = 16;
  const left = buildChunkGeometry(SEED, 0, 0, N); // ocupa world x 0..64
  const right = buildChunkGeometry(SEED, 1, 0, N); // ocupa world x 64..128
  const side = N + 1;
  // Borde derecho de `left` (i=N) vs borde izquierdo de `right` (i=0), mismo j → misma world Y.
  for (let j = 0; j <= N; j++) {
    const li = (j * side + N) * 3;
    const ri = (j * side + 0) * 3;
    assert.equal(left.positions[li + 1], right.positions[ri + 1], `costura de altura en j=${j}`);
  }
});

test('faldas: cuelgan skirtDepth por debajo del vértice de perímetro correspondiente', () => {
  const N = 8;
  const m = buildChunkGeometry(SEED, 0, 0, N);
  // La primera falda (borde z=0) empieza en gridVertexCount y su 1er vértice es el duplicado de grid(0,0).
  const perimY = m.positions[0 * 3 + 1]!; // grid(0,0).y
  const skirtY = m.positions[m.gridVertexCount * 3 + 1]!;
  assert.ok(Math.abs(perimY - skirtY - DEFAULT_SKIRT_DEPTH) < 1e-6, 'la falda cuelga skirtDepth abajo');
  // La falda comparte X/Z con su vértice de perímetro (solo baja en Y).
  assert.equal(m.positions[m.gridVertexCount * 3 + 0], m.positions[0 * 3 + 0]);
  assert.equal(m.positions[m.gridVertexCount * 3 + 2], m.positions[0 * 3 + 2]);
});

test('faldas: cada cortina MIRA HACIA AFUERA (no se descarta por culling → tapa la grieta)', () => {
  const N = 8;
  const m = buildChunkGeometry(SEED, 0, 0, N);
  const gridTris = N * N * 6;
  const perEdge = N * 6; // índices por borde de falda
  // Dirección "hacia afuera" de cada borde, en el mismo orden que se añaden en buildChunkGeometry.
  const outward = [
    [0, 0, -1], // z=0
    [0, 0, 1], //  z=máx
    [-1, 0, 0], // x=0
    [1, 0, 0], //  x=máx
  ];
  const vtx = (idx: number): [number, number, number] => [
    m.positions[idx * 3]!,
    m.positions[idx * 3 + 1]!,
    m.positions[idx * 3 + 2]!,
  ];
  for (let e = 0; e < 4; e++) {
    const base = gridTris + e * perEdge;
    // Primer triángulo de esta falda: normal = (v1−v0)×(v2−v0) (convención de cara frontal de three).
    const v0 = vtx(m.indices[base]!);
    const v1 = vtx(m.indices[base + 1]!);
    const v2 = vtx(m.indices[base + 2]!);
    const ax = v1[0] - v0[0], ay = v1[1] - v0[1], az = v1[2] - v0[2];
    const bx = v2[0] - v0[0], by = v2[1] - v0[1], bz = v2[2] - v0[2];
    const nx = ay * bz - az * by;
    const ny = az * bx - ax * bz;
    const nz = ax * by - ay * bx;
    const o = outward[e]!;
    const dot = nx * o[0]! + ny * o[1]! + nz * o[2]!;
    assert.ok(dot > 0, `la falda del borde ${e} mira hacia adentro (dot=${dot}) → se ve el cielo`);
  }
});

test('claro-origen plano: el vértice en world (0,0) tiene altura 0', () => {
  const m = buildChunkGeometry(SEED, 0, 0, 16);
  // grid(0,0) del chunk (0,0) es exactamente world (0,0): plaza plana.
  assert.equal(m.positions[0 * 3 + 0], 0); // localX
  assert.equal(m.positions[0 * 3 + 2], 0); // localZ
  assert.equal(m.positions[0 * 3 + 1], 0); // altura del origen
  assert.ok(CHUNK_SIZE > 0);
});
