/**
 * verify-lodpop-visibility-skeptic.sim.ts — VERIFICADOR ESCÉPTICO (lente: ¿se VE como parpadeo?)
 * del hallazgo "pop de promoción LOD L1(4 m)→L0(2 m)".
 *
 * Diferencias vs. la medición del hallazgo:
 *  - FOV REAL del juego: 50° vertical (WorldCanvas.tsx), 1080p → focal 540/tan(25°) ≈ 1158 px/rad.
 *  - Cámara REAL: 3ª persona, elev por defecto 0.42 rad → ojo ≈ +5.26 m sobre el suelo del jugador.
 *  - OCLUSIÓN por el propio terreno: ray-march del campo fino → % del área del pop realmente visible.
 *  - LUMINANCIA con modelo de luz plausible (sol lambert + relleno), no solo ángulo de normal.
 *  - Escaneo global de 30 tiles L1 en biomas variados (¿hay biomas donde el pop es brutal?).
 *
 * Headless puro (clipmap + @polyheim/terrain). NO modifica fuentes. Solo imprime números.
 */
import { collectLeaves, DEFAULT_CLIPMAP, type ClipmapLeaf } from '../src/world/chunks/clipmap';
import { surfaceHeightAt, soilLinearAt } from '@polyheim/terrain';
import { reliefAt } from '../../../packages/terrain/src/biome/relief';

const SEED = 1337; // DEFAULT_WORLD_SEED
const SPEED = 4.4;
const DT = 1 / 60;
const WALK_KM = 3;
const START = { x: 220, z: 141 };

const cfg = DEFAULT_CLIPMAP;
const key = (l: ClipmapLeaf) => `${l.level},${l.tx},${l.tz}`;

// — cámara real —
const VFOV = 50; // WorldCanvas.tsx
const FOCAL_PX = 540 / Math.tan(((VFOV / 2) * Math.PI) / 180); // 1080p → ≈1157.9 px/rad
const HALF_HFOV_DEG = (Math.atan(Math.tan(((VFOV / 2) * Math.PI) / 180) * (16 / 9)) * 180) / Math.PI; // ≈39.65°
const EYE_ABOVE_GROUND = 1.2 + Math.sin(0.42) * 7.5 + 1.0; // lookAt(+1.2) + offsetY(sin(elev)·7.5 + 1) ≈ 5.26

function distToRect(px: number, pz: number, ox: number, oz: number, s: number): number {
  const dx = Math.max(ox - px, 0, px - (ox + s));
  const dz = Math.max(oz - pz, 0, pz - (oz + s));
  return Math.hypot(dx, dz);
}
function pct(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]!;
}

// ============ PARTE A — censo de eventos (áreas que cambian de representación) en la caminata ============
type AreaEvent = { frame: number; kind: 'split' | 'merge'; level: number; ox: number; oz: number; s: number; distNear: number; distCenter: number; ahead: boolean };

const totalFrames = Math.round((WALK_KM * 1000) / SPEED / DT);
let prev = new Map<string, ClipmapLeaf>();
const areaEvents: AreaEvent[] = [];
let addedTilesByLevel = new Map<number, number>(); // para comparar con el conteo del hallazgo (144 L0 etc.)

