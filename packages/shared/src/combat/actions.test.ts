/**
 * Tests de la MÁQUINA DE ACCIÓN de combate (F2·A, D154/D156). Corre con `tsx` (node:test).
 * Las funciones leen el frame-data del ARMA (FILOSANGRE). Los tests DERIVAN los valores esperados de
 * las ventanas del arma (`actionWindowsMs`) → siguen verdes aunque Carlos afine los números del arma.
 * El foco es LA PRUEBA OBSERVABLE DE A3: las ventanas se resuelven en MS (sub-tick), no por tick.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ActionKind,
  ActionPhase,
  FRAME_MS,
  framesToMs,
  actionPhaseAt,
  actionTotalMs,
  actionDone,
  actionWindowsMs,
  isAction,
  nextChainAction,
  canChainInto,
} from './actions';
import { FILOSANGRE as W } from './weapons';
import { TICK_MS } from '../net/constants';

const approx = (a: number, b: number, eps = 1e-9): boolean => Math.abs(a - b) < eps;

test('framesToMs: el frame-data se autoría a 60 fps (1f = 1000/60 ms)', () => {
  assert.ok(approx(FRAME_MS, 1000 / 60));
  assert.ok(approx(framesToMs(60), 1000), '60 frames = 1 s');
  assert.ok(approx(framesToMs(30), 500), '30 frames = 500 ms');
});

test('actionTotalMs: suma de las ventanas del arma; 0 para NONE / desconocido', () => {
  for (const k of W.chain) {
    const w = actionWindowsMs(W, k)!;
    assert.ok(approx(actionTotalMs(W, k), w.total), `total de ${k}`);
  }
  assert.equal(actionTotalMs(W, ActionKind.NONE), 0);
  assert.equal(actionTotalMs(W, 999), 0, 'kind desconocido = 0');
});

test('isAction: NONE y kinds desconocidos NO son acción del arma', () => {
  assert.equal(isAction(W, ActionKind.NONE), false);
  assert.equal(isAction(W, ActionKind.LIGHT1), true);
  assert.equal(isAction(W, ActionKind.LIGHT4), true);
  assert.equal(isAction(W, 999), false);
});

test('actionPhaseAt: fases relativas a las ventanas del arma (startup/active/recovery/done)', () => {
  const k = ActionKind.LIGHT1;
  const w = actionWindowsMs(W, k)!;
  assert.equal(actionPhaseAt(W, k, 0), ActionPhase.STARTUP);
  assert.equal(actionPhaseAt(W, k, w.startup - 0.5), ActionPhase.STARTUP);
  assert.equal(actionPhaseAt(W, k, w.startup + 0.5), ActionPhase.ACTIVE, 'entra al ACTIVE en w.startup');
  assert.equal(actionPhaseAt(W, k, w.startup + w.active - 0.5), ActionPhase.ACTIVE);
  assert.equal(actionPhaseAt(W, k, w.startup + w.active + 0.5), ActionPhase.RECOVERY);
  assert.equal(actionPhaseAt(W, k, w.total - 0.5), ActionPhase.RECOVERY);
  assert.equal(actionPhaseAt(W, k, w.total), ActionPhase.DONE);
});

test('actionPhaseAt: NONE / desconocido ⇒ DONE (no hay acción en curso)', () => {
  assert.equal(actionPhaseAt(W, ActionKind.NONE, 0), ActionPhase.DONE);
  assert.equal(actionPhaseAt(W, 999, 100), ActionPhase.DONE);
});

test('⭐ A3 — SUB-TICK: la fase se resuelve en MS a instantes FRACCIONARIOS (no alineados al tick de 50 ms)', () => {
  // Si se contaran TICKS, una ventana más fina que 50 ms (p. ej. el active) se perdería. Resolviendo en
  // MS, la fase a instantes fraccionarios sigue exactamente las ventanas del arma.
  const k = ActionKind.LIGHT3;
  const w = actionWindowsMs(W, k)!;
  const samples: [number, string][] = [
    [w.startup * 0.5, ActionPhase.STARTUP],
    [w.startup + 0.5, ActionPhase.ACTIVE],
    [w.startup + w.active - 0.5, ActionPhase.ACTIVE],
    [w.startup + w.active + 0.5, ActionPhase.RECOVERY],
    [w.total - 0.5, ActionPhase.RECOVERY],
  ];
  for (const [e, phase] of samples) assert.equal(actionPhaseAt(W, k, e), phase, `fase a ${e.toFixed(1)} ms`);
});

test('A3 — la ventana ACTIVE se OBSERVA muestreando a la cadencia del tick (20 Hz)', () => {
  for (const kind of W.chain) {
    const total = actionTotalMs(W, kind);
    let sawActive = false;
    for (let e = 0; e <= total; e += TICK_MS) if (actionPhaseAt(W, kind, e) === ActionPhase.ACTIVE) sawActive = true;
    assert.ok(sawActive, `la ventana ACTIVE de ${kind} se observa al menos una vez a 20 Hz`);
  }
});

test('actionDone: true al superar la duración total del arma', () => {
  const k = ActionKind.LIGHT1;
  const w = actionWindowsMs(W, k)!;
  assert.equal(actionDone(W, k, w.total - 0.5), false);
  assert.equal(actionDone(W, k, w.total), true);
  assert.equal(actionDone(W, ActionKind.NONE, 0), true, 'NONE está "hecho" (total 0)');
});

test('actionWindowsMs: null si el arma no tiene ese ataque', () => {
  assert.equal(actionWindowsMs(W, 999), null);
  assert.ok(actionWindowsMs(W, ActionKind.LIGHT1));
});

test('cadena: nextChainAction recorre la cadena del arma en orden y hace wrap', () => {
  let pos = 0;
  const seq: number[] = [];
  for (let i = 0; i < W.chain.length + 1; i++) {
    const { kind, nextPos } = nextChainAction(W, pos);
    seq.push(kind);
    pos = nextPos;
  }
  assert.deepEqual(seq, [...W.chain, W.chain[0]], 'recorre la cadena y vuelve al primero');
  assert.equal(nextChainAction(W, 99).kind, W.chain[0], 'pos fuera de rango cae al primero');
});

test('cadena: canChainInto — libre o cancelando recovery/done; NO en startup/active', () => {
  const w = actionWindowsMs(W, ActionKind.LIGHT1)!;
  assert.equal(canChainInto(W, ActionKind.NONE, 0), true, 'libre');
  assert.equal(canChainInto(W, ActionKind.LIGHT1, 0), false, 'startup: comprometido');
  assert.equal(canChainInto(W, ActionKind.LIGHT1, w.startup + 1), false, 'active: comprometido');
  assert.equal(canChainInto(W, ActionKind.LIGHT1, w.startup + w.active + 1), true, 'recovery: cancelable');
  assert.equal(canChainInto(W, ActionKind.LIGHT1, w.total + 100), true, 'done: cancelable');
});

test('canChainInto: una acción COMPROMETIDA (fuerte) NO se cancela en recovery — la «pausa»', () => {
  const k = ActionKind.HEAVY;
  assert.ok(W.attacks[k]!.committed, 'la fuerte de Filosangre es committed');
  const w = actionWindowsMs(W, k)!;
  assert.equal(canChainInto(W, k, w.startup + w.active + 1), false, 'recovery de la fuerte: BLOQUEADO (pausa)');
  assert.equal(canChainInto(W, k, w.total - 0.5), false, 'toda la recuperación queda bloqueada');
  assert.equal(canChainInto(W, k, w.total), true, 'solo se puede actuar cuando TERMINA');
});
