/**
 * verify-d108-flicker.fable5.ts — VERIFICACIÓN INDEPENDIENTE (2ª opinión escéptica) del claim D108:
 * "el swap atómico deja 0 huecos y 0 z-fighting → el parpadeo residual NO viene de tiles del terreno".
 *
 * Diferencias con los sims previos (lente: ¿ES VISIBLE COMO PARPADEO?):
 *  1) DURACIÓN de cada hueco: un hueco de 1 update (~16 ms) ES un parpadeo; uno de 0 updates no existe.
 *     Rastrea eventos por HOJA (inicio→fin) con distancia al borde y área, clasificados por banda de
 *     distancia (<150 m plena vista · 150–500 · 500–1500 · 1500–4096 · >4096 m borde del mundo).
 *  2) RE-POPS del mosaico visible (key sale de `chunks` y vuelve en <1.5 s) = la firma literal de
 *     "elementos que desaparecen y reaparecen" AUNQUE no haya hueco (morph de LOD ida-vuelta).
 *  3) Escenario de OSCILACIÓN de cámara (bob/lag ±0.6 m @1.8 Hz): `subdivide` NO tiene histéresis
 *     (mismo umbral 0.6·s para split y merge) → recruzar el umbral cada pocos frames = churn.
 *  4) Velocidades REALES del juego: 4.4 m/s (caminar) y 7.04 m/s (sprint).
 *
 * Cobertura EXACTA (sin muestreo): tiles alineados a potencia de 2 → un tile visible que toca una hoja
 * deseada es su ancestro o descendiente. Hoja cubierta ⇔ ella/un ancestro visible, o Σ áreas de
 * descendientes visibles == área de la hoja. Solape (z-fight) ⇔ tile y ancestro visibles a la vez.
 *
 * Correr: pnpm exec tsx apps/game-client/sim/verify-d108-flicker.fable5.ts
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

const kOf = (l: number, tx: number, tz: number): string => `${l},${tx},${tz}`;

function edgeDist(px: number, pz: number, l: number, tx: number, tz: number): number {
  const s = BASE * (1 << l);
  const ox = tx * s;
  const oz = tz * s;
  const dx = Math.max(ox - px, 0, px - (ox + s));
  const dz = Math.max(oz - pz, 0, pz - (oz + s));
  return Math.hypot(dx, dz);
}

const BANDS = ['<150m', '150-500m', '500-1500m', '1500-4096m', '>4096m'] as const;
function bandOf(d: number): (typeof BANDS)[number] {
  if (d < 150) return BANDS[0];
  if (d < 500) return BANDS[1];
  if (d < 1500) return BANDS[2];
  if (d < 4096) return BANDS[3];
  return BANDS[4];
}

type HoleEvent = { key: string; startUpd: number; dist: number; area: number };

type Pose = { px: number; pz: number; dt: number };

function run(name: string, poses: () => Generator<Pose>): void {
  const t0 = Date.now();
  const scene = new THREE.Scene();
  const mgr = new TerrainManager(scene, SEED);
  const chunksMap = (mgr as unknown as { chunks: Map<string, Entry> }).chunks;
  const stagingMap = (mgr as unknown as { staging: Map<string, Entry> }).staging;

  const gen = poses();
  const first = gen.next();
  if (first.done) throw new Error('sin poses');
  let { px, pz } = first.value;

  // warm-up: carga inicial completa (no cuenta como parpadeo; el jugador spawnea y espera)
  const want0 = collectLeaves(px, pz, CFG).length;
  let settle = 0;
  for (; settle < 5000; settle++) {
    mgr.update(px, pz, SEED);
    if (chunksMap.size === want0 && stagingMap.size === 0) break;
  }
  if (chunksMap.size !== want0 || stagingMap.size !== 0)
    throw new Error(`warm-up no convergió: ${chunksMap.size}/${want0} staging=${stagingMap.size}`);

  // acumuladores
  let updates = 0;
  let meters = 0;
  let overlapUpdates = 0;
  let stagingVisibleFrames = 0;
  let chunkInvisibleFrames = 0;
  const activeHoles = new Map<string, HoleEvent>();
  const holeDurations: { dist: number; durUpd: number; area: number; atMeter: number }[] = [];
  const holesByBand: Record<string, number> = {};
  let holeUpdates = 0;
  // re-pops: key desaparece de chunks y REAPARECE — firma "desaparece y reaparece"
  const goneAt = new Map<string, number>();
  let rePops = 0;
  let rePopMinGap = Infinity;
  let rePopMinDist = Infinity;
  let rePopsNear = 0; // re-pop con borde a <300 m (donde el ojo lo ve nítido)
  let prevKeys = new Set<string>(chunksMap.keys());
  let builds = 0;
  let prevLoaded = mgr.loadedCount;

  for (let it = gen.next(); !it.done; it = gen.next()) {
    const pose = it.value;
    const dx = pose.px - px;
    const dz = pose.pz - pz;
    meters += Math.hypot(dx, dz);
    px = pose.px;
    pz = pose.pz;
    mgr.update(px, pz, SEED);
    updates++;

    // estado visible del frame que se renderiza tras este update
    const vis = new Set<string>();
    const visList: Entry[] = [];
    for (const e of chunksMap.values()) {
      if (!e.mesh.visible) {
        chunkInvisibleFrames++;
        continue;
      }
      vis.add(kOf(e.level, e.tx, e.tz));
      visList.push(e);
    }
    for (const e of stagingMap.values()) if (e.mesh.visible) stagingVisibleFrames++;

    // z-fight exacto: tile visible con ancestro visible
    let overlap = false;
    for (const e of visList) {
      let tx = e.tx;
      let tz = e.tz;
      for (let l = e.level + 1; l <= MAXL && !overlap; l++) {
        tx = Math.floor(tx / 2);
        tz = Math.floor(tz / 2);
        if (vis.has(kOf(l, tx, tz))) overlap = true;
      }
      if (overlap) break;
    }
    if (overlap) overlapUpdates++;

    // cobertura EXACTA por hoja deseada
    const desired = collectLeaves(px, pz, CFG);
    const uncoveredNow = new Set<string>();
    let anyHole = false;
    for (const leaf of desired) {
      const lk = kOf(leaf.level, leaf.tx, leaf.tz);
      let covered = vis.has(lk);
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
        anyHole = true;
        uncoveredNow.add(lk);
        if (!activeHoles.has(lk)) {
          const d = edgeDist(px, pz, leaf.level, leaf.tx, leaf.tz);
          activeHoles.set(lk, { key: lk, startUpd: updates, dist: d, area: missing });
          holesByBand[bandOf(d)] = (holesByBand[bandOf(d)] ?? 0) + 1;
        }
      }
    }
    if (anyHole) holeUpdates++;
    // cerrar eventos de hueco que se taparon (o dejaron de desearse)
    for (const [lk, ev] of activeHoles) {
      if (!uncoveredNow.has(lk)) {
        holeDurations.push({ dist: ev.dist, durUpd: updates - ev.startUpd, area: ev.area, atMeter: meters });
        activeHoles.delete(lk);
      }
    }

    // re-pops del mosaico
    const nowKeys = new Set<string>(chunksMap.keys());
    for (const k of nowKeys) {
      if (prevKeys.has(k)) continue;
      const g = goneAt.get(k);
      if (g !== undefined && updates - g <= 90) {
        rePops++;
        rePopMinGap = Math.min(rePopMinGap, updates - g);
        const e = chunksMap.get(k)!;
        const d = edgeDist(px, pz, e.level, e.tx, e.tz);
        rePopMinDist = Math.min(rePopMinDist, d);
        if (d < 300) rePopsNear++;
      }
    }
    for (const k of prevKeys) if (!nowKeys.has(k)) goneAt.set(k, updates);
    prevKeys = nowKeys;

    const loaded = mgr.loadedCount;
    if (loaded > prevLoaded) builds += loaded - prevLoaded; // aprox. inferior de builds
    prevLoaded = loaded;
  }
  // flush de huecos aún abiertos
  for (const ev of activeHoles.values())
    holeDurations.push({ dist: ev.dist, durUpd: updates + 1 - ev.startUpd, area: ev.area, atMeter: meters });

  console.log(`\n=== ${name} ===`);
  console.log(
    `${meters.toFixed(0)} m · ${updates} updates · warm-up ${settle} it · wall ${((Date.now() - t0) / 1000).toFixed(1)} s`,
  );
  console.log(`Z-FIGHT (solape visible exacto): ${overlapUpdates} updates`);
  console.log(`anomalías: staging visible=${stagingVisibleFrames} · chunk promovido invisible=${chunkInvisibleFrames}`);
  console.log(`HUECOS: ${holeUpdates} updates con hueco · ${holeDurations.length} eventos`);
  if (holeDurations.length > 0) {
    const durMax = Math.max(...holeDurations.map((h) => h.durUpd));
    const dMin = Math.min(...holeDurations.map((h) => h.dist));
    const aMax = Math.max(...holeDurations.map((h) => h.area));
    console.log(
      `   duración máx ${durMax} updates (${((durMax / 60) * 1000).toFixed(0)} ms) · dist mín ${dMin.toFixed(0)} m · área máx ${aMax.toFixed(0)} m²`,
    );
    console.log(`   por banda: ${JSON.stringify(holesByBand)}`);
    for (const h of holeDurations.slice(0, 12))
      console.log(
        `   · hueco a ${h.dist.toFixed(0)} m, ${h.durUpd} upd (${((h.durUpd / 60) * 1000).toFixed(0)} ms), ${h.area.toFixed(0)} m², en el metro ${h.atMeter.toFixed(0)}`,
      );
  }
  console.log(
    `RE-POPS (<1.5 s, "desaparece y reaparece"): ${rePops} · gap mín ${rePopMinGap === Infinity ? '—' : `${rePopMinGap} upd (${((rePopMinGap / 60) * 1000).toFixed(0)} ms)`} · dist mín ${rePopMinDist === Infinity ? '—' : rePopMinDist.toFixed(0) + ' m'} · a <300 m: ${rePopsNear}`,
  );
  console.log(`builds netos observados: ${builds}`);

  mgr.dispose();
}

// ─── escenarios ──────────────────────────────────────────────────────────────

/** Recta a velocidad cte. */
function* straight(x0: number, z0: number, dirX: number, dirZ: number, speed: number, metersTotal: number): Generator<Pose> {
  const n = Math.hypot(dirX, dirZ);
  const ux = dirX / n;
  const uz = dirZ / n;
  let px = x0;
  let pz = z0;
  yield { px, pz, dt: DT };
  const steps = Math.ceil(metersTotal / (speed * DT));
  for (let i = 0; i < steps; i++) {
    px += ux * speed * DT;
    pz += uz * speed * DT;
    yield { px, pz, dt: DT };
  }
}

