/**
 * verify-TERR-01.ts — VERIFICACIÓN ESCÉPTICA e INDEPENDIENTE del hallazgo TERR-01:
 * «el swap atómico (D108) elimina el 100% de los huecos y el 100% del z-fighting del terreno».
 *
 * Diferencias metodológicas vs sim-terrain-walk.ts (el script del auditor):
 *  1. Cobertura EXACTA POR ÁREA (recursión en el quadtree), no solo muestreo de puntos:
 *     - BLINK-ÁREA: cada tile visible que DESAPARECE del set visible entre updates se verifica:
 *       si su rect sigue dentro de la región deseada (3×3 raíces) debe quedar 100% cubierto por el
 *       set visible nuevo. Área descubierta = hueco real (lo que el jugador vería parpadear).
 *     - HOJA DESEADA: cobertura exacta de TODO el rect de cada hoja deseada, clasificada:
 *       BLINK (cubierta en t-1 → descubierta en t: algo desapareció) vs POP-IN (nunca cubierta:
 *       terreno nuevo que aún no llegó — latencia, no parpadeo).
 *  2. SOLAPE exacto (z-fight): tile visible con ancestro estricto visible (potencia de 2 ⇒ único caso).
 *  3. Grilla de puntos NEAR (32 m hasta 400 m) como cinturón extra, con clasificación perdido/nuevo.
 *  4. Trayectorias ADVERSARIAS que el auditor NO corrió: esquina de raíz exacta, hitch de 1 s EN el
 *     cruce, zigzag, oscilación con reversas, oscilación CRUZANDO la frontera de raíz ida-y-vuelta,
 *     circle-strafe r=25 m alrededor de la esquina de raíz (4 cruces de raíz por vuelta), saltos
 *     laterales de cámara de ±9 m, random walk con hitches aleatorios, presets 'cerca' y 'epica'.
 *  5. TEST DE MUTACIÓN del checker: un manager ROTO (comportamiento pre-D108: desmonta YA y
 *     construye después) pasa por el MISMO checker — DEBE producir blinks; si no, el checker es ciego.
 *  6. Invariantes profundos: staging SIEMPRE invisible, chunks del mapa SIEMPRE visibles y montados
 *     (mesh.parent === group), throttle ≤ 3 builds/update, set visible nunca vacío.
 *
 * Correr:  pnpm exec tsx apps/game-client/sim/verify-TERR-01.ts
 * (Solo lee código fuente; no modifica nada.)
 */

import * as THREE from 'three';
import { DEFAULT_WORLD_SEED } from '@polyheim/shared';
import { TerrainManager } from '../src/world/chunks/TerrainManager';
import {
  collectLeaves,
  clipmapForPreset,
  DEFAULT_CLIPMAP,
  type ClipmapConfig,
  type ClipmapLeaf,
} from '../src/world/chunks/clipmap';

type Entry = { mesh: THREE.Mesh; key: string; level: number; tx: number; tz: number };

const SEED = DEFAULT_WORLD_SEED;
const DT = 1 / 60;
const SPEED = 7.04; // sprint real (4.4 · 1.6)

const keyOf = (l: number, tx: number, tz: number): string => `${l},${tx},${tz}`;
const parseKey = (k: string): [number, number, number] => k.split(',').map(Number) as [number, number, number];

