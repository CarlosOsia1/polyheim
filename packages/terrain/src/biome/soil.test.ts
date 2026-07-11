import test from 'node:test';
import assert from 'node:assert/strict';
import { hexToRGB, rgbToOklab, oklabToRGB, srgbToLinear, varyFoliage } from '@polyheim/atmosphere';
import { soilLinearFromWeights, soilLinearAt } from './soil';
import { biomeWeightsForClimate } from './select';
import { TERRAIN_BIOMES, SOIL_BASES } from './catalog';

/**
 * Color de suelo por bioma (S4.2-H3): determinista, en rango linear [0,1], igual al color BASE en el
 * centro de un bioma héroe (offset 0), CONTINUO en las fronteras (sin costura), y el CLARO conserva el
 * verde de siempre (pradera = base templado).
 */

const SEED = 1337;
const CLARO_HEX = SOIL_BASES.templado; // '#1d2a24' — el verde del claro que Carlos aprobó

/** Color de suelo LINEAR esperado de un bioma en su CENTRO (peso ~1 en ese bioma). */
function biomeSoilLinear(id: string): [number, number, number] {
  const b = TERRAIN_BIOMES.find((x) => x.id === id)!;
  const rgb = varyFoliage(hexToRGB(SOIL_BASES[b.soil.base]), b.soil.dL, b.soil.dC, b.soil.dHdeg);
  return [srgbToLinear(rgb[0]), srgbToLinear(rgb[1]), srgbToLinear(rgb[2])];
}

test('soilLinearAt determinista y en rango linear [0,1]', () => {
  const a = new Float32Array(3);
  const b = new Float32Array(3);
  soilLinearAt(SEED, 512, -240, a, 0);
  soilLinearAt(SEED, 512, -240, b, 0);
  assert.deepEqual([...a], [...b]);
  for (const c of a) assert.ok(c >= 0 && c <= 1, `fuera de [0,1]: ${c}`);
});

test('offset 0 (pradera/taiga/dunas) = su color BASE exacto', () => {
  const bases: Record<string, string> = {
    pradera: SOIL_BASES.templado,
    'taiga-nevada': SOIL_BASES.tundra,
    'dunas-doradas': SOIL_BASES.desierto,
  };
  for (const [id, hex] of Object.entries(bases)) {
    const got = biomeSoilLinear(id);
    const want = hexToRGB(hex).map(srgbToLinear);
    for (let i = 0; i < 3; i++) assert.ok(Math.abs(got[i]! - want[i]!) < 1e-6, `${id} canal ${i}: ${got[i]} vs ${want[i]}`);
  }
});

test('en el centro de un bioma, el suelo mezclado ≈ el color de ESE bioma', () => {
  const out = new Float32Array(3);
  for (const biome of TERRAIN_BIOMES) {
    soilLinearFromWeights(out, 0, biomeWeightsForClimate(biome.climate.temp, biome.climate.humid, biome.climate.alt));
    const want = biomeSoilLinear(biome.id);
    // No es exacto (los vecinos aportan algo), pero debe estar CERCA de su propio color.
    let d = 0;
    for (let i = 0; i < 3; i++) d += Math.abs(out[i]! - want[i]!);
    assert.ok(d < 0.12, `suelo lejos del color propio en ${biome.id}: Δ=${d.toFixed(3)}`);
  }
});

test('el CLARO conserva el verde de siempre (pradera ≈ base templado)', () => {
  const out = new Float32Array(3);
  soilLinearAt(SEED, 0, 0, out, 0); // origen = pradera
  const want = hexToRGB(CLARO_HEX).map(srgbToLinear);
  let d = 0;
  for (let i = 0; i < 3; i++) d += Math.abs(out[i]! - want[i]!);
  assert.ok(d < 0.03, `el claro se corrió del verde base: Δ=${d.toFixed(4)}`);
});

test('CONTINUIDAD: un paso pequeño mueve el color una miseria (sin costura de color)', () => {
  const a = new Float32Array(3);
  const b = new Float32Array(3);
  for (const [x, z] of [[64, 10], [512, -140], [1000, 1000], [-2500, 800]] as const) {
    soilLinearAt(SEED, x, z, a, 0);
    soilLinearAt(SEED, x + 0.5, z, b, 0);
    let maxD = 0;
    for (let i = 0; i < 3; i++) maxD = Math.max(maxD, Math.abs(a[i]! - b[i]!));
    assert.ok(maxD < 0.02, `salto de color en (${x},${z}): Δ=${maxD}`);
  }
});

test('familia templado (bosques): escalera de luminosidad PERCEPTIBLE (no colapsan a un solo verde)', () => {
  // Regla de Carlos "todo lo que pueda ser distinto se hace": el matiz/croma es casi inerte sobre un
  // verde tan oscuro, así que la variación real la da dL. Este test blinda que los bosques no colapsen.
  const fam = TERRAIN_BIOMES.filter((b) => b.soil.base === 'templado');
  const Ls = fam.map((b) => rgbToOklab(varyFoliage(hexToRGB(SOIL_BASES[b.soil.base]), b.soil.dL, b.soil.dC, b.soil.dHdeg))[0]);
  const spread = Math.max(...Ls) - Math.min(...Ls);
  assert.ok(spread > 0.08, `la familia templado colapsó a un verde plano: spread L=${spread.toFixed(3)}`);
  for (let i = 0; i < Ls.length; i++) {
    for (let j = i + 1; j < Ls.length; j++) {
      assert.ok(Math.abs(Ls[i]! - Ls[j]!) > 0.015, `${fam[i]!.id} y ${fam[j]!.id} indistinguibles (ΔL=${Math.abs(Ls[i]! - Ls[j]!).toFixed(3)})`);
    }
  }
});

test('los 3 mundos se ven DISTINTOS: pradera(verde) ≠ taiga(frío) ≠ dunas(dorado)', () => {
  const [pr, ta, du] = ['pradera', 'taiga-nevada', 'dunas-doradas'].map(biomeSoilLinear);
  const dist = (x: number[], y: number[]) => Math.hypot(x[0]! - y[0]!, x[1]! - y[1]!, x[2]! - y[2]!);
  assert.ok(dist(pr!, ta!) > 0.1, 'pradera vs taiga demasiado parecidos');
  assert.ok(dist(pr!, du!) > 0.1, 'pradera vs dunas demasiado parecidos');
  assert.ok(dist(ta!, du!) > 0.1, 'taiga vs dunas demasiado parecidos');
});
