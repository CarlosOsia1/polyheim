import test from 'node:test';
import assert from 'node:assert/strict';
import { skyWeightsFromBiomeWeights, skyWeightsAt, SKY_IDS } from './sky';
import { biomeWeightsForClimate } from './select';
import { TERRAIN_BIOMES } from './catalog';

/**
 * Cielo por bioma (S4.2-H2.5): los pesos de cielo AGREGAN los pesos de bioma por `skyId`; en el mundo
 * (celdas) son deterministas, suman 1, y son CONTINUOS (sin costura) → cruce suave de cielos al caminar.
 */

const SEED = 1337;
const fresh = (): Float64Array => new Float64Array(SKY_IDS.length);
const dominant = (w: Float64Array): number => {
  let bi = 0;
  for (let i = 1; i < w.length; i++) if (w[i]! > w[bi]!) bi = i;
  return bi;
};
const biomeIndex = (id: string): number => TERRAIN_BIOMES.findIndex((b) => b.id === id);

test('SKY_IDS = cielos distintos del catálogo (sin duplicados)', () => {
  assert.ok(SKY_IDS.length >= 1);
  assert.equal(new Set(SKY_IDS).size, SKY_IDS.length);
  for (const b of TERRAIN_BIOMES) assert.ok(SKY_IDS.includes(b.skyId), `cielo desconocido: ${b.skyId}`);
});

test('skyWeightsFromBiomeWeights: un bioma PURO → su cielo con peso 1; conserva Σ', () => {
  const out = fresh();
  // Vector de peso 1 en taiga-nevada (cielo tundra).
  const bw = new Float64Array(TERRAIN_BIOMES.length);
  bw[biomeIndex('taiga-nevada')] = 1;
  skyWeightsFromBiomeWeights(out, bw);
  assert.equal(SKY_IDS[dominant(out)], 'tundra');
  assert.ok(Math.abs(out[dominant(out)]! - 1) < 1e-12);
  // Con pesos de clima reales (Σ=1) el resultado también suma 1.
  skyWeightsFromBiomeWeights(out, biomeWeightsForClimate(0.4, 0.5, 0.6));
  let s = 0;
  for (const v of out) s += v;
  assert.ok(Math.abs(s - 1) < 1e-9, `Σ pesos de cielo = ${s}`);
});

test('skyWeightsAt determinista + suma 1 + en rango', () => {
  const a = fresh();
  const b = fresh();
  for (const [x, z] of [[0, 0], [820, -410], [3000, 1500]] as const) {
    skyWeightsAt(SEED, x, z, a);
    skyWeightsAt(SEED, x, z, b);
    assert.deepEqual([...a], [...b]);
    let s = 0;
    for (const v of a) {
      assert.ok(v >= 0, `peso negativo: ${v}`);
      s += v;
    }
    assert.ok(Math.abs(s - 1) < 1e-9, `Σ=${s}`);
  }
});

test('el claro (origen) es cielo celeste puro (máscara de hogar)', () => {
  const out = fresh();
  skyWeightsAt(SEED, 0, 0, out);
  assert.equal(SKY_IDS[dominant(out)], 'celeste');
});

test('caminando se cruzan ≥2 cielos (variedad)', () => {
  const out = fresh();
  const seen = new Set<string>();
  for (let d = 0; d <= 12000; d += 120) {
    skyWeightsAt(SEED, d, d * 0.37, out);
    seen.add(SKY_IDS[dominant(out)]!);
  }
  assert.ok(seen.size >= 2, `un recorrido debería cruzar ≥2 cielos (vio: ${[...seen].join(',')})`);
});

test('CONTINUIDAD: un paso pequeño mueve los pesos de cielo una miseria (sin costura)', () => {
  const a = fresh();
  const b = fresh();
  for (const [x, z] of [[300, 120], [1500, -600], [4000, 2000]] as const) {
    skyWeightsAt(SEED, x, z, a);
    skyWeightsAt(SEED, x + 0.5, z, b);
    let maxD = 0;
    for (let i = 0; i < a.length; i++) maxD = Math.max(maxD, Math.abs(a[i]! - b[i]!));
    assert.ok(maxD < 0.02, `salto de cielo en (${x},${z}): Δ=${maxD}`);
  }
});