// ---------------- cobertura EXACTA (tiles potencia de 2: solape ⇔ ancestro/descendiente) ----------------
function coveredDown(vis: Set<string>, l: number, tx: number, tz: number): boolean {
  if (vis.has(keyOf(l, tx, tz))) return true;
  if (l === 0) return false;
  const c = l - 1;
  return (
    coveredDown(vis, c, 2 * tx, 2 * tz) &&
    coveredDown(vis, c, 2 * tx + 1, 2 * tz) &&
    coveredDown(vis, c, 2 * tx, 2 * tz + 1) &&
    coveredDown(vis, c, 2 * tx + 1, 2 * tz + 1)
  );
}
/** ¿El rect del tile (l,tx,tz) está 100% cubierto por tiles de `vis`? (ancestro-o-self o descendientes). */
function coveredExact(vis: Set<string>, l: number, tx: number, tz: number, maxl: number): boolean {
  let ax = tx;
  let az = tz;
  for (let la = l + 1; la <= maxl; la++) {
    ax = Math.floor(ax / 2);
    az = Math.floor(az / 2);
    if (vis.has(keyOf(la, ax, az))) return true;
  }
  return coveredDown(vis, l, tx, tz);
}
/** Nº de tiles visibles que contienen el punto (x,z) — 0=hueco, ≥2=solape. Exacto por alineación. */
function coverPoint(vis: Set<string>, x: number, z: number, base: number, maxl: number): number {
  let c = 0;
  for (let l = 0; l <= maxl; l++) {
    const s = base * 2 ** l;
    if (vis.has(keyOf(l, Math.floor(x / s), Math.floor(z / s)))) c++;
  }
  return c;
}
function distToTile(px: number, pz: number, base: number, l: number, tx: number, tz: number): number {
  const s = base * 2 ** l;
  const x0 = tx * s;
  const z0 = tz * s;
  const dx = Math.max(x0 - px, 0, px - (x0 + s));
  const dz = Math.max(z0 - pz, 0, pz - (z0 + s));
  return Math.hypot(dx, dz);
}

// ---------------- autotest del checker ----------------
function selfTest(): void {
  const maxl = 6;
  const v1 = new Set([keyOf(2, 3, 3)]);
  if (!coveredExact(v1, 2, 3, 3, maxl)) throw new Error('selftest: self falla');
  if (!coveredExact(v1, 0, 12, 12, maxl)) throw new Error('selftest: ancestro falla');
  const v2 = new Set([keyOf(0, 6, 6), keyOf(0, 7, 6), keyOf(0, 6, 7), keyOf(0, 7, 7)]);
  if (!coveredExact(v2, 1, 3, 3, maxl)) throw new Error('selftest: 4 hijos falla');
  const v3 = new Set([keyOf(0, 6, 6), keyOf(0, 7, 6), keyOf(0, 6, 7)]);
  if (coveredExact(v3, 1, 3, 3, maxl)) throw new Error('selftest: hueco de 1/4 NO detectado');
  if (coveredExact(new Set<string>(), 0, -5, -5, maxl)) throw new Error('selftest: vacío cubre?');
  const v4 = new Set([keyOf(3, -1, -1)]);
  if (!coveredExact(v4, 0, -1, -1, maxl)) throw new Error('selftest: ancestro negativo falla');
  if (coveredExact(v4, 0, 0, 0, maxl)) throw new Error('selftest: falso positivo con negativos');
  console.log('selftest del checker de cobertura: OK');
}

// ---------------- LCG sembrado ----------------
function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

// ---------------- runner ----------------
type Result = {
  name: string;
  updates: number;
  builds: number;
  maxBuildsPerUpdate: number;
  blinkAreaFrames: number; // frames con ≥1 tile removido cuyo rect (en región) quedó DESCUBIERTO
  blinkAreaMinD: number;
  leafBlinkFrames: number; // frames con ≥1 hoja deseada descubierta que SÍ estaba cubierta en t-1
  leafBlinkMinD: number;
  pointLostFrames: number; // frames con ≥1 punto de grilla near que PERDIÓ cobertura vs t-1
  pointLostMinD: number;
  nearHoleFrames: number; // frames con ≥1 punto near descubierto (cualquier causa)
  nearHoleMinD: number;
  overlapFrames: number; // frames con solape visible (z-fight)
  overlapMinD: number;
  popInFrames: number; // frames con ≥1 hoja deseada nunca-cubierta (terreno nuevo pendiente)
  popInMinD: number;
  popInMaxStreak: number; // updates consecutivos máx que una hoja deseada siguió descubierta
  farewellRemovals: number; // removidos ya fuera de la región 3×3 (salida por atrás, ≥4 km)
  maxStale: number;
  maxStaleAge: number;
  maxStagingAge: number;
  anomalies: string[];
  detail: string[];
};

