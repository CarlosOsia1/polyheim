import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zoomedFovDeg, sensScaleForFov, ZOOM_MAGNIFICATION } from './zoom';

/**
 * zoom (estilo OptiFine) — helpers PUROS: el FOV con zoom es un telefoto óptico real (~4×) y la
 * sensibilidad del ratón baja en proporción para que la velocidad angular en pantalla sea constante.
 */

const BASE = 50; // FOV base del mundo (WorldCanvas)

test('el FOV con zoom es menor que el base y positivo', () => {
  const z = zoomedFovDeg(BASE);
  assert.ok(z > 0 && z < BASE, `zoomFov=${z}`);
});

test('la magnificación óptica real es ZOOM_MAGNIFICATION (tan(base/2)/tan(zoom/2))', () => {
  const z = zoomedFovDeg(BASE, ZOOM_MAGNIFICATION);
  const mag = Math.tan((BASE * Math.PI) / 360) / Math.tan((z * Math.PI) / 360);
  assert.ok(Math.abs(mag - ZOOM_MAGNIFICATION) < 1e-6, `mag=${mag}`);
});

test('sin zoom la sensibilidad es 1; con zoom baja ~1/magnificación', () => {
  assert.ok(Math.abs(sensScaleForFov(BASE, BASE) - 1) < 1e-9);
  const z = zoomedFovDeg(BASE);
  const scale = sensScaleForFov(z, BASE);
  assert.ok(Math.abs(scale - 1 / ZOOM_MAGNIFICATION) < 1e-6, `scale=${scale}`);
  assert.ok(scale < 1, 'apuntar con zoom debe ser más lento (preciso)');
});

test('base degenerada (≤0) ⇒ escala 1 (defensivo)', () => {
  assert.equal(sensScaleForFov(10, 0), 1);
});
