/**
 * SIM (verificador, descartable): cuantifica el claim "la subida de vertex buffers de tiles en staging
 * cae en el frame de la promoción y causa un micro-hitch sincronizado con el swap".
 *
 * Camina al jugador en línea recta con dt=1/60 y mide, POR UPDATE:
 *  - cuántos tiles se CONSTRUYEN (CPU: buildTileGeometry, ya throttled a 3),
 *  - cuántos tiles se PROMUEVEN (visible=false → true) → esos son los que subirían buffers a GPU
 *    en ese frame según el claim,
 *  - los BYTES de atributos+índices de los tiles promovidos en ese frame (peor caso de upload).
 * También mide el tiempo CPU real del update (la parte medible en headless).
 */
import * as THREE from 'three';
import { TerrainManager } from '../src/world/chunks/TerrainManager';
import { DEFAULT_CLIPMAP, resolutionForLevel } from '../src/world/chunks/clipmap';

const SEED = 1337;
const SPEED = 4.4; // m/s caminando
const SPRINT = 7.04; // m/s sprint
const DT = 1 / 60;

function tileBytes(level: number): number {
  const N = resolutionForLevel(DEFAULT_CLIPMAP, level);
  const side = N + 1;
  const verts = side * side + 4 * side;
  const idx = N * N * 6 + 4 * N * 6;
  return verts * 3 * 4 /*pos*/ + verts * 3 * 4 /*soilColor*/ + idx * 4 /*index u32*/;
}

function run(speed: number, meters: number, label: string): void {
  const scene = new THREE.Scene();
  const mgr = new TerrainManager(scene, SEED);
  // Pre-carga: quedarse quieto hasta que no haya nada pendiente (estado estable inicial).
  for (let i = 0; i < 500; i++) mgr.update(100, 100, SEED);

  const anyMgr = mgr as unknown as {
    staging: Map<string, { level: number }>;
    chunks: Map<string, { level: number }>;
  };

  let px = 100;
  const pz = 100;
  const frames = Math.ceil(meters / speed / DT);

  let framesWithPromo = 0;
  let totalPromos = 0;
  let maxPromosInFrame = 0;
  let maxBytesInFrame = 0;
  let totalBuilds = 0;
  let maxUpdateMs = 0;
  let sumUpdateMs = 0;
  const promoBytesHist: number[] = [];
  let l0Promos = 0;
  const buildFrameMs: number[] = []; // tiempo de update en frames CON builds (coste CPU del mallado)

  for (let f = 0; f < frames; f++) {
    px += speed * DT;
    const beforeStaging = new Set(anyMgr.staging.keys());
    const beforeChunks = new Set(anyMgr.chunks.keys());
    const t0 = performance.now();
    mgr.update(px, pz, SEED);
    const ms = performance.now() - t0;
    sumUpdateMs += ms;
    if (ms > maxUpdateMs) maxUpdateMs = ms;

    // builds nuevos de este update = staging nuevo + promovidos-directo (staging→chunks mismo update)
    let builds = 0;
    for (const k of anyMgr.staging.keys()) if (!beforeStaging.has(k)) builds++;
    // promovidos = ahora en chunks, antes NO en chunks (venían de staging previo o de build de este update)
    let promos = 0;
    let bytes = 0;
    for (const [k, e] of anyMgr.chunks) {
      if (!beforeChunks.has(k)) {
        promos++;
        bytes += tileBytes(e.level);
        if (e.level === 0) l0Promos++;
        if (!beforeStaging.has(k)) builds++; // build+promo en el mismo update
      }
    }
    totalBuilds += builds;
    if (builds > 0) buildFrameMs.push(ms);
    if (promos > 0) {
      framesWithPromo++;
      totalPromos += promos;
      promoBytesHist.push(bytes);
      if (promos > maxPromosInFrame) maxPromosInFrame = promos;
      if (bytes > maxBytesInFrame) maxBytesInFrame = bytes;
    }
  }

  const seconds = frames * DT;
  promoBytesHist.sort((a, b) => a - b);
  const p95 = promoBytesHist[Math.floor(promoBytesHist.length * 0.95)] ?? 0;
  const median = promoBytesHist[Math.floor(promoBytesHist.length * 0.5)] ?? 0;
  console.log(`\n=== ${label}: ${meters} m a ${speed} m/s (${seconds.toFixed(1)} s, ${frames} frames) ===`);
  console.log(`frames con >=1 promoción: ${framesWithPromo} (${(framesWithPromo / seconds).toFixed(2)}/s; 1 de cada ${(frames / Math.max(framesWithPromo, 1)).toFixed(0)} frames)`);
  console.log(`promociones totales: ${totalPromos} (máx en un frame: ${maxPromosInFrame}) · de nivel L0: ${l0Promos}`);
  console.log(`bytes subidos en frame de promoción → mediana ${(median / 1024).toFixed(1)} KB · p95 ${(p95 / 1024).toFixed(1)} KB · MÁX ${(maxBytesInFrame / 1024).toFixed(1)} KB`);
  console.log(`builds totales (CPU): ${totalBuilds}`);
  console.log(`update() CPU: media ${(sumUpdateMs / frames).toFixed(3)} ms · máx ${maxUpdateMs.toFixed(3)} ms`);
  buildFrameMs.sort((a, b) => a - b);
  const bN = buildFrameMs.length;
  if (bN > 0) {
    const bMed = buildFrameMs[Math.floor(bN * 0.5)]!;
    const bP95 = buildFrameMs[Math.floor(bN * 0.95)]!;
    const over8 = buildFrameMs.filter((v) => v > 8).length;
    console.log(
      `frames CON build: ${bN} → update ms mediana ${bMed.toFixed(2)} · p95 ${bP95.toFixed(2)} · máx ${buildFrameMs[bN - 1]!.toFixed(2)} · >8ms: ${over8}`,
    );
  }
  mgr.dispose();
}

console.log('bytes por tile según nivel:');
for (let l = 0; l <= 6; l++) {
  console.log(`  L${l} (res ${resolutionForLevel(DEFAULT_CLIPMAP, l)}): ${(tileBytes(l) / 1024).toFixed(1)} KB`);
}

run(SPEED, 1000, 'CAMINANDO');
run(SPRINT, 1000, 'SPRINT');