for (let f = 0; f <= totalFrames; f++) {
  const px = START.x + SPEED * DT * f;
  const pz = START.z;
  const leaves = collectLeaves(px, pz, cfg);
  const cur = new Map<string, ClipmapLeaf>();
  for (const l of leaves) cur.set(key(l), l);
  if (f > 0) {
    const added: ClipmapLeaf[] = [];
    const removed: ClipmapLeaf[] = [];
    for (const [k, l] of cur) if (!prev.has(k)) added.push(l);
    for (const [k, l] of prev) if (!cur.has(k)) removed.push(l);
    for (const a of added) addedTilesByLevel.set(a.level, (addedTilesByLevel.get(a.level) ?? 0) + 1);
    // evento = el rect GRUESO que cambió: en split es el leaf REMOVIDO (cubierto por añadidos);
    // en merge es el leaf AÑADIDO (cubre removidos).
    const contains = (big: ClipmapLeaf, small: ClipmapLeaf): boolean => {
      const sb = cfg.baseTile * 2 ** big.level, ss = cfg.baseTile * 2 ** small.level;
      const bx = big.tx * sb, bz = big.tz * sb, sx = small.tx * ss, sz = small.tz * ss;
      return sx >= bx && sx + ss <= bx + sb && sz >= bz && sz + ss <= bz + sb;
    };
    const pushEvent = (kind: 'split' | 'merge', leaf: ClipmapLeaf, fineLevel: number) => {
      const s = cfg.baseTile * 2 ** leaf.level;
      const ox = leaf.tx * s, oz = leaf.tz * s;
      const cx = ox + s / 2, cz = oz + s / 2;
      const az = (Math.atan2(cz - pz, cx - px) * 180) / Math.PI; // rumbo = +X → az 0
      const ahead = Math.abs(az) <= HALF_HFOV_DEG;
      areaEvents.push({ frame: f, kind, level: fineLevel, ox, oz, s, distNear: distToRect(px, pz, ox, oz, s), distCenter: Math.hypot(cx - px, cz - pz), ahead });
    };
    for (const r of removed) {
      const inside = added.filter((a) => contains(r, a));
      if (inside.length > 0) pushEvent('split', r, Math.min(...inside.map((a) => a.level)));
    }
    for (const a of added) {
      const inside = removed.filter((rr) => contains(a, rr));
      if (inside.length > 0) pushEvent('merge', a, Math.min(...inside.map((rr) => rr.level)));
    }
  }
  prev = cur;
}

console.log(`=== PARTE A · caminata recta ${WALK_KM} km a ${SPEED} m/s (seed ${SEED}, 60 fps, inicio ${START.x},${START.z}, rumbo +X) ===`);
console.log(`tiles individuales AÑADIDOS por nivel (comparable con el conteo del hallazgo):`);
for (const [lvl, n] of [...addedTilesByLevel.entries()].sort((a, b) => a[0] - b[0])) console.log(`  L${lvl}: ${n} (${(n / WALK_KM).toFixed(1)}/km)`);

const splitByFine = new Map<number, AreaEvent[]>();
for (const e of areaEvents) {
  if (e.kind !== 'split') continue;
  let arr = splitByFine.get(e.level);
  if (!arr) splitByFine.set(e.level, (arr = []));
  arr.push(e);
}
console.log(`ÁREAS que cambian de representación en 1 frame (splits, delante = rect centro dentro de ±${HALF_HFOV_DEG.toFixed(1)}°):`);
for (const [lvl, evs] of [...splitByFine.entries()].sort((a, b) => a[0] - b[0])) {
  const ahead = evs.filter((e) => e.ahead);
  const nears = ahead.map((e) => e.distNear).sort((a, b) => a - b);
  const centers = ahead.map((e) => e.distCenter).sort((a, b) => a - b);
  console.log(
    `  nuevo-nivel L${lvl}: ${evs.length} splits (${(evs.length / WALK_KM).toFixed(1)}/km) · ${ahead.length} DELANTE · ` +
      `dist borde: min ${nears[0]?.toFixed(1)} m mediana ${pct(nears, 50).toFixed(1)} m · dist centro min ${centers[0]?.toFixed(1)} m`,
  );
}
// intervalo entre pops DELANTE (L0 y L1 nuevos = los de 77–410 m)
const aheadFrames = areaEvents
  .filter((e) => e.kind === 'split' && e.ahead && e.level <= 1)
  .map((e) => e.frame)
  .sort((a, b) => a - b);
const uniqFrames = [...new Set(aheadFrames)];
const gaps: number[] = [];
for (let i = 1; i < uniqFrames.length; i++) gaps.push((uniqFrames[i]! - uniqFrames[i - 1]!) * DT);
gaps.sort((a, b) => a - b);
console.log(
  `pops L0/L1 DELANTE: ${uniqFrames.length} en ${WALK_KM} km → cada ${(((WALK_KM * 1000) / SPEED) / Math.max(uniqFrames.length, 1)).toFixed(1)} s ` +
    `caminando (mediana de gaps ${pct(gaps, 50).toFixed(1)} s; sprint ÷1.6)`,
);

