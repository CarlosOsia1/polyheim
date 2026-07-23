/**
 * Drenaje procedural (S7, D116/D124 — agua P4a) — contrato duro: DETERMINISMO bit a bit (cliente=servidor),
 * CONSERVACIÓN de la lluvia (toda gota llega a un outlet de borde), y un fingerprint dorado que se rompe A
 * PROPÓSITO si cambia la generación del drenaje. Es la base invisible de `riverAt` (P4b) y el tallado (P4c).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { computeDrainage, drainageMap, type DrainageMap } from './drainage';

const SEED = 1337;

/** Reducción determinista del mapa → un número; cambia si cambian filled/receptor/flow. */
function fingerprint(m: DrainageMap): number {
  let fp = 0;
  for (let i = 0; i < m.flow.length; i++) {
    fp += (m.filled[i]! * 0.001 + m.receptor[i]! + Math.round(m.flow[i]!) * 7) * ((i % 97) + 1);
  }
  return fp;
}

test('drenaje: DETERMINISTA bit a bit (dos cómputos frescos, arrays idénticos)', () => {
  const a = computeDrainage(SEED);
  const b = computeDrainage(SEED);
  assert.deepStrictEqual(a.receptor, b.receptor, 'misma dirección de flujo');
  assert.deepStrictEqual(a.filled, b.filled, 'mismo relleno de depresiones');
  assert.deepStrictEqual(a.flow, b.flow, 'mismo caudal acumulado');
});

test('drenaje: CONSERVACIÓN — Σ caudal en los outlets de borde == nº de celdas', () => {
  const m = computeDrainage(SEED);
  const size = m.n * m.n;
  let outFlow = 0;
  let outlets = 0;
  for (let i = 0; i < size; i++) {
    if (m.receptor[i] === -1) {
      outFlow += m.flow[i]!;
      outlets++;
    }
  }
  // Toda la lluvia (1/celda) llega a un outlet de borde: las cuencas particionan el piso sin fugas.
  assert.equal(outFlow, size, 'toda la lluvia sale por el borde (sin fugas ni ciclos)');
  // Los outlets son EXACTAMENTE las celdas de borde (4·(n−1)); ninguna celda interior drena fuera.
  assert.equal(outlets, 4 * (m.n - 1), 'los outlets == perímetro de la rejilla');
});

test('drenaje: hay CAUCES (una cuenca grande) y el caudal está repartido', () => {
  const m = computeDrainage(SEED);
  const size = m.n * m.n;
  let maxFlow = 0;
  for (let i = 0; i < size; i++) if (m.flow[i]! > maxFlow) maxFlow = m.flow[i]!;
  assert.ok(maxFlow > 50, `hay un cauce con caudal apreciable (max ${maxFlow})`);
  assert.ok(maxFlow < size, `ninguna celda concentra TODO el piso (max ${maxFlow} < ${size})`);
});

test('drenaje: fingerprint DORADO (bit a bit C=S; se rompe a propósito si cambia la generación)', () => {
  const fp = fingerprint(drainageMap(SEED));
  assert.equal(fp, 6731255669.133018, `fingerprint=${fp}`);
});
