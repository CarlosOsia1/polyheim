import test from 'node:test';
import assert from 'node:assert/strict';
import { biomeForClimate, biomeWeightsForClimate } from './select';
import { biomeAt, biomeWeights } from './cells';
import { TERRAIN_BIOMES } from './catalog';

/**
 * Selección de bioma (S4.2): en el ESPACIO DE CLIMA cada bioma gana en su centro y los pesos son válidos
 * (select); en el MUNDO (celdas Voronoi) `biomeAt`/`biomeWeights` son deterministas y los 10 biomas
 * aparecen (cobertura — DoD).
 */

const SEED = 1337;

test('cada bioma gana en su propio centro climático (centros distintos → todos seleccionables)', () => {
  for (const b of TERRAIN_BIOMES) {
    assert.equal(biomeForClimate(b.climate.temp, b.climate.humid, b.climate.alt).id, b.id);
  }
});

test('pesos: no negativos y suman 1', () => {
  const climas: [number, number, number][] = [
    [0.3, 0.4, 0.5], [0.9, 0.1, 0.2], [0.1, 0.6, 0.9], [0.55, 0.5, 0.35],
  ];
  for (const [t, h, a] of climas) {
    const w = biomeWeightsForClimate(t, h, a);
    assert.equal(w.length, TERRAIN_BIOMES.length);
    let sum = 0;
    for (const v of w) {
      assert.ok(v >= 0 && v <= 1, `peso fuera de [0,1]: ${v}`);
      sum += v;
    }
    assert.ok(Math.abs(sum - 1) < 1e-9, `Σpesos=${sum}`);
  }
});

test('el peso máximo corresponde al bioma ganador', () => {
  const t = 0.55, h = 0.5, a = 0.35;
  const w = biomeWeightsForClimate(t, h, a);
  let mi = 0;
  for (let i = 1; i < w.length; i++) if (w[i]! > w[mi]!) mi = i;
  assert.equal(TERRAIN_BIOMES[mi]!.id, biomeForClimate(t, h, a).id);
});

test('biomeAt/biomeWeights deterministas (bit a bit)', () => {
  assert.equal(biomeAt(SEED, 500, -320).id, biomeAt(SEED, 500, -320).id);
  assert.deepEqual(biomeWeights(SEED, 500, -320), biomeWeights(SEED, 500, -320));
});

test('cobertura: los 10 biomas aparecen en el mundo (DoD H1)', () => {
  const seen = new Set<string>();
  const N = 200;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      seen.add(biomeAt(SEED, (i - N / 2) * 90, (j - N / 2) * 90).id);
    }
  }
  for (const b of TERRAIN_BIOMES) assert.ok(seen.has(b.id), `bioma ausente en el muestreo: ${b.id}`);
});
