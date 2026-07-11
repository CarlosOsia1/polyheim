/**
 * Siembra NÚCLEO + colisión de árboles (S4.2-H4) — el contrato que hace SÓLIDOS a los árboles del mundo:
 *  · DETERMINISTA: el mismo chunk da las mismas instancias (render y colisión salen de aquí → coinciden;
 *    y como usa solo el terreno bit-exacto cliente=servidor, la colisión no desincroniza).
 *  · COLISIÓN culleada: `treeCollidersNearInto` devuelve solo troncos dentro del radio, con radio ∝ escala.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { scatterChunk, treeCollidersNearInto, TREE_COLLISION_R, type TreeCollider } from './scatter';

const SEED = 1337;
const TREE_IDS = new Set(['pino', 'roble', 'abedul', 'acacia']);

test('scatterChunkInto: determinista (mismo chunk ⇒ mismas instancias)', () => {
  assert.deepEqual(scatterChunk(SEED, 8, -4), scatterChunk(SEED, 8, -4));
});

test('colisión: determinista y culleada al radio (misma entrada ⇒ mismos obstáculos)', () => {
  for (const [px, pz] of [[0, 0], [200, 300], [1000, -500], [5000, 2000]] as const) {
    const a: TreeCollider[] = [];
    const b: TreeCollider[] = [];
    treeCollidersNearInto(a, SEED, px, pz, 3);
    treeCollidersNearInto(b, SEED, px, pz, 3);
    assert.deepEqual(a, b);
    for (const c of a) {
      assert.ok(Math.hypot(c.x - px, c.z - pz) <= 3 + 1e-9, 'obstáculo fuera del cull');
      assert.ok(c.radius > 0 && c.radius < TREE_COLLISION_R * 2, `radio raro: ${c.radius}`);
    }
  }
});

test('los obstáculos son TRONCOS (radio = R × escala de un árbol del chunk)', () => {
  // Busca un chunk con árboles y valida que cada collider corresponde a una instancia de especie-árbol.
  for (let cx = 0; cx < 30; cx++) {
    const items = scatterChunk(SEED, cx, 3);
    const trees = items.filter((it) => TREE_IDS.has(it.species));
    if (trees.length === 0) continue;
    const near: TreeCollider[] = [];
    // Un cull gigante para capturar todo el chunk desde su centro.
    treeCollidersNearInto(near, SEED, cx * 64 + 32, 3 * 64 + 32, 200);
    for (const t of trees) {
      const match = near.find((c) => Math.abs(c.x - t.x) < 1e-9 && Math.abs(c.z - t.z) < 1e-9);
      assert.ok(match, `sin collider para el árbol ${t.species} en (${t.x},${t.z})`);
      assert.ok(Math.abs(match.radius - TREE_COLLISION_R * t.scale) < 1e-9, 'radio ≠ R×escala');
    }
    return; // un chunk con árboles basta
  }
  assert.fail('no se encontró ningún chunk con árboles');
});

test('las ROCAS no colisionan (solo troncos)', () => {
  // Un chunk de rocas (badlands/cumbre): sus rocas NO deben producir colliders.
  for (let cx = -40; cx < 40; cx++) {
    const items = scatterChunk(SEED, cx, 20);
    const hasRock = items.some((it) => it.species === 'roca' || it.species === 'aguja');
    const hasTree = items.some((it) => TREE_IDS.has(it.species));
    if (hasRock && !hasTree) {
      const near: TreeCollider[] = [];
      treeCollidersNearInto(near, SEED, cx * 64 + 32, 20 * 64 + 32, 200);
      assert.equal(near.length, 0, 'una roca produjo colisión (no debería)');
      return;
    }
  }
});
