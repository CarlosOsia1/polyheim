/**
 * verify-TERR-02.ts — VERIFICACIÓN ESCÉPTICA e INDEPENDIENTE del hallazgo TERR-02:
 * "cada promoción de LOD reemplaza en 1 frame la geometría/color de un parche (pop sin geomorph),
 *  L0 ~48 veces/km al caminar, el más cercano a ~105 m".
 *
 * Dos partes:
 *  A) RE-MEDICIÓN independiente de las promociones: en vez de instrumentar staging→chunks (como el
 *     auditor), se compara el CONJUNTO VISIBLE frame a frame. Un "SWAP de apariencia" es un tile que
 *     se vuelve visible este update cuya área YA estaba cubierta el update anterior por tiles visibles
 *     de OTRO nivel (split o merge). Eso excluye pop-ins frescos de horizonte. Se registra distancia
 *     al centro, distancia al BORDE más cercano (lo que de verdad ve el ojo) y si queda DELANTE del
 *     jugador (en el frustum al caminar hacia adelante).
 *  B) MAGNITUD del pop: para los tiles L0 realmente promovidos en A, se reconstruye la superficie
 *     ANTES (parche del padre L1: paso 4 m, triangulación real a-c-b/b-c-d) y DESPUÉS (L0: paso 2 m)
 *     y se mide |Δaltura| en una grilla de 1 m, el Δcolor de suelo (soilLinearAt, interpolado como lo
 *     hace el vertex attribute) y el Δ de normal por FACETA (flat shading: la iluminación por faceta
 *     cambia aunque Δh sea chico). Con eso se juzga si el pop es visible a ~105 m (o al borde ~70 m).
 *
 * Correr:  pnpm exec tsx apps/game-client/sim/verify-TERR-02.ts
 * Solo lectura del código fuente; no modifica nada.
 */

import * as THREE from 'three';
import { DEFAULT_WORLD_SEED } from '@polyheim/shared';
import { surfaceHeightAt, soilLinearAt } from '@polyheim/terrain';
import { TerrainManager } from '../src/world/chunks/TerrainManager';
import { DEFAULT_CLIPMAP } from '../src/world/chunks/clipmap';

type Entry = { mesh: THREE.Mesh; key: string; level: number; tx: number; tz: number };

const SEED = DEFAULT_WORLD_SEED;
const CFG = DEFAULT_CLIPMAP;
const BASE = CFG.baseTile; // 64
const MAXL = CFG.maxLevel; // 6
const DT = 1 / 60;

const keyNum = (l: number, tx: number, tz: number): number => (l * 8192 + (tx + 2048)) * 8192 + (tz + 2048);

function distToSquare(px: number, pz: number, ox: number, oz: number, s: number): number {
  const dx = Math.max(ox - px, 0, px - (ox + s));
  const dz = Math.max(oz - pz, 0, pz - (oz + s));
  return Math.hypot(dx, dz);
}

type Swap = {
  level: number;
  fromLevel: number; // nivel que cubría el área antes (split: level+1; merge: level-1)
  tx: number;
  tz: number;
  centerD: number;
  edgeD: number;
  ahead: boolean;
};

