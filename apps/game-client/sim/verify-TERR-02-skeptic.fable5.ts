/**
 * verify-TERR-02-skeptic.fable5.ts — VERIFICACIÓN INDEPENDIENTE (escéptica) del hallazgo TERR-02:
 * "cada promoción del clipmap reemplaza en 1 frame la geometría de un parche por otra muestreada a
 * distinta resolución (pop de silueta/color), ~48 veces/km a ~105 m".
 *
 * Qué mide (con el TerrainManager REAL, headless):
 *  A) Caminata recta de 3 km a 7 m/s / 60 Hz (misma que el auditor): promociones por nivel,
 *     clasificadas en SPLIT (fino reemplaza grueso, delante), MERGE (grueso reemplaza fino, detrás)
 *     y FRESH (sin cobertura previa). Instrumentación por DIFF del set visible antes/después de cada
 *     update → cuenta también los swaps construidos y promovidos en el MISMO update (que la
 *     instrumentación del auditor, basada en muestrear `staging` después del update, se pierde).
 *  B) Agrupación por EVENTO visible (mismo update + mismo padre): ¿los 4 hijos de un split se
 *     promueven en el mismo frame? ¿cuántos eventos por km ve el jugador HACIA ADELANTE (±40°)?
 *  C) MAGNITUD del pop en los sitios reales de los swaps: Δaltura entre la superficie L_fino y
 *     L_grueso (interpolación triangular exacta, misma diagonal que el mallado), Δnormal de faceta
 *     (flat shading → pop de iluminación), ΔLambert con sol a 40°, y Δcolor de suelo (sRGB 8-bit).
 *     Se convierte Δh a PÍXELES con el FOV real del juego (50°, 1080p) a la distancia real del evento.
 *
 * Correr:  pnpm exec tsx apps/game-client/sim/verify-TERR-02-skeptic.fable5.ts
 * (Solo lectura; no modifica fuentes.)
 */

import * as THREE from 'three';
import { DEFAULT_WORLD_SEED } from '@polyheim/shared';
import { surfaceHeightAt, soilLinearAt } from '@polyheim/terrain';
import { TerrainManager } from '../src/world/chunks/TerrainManager';
import { DEFAULT_CLIPMAP, resolutionForLevel } from '../src/world/chunks/clipmap';

type Entry = { mesh: THREE.Mesh; key: string; level: number; tx: number; tz: number };

const SEED = DEFAULT_WORLD_SEED;
const CFG = DEFAULT_CLIPMAP;
const BASE = CFG.baseTile; // 64
const DT = 1 / 60;
const SPEED = 7; // m/s ≈ sprint (7.04)
const WALK_METERS = Number(process.env.VERIFY_WALK_METERS ?? 3000);

// Cámara real del juego: WorldCanvas.tsx → fov 50 (vertical), asumimos 1080p.
const FOV_V_DEG = 50;
const PX_PER_RAD = 1080 / ((FOV_V_DEG * Math.PI) / 180); // ≈ 1237 px/rad

const keyOf = (l: number, tx: number, tz: number): string => `${l},${tx},${tz}`;

/** Distancia del punto al rect [ox,ox+s]² (0 dentro) — igual que distToSquare del clipmap. */
function distToRect(px: number, pz: number, ox: number, oz: number, s: number): number {
  const dx = Math.max(ox - px, 0, px - (ox + s));
  const dz = Math.max(oz - pz, 0, pz - (oz + s));
  return Math.hypot(dx, dz);
}

// ------------------------------------------------------------------------------------
// A+B — caminata con diff del set visible
// ------------------------------------------------------------------------------------

type Promo = {
  level: number;
  tx: number;
  tz: number;
  kind: 'split' | 'merge' | 'fresh';
  centerD: number;
  edgeD: number;
  upd: number;
  forward: boolean; // centro dentro de ±40° del rumbo (+X)
};

type SplitEvent = { parentLevel: number; ptx: number; ptz: number; upd: number; edgeD: number; forward: boolean };