/** Recta con hitches: cada `every` updates el dt es `hitchDt` (salto largo de posición). */
function* straightHitch(
  x0: number,
  z0: number,
  speed: number,
  metersTotal: number,
  every: number,
  hitchDt: number,
): Generator<Pose> {
  let px = x0;
  const pz = z0;
  let walked = 0;
  let i = 0;
  yield { px, pz, dt: DT };
  while (walked < metersTotal) {
    const dt = i % every === every - 1 ? hitchDt : DT;
    px += speed * dt;
    walked += speed * dt;
    i++;
    yield { px, pz, dt };
  }
}

/** Caminata + bob/lag de cámara: oscilación ±amp en X e Z a `hz` (recruza umbrales de LOD sin parar). */
function* walkWithBob(
  x0: number,
  z0: number,
  speed: number,
  metersTotal: number,
  amp: number,
  hz: number,
): Generator<Pose> {
  let bx = x0;
  let t = 0;
  yield { px: bx, pz: z0, dt: DT };
  const steps = Math.ceil(metersTotal / (speed * DT));
  for (let i = 0; i < steps; i++) {
    bx += speed * DT;
    t += DT;
    const o = Math.sin(2 * Math.PI * hz * t) * amp;
    yield { px: bx + o, pz: z0 + o * 0.7, dt: DT };
  }
}

