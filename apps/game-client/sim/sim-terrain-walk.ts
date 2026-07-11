/**
 * sim-terrain-walk.ts — AUDITORÍA HEADLESS del swap atómico del TerrainManager (D108).
 *
 * Pregunta: caminando 3 km a 7 m/s (60 updates/s), ¿queda ALGÚN update donde un punto del suelo
 * no esté cubierto por al menos un tile MONTADO y VISIBLE (hueco → parpadeo), o cubierto por 2+
 * tiles visibles (solape → z-fighting)?
 *
 * Método: TerrainManager real (material fallback, sin three/webgpu) + DEFAULT_CLIPMAP. En cada
 * update se muestrea:
 *  - grilla NEAR: cada 32 m hasta radio 500 m del jugador,
 *  - grilla FAR: cada 256 m entre 500 y 3000 m,
 *  - además el CENTRO de cada hoja deseada del clipmap (detecta pop-in a CUALQUIER distancia,
 *    incluido el anillo de raíces a 4–8 km al cruzar frontera de raíz).
 * Como los tiles están alineados a potencias de 2, dos tiles se solapan ⇔ uno es ancestro del
 * otro → la cobertura de un punto es EXACTA consultando su tile contenedor en cada nivel 0..6.
 *
 * Correr:  pnpm exec tsx apps/game-client/sim/sim-terrain-walk.ts
 * (Solo lectura del código fuente; no modifica nada.)
 */

import * as THREE from 'three';
import { DEFAULT_WORLD_SEED } from '@polyheim/shared';
import { TerrainManager } from '../src/world/chunks/TerrainManager';
import { collectLeaves, DEFAULT_CLIPMAP, type ClipmapLeaf } from '../src/world/chunks/clipmap';

type Entry = { mesh: THREE.Mesh; key: string; level: number; tx: number; tz: number };

const SEED = DEFAULT_WORLD_SEED;
const CFG = DEFAULT_CLIPMAP;
const BASE = CFG.baseTile; // 64
const MAXL = CFG.maxLevel; // 6
const DT = 1 / 60;
const SPEED = 7; // m/s (~sprint 7.04)
const WALK_METERS = Number(process.env.SIM_WALK_METERS ?? 3000); // override para smoke-test

// ---------- grillas de muestreo (offsets relativos al jugador, precomputados) ----------
type Probe = { dx: number; dz: number; d: number };
const NEAR: Probe[] = [];
for (let dz = -512; dz <= 512; dz += 32)
  for (let dx = -512; dx <= 512; dx += 32) {
    const d = Math.hypot(dx, dz);
    if (d <= 500) NEAR.push({ dx, dz, d });
  }
const FAR: Probe[] = [];
for (let dz = -3072; dz <= 3072; dz += 256)
  for (let dx = -3072; dx <= 3072; dx += 256) {
    const d = Math.hypot(dx, dz);
    if (d > 500 && d <= 3000) FAR.push({ dx, dz, d });
  }

// ---------- clave numérica (level, tx, tz) → entero (rápida para Set) ----------
const keyNum = (l: number, tx: number, tz: number): number => (l * 4096 + (tx + 1024)) * 4096 + (tz + 1024);

/** Nº de tiles VISIBLES que contienen el punto (x,z). 0 = hueco, ≥2 = solape/z-fight. Exacto. */
function coverageCount(vis: Set<number>, x: number, z: number): number {
  let c = 0;
  for (let l = 0; l <= MAXL; l++) {
    const s = BASE * (1 << l);
    if (vis.has(keyNum(l, Math.floor(x / s), Math.floor(z / s)))) c++;
  }
  return c;
}

