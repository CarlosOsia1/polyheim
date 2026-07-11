import test from 'node:test';
import assert from 'node:assert/strict';
import { reliefAt, blendReliefFromWeights } from './relief';
import { biomeWeightsForClimate } from './select';
import { TERRAIN_BIOMES } from './catalog';
import type { ReliefParams } from './types';

/**
 * Relieve por bioma (S4.2): el blend es una MEDIA PONDERADA por pesos de bioma (continuo → sin costura),
 * determinista, y da carácter distinto a cada bioma. `reliefAt` toma los pesos del modelo de celdas.
 */

const SEED = 1337;
const zero = (): ReliefParams => ({ amplitude: 0, ridgeAmplitude: 0, mountain: 0, gain: 0, baseBias: 0 });

test('reliefAt determinista (bit a bit)', () => {
  const a = { ...reliefAt(SEED, 500, -320) }; // copia: reliefAt devuelve un scratch compartido
  const b = { ...reliefAt(SEED, 500, -320) };
  assert.deepEqual(a, b);
});

test('blendReliefFromWeights = media ponderada exacta por los pesos de bioma', () => {
  const w = biomeWeightsForClimate(0.4, 0.6, 0.5);
  const out = zero();
  blendReliefFromWeights(out, w);
  let amp = 0, ridge = 0, mtn = 0, gain = 0, bias = 0;
  for (let i = 0; i < TERRAIN_BIOMES.length; i++) {
    const r = TERRAIN_BIOMES[i]!.relief, wi = w[i]!;
    amp += wi * r.amplitude; ridge += wi * r.ridgeAmplitude; mtn += wi * r.mountain;
    gain += wi * r.gain; bias += wi * r.baseBias;
  }
  assert.ok(Math.abs(out.amplitude - amp) < 1e-12);
  assert.ok(Math.abs(out.ridgeAmplitude - ridge) < 1e-12);
  assert.ok(Math.abs(out.mountain - mtn) < 1e-12);
  assert.ok(Math.abs(out.gain - gain) < 1e-12);
  assert.ok(Math.abs(out.baseBias - bias) < 1e-12);
});

test('reliefAt continuo: un paso pequeño cambia el relieve de forma diminuta (sin costura)', () => {
  for (const [x, z] of [[64, 10], [512, -140], [1000, 1000], [-2500, 800]] as const) {
    const a = { ...reliefAt(SEED, x, z) };
    const b = { ...reliefAt(SEED, x + 0.5, z) };
    assert.ok(Math.abs(a.amplitude - b.amplitude) < 2, `amplitud continua en (${x},${z})`);
    assert.ok(Math.abs(a.mountain - b.mountain) < 0.2, `montañosidad continua en (${x},${z})`);
    assert.ok(Math.abs(a.gain - b.gain) < 0.2, `gain continuo en (${x},${z})`);
  }
});

test('carácter por bioma: cumbre montañosa/alta, dunas lisas', () => {
  const at = (id: string) => {
    const b = TERRAIN_BIOMES.find((x) => x.id === id)!;
    const out = zero();
    blendReliefFromWeights(out, biomeWeightsForClimate(b.climate.temp, b.climate.humid, b.climate.alt));
    return out;
  };
  const cumbre = at('cumbre');
  const dunas = at('dunas-doradas');
  assert.ok(cumbre.mountain > 0.6, `cumbre montañosa (${cumbre.mountain})`);
  assert.ok(dunas.mountain < 0.2, `dunas casi sin montaña (${dunas.mountain})`);
  assert.ok(cumbre.ridgeAmplitude > dunas.ridgeAmplitude, 'cumbre más cordillera que dunas');
  assert.ok(cumbre.baseBias > dunas.baseBias, 'cumbre más alta que dunas');
  assert.ok(dunas.gain < cumbre.gain, 'dunas más suave (menos rugosa) que cumbre');
});
