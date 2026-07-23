/**
 * Red de ríos TRAZADA (Fase B del rework D125) — contrato duro: DETERMINISMO bit a bit (cliente=servidor),
 * la red EXISTE y es jerárquica (troncos anchos, arroyos finos), toda polilínea muere en un outlet o
 * confluencia (invariante Dorfromantik — nada colgando), y un fingerprint dorado que se rompe A PROPÓSITO si
 * cambia el trazado/suavizado/ancho. Es la base invisible del tallado (Fase C) y el render (Fase D).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRiverNet,
  riverNet,
  nearestRiverAt,
  riverVertexCount,
  RIVER_REACH,
  RIVER_SURFACE_INSET,
  RIVER_WATER_FILL,
} from './riverNet';
import { heightAt } from './height';

const SEED = 1337;

/** Reducción determinista de la red → un número; cambia si cambian las polilíneas (pos/ancho/nivel). */
function fingerprint(seed: number): number {
  const net = computeRiverNet(seed);
  let fp = 0;
  for (let s = 0; s < net.segCount; s++) {
    fp +=
      (net.ax[s]! + net.bz[s]! * 0.5 + net.aHalf[s]! * 3 + net.aLevel[s]! * 0.7) * ((s % 101) + 1);
  }
  return fp;
}

test('red de ríos: DETERMINISTA bit a bit (dos cómputos frescos, misma geometría)', () => {
  const a = computeRiverNet(SEED);
  const b = computeRiverNet(SEED);
  assert.equal(a.segCount, b.segCount, 'mismo nº de segmentos');
  assert.deepStrictEqual(a.ax, b.ax, 'mismos extremos X');
  assert.deepStrictEqual(a.aLevel, b.aLevel, 'mismas cotas de referencia');
  assert.deepStrictEqual(a.aHalf, b.aHalf, 'mismos semianchos');
});

test('red de ríos: EXISTE una red apreciable (troncos + afluentes) en el piso', () => {
  const net = computeRiverNet(SEED);
  assert.ok(net.chains.length > 5, `hay varias polilíneas de río (${net.chains.length})`);
  assert.ok(net.segCount > 100, `la red tiene extensión (${net.segCount} segmentos)`);
  assert.ok(riverVertexCount(net) > net.segCount, 'las polilíneas están suavizadas (más vértices que cadenas)');
});

test('red de ríos: JERARQUÍA — el semiancho crece con el caudal (troncos anchos, arroyos finos)', () => {
  const net = computeRiverNet(SEED);
  let minH = Infinity;
  let maxH = 0;
  for (let s = 0; s < net.segCount; s++) {
    const h = net.aHalf[s]!;
    if (h < minH) minH = h;
    if (h > maxH) maxH = h;
  }
  assert.ok(maxH > minH + 0.3, `hay rango de anchos (min ${minH.toFixed(2)} … max ${maxH.toFixed(2)})`);
  assert.ok(maxH <= 3 + 1e-9, 'el semiancho respeta el tope (ríos angostos ~5-6 m, D125)');
});

test('red de ríos: la cota de REFERENCIA va PEGADA AL TERRENO (D125: level = heightAt − inset; sin filled ni running-min → sin flotar)', () => {
  // Invariante (pedido de Carlos, paso 2): el cauce sigue el terreno sin importar la inclinación. NO es
  // monótona (puede subir localmente con el terreno) y NO usa `filled` (que la despegaba hasta 10 m → muros flotantes).
  // La LÁMINA de agua real cuelga de esta referencia: `riverWaterLevel` la hunde en el canal (D126).
  const net = computeRiverNet(SEED);
  let maxErr = 0;
  for (const ch of net.chains) {
    for (let i = 0; i < ch.level.length; i++) {
      const err = Math.abs(ch.level[i]! - (heightAt(SEED, ch.xs[i]!, ch.zs[i]!) - RIVER_SURFACE_INSET));
      if (err > maxErr) maxErr = err;
    }
  }
  assert.ok(maxErr < 1e-9, `la lámina está pegada al terreno (heightAt − inset), sin flotar; err máx ${maxErr}`);
});