// ---------------- PARTE A: swaps de apariencia medidos sobre el conjunto visible ----------------
function walkAndCollect(
  name: string,
  x0: number,
  z0: number,
  dirX: number,
  dirZ: number,
  meters: number,
  speed: number,
): Swap[] {
  const scene = new THREE.Scene();
  const mgr = new TerrainManager(scene, SEED);
  const chunksMap = (mgr as unknown as { chunks: Map<string, Entry> }).chunks;
  const stagingMap = (mgr as unknown as { staging: Map<string, Entry> }).staging;

  let px = x0;
  let pz = z0;
  // warm-up hasta converger (la carga inicial no cuenta)
  for (let i = 0; i < 3000; i++) {
    mgr.update(px, pz, SEED);
    if (stagingMap.size === 0) {
      mgr.update(px, pz, SEED);
      if (stagingMap.size === 0) break;
    }
  }

  const visNow = new Map<number, Entry>(); // keyNum → entry visible
  const snapshot = (into: Map<number, Entry>): void => {
    into.clear();
    for (const e of chunksMap.values()) if (e.mesh.visible) into.set(keyNum(e.level, e.tx, e.tz), e);
  };
  let prevVis = new Map<number, Entry>();
  snapshot(prevVis);

  const swaps: Swap[] = [];
  const totalUpdates = Math.ceil(meters / (speed * DT));
  for (let upd = 0; upd < totalUpdates; upd++) {
    px += dirX * speed * DT;
    pz += dirZ * speed * DT;
    mgr.update(px, pz, SEED);
    snapshot(visNow);

    for (const [k, e] of visNow) {
      if (prevVis.has(k)) continue; // ya era visible
      // ¿su área estaba cubierta el frame pasado por OTRO nivel?
      const s = BASE * (1 << e.level);
      const ox = e.tx * s;
      const oz = e.tz * s;
      let fromLevel = -1;
      // (a) ancestro visible (split: p.ej. L1 cubría y ahora entra un hijo L0)
      for (let la = e.level + 1; la <= MAXL && fromLevel < 0; la++) {
        const sa = BASE * (1 << la);
        if (prevVis.has(keyNum(la, Math.floor(ox / sa), Math.floor(oz / sa)))) fromLevel = la;
      }
      // (b) los 4 hijos visibles (merge: 4×L(l-1) cubrían y ahora entra el padre L(l))
      if (fromLevel < 0 && e.level > 0) {
        const lc = e.level - 1;
        const c0 = keyNum(lc, e.tx * 2, e.tz * 2);
        const c1 = keyNum(lc, e.tx * 2 + 1, e.tz * 2);
        const c2 = keyNum(lc, e.tx * 2, e.tz * 2 + 1);
        const c3 = keyNum(lc, e.tx * 2 + 1, e.tz * 2 + 1);
        if (prevVis.has(c0) && prevVis.has(c1) && prevVis.has(c2) && prevVis.has(c3)) fromLevel = lc;
      }
      if (fromLevel < 0) continue; // pop-in fresco (horizonte), no es swap de apariencia
      const cx = ox + s / 2;
      const cz = oz + s / 2;
      const centerD = Math.hypot(cx - px, cz - pz);
      const edgeD = distToSquare(px, pz, ox, oz, s);
      const ahead = (cx - px) * dirX + (cz - pz) * dirZ > 0;
      swaps.push({ level: e.level, fromLevel, tx: e.tx, tz: e.tz, centerD, edgeD, ahead });
    }
    prevVis = new Map(visNow);
  }

  const km = meters / 1000;
  console.log(`\n=== A · ${name} (${meters} m a ${speed} m/s) ===`);
  const byLevel = new Map<number, Swap[]>();
  for (const s of swaps) {
    const arr = byLevel.get(s.level) ?? [];
    arr.push(s);
    byLevel.set(s.level, arr);
  }
  for (const [lvl, arr] of [...byLevel.entries()].sort((a, b) => a[0] - b[0])) {
    const ahead = arr.filter((s) => s.ahead);
    const minC = Math.min(...arr.map((s) => s.centerD));
    const minE = Math.min(...arr.map((s) => s.edgeD));
    const minEAhead = ahead.length ? Math.min(...ahead.map((s) => s.edgeD)) : NaN;
    const splits = arr.filter((s) => s.fromLevel > s.level).length;
    console.log(
      `L${lvl}: ${arr.length} swaps (${(arr.length / km).toFixed(1)}/km · ${((arr.length / (meters / speed))).toFixed(2)}/s) · splits ${splits} / merges ${arr.length - splits} · DELANTE ${ahead.length}/${arr.length} · dist mín centro ${minC.toFixed(0)} m · dist mín BORDE ${minE.toFixed(0)} m (delante: ${Number.isNaN(minEAhead) ? '—' : minEAhead.toFixed(0)} m)`,
    );
  }
  mgr.dispose();
  return swaps;
}

