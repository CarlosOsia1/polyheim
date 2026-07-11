/**
 * verify-lod-promo-pop.sim.ts — VERIFICACIÓN ESCÉPTICA del hallazgo "pop de promoción LOD".
 *
 * Pregunta: cuando un tile L1 (128 m, celdas de 4 m) se parte en 4 tiles L0 (64 m, celdas de 2 m)
 * delante del jugador que camina, ¿el cambio instantáneo de geometría/sombreado/color es PERCEPTIBLE
 * (píxeles de desplazamiento, saltos de normal facetada, delta de color de suelo) a la distancia real
 * a la que ocurre? Y ¿con qué frecuencia pasa delante de la cámara?
 *
 * Corre headless: solo módulos PUROS (clipmap + chunkGeometry + @polyheim/terrain). No modifica nada.
 */
import {
  collectLeaves,
  DEFAULT_CLIPMAP,
  resolutionForLevel,
  type ClipmapLeaf,
} from '../src/world/chunks/clipmap';
import { surfaceHeightAt, soilLinearAt } from '@polyheim/terrain';

const SEED = 1337; // DEFAULT_WORLD_SEED (@polyheim/shared)
const SPEED = 4.4; // m/s caminando
const DT = 1 / 60;
const WALK_KM = 3;
const START = { x: 220, z: 141 }; // fuera del claro-origen (rOuter=92), desalineado de la grilla
const HEADING = { x: 1, z: 0 }; // +X

const cfg = DEFAULT_CLIPMAP;
const key = (l: ClipmapLeaf) => `${l.level},${l.tx},${l.tz}`;

// ---------- utilidades geométricas ----------
function distToRect(px: number, pz: number, ox: number, oz: number, s: number): number {
  const dx = Math.max(ox - px, 0, px - (ox + s));
  const dz = Math.max(oz - pz, 0, pz - (oz + s));
  return Math.hypot(dx, dz);
}

/** Altura renderizada (interp. lineal por triángulos, diagonal b–c como en chunkGeometry) sobre una
 *  grilla de muestras de paso `step` anclada en (ox,oz), consultada en el punto mundial (x,z). */
function meshHeightAt(
  h: (i: number, j: number) => number,
  ox: number,
  oz: number,
  step: number,
  n: number, // celdas por lado
  x: number,
  z: number,
): number {
  let u = (x - ox) / step;
  let v = (z - oz) / step;
  u = Math.min(Math.max(u, 0), n - 1e-9);
  v = Math.min(Math.max(v, 0), n - 1e-9);
  const i = Math.floor(u);
  const j = Math.floor(v);
  const fu = u - i;
  const fv = v - j;
  const ha = h(i, j);
  const hb = h(i + 1, j);
  const hc = h(i, j + 1);
  const hd = h(i + 1, j + 1);
  // triángulos (a,c,b) y (b,c,d) — misma diagonal que chunkGeometry
  if (fu + fv < 1) return ha + fu * (hb - ha) + fv * (hc - ha);
  return hd + (1 - fu) * (hc - hd) + (1 - fv) * (hb - hd);
}

