/**
 * Tests de la MÁQUINA DE ACCIÓN de combate (F2·A, D154/D156). Corre con `tsx` (node:test).
 * Las funciones leen el frame-data del ARMA (FILOSANGRE). El foco es LA PRUEBA OBSERVABLE DE A3:
 * las ventanas de acción se resuelven en MS (sub-tick), no por cuantización al tick de 20 Hz.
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
  assert.ok(approx(framesToMs(12), 200), 'startup del L1 = 12f = 200 ms');
});

test('actionTotalMs: suma de startup+active+recovery del arma (v0.4)', () => {
  assert.ok(approx(actionTotalMs(W, ActionKind.LIGHT1), 600), 'L1 = 36f = 600 ms');
  assert.ok(approx(actionTotalMs(W, ActionKind.LIGHT2), 600), 'L2 = 36f = 600 ms');
  assert.ok(approx(actionTotalMs(W, ActionKind.LIGHT3), 800), 'L3 = 48f = 800 ms');
  assert.equal(actionTotalMs(W, ActionKind.NONE), 0);
  assert.equal(actionTotalMs(W, 999), 0, 'kind desconocido = 0');
});

test('isAction: NONE y kinds desconocidos NO son acción del arma', () => {
  assert.equal(isAction(W, ActionKind.NONE), false);
  assert.equal(isAction(W, ActionKind.LIGHT1), true);
  assert.equal(isAction(W, ActionKind.LIGHT4), true);
  assert.equal(isAction(W, 999), false);
});

test('actionPhaseAt: fases de L1 en los límites (startup 200 · active [200,283.33) · recovery → 600)', () => {
  const L1 = ActionKind.LIGHT1;
  assert.equal(actionPhaseAt(W, L1, 0), ActionPhase.STARTUP);
  assert.equal(actionPhaseAt(W, L1, 199), ActionPhase.STARTUP);
  assert.equal(actionPhaseAt(W, L1, 200), ActionPhase.ACTIVE, 'entra al ACTIVE justo en 200 ms');
  assert.equal(actionPhaseAt(W, L1, 283), ActionPhase.ACTIVE);
  assert.equal(actionPhaseAt(W, L1, 284), ActionPhase.RECOVERY, 'active dura 5f≈83.3 ms → recovery tras 283.3');
  assert.equal(actionPhaseAt(W, L1, 599), ActionPhase.RECOVERY);
  assert.equal(actionPhaseAt(W, L1, 600), ActionPhase.DONE);
});

test('actionPhaseAt: NONE / desconocido ⇒ DONE (no hay acción en curso)', () => {
  assert.equal(actionPhaseAt(W, ActionKind.NONE, 0), ActionPhase.DONE);
  assert.equal(actionPhaseAt(W, 999, 100), ActionPhase.DONE);
});

test('⭐ A3 — SUB-TICK: una ventana entre límites de tick NO se pierde por cuantización a 50 ms', () => {
  const L3 = ActionKind.LIGHT3;
  const naiveTickQuantize = (ms: number): number => Math.round(ms / TICK_MS) * TICK_MS;
  assert.equal(naiveTickQuantize(270), 250, 'el enfoque ingenuo cuantiza 270 ms → 250 ms (tick)');
  assert.equal(actionPhaseAt(W, L3, 250), ActionPhase.STARTUP, 'a 250 ms el L3 aún está en startup');
  assert.equal(actionPhaseAt(W, L3, 270), ActionPhase.ACTIVE, 'a 270 ms (real) el L3 YA está en active — sub-tick');
});

test('A3 — la ventana ACTIVE se OBSERVA muestreando al cadencia del tick (20 Hz)', () => {
  for (const kind of [ActionKind.LIGHT1, ActionKind.LIGHT2, ActionKind.LIGHT3, ActionKind.LIGHT4]) {
    const total = actionTotalMs(W, kind);
    let sawActive = false;
    for (let e = 0; e <= total; e += TICK_MS) if (actionPhaseAt(W, kind, e) === ActionPhase.ACTIVE) sawActive = true;
    assert.ok(sawActive, `la ventana ACTIVE de ${kind} se observa al menos una vez a 20 Hz`);
  }
});

test('actionDone: true al superar la duración total', () => {
  assert.equal(actionDone(W, ActionKind.LIGHT1, 599), false);
  assert.equal(actionDone(W, ActionKind.LIGHT1, 600), true);
  assert.equal(actionDone(W, ActionKind.NONE, 0), true, 'NONE está "hecho" (total 0)');
});

test('actionWindowsMs: null si el arma no tiene ese ataque', () => {
  assert.equal(actionWindowsMs(W, 999), null);
  assert.ok(actionWindowsMs(W, ActionKind.LIGHT1));
});

test('cadena: nextChainAction recorre L1 → L2 → L3 → L4 → (wrap) L1', () => {
  let pos = 0;
  const seq: number[] = [];
  for (let i = 0; i < 5; i++) {
    const { kind, nextPos } = nextChainAction(W, pos);
    seq.push(kind);
    pos = nextPos;
  }
  assert.deepEqual(seq, [
    ActionKind.LIGHT1,
    ActionKind.LIGHT2,
    ActionKind.LIGHT3,
    ActionKind.LIGHT4,
    ActionKind.LIGHT1,
  ]);
  assert.equal(nextChainAction(W, 99).kind, ActionKind.LIGHT1, 'pos fuera de rango cae al primero');
});

test('cadena: canChainInto — libre o cancelando recovery/done; NO en startup/active', () => {
  const w = actionWindowsMs(W, ActionKind.LIGHT1)!;
  assert.equal(canChainInto(W, ActionKind.NONE, 0), true, 'libre');
  assert.equal(canChainInto(W, ActionKind.LIGHT1, 0), false, 'startup: comprometido');
  assert.equal(canChainInto(W, ActionKind.LIGHT1, w.startup + 1), false, 'active: comprometido');
  assert.equal(canChainInto(W, ActionKind.LIGHT1, w.startup + w.active + 1), true, 'recovery: cancelable');
  assert.equal(canChainInto(W, ActionKind.LIGHT1, w.total + 100), true, 'done: cancelable');
});