// ---------------- PARTE B: magnitud del pop L1→L0 sobre tiles realmente promovidos ----------------
// Interpolación EXACTA de la triangulación de buildTileGeometry: celda (i,j), triángulos a-c-b / b-c-d.
function makeSurface(originX: number, originZ: number, size: number, cells: number) {
  const step = size / cells;
  const side = cells + 1;
  const h = new Float64Array(side * side);
  const col = new Float32Array(side * side * 3);
  const tmp = new Float32Array(3);
  for (let j = 0; j <= cells; j++) {
    for (let i = 0; i <= cells; i++) {
      const wx = originX + i * step;
      const wz = originZ + j * step;
      h[j * side + i] = surfaceHeightAt(SEED, wx, wz);
      soilLinearAt(SEED, wx, wz, tmp, 0);
      const o = (j * side + i) * 3;
      col[o] = tmp[0]!;
      col[o + 1] = tmp[1]!;
      col[o + 2] = tmp[2]!;
    }
  }
  const sample = (lx: number, lz: number, out?: Float32Array): number => {
    // lx,lz locales 0..size → celda + baricéntricas de la triangulación real
    const fx = Math.min(lx / step, cells - 1e-9);
    const fz = Math.min(lz / step, cells - 1e-9);
    const i = Math.floor(fx);
    const j = Math.floor(fz);
    const u = fx - i;
    const v = fz - j;
    const A = j * side + i;
    const B = j * side + i + 1;
    const C = (j + 1) * side + i;
    const D = (j + 1) * side + i + 1;
    let wa = 0, wb = 0, wc = 0, wd = 0;
    if (u + v <= 1) {
      wa = 1 - u - v;
      wb = u;
      wc = v;
    } else {
      wd = u + v - 1;
      wb = 1 - v;
      wc = 1 - u;
    }
    if (out) {
      for (let c = 0; c < 3; c++)
        out[c] = wa * col[A * 3 + c]! + wb * col[B * 3 + c]! + wc * col[C * 3 + c]! + wd * col[D * 3 + c]!;
    }
    return wa * h[A]! + wb * h[B]! + wc * h[C]! + wd * h[D]!;
  };
  // normales por FACETA (flat shading) — 2 triángulos por celda
  const facetNormals = (): THREE.Vector3[] => {
    const out: THREE.Vector3[] = [];
    const p = (i: number, j: number) => new THREE.Vector3(i * step, h[j * side + i]!, j * step);
    for (let j = 0; j < cells; j++) {
      for (let i = 0; i < cells; i++) {
        const a = p(i, j), b = p(i + 1, j), c = p(i, j + 1), d = p(i + 1, j + 1);
        out.push(new THREE.Vector3().crossVectors(c.clone().sub(a), b.clone().sub(a)).normalize());
        out.push(new THREE.Vector3().crossVectors(c.clone().sub(b), d.clone().sub(b)).normalize());
      }
    }
    return out;
  };
  return { sample, facetNormals, step };
}

const lin2srgb = (c: number): number => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