function runWalk(x0: number, z0: number, dirX: number, dirZ: number, meters: number) {
  const scene = new THREE.Scene();
  const mgr = new TerrainManager(scene, SEED);
  const chunksMap = (mgr as unknown as { chunks: Map<string, Entry> }).chunks;
  const stagingMap = (mgr as unknown as { staging: Map<string, Entry> }).staging;

  let px = x0;
  let pz = z0;
  // warm-up hasta converger (la carga inicial no cuenta)
  for (let i = 0; i < 4000; i++) {
    mgr.update(px, pz, SEED);
    if (stagingMap.size === 0) {
      mgr.update(px, pz, SEED);
      if (stagingMap.size === 0) break;
    }
  }

  const visibleSet = (): Map<string, Entry> => {
    const m = new Map<string, Entry>();
    for (const [k, e] of chunksMap) if (e.mesh.visible) m.set(k, e);
    return m;
  };

  /** Nivel del tile visible que cubre el punto (x,z), o -1. */
  const coveringLevel = (vis: Map<string, Entry>, x: number, z: number, excludeKey?: string): number => {
    for (let l = 0; l <= CFG.maxLevel; l++) {
      const s = BASE * (1 << l);
      const k = keyOf(l, Math.floor(x / s), Math.floor(z / s));
      if (k !== excludeKey && vis.has(k)) return l;
    }
    return -1;
  };

  let prevVis = visibleSet();
  const promos: Promo[] = [];
  const splitEvents: SplitEvent[] = [];
  const mergeEvents: Promo[] = [];
  let multiLevelSameUpdate = 0; // updates con eventos de más de un nivel a la vez
  let partialSplitPromos = 0; // splits cuyos 4 hijos NO se promovieron en el mismo update
  const cosCone = Math.cos((40 * Math.PI) / 180);

  const totalUpdates = Math.ceil(meters / (SPEED * DT));
  for (let upd = 0; upd < totalUpdates; upd++) {
    px += dirX * SPEED * DT;
    pz += dirZ * SPEED * DT;
    mgr.update(px, pz, SEED);
    const nowVis = visibleSet();

    // tiles que APARECIERON visibles este update
    const appeared: Entry[] = [];
    for (const [k, e] of nowVis) if (!prevVis.has(k)) appeared.push(e);

    if (appeared.length > 0) {
      const parentsThisUpd = new Map<string, SplitEvent>();
      const levelsSeen = new Set<number>();
      for (const e of appeared) {
        const s = BASE * (1 << e.level);
        const ox = e.tx * s;
        const oz = e.tz * s;
        const cx = ox + s / 2;
        const cz = oz + s / 2;
        const prevLevel = coveringLevel(prevVis, cx, cz, keyOf(e.level, e.tx, e.tz));
        const kind: Promo['kind'] = prevLevel < 0 ? 'fresh' : prevLevel > e.level ? 'split' : 'merge';
        const vx = cx - px;
        const vz = cz - pz;
        const dc = Math.hypot(vx, vz);
        const forward = (vx * dirX + vz * dirZ) / (dc || 1) >= cosCone;
        const p: Promo = {
          level: e.level,
          tx: e.tx,
          tz: e.tz,
          kind,
          centerD: dc,
          edgeD: distToRect(px, pz, ox, oz, s),
          upd,
          forward,
        };
        promos.push(p);
        levelsSeen.add(e.level);
        if (kind === 'split') {
          const pk = keyOf(e.level + 1, Math.floor(e.tx / 2), Math.floor(e.tz / 2));
          const ps = BASE * (1 << (e.level + 1));
          const pox = Math.floor(e.tx / 2) * ps;
          const poz = Math.floor(e.tz / 2) * ps;
          const pcx = pox + ps / 2;
          const pcz = poz + ps / 2;
          const pvx = pcx - px;
          const pvz = pcz - pz;
          const pdc = Math.hypot(pvx, pvz);
          if (!parentsThisUpd.has(pk))
            parentsThisUpd.set(pk, {
              parentLevel: e.level + 1,
              ptx: Math.floor(e.tx / 2),
              ptz: Math.floor(e.tz / 2),
              upd,
              edgeD: distToRect(px, pz, pox, poz, ps),
              forward: (pvx * dirX + pvz * dirZ) / (pdc || 1) >= cosCone,
            });
        } else if (kind === 'merge') {
          mergeEvents.push(p);
        }
      }
      if (levelsSeen.size > 1) multiLevelSameUpdate++;
      // ¿split completo en un update? (los 4 hijos del padre promovidos juntos)
      for (const [, ev] of parentsThisUpd) {
        let count = 0;
        for (const e of appeared) {
          if (e.level === ev.parentLevel - 1 && Math.floor(e.tx / 2) === ev.ptx && Math.floor(e.tz / 2) === ev.ptz) count++;
        }
        if (count !== 4) partialSplitPromos++;
        splitEvents.push(ev);
      }
    }
    prevVis = nowVis;
  }

  mgr.dispose();
  return { promos, splitEvents, mergeEvents, partialSplitPromos, multiLevelSameUpdate, meters };
}

