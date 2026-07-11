/**
 * sim-verify-terrain-cov-exact.ts — VERIFICACIÓN INDEPENDIENTE (escéptica) del claim D108:
 * "el swap atómico deja 0 huecos y 0 z-fighting de terreno".
 *
 * Método MÁS FUERTE que el sim original (que muestreaba grillas de 32/256 m y centros de hoja,
 * y podía perderse huecos sub-256 m en la banda 500–3000 m):
 *   1) COBERTURA EXACTA POR ÁREA: por la alineación potencia-de-2, todo tile visible que toca una
 *      hoja deseada es su ancestro o su descendiente. Hoja cubierta ⇔ (ella o un ancestro visible)
 *      o (Σ áreas de descendientes visibles == área de la hoja). Sin muestreo: aritmética entera.
 *   2) DISYUNCIÓN EXACTA de los tiles visibles (z-fight ⇔ un tile y su ancestro visibles a la vez).
 *   3) PERCEPTIBILIDAD: cada cambio visible del mosaico (tile que APARECE en chunks) se registra
 *      con su nivel y su distancia MÍNIMA AL BORDE del tile (distToSquare) — dónde "popea" el LOD —
 *      y se cuentan RE-POPS del mismo tile (aparece→desaparece→aparece = shimmer por falta de
 *      histéresis) con el intervalo mínimo entre ambos.
 *
 * Escenarios (7 m/s, dt=1/60, 3 km):
 *   A recta +X cruzando frontera de raíz (4096 m)
 *   B diagonal cruzando la esquina de raíz (4096,4096)
 *   D recta con hitch de 1 s cada 120 updates (churn máximo)
 *   E recta +X PEGADA a la línea de frontera de raíz (z=4096.03) — degenerado no probado antes
 *
 * Correr: pnpm exec tsx apps/game-client/sim/sim-verify-terrain-cov-exact.ts
 */

import * as THREE from 'three';
import { DEFAULT_WORLD_SEED } from '@polyheim/shared';
import { TerrainManager } from '../src/world/chunks/TerrainManager';
import { collectLeaves, DEFAULT_CLIPMAP } from '../src/world/chunks/clipmap';

type Entry = { mesh: THREE.Mesh; key: string; level: number; tx: number; tz: number };

const SEED = DEFAULT_WORLD_SEED;
const CFG = DEFAULT_CLIPMAP;
const BASE = CFG.baseTile; // 64
const MAXL = CFG.maxLevel; // 6
const DT = 1 / 60;
const SPEED = 7;
const WALK_METERS = Number(process.env.SIM_WALK_METERS ?? 3000);

const kOf = (l: number, tx: number, tz: number): string => `${l},${tx},${tz}`;

/** Distancia del punto (px,pz) al borde del cuadrado del tile (0 si está encima). */
function edgeDist(px: number, pz: number, l: number, tx: number, tz: number): number {
  const s = BASE * (1 << l);
  const ox = tx * s;
  const oz = tz * s;
  const dx = Math.max(ox - px, 0, px - (ox + s));
  const dz = Math.max(oz - pz, 0, pz - (oz + s));
  return Math.hypot(dx, dz);
}