/** Normal facetada del triángulo que contiene (x,z) en esa malla. */
function meshFacetNormal(
  h: (i: number, j: number) => number,
  ox: number,
  oz: number,
  step: number,
  n: number,
  x: number,
  z: number,
): [number, number, number] {
  let u = (x - ox) / step;
  let v = (z - oz) / step;
  u = Math.min(Math.max(u, 0), n - 1e-9);
  v = Math.min(Math.max(v, 0), n - 1e-9);
  const i = Math.floor(u);
  const j = Math.floor(v);
  const fu = u - i;
  const fv = v - j;
  const ha = h(i, j);
  const hb = h(i + 1, j);
  const hc = h(i, j + 1);
  const hd = h(i + 1, j + 1);
  // tri (a,c,b): e1 = c-a = (0,hc-ha,step); e2 = b-a = (step,hb-ha,0); N = e1×e2
  let nx: number, ny: number, nz: number;
  if (fu + fv < 1) {
    nx = (hc - ha) * 0 - step * (hb - ha); // e1×e2 componente x = e1y*e2z - e1z*e2y
    nx = (hc - ha) * 0 - step * 0; // placeholder, se recalcula abajo con fórmula completa
    // e1=(0, hc-ha, step), e2=(step, hb-ha, 0)
    const e1y = hc - ha, e1z = step, e2x = step, e2y = hb - ha;
    nx = e1y * 0 - e1z * e2y;
    ny = e1z * e2x - 0 * 0;
    nz = 0 * e2y - e1y * e2x;
  } else {
    // tri (b,c,d): b=(step,hb,0), c=(0,hc,step), d=(step,hd,step)
    // e1 = c-d = (-step, hc-hd, 0), e2 = b-d = (0, hb-hd, -step)
    const e1x = -step, e1y = hc - hd, e2y = hb - hd, e2z = -step;
    nx = e1y * e2z - 0 * e2y;
    ny = 0 * 0 - e1x * e2z;
    nz = e1x * e2y - e1y * 0;
  }
  const len = Math.hypot(nx, ny, nz) || 1;
  let out: [number, number, number] = [nx / len, ny / len, nz / len];
  if (out[1] < 0) out = [-out[0], -out[1], -out[2]];
  return out;
}

function pct(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const i = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[i]!;
}

// ---------- PARTE 1: censo de eventos de swap caminando ----------
type PopEvent = {
  frame: number;
  level: number; // nivel NUEVO que aparece
  parent: { ox: number; oz: number; s: number }; // área que cambia (el rect del tile nuevo)
  distNear: number; // distancia del jugador al borde más cercano del área
  ahead: boolean; // ¿dentro de ±55° del rumbo? (aprox. en pantalla)
  px: number;
  pz: number;
};

const totalFrames = Math.round((WALK_KM * 1000) / SPEED / DT);
let prev = new Map<string, ClipmapLeaf>();
const events: PopEvent[] = [];
const splitParents: { ox: number; oz: number; frame: number; px: number; pz: number; distNear: number }[] = [];
const seenParent = new Set<string>();

for (let f = 0; f <= totalFrames; f++) {
  const px = START.x + HEADING.x * SPEED * DT * f;
  const pz = START.z + HEADING.z * SPEED * DT * f;
  const leaves = collectLeaves(px, pz, cfg);
  const cur = new Map<string, ClipmapLeaf>();
  for (const l of leaves) cur.set(key(l), l);
  if (f > 0) {
    for (const [k, l] of cur) {
      if (prev.has(k)) continue;
      const s = cfg.baseTile * 2 ** l.level;
      const ox = l.tx * s;
      const oz = l.tz * s;
      const dNear = distToRect(px, pz, ox, oz, s);
      const cx = ox + s / 2 - px;
      const cz = oz + s / 2 - pz;
      const cos = (cx * HEADING.x + cz * HEADING.z) / (Math.hypot(cx, cz) || 1);
      const ahead = cos > Math.cos((55 * Math.PI) / 180);
      events.push({ frame: f, level: l.level, parent: { ox, oz, s }, distNear: dNear, ahead, px, pz });
      // ¿es un hijo L0 de un split L1→4×L0? (el área padre es el L1 que lo contenía antes)
      if (l.level === 0) {
        const ps = cfg.baseTile * 2;
        const pox = Math.floor(ox / ps) * ps;
        const poz = Math.floor(oz / ps) * ps;
        const pk = `${pox},${poz}`;
        if (!seenParent.has(pk) && prev.has(`1,${pox / ps},${poz / ps}`)) {
          seenParent.add(pk);
          splitParents.push({ ox: pox, oz: poz, frame: f, px, pz, distNear: distToRect(px, pz, pox, poz, ps) });
        }
      }
    }
  }
  prev = cur;
}