// ------------------------------------------------------------------------------------
// C — magnitud del pop: superficie L_fino vs L_grueso sobre el MISMO parche
// ------------------------------------------------------------------------------------

type GridMesh = { side: number; step: number; H: Float64Array; C: Float32Array; ox: number; oz: number; size: number };

function buildGrid(level: number, tx: number, tz: number): GridMesh {
  const size = BASE * (1 << level);
  const res = resolutionForLevel(CFG, level);
  const side = res + 1;
  const step = size / res;
  const ox = tx * size;
  const oz = tz * size;
  const H = new Float64Array(side * side);
  const C = new Float32Array(side * side * 3);
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) {
      const wx = ox + i * step;
      const wz = oz + j * step;
      H[j * side + i] = surfaceHeightAt(SEED, wx, wz);
      soilLinearAt(SEED, wx, wz, C, (j * side + i) * 3);
    }
  }
  return { side, step, H, C, ox, oz, size };
}

/** Altura interpolada EXACTA de la malla (misma diagonal B–C que buildTileGeometry). */
function meshHeight(g: GridMesh, lx: number, lz: number): number {
  const N = g.side - 1;
  const i = Math.min(Math.floor(lx / g.step), N - 1);
  const j = Math.min(Math.floor(lz / g.step), N - 1);
  const u = lx / g.step - i;
  const v = lz / g.step - j;
  const ha = g.H[j * g.side + i]!;
  const hb = g.H[j * g.side + i + 1]!;
  const hc = g.H[(j + 1) * g.side + i]!;
  const hd = g.H[(j + 1) * g.side + i + 1]!;
  if (u + v <= 1) return ha + u * (hb - ha) + v * (hc - ha);
  return hd + (1 - u) * (hc - hd) + (1 - v) * (hb - hd);
}

/** Color interpolado de la malla (por canal, misma triangulación). */
function meshColor(g: GridMesh, lx: number, lz: number, out: number[]): void {
  const N = g.side - 1;
  const i = Math.min(Math.floor(lx / g.step), N - 1);
  const j = Math.min(Math.floor(lz / g.step), N - 1);
  const u = lx / g.step - i;
  const v = lz / g.step - j;
  const A = (j * g.side + i) * 3;
  const B = (j * g.side + i + 1) * 3;
  const Cc = ((j + 1) * g.side + i) * 3;
  const D = ((j + 1) * g.side + i + 1) * 3;
  for (let ch = 0; ch < 3; ch++) {
    const a = g.C[A + ch]!;
    const b = g.C[B + ch]!;
    const c = g.C[Cc + ch]!;
    const d = g.C[D + ch]!;
    out[ch] = u + v <= 1 ? a + u * (b - a) + v * (c - a) : d + (1 - u) * (c - d) + (1 - v) * (b - d);
  }
}

/** Normal de la FACETA que contiene (lx,lz) — flat shading real. */
function facetNormal(g: GridMesh, lx: number, lz: number, out: number[]): void {
  const N = g.side - 1;
  const i = Math.min(Math.floor(lx / g.step), N - 1);
  const j = Math.min(Math.floor(lz / g.step), N - 1);
  const u = lx / g.step - i;
  const v = lz / g.step - j;
  const s = g.step;
  const ha = g.H[j * g.side + i]!;
  const hb = g.H[j * g.side + i + 1]!;
  const hc = g.H[(j + 1) * g.side + i]!;
  const hd = g.H[(j + 1) * g.side + i + 1]!;
  let nx: number, ny: number, nz: number;
  if (u + v <= 1) {
    // plano por A,B,C: n ∝ (-(hb-ha)/s, 1, -(hc-ha)/s)
    nx = -(hb - ha) / s;
    ny = 1;
    nz = -(hc - ha) / s;
  } else {
    // plano por B,C,D: h = hd + (1-u)(hc-hd) + (1-v)(hb-hd) → dh/dx = (hd-hc)/s, dh/dz = (hd-hb)/s
    nx = -(hd - hc) / s;
    ny = 1;
    nz = -(hd - hb) / s;
  }
  const inv = 1 / Math.hypot(nx, ny, nz);
  out[0] = nx * inv;
  out[1] = ny * inv;
  out[2] = nz * inv;
}

