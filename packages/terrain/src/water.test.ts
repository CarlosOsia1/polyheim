/**
 * Agua procedural (S4.3 / D116) — contrato duro: DETERMINISMO bit a bit (cliente=servidor), el mundo
 * SECO salvo el lago-test, tallado SOLO local (golden de `heightAt` intacto) y superficie continua
 * (sin costura). El fingerprint dorado se rompe A PROPÓSITO si cambia la generación del agua.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { waterLevelAt, shoreWarp, LAKE_TEST, LAKE_TEST_2, WATER_KIND } from './water';
import { heightAt, surfaceHeightAt } from './height';
import { waterBaseAt } from './biome/cells';

const SEED = 1337;

test('waterLevelAt: mundo SECO salvo el lago-test (null casi en todas partes)', () => {
  assert.equal(waterLevelAt(SEED, 0, 0), null); // el claro
  assert.equal(waterLevelAt(SEED, 500, 500), null);
  assert.equal(waterLevelAt(SEED, 200, -120), null); // el punto del golden de surfaceHeightAt: SECO
});

test('lago-test: nadable (≥3 m) en el centro, tipo lago, superficie sobre el fondo tallado', () => {
  const c = waterLevelAt(SEED, LAKE_TEST.cx, LAKE_TEST.cz);
  assert.ok(c, 'hay agua en el centro del lago');
  assert.equal(c.kind, WATER_KIND.lake);
  assert.ok(c.depth >= 3, `profundidad nadable en el centro (${c.depth.toFixed(2)} m ≥ 3, D46)`);
  assert.ok(
    surfaceHeightAt(SEED, LAKE_TEST.cx, LAKE_TEST.cz) < c.level,
    'el fondo tallado queda por debajo de la superficie del agua',
  );
});

test('lago 2 (S5): nadable y en BIOMA DISTINTO → color de agua DISTINTO (D117 se ve de verdad)', () => {
  const c = waterLevelAt(SEED, LAKE_TEST_2.cx, LAKE_TEST_2.cz);
  assert.ok(c, 'hay agua en el centro del lago 2');
  assert.ok(c!.depth >= 3, `lago 2 nadable (${c!.depth.toFixed(2)} m ≥ 3)`);
  // El punto de tener 2 lagos: que el color base del agua CAMBIE con el bioma (regla D117).
  const col1 = waterBaseAt(SEED, LAKE_TEST.cx, LAKE_TEST.cz);
  const col2 = waterBaseAt(SEED, LAKE_TEST_2.cx, LAKE_TEST_2.cz);
  assert.notEqual(col1, col2, `los 2 lagos deben tener color de agua DISTINTO (bioma distinto): ${col1} == ${col2}`);
});

test('surfaceHeightAt: tallado SOLO dentro del lago; == heightAt fuera (golden de relieve intacto)', () => {
  // Fuera del lago el tallado es 0 → surfaceHeightAt == heightAt (así el golden dorado no se toca).
  assert.equal(surfaceHeightAt(SEED, 200, -120), heightAt(SEED, 200, -120));
  assert.equal(surfaceHeightAt(SEED, 0, 0), heightAt(SEED, 0, 0));
  assert.equal(surfaceHeightAt(SEED, 1000, 1000), heightAt(SEED, 1000, 1000));
  // Dentro del lago: surfaceHeightAt < heightAt (terreno bajado para formar la cuenca).
  assert.ok(
    surfaceHeightAt(SEED, LAKE_TEST.cx, LAKE_TEST.cz) < heightAt(SEED, LAKE_TEST.cx, LAKE_TEST.cz),
  );
});

test('surfaceHeightAt: continua alrededor de la cuenca (smoothstep C1, sin costura)', () => {
  const eps = 0.01;
  for (let a = 0; a < Math.PI * 2; a += 0.4) {
    for (const r of [LAKE_TEST.rWater, LAKE_TEST.rRim, LAKE_TEST.rBlend]) {
      const x = LAKE_TEST.cx + Math.cos(a) * r;
      const z = LAKE_TEST.cz + Math.sin(a) * r;
      const d = Math.abs(surfaceHeightAt(SEED, x + eps, z) - surfaceHeightAt(SEED, x - eps, z));
      assert.ok(d < 0.5, `costura en la cuenca (a=${a.toFixed(1)}, r=${r}, Δ=${d})`);
    }
  }
});

test('CONTENCIÓN (orilla orgánica): el labio contiene el agua en TODO el perímetro', () => {
  // La orilla ya NO es un círculo → no se puede muestrear el anillo geométrico rWater+0.5 (habría bahías
  // con agua ahí). Se MARCHA cada rayo hacia afuera: se localiza la orilla real (último punto con agua) y
  // se exige que en la banda del labio (fuera del agua, hacia rRim) el terreno diseñado supere el nivel.
  const level = waterLevelAt(SEED, LAKE_TEST.cx, LAKE_TEST.cz)!.level;
  for (let a = 0; a < Math.PI * 2; a += 0.15) {
    const ux = Math.cos(a);
    const uz = Math.sin(a);
    let lastWet = -1;
    let lipMax = -Infinity;
    for (let r = LAKE_TEST.rWater - 6; r <= LAKE_TEST.rRim + 4; r += 0.25) {
      const x = LAKE_TEST.cx + ux * r;
      const z = LAKE_TEST.cz + uz * r;
      if (waterLevelAt(SEED, x, z)) lastWet = r;
      else lipMax = Math.max(lipMax, surfaceHeightAt(SEED, x, z));
    }
    assert.ok(lastWet > 0, `hay agua en el rayo a=${a.toFixed(2)}`);
    assert.ok(
      lipMax > level,
      `el labio NO contiene el agua en a=${a.toFixed(2)} (labio ${lipMax.toFixed(2)} ≤ nivel ${level.toFixed(2)}) → flotaría`,
    );
  }
});

test('FORMA ORGÁNICA: sin islas (el agua no reaparece tras tierra en ningún rayo)', () => {
  // dEff monótona por rayo ⇒ un solo contorno de agua. Si el agua reaparece tras un tramo seco a lo largo
  // de un rayo saliente, hay un anillo/isla (|∇shoreWarp| pasó de 1). Barrido angular fino.
  for (let a = 0; a < Math.PI * 2; a += 0.05) {
    const ux = Math.cos(a);
    const uz = Math.sin(a);
    let sawWet = false;
    let sawDryAfterWet = false;
    let refill = false;
    for (let r = 0.3; r <= LAKE_TEST.rBlend; r += 0.25) {
      const wet = waterLevelAt(SEED, LAKE_TEST.cx + ux * r, LAKE_TEST.cz + uz * r) != null;
      if (wet) {
        if (sawDryAfterWet) refill = true;
        sawWet = true;
      } else if (sawWet) {
        sawDryAfterWet = true;
      }
    }
    assert.ok(!refill, `el agua reaparece tras tierra en a=${a.toFixed(2)} → isla/anillo (subió |∇shoreWarp|)`);
  }
});

test('FORMA: |∇shoreWarp| < 0.9 (margen anti-islas — subir amp/freq sin re-medir FALLA aquí)', () => {
  // Cota dura de Lipschitz: dEff = d + shoreWarp es monótona por rayo sii |∇shoreWarp| < 1. Se exige un
  // margen (0.9) para que un futuro «subir amp» que se acerque al límite rompa CI ANTES de crear islas.
  const h = 0.1;
  let maxG = 0;
  for (let x = LAKE_TEST.cx - 56; x <= LAKE_TEST.cx + 56; x += 0.5) {
    for (let z = LAKE_TEST.cz - 56; z <= LAKE_TEST.cz + 56; z += 0.5) {
      const d = Math.hypot(x - LAKE_TEST.cx, z - LAKE_TEST.cz);
      if (d < 12 || d > LAKE_TEST.rBlend + 6) continue;
      const gx = (shoreWarp(SEED, x + h, z) - shoreWarp(SEED, x - h, z)) / (2 * h);
      const gz = (shoreWarp(SEED, x, z + h) - shoreWarp(SEED, x, z - h)) / (2 * h);
      maxG = Math.max(maxG, Math.hypot(gx, gz));
    }
  }
  assert.ok(maxG < 0.9, `|∇shoreWarp| máx ${maxG.toFixed(3)} ≥ 0.9 → riesgo de islas; baja amp o freq y re-mide`);
});

test('waterLevelAt: DETERMINISTA — fingerprint dorado bit-exacto (cliente=servidor)', () => {
  // Malla densa cubriendo el lago; suma de nivel + profundidad ponderada. Un cambio en la generación
  // del agua rompe esto a PROPÓSITO (mismo guardián que el fingerprint de heightAt).
  const fp = (): { fp: number; wet: number } => {
    let f = 0;
    let wet = 0;
    for (let x = LAKE_TEST.cx - 50; x <= LAKE_TEST.cx + 50; x += 2) {
      for (let z = LAKE_TEST.cz - 50; z <= LAKE_TEST.cz + 50; z += 2) {
        const w = waterLevelAt(SEED, x, z);
        if (w) {
          f += w.level + w.depth * 7.0;
          wet++;
        }
      }
    }
    return { fp: f, wet };
  };
  const a = fp();
  const b = fp();
  assert.ok(a.wet > 50, `el lago tiene extensión nadable (${a.wet} muestras con agua)`);
  assert.equal(a.fp, b.fp, 'determinista: dos evaluaciones dan el MISMO fingerprint');
  // Golden dorado bit-exacto (cuenca contenida de ORILLA ORGÁNICA, S5). Un cambio en la generación del
  // agua —incluida la config de forma SHORE (amp/freq/oct/gain)— lo rompe a PROPÓSITO: re-medir y re-bendecir.
  assert.equal(a.fp, 4022.8501037552483, 'fingerprint dorado del lago-test');
  assert.equal(a.wet, 385, 'extensión dorada del lago-test');
});
