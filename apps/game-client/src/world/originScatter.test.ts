import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_WORLD_SEED, WORLD_OBSTACLES } from '@polyheim/shared';
import { surfaceHeightAt } from '@polyheim/terrain';
import { grassInstances, rockInstances } from './originScatter';

/**
 * originScatter (F4 S4.1-H4) — el scatter decorativo del claro es PURO y DETERMINISTA: dos residentes
 * con la misma WORLD_SEED ven exactamente el mismo pasto/rocas, posados sobre el campo de altura único.
 */

test('grass/rock son deterministas (mismas instancias en cada llamada)', () => {
  assert.deepEqual(grassInstances(DEFAULT_WORLD_SEED), grassInstances(DEFAULT_WORLD_SEED));
  assert.deepEqual(rockInstances(DEFAULT_WORLD_SEED), rockInstances(DEFAULT_WORLD_SEED));
});

test('respetan el conteo objetivo y el radio de siembra', () => {
  const grass = grassInstances(DEFAULT_WORLD_SEED);
  const rocks = rockInstances(DEFAULT_WORLD_SEED);
  assert.equal(grass.length, 700);
  assert.equal(rocks.length, 48);
  for (const g of grass) {
    const r = Math.hypot(g.x, g.z);
    assert.ok(r >= 2.8 - 1e-6 && r <= 25.2 + 1e-6, `pasto fuera de radio: ${r}`);
  }
});

test('posan sobre la altura única del terreno (surfaceHeightAt − asentamiento)', () => {
  for (const g of grassInstances(DEFAULT_WORLD_SEED)) {
    assert.ok(Math.abs(g.y - (surfaceHeightAt(DEFAULT_WORLD_SEED, g.x, g.z) - 0.04)) < 1e-9);
  }
});

test('no nacen dentro de un obstáculo (tronco/monolito)', () => {
  for (const g of grassInstances(DEFAULT_WORLD_SEED)) {
    for (const o of WORLD_OBSTACLES) {
      // margen del pasto = 0.9× el radio del obstáculo (ver originScatter).
      const clear = o.radius * 0.9;
      assert.ok(Math.hypot(g.x - o.x, g.z - o.z) >= clear, 'pasto dentro de un obstáculo');
    }
  }
});