const linToSrgb8 = (c: number): number => {
  const s = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(s * 255)));
};

type MagStats = {
  n: number;
  maxDh: number;
  meanDh: number;
  p95Dh: number;
  maxPx: number;
  meanNormalDeg: number;
  p95NormalDeg: number;
  maxNormalDeg: number;
  meanLambert: number;
  p95Lambert: number;
  maxColor8: number;
  meanColor8: number;
  fracLambertGt005: number;
};

function measureSplit(ev: SplitEvent): MagStats {
  const L = ev.parentLevel;
  const parent = buildGrid(L, ev.ptx, ev.ptz);
  // grilla fina: los 4 hijos muestrean el MISMO campo global a paso childStep → basta una grilla fina
  // (los vértices de borde compartidos coinciden exactos por construcción).
  const childSize = BASE * (1 << (L - 1));
  const childRes = resolutionForLevel(CFG, L - 1);
  const childStep = childSize / childRes;
  const fineRes = Math.round(parent.size / childStep);
  const fine: GridMesh = (() => {
    const side = fineRes + 1;
    const H = new Float64Array(side * side);
    const C = new Float32Array(side * side * 3);
    for (let j = 0; j < side; j++) {
      for (let i = 0; i < side; i++) {
        const wx = parent.ox + i * childStep;
        const wz = parent.oz + j * childStep;
        H[j * side + i] = surfaceHeightAt(SEED, wx, wz);
        soilLinearAt(SEED, wx, wz, C, (j * side + i) * 3);
      }
    }
    return { side, step: childStep, H, C, ox: parent.ox, oz: parent.oz, size: parent.size };
  })();

  // sol a 40° de elevación, azimut 135°
  const el = (40 * Math.PI) / 180;
  const az = (135 * Math.PI) / 180;
  const Lsun = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)];

  const dhs: number[] = [];
  const angs: number[] = [];
  const lams: number[] = [];
  const cols: number[] = [];
  const nF = [0, 0, 0];
  const nC = [0, 0, 0];
  const cF = [0, 0, 0];
  const cC = [0, 0, 0];
  const EVAL = 1; // paso de evaluación 1 m
  for (let z = 0.5; z < parent.size; z += EVAL) {
    for (let x = 0.5; x < parent.size; x += EVAL) {
      const hf = meshHeight(fine, x, z);
      const hcoarse = meshHeight(parent, x, z);
      dhs.push(Math.abs(hf - hcoarse));
      facetNormal(fine, x, z, nF);
      facetNormal(parent, x, z, nC);
      const dot = Math.max(-1, Math.min(1, nF[0]! * nC[0]! + nF[1]! * nC[1]! + nF[2]! * nC[2]!));
      angs.push((Math.acos(dot) * 180) / Math.PI);
      const lamF = Math.max(0, nF[0]! * Lsun[0]! + nF[1]! * Lsun[1]! + nF[2]! * Lsun[2]!);
      const lamC = Math.max(0, nC[0]! * Lsun[0]! + nC[1]! * Lsun[1]! + nC[2]! * Lsun[2]!);
      lams.push(Math.abs(lamF - lamC));
      meshColor(fine, x, z, cF);
      meshColor(parent, x, z, cC);
      const d8 = Math.max(
        Math.abs(linToSrgb8(cF[0]!) - linToSrgb8(cC[0]!)),
        Math.abs(linToSrgb8(cF[1]!) - linToSrgb8(cC[1]!)),
        Math.abs(linToSrgb8(cF[2]!) - linToSrgb8(cC[2]!)),
      );
      cols.push(d8);
    }
  }
  dhs.sort((a, b) => a - b);
  angs.sort((a, b) => a - b);
  lams.sort((a, b) => a - b);
  const q = (arr: number[], p: number): number => arr[Math.min(arr.length - 1, Math.floor(p * arr.length))]!;
  const mean = (arr: number[]): number => arr.reduce((a, b) => a + b, 0) / arr.length;
  const maxDh = dhs[dhs.length - 1]!;
  return {
    n: dhs.length,
    maxDh,
    meanDh: mean(dhs),
    p95Dh: q(dhs, 0.95),
    maxPx: (maxDh / Math.max(ev.edgeD, 1)) * PX_PER_RAD,
    meanNormalDeg: mean(angs),
    p95NormalDeg: q(angs, 0.95),
    maxNormalDeg: angs[angs.length - 1]!,
    meanLambert: mean(lams),
    p95Lambert: q(lams, 0.95),
    maxColor8: cols.reduce((a, b) => Math.max(a, b), 0),
    meanColor8: mean(cols),
    fracLambertGt005: lams.filter((v) => v > 0.05).length / lams.length,
  };
}