function runWalk(
  name: string,
  cfg: ClipmapConfig,
  x0: number,
  z0: number,
  totalUpdates: number,
  step: (upd: number, pos: { x: number; z: number }) => void,
): Result {
  const t0 = Date.now();
  const BASE = cfg.baseTile;
  const MAXL = cfg.maxLevel;
  const S = BASE * 2 ** MAXL;
  const scene = new THREE.Scene();
  const mgr = new TerrainManager(scene, SEED, undefined, cfg);
  const chunksMap = (mgr as unknown as { chunks: Map<string, Entry> }).chunks;
  const stagingMap = (mgr as unknown as { staging: Map<string, Entry> }).staging;
  const group = (mgr as unknown as { group: THREE.Group }).group;

  const pos = { x: x0, z: z0 };
  const want0 = collectLeaves(pos.x, pos.z, cfg).length;
  let warm = 0;
  for (; warm < 4000; warm++) {
    mgr.update(pos.x, pos.z, SEED);
    if (chunksMap.size === want0 && stagingMap.size === 0) break;
  }
  if (chunksMap.size !== want0 || stagingMap.size !== 0) throw new Error(`${name}: warm-up no convergió`);

  // grilla near relativa al jugador (cinturón extra, además de los checks exactos por área)
  const NEAR: { dx: number; dz: number; d: number }[] = [];
  for (let dz = -400; dz <= 400; dz += 32)
    for (let dx = -400; dx <= 400; dx += 32) {
      const d = Math.hypot(dx, dz);
      if (d <= 400) NEAR.push({ dx, dz, d });
    }

  const r: Result = {
    name,
    updates: totalUpdates,
    builds: 0,
    maxBuildsPerUpdate: 0,
    blinkAreaFrames: 0,
    blinkAreaMinD: Infinity,
    leafBlinkFrames: 0,
    leafBlinkMinD: Infinity,
    pointLostFrames: 0,
    pointLostMinD: Infinity,
    nearHoleFrames: 0,
    nearHoleMinD: Infinity,
    overlapFrames: 0,
    overlapMinD: Infinity,
    popInFrames: 0,
    popInMinD: Infinity,
    popInMaxStreak: 0,
    farewellRemovals: 0,
    maxStale: 0,
    maxStaleAge: 0,
    maxStagingAge: 0,
    anomalies: [],
    detail: [],
  };

  let prevVis = new Set<string>();
  for (const e of chunksMap.values()) if (e.mesh.visible) prevVis.add(keyOf(e.level, e.tx, e.tz));
  let prevKeys = new Set<string>([...chunksMap.keys(), ...stagingMap.keys()]);
  const uncoveredSince = new Map<string, number>();
  const staleSince = new Map<string, number>();
  const stagingSince = new Map<string, number>();

  for (let upd = 0; upd < totalUpdates; upd++) {
    step(upd, pos);
    mgr.update(pos.x, pos.z, SEED);

    // throttle de builds
    const nowKeys = new Set<string>([...chunksMap.keys(), ...stagingMap.keys()]);
    let builds = 0;
    for (const k of nowKeys) if (!prevKeys.has(k)) builds++;
    r.builds += builds;
    r.maxBuildsPerUpdate = Math.max(r.maxBuildsPerUpdate, builds);
    prevKeys = nowKeys;

    // set visible + invariantes profundos
    const vis = new Set<string>();
    for (const e of chunksMap.values()) {
      if (!e.mesh.visible) {
        r.anomalies.push(`upd ${upd}: chunk ${e.key} en mapa de visibles con mesh.visible=false`);
        continue;
      }
      if (e.mesh.parent !== group) {
        r.anomalies.push(`upd ${upd}: chunk ${e.key} visible pero FUERA del group`);
        continue;
      }
      vis.add(keyOf(e.level, e.tx, e.tz));
    }
    for (const e of stagingMap.values()) if (e.mesh.visible) r.anomalies.push(`upd ${upd}: staging ${e.key} VISIBLE (viola D108)`);
    if (vis.size === 0) r.anomalies.push(`upd ${upd}: set visible VACÍO`);

    const rtx = Math.floor(pos.x / S);
    const rtz = Math.floor(pos.z / S);

    // 1) BLINK-ÁREA exacto: tile visible removido dentro de la región 3×3 debe quedar cubierto
    let blinkArea = 0;
    for (const k of prevVis) {
      if (vis.has(k)) continue;
      const [l, tx, tz] = parseKey(k);
      const f = 2 ** (MAXL - l);
      const rootX = Math.floor(tx / f);
      const rootZ = Math.floor(tz / f);
      if (rootX < rtx - 1 || rootX > rtx + 1 || rootZ < rtz - 1 || rootZ > rtz + 1) {
        r.farewellRemovals++;
        continue;
      }
      if (!coveredExact(vis, l, tx, tz, MAXL)) {
        blinkArea++;
        const d = distToTile(pos.x, pos.z, BASE, l, tx, tz);
        r.blinkAreaMinD = Math.min(r.blinkAreaMinD, d);
        if (r.detail.length < 12) r.detail.push(`BLINK-ÁREA upd ${upd}: L${l}(${tx},${tz}) removido y DESCUBIERTO a ${d.toFixed(0)} m`);
      }
    }
    if (blinkArea > 0) r.blinkAreaFrames++;

    // 2) SOLAPE exacto (z-fight)
    let overlaps = 0;
    for (const k of vis) {
      const [l, tx, tz] = parseKey(k);
      let ax = tx;
      let az = tz;
      for (let la = l + 1; la <= MAXL; la++) {
        ax = Math.floor(ax / 2);
        az = Math.floor(az / 2);
        if (vis.has(keyOf(la, ax, az))) {
          overlaps++;
          const d = distToTile(pos.x, pos.z, BASE, l, tx, tz);
          r.overlapMinD = Math.min(r.overlapMinD, d);
          if (r.detail.length < 12) r.detail.push(`SOLAPE upd ${upd}: L${l}(${tx},${tz}) bajo ancestro L${la} visible, a ${d.toFixed(0)} m`);
        }
      }
    }
    if (overlaps > 0) r.overlapFrames++;

    // 3) hojas deseadas: cobertura EXACTA de todo el rect; blink (estaba cubierta) vs pop-in (nueva)
    const desired = collectLeaves(pos.x, pos.z, cfg);
    const desiredKeys = new Set<string>();
    let leafBlinks = 0;
    let popIns = 0;
    for (const leaf of desired) {
      const k = keyOf(leaf.level, leaf.tx, leaf.tz);
      desiredKeys.add(k);
      if (coveredExact(vis, leaf.level, leaf.tx, leaf.tz, MAXL)) {
        if (uncoveredSince.has(k)) {
          r.popInMaxStreak = Math.max(r.popInMaxStreak, upd - uncoveredSince.get(k)!);
          uncoveredSince.delete(k);
        }
        continue;
      }
      const d = distToTile(pos.x, pos.z, BASE, leaf.level, leaf.tx, leaf.tz);
      if (coveredExact(prevVis, leaf.level, leaf.tx, leaf.tz, MAXL)) {
        leafBlinks++;
        r.leafBlinkMinD = Math.min(r.leafBlinkMinD, d);
        if (r.detail.length < 12) r.detail.push(`BLINK-HOJA upd ${upd}: hoja L${leaf.level}(${leaf.tx},${leaf.tz}) descubierta a ${d.toFixed(0)} m`);
      } else {
        popIns++;
        r.popInMinD = Math.min(r.popInMinD, d);
        if (!uncoveredSince.has(k)) uncoveredSince.set(k, upd);
      }
    }
    if (leafBlinks > 0) r.leafBlinkFrames++;
    if (popIns > 0) r.popInFrames++;
    for (const k of [...uncoveredSince.keys()])
      if (!desiredKeys.has(k)) {
        r.popInMaxStreak = Math.max(r.popInMaxStreak, upd - uncoveredSince.get(k)!);
        uncoveredSince.delete(k);
      }

    // 4) cinturón: grilla near de puntos (perdido vs hueco de cualquier tipo)
    let lost = 0;
    let holes = 0;
    for (const p of NEAR) {
      const x = pos.x + p.dx;
      const z = pos.z + p.dz;
      if (coverPoint(vis, x, z, BASE, MAXL) === 0) {
        holes++;
        r.nearHoleMinD = Math.min(r.nearHoleMinD, p.d);
        if (coverPoint(prevVis, x, z, BASE, MAXL) > 0) {
          lost++;
          r.pointLostMinD = Math.min(r.pointLostMinD, p.d);
          if (r.detail.length < 12) r.detail.push(`PUNTO PERDIDO upd ${upd}: (${x.toFixed(0)},${z.toFixed(0)}) a ${p.d.toFixed(0)} m del jugador`);
        }
      }
    }
    if (holes > 0) r.nearHoleFrames++;
    if (lost > 0) r.pointLostFrames++;

    // edades stale/staging
    let stale = 0;
    for (const k of chunksMap.keys()) {
      if (!desiredKeys.has(k)) {
        stale++;
        if (!staleSince.has(k)) staleSince.set(k, upd);
      }
    }
    for (const k of [...staleSince.keys()])
      if (!chunksMap.has(k) || desiredKeys.has(k)) {
        r.maxStaleAge = Math.max(r.maxStaleAge, upd - staleSince.get(k)!);
        staleSince.delete(k);
      }
    for (const k of stagingMap.keys()) if (!stagingSince.has(k)) stagingSince.set(k, upd);
    for (const k of [...stagingSince.keys()])
      if (!stagingMap.has(k)) {
        r.maxStagingAge = Math.max(r.maxStagingAge, upd - stagingSince.get(k)!);
        stagingSince.delete(k);
      }
    r.maxStale = Math.max(r.maxStale, stale);

    prevVis = vis;
  }
  mgr.dispose();
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`\n--- ${r.name} --- (${r.updates} upd · warm-up ${warm} it · ${secs}s)`);
  console.log(
    `  builds ${r.builds} (máx ${r.maxBuildsPerUpdate}/upd) · stale máx ${r.maxStale} (edad máx ${r.maxStaleAge} upd) · staging máx ${r.maxStagingAge} upd · fuera-de-región removidos ${r.farewellRemovals}`,
  );
  console.log(
    `  BLINK-ÁREA: ${r.blinkAreaFrames} fr (min ${fmtD(r.blinkAreaMinD)}) · BLINK-HOJA: ${r.leafBlinkFrames} fr (min ${fmtD(r.leafBlinkMinD)}) · PUNTOS PERDIDOS: ${r.pointLostFrames} fr (min ${fmtD(r.pointLostMinD)})`,
  );
  console.log(
    `  SOLAPE z-fight: ${r.overlapFrames} fr (min ${fmtD(r.overlapMinD)}) · HUECO near: ${r.nearHoleFrames} fr (min ${fmtD(r.nearHoleMinD)}) · POP-IN: ${r.popInFrames} fr (min ${fmtD(r.popInMinD)}, racha máx ${r.popInMaxStreak} upd)`,
  );
  console.log(`  anomalías: ${r.anomalies.length}`);
  for (const a of r.anomalies.slice(0, 8)) console.log(`   ! ${a}`);
  for (const d of r.detail) console.log(`   · ${d}`);
  return r;
}
const fmtD = (d: number): string => (d === Infinity ? '—' : `${d.toFixed(0)} m`);