function walk(name: string, x0: number, z0: number, dirX: number, dirZ: number, hitchEvery = 0, hitchDt = 0): void {
  const t0 = Date.now();
  const scene = new THREE.Scene();
  const mgr = new TerrainManager(scene, SEED);
  const chunksMap = (mgr as unknown as { chunks: Map<string, Entry> }).chunks;
  const stagingMap = (mgr as unknown as { staging: Map<string, Entry> }).staging;

  // warm-up (la carga inicial no cuenta como parpadeo)
  let px = x0;
  let pz = z0;
  const want0 = collectLeaves(px, pz, CFG).length;
  let settle = 0;
  for (; settle < 4000; settle++) {
    mgr.update(px, pz, SEED);
    if (chunksMap.size === want0 && stagingMap.size === 0) break;
  }
  if (chunksMap.size !== want0 || stagingMap.size !== 0)
    throw new Error(`warm-up no convergió: ${chunksMap.size}/${want0} staging=${stagingMap.size}`);

  const totalUpdates = Math.ceil(WALK_METERS / (SPEED * DT));

  // acumuladores
  let holeUpdates = 0; // updates con ALGUNA área deseada sin cobertura visible (exacto)
  let holeAreaMax = 0; // m² máximos descubiertos en un update
  let holeMinDist = Infinity; // distancia mín (borde de hoja) de un hueco
  let overlapUpdates = 0; // updates con 2 tiles visibles solapados
  let stagingVisible = 0;
  let chunksInvisible = 0;
  let maxStale = 0;
  let maxStaleAge = 0;
  const staleSince = new Map<string, number>();
  // pops: cambios visibles del mosaico
  const popsByLevel: Record<number, { n: number; minEdgeD: number }> = {};
  const lastSeen = new Map<string, number>(); // key → update en que APARECIÓ por última vez en chunks
  const goneAt = new Map<string, number>(); // key → update en que DESAPARECIÓ de chunks
  let rePops = 0;
  let rePopMinGap = Infinity;
  let rePopMinEdgeD = Infinity;
  let prevChunkKeys = new Set<string>(chunksMap.keys());

  let walked = 0;
  let upd = 0;
  for (; upd < totalUpdates && walked < WALK_METERS; upd++) {
    const dt = hitchEvery > 0 && upd % hitchEvery === hitchEvery - 1 ? hitchDt : DT;
    px += dirX * SPEED * dt;
    pz += dirZ * SPEED * dt;
    walked += SPEED * dt;
    mgr.update(px, pz, SEED);

    // --- estado visible ---
    const vis = new Set<string>();
    const visList: Entry[] = [];
    for (const e of chunksMap.values()) {
      if (!e.mesh.visible) {
        chunksInvisible++;
        continue;
      }
      vis.add(kOf(e.level, e.tx, e.tz));
      visList.push(e);
    }
    for (const e of stagingMap.values()) if (e.mesh.visible) stagingVisible++;

    // --- 2) disyunción exacta: tile visible con ancestro visible = solape ---
    let overlaps = 0;
    for (const e of visList) {
      let tx = e.tx;
      let tz = e.tz;
      for (let l = e.level + 1; l <= MAXL; l++) {
        tx = Math.floor(tx / 2);
        tz = Math.floor(tz / 2);
        if (vis.has(kOf(l, tx, tz))) overlaps++;
      }
    }
    if (overlaps > 0) overlapUpdates++;

    // --- 1) cobertura EXACTA por área de cada hoja deseada ---
    const desired = collectLeaves(px, pz, CFG);
    const desiredKeys = new Set<string>();
    for (const l of desired) desiredKeys.add(kOf(l.level, l.tx, l.tz));
    let holeArea = 0;
    let holeD = Infinity;
    for (const leaf of desired) {
      // ¿la hoja o un ancestro está visible?
      let covered = vis.has(kOf(leaf.level, leaf.tx, leaf.tz));
      if (!covered) {
        let tx = leaf.tx;
        let tz = leaf.tz;
        for (let l = leaf.level + 1; l <= MAXL && !covered; l++) {
          tx = Math.floor(tx / 2);
          tz = Math.floor(tz / 2);
          covered = vis.has(kOf(l, tx, tz));
        }
      }
      if (covered) continue;
      // suma de áreas de DESCENDIENTES visibles (disjuntos por (2)) dentro de la hoja
      const s = BASE * (1 << leaf.level);
      let area = 0;
      for (const e of visList) {
        if (e.level >= leaf.level) continue;
        const shift = leaf.level - e.level;
        if (Math.floor(e.tx / (1 << shift)) === leaf.tx && Math.floor(e.tz / (1 << shift)) === leaf.tz) {
          const es = BASE * (1 << e.level);
          area += es * es;
        }
      }
      const missing = s * s - area;
      if (missing > 0) {
        holeArea += missing;
        holeD = Math.min(holeD, edgeDist(px, pz, leaf.level, leaf.tx, leaf.tz));
      }
    }
    if (holeArea > 0) {
      holeUpdates++;
      holeAreaMax = Math.max(holeAreaMax, holeArea);
      holeMinDist = Math.min(holeMinDist, holeD);
    }

    // --- 3) pops: claves nuevas en chunks (cambio visible del mosaico) + re-pops ---
    const nowKeys = new Set<string>(chunksMap.keys());
    for (const k of nowKeys) {
      if (prevChunkKeys.has(k)) continue;
      const e = chunksMap.get(k)!;
      const d = edgeDist(px, pz, e.level, e.tx, e.tz);
      const st = popsByLevel[e.level] ?? (popsByLevel[e.level] = { n: 0, minEdgeD: Infinity });
      st.n++;
      st.minEdgeD = Math.min(st.minEdgeD, d);
      if (goneAt.has(k)) {
        rePops++;
        rePopMinGap = Math.min(rePopMinGap, upd - goneAt.get(k)!);
        rePopMinEdgeD = Math.min(rePopMinEdgeD, d);
      }
      lastSeen.set(k, upd);
    }
    for (const k of prevChunkKeys) if (!nowKeys.has(k)) goneAt.set(k, upd);
    prevChunkKeys = nowKeys;

    // --- edades de stales ---
    let staleCount = 0;
    for (const k of nowKeys) {
      if (!desiredKeys.has(k)) {
        staleCount++;
        if (!staleSince.has(k)) staleSince.set(k, upd);
      }
    }
    maxStale = Math.max(maxStale, staleCount);
    for (const k of [...staleSince.keys()]) {
      if (!nowKeys.has(k) || desiredKeys.has(k)) {
        maxStaleAge = Math.max(maxStaleAge, upd - staleSince.get(k)!);
        staleSince.delete(k);
      }
    }
  }

  const km = walked / 1000;
  console.log(`\n=== ${name} ===`);
  console.log(
    `${walked.toFixed(0)} m · ${upd} updates · warm-up ${settle} it · ${((Date.now() - t0) / 1000).toFixed(1)} s reales`,
  );
  console.log(
    `HUECOS (área exacta): ${holeUpdates} updates con hueco · área máx ${holeAreaMax.toFixed(0)} m² · dist mín ${holeMinDist === Infinity ? '—' : holeMinDist.toFixed(0) + ' m'}`,
  );
  console.log(`SOLAPES (z-fight exacto): ${overlapUpdates} updates`);
  console.log(`anomalías: staging visible=${stagingVisible} · chunk invisible=${chunksInvisible}`);
  console.log(`stales: máx simultáneos ${maxStale} · edad máx ${maxStaleAge} updates (${((maxStaleAge / 60) * 1000).toFixed(0)} ms)`);
  const pops = Object.entries(popsByLevel)
    .map(([l, s]) => `L${l}: ${s.n} (${(s.n / km).toFixed(1)}/km), borde más cercano ${s.minEdgeD.toFixed(1)} m`)
    .join('\n   ');
  console.log(`POPS visibles (tile nuevo en el mosaico) por nivel:\n   ${pops}`);
  console.log(
    `RE-POPS (mismo tile aparece→desaparece→aparece): ${rePops} · gap mín ${rePopMinGap === Infinity ? '—' : rePopMinGap + ' updates (' + ((rePopMinGap / 60)).toFixed(1) + ' s)'} · borde más cercano ${rePopMinEdgeD === Infinity ? '—' : rePopMinEdgeD.toFixed(1) + ' m'}`,
  );

  mgr.dispose();
}

walk('A · recta +X, cruce de frontera de raíz (4096 m)', 4000, 32.5, 1, 0);
const inv = 1 / Math.SQRT2;
walk('B · diagonal, cruce de ESQUINA de raíz (4096,4096)', 4000, 4000.7, inv, inv);
walk('D · recta +X con hitch de 1 s cada 120 updates', 4000, 32.5, 1, 0, 120, 1.0);
walk('E · recta +X PEGADA a la frontera de raíz (z=4096.03)', 4000, 4096.03, 1, 0);