// ------------------------------------------------------------------------------------
// main
// ------------------------------------------------------------------------------------

function main(): void {
  const t0 = Date.now();
  console.log(`seed=${SEED} · clipmap default (maxLevel ${CFG.maxLevel}, lodFactor ${CFG.lodFactor}, baseTile ${BASE})`);
  console.log(
    `umbral de split por nivel (dist al RECT): L1→L0 a ${(CFG.lodFactor * 128).toFixed(1)} m · L2→L1 a ${(CFG.lodFactor * 256).toFixed(1)} m · L3→L2 a ${(CFG.lodFactor * 512).toFixed(1)} m`,
  );

  const { promos, splitEvents, mergeEvents, partialSplitPromos, multiLevelSameUpdate, meters } = runWalk(
    4000,
    32.5,
    1,
    0,
    WALK_METERS,
  );
  const km = meters / 1000;

  // --- A: promociones por nivel y tipo ---
  console.log(`\n=== A · CAMINATA RECTA +X ${meters} m (inicio 4000,32.5) — promociones por DIFF del set visible ===`);
  const byLevel = new Map<number, { split: Promo[]; merge: Promo[]; fresh: Promo[] }>();
  for (const p of promos) {
    const b = byLevel.get(p.level) ?? { split: [], merge: [], fresh: [] };
    b[p.kind].push(p);
    byLevel.set(p.level, b);
  }
  for (const [l, b] of [...byLevel.entries()].sort((a, c) => a[0] - c[0])) {
    const stats = (arr: Promo[], label: string): string => {
      if (arr.length === 0) return `${label}: 0`;
      const minEdge = Math.min(...arr.map((p) => p.edgeD));
      const minCenter = Math.min(...arr.map((p) => p.centerD));
      const fwd = arr.filter((p) => p.forward).length;
      return `${label}: ${arr.length} (${(arr.length / km).toFixed(1)}/km, ${fwd} en cono ±40°) · borde mín ${minEdge.toFixed(0)} m · centro mín ${minCenter.toFixed(0)} m`;
    };
    console.log(`  L${l}: ${stats(b.split, 'SPLIT')} | ${stats(b.merge, 'MERGE')} | fresh: ${b.fresh.length}`);
  }
  const totalPromos = promos.length;
  console.log(`  TOTAL promociones (tiles que se hicieron visibles): ${totalPromos} (${(totalPromos / km).toFixed(1)}/km)`);
  console.log(
    `  splits con los 4 hijos NO promovidos el mismo update: ${partialSplitPromos} (0 = el swap del split es atómico por frame)`,
  );
  console.log(`  updates con promociones de >1 nivel a la vez: ${multiLevelSameUpdate}`);

  // --- B: eventos visibles ---
  const evByLevel = new Map<number, SplitEvent[]>();
  for (const ev of splitEvents) {
    const a = evByLevel.get(ev.parentLevel) ?? [];
    a.push(ev);
    evByLevel.set(ev.parentLevel, a);
  }
  console.log(`\n=== B · EVENTOS de pop (agrupados por update+padre) ===`);
  for (const [l, evs] of [...evByLevel.entries()].sort((a, c) => a[0] - c[0])) {
    const fwd = evs.filter((e) => e.forward);
    const minEdge = Math.min(...evs.map((e) => e.edgeD));
    console.log(
      `  SPLIT L${l}→L${l - 1}: ${evs.length} eventos (${(evs.length / km).toFixed(1)}/km) · ${fwd.length} en cono ±40° (${(fwd.length / km).toFixed(1)}/km) · borde del parche a ${minEdge.toFixed(0)} m mín · parche de ${BASE * (1 << l)} m de lado`,
    );
  }
  const mergeFwd = mergeEvents.filter((e) => e.forward).length;
  console.log(
    `  MERGE (grueso reemplaza fino): ${mergeEvents.length} eventos (${(mergeEvents.length / km).toFixed(1)}/km) · ${mergeFwd} en cono ±40°`,
  );
  const splitFwdPerKm = splitEvents.filter((e) => e.forward).length / km;
  const secsPerFwdEvent = splitFwdPerKm > 0 ? 1000 / SPEED / splitFwdPerKm : Infinity;
  console.log(
    `  → eventos de split EN EL CONO DE VISIÓN: ${splitFwdPerKm.toFixed(1)}/km ≈ uno cada ${secsPerFwdEvent.toFixed(1)} s esprintando`,
  );

  // --- C: magnitud en los sitios reales ---
  console.log(`\n=== C · MAGNITUD del pop (superficie fina vs gruesa, interpolación triangular exacta) ===`);
  console.log(`(fov ${FOV_V_DEG}° vertical, 1080p → ${PX_PER_RAD.toFixed(0)} px/rad; sol a 40°; eval 1 m)`);
  for (const L of [1, 2, 3]) {
    const evs = (evByLevel.get(L) ?? []).slice(0, 24);
    if (evs.length === 0) continue;
    const stats = evs.map((e) => measureSplit(e));
    const agg = (f: (s: MagStats) => number): { mean: number; max: number } => {
      const vals = stats.map(f);
      return { mean: vals.reduce((a, b) => a + b, 0) / vals.length, max: Math.max(...vals) };
    };
    const maxDh = agg((s) => s.maxDh);
    const p95Dh = agg((s) => s.p95Dh);
    const meanDh = agg((s) => s.meanDh);
    const px = agg((s) => s.maxPx);
    const ang = agg((s) => s.meanNormalDeg);
    const angP95 = agg((s) => s.p95NormalDeg);
    const lam = agg((s) => s.meanLambert);
    const lamP95 = agg((s) => s.p95Lambert);
    const frac = agg((s) => s.fracLambertGt005);
    const col = agg((s) => s.meanColor8);
    const colMax = agg((s) => s.maxColor8);
    const cell = (BASE * (1 << L)) / resolutionForLevel(CFG, L);
    const cellF = (BASE * (1 << (L - 1))) / resolutionForLevel(CFG, L - 1);
    const edges = evs.map((e) => e.edgeD);
    console.log(
      `  L${L}→L${L - 1} (celda ${cell.toFixed(1)} m → ${cellF.toFixed(1)} m) · ${evs.length} eventos medidos · borde del parche a ${Math.min(...edges).toFixed(0)}–${Math.max(...edges).toFixed(0)} m:`,
    );
    console.log(
      `     Δh: máx ${maxDh.max.toFixed(2)} m (prom de máximos ${maxDh.mean.toFixed(2)} m) · p95 ${p95Dh.mean.toFixed(2)} m · media ${meanDh.mean.toFixed(3)} m → Δh máx en pantalla ≈ ${px.mean.toFixed(1)} px (peor evento ${px.max.toFixed(1)} px)`,
    );
    console.log(
      `     Δnormal de faceta: media ${ang.mean.toFixed(1)}° · p95 ${angP95.mean.toFixed(1)}° · ΔLambert: media ${lam.mean.toFixed(3)} · p95 ${lamP95.mean.toFixed(3)} · % del parche con ΔLambert>0.05: ${(frac.mean * 100).toFixed(0)}%`,
    );
    console.log(`     Δcolor suelo: media ${col.mean.toFixed(1)}/255 · máx ${colMax.max.toFixed(0)}/255`);
  }

  console.log(`\n(listo en ${((Date.now() - t0) / 1000).toFixed(1)} s)`);
}

main();