// ---------------- TEST DE MUTACIÓN: manager pre-D108 (remueve YA, construye después) ----------------
function runBroken(name: string, cfg: ClipmapConfig, x0: number, z0: number, totalUpdates: number, step: (upd: number, pos: { x: number; z: number }) => void): void {
  const BASE = cfg.baseTile;
  const MAXL = cfg.maxLevel;
  const S = BASE * 2 ** MAXL;
  const vis = new Set<string>();
  const update = (px: number, pz: number): void => {
    const desired = collectLeaves(px, pz, cfg);
    const dk = new Set(desired.map((l) => keyOf(l.level, l.tx, l.tz)));
    for (const k of [...vis]) if (!dk.has(k)) vis.delete(k); // ← el bug viejo: desmonta sin reemplazo listo
    const pending: { k: string; d: number }[] = [];
    for (const leaf of desired as ClipmapLeaf[]) {
      const k = keyOf(leaf.level, leaf.tx, leaf.tz);
      if (vis.has(k)) continue;
      const s = BASE * 2 ** leaf.level;
      pending.push({ k, d: Math.hypot((leaf.tx + 0.5) * s - px, (leaf.tz + 0.5) * s - pz) });
    }
    pending.sort((a, b) => a.d - b.d);
    for (let i = 0; i < pending.length && i < 3; i++) vis.add(pending[i]!.k);
  };
  const pos = { x: x0, z: z0 };
  for (let i = 0; i < 4000; i++) {
    update(pos.x, pos.z);
    if (vis.size === collectLeaves(pos.x, pos.z, cfg).length) break;
  }
  let prevVis = new Set(vis);
  let blinkAreaFrames = 0;
  let leafBlinkFrames = 0;
  for (let upd = 0; upd < totalUpdates; upd++) {
    step(upd, pos);
    update(pos.x, pos.z);
    const rtx = Math.floor(pos.x / S);
    const rtz = Math.floor(pos.z / S);
    let blink = 0;
    for (const k of prevVis) {
      if (vis.has(k)) continue;
      const [l, tx, tz] = parseKey(k);
      const f = 2 ** (MAXL - l);
      const rx = Math.floor(tx / f);
      const rz = Math.floor(tz / f);
      if (rx < rtx - 1 || rx > rtx + 1 || rz < rtz - 1 || rz > rtz + 1) continue;
      if (!coveredExact(vis, l, tx, tz, MAXL)) blink++;
    }
    if (blink > 0) blinkAreaFrames++;
    const desired = collectLeaves(pos.x, pos.z, cfg);
    let lb = 0;
    for (const leaf of desired) {
      if (coveredExact(vis, leaf.level, leaf.tx, leaf.tz, MAXL)) continue;
      if (coveredExact(prevVis, leaf.level, leaf.tx, leaf.tz, MAXL)) lb++;
    }
    if (lb > 0) leafBlinkFrames++;
    prevVis = new Set(vis);
  }
  const ok = blinkAreaFrames + leafBlinkFrames > 0;
  console.log(
    `\n=== MUTACIÓN ${name} === ${totalUpdates} upd → BLINK-ÁREA ${blinkAreaFrames} fr · BLINK-HOJA ${leafBlinkFrames} fr → ${ok ? 'el checker SÍ detecta el bug pre-D108 (válido)' : '¡CHECKER CIEGO! (inválido)'}`,
  );
  if (!ok) throw new Error('checker ciego: aborta la verificación');
}

