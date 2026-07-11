import test from 'node:test';
import assert from 'node:assert/strict';
import { temperatureAt, humidityAt, altitudeAt, DEFAULT_CLIMATE } from './climate';

/**
 * Clima (S4.2-H1): campos deterministas en [0,1], temperatura ⟂ humedad (biomas variados), y la
 * altitud enfría la temperatura (nieve arriba). Pura, sin ruido mockeado (usa el campo real).
 */

const SEED = 1337;

function pearson(a: number[], b: number[]): number {
  const n = a.length;
  const ma = a.reduce((s, v) => s + v, 0) / n;
  const mb = b.reduce((s, v) => s + v, 0) / n;
  let cov = 0, va = 0, vb = 0;
  for (let i = 0; i < n; i++) {
    const da = a[i]! - ma, db = b[i]! - mb;
    cov += da * db; va += da * da; vb += db * db;
  }
  return cov / Math.sqrt(va * vb);
}

test('campos deterministas y acotados a [0,1]', () => {
  for (let k = 0; k < 60; k++) {
    const x = k * 137.5, z = -k * 91.3;
    assert.equal(temperatureAt(SEED, x, z), temperatureAt(SEED, x, z));
    for (const v of [temperatureAt(SEED, x, z), humidityAt(SEED, x, z), altitudeAt(SEED, x, z)]) {
      assert.ok(v >= 0 && v <= 1, `fuera de [0,1]: ${v}`);
    }
  }
});

test('temperatura y humedad casi independientes (|corr| < 0.1)', () => {
  const ts: number[] = [], hs: number[] = [];
  const N = 120;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const x = (i - N / 2) * 130, z = (j - N / 2) * 130;
      ts.push(temperatureAt(SEED, x, z));
      hs.push(humidityAt(SEED, x, z));
    }
  }
  const r = pearson(ts, hs);
  assert.ok(Math.abs(r) < 0.1, `corr(temp,humid)=${r.toFixed(4)} (debería ser ~0)`);
});

test('la altitud enfría la temperatura (lapse rate perceptual)', () => {
  const noCooling = { ...DEFAULT_CLIMATE, altCooling: 0 };
  let checked = 0;
  for (let i = 0; i < 400 && checked < 30; i++) {
    const x = i * 173.2, z = i * -117.5;
    if (altitudeAt(SEED, x, z) > 0.7) {
      // En tierras altas, con enfriamiento la temperatura NO es mayor que sin él.
      assert.ok(temperatureAt(SEED, x, z) <= temperatureAt(SEED, x, z, noCooling) + 1e-9);
      checked++;
    }
  }
  assert.ok(checked > 0, 'no se encontraron puntos de alta altitud para verificar');
});
