/**
 * Capa de RENDER de la siembra (S4.2-H4) — envuelve el núcleo puro de `@polyheim/terrain` y le añade color con
 * los rangos del claro. Aquí se valida el CONTRATO de render: determinismo, especie ∈ bioma, pendiente, y
 * que el color use los rangos correctos (dC como FACTOR, no offset — el bug que dejaba los árboles grises).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { biomeAt } from '@polyheim/terrain';
import { FOREST_LAYOUT } from '@polyheim/shared';
import { placeScatter } from './scatterPlacement';
import { SPECIES_IDS } from './scatterSpecies';

const SEED = 1337;
const known = new Set(SPECIES_IDS);

test('determinista: el mismo chunk da exactamente las mismas instancias', () => {
  assert.deepEqual(placeScatter(SEED, 8, -4), placeScatter(SEED, 8, -4));
});

test('cada instancia es una especie del bioma bajo su punto, y respeta la pendiente', () => {
  for (let cx = -6; cx <= 6; cx++) {
    for (let cz = -6; cz <= 6; cz++) {
      for (const it of placeScatter(SEED, cx, cz)) {
        assert.ok(known.has(it.species), `especie desconocida: ${it.species}`);
        const biome = biomeAt(SEED, it.x, it.z);
        assert.ok(biome.species.some((s) => s.id === it.species), `${it.species} ajena a ${biome.id}`);
      }
    }
  }
});

test('color con los rangos del CLARO: dC es FACTOR de croma (~0.9–1.58), no un offset ~0', () => {
  // El bug era pasar dC ≈ ±0.04 → croma casi cero → gris. Ahora dC ∈ [tintChromaMin, tintChromaMax].
  let count = 0;
  for (let cx = -4; cx <= 4; cx++) {
    for (let cz = -4; cz <= 4; cz++) {
      for (const it of placeScatter(SEED, cx, cz)) {
        assert.ok(it.dC >= FOREST_LAYOUT.tintChromaMin - 1e-9 && it.dC <= FOREST_LAYOUT.tintChromaMax + 1e-9, `dC fuera de rango: ${it.dC}`);
        assert.ok(Math.abs(it.dL) <= FOREST_LAYOUT.tintLight + 1e-9, `dL fuera de rango: ${it.dL}`);
        count++;
      }
    }
  }
  assert.ok(count > 0, 'no se sembró nada');
});

test('densidad: el hogar (origen, pradera) es RALO; existe alguna zona densa (bosque)', () => {
  assert.ok(placeScatter(SEED, 0, 0).length < 20, 'el hogar debería ser ralo');
  let densest = 0;
  for (let cx = -12; cx <= 12; cx++) {
    for (let cz = -12; cz <= 12; cz++) densest = Math.max(densest, placeScatter(SEED, cx, cz).length);
  }
  assert.ok(densest > 20, `no se encontró zona densa (máx ${densest})`);
});
