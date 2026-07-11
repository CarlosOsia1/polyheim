import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WIND, swayAngles } from './windMath';

test('WIND: las constantes son las del claro aprobado (fuente única del feel)', () => {
  assert.equal(WIND.swayAmp, 0.0165);
  assert.equal(WIND.swaySecondaryAmp, 0.012);
  assert.equal(WIND.freqPrimary, 1.1);
  assert.equal(WIND.freqSecondary, 0.85);
  assert.equal(WIND.secondaryPhase, 1.2);
  assert.equal(WIND.phaseStep, 1.3);
});

test('swayAngles: en reposo en t=0/phase=0 y determinista', () => {
  const a = swayAngles(0, 0);
  assert.equal(a.thetaX, 0); // sin(0) = 0 → sin inclinación principal en el origen del tiempo
  assert.ok(Math.abs(a.thetaZ - Math.sin(WIND.secondaryPhase) * WIND.swaySecondaryAmp) < 1e-15);
  assert.deepEqual(swayAngles(1.23, 0.7), swayAngles(1.23, 0.7)); // mismo input → mismo resultado
});

test('swayAngles: reproduce EXACTO la fórmula del claro (paridad de feel)', () => {
  const t = 2.5;
  const phase = 3 * WIND.phaseStep; // fase del 4º pino del claro
  const a = swayAngles(t, phase);
  assert.ok(Math.abs(a.thetaX - Math.sin(t * 1.1 + phase) * 0.0165) < 1e-15);
  assert.ok(Math.abs(a.thetaZ - Math.sin(t * 0.85 + phase + 1.2) * 0.012) < 1e-15);
});