const byLevel = new Map<number, { n: number; nAhead: number; minNear: number; nears: number[] }>();
for (const e of events) {
  let b = byLevel.get(e.level);
  if (!b) byLevel.set(e.level, (b = { n: 0, nAhead: 0, minNear: Infinity, nears: [] }));
  b.n++;
  if (e.ahead) {
    b.nAhead++;
    b.nears.push(e.distNear);
  }
  b.minNear = Math.min(b.minNear, e.distNear);
}

console.log(`=== PARTE 1 · caminata recta de ${WALK_KM} km a ${SPEED} m/s (${totalFrames} frames @60fps), seed ${SEED} ===`);
console.log(`inicio (${START.x},${START.z}) rumbo +X · tiles nuevos que APARECEN (pop de su área) por nivel:`);
for (const [lvl, b] of [...byLevel.entries()].sort((a, c) => a[0] - c[0])) {
  b.nears.sort((a, c) => a - c);
  console.log(
    `  L${lvl}: ${b.n} apariciones (${(b.n / WALK_KM).toFixed(1)}/km) · ${b.nAhead} DELANTE (±55°) · ` +
      `dist. borde más cercano: min ${b.minNear.toFixed(1)} m · mediana(delante) ${pct(b.nears, 50).toFixed(1)} m`,
  );
}
// frames con al menos un evento delante
const framesWithAhead = new Set(events.filter((e) => e.ahead && e.level <= 1).map((e) => e.frame));
console.log(
  `frames con ≥1 aparición L0/L1 DELANTE: ${framesWithAhead.size} → un pop visible en pantalla cada ` +
    `${((totalFrames / Math.max(framesWithAhead.size, 1)) * DT).toFixed(1)} s de caminata (${(
      (WALK_KM * 1000) / Math.max(framesWithAhead.size, 1)
    ).toFixed(0)} m)`,
);
console.log(`splits L1→4·L0 únicos: ${splitParents.length} (${(splitParents.length / WALK_KM).toFixed(1)}/km)`);

// ---------- PARTE 2: magnitud visual del pop en los splits REALES delante del jugador ----------
console.log(`\n=== PARTE 2 · magnitud del cambio L1(4 m)→L0(2 m) en los splits reales de la caminata ===`);
const res0 = resolutionForLevel(cfg, 0); // 32 → celda 2 m en tile 64
const res1 = resolutionForLevel(cfg, 1); // 32 → celda 4 m en tile 128
const S1 = cfg.baseTile * 2; // 128
const step1 = S1 / res1; // 4 m
const step0 = cfg.baseTile / res0; // 2 m

const EYE = 2.4; // altura de ojo aprox. (cámara 3ª persona) sobre el suelo del jugador
const PX_PER_RAD = 1080 / ((60 * Math.PI) / 180); // 1080p, FOV vertical 60°

// muestreo: elegir hasta 10 splits repartidos
const chosen = splitParents.filter((_, i) => i % Math.max(1, Math.floor(splitParents.length / 10)) === 0).slice(0, 10);

type EvStats = {
  distNear: number;
  maxDh: number;
  p95Dh: number;
  maxPx: number;
  p95Px: number;
  areaGe1px: number;
  areaGe2px: number;
  p95Ang: number;
  maxAng: number;
  areaAngGe5: number;
  areaAngGe10: number;
  p95LumPct: number;
  areaLumGe5pct: number;
  tileScreenH: number; // alto en px del área en pantalla (extensión vertical angular)
  tileScreenW: number;
};

