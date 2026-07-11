/**
 * Hashing determinista (S4.1-H1) — el guardián de la sincronía cliente=servidor. Los valores dorados
 * están FIJADOS: si un refactor cambia el hash (y con él el mundo generado), estos tests fallan. El
 * hash debe ser u32 puro (`Math.imul`/`>>>0`) para dar bit a bit lo mismo en Node y en el navegador.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { hash2i, hashNode, hashToUnit, chunkRng } from './hash';

const SEED = 1337;

test('hash2i: valores dorados (bit a bit) y determinismo', () => {
  assert.equal(hash2i(SEED, 0, 0), 2477757471);
  assert.equal(hash2i(SEED, 1, 0), 1624630908);
  assert.equal(hash2i(SEED, 0, 1), 1449255812);
  assert.equal(hash2i(SEED, -1, -7), 3215420006);
  assert.equal(hash2i(SEED, 12345, -6789), 3034771642);
  // Determinismo: misma entrada → mismo valor.
  assert.equal(hash2i(SEED, 12345, -6789), hash2i(SEED, 12345, -6789));
});

test('hash2i: salida u32 (entero en [0, 2^32))', () => {
  for (let i = -50; i <= 50; i += 7) {
    for (let j = -50; j <= 50; j += 11) {
      const h = hash2i(SEED, i, j);
      assert.ok(Number.isInteger(h), `no entero en (${i},${j})`);
      assert.ok(h >= 0 && h < 4294967296, `fuera de u32 en (${i},${j})`);
      assert.equal(h, h >>> 0, `no es u32 puro en (${i},${j})`);
    }
  }
});

test('hash2i: avalancha — celdas vecinas dan hashes bien distintos (sin correlación diagonal)', () => {
  // Un LCG ingenuo (x*31+z) haría que (i,j) y (i+1,j+1) correlacionen; el mezclador lo rompe.
  const a = hash2i(SEED, 100, 100);
  const b = hash2i(SEED, 101, 101);
  const c = hash2i(SEED, 100, 101);
  assert.notEqual(a, b);
  assert.notEqual(a, c);
  assert.notEqual(b, c);
});

test('hashNode: distinto de hash2i (sub-stream propio) y determinista', () => {
  assert.equal(hashNode(SEED, 3, 4), 2398329027);
  assert.notEqual(hashNode(SEED, 3, 4), hash2i(SEED, 3, 4));
});

test('hashToUnit: en [0, 1)', () => {
  for (let i = 0; i < 100; i++) {
    const u = hashToUnit(hash2i(SEED, i, i * 2));
    assert.ok(u >= 0 && u < 1, `fuera de [0,1) en ${i}`);
  }
});

test('chunkRng: reproducible, en [0, 1), e independiente por chunk', () => {
  const golden = [0.7473733006045222, 0.6449426230974495, 0.46819628309458494];
  const r = chunkRng(SEED, 2, 5);
  assert.deepEqual([r(), r(), r()], golden);
  // Reproducible: una nueva instancia del mismo chunk da la misma secuencia.
  const r2 = chunkRng(SEED, 2, 5);
  assert.deepEqual([r2(), r2(), r2()], golden);
  // Independiente: otro chunk da otra secuencia.
  const other = chunkRng(SEED, 3, 5);
  assert.notEqual(other(), golden[0]);
});
