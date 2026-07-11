/**
 * Siembra de césped (S4.2-H4b): determinista (mismo chunk → mismas briznas), y la densidad la manda el
 * BIOMA (tupido en pradera/campo-flores, 0 en dunas). Es el detalle cercano que da la vida del claro.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { biomeAt, CHUNK_SIZE } from '@polyheim/terrain';
import { placeGrass } from './grassPlacement';

const SEED = 1337;

test('determinista: el mismo chunk da exactamente las mismas briznas', () => {
  assert.deepEqual(placeGrass(SEED, 3, -2), placeGrass(SEED, 3, -2));
});

test('la densidad la fija el bioma del centro del chunk (count === biome.grass)', () => {
  for (let cx = -8; cx <= 8; cx++) {
    for (let cz = -8; cz <= 8; cz++) {
      const biome = biomeAt(SEED, cx * CHUNK_SIZE + CHUNK_SIZE / 2, cz * CHUNK_SIZE + CHUNK_SIZE / 2);
      assert.equal(placeGrass(SEED, cx, cz).length, biome.grass, `densidad ≠ bioma en (${cx},${cz})`);
    }
  }
});

test('el hogar (origen, pradera) tiene césped tupido', () => {
  assert.ok(placeGrass(SEED, 0, 0).length >= 40, 'el claro debería tener césped');
});

test('cada brizna cae dentro de su chunk y tiene transform sano', () => {
  const cx = 5;
  const cz = -3;
  const blades = placeGrass(SEED, cx, cz);
  for (const b of blades) {
    assert.ok(b.x >= cx * CHUNK_SIZE && b.x < (cx + 1) * CHUNK_SIZE, 'x fuera del chunk');
    assert.ok(b.z >= cz * CHUNK_SIZE && b.z < (cz + 1) * CHUNK_SIZE, 'z fuera del chunk');
    assert.ok(b.scale > 0 && b.scale < 2, 'escala fuera de rango');
    assert.ok(Number.isFinite(b.y), 'y no finita');
  }
});
