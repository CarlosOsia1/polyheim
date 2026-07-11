/**
 * SIM (verificador ESCÉPTICO, descartable) — lente: ¿el upload diferido de buffers en el frame de
 * promoción es VISIBLE COMO PARPADEO al caminar?
 *
 * Hechos ya verificados en el código de three 0.184 (no en este sim):
 *  - Renderer.js:3052 → objetos visible=false NO se procesan (buffers diferidos al 1er frame visible). ✔ premisa
 *  - Renderer.js:3612 + Pipelines.js:160-244 → en render normal `promises=null` ⇒ createRenderPipeline
 *    SÍNCRONO; NUNCA se salta el draw del objeto en su primer frame visible. ⇒ el defecto solo puede
 *    añadir TIEMPO de frame, jamás un hueco/desaparición.
 *  - Programas, pipelines y nodeBuilderState se cachean por material/layout compartidos ⇒ para un tile
 *    nuevo solo queda: createBuffer×3 + writeBuffer (~56 KB L0) + bind group del objeto.
 *
 * Este sim cuantifica lo que falta: FRECUENCIA de frames de promoción al caminar, BYTES por frame de
 * promoción (peor caso de upload), DISTANCIA del tile promovido al jugador (¿campo cercano?), y si el
 * frame de promoción ADEMÁS paga builds de CPU (apilamiento). Con eso se estima el hitch en ms y se
 * decide si es plausible como "parpadeo".
 */
import * as THREE from 'three';
import { TerrainManager } from '../src/world/chunks/TerrainManager';
import { DEFAULT_CLIPMAP, resolutionForLevel } from '../src/world/chunks/clipmap';

const SEED = 20260711;
const DT = 1 / 60;

function tileBytes(level: number): number {
  const N = resolutionForLevel(DEFAULT_CLIPMAP, level);
  const side = N + 1;
  const verts = side * side + 4 * side;
  const idx = N * N * 6 + 4 * N * 6;
  return verts * 3 * 4 + verts * 3 * 4 + idx * 4; // position + soilColor + index(u32)
}

/** Distancia del punto al rect del tile (0 si está encima). */
function distToTile(px: number, pz: number, level: number, tx: number, tz: number): number {
  const s = DEFAULT_CLIPMAP.baseTile * 2 ** level;
  const x0 = tx * s, z0 = tz * s;
  const dx = Math.max(x0 - px, 0, px - (x0 + s));
  const dz = Math.max(z0 - pz, 0, pz - (z0 + s));
  return Math.hypot(dx, dz);
}

type Entry = { level: number; tx: number; tz: number };

function pct(sorted: number[], q: number): number {
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))]! : 0;
}

