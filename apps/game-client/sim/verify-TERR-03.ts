/**
 * verify-TERR-03.ts — VERIFICACIÓN ESCÉPTICA del claim TERR-03:
 * «los buffers de los tiles en staging (invisibles) suben a la GPU recién en el frame de la
 * promoción (~57 KB × hasta 3 tiles) → micro-hitch sincronizado con el swap que amplifica la
 * percepción de parpadeo».
 *
 * Qué mide (headless, TerrainManager REAL con material fallback; la subida GPU en sí no existe
 * headless, pero su TAMAÑO y su costo CPU (memcpy) sí son acotables):
 *  1. Bytes REALES por tile y nivel (position + soilColor + index) de buildTileGeometry.
 *  2. Caminatas de 3 km a 7 m/s (60 upd/s), incluidas variantes con FRAMES LARGOS (300 ms / 1 s)
 *     que maximizan el churn: por update, cuántos tiles ESTRENAN visibilidad (entran al map
 *     `chunks`, sea desde staging o build+promo en el mismo update) y cuántos bytes suman — ese
 *     es EXACTAMENTE el lote que el backend WebGPU sube perezosamente en el primer render visible.
 *  3. Correlación: ¿el frame de la promoción es TAMBIÉN un frame que construyó geometría
 *     (buildTileGeometry síncrono en main thread)? → compara el costo nuevo (subida) contra el
 *     costo que YA vivía en ese mismo frame antes del fix D108.
 *  4. Benchmark del costo CPU de la subida: memcpy de typed arrays del tamaño de la peor ráfaga
 *     (WebGPUAttributeUtils.createAttribute = createBuffer(mappedAtCreation) + set + unmap).
 *
 * Correr:  pnpm exec tsx apps/game-client/sim/verify-TERR-03.ts
 * (Solo lectura del código fuente; no modifica nada.)
 */

import * as THREE from 'three';
import { DEFAULT_WORLD_SEED } from '@polyheim/shared';
import { TerrainManager } from '../src/world/chunks/TerrainManager';
import { buildTileGeometry } from '../src/world/chunks/chunkGeometry';
import { collectLeaves, DEFAULT_CLIPMAP, resolutionForLevel } from '../src/world/chunks/clipmap';

type Entry = { mesh: THREE.Mesh; key: string; level: number; tx: number; tz: number };

const SEED = DEFAULT_WORLD_SEED;
const CFG = DEFAULT_CLIPMAP;
const DT = 1 / 60;
const SPEED = 7; // m/s (~sprint 7.04)
const WALK_METERS = Number(process.env.SIM_WALK_METERS ?? 3000);

// ---------- 1) bytes reales por nivel ----------
console.log('=== 1) BYTES REALES POR TILE Y NIVEL (position + soilColor + index, faldas incluidas) ===');
const bytesPerLevel: number[] = [];
for (let level = 0; level <= CFG.maxLevel; level++) {
  const tileSize = CFG.baseTile * 2 ** level;
  const res = resolutionForLevel(CFG, level);
  const skirt = Math.min(Math.max((tileSize / res) * 1.5, 6), 48); // mismos args que TerrainManager.build
  const g = buildTileGeometry(SEED, 4096, 4096, tileSize, res, skirt);
  const bytes = g.positions.byteLength + g.colors.byteLength + g.indices.byteLength;
  bytesPerLevel[level] = bytes;
  console.log(
    `  L${level}: ${tileSize} m, res ${res} → ${g.vertexCount} verts, ${g.indices.length / 3} tris, ` +
      `${(bytes / 1024).toFixed(1)} KB (pos ${(g.positions.byteLength / 1024).toFixed(1)} + ` +
      `color ${(g.colors.byteLength / 1024).toFixed(1)} + idx ${(g.indices.byteLength / 1024).toFixed(1)})`,
  );
}

// ---------- 2+3) caminata: ráfagas de primer-frame-visible ----------
type Burst = { upd: number; tiles: number; bytes: number; levels: string; x: number; buildsSameUpd: number };

