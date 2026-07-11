import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  stepFlight,
  FLY_SPEED,
  FLY_VERTICAL_SPEED,
  FLY_CEILING,
  type FlyState,
} from './flight';

/**
 * flight (modo god / vuelo creativo LOCAL) — la integración es PURA y DETERMINISTA: mismo estado +
 * input + dt ⇒ mismo resultado. Sin colisión ni gravedad; suelo y techo acotan la altura.
 */

const fresh = (): FlyState => ({ x: 0, y: 10, z: 0, vx: 0, vy: 0, vz: 0 });

test('es determinista (mismas entradas ⇒ mismo estado)', () => {
  const a = fresh();
  const b = fresh();
  const input = { f: 1, r: 0, yaw: 0.7, up: 1 };
  for (let i = 0; i < 120; i++) {
    stepFlight(a, input, 1 / 60, 0);
    stepFlight(b, input, 1 / 60, 0);
  }
  assert.deepEqual(a, b);
});

test('la velocidad horizontal converge a FLY_SPEED (más movimiento que a pie)', () => {
  const s = fresh();
  s.y = 100; // lejos del suelo/techo: no interfieren
  for (let i = 0; i < 240; i++) stepFlight(s, { f: 1, r: 0, yaw: 0, up: 0 }, 1 / 60, 0);
  const speed = Math.hypot(s.vx, s.vz);
  assert.ok(Math.abs(speed - FLY_SPEED) < 1e-3, `speed=${speed}`);
  assert.ok(FLY_SPEED > 4.4, 'debe ser más rápido que caminar (MOVE_SPEED)');
});

test('sube y baja libremente; sin input vertical la vy vuelve a cero (flotar, sin gravedad)', () => {
  const s = fresh();
  s.y = 100;
  for (let i = 0; i < 60; i++) stepFlight(s, { f: 0, r: 0, yaw: 0, up: 1 }, 1 / 60, 0);
  assert.ok(Math.abs(s.vy - FLY_VERTICAL_SPEED) < 1e-3, `vy subiendo=${s.vy}`);
  const yUp = s.y;
  for (let i = 0; i < 60; i++) stepFlight(s, { f: 0, r: 0, yaw: 0, up: 0 }, 1 / 60, 0);
  assert.ok(Math.abs(s.vy) < 1e-3, `vy debe tender a 0 al soltar: ${s.vy}`);
  assert.ok(s.y > yUp, 'siguió subiendo por inercia antes de flotar');
});

test('el suelo (groundY) impide bajar bajo el terreno y frena la vy descendente', () => {
  const s = fresh();
  s.y = 2;
  const groundY = 5;
  for (let i = 0; i < 120; i++) stepFlight(s, { f: 0, r: 0, yaw: 0, up: -1 }, 1 / 60, groundY);
  assert.equal(s.y, groundY);
  assert.ok(s.vy >= 0, `vy no debe seguir empujando hacia abajo en el suelo: ${s.vy}`);
});

test('el techo relativo (groundY + FLY_CEILING) acota la altura al subir', () => {
  const s = fresh();
  const groundY = 0;
  for (let i = 0; i < 60 * 120; i++) stepFlight(s, { f: 0, r: 0, yaw: 0, up: 1 }, 1 / 60, groundY);
  assert.ok(s.y <= groundY + FLY_CEILING + 1e-6, `y=${s.y}`);
  assert.ok(s.vy <= 0 || Math.abs(s.vy) < 1e-6, `vy frenada en el techo: ${s.vy}`);
});

test('entrada no finita ⇒ no-op (no envenena el estado)', () => {
  const s = fresh();
  const before = { ...s };
  stepFlight(s, { f: 1, r: 0, yaw: Number.NaN, up: 0 }, 1 / 60, 0);
  stepFlight(s, { f: 1, r: 0, yaw: 0, up: 0 }, Number.POSITIVE_INFINITY, 0);
  stepFlight(s, { f: 1, r: 0, yaw: 0, up: 0 }, 0, 0);
  assert.deepEqual(s, before);
});