// ---------- tracker de eventos (rachas de updates consecutivos con la condición activa) ----------
type Ev = { startUpd: number; frames: number; minD: number; maxPts: number; endX: number; endZ: number };
class Tracker {
  events: Ev[] = [];
  private cur: Ev | null = null;
  feed(upd: number, hit: boolean, minD: number, pts: number, px: number, pz: number): void {
    if (hit) {
      if (!this.cur) this.cur = { startUpd: upd, frames: 0, minD: Infinity, maxPts: 0, endX: px, endZ: pz };
      this.cur.frames++;
      this.cur.minD = Math.min(this.cur.minD, minD);
      this.cur.maxPts = Math.max(this.cur.maxPts, pts);
      this.cur.endX = px;
      this.cur.endZ = pz;
    } else if (this.cur) {
      this.events.push(this.cur);
      this.cur = null;
    }
  }
  close(): void {
    if (this.cur) {
      this.events.push(this.cur);
      this.cur = null;
    }
  }
  get totalFrames(): number {
    return this.events.reduce((a, e) => a + e.frames, 0);
  }
}

// ---------- una caminata ----------
/** `hitchEvery`/`hitchDt`: cada N updates simula un frame LARGO (dt grande → el jugador avanza más
 *  por update → más churn del que el throttle de 3 builds/update puede absorber en un solo update). */