// ---------------- ejecución ----------------
selfTest();
const CFG = DEFAULT_CLIPMAP;
const results: Result[] = [];

// 0) mutación: valida que el checker detecta el comportamiento viejo (con recta Y zigzag)
runBroken('recta +X (pre-D108)', CFG, 4000, 32.5, 3000, (_u, p) => {
  p.x += SPEED * DT;
});
runBroken('zigzag (pre-D108)', CFG, 4000, 32.5, 3000, (u, p) => {
  const c = Math.SQRT1_2;
  p.x += c * SPEED * DT;
  p.z += (Math.floor((u * SPEED * DT) / 64) % 2 === 0 ? 1 : -1) * c * SPEED * DT;
});

// A2) réplica del escenario A del auditor (paridad entre checkers) — 3 km recta +X con cruce de raíz
results.push(
  runWalk('A2 · recta +X 3 km desde x=4000 (cruce de raíz en 4096)', CFG, 4000, 32.5, Math.ceil(3000 / (SPEED * DT)), (_u, p) => {
    p.x += SPEED * DT;
  }),
);

// 1) CORNER-EXACT: diagonal x=z que cruza la esquina de raíz (4096,4096) — rtx y rtz cambian juntos
{
  const inv = Math.SQRT1_2;
  results.push(
    runWalk('1 · CORNER-EXACT diagonal x=z por (4096,4096), 3 km', CFG, 4000, 4000, Math.ceil(3000 / (SPEED * DT)), (_u, p) => {
      p.x += inv * SPEED * DT;
      p.z += inv * SPEED * DT;
    }),
  );
}

