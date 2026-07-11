import test from 'node:test';
import assert from 'node:assert/strict';
import { TERRAIN_BIOMES } from './catalog';

/**
 * Especies por bioma (S4.2-H4, datos): cada bioma tiene su lista de especies con densidad y parámetros
 * sanos. La IDENTIDAD del bioma la dan las especies (pinos en taiga, robles dorados, rocas en cumbre,
 * desierto casi pelado). El render (world-client) mapea estos ids a geometrías (contrato aparte).
 */

// Roster de especies que el render implementará (v1: árboles + rocas). El test avisa si un dato apunta a
// una especie fuera del roster (evita biomas con especies "fantasma" sin geometría).
const KNOWN_SPECIES = new Set(['pino', 'roble', 'abedul', 'acacia', 'aguja', 'roca']);

test('cada bioma tiene ≥1 especie con ids conocidos', () => {
  for (const b of TERRAIN_BIOMES) {
    assert.ok(b.species.length >= 1, `bioma sin especies: ${b.id}`);
    for (const s of b.species) {
      assert.ok(KNOWN_SPECIES.has(s.id), `especie desconocida "${s.id}" en ${b.id}`);
    }
  }
});

test('parámetros de especie sanos (densidad ≥0, pendiente y escala válidas)', () => {
  for (const b of TERRAIN_BIOMES) {
    for (const s of b.species) {
      assert.ok(s.perChunk >= 0 && s.perChunk < 500, `${b.id}/${s.id}: perChunk fuera de rango (${s.perChunk})`);
      assert.ok(s.maxSlope > 0 && s.maxSlope <= Math.PI / 2 + 1e-9, `${b.id}/${s.id}: maxSlope fuera de rango`);
      assert.ok(s.minScale > 0 && s.minScale <= s.maxScale, `${b.id}/${s.id}: escala inválida`);
    }
  }
});

test('carácter esperado: cumbre/desierto SIN árboles; bosques CON árboles densos', () => {
  const trees = new Set(['pino', 'roble', 'abedul', 'acacia']);
  const treeDensity = (id: string): number =>
    TERRAIN_BIOMES.find((b) => b.id === id)!.species.filter((s) => trees.has(s.id)).reduce((n, s) => n + s.perChunk, 0);
  assert.equal(treeDensity('cumbre'), 0, 'la cumbre no debería tener árboles');
  assert.equal(treeDensity('dunas-doradas'), 0, 'las dunas no deberían tener árboles');
  assert.ok(treeDensity('bosque-templado') > 30, 'el bosque templado debería ser denso');
  assert.ok(treeDensity('bosque-abedules') > 30, 'el bosque de abedules debería ser denso');
});
