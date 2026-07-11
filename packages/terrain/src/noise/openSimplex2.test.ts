/**
 * Ruido simplex 2D hasheado (S4.1-H1). Verifica determinismo bit a bit (valores dorados), rango
 * acotado ~[-1, 1] (para que fBm normalice bien), continuidad (sin saltos → sin costuras) y que la
 * semilla realmente cambia el campo.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { noise2 } from './openSimplex2';

const SEED = 1337;

test('noise2: valores dorados (bit a bit) y determinismo', () => {
  assert.equal(noise2(SEED, 0, 0), 0);
  assert.equal(noise2(SEED, 0.5, 0.5), -0.3071565136272162);
  assert.equal(noise2(SEED, 10.25, -3.75), -0.07901182877711832);
  assert.equal(noise2(SEED, 100.1, 200.2), 0.04539372993475128);
  assert.equal(noise2(SEED, 10.25, -3.75), noise2(SEED, 10.25, -3.75));
});

test('noise2: rango acotado ~[-1, 1] sobre una malla', () => {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < 200; i++) {
    for (let j = 0; j < 200; j++) {
      const v = noise2(SEED, i * 0.37, j * 0.41);
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  // Margen pequeño: el simplex 2D puede exceder [-1,1] muy levemente por la constante de escala.
  assert.ok(min >= -1.05 && min < -0.5, `min fuera de rango: ${min}`);
  assert.ok(max <= 1.05 && max > 0.5, `max fuera de rango: ${max}`);
});

test('noise2: continuo (un paso pequeño cambia poco el valor)', () => {
  const eps = 0.001;
  for (let k = 0; k < 50; k++) {
    const x = k * 1.7;
    const z = k * -2.3;
    const d = Math.abs(noise2(SEED, x + eps, z) - noise2(SEED, x, z));
    // Lipschitz: |Δ| ≲ pendiente_máx · eps. Con eps=1e-3 el salto debe ser diminuto.
    assert.ok(d < 0.05, `salto de ruido demasiado grande (${d}) en k=${k}`);
  }
});

test('noise2: la semilla cambia el campo', () => {
  let diffs = 0;
  for (let i = 1; i < 40; i++) {
    if (noise2(SEED, i * 0.9, i * 1.1) !== noise2(SEED + 1, i * 0.9, i * 1.1)) diffs++;
  }
  assert.ok(diffs > 30, `dos semillas dan campos casi iguales (${diffs}/39 distintos)`);
});