// 2) CORNER-EXACT + hitch de 1 s EXACTAMENTE en el update que cruza la esquina
{
  const inv = Math.SQRT1_2;
  let hitched = false;
  results.push(
    runWalk('2 · CORNER-EXACT + hitch de 1 s EN el cruce', CFG, 4000, 4000, Math.ceil(1000 / (SPEED * DT)), (_u, p) => {
      let dt = DT;
      if (!hitched && p.x < 4096 && 4096 - p.x <= inv * SPEED * 1.0) {
        dt = 1.0; // un solo frame de 1 s que salta la esquina de un tirón
        hitched = true;
      }
      p.x += inv * SPEED * dt;
      p.z += inv * SPEED * dt;
    }),
  );
}

// 3) ZIGZAG ±45° con piernas de 64 m, 3 km
{
  const c = Math.SQRT1_2;
  let legWalked = 0;
  let sign = 1;
  results.push(
    runWalk('3 · ZIGZAG ±45° (piernas 64 m), 3 km', CFG, 4000, 32.5, Math.ceil(3000 / (SPEED * DT)), (_u, p) => {
      p.x += c * SPEED * DT;
      p.z += sign * c * SPEED * DT;
      legWalked += SPEED * DT;
      if (legWalked >= 64) {
        legWalked = 0;
        sign = -sign;
      }
    }),
  );
}