// ============ PARTE B — magnitud + oclusión en splits L1→L0 reales DELANTE ============
console.log(`\n=== PARTE B · magnitud visual del pop (FOV real 50°, focal ${FOCAL_PX.toFixed(0)} px/rad @1080p, ojo +${EYE_ABOVE_GROUND.toFixed(2)} m) ===`);

const S1 = cfg.baseTile * 2; // 128
const STEP1 = 4, STEP0 = 2;

// interp/normal de la malla con la triangulación de chunkGeometry: (a,c,b) y (b,c,d)
function makeMesh(ox: number, oz: number, step: number, n: number) {
  const g = new Float64Array((n + 1) * (n + 1));
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) g[j * (n + 1) + i] = surfaceHeightAt(SEED, ox + i * step, oz + j * step);
  const H = (i: number, j: number) => g[j * (n + 1) + i]!;
  const at = (x: number, z: number): number => {
    let u = Math.min(Math.max((x - ox) / step, 0), n - 1e-9);
    let v = Math.min(Math.max((z - oz) / step, 0), n - 1e-9);
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
    const ha = H(i, j), hb = H(i + 1, j), hc = H(i, j + 1), hd = H(i + 1, j + 1);
    return fu + fv < 1 ? ha + fu * (hb - ha) + fv * (hc - ha) : hd + (1 - fu) * (hc - hd) + (1 - fv) * (hb - hd);
  };
  const normalAt = (x: number, z: number): [number, number, number] => {
    let u = Math.min(Math.max((x - ox) / step, 0), n - 1e-9);
    let v = Math.min(Math.max((z - oz) / step, 0), n - 1e-9);
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
    const ha = H(i, j), hb = H(i + 1, j), hc = H(i, j + 1), hd = H(i + 1, j + 1);
    let gx: number, gz: number;
    if (fu + fv < 1) { gx = (hb - ha) / step; gz = (hc - ha) / step; }
    else { gx = (hd - hc) / step; gz = (hd - hb) / step; }
    const len = Math.hypot(gx, 1, gz);
    return [-gx / len, 1 / len, -gz / len];
  };
  return { at, normalAt };
}
function makeColorMesh(ox: number, oz: number, step: number, n: number) {
  const c = new Float32Array((n + 1) * (n + 1) * 3);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) soilLinearAt(SEED, ox + i * step, oz + j * step, c, (j * (n + 1) + i) * 3);
  const at = (x: number, z: number, out: [number, number, number]) => {
    let u = Math.min(Math.max((x - ox) / step, 0), n - 1e-9);
    let v = Math.min(Math.max((z - oz) / step, 0), n - 1e-9);
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
    for (let ch = 0; ch < 3; ch++) {
      const a = c[(j * (n + 1) + i) * 3 + ch]!, b = c[(j * (n + 1) + i + 1) * 3 + ch]!;
      const cc = c[((j + 1) * (n + 1) + i) * 3 + ch]!, d = c[((j + 1) * (n + 1) + i + 1) * 3 + ch]!;
      out[ch] = fu + fv < 1 ? a + fu * (b - a) + fv * (cc - a) : d + (1 - fu) * (cc - d) + (1 - fv) * (b - d);
    }
  };
  return { at };
}
const lin2srgb8 = (v: number) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));

// luz plausible de día: sol elev 48° az 135°, lambert; relleno (ambiente+hemi) constante.
const SUN_EL = (48 * Math.PI) / 180, SUN_AZ = (135 * Math.PI) / 180;
const LSUN: [number, number, number] = [Math.cos(SUN_EL) * Math.cos(SUN_AZ), Math.sin(SUN_EL), Math.cos(SUN_EL) * Math.sin(SUN_AZ)];
const FILL = 0.45, SUN_I = 1.0; // sin sombras: el shadow-camera del sol solo cubre ±24 m alrededor del jugador
const shade = (nrm: [number, number, number]) => FILL + SUN_I * Math.max(0, nrm[0] * LSUN[0] + nrm[1] * LSUN[1] + nrm[2] * LSUN[2]);