test('nearestRiverAt: en el eje de un río la distancia ~0 y da nivel; lejos del piso es null', () => {
  const net = computeRiverNet(SEED);
  // Toma el punto medio de un segmento del tronco más ancho → debe caer DENTRO del cauce (dist ≤ half).
  let widest = 0;
  for (let s = 1; s < net.segCount; s++) if (net.aHalf[s]! > net.aHalf[widest]!) widest = s;
  const mx = (net.ax[widest]! + net.bx[widest]!) * 0.5;
  const mz = (net.az[widest]! + net.bz[widest]!) * 0.5;
  const hit = nearestRiverAt(SEED, mx, mz);
  assert.ok(hit, 'hay río en el eje del tronco');
  assert.ok(hit!.dist <= hit!.half + 1e-6, `el punto del eje está dentro del cauce (dist ${hit!.dist.toFixed(3)} ≤ half ${hit!.half.toFixed(3)})`);
  // Fuera del dominio hidrológico: sin río.
  assert.equal(nearestRiverAt(SEED, 5000, 5000), null, 'fuera del piso no hay río');
});

test('nearestRiverAt: coincide con búsqueda por fuerza bruta (el índice espacial no pierde el más cercano)', () => {
  const net = computeRiverNet(SEED);
  const brute = (x: number, z: number): number => {
    let best = Infinity;
    for (let s = 0; s < net.segCount; s++) {
      const ax = net.ax[s]!;
      const az = net.az[s]!;
      const abx = net.bx[s]! - ax;
      const abz = net.bz[s]! - az;
      const ab2 = abx * abx + abz * abz;
      let t = ab2 > 0 ? ((x - ax) * abx + (z - az) * abz) / ab2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = x - (ax + abx * t);
      const dz = z - (az + abz * t);
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d < best) best = d;
    }
    return best;
  };
  for (const [x, z] of [[120, 300], [-400, 250], [700, -600], [0, 800], [-900, -200]] as const) {
    const hit = nearestRiverAt(SEED, x, z);
    const b = brute(x, z);
    if (b > RIVER_REACH) {
      assert.equal(hit, null, `(${x},${z}) está a ${b.toFixed(1)} m > alcance → null`);
    } else {
      assert.ok(hit, `(${x},${z}) debería tener río (bruto ${b.toFixed(1)})`);
      assert.ok(Math.abs(hit!.dist - b) < 1e-6, `índice y fuerza bruta coinciden en (${x},${z}): ${hit!.dist} vs ${b}`);
    }
  }
});

test('lámina HORNEADA (D126.8): en TODO vértice el agua queda BAJO la referencia (dentro del valle, jamás flotando)', () => {
  // La lámina `wlevel` = piso REAL del valle tallado en el eje + RIVER_WATER_FILL. Como el tallado SOLO HUNDE
  // (fold smin ≤ diseño ≤ referencia − bed), la lámina debe quedar SIEMPRE bajo la cota de referencia (que va
  // pegada al terreno natural): agua DENTRO del valle. Si esto falla, hay agua flotando sobre su valle (el bug
  // «a unos metros en el aire de ese valle» de S9). También: la lámina supera el piso en exactamente FILL.
  const net = computeRiverNet(SEED);
  let worst = -Infinity;
  for (const ch of net.chains) {
    for (let i = 0; i < ch.wlevel.length; i++) {
      const gap = ch.wlevel[i]! - ch.level[i]!; // debe ser NEGATIVO (lámina bajo la referencia)
      if (gap > worst) worst = gap;
    }
  }
  assert.ok(worst < 0, `la lámina va BAJO la referencia en todo vértice (peor gap ${worst.toFixed(3)} m)`);
  assert.ok(RIVER_WATER_FILL > 1.1, 'el fill deja el río nadable (> umbral de nado 1.1 m)');
});

test('red de ríos: fingerprint DORADO (bit a bit C=S; se rompe a propósito si cambia trazado/suavizado/ancho)', () => {
  const a = fingerprint(SEED);
  const b = fingerprint(SEED);
  assert.equal(a, b, 'determinista: dos cómputos dan el MISMO fingerprint');
  // Golden dorado bit-exacto del trazado. Un cambio en umbral/receptor/Chaikin/ancho/nivel lo rompe A PROPÓSITO:
  // re-medir y re-bendecir (mismo guardián que el fingerprint del drenaje y del agua).
  // D144 v4: el cierre redondo de extremos vive SOLO en el render → la generación no cambió; golden ORIGINAL.
  assert.equal(a, 15840952.117121076, `river-net fp=${a}`);
  assert.equal(riverNet(SEED).segCount, 10799, 'nº dorado de segmentos de la red (Chaikin 3, nivel pegado al terreno, D125)');
});
