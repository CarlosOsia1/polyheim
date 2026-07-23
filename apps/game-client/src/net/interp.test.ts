import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleFromBuffer, EXTRAP_MAX_S, type Sample } from './interp';

/**
 * Cobertura de la interpolación de remotos (D151, deuda marcada por la auditoría de F1: el cliente de
 * red tenía cero cobertura). Es la matemática de netcode que F2 (parry/hitscan) va a pisar.
 */

function s(t: number, x: number, z: number, extra: Partial<Sample> = {}): Sample {
  return { t, x, z, yaw: 0, vx: 0, vz: 0, ...extra };
}
const out = (): Sample => ({ t: 0, x: 0, z: 0, yaw: 0, vx: 0, vz: 0 });

test('sampleFromBuffer: buffer vacío → false', () => {
  assert.equal(sampleFromBuffer([], 100, out()), false);
});

test('sampleFromBuffer: renderTime anterior al primero → clampa al primero', () => {
  const o = out();
  assert.equal(sampleFromBuffer([s(100, 5, 7), s(150, 9, 9)], 50, o), true);
  assert.equal(o.x, 5);
  assert.equal(o.z, 7);
});

test('sampleFromBuffer: en el punto medio, la Hermite SIN velocidad = lineal (pasa por los extremos)', () => {
  const o = out();
  // vx/vz = 0 → h10/h11 no aportan → interpola lineal entre 0 y 10 en x.
  sampleFromBuffer([s(0, 0, 0), s(100, 10, 0)], 50, o);
  assert.ok(Math.abs(o.x - 5) < 1e-9, `medio lineal x=${o.x}`);
});

test('sampleFromBuffer: en los NODOS la curva pasa EXACTO por la posición (Hermite interpola)', () => {
  const o = out();
  const buf = [s(0, 0, 0, { vx: 3 }), s(100, 10, 0, { vx: -2 })];
  sampleFromBuffer(buf, 0, o); // k=0 → primer nodo exacto (aunque haya velocidad)
  // renderTime=0 == first.t → rama de clamp al primero.
  assert.equal(o.x, 0);
  sampleFromBuffer(buf, 100, o); // k=1 → segundo nodo exacto
  assert.ok(Math.abs(o.x - 10) < 1e-9, `nodo final x=${o.x}`);
});

test('sampleFromBuffer: yaw interpola por el ARCO CORTO cruzando ±π (no gira 360°)', () => {
  const o = out();
  // de +3.0 a -3.0 rad: el arco corto cruza ±π (~0.28 rad), NO los 6 rad del camino largo.
  sampleFromBuffer([s(0, 0, 0, { yaw: 3.0 }), s(100, 0, 0, { yaw: -3.0 })], 50, o);
  // a mitad debe estar cerca de ±π (≈3.14), no cerca de 0.
  assert.ok(Math.abs(Math.abs(o.yaw) - Math.PI) < 0.1, `yaw arco corto ≈±π, dio ${o.yaw}`);
});

test('sampleFromBuffer: buffer agotado → EXTRAPOLA acotado con la última velocidad (en suelo)', () => {
  const o = out();
  const last = s(1000, 10, 0, { vx: 5, grounded: true });
  sampleFromBuffer([s(900, 5, 0), last], 1100, o); // 100 ms más allá del último
  assert.ok(Math.abs(o.x - (10 + 5 * 0.1)) < 1e-9, `extrapola 0.1 s: x=${o.x}`);
  // más allá de EXTRAP_MAX_S se satura (no se dispara).
  sampleFromBuffer([s(900, 5, 0), last], 1000 + 5000, o); // 5 s después
  assert.ok(Math.abs(o.x - (10 + 5 * EXTRAP_MAX_S)) < 1e-9, `extrapolación acotada a ${EXTRAP_MAX_S}s`);
});

test('sampleFromBuffer: en el AIRE NO extrapola horizontal (la parábola no se dispara)', () => {
  const o = out();
  const last = s(1000, 10, 0, { vx: 5, grounded: false });
  sampleFromBuffer([s(900, 5, 0, { grounded: false }), last], 1100, o);
  assert.equal(o.x, 10, 'en el aire sostiene el último punto, no extrapola');
});