// splits L1→L0 DELANTE de la caminata, espaciados
const l0Splits = areaEvents.filter((e) => e.kind === 'split' && e.level === 0 && e.ahead && e.s === S1);
const chosen = l0Splits.filter((_, i) => i % Math.max(1, Math.floor(l0Splits.length / 8)) === 0).slice(0, 8);

type Agg = { vis: number; p95px: number; maxpx: number; ge1: number; ge2: number; p95lum: number; ge2lum: number; ge5lum: number; p95dh: number; maxdh: number; scrW: number; scrH: number; p95col: number; nearGe1: number };
const aggs: Agg[] = [];
for (const ev of chosen) {
  const px = START.x + SPEED * DT * ev.frame, pz = START.z;
  const eyeY = surfaceHeightAt(SEED, px, pz) + EYE_ABOVE_GROUND;
  const m1 = makeMesh(ev.ox, ev.oz, STEP1, S1 / STEP1);
  const m0 = makeMesh(ev.ox, ev.oz, STEP0, S1 / STEP0);
  const c1 = makeColorMesh(ev.ox, ev.oz, STEP1, S1 / STEP1);
  const c0 = makeColorMesh(ev.ox, ev.oz, STEP0, S1 / STEP0);

  // raster fino para oclusión por terreno (2 m) cubriendo jugador→tile
  const bx0 = Math.min(px, ev.ox) - 8, bx1 = Math.max(px, ev.ox + S1) + 8;
  const bz0 = Math.min(pz, ev.oz) - 8, bz1 = Math.max(pz, ev.oz + S1) + 8;
  const rw = Math.ceil((bx1 - bx0) / 2) + 1, rh = Math.ceil((bz1 - bz0) / 2) + 1;
  const raster = new Float64Array(rw * rh);
  for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) raster[j * rw + i] = surfaceHeightAt(SEED, bx0 + i * 2, bz0 + j * 2);
  const rH = (x: number, z: number): number => {
    const u = Math.min(Math.max((x - bx0) / 2, 0), rw - 1.001), v = Math.min(Math.max((z - bz0) / 2, 0), rh - 1.001);
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
    const a = raster[j * rw + i]!, b = raster[j * rw + i + 1]!, c = raster[(j + 1) * rw + i]!, d = raster[(j + 1) * rw + i + 1]!;
    return a * (1 - fu) * (1 - fv) + b * fu * (1 - fv) + c * (1 - fu) * fv + d * fu * fv;
  };
  const visible = (x: number, z: number, y: number): boolean => {
    const dx = x - px, dz = z - pz, dist = Math.hypot(dx, dz);
    for (let t = 6; t < dist - 2; t += 3) {
      const k = t / dist;
      if (rH(px + dx * k, pz + dz * k) > eyeY + (y - eyeY) * k + 0.05) return false;
    }
    return true;
  };

  const pxs: number[] = [], lums: number[] = [], dhs: number[] = [], cols: number[] = [];
  let nVis = 0, nTot = 0, ge1 = 0, ge2 = 0, lum2 = 0, lum5 = 0, nearGe1 = 0, nearVis = 0;
  let minEl = Infinity, maxEl = -Infinity, minAz = Infinity, maxAz = -Infinity;
  const outA: [number, number, number] = [0, 0, 0], outB: [number, number, number] = [0, 0, 0];
  for (let z = ev.oz + 0.5; z < ev.oz + S1; z += 1) {
    for (let x = ev.ox + 0.5; x < ev.ox + S1; x += 1) {
      nTot++;
      const h0 = m0.at(x, z);
      if (!visible(x, z, h0)) continue; // oculto tras el terreno: el pop ahí NO se ve
      nVis++;
      const h1 = m1.at(x, z);
      const dist = Math.hypot(x - px, z - pz);
      const dh = Math.abs(h0 - h1);
      dhs.push(dh);
      const dpx = Math.abs(Math.atan2(h0 - eyeY, dist) - Math.atan2(h1 - eyeY, dist)) * FOCAL_PX;
      pxs.push(dpx);
      if (dpx >= 1) ge1++;
      if (dpx >= 2) ge2++;
      const near = dist <= 150;
      if (near) { nearVis++; if (dpx >= 1) nearGe1++; }
      const sA = shade(m1.normalAt(x, z)), sB = shade(m0.normalAt(x, z));
      const rel = (Math.abs(sB - sA) / sA) * 100;
      lums.push(rel);
      if (rel >= 2) lum2++;
      if (rel >= 5) lum5++;
      c1.at(x, z, outA); c0.at(x, z, outB);
      const dcol = Math.max(Math.abs(lin2srgb8(outA[0]) - lin2srgb8(outB[0])), Math.abs(lin2srgb8(outA[1]) - lin2srgb8(outB[1])), Math.abs(lin2srgb8(outA[2]) - lin2srgb8(outB[2])));
      cols.push(dcol);
      const el = Math.atan2(h0 - eyeY, dist);
      minEl = Math.min(minEl, el); maxEl = Math.max(maxEl, el);
      const az = Math.atan2(z - pz, x - px);
      minAz = Math.min(minAz, az); maxAz = Math.max(maxAz, az);
    }
  }
  pxs.sort((a, b) => a - b); lums.sort((a, b) => a - b); dhs.sort((a, b) => a - b); cols.sort((a, b) => a - b);
  const a: Agg = {
    vis: (nVis / nTot) * 100,
    p95px: pct(pxs, 95), maxpx: pxs[pxs.length - 1] ?? 0,
    ge1: (ge1 / Math.max(nVis, 1)) * 100, ge2: (ge2 / Math.max(nVis, 1)) * 100,
    p95lum: pct(lums, 95), ge2lum: (lum2 / Math.max(nVis, 1)) * 100, ge5lum: (lum5 / Math.max(nVis, 1)) * 100,
    p95dh: pct(dhs, 95), maxdh: dhs[dhs.length - 1] ?? 0,
    scrW: (maxAz - minAz) * FOCAL_PX, scrH: (maxEl - minEl) * FOCAL_PX,
    p95col: pct(cols, 95),
    nearGe1: (nearGe1 / Math.max(nearVis, 1)) * 100,
  };
  aggs.push(a);
  const rel = reliefAt(SEED, ev.ox + S1 / 2, ev.oz + S1 / 2);
  console.log(
    `split (${ev.ox},${ev.oz}) borde ${ev.distNear.toFixed(0)} m [ampl ${rel.amplitude.toFixed(0)} ridge ${(rel.ridgeAmplitude * rel.mountain).toFixed(0)}]: ` +
      `visible ${a.vis.toFixed(0)} % del área · Δh p95 ${a.p95dh.toFixed(2)} max ${a.maxdh.toFixed(2)} m · ` +
      `salto pantalla p95 ${a.p95px.toFixed(1)} max ${a.maxpx.toFixed(1)} px (≥1px: ${a.ge1.toFixed(0)} % · ≥2px: ${a.ge2.toFixed(0)} % · ≥1px en ≤150 m: ${a.nearGe1.toFixed(0)} %) · ` +
      `Δluz facetas p95 ${a.p95lum.toFixed(1)} % (≥2 %: ${a.ge2lum.toFixed(0)} % · ≥5 %: ${a.ge5lum.toFixed(0)} %) · ` +
      `Δcolor suelo p95 ${a.p95col.toFixed(0)}/255 · área en pantalla ~${a.scrW.toFixed(0)}×${a.scrH.toFixed(0)} px`,
  );
}
const mean = (f: (a: Agg) => number) => aggs.reduce((s, a) => s + f(a), 0) / Math.max(aggs.length, 1);
console.log(
  `\nPROMEDIO (${aggs.length} splits): visible ${mean((a) => a.vis).toFixed(0)} % · salto p95 ${mean((a) => a.p95px).toFixed(1)} px · ` +
    `≥1px ${mean((a) => a.ge1).toFixed(0)} % del área visible · Δluz ≥2 % en ${mean((a) => a.ge2lum).toFixed(0)} % (≥5 % en ${mean((a) => a.ge5lum).toFixed(0)} %) · ` +
    `Δcolor p95 ${mean((a) => a.p95col).toFixed(0)}/255 · pantalla ~${mean((a) => a.scrW).toFixed(0)}×${mean((a) => a.scrH).toFixed(0)} px`,
);

