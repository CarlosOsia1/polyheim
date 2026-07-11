/**
 * TerrainManager (S4.1-H2 · LOD clipmap S4.2) — disciplina de memoria (§7): la GC del navegador NO libera
 * VRAM, así que CADA geometría de tile que se crea debe disponerse al desmontar (salir del clipmap,
 * cambiar de escala, cambiar de semilla, o al `dispose()` final). Este test verifica el INVARIANTE con
 * THREE real en Node: nº de geometrías vivas === nº de tiles montados, y tras dispose() no queda ninguna.
 * (El baseline real de `renderer.info.memory` entrar/salir 20× se confirma en el navegador con GPU.)
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DEFAULT_WORLD_SEED } from '@polyheim/shared';
import { TerrainManager } from './TerrainManager';
import { collectLeaves, DEFAULT_CLIPMAP } from './clipmap';

// Rastrea geometrías VIVAS interceptando setIndex (1 vez por build) y dispose (1 vez al liberar).
const live = new Set<THREE.BufferGeometry>();
const origSetIndex = THREE.BufferGeometry.prototype.setIndex;
const origDispose = THREE.BufferGeometry.prototype.dispose;
THREE.BufferGeometry.prototype.setIndex = function (index) {
  live.add(this);
  return origSetIndex.call(this, index);
};
THREE.BufferGeometry.prototype.dispose = function () {
  live.delete(this);
  return origDispose.call(this);
};

/** Nº de tiles que el clipmap quiere en (px,pz) — el objetivo estable del streaming. */
const target = (px: number, pz: number): number => collectLeaves(px, pz, DEFAULT_CLIPMAP).length;

/** Corre `update` hasta poblar el clipmap, verificando el invariante vivas===montados en cada paso. */
function settle(mgr: TerrainManager, px: number, pz: number, seed: number): void {
  const want = target(px, pz);
  for (let i = 0; i < 600; i++) {
    mgr.update(px, pz, seed);
    assert.equal(live.size, mgr.loadedCount, `fuga/huérfana en iter ${i}: ${live.size} vivas vs ${mgr.loadedCount} montados`);
    if (mgr.loadedCount === want) break;
  }
  assert.equal(mgr.loadedCount, want, `no pobló el clipmap: ${mgr.loadedCount}/${want}`);
}

test('puebla el clipmap completo sin geometría huérfana', () => {
  const scene = new THREE.Scene();
  const mgr = new TerrainManager(scene, DEFAULT_WORLD_SEED);
  settle(mgr, 0, 0, DEFAULT_WORLD_SEED);
  assert.equal(live.size, mgr.loadedCount);
  mgr.dispose();
});

test('al saltar lejos desmonta y libera (sin acumular)', () => {
  const scene = new THREE.Scene();
  const mgr = new TerrainManager(scene, DEFAULT_WORLD_SEED);
  settle(mgr, 0, 0, DEFAULT_WORLD_SEED);
  // Salto a otra vecindad de raíz: TODO el clipmap viejo sale de rango y se reconstruye.
  settle(mgr, 64 * 300, 64 * 300, DEFAULT_WORLD_SEED);
  assert.equal(live.size, mgr.loadedCount, 'geometrías vivas acumuladas → FUGA');
  mgr.dispose();
});

test('cambio de semilla (WELCOME) reconstruye y libera lo viejo', () => {
  const scene = new THREE.Scene();
  const mgr = new TerrainManager(scene, DEFAULT_WORLD_SEED);
  settle(mgr, 0, 0, DEFAULT_WORLD_SEED);
  settle(mgr, 0, 0, DEFAULT_WORLD_SEED + 1);
  assert.equal(live.size, mgr.loadedCount);
  mgr.dispose();
});

test('dispose() libera TODA la geometría del terreno', () => {
  const scene = new THREE.Scene();
  const mgr = new TerrainManager(scene, DEFAULT_WORLD_SEED);
  settle(mgr, 0, 0, DEFAULT_WORLD_SEED);
  assert.ok(live.size > 0);
  mgr.dispose();
  assert.equal(live.size, 0, 'quedó geometría viva tras dispose() → FUGA de VRAM');
  assert.equal(scene.children.length, 0, 'el grupo de terreno debe salir de la escena');
});