const all: EvStats[] = [];
for (const sp of chosen) {
  // alturas L1: grilla (res1+1)² paso 4 m sobre el padre
  const h1 = new Float64Array((res1 + 1) * (res1 + 1));
  for (let j = 0; j <= res1; j++)
    for (let i = 0; i <= res1; i++) h1[j * (res1 + 1) + i] = surfaceHeightAt(SEED, sp.ox + i * step1, sp.oz + j * step1);
  const H1 = (i: number, j: number) => h1[j * (res1 + 1) + i]!;
  // alturas L0: el mosaico 2×2 de hijos comparte el mismo campo → una grilla paso 2 m sobre el padre
  const n0 = S1 / step0; // 64 celdas de 2 m
  const h0 = new Float64Array((n0 + 1) * (n0 + 1));
  for (let j = 0; j <= n0; j++)
    for (let i = 0; i <= n0; i++) h0[j * (n0 + 1) + i] = surfaceHeightAt(SEED, sp.ox + i * step0, sp.oz + j * step0);
  const H0 = (i: number, j: number) => h0[j * (n0 + 1) + i]!;

  // colores: linear RGB por vértice, Gouraud-interp con la misma triangulación
  const c1 = new Float32Array((res1 + 1) * (res1 + 1) * 3);
  for (let j = 0; j <= res1; j++)
    for (let i = 0; i <= res1; i++) soilLinearAt(SEED, sp.ox + i * step1, sp.oz + j * step1, c1, (j * (res1 + 1) + i) * 3);
  const c0 = new Float32Array((n0 + 1) * (n0 + 1) * 3);
  for (let j = 0; j <= n0; j++)
    for (let i = 0; i <= n0; i++) soilLinearAt(SEED, sp.ox + i * step0, sp.oz + j * step0, c0, (j * (n0 + 1) + i) * 3);
  const lum = (c: Float32Array, idx: number) => 0.2126 * c[idx * 3]! + 0.7152 * c[idx * 3 + 1]! + 0.0722 * c[idx * 3 + 2]!;
  const L1v = (i: number, j: number) => lum(c1, j * (res1 + 1) + i);
  const L0v = (i: number, j: number) => lum(c0, j * (n0 + 1) + i);

  const eyeY = surfaceHeightAt(SEED, sp.px, sp.pz) + EYE;
  const dhs: number[] = [];
  const pxs: number[] = [];
  const angs: number[] = [];
  const lums: number[] = [];
  let ge1 = 0, ge2 = 0, ang5 = 0, ang10 = 0, lum5 = 0, total = 0;
  let minElev = Infinity, maxElev = -Infinity, minAz = Infinity, maxAz = -Infinity;
  const GRID = 1; // paso de muestreo 1 m
  for (let z = sp.oz + 0.5; z < sp.oz + S1; z += GRID) {
    for (let x = sp.ox + 0.5; x < sp.ox + S1; x += GRID) {
      total++;
      const ha = meshHeightAt(H1, sp.ox, sp.oz, step1, res1, x, z);
      const hb = meshHeightAt(H0, sp.ox, sp.oz, step0, n0, x, z);
      const dh = Math.abs(hb - ha);
      dhs.push(dh);
      const dist = Math.hypot(x - sp.px, z - sp.pz);
      // desplazamiento angular vertical del punto en pantalla (aprox: Δelevación)
      const e1 = Math.atan2(ha - eyeY, dist);
      const e0 = Math.atan2(hb - eyeY, dist);
      const dpx = Math.abs(e0 - e1) * PX_PER_RAD;
      pxs.push(dpx);
      if (dpx >= 1) ge1++;
      if (dpx >= 2) ge2++;
      // normal facetada
      const nA = meshFacetNormal(H1, sp.ox, sp.oz, step1, res1, x, z);
      const nB = meshFacetNormal(H0, sp.ox, sp.oz, step0, n0, x, z);
      const dot = Math.min(1, Math.max(-1, nA[0] * nB[0] + nA[1] * nB[1] + nA[2] * nB[2]));
      const angDeg = (Math.acos(dot) * 180) / Math.PI;
      angs.push(angDeg);
      if (angDeg >= 5) ang5++;
      if (angDeg >= 10) ang10++;
      // color (luminancia relativa)
      const lA = meshHeightAt(L1v, sp.ox, sp.oz, step1, res1, x, z);
      const lB = meshHeightAt(L0v, sp.ox, sp.oz, step0, n0, x, z);
      const rel = (Math.abs(lB - lA) / Math.max(lA, 1e-4)) * 100;
      lums.push(rel);
      if (rel >= 5) lum5++;
      // extensión en pantalla del área (con la geometría L0)
      const elev = Math.atan2(hb - eyeY, dist);
      minElev = Math.min(minElev, elev);
      maxElev = Math.max(maxElev, elev);
      const az = Math.atan2(z - sp.pz, x - sp.px);
      minAz = Math.min(minAz, az);
      maxAz = Math.max(maxAz, az);
    }
  }
  dhs.sort((a, b) => a - b);
  pxs.sort((a, b) => a - b);
  angs.sort((a, b) => a - b);
  lums.sort((a, b) => a - b);
  const st: EvStats = {
    distNear: sp.distNear,
    maxDh: dhs[dhs.length - 1]!,
    p95Dh: pct(dhs, 95),
    maxPx: pxs[pxs.length - 1]!,
    p95Px: pct(pxs, 95),
    areaGe1px: (ge1 / total) * 100,
    areaGe2px: (ge2 / total) * 100,
    p95Ang: pct(angs, 95),
    maxAng: angs[angs.length - 1]!,
    areaAngGe5: (ang5 / total) * 100,
    areaAngGe10: (ang10 / total) * 100,
    p95LumPct: pct(lums, 95),
    areaLumGe5pct: (lum5 / total) * 100,
    tileScreenH: (maxElev - minElev) * PX_PER_RAD,
    tileScreenW: (maxAz - minAz) * PX_PER_RAD, // misma escala aprox (px/rad)
  };
  all.push(st);
  console.log(
    `split en (${sp.ox},${sp.oz}) · borde a ${sp.distNear.toFixed(1)} m · ` +
      `Δh p95 ${st.p95Dh.toFixed(2)} m max ${st.maxDh.toFixed(2)} m · ` +
      `salto en pantalla p95 ${st.p95Px.toFixed(1)} px max ${st.maxPx.toFixed(1)} px · ` +
      `área ≥1px ${st.areaGe1px.toFixed(1)} % ≥2px ${st.areaGe2px.toFixed(1)} % · ` +
      `Δnormal p95 ${st.p95Ang.toFixed(1)}° max ${st.maxAng.toFixed(1)}° (≥5°: ${st.areaAngGe5.toFixed(0)} % · ≥10°: ${st.areaAngGe10.toFixed(0)} %) · ` +
      `Δlum suelo p95 ${st.p95LumPct.toFixed(1)} % (≥5 %: ${st.areaLumGe5pct.toFixed(0)} %) · ` +
      `área en pantalla ~${st.tileScreenW.toFixed(0)}×${st.tileScreenH.toFixed(0)} px`,
  );
}

// resumen agregado
const avg = (f: (s: EvStats) => number) => all.reduce((a, s) => a + f(s), 0) / Math.max(all.length, 1);
console.log(`\nPROMEDIOS sobre ${all.length} splits reales:`);
console.log(
  `  Δh p95 ${avg((s) => s.p95Dh).toFixed(2)} m · salto p95 ${avg((s) => s.p95Px).toFixed(1)} px · ` +
    `área ≥1px ${avg((s) => s.areaGe1px).toFixed(1)} % · Δnormal ≥5° en ${avg((s) => s.areaAngGe5).toFixed(0)} % del área ` +
    `(≥10°: ${avg((s) => s.areaAngGe10).toFixed(0)} %) · Δlum ≥5 % en ${avg((s) => s.areaLumGe5pct).toFixed(0)} % · ` +
    `tamaño en pantalla ~${avg((s) => s.tileScreenW).toFixed(0)}×${avg((s) => s.tileScreenH).toFixed(0)} px`,
);
