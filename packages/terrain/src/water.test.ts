/**
 * Agua procedural (S4.3 / D116 · D145: SOLO RÍOS) — contrato duro: DETERMINISMO bit a bit (cliente=servidor),
 * el mundo SECO salvo los cauces, tallado SOLO local (golden de `heightAt` intacto). El fingerprint dorado se
 * rompe A PROPÓSITO si cambia la generación del agua.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { waterLevelAt, WATER_KIND, RIVER_WATER_MARGIN } from './water';
import { RIVER_VALLEY_HALF } from './riverNet';
import { heightAt, surfaceHeightAt } from './height';

const SEED = 1337;

test('RIVER_WATER_MARGIN == RIVER_VALLEY_HALF (el corredor de agua ES el pie del valle, D126)', () => {
  // El literal en water.ts es a PROPÓSITO: leer el binding de riverNet al CARGAR el módulo revienta por TDZ
  // cuando el ciclo ESM height↔water↔riverNet se evalúa entrando por riverNet (lo hace riverNet.test.ts).
  // Este guardián mantiene la igualdad sin acoplar la carga. Si cambias una, cambia la otra.
  assert.equal(RIVER_WATER_MARGIN, RIVER_VALLEY_HALF, 'corredor de agua == semiancho del valle');
});

test('waterLevelAt: tierra seca donde no hay río (claro-origen + fuera del dominio)', () => {
  assert.equal(waterLevelAt(SEED, 0, 0), null); // el claro-origen (spawn SECO, sin ríos — D124)
  assert.equal(waterLevelAt(SEED, 2000, -600), null); // fuera del dominio de hidrología (|x|>1536)
  assert.equal(waterLevelAt(SEED, -2000, 800), null);
});

test('surfaceHeightAt: tallado SOLO en los cauces; == heightAt en tierra seca (relieve intacto)', () => {
  // Lejos de los ríos el tallado es 0 → surfaceHeightAt == heightAt (el agua talla surfaceHeightAt, NUNCA
  // heightAt → el golden de relieve no se toca).
  assert.equal(surfaceHeightAt(SEED, 0, 0), heightAt(SEED, 0, 0)); // claro-origen (spawn seco)
  assert.equal(surfaceHeightAt(SEED, 2000, 2000), heightAt(SEED, 2000, 2000)); // fuera del dominio
  assert.equal(surfaceHeightAt(SEED, -2000, 800), heightAt(SEED, -2000, 800)); // fuera del dominio
});

test('ríos por DRENAJE (D125): existen, son VENAS (no un mar), con cauce, y DETERMINISTAS', () => {
  // Barrido grueso del dominio del piso: cuenta muestras de RÍO vs tierra, cobertura, profundidad y fingerprint.
  const scan = (): { river: number; land: number; maxDepth: number; fp: number } => {
    let river = 0;
    let land = 0;
    let maxDepth = 0;
    let fp = 0;
    const STEP = 16;
    for (let x = -1500; x <= 1500; x += STEP) {
      for (let z = -1500; z <= 1500; z += STEP) {
        const w = waterLevelAt(SEED, x, z);
        if (w && w.kind === WATER_KIND.river) {
          river++;
          if (w.depth > maxDepth) maxDepth = w.depth;
          fp += w.level + w.depth * 7.0 + x * 0.001 + z * 0.0007;
        } else if (!w) {
          land++;
        }
      }
    }
    return { river, land, maxDepth, fp };
  };
  const a = scan();
  const b = scan();
  const coverage = a.river / (a.river + a.land);
  console.log(`  · ríos: ${a.river} muestras · cobertura ${(coverage * 100).toFixed(1)}% · prof. máx ${a.maxDepth.toFixed(2)} m`);
  assert.ok(a.river > 100, `hay una RED de ríos larga en el piso (${a.river} muestras de río)`);
  assert.ok(coverage < 0.12, `los ríos son VENAS, no un mar (cobertura ${(coverage * 100).toFixed(1)}%)`);
  assert.ok(a.maxDepth > 1.1, `los cauces tienen profundidad nadable (máx ${a.maxDepth.toFixed(2)} m)`);
  assert.equal(a.fp, b.fp, 'DETERMINISTA: dos barridos dan el MISMO fingerprint (cliente=servidor)');
  // Golden bit-exacto de la generación de ríos por DRENAJE (el guardián C=S del agua). D145: SOLO ríos — los
  // lagos (test y procedurales) se eliminaron por decisión de Carlos; re-bendecido para el mundo solo-ríos.
  assert.equal(a.fp, 6139.479533689693, `river fp=${a.fp}`);
});
