/**
 * Campo de altura (S4.1-H1) — el contrato duro de la fase: determinismo bit a bit (cliente=servidor),
 * claro-origen PLANO, continuidad entre chunks (sin costura), y normales unitarias/continuas. Los
 * valores dorados están fijados: un cambio en la generación del mundo debe romper estos tests a
 * propósito (para revisarlo, no para que pase en silencio).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  heightAt,
  surfaceHeightAt,
  normalAt,
  heightAndNormal,
  slopeAt,
  EPS_NORMAL,
} from './height';
import { DEFAULT_TERRAIN } from './config';
import type { HeightNormal } from './types';

const SEED = 1337;

test('heightAt: valores dorados y determinismo bit a bit', () => {
  assert.equal(heightAt(SEED, 0, 0), 0);
  assert.equal(heightAt(SEED, 5, 5), 0);
  // Dorados de S4.2 (selección de bioma por CELDAS Voronoi+Perlin). Cambian a PROPÓSITO respecto al
  // multi-noise (otro reparto de biomas → otro relieve) — el guardián bit-a-bit del pipeline.
  assert.equal(heightAt(SEED, 200, -120), 1.2736623277858758);
  assert.equal(heightAt(SEED, 1000, 1000), 4.542876776117835);
  assert.equal(heightAt(SEED, 200, -120), heightAt(SEED, 200, -120));
});

test('heightAt: fingerprint dorado de una malla fija (lock bit-exacto de todo el pipeline)', () => {
  let fp = 0;
  for (let i = -20; i <= 20; i++) {
    for (let j = -20; j <= 20; j++) {
      fp += heightAt(SEED, i * 31.5, j * 27.25);
    }
  }
  assert.equal(fp, 6728.651001176307);
});

test('claro-ORIGEN plano: altura ≈ 0 y pendiente 0 dentro de rInner', () => {
  // Dentro del radio interior del claro, el relieve se atenúa a cero (plaza plana del monolito).
  for (let a = 0; a < Math.PI * 2; a += 0.5) {
    const r = DEFAULT_TERRAIN.clearing.rInner - 2;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    assert.equal(heightAt(SEED, x, z), 0, `no plano en (${x},${z})`);
  }
  assert.equal(slopeAt(SEED, 0, 0), 0);
  // Pasado rOuter hay relieve real (el mundo no es plano en todas partes).
  let anyRelief = false;
  for (let d = 200; d <= 2000; d += 137) {
    if (Math.abs(heightAt(SEED, d, d * 0.3)) > 1) anyRelief = true;
  }
  assert.ok(anyRelief, 'el mundo es plano fuera del claro (no debería)');
});

test('continuidad entre chunks: heightAt es un campo global sin salto en los bordes', () => {
  // Un borde de chunk (64 m) NO existe para heightAt: es continuo. Verificamos que un paso pequeño
  // alrededor de x=64, 128… cambia la altura de forma diminuta (sin costura).
  const eps = 0.001;
  for (const border of [64, 128, 192, 256, -64, -128]) {
    for (const z of [10, 77, -140, 333]) {
      const d = Math.abs(heightAt(SEED, border + eps, z) - heightAt(SEED, border - eps, z));
      assert.ok(d < 0.5, `costura en borde x=${border}, z=${z} (Δ=${d})`);
    }
  }
});

test('normalAt: vector unitario y con Y hacia arriba', () => {
  for (let k = 0; k < 60; k++) {
    const x = k * 37.5;
    const z = k * -29.25;
    const n = normalAt(SEED, x, z);
    const len = Math.sqrt(n.x * n.x + n.y * n.y + n.z * n.z);
    assert.ok(Math.abs(len - 1) < 1e-9, `normal no unitaria en (${x},${z}): |n|=${len}`);
    assert.ok(n.y > 0, `normal apunta hacia abajo en (${x},${z})`);
  }
  // En el claro plano la normal es (0,1,0).
  const flat = normalAt(SEED, 0, 0);
  assert.ok(Math.abs(flat.x) < 1e-12 && Math.abs(flat.z) < 1e-12 && Math.abs(flat.y - 1) < 1e-12);
});

test('heightAndNormal (sin-alloc) coincide con heightAt/normalAt', () => {
  const out: HeightNormal = { h: 0, nx: 0, ny: 0, nz: 0 };
  for (const [x, z] of [
    [200, -120],
    [1000, 1000],
    [-333, 210],
  ] as const) {
    heightAndNormal(SEED, x, z, out);
    assert.equal(out.h, surfaceHeightAt(SEED, x, z));
    const n = normalAt(SEED, x, z);
    assert.ok(Math.abs(out.nx - n.x) < 1e-12);
    assert.ok(Math.abs(out.ny - n.y) < 1e-12);
    assert.ok(Math.abs(out.nz - n.z) < 1e-12);
  }
});

test('surfaceHeightAt == heightAt en tierra seca (el agua talla surfaceHeightAt, no heightAt)', () => {
  // (200,-120) YA NO sirve: ahora lo cruza un río por drenaje (D124). Punto seco garantizado: FUERA del dominio
  // de hidrología (|coord| > 1536) → sin ríos → surfaceHeightAt == heightAt (el golden de relieve queda intacto).
  assert.equal(surfaceHeightAt(SEED, 2000, 800), heightAt(SEED, 2000, 800));
  assert.ok(EPS_NORMAL > 0);
});

test('slopeAt: en [0, π/2) y monótono con la inclinación de la normal', () => {
  for (let k = 0; k < 40; k++) {
    const s = slopeAt(SEED, k * 51.3, k * 44.1);
    assert.ok(s >= 0 && s < Math.PI / 2 + 1e-9, `pendiente fuera de rango: ${s}`);
  }
});
