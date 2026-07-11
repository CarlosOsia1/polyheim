/**
 * Contrato cielo↔bioma (S4.2-H2.5) — el único punto donde se cruzan `@polyheim/terrain` (biomas con `skyId`)
 * y `@polyheim/atmosphere` (presets `SKIES`). Si un bioma referenciara un cielo inexistente, el render caería
 * en silencio al cielo baseline (celeste) — este test lo convierte en un fallo ruidoso.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { TERRAIN_BIOMES, SKY_IDS } from '@polyheim/terrain';
import { SKY_PRESET_IDS, skyCycleById } from '@polyheim/atmosphere';

test('todo skyId de un bioma tiene su preset en @polyheim/atmosphere', () => {
  for (const b of TERRAIN_BIOMES) {
    assert.ok(SKY_PRESET_IDS.includes(b.skyId), `bioma "${b.id}" referencia un cielo sin preset: ${b.skyId}`);
  }
});

test('SKY_IDS (terreno) ⊆ SKY_PRESET_IDS (atmósfera)', () => {
  for (const id of SKY_IDS) {
    assert.ok(SKY_PRESET_IDS.includes(id), `cielo sin preset: ${id}`);
    assert.ok(skyCycleById(id).length > 0, `ciclo vacío para: ${id}`);
  }
});