function measurePop(tx: number, tz: number): {
  maxDh: number; meanDh: number; p95Dh: number;
  maxDc: number; meanDc: number;
  maxAng: number; meanAng: number; maxDLambert: number; meanDLambert: number;
} {
  const s0 = BASE; // 64
  const ox = tx * s0;
  const oz = tz * s0;
  // ANTES: padre L1 (128 m, 32 celdas → paso 4 m); el cuadrante correspondiente cubre este tile.
  const ptx = Math.floor(tx / 2);
  const ptz = Math.floor(tz / 2);
  const L1 = makeSurface(ptx * 128, ptz * 128, 128, 32);
  const offX = ox - ptx * 128; // 0 o 64: offset del cuadrante dentro del padre
  const offZ = oz - ptz * 128;
  // DESPUÉS: tile L0 (64 m, 32 celdas → paso 2 m)
  const L0 = makeSurface(ox, oz, 64, 32);

  // Δaltura y Δcolor en grilla de 1 m
  const dhs: number[] = [];
  let maxDc = 0;
  let sumDc = 0;
  let nDc = 0;
  const c0 = new Float32Array(3);
  const c1 = new Float32Array(3);
  for (let z = 0; z <= 64; z += 1) {
    for (let x = 0; x <= 64; x += 1) {
      const h0 = L0.sample(x, z, c0);
      const h1 = L1.sample(offX + x, offZ + z, c1);
      dhs.push(Math.abs(h0 - h1));
      // Δcolor en sRGB (lo que ve el ojo tras el tonemap aprox.) — máx por canal
      const dc = Math.max(
        Math.abs(lin2srgb(c0[0]!) - lin2srgb(c1[0]!)),
        Math.abs(lin2srgb(c0[1]!) - lin2srgb(c1[1]!)),
        Math.abs(lin2srgb(c0[2]!) - lin2srgb(c1[2]!)),
      );
      maxDc = Math.max(maxDc, dc);
      sumDc += dc;
      nDc++;
    }
  }
  dhs.sort((a, b) => a - b);
  const maxDh = dhs[dhs.length - 1]!;
  const meanDh = dhs.reduce((a, b) => a + b, 0) / dhs.length;
  const p95Dh = dhs[Math.floor(dhs.length * 0.95)]!;

  // Δ de iluminación por faceta (flat shading): compara la normal de cada faceta L0 con la de la
  // faceta L1 que cubre su centro; Lambert con sol a 45°.
  const sun = new THREE.Vector3(1, 1, 0.3).normalize();
  const n0 = L0.facetNormals(); // 32×32×2 facetas de 2 m
  const n1 = L1.facetNormals(); // sobre el padre: facetas de 4 m
  let maxAng = 0;
  let sumAng = 0;
  let maxDL = 0;
  let sumDL = 0;
  let n = 0;
  for (let j = 0; j < 32; j++) {
    for (let i = 0; i < 32; i++) {
      for (let t = 0; t < 2; t++) {
        const nl0 = n0[(j * 32 + i) * 2 + t]!;
        // centro de la faceta L0 en coords locales del tile
        const cx = (i + (t === 0 ? 0.33 : 0.67)) * 2;
        const cz = (j + (t === 0 ? 0.33 : 0.67)) * 2;
        // faceta L1 que cubre ese punto (coords locales del padre)
        const pxl = (offX + cx) / 4;
        const pzl = (offZ + cz) / 4;
        const pi = Math.min(Math.floor(pxl), 31);
        const pj = Math.min(Math.floor(pzl), 31);
        const u = pxl - pi;
        const v = pzl - pj;
        const pt = u + v <= 1 ? 0 : 1;
        const nl1 = n1[(pj * 32 + pi) * 2 + pt]!;
        const ang = (nl0.angleTo(nl1) * 180) / Math.PI;
        const dl = Math.abs(Math.max(nl0.dot(sun), 0) - Math.max(nl1.dot(sun), 0));
        maxAng = Math.max(maxAng, ang);
        sumAng += ang;
        maxDL = Math.max(maxDL, dl);
        sumDL += dl;
        n++;
      }
    }
  }
  return {
    maxDh, meanDh, p95Dh,
    maxDc, meanDc: sumDc / nDc,
    maxAng, meanAng: sumAng / n,
    maxDLambert: maxDL, meanDLambert: sumDL / n,
  };
}

// ============================== MAIN ==============================
// A1: la MISMA caminata del auditor (recta +X, 3 km, sprint ~7 m/s) para contrastar sus números.
const swapsA = walkAndCollect('RECTA +X (como el auditor)', 4000, 32.5, 1, 0, 3000, 7);
// A2: velocidad de CAMINATA normal 4.4 m/s, 1.5 km (la tasa por km debe ser ~igual; la de por s baja).
walkAndCollect('RECTA +X a paso normal 4.4 m/s', 4000, 32.5, 1, 0, 1500, 4.4);