// 4) OSCILACIÓN ±20 m (reversas continuas: thrash de anillos LOD), 15 000 updates
{
  let dir = 1;
  results.push(
    runWalk('4 · OSCILACIÓN ±20 m en x=4000 (reversas, thrash LOD)', CFG, 4000, 32.5, 15000, (_u, p) => {
      p.x += dir * SPEED * DT;
      if (p.x > 4020) dir = -1;
      if (p.x < 3980) dir = 1;
    }),
  );
}

// 5) OSCILACIÓN ±50 m CRUZANDO la frontera de raíz x=4096 ida y vuelta, 15 000 updates
{
  let dir = 1;
  results.push(
    runWalk('5 · OSCILACIÓN ±50 m cruzando la raíz x=4096 (columnas de raíz aparecen/desaparecen)', CFG, 4096, 32.5, 15000, (_u, p) => {
      p.x += dir * SPEED * DT;
      if (p.x > 4146) dir = -1;
      if (p.x < 4046) dir = 1;
    }),
  );
}

// 6) CIRCLE-STRAFE r=25 m alrededor de la esquina de raíz (4096,4096): 4 cruces de raíz por vuelta
{
  const R = 25;
  const w = SPEED / R;
  results.push(
    runWalk('6 · CIRCLE-STRAFE r=25 m alrededor de (4096,4096)', CFG, 4096 + R, 4096, 15000, (u, p) => {
      const t = (u + 1) * DT;
      p.x = 4096 + R * Math.cos(w * t);
      p.z = 4096 + R * Math.sin(w * t);
    }),
  );
}