let worstBurstBytes = 0;

function walk(name: string, x0: number, z0: number, dirX: number, dirZ: number, hitchEvery = 0, hitchDt = 0): void {
  const scene = new THREE.Scene();
  const mgr = new TerrainManager(scene, SEED);
  const chunksMap = (mgr as unknown as { chunks: Map<string, Entry> }).chunks;
  const stagingMap = (mgr as unknown as { staging: Map<string, Entry> }).staging;

  // warm-up (la carga inicial no cuenta: no es «mientras camino»)
  let px = x0;
  let pz = z0;
  const want0 = collectLeaves(px, pz, CFG).length;
  for (let i = 0; i < 2000; i++) {
    mgr.update(px, pz, SEED);
    if (chunksMap.size === want0 && stagingMap.size === 0) break;
  }
  if (stagingMap.size !== 0 || chunksMap.size !== want0) throw new Error('warm-up no convergió');

  const totalUpdates = Math.ceil(WALK_METERS / (SPEED * DT));
  let prevChunkKeys = new Set<string>(chunksMap.keys());
  let prevAllKeys = new Set<string>([...chunksMap.keys(), ...stagingMap.keys()]);

  const bursts: Burst[] = [];
  let updatesWithPromo = 0;
  let promoAndBuildSameUpd = 0;
  let totalPromos = 0;
  let totalPromoBytes = 0;
  let maxMsBuild = 0;
  let sumMsBuild = 0;
  let nBuild = 0;
  let maxMsIdle = 0;
  let sumMsIdle = 0;
  let nIdle = 0;

  let walked = 0;
  for (let upd = 0; upd < totalUpdates && walked < WALK_METERS; upd++) {
    const dt = hitchEvery > 0 && upd % hitchEvery === hitchEvery - 1 ? hitchDt : DT;
    px += dirX * SPEED * dt;
    pz += dirZ * SPEED * dt;
    walked += SPEED * dt;
    const t0 = performance.now();
    mgr.update(px, pz, SEED);
    const ms = performance.now() - t0;

    // builds de este update = claves nuevas en chunks∪staging (costo CPU síncrono YA en este frame)
    let builds = 0;
    for (const k of chunksMap.keys()) if (!prevAllKeys.has(k)) builds++;
    for (const k of stagingMap.keys()) if (!prevAllKeys.has(k)) builds++;
    if (builds > 0) {
      nBuild++;
      sumMsBuild += ms;
      maxMsBuild = Math.max(maxMsBuild, ms);
    } else {
      nIdle++;
      sumMsIdle += ms;
      maxMsIdle = Math.max(maxMsIdle, ms);
    }

    // PRIMER FRAME VISIBLE de este update = claves que ENTRARON al map `chunks` (desde staging o
    // build+promo en el mismo update). Sus buffers suben al PRÓXIMO render (lazy del WebGPU backend).
    let tiles = 0;
    let bytes = 0;
    const lv: number[] = [];
    for (const [k, e] of chunksMap) {
      if (!prevChunkKeys.has(k)) {
        tiles++;
        bytes += bytesPerLevel[e.level]!;
        lv.push(e.level);
        if (!e.mesh.visible) throw new Error(`promovido con visible=false: ${k}`);
      }
    }
    if (tiles > 0) {
      updatesWithPromo++;
      if (builds > 0) promoAndBuildSameUpd++;
      totalPromos += tiles;
      totalPromoBytes += bytes;
      bursts.push({ upd, tiles, bytes, levels: lv.sort((a, b) => a - b).join(','), x: px, buildsSameUpd: builds });
    }
    prevChunkKeys = new Set(chunksMap.keys());
    prevAllKeys = new Set([...chunksMap.keys(), ...stagingMap.keys()]);
  }

  bursts.sort((a, b) => b.bytes - a.bytes);
  const km = walked / 1000;
  console.log(`\n=== ${name} — ${walked.toFixed(0)} m, ${totalUpdates} updates ===`);
  console.log(
    `  updates con estreno de visibilidad: ${updatesWithPromo} (${((updatesWithPromo / totalUpdates) * 100).toFixed(2)} % de frames; ` +
      `${(updatesWithPromo / km).toFixed(0)}/km) · tiles: ${totalPromos} · bytes acumulados: ${(totalPromoBytes / 1024).toFixed(0)} KB`,
  );
  console.log(
    `  de esos, con build de geometría EN EL MISMO update (costo CPU síncrono ya presente): ` +
      `${promoAndBuildSameUpd}/${updatesWithPromo} (${((100 * promoAndBuildSameUpd) / Math.max(1, updatesWithPromo)).toFixed(0)} %)`,
  );
  console.log(
    `  mgr.update() CPU: updates CON builds avg ${(sumMsBuild / Math.max(1, nBuild)).toFixed(2)} ms / máx ${maxMsBuild.toFixed(2)} ms · ` +
      `sin builds avg ${(sumMsIdle / Math.max(1, nIdle)).toFixed(3)} ms / máx ${maxMsIdle.toFixed(2)} ms`,
  );
  console.log('  TOP 6 ráfagas (bytes que estrenan visibilidad en UN frame):');
  for (const b of bursts.slice(0, 6)) {
    console.log(
      `   · upd ${b.upd} (x≈${b.x.toFixed(0)}): ${b.tiles} tile(s) [L${b.levels}] → ${(b.bytes / 1024).toFixed(1)} KB · builds en el mismo update: ${b.buildsSameUpd}`,
    );
  }
  const maxBurst = bursts[0];
  if (maxBurst) worstBurstBytes = Math.max(worstBurstBytes, maxBurst.bytes);
  mgr.dispose();
}