function walk(
  name: string,
  x0: number,
  z0: number,
  dirX: number,
  dirZ: number,
  hitchEvery = 0,
  hitchDt = 0,
): void {
  const t0 = Date.now();
  const scene = new THREE.Scene();
  const mgr = new TerrainManager(scene, SEED); // material fallback headless, DEFAULT_CLIPMAP
  const chunksMap = (mgr as unknown as { chunks: Map<string, Entry> }).chunks;
  const stagingMap = (mgr as unknown as { staging: Map<string, Entry> }).staging;

  // --- warm-up: poblar el clipmap inicial ANTES de caminar (la carga inicial no es "parpadeo") ---
  let px = x0;
  let pz = z0;
  const want0 = collectLeaves(px, pz, CFG).length;
  let settleIters = 0;
  for (; settleIters < 2000; settleIters++) {
    mgr.update(px, pz, SEED);
    if (chunksMap.size === want0 && stagingMap.size === 0) break;
  }
  if (chunksMap.size !== want0 || stagingMap.size !== 0)
    throw new Error(`warm-up no convergió: chunks=${chunksMap.size}/${want0} staging=${stagingMap.size}`);

  const totalUpdates = Math.ceil(WALK_METERS / (SPEED * DT));
  const holeNear = new Tracker(); // hueco a ≤500 m
  const holeFar = new Tracker(); // hueco 500–3000 m
  const overlapT = new Tracker(); // 2+ tiles visibles solapados (z-fight)
  const leafGap = new Tracker(); // hoja DESEADA cuyo centro no está cubierto (pop-in a cualquier dist.)

  let totalBuilds = 0;
  let maxBuildsInUpdate = 0;
  let stagingVisibleAnomaly = 0; // staging con mesh.visible=true (violaría D108)
  let chunksInvisibleAnomaly = 0; // chunk promovido/visible-map con mesh.visible=false
  let maxStaleAge = 0; // updates que un tile stale (no deseado) siguió visible
  let maxStagingAge = 0; // updates que un tile esperó en staging
  let maxStaleCount = 0;
  const staleSince = new Map<string, number>();
  const stagingSince = new Map<string, number>();
  const promoByLevel: Record<number, { n: number; minD: number }> = {};
  let prevKeys = new Set<string>();
  for (const k of chunksMap.keys()) prevKeys.add(k); // el warm-up no cuenta como builds de la caminata
  for (const k of stagingMap.keys()) prevKeys.add(k);
  const vis = new Set<number>();
  let minLeafGapDist = Infinity;
  let maxLeafGapDist = 0;

  let walked = 0;
  for (let upd = 0; upd < totalUpdates && walked < WALK_METERS; upd++) {
    const dt = hitchEvery > 0 && upd % hitchEvery === hitchEvery - 1 ? hitchDt : DT;
    px += dirX * SPEED * dt;
    pz += dirZ * SPEED * dt;
    walked += SPEED * dt;
    mgr.update(px, pz, SEED);

    // builds de este update = claves nuevas (chunks+staging) que no existían antes
    const nowKeys = new Set<string>();
    for (const k of chunksMap.keys()) nowKeys.add(k);
    for (const k of stagingMap.keys()) nowKeys.add(k);
    let builds = 0;
    for (const k of nowKeys) if (!prevKeys.has(k)) builds++;
    totalBuilds += builds;
    maxBuildsInUpdate = Math.max(maxBuildsInUpdate, builds);
    prevKeys = nowKeys;

    // conjunto de tiles visibles
    vis.clear();
    for (const e of chunksMap.values()) {
      if (!e.mesh.visible) {
        chunksInvisibleAnomaly++;
        continue;
      }
      vis.add(keyNum(e.level, e.tx, e.tz));
    }
    for (const e of stagingMap.values()) if (e.mesh.visible) stagingVisibleAnomaly++;

    // hojas deseadas AHORA (misma fuente que el manager)
    const desired = collectLeaves(px, pz, CFG);
    const desiredKeys = new Set<string>();
    for (const l of desired) desiredKeys.add(`${l.level},${l.tx},${l.tz}`);

    // edades: stale (visible pero no deseado) y staging
    let staleCount = 0;
    for (const k of chunksMap.keys()) {
      if (!desiredKeys.has(k)) {
        staleCount++;
        if (!staleSince.has(k)) staleSince.set(k, upd);
      }
    }
    for (const k of [...staleSince.keys()]) {
      if (!chunksMap.has(k) || desiredKeys.has(k)) {
        maxStaleAge = Math.max(maxStaleAge, upd - staleSince.get(k)!);
        staleSince.delete(k);
      }
    }
    for (const k of stagingMap.keys()) if (!stagingSince.has(k)) stagingSince.set(k, upd);
    for (const k of [...stagingSince.keys()]) {
      if (!stagingMap.has(k)) {
        maxStagingAge = Math.max(maxStagingAge, upd - stagingSince.get(k)!);
        stagingSince.delete(k);
        // PROMOCIÓN (staging→visible): registra nivel y distancia al jugador (mide dónde "popea" el LOD)
        const e = chunksMap.get(k);
        if (e) {
          const s = BASE * (1 << e.level);
          const d = Math.hypot((e.tx + 0.5) * s - px, (e.tz + 0.5) * s - pz);
          const st = promoByLevel[e.level] ?? (promoByLevel[e.level] = { n: 0, minD: Infinity });
          st.n++;
          st.minD = Math.min(st.minD, d);
        }
      }
    }
    maxStaleCount = Math.max(maxStaleCount, staleCount);

    // --- solape EXACTO entre tiles visibles: un tile y cualquier ancestro visible ---
    let overlapPairs = 0;
    let overlapMinD = Infinity;
    for (const e of chunksMap.values()) {
      if (!e.mesh.visible) continue;
      const s = BASE * (1 << e.level);
      const wx = e.tx * s;
      const wz = e.tz * s;
      for (let la = e.level + 1; la <= MAXL; la++) {
        const sa = BASE * (1 << la);
        if (vis.has(keyNum(la, Math.floor(wx / sa), Math.floor(wz / sa)))) {
          overlapPairs++;
          const cx = wx + s / 2;
          const cz = wz + s / 2;
          overlapMinD = Math.min(overlapMinD, Math.hypot(cx - px, cz - pz));
        }
      }
    }
    overlapT.feed(upd, overlapPairs > 0, overlapMinD, overlapPairs, px, pz);

    // --- huecos en las grillas de muestreo ---
    let nearHoles = 0;
    let nearMinD = Infinity;
    for (const p of NEAR) {
      if (coverageCount(vis, px + p.dx, pz + p.dz) === 0) {
        nearHoles++;
        nearMinD = Math.min(nearMinD, p.d);
      }
    }
    holeNear.feed(upd, nearHoles > 0, nearMinD, nearHoles, px, pz);

    let farHoles = 0;
    let farMinD = Infinity;
    for (const p of FAR) {
      if (coverageCount(vis, px + p.dx, pz + p.dz) === 0) {
        farHoles++;
        farMinD = Math.min(farMinD, p.d);
      }
    }
    holeFar.feed(upd, farHoles > 0, farMinD, farHoles, px, pz);

    // --- centros de hojas deseadas sin cobertura visible (pop-in, cualquier distancia) ---
    let gaps = 0;
    let gapMinD = Infinity;
    for (const l of desired as ClipmapLeaf[]) {
      const s = BASE * (1 << l.level);
      const cx = (l.tx + 0.5) * s;
      const cz = (l.tz + 0.5) * s;
      if (coverageCount(vis, cx, cz) === 0) {
        gaps++;
        const d = Math.hypot(cx - px, cz - pz);
        gapMinD = Math.min(gapMinD, d);
        minLeafGapDist = Math.min(minLeafGapDist, d);
        maxLeafGapDist = Math.max(maxLeafGapDist, d);
      }
    }
    leafGap.feed(upd, gaps > 0, gapMinD, gaps, px, pz);
  }
  holeNear.close();
  holeFar.close();
  overlapT.close();
  leafGap.close();

  const km = WALK_METERS / 1000;
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`\n=== ${name} ===`);
  console.log(
    `inicio (${x0}, ${z0}) dir (${dirX.toFixed(3)}, ${dirZ.toFixed(3)}) · ${WALK_METERS} m · ${totalUpdates} updates · warm-up ${settleIters} iters · ${secs} s reales`,
  );
  console.log(
    `builds totales: ${totalBuilds} (máx ${maxBuildsInUpdate}/update) · stale máx simultáneos: ${maxStaleCount} · edad máx stale: ${maxStaleAge} updates · espera máx en staging: ${maxStagingAge} updates`,
  );
  console.log(
    `anomalías: staging visible=${stagingVisibleAnomaly} · chunk-map invisible=${chunksInvisibleAnomaly}`,
  );
  const promoStr = Object.entries(promoByLevel)
    .map(([l, s]) => `L${l}: ${s.n} swaps, el más cercano a ${s.minD.toFixed(0)} m`)
    .join(' · ');
  console.log(`promociones (swaps visibles) por nivel: ${promoStr}`);
  const report = (label: string, t: Tracker): void => {
    console.log(
      `${label}: ${t.events.length} eventos (${(t.events.length / km).toFixed(2)}/km) · ${t.totalFrames} frames totales con la condición`,
    );
    for (const e of t.events.slice(0, 15)) {
      console.log(
        `   · upd ${e.startUpd} (t=${(e.startUpd / 60).toFixed(1)}s, x≈${e.endX.toFixed(0)}): ${e.frames} frame(s), dist mín ${e.minD === Infinity ? '—' : e.minD.toFixed(0)} m, máx ${e.maxPts} punto(s)/pares`,
      );
    }
    if (t.events.length > 15) console.log(`   · … ${t.events.length - 15} eventos más`);
  };
  report('HUECOS NEAR (≤500 m, grilla 32 m)', holeNear);
  report('HUECOS FAR (500–3000 m, grilla 256 m)', holeFar);
  report('SOLAPES visibles (z-fight)', overlapT);
  report('HOJAS DESEADAS sin cobertura (pop-in, cualquier dist.)', leafGap);
  if (leafGap.events.length > 0)
    console.log(
      `   distancia de pop-in: mín ${minLeafGapDist.toFixed(0)} m · máx ${maxLeafGapDist.toFixed(0)} m (visión nominal ${BASE * 2 ** MAXL} m)`,
    );

  mgr.dispose();
}

// A) recta +X arrancando en x=4000: cruza la frontera de raíz (4096 m) a los ~96 m y sigue 2.9 km.
walk('A · RECTA +X con cruce de frontera de raíz (4096 m)', 4000, 32.5, 1, 0);
// B) diagonal cruzando la ESQUINA de raíz (4096, 4096): cambian rtx y rtz casi a la vez (peor caso).
const inv = 1 / Math.SQRT2;
walk('B · DIAGONAL con cruce de esquina de raíz', 4000, 4000.7, inv, inv);
// C) recta +X con HITCH de 300 ms cada segundo (frame largo → salto de 2.1 m → churn > throttle).
walk('C · RECTA +X con hitches de 300 ms cada 60 updates', 4000, 32.5, 1, 0, 60, 0.3);
// D) recta +X con hitch BRUTAL de 1 s cada 2 s (peor caso de GC/carga: salto de 7 m por update).
walk('D · RECTA +X con hitches de 1 s cada 120 updates', 4000, 32.5, 1, 0, 120, 1.0);