// B: magnitud del pop para los primeros 10 tiles L0 promovidos POR SPLIT y DELANTE del jugador en A1.
const l0Splits = swapsA.filter((s) => s.level === 0 && s.fromLevel === 1 && s.ahead).slice(0, 10);
console.log(`\n=== B · MAGNITUD del pop L1→L0 (${l0Splits.length} tiles reales promovidos de A1) ===`);
console.log('tile · dist borde/centro al promover · Δh máx/p95/media (m) · ang. vertical de Δh máx al borde · Δcolor sRGB máx/media · Δnormal-faceta máx/media (°) · ΔLambert máx/media');
let worstDh = 0;
let worstAng = 0;
let worstDL = 0;
let worstDc = 0;
for (const s of l0Splits) {
  const m = measurePop(s.tx, s.tz);
  const angMin = (Math.atan2(m.maxDh, s.edgeD) * 180) / Math.PI; // tamaño angular del salto de silueta
  worstDh = Math.max(worstDh, m.maxDh);
  worstAng = Math.max(worstAng, m.maxAng);
  worstDL = Math.max(worstDL, m.maxDLambert);
  worstDc = Math.max(worstDc, m.maxDc);
  console.log(
    `(${s.tx},${s.tz}) · ${s.edgeD.toFixed(0)}/${s.centerD.toFixed(0)} m · Δh ${m.maxDh.toFixed(2)}/${m.p95Dh.toFixed(2)}/${m.meanDh.toFixed(2)} m · ${angMin.toFixed(2)}° · Δc ${m.maxDc.toFixed(3)}/${m.meanDc.toFixed(3)} · Δn ${m.maxAng.toFixed(1)}/${m.meanAng.toFixed(1)}° · ΔL ${m.maxDLambert.toFixed(2)}/${m.meanDLambert.toFixed(2)}`,
  );
}
console.log(
  `\nPEOR CASO entre los ${l0Splits.length} tiles: Δh máx ${worstDh.toFixed(2)} m · Δnormal-faceta máx ${worstAng.toFixed(1)}° · ΔLambert máx ${worstDL.toFixed(2)} (sobre 1.0) · Δcolor sRGB máx ${worstDc.toFixed(3)} (sobre 1.0)`,
);
console.log(
  'Referencia de visibilidad: a 70–105 m, 1 px @1080p/60°FOV ≈ 0.055°; un Δh de 0.5 m a 100 m ≈ 0.29° ≈ 5 px de salto de silueta. ΔLambert 0.1 ≈ 10% de brillo de una faceta en 1 frame.',
);

// C: PEOR CASO por terreno — busca la zona más montañosa (ridged: creases con discontinuidad de
// pendiente → el sub-muestreo 4 m vs 2 m duele más) en ±8 km y mide el pop ahí.
import { reliefAt } from '@polyheim/terrain';
let bestScore = -Infinity;
let bx = 0;
let bz = 0;
for (let z = -8000; z <= 8000; z += 160) {
  for (let x = -8000; x <= 8000; x += 160) {
    const r = reliefAt(SEED, x, z);
    const score = r.ridgeAmplitude * r.mountain + r.amplitude;
    if (score > bestScore) {
      bestScore = score;
      bx = x;
      bz = z;
    }
  }
}
const rBest = reliefAt(SEED, bx, bz);
console.log(
  `\n=== C · PEOR TERRENO en ±8 km: (${bx}, ${bz}) · amplitude ${rBest.amplitude.toFixed(1)} · ridgeAmp·mountain ${(rBest.ridgeAmplitude * rBest.mountain).toFixed(1)} ===`,
);
// mide el pop L1→L0 en un anillo de tiles alrededor del punto (los que se promoverían al acercarse)
let cWorstDh = 0;
let cWorstAng77 = 0;
let cWorstDL = 0;
let cWorstDc = 0;
const ctx = Math.floor(bx / BASE);
const ctz = Math.floor(bz / BASE);
const results: string[] = [];
for (let dz = -2; dz <= 2; dz++) {
  for (let dx = -2; dx <= 2; dx++) {
    const m = measurePop(ctx + dx, ctz + dz);
    cWorstDh = Math.max(cWorstDh, m.maxDh);
    cWorstDL = Math.max(cWorstDL, m.maxDLambert);
    cWorstDc = Math.max(cWorstDc, m.maxDc);
    const ang77 = (Math.atan2(m.maxDh, 77) * 180) / Math.PI;
    cWorstAng77 = Math.max(cWorstAng77, ang77);
    results.push(
      `(${ctx + dx},${ctz + dz}) · Δh ${m.maxDh.toFixed(2)}/${m.p95Dh.toFixed(2)}/${m.meanDh.toFixed(2)} m · @77m ${ang77.toFixed(2)}° · Δc ${m.maxDc.toFixed(3)} · Δn ${m.maxAng.toFixed(1)}/${m.meanAng.toFixed(1)}° · ΔL ${m.maxDLambert.toFixed(2)}/${m.meanDLambert.toFixed(2)}`,
    );
  }
}
for (const r of results) console.log(r);
console.log(
  `\nPEOR CASO montaña (25 tiles): Δh máx ${cWorstDh.toFixed(2)} m (= ${cWorstAng77.toFixed(2)}° ≈ ${(cWorstAng77 / 0.055).toFixed(0)} px @1080p si el swap cae a 77 m del borde) · ΔLambert máx ${cWorstDL.toFixed(2)} · Δcolor máx ${cWorstDc.toFixed(3)}`,
);
