/**
 * Test de la COREOGRAFÍA del swing (F2·A, D155/D156) — `swingPose` es puro, corre en Node con `tsx`.
 * Verifica por DIRECCIÓN DE LA HOJA (rotando +Y por el cuaternión): +X=izq, +Y=arriba, +Z=frente.
 * Codifica los ajustes de Carlos: origen→destino que SE MANTIENE en el destino (no vuelve al centro),
 * L1 termina a la derecha, L2 espejo, L3/L4 diagonales ascendentes espejo. Regresión del bug «se devuelve».
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { ActionKind, actionWindowsMs, DEFAULT_WEAPON } from '@polyheim/shared';
import { swingPose, chargePose } from './avatarCombat';

// Dirección del filo (rotar +Y por el cuaternión de la pose): +X=izq, +Y=arriba, +Z=frente.
function dirOf(s: { quat: [number, number, number, number] }): [number, number, number] {
  const [x, y, z, w] = s.quat;
  const v: [number, number, number] = [0, 1, 0];
  const tx = 2 * (y * v[2] - z * v[1]);
  const ty = 2 * (z * v[0] - x * v[2]);
  const tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx)];
}
const bladeDir = (kind: number, e: number): [number, number, number] => dirOf(swingPose(kind, e));
const chargeDir = (nextLight: number, heldMs: number): [number, number, number] => dirOf(chargePose(nextLight, heldMs));
const win = (k: number) => actionWindowsMs(DEFAULT_WEAPON, k)!;

test('swingPose: oculto en NONE / desconocida / pasada la duración', () => {
  assert.equal(swingPose(ActionKind.NONE, 0).visible, false);
  assert.equal(swingPose(999, 100).visible, false);
  const w = win(ActionKind.LIGHT1);
  assert.equal(swingPose(ActionKind.LIGHT1, 0).visible, true);
  assert.equal(swingPose(ActionKind.LIGHT1, w.total).visible, false);
});

test('L1: HORIZONTAL izq→der, TERMINA a la derecha y NO vuelve al centro (regresión)', () => {
  const w = win(ActionKind.LIGHT1);
  const from = bladeDir(ActionKind.LIGHT1, w.startup * 0.5); // startup: mantiene el origen
  const to = bladeDir(ActionKind.LIGHT1, w.startup + w.active + 1); // recovery: mantiene el destino
  const late = bladeDir(ActionKind.LIGHT1, w.startup + w.active + w.recovery * 0.9);
  assert.ok(from[0] > 0.5, 'origen a la izquierda (+X)');
  assert.ok(to[0] < -0.5, 'destino a la derecha (−X)');
  assert.ok(Math.abs(from[1]) < 0.2 && Math.abs(to[1]) < 0.2, 'horizontal (dy≈0)');
  assert.ok(late[0] < -0.5, 'AL FINAL sigue a la derecha — NO vuelve al centro');
});

test('L1: sin movimiento inicial ni final — se mantiene quieto en startup y en recovery', () => {
  const w = win(ActionKind.LIGHT1);
  const a = bladeDir(ActionKind.LIGHT1, w.startup * 0.2);
  const b = bladeDir(ActionKind.LIGHT1, w.startup * 0.8);
  assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-6, 'startup: quieto en el origen');
  const c = bladeDir(ActionKind.LIGHT1, w.startup + w.active + w.recovery * 0.2);
  const d = bladeDir(ActionKind.LIGHT1, w.startup + w.active + w.recovery * 0.8);
  assert.ok(Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2]) < 1e-6, 'recovery: quieto en el destino');
});

test('L2: ESPEJO de L1 — empieza a la DERECHA y va a la izquierda', () => {
  const w = win(ActionKind.LIGHT2);
  const from = bladeDir(ActionKind.LIGHT2, w.startup * 0.5);
  const to = bladeDir(ActionKind.LIGHT2, w.startup + w.active + 1);
  assert.ok(from[0] < -0.5, 'origen a la derecha (= fin de L1)');
  assert.ok(to[0] > 0.5, 'destino a la izquierda');
});

test('L3: DIAGONAL ASCENDENTE — abajo-izquierda → arriba-derecha', () => {
  const w = win(ActionKind.LIGHT3);
  const from = bladeDir(ActionKind.LIGHT3, w.startup * 0.5);
  const to = bladeDir(ActionKind.LIGHT3, w.startup + w.active + 1);
  assert.ok(from[0] > 0.4 && from[1] < 0, 'origen: izquierda y ABAJO');
  assert.ok(to[0] < -0.4 && to[1] > 0, 'destino: derecha y ARRIBA');
});

test('L4: ESPEJO de L3 — abajo-derecha → arriba-izquierda', () => {
  const w = win(ActionKind.LIGHT4);
  const from = bladeDir(ActionKind.LIGHT4, w.startup * 0.5);
  const to = bladeDir(ActionKind.LIGHT4, w.startup + w.active + 1);
  assert.ok(from[0] < -0.4 && from[1] < 0, 'origen: derecha y ABAJO');
  assert.ok(to[0] > 0.4 && to[1] > 0, 'destino: izquierda y ARRIBA');
});

test('FUERTE: OVERHEAD — alzado arriba/atrás → cae abajo/al frente (admite algo de inclinación lateral)', () => {
  const w = win(ActionKind.HEAVY);
  const from = bladeDir(ActionKind.HEAVY, w.startup * 0.5);
  const to = bladeDir(ActionKind.HEAVY, w.startup + w.active + 1);
  // Esencia del overhead (robusta al tuning de inclinación de Carlos): alza arriba → cae abajo, hacia el frente.
  assert.ok(from[1] > 0.3, 'origen ALZADO (arriba)');
  assert.ok(to[1] < 0, 'destino ABAJO (cae)');
  assert.ok(to[2] > from[2], 'termina más al FRENTE que empieza (chop hacia adelante)');
});

test('PARRY «Juicio»: GUARDA — el filo SUBE a una guarda alzada durante el active (no cae como el fuerte)', () => {
  const w = win(ActionKind.PARRY);
  assert.equal(swingPose(ActionKind.PARRY, 0).visible, true, 'visible desde el startup');
  assert.equal(swingPose(ActionKind.PARRY, w.total).visible, false, 'oculto al terminar');
  const from = bladeDir(ActionKind.PARRY, w.startup * 0.5); // startup: mantiene el origen
  const to = bladeDir(ActionKind.PARRY, w.startup + w.active + 1); // recovery: mantiene el destino
  assert.ok(from[1] > 0, 'origen ya ALZADO (guarda al frente)');
  assert.ok(to[1] > from[1], 'SUBE durante el active (desvío hacia arriba)');
});

// ── CARGA (D159): mantener el clic izq. Bajo el umbral = quieta en el origen del próximo ligero; sobre el
//    umbral = sube al windup del fuerte. Enlaza sin salto con swingPose (mismo `from`). ──
const CHARGE = DEFAULT_WEAPON.chargeMs;

test('CARGA: bajo el umbral, la espada está QUIETA en el origen del próximo ligero (= swing sin salto)', () => {
  assert.equal(chargePose(ActionKind.LIGHT1, 0).visible, true, 'visible desde el press');
  const a = chargeDir(ActionKind.LIGHT1, 0);
  const b = chargeDir(ActionKind.LIGHT1, CHARGE - 1); // aún en zona ligera
  assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-6, 'no se mueve bajo el umbral');
  // Enlaza con el swing: la carga muestra el MISMO origen que arranca el ligero al soltar (sin snap).
  const light1From = bladeDir(ActionKind.LIGHT1, win(ActionKind.LIGHT1).startup * 0.5);
  assert.ok(Math.hypot(a[0] - light1From[0], a[1] - light1From[1], a[2] - light1From[2]) < 1e-6, 'carga == origen del L1');
});

test('CARGA: pasado el umbral, la hoja SUBE al windup del fuerte y se queda (= empalma con el fuerte)', () => {
  const low = chargeDir(ActionKind.LIGHT1, CHARGE - 1); // aún ligero (horizontal, dy≈0)
  const risen = chargeDir(ActionKind.LIGHT1, CHARGE + 400); // ya arriba (windup)
  assert.ok(risen[1] > low[1] + 0.5, 'SUBE al cruzar el umbral (dy sube mucho)');
  // Ya cargado == el origen del FUERTE (arranca el chop sin salto al soltar).
  const heavyFrom = bladeDir(ActionKind.HEAVY, win(ActionKind.HEAVY).startup * 0.5);
  const held = chargeDir(ActionKind.LIGHT1, CHARGE + 2000);
  assert.ok(Math.hypot(held[0] - heavyFrom[0], held[1] - heavyFrom[1], held[2] - heavyFrom[2]) < 1e-6, 'cargado == windup del fuerte');
});