// ============ PARTE C — robustez por bioma: 30 tiles L1 aleatorios en r∈[400,2600] m ============
console.log(`\n=== PARTE C · ¿hay biomas donde el pop es mucho peor? (30 tiles L1 al azar, Δ L1→L0 puro) ===`);
let rng = 20260711;
const rand = () => ((rng = (rng * 1664525 + 1013904223) >>> 0) / 2 ** 32);
type CRow = { ox: number; oz: number; ridge: number; ampl: number; p95: number; max: number };
const rows: CRow[] = [];
for (let t = 0; t < 30; t++) {
  const ang = rand() * Math.PI * 2, r = 400 + rand() * 2200;
  const ox = Math.floor((Math.cos(ang) * r) / S1) * S1, oz = Math.floor((Math.sin(ang) * r) / S1) * S1;
  const m1 = makeMesh(ox, oz, STEP1, S1 / STEP1);
  const m0 = makeMesh(ox, oz, STEP0, S1 / STEP0);
  const dhs: number[] = [];
  for (let z = oz + 0.5; z < oz + S1; z += 1) for (let x = ox + 0.5; x < ox + S1; x += 1) dhs.push(Math.abs(m0.at(x, z) - m1.at(x, z)));
  dhs.sort((a, b) => a - b);
  const rel = reliefAt(SEED, ox + S1 / 2, oz + S1 / 2);
  rows.push({ ox, oz, ridge: rel.ridgeAmplitude * rel.mountain, ampl: rel.amplitude, p95: pct(dhs, 95), max: dhs[dhs.length - 1]! });
}
rows.sort((a, b) => a.p95 - b.p95);
const med = rows[Math.floor(rows.length / 2)]!;
console.log(`Δh p95 por tile: min ${rows[0]!.p95.toFixed(3)} m · mediana ${med.p95.toFixed(3)} m · max ${rows[rows.length - 1]!.p95.toFixed(3)} m`);
console.log(`peores 5 tiles (Δh p95 / max · carácter [ampl / ridge efectivo]):`);
for (const r of rows.slice(-5)) console.log(`  (${r.ox},${r.oz}): p95 ${r.p95.toFixed(2)} m · max ${r.max.toFixed(2)} m · ampl ${r.ampl.toFixed(0)} m · ridge ${r.ridge.toFixed(0)} m`);
const corr = (() => {
  const xs = rows.map((r) => r.ridge + r.ampl), ys = rows.map((r) => r.p95);
  const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
  let sxy = 0, sx = 0, sy = 0;
  for (let i = 0; i < xs.length; i++) { sxy += (xs[i]! - mx) * (ys[i]! - my); sx += (xs[i]! - mx) ** 2; sy += (ys[i]! - my) ** 2; }
  return sxy / Math.sqrt(sx * sy);
})();
console.log(`correlación (ampl+ridge efectivo) vs Δh p95: ${corr.toFixed(2)}`);

console.log(`\n=== CONTEXTO DE ENMASCARAMIENTO (leído del código, no simulado) ===`);
console.log(`· clima despejado → fogU.strength = 0 (Atmosphere.tsx:195): NADA de niebla tapando los 77–410 m.`);
console.log(`· sombras del sol solo en ±24 m del jugador (shadow-camera) → el área del pop NUNCA está sombreada.`);
console.log(`· árboles: fade 120→165 m (ScatterManager) → el pop L0 (77–250 m) queda MEDIO tapado solo en biomas de bosque denso;`);
console.log(`  en pradera/sabana/dunas (2–5 árboles/chunk) el suelo está expuesto. El pop L1 (154–410 m) ocurre TRAS la línea de árboles.`);