/** Quieto con cámara oscilando (peor caso de churn por falta de histéresis), `seconds` s. */
function* standBob(x0: number, z0: number, amp: number, hz: number, seconds: number): Generator<Pose> {
  yield { px: x0, pz: z0, dt: DT };
  const steps = Math.ceil(seconds / DT);
  for (let i = 0; i < steps; i++) {
    const t = (i + 1) * DT;
    const o = Math.sin(2 * Math.PI * hz * t) * amp;
    yield { px: x0 + o, pz: z0 + o * 0.7, dt: DT };
  }
}

// A: sprint recto cruzando la frontera de raíz x=4096 (3 km)
run('A · sprint 7.04 m/s recto +X, cruza frontera de raíz 4096 m', () => straight(4000, 32.5, 1, 0, 7.04, 3000));
// B: caminar 4.4 m/s en diagonal EXACTA por la esquina de raíz (4096,4096)
run('B · camina 4.4 m/s diagonal, cruza ESQUINA de raíz (4096,4096)', () =>
  straight(4096 - 700 / Math.SQRT2, 4096 - 700 / Math.SQRT2, 1, 1, 4.4, 1400),
);
// C: sprint con hitch de 500 ms cada 2 s cruzando la frontera
run('C · sprint con hitch 500 ms cada 2 s, cruza frontera 4096', () => straightHitch(4000, 32.5, 7.04, 2000, 120, 0.5));
// D: caminata con bob de cámara (churn de umbrales)
run('D · camina 4.4 m/s con bob de cámara ±0.6 m @1.8 Hz (2 km)', () => walkWithBob(500, 32.5, 4.4, 2000, 0.6, 1.8));
// E: quieto 120 s con cámara oscilando ±0.8 m sobre la malla de umbrales (histéresis = 0)
run('E · quieto 120 s, cámara oscila ±0.8 m @1.8 Hz (umbral de split L1→L0 a 76.8 m)', () =>
  standBob(76.8 * 2 - 0.4 + 4096, 32.5 + 4096, 0.8, 1.8, 120),
);
