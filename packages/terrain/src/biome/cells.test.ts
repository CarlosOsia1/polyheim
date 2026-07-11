import test from 'node:test';
import assert from 'node:assert/strict';
import { biomeWeightsAtInto, biomeAt, biomeWeights } from './cells';
import { TERRAIN_BIOMES } from './catalog';

/**
 * Selección por CELDAS (Voronoi + Perlin, S4.2): pesos válidos (Σ=1), deterministas, CONTINUOS (kernel
 * con ventana → sin costura), el claro es pradera (máscara de hogar), y hay VARIEDAD de regiones.
 */

const SEED = 1337;
const N = TERRAIN_BIOMES.length;
const PRADERA = TERRAIN_BIOMES.findIndex((b) => b.id === 'pradera');

test('pesos: Σ=1, no negativos, deterministas (bit a bit)', () => {
  const a = new Float64Array(N);
  const b = new Float64Array(N);
  for (const [x, z] of [[0, 0], [340, 0], [1234, -567], [-4000, 2500]] as const) {
    biomeWeightsAtInto(a, SEED, x, z);
    biomeWeightsAtInto(b, SEED, x, z);
    assert.deepEqual([...a], [...b], `no determinista en (${x},${z})`);
    let sum = 0;
    for (const v of a) {
      assert.ok(v >= 0, `peso negativo: ${v}`);
      sum += v;
    }
    assert.ok(Math.abs(sum - 1) < 1e-9, `Σ=${sum} en (${x},${z})`);
  }
});

test('CONTINUIDAD sin costura: un paso pequeño mueve los pesos una miseria (incluso cruzando celdas)', () => {
  const a = new Float64Array(N);
  const b = new Float64Array(N);
  // Barre una franja densa: si hubiera un salto al cambiar de celda dominante, este test lo caza.
  let maxD = 0;
  for (let x = -60; x <= 1200; x += 0.5) {
    biomeWeightsAtInto(a, SEED, x, 42);
    biomeWeightsAtInto(b, SEED, x + 0.5, 42);
    for (let i = 0; i < N; i++) maxD = Math.max(maxD, Math.abs(a[i]! - b[i]!));
  }
  assert.ok(maxD < 0.03, `costura en la selección de bioma: Δmáx=${maxD.toFixed(4)} para un paso de 0.5 m`);
});

test('el claro (origen) es pradera pura (máscara de hogar)', () => {
  const w = new Float64Array(N);
  biomeWeightsAtInto(w, SEED, 0, 0);
  assert.ok(w[PRADERA]! > 0.999, `el origen no es pradera pura: ${w[PRADERA]}`);
  assert.equal(biomeAt(SEED, 0, 0).id, 'pradera');
});

test('cobertura: los 10 biomas aparecen (Voronoi con coherencia suave → variedad)', () => {
  const seen = new Set<string>();
  for (let i = -90; i <= 90; i++) {
    for (let j = -90; j <= 90; j++) {
      seen.add(biomeAt(SEED, i * 100, j * 100).id);
    }
  }
  for (const b of TERRAIN_BIOMES) assert.ok(seen.has(b.id), `bioma ausente en el muestreo: ${b.id}`);
});

test('variedad: caminar 20 km cruza MUCHOS biomas (no un mar de bosque)', () => {
  let changes = 0;
  let prev = '';
  for (let x = 0; x <= 20000; x += 5) {
    const id = biomeAt(SEED, x, 300).id;
    if (id !== prev && prev !== '') changes++;
    prev = id;
  }
  // Con celdas ~340 m se cruza de bioma con frecuencia; exigimos al menos ~1 cada 500 m.
  assert.ok(changes >= 40, `poca variedad al caminar: solo ${changes} cambios en 20 km`);
});

test('biomeWeights (versión que asigna) coincide con biomeWeightsAtInto', () => {
  const into = new Float64Array(N);
  biomeWeightsAtInto(into, SEED, 777, -333);
  assert.deepEqual([...biomeWeights(SEED, 777, -333)], [...into]);
});