// A) recta +X cruzando la frontera de raíz (4096 m) — el peor churn conocido a paso normal.
walk('A · RECTA +X con cruce de frontera de raíz', 4000, 32.5, 1, 0);
// B) diagonal cruzando la ESQUINA de raíz (4096,4096) — cambian rtx y rtz casi a la vez.
const inv = 1 / Math.SQRT2;
walk('B · DIAGONAL con cruce de esquina de raíz', 4000, 4000.7, inv, inv);
// C) hitches de 300 ms cada 60 updates (churn > throttle → staging acumula → promos en lote).
walk('C · RECTA +X con hitches de 300 ms cada 60 updates', 4000, 32.5, 1, 0, 60, 0.3);
// D) hitches de 1 s cada 120 updates (peor caso GC/carga: 7 m por update).
walk('D · RECTA +X con hitches de 1 s cada 120 updates', 4000, 32.5, 1, 0, 120, 1.0);

// ---------- 4) benchmark memcpy de la PEOR ráfaga observada en todas las caminatas ----------
{
  const n = Math.ceil(worstBurstBytes / 4);
  const src = new Float32Array(n).fill(1.5);
  for (let i = 0; i < 5; i++) new Float32Array(n).set(src); // warmup
  const times: number[] = [];
  for (let i = 0; i < 50; i++) {
    const t0 = performance.now();
    const dst = new Float32Array(n); // ≈ getMappedRange (memoria mapeada nueva)
    dst.set(src); //                    ≈ el memcpy de WebGPUAttributeUtils.createAttribute
    times.push(performance.now() - t0);
    if (dst[0] !== 1.5) throw new Error('sink');
  }
  times.sort((a, b) => a - b);
  const med = times[25]!;
  console.log(
    `\n=== 4) PROXY CPU de la subida (memcpy alloc+set de la peor ráfaga: ${(worstBurstBytes / 1024).toFixed(1)} KB) ===`,
  );
  console.log(
    `  mediana ${med.toFixed(4)} ms · p90 ${times[45]!.toFixed(4)} ms · máx ${times[49]!.toFixed(4)} ms — ` +
      `${((100 * med) / 16.67).toFixed(2)} % del presupuesto de frame a 60 fps (16.67 ms)`,
  );
}