// 7) CAMERA-FLICK: +X constante con salto lateral instantáneo de ±9 m cada 2 s (órbita de cámara 3ª persona)
{
  let side = 1;
  results.push(
    runWalk('7 · CAMERA-FLICK: +X con saltos laterales ±9 m cada 120 upd', CFG, 4000, 32.5, 15000, (u, p) => {
      p.x += SPEED * DT;
      if (u % 120 === 119) {
        p.z += 9 * side;
        side = -side;
      }
    }),
  );
}

// 8) RANDOM WALK sembrado con hitches aleatorios (1% de 300 ms, 0.3% de 1 s), 20 000 updates
{
  const rnd = lcg(0xc0ffee);
  let ang = 0;
  let until = 0;
  results.push(
    runWalk('8 · RANDOM WALK sembrado + hitches aleatorios', CFG, 4060, 4060, 20000, (u, p) => {
      if (u >= until) {
        ang = rnd() * Math.PI * 2;
        until = u + 30 + Math.floor(rnd() * 60);
      }
      const rr = rnd();
      const dt = rr < 0.003 ? 1.0 : rr < 0.013 ? 0.3 : DT;
      p.x += Math.cos(ang) * SPEED * dt;
      p.z += Math.sin(ang) * SPEED * dt;
    }),
  );
}

// 9) HITCH CRÓNICO: dt de 500 ms cada 2 updates mientras se cruza la raíz (churn > throttle garantizado)
{
  results.push(
    runWalk('9 · recta +X con dt=500 ms cada 2 updates, cruzando la raíz', CFG, 4090, 32.5, 800, (u, p) => {
      const dt = u % 2 === 1 ? 0.5 : DT;
      p.x += SPEED * dt;
    }),
  );
}

// 10) preset CERCA (maxLevel 4, raíz 1024 m: cruces de raíz FRECUENTES y cercanos) — corner exact
{
  const inv = Math.SQRT1_2;
  results.push(
    runWalk("10 · preset 'cerca' (L4, raíz 1024 m): diagonal por la esquina (1024,1024), 2 km", clipmapForPreset('cerca'), 960, 960, Math.ceil(2000 / (SPEED * DT)), (_u, p) => {
      p.x += inv * SPEED * DT;
      p.z += inv * SPEED * DT;
    }),
  );
}

// 11) preset ÉPICA (maxLevel 7, raíz 8192 m): recta cruzando su frontera de raíz
results.push(
  runWalk("11 · preset 'epica' (L7): recta +X cruzando la raíz de 8192 m, 600 m", clipmapForPreset('epica'), 8100, 32.5, Math.ceil(600 / (SPEED * DT)), (_u, p) => {
    p.x += SPEED * DT;
  }),
);

// ---------------- veredicto ----------------
let totalUpd = 0;
let flicker = false;
let popNear = false;
for (const r of results) {
  totalUpd += r.updates;
  if (r.blinkAreaFrames > 0 || r.leafBlinkFrames > 0 || r.pointLostFrames > 0 || r.overlapFrames > 0 || r.anomalies.length > 0) flicker = true;
  if (r.popInMinD < 1000) popNear = true;
}
console.log('\n================ VEREDICTO ================');
console.log(`updates totales verificados (manager real): ${totalUpd}`);
console.log(
  flicker
    ? 'REFUTADO: hubo pérdida de cobertura / solape / anomalía (parpadeo de terreno posible) — ver arriba.'
    : 'SOSTENIDO: cero pérdidas de cobertura (área y puntos), cero solapes z-fight, cero anomalías en TODAS las trayectorias adversarias.',
);
console.log(
  popNear
    ? 'NOTA: hubo pop-in de terreno NUEVO a <1 km (revisar distancias arriba).'
    : 'POP-IN: solo de terreno nuevo y lejano (≥1 km) o inexistente — no es desaparición de algo visible.',
);