function run(speed: number, meters: number, startX: number, startZ: number, label: string): void {
  const scene = new THREE.Scene();
  const mgr = new TerrainManager(scene, SEED);
  const anyMgr = mgr as unknown as { staging: Map<string, Entry>; chunks: Map<string, Entry> };

  // Warm-up quieto: mundo inicial completo, nada pendiente.
  for (let i = 0; i < 800; i++) mgr.update(startX, startZ, SEED);
  if (anyMgr.staging.size !== 0) throw new Error('warm-up no convergió');

  let px = startX;
  const pz = startZ;
  const frames = Math.ceil(meters / speed / DT);

  let framesWithPromo = 0;
  let framesWithBuild = 0;
  let framesPromoAndBuild = 0; // apilamiento: upload + coste CPU de build en el MISMO frame
  let totalPromos = 0;
  let maxPromosFrame = 0;
  let maxBytesFrame = 0;
  const bytesPerPromoFrame: number[] = [];
  const minDistPerPromoFrame: number[] = []; // qué tan CERCA del jugador cae lo promovido
  const promoFrameIdx: number[] = [];
  const updateMsAll: number[] = [];
  const updateMsPromo: number[] = [];
  const promosByLevel = new Map<number, number>();

  for (let f = 0; f < frames; f++) {
    px += speed * DT;
    const beforeChunks = new Set(anyMgr.chunks.keys());
    const beforeStaging = new Set(anyMgr.staging.keys());
    const t0 = performance.now();
    mgr.update(px, pz, SEED);
    const ms = performance.now() - t0;
    updateMsAll.push(ms);

    let builds = 0;
    for (const k of anyMgr.staging.keys()) if (!beforeStaging.has(k)) builds++;

    let promos = 0;
    let bytes = 0;
    let minDist = Infinity;
    for (const [k, e] of anyMgr.chunks) {
      if (beforeChunks.has(k)) continue;
      promos++;
      bytes += tileBytes(e.level);
      promosByLevel.set(e.level, (promosByLevel.get(e.level) ?? 0) + 1);
      const d = distToTile(px, pz, e.level, e.tx, e.tz);
      if (d < minDist) minDist = d;
      if (!beforeStaging.has(k)) builds++; // build+promo mismo update
    }
    if (builds > 0) framesWithBuild++;
    if (promos > 0) {
      framesWithPromo++;
      totalPromos += promos;
      bytesPerPromoFrame.push(bytes);
      minDistPerPromoFrame.push(minDist);
      promoFrameIdx.push(f);
      updateMsPromo.push(ms);
      if (promos > maxPromosFrame) maxPromosFrame = promos;
      if (bytes > maxBytesFrame) maxBytesFrame = bytes;
      if (builds > 0) framesPromoAndBuild++;
    }
  }

  const seconds = frames * DT;
  bytesPerPromoFrame.sort((a, b) => a - b);
  minDistPerPromoFrame.sort((a, b) => a - b);
  updateMsAll.sort((a, b) => a - b);
  updateMsPromo.sort((a, b) => a - b);
  const gaps: number[] = [];
  for (let i = 1; i < promoFrameIdx.length; i++) gaps.push((promoFrameIdx[i]! - promoFrameIdx[i - 1]!) * DT);
  gaps.sort((a, b) => a - b);

  console.log(`\n=== ${label}: ${meters} m a ${speed} m/s desde (${startX},${startZ}) — ${seconds.toFixed(1)} s, ${frames} frames ===`);
  console.log(`frames con promoción (frame de "upload"): ${framesWithPromo} → ${(framesWithPromo / seconds).toFixed(2)}/s (1 de cada ${(frames / Math.max(framesWithPromo, 1)).toFixed(0)} frames)`);
  console.log(`intervalo entre frames de promoción: mediana ${pct(gaps, 0.5).toFixed(2)} s · p95 ${pct(gaps, 0.95).toFixed(2)} s · máx ${(gaps[gaps.length - 1] ?? 0).toFixed(2)} s`);
  console.log(`promos totales ${totalPromos} · máx en un frame ${maxPromosFrame} · por nivel: ${[...promosByLevel.entries()].sort((a, b) => a[0] - b[0]).map(([l, n]) => `L${l}:${n}`).join(' ')}`);
  console.log(`bytes por frame de promoción: mediana ${(pct(bytesPerPromoFrame, 0.5) / 1024).toFixed(1)} KB · p95 ${(pct(bytesPerPromoFrame, 0.95) / 1024).toFixed(1)} KB · MÁX ${(maxBytesFrame / 1024).toFixed(1)} KB`);
  for (const gbps of [0.5, 2, 6]) {
    console.log(`  → upload del frame MÁX a ${gbps} GB/s efectivos: ${((maxBytesFrame / (gbps * 1e9)) * 1000).toFixed(3)} ms`);
  }
  console.log(`distancia jugador→tile promovido más cercano (por frame de promo): mín ${pct(minDistPerPromoFrame, 0).toFixed(1)} m · mediana ${pct(minDistPerPromoFrame, 0.5).toFixed(1)} m · p95 ${pct(minDistPerPromoFrame, 0.95).toFixed(1)} m`);
  console.log(`frames con build (CPU mallado): ${framesWithBuild} (${(framesWithBuild / seconds).toFixed(2)}/s) · frames promo∧build (apilados): ${framesPromoAndBuild} de ${framesWithPromo}`);
  console.log(`update() CPU ms — TODOS: mediana ${pct(updateMsAll, 0.5).toFixed(3)} · p99 ${pct(updateMsAll, 0.99).toFixed(3)} · máx ${updateMsAll[updateMsAll.length - 1]!.toFixed(3)}`);
  console.log(`update() CPU ms — frames PROMO: mediana ${pct(updateMsPromo, 0.5).toFixed(3)} · p95 ${pct(updateMsPromo, 0.95).toFixed(3)} · máx ${(updateMsPromo[updateMsPromo.length - 1] ?? 0).toFixed(3)}`);
  mgr.dispose();
}

console.log('bytes por tile (position+soilColor+index):');
for (let l = 0; l <= 6; l++) console.log(`  L${l} (res ${resolutionForLevel(DEFAULT_CLIPMAP, l)}): ${(tileBytes(l) / 1024).toFixed(1)} KB`);

// Caminata larga genérica (cruza fronteras de L0..L4) y una que cruza una frontera de RAÍZ (4096 m):
run(4.4, 1200, 1003.7, 511.2, 'CAMINANDO');
run(7.04, 1200, 1003.7, 511.2, 'SPRINT');
run(4.4, 300, 3950.0, 511.2, 'CAMINANDO cruce de raíz L6 (x=4096)');
