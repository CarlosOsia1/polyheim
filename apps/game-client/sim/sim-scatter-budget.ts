/**
 * sim-scatter-budget.ts — AUDITORÍA HEADLESS del ScatterManager (parpadeo residual al caminar).
 *
 * Espeja EXACTAMENTE el streaming de ScatterManager.ts (sin three/webgpu):
 *   LOAD_RADIUS=3 (7×7), KEEP_RADIUS=4 (evict Chebyshev>4), CAPACITY=4096 POR ESPECIE,
 *   MAX_BUILDS_PER_UPDATE=4, fade GPU 120→165 m (dist EUCLIDIANA 3D origen→cámara, scatterMaterial
 *   distanceVis), truncado del rebuild en ORDEN DE INSERCIÓN del Map tileCache.
 *
 * Mide:
 *  H1 — demanda máxima por especie dentro del KEEP window (9×9=81 chunks) en caminatas de 3 km ×
 *       8 direcciones × 3 semillas + caminatas DIRIGIDAS a los hotspots de densidad (pre-scan del
 *       mapa de biomas ±6 km). Además, sonda de capacidad sintética (CAP=3000) para demostrar la
 *       DIRECCIÓN del fallo del truncado (¿qué se cae: lo lejano o el frente de marcha?) midiendo
 *       churn visible entre rebuilds consecutivos.
 *  H2 — al CONSTRUIR un chunk: distancia 3D de cada instancia a la cámara y su escala de fade al
 *       nacer (vis=1-smoothstep(120,165,d)); histograma de nacimientos visibles por km. Al EVICTAR:
 *       ninguna instancia visible debe morir. Variantes 60/30/10/5 fps (sensibilidad al throttle).
 *  EXTRA — coste CPU del rebuild (compose Matrix4 + varyFoliage por instancia, como rebuild()) y de
 *       placeScatterInto por chunk, para cuantificar el HITCH en cada cruce de frontera.
 *
 * Ejecutar: pnpm exec tsx apps/game-client/sim/sim-scatter-budget.ts
 */

import * as THREE from 'three';
import { CHUNK_SIZE, TERRAIN_BIOMES, biomeAt, surfaceHeightAt } from '@polyheim/terrain';
import { varyFoliage, srgbToLinear } from '@polyheim/atmosphere';
import { placeScatterInto, type ScatterItem } from '../src/world/chunks/scatterPlacement';

// ---- constantes espejo de ScatterManager.ts ----
const LOAD_RADIUS = 3;
const KEEP_RADIUS = 4;
const CAPACITY = 4096;
const FADE_START = 120;
const FADE_END = 165;
const MAX_BUILDS_PER_UPDATE = 4;
const SPRINT = 7.04; // m/s (4.4 × 1.6)
const EYE = 1.7; // altura aprox de cámara sobre el terreno (m)
const SEEDS = [1337, 42, 20260711];
const SPECIES_IDS = ['pino', 'roble', 'abedul', 'acacia', 'aguja', 'roca'];

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
const visOf = (d: number) => 1 - smoothstep(FADE_START, FADE_END, d);

type Tile = { items: ScatterItem[]; perSpecies: Map<string, number> };

type WalkStats = {
  label: string;
  km: number;
  updates: number;
  maxTiles: number;
  maxPending: number;
  maxPendingDelay: number; // updates que un chunk elegible esperó por el throttle
  rebuilds: number; // updates con dirty=true (rebuild() real)
  // H1
  maxDemand: Map<string, { n: number; px: number; pz: number; biome: string }>;
  overflowUpdates: number; // updates con alguna especie > CAPACITY
  // churn visible con sonda de capacidad (id de instancia dibujada que aparece/desaparece con d<FADE_END)
  probeCap: number;
  probeVisiblePops: number;
  probeMinPopDist: number;
  probeMaxPopVis: number;
  // H2 nacimientos (fase de caminata, post-settle)
  births: number;
  birthVisHist: number[]; // buckets vis: [=0, (0,.25], (.25,.5], (.5,.75], (.75,1]]
  minBirthDist3D: number;
  maxBirthVis: number;
  // H2 muertes por evicción
  deaths: number;
  minDeathDist3D: number;
  visibleDeaths: number; // d3<FADE_END al morir
  // settle inicial (spawn/teleport, referencia — NO es caminata)
  spawnVisibleBirths: number;
  spawnMaxVis: number;
  // re-barajado de instanceIndex entre rebuilds (re-roll del ditherHash sembrado en instanceIndex)
  shiftRebuilds: number; // rebuilds donde ≥1 instancia SOBREVIVIENTE cambió de índice de pool
  shiftDitheredMax: number; // máx instancias en la BANDA DE FADE (120–165 m, opacity<1) re-barajadas en un rebuild
  shiftDitheredTotal: number; // total de re-barajadas dentro de la banda de fade
  shiftNearMax: number; // máx instancias CERCANAS (d<120, afectadas solo si están en el corredor de oclusión)
};

function runWalk(opts: {
  label: string;
  seed: number;
  startX: number;
  startZ: number;
  dirDeg: number;
  distM: number;
  fps: number;
  speed: number;
  probeCap?: number; // sonda sintética de capacidad (para demostrar la dirección del truncado)
  loopSide?: number; // si se define: circuito CUADRADO de este lado (m) — merodeo adversarial (llena el KEEP)
  trackIndexShift?: boolean; // mide el RE-BARAJADO de instanceIndex entre rebuilds (re-roll del dither)
}): WalkStats {
  const { seed, fps, speed } = opts;
  const dt = 1 / fps;
  const dirX = Math.cos((opts.dirDeg * Math.PI) / 180);
  const dirZ = Math.sin((opts.dirDeg * Math.PI) / 180);
  let px = opts.startX;
  let pz = opts.startZ;

  const tileCache = new Map<string, Tile>();
  const pendingSince = new Map<string, number>(); // key → update en que se volvió elegible
  const totals = new Map<string, number>(SPECIES_IDS.map((s) => [s, 0]));
  const probeCap = opts.probeCap ?? CAPACITY;
  // ids dibujados visibles del último rebuild (para churn de la sonda): `${key}#${i}` → dist3D
  let prevDrawnVisible = new Map<string, number>();

  const st: WalkStats = {
    label: opts.label,
    km: opts.distM / 1000,
    updates: 0,
    maxTiles: 0,
    maxPending: 0,
    maxPendingDelay: 0,
    rebuilds: 0,
    maxDemand: new Map(SPECIES_IDS.map((s) => [s, { n: 0, px: 0, pz: 0, biome: '' }])),
    overflowUpdates: 0,
    probeCap,
    probeVisiblePops: 0,
    probeMinPopDist: Infinity,
    probeMaxPopVis: 0,
    births: 0,
    birthVisHist: [0, 0, 0, 0, 0],
    minBirthDist3D: Infinity,
    maxBirthVis: 0,
    deaths: 0,
    minDeathDist3D: Infinity,
    visibleDeaths: 0,
    spawnVisibleBirths: 0,
    spawnMaxVis: 0,
    shiftRebuilds: 0,
    shiftDitheredMax: 0,
    shiftDitheredTotal: 0,
    shiftNearMax: 0,
  };

  let camY = surfaceHeightAt(seed, px, pz) + EYE;
  const d3 = (it: ScatterItem) => Math.hypot(it.x - px, it.y - camY, it.z - pz);
  let prevPoolIdx = new Map<string, number>(); // id instancia → índice de pool en el rebuild anterior

  let settling = true;
  let walked = 0;
  let update = 0;
  // circuito cuadrado (merodeo adversarial): esquinas del cuadrado centrado en (startX,startZ)
  const half = (opts.loopSide ?? 0) / 2;
  const corners: [number, number][] = [
    [opts.startX - half, opts.startZ - half],
    [opts.startX + half, opts.startZ - half],
    [opts.startX + half, opts.startZ + half],
    [opts.startX - half, opts.startZ + half],
  ];
  let cornerIdx = 1;

  while (settling || walked < opts.distM) {
    if (!settling) {
      if (opts.loopSide) {
        const [tx, tz] = corners[cornerIdx]!;
        const ex = tx - px;
        const ez = tz - pz;
        const len = Math.hypot(ex, ez);
        const stepM = speed * dt;
        if (len <= stepM) {
          px = tx;
          pz = tz;
          cornerIdx = (cornerIdx + 1) % 4;
        } else {
          px += (ex / len) * stepM;
          pz += (ez / len) * stepM;
        }
        walked += stepM;
      } else {
        px += dirX * speed * dt;
        pz += dirZ * speed * dt;
        walked += speed * dt;
      }
    }
    update++;
    st.updates++;
    const pcx = Math.floor(px / CHUNK_SIZE);
    const pcz = Math.floor(pz / CHUNK_SIZE);
    let dirty = false;
    let touchedHeight = false;

    // 1) evicción (sin throttle, espejo exacto)
    for (const key of tileCache.keys()) {
      const c = key.indexOf(',');
      const cx = Number(key.slice(0, c));
      const cz = Number(key.slice(c + 1));
      if (Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz)) > KEEP_RADIUS) {
        const tile = tileCache.get(key)!;
        if (!touchedHeight) {
          camY = surfaceHeightAt(seed, px, pz) + EYE;
          touchedHeight = true;
        }
        for (const it of tile.items) {
          const d = d3(it);
          st.deaths++;
          if (d < st.minDeathDist3D) st.minDeathDist3D = d;
          if (d < FADE_END) st.visibleDeaths++;
        }
        for (const [s, n] of tile.perSpecies) totals.set(s, totals.get(s)! - n);
        tileCache.delete(key);
        dirty = true;
      }
    }

    // 2) pendientes (espejo exacto: 7×7, sort por dist al CENTRO del chunk, top 4)
    const pending: { cx: number; cz: number; key: string; dist: number }[] = [];
    for (let dz = -LOAD_RADIUS; dz <= LOAD_RADIUS; dz++) {
      for (let dx = -LOAD_RADIUS; dx <= LOAD_RADIUS; dx++) {
        const cx = pcx + dx;
        const cz = pcz + dz;
        const key = `${cx},${cz}`;
        if (tileCache.has(key)) continue;
        pending.push({ cx, cz, key, dist: Math.hypot((cx + 0.5) * CHUNK_SIZE - px, (cz + 0.5) * CHUNK_SIZE - pz) });
        if (!pendingSince.has(key)) pendingSince.set(key, update);
      }
    }
    if (pending.length > st.maxPending) st.maxPending = pending.length;
    pending.sort((a, b) => a.dist - b.dist);
    for (let i = 0; i < pending.length && i < MAX_BUILDS_PER_UPDATE; i++) {
      const p = pending[i]!;
      const items: ScatterItem[] = [];
      placeScatterInto(items, seed, p.cx, p.cz);
      const stored = items.slice(); // placeScatterInto reusa scratch: copiar
      const perSpecies = new Map<string, number>();
      if (!touchedHeight) {
        camY = surfaceHeightAt(seed, px, pz) + EYE;
        touchedHeight = true;
      }
      for (const it of stored) {
        perSpecies.set(it.species, (perSpecies.get(it.species) ?? 0) + 1);
        const d = d3(it);
        const vis = visOf(d);
        if (settling) {
          if (vis > 0) {
            st.spawnVisibleBirths++;
            if (vis > st.spawnMaxVis) st.spawnMaxVis = vis;
          }
        } else {
          st.births++;
          if (d < st.minBirthDist3D) st.minBirthDist3D = d;
          if (vis > st.maxBirthVis) st.maxBirthVis = vis;
          if (vis <= 0) st.birthVisHist[0]!++;
          else if (vis <= 0.25) st.birthVisHist[1]!++;
          else if (vis <= 0.5) st.birthVisHist[2]!++;
          else if (vis <= 0.75) st.birthVisHist[3]!++;
          else st.birthVisHist[4]!++;
        }
      }
      for (const [s, n] of perSpecies) totals.set(s, totals.get(s)! + n);
      tileCache.set(p.key, { items: stored, perSpecies });
      const delay = update - (pendingSince.get(p.key) ?? update);
      if (delay > st.maxPendingDelay) st.maxPendingDelay = delay;
      pendingSince.delete(p.key);
      dirty = true;
    }
    if (settling && pending.length <= MAX_BUILDS_PER_UPDATE) settling = false; // el resto se construyó este update

    if (tileCache.size > st.maxTiles) st.maxTiles = tileCache.size;

    // 3) contabilidad H1 (demanda) + sonda de truncado (solo en updates dirty = cuando rebuild() corre)
    if (dirty) {
      st.rebuilds++;
      let anyOver = false;
      for (const s of SPECIES_IDS) {
        const n = totals.get(s)!;
        const rec = st.maxDemand.get(s)!;
        if (n > rec.n) {
          rec.n = n;
          rec.px = px;
          rec.pz = pz;
          rec.biome = biomeAt(seed, px, pz).id;
        }
        if (n > CAPACITY) anyOver = true;
      }
      if (anyOver) st.overflowUpdates++;

      // re-barajado de instanceIndex: el rebuild empaqueta los pools en ORDEN DE INSERCIÓN del Map →
      // al evictar chunks viejos, TODAS las instancias posteriores bajan de índice. El ditherHash del
      // material (occlusionNode.ts) está sembrado en instanceIndex → su grano se RE-SORTEA para toda
      // instancia con opacity<1 (banda de fade 120–165 m y corredor de oclusión) = shimmer de un frame.
      if (opts.trackIndexShift) {
        if (!touchedHeight) {
          camY = surfaceHeightAt(seed, px, pz) + EYE;
          touchedHeight = true;
        }
        const counters = new Map<string, number>(SPECIES_IDS.map((s) => [s, 0]));
        const cur = new Map<string, number>();
        let shiftedDithered = 0;
        let shiftedNear = 0;
        for (const [key, tile] of tileCache) {
          let i = 0;
          for (const it of tile.items) {
            const k = counters.get(it.species)!;
            counters.set(it.species, k + 1);
            const id = `${key}#${i}`;
            cur.set(id, k);
            const prev = prevPoolIdx.get(id);
            if (prev !== undefined && prev !== k) {
              const d = d3(it);
              if (d > FADE_START && d < FADE_END) shiftedDithered++;
              else if (d <= FADE_START) shiftedNear++;
            }
            i++;
          }
        }
        if (!settling && (shiftedDithered > 0 || shiftedNear > 0)) {
          st.shiftRebuilds++;
          st.shiftDitheredTotal += shiftedDithered;
          if (shiftedDithered > st.shiftDitheredMax) st.shiftDitheredMax = shiftedDithered;
          if (shiftedNear > st.shiftNearMax) st.shiftNearMax = shiftedNear;
        }
        prevPoolIdx = cur;
      }

      // sonda: replica el truncado del rebuild (orden de inserción, corte en probeCap POR ESPECIE).
      // POP = instancia cuyo estado DIBUJADA/TRUNCADA cambió entre dos rebuilds consecutivos estando
      // a d<FADE_END (el fade suave NO cuenta: una instancia que solo cruza el umbral de distancia
      // no cambia de estado dibujada). Eso replica exactamente lo que haría rebuild() en pantalla.
      if (probeCap < CAPACITY) {
        if (!touchedHeight) {
          camY = surfaceHeightAt(seed, px, pz) + EYE;
          touchedHeight = true;
        }
        const idx = new Map<string, number>(SPECIES_IDS.map((s) => [s, 0]));
        const curDrawn = new Map<string, number>(); // id → 1 dibujada / 0 truncada
        for (const [key, tile] of tileCache) {
          let i = 0;
          for (const it of tile.items) {
            const k = idx.get(it.species)!;
            idx.set(it.species, k + 1);
            const id = `${key}#${i}`;
            const drawn = k < probeCap ? 1 : 0;
            curDrawn.set(id, drawn);
            const prev = prevDrawnVisible.get(id);
            if (!settling && prev !== undefined && prev !== drawn) {
              const d = d3(it);
              if (d < FADE_END) {
                st.probeVisiblePops++;
                if (d < st.probeMinPopDist) st.probeMinPopDist = d;
                const v = visOf(d);
                if (v > st.probeMaxPopVis) st.probeMaxPopVis = v;
              }
            }
            i++;
          }
        }
        prevDrawnVisible = curDrawn;
      }
    }
  }
  return st;
}

// ---- coste CPU: placeScatterInto por chunk y "rebuild" (Matrix4.compose + varyFoliage) ----
function measureCosts(seed: number, cx0: number, cz0: number): { placeMsAvg: number; placeMsMax: number; rebuildMs: number; instances: number } {
  const items: ScatterItem[] = [];
  let placeTotal = 0;
  let placeMax = 0;
  const all: ScatterItem[] = [];
  const N = 81; // ventana 9×9 completa
  for (let j = 0; j < 9; j++) {
    for (let i = 0; i < 9; i++) {
      const t0 = performance.now();
      placeScatterInto(items, seed, cx0 + i, cz0 + j);
      const ms = performance.now() - t0;
      placeTotal += ms;
      if (ms > placeMax) placeMax = ms;
      all.push(...items.map((x) => ({ ...x })));
    }
  }
  // rebuild espejo: compose + varyFoliage + srgbToLinear por instancia (como ScatterManager.rebuild)
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const mat = new Float32Array(CAPACITY * 16);
  const tint = new Float32Array(CAPACITY * 4);
  const season: [number, number, number] = [0.22, 0.32, 0.2];
  const reps = 20;
  const t0 = performance.now();
  for (let r = 0; r < reps; r++) {
    let i = 0;
    for (const it of all) {
      if (i >= CAPACITY) break;
      p.set(it.x, it.y, it.z);
      q.setFromAxisAngle(UP, it.rotY);
      s.setScalar(it.scale);
      m.compose(p, q, s);
      m.toArray(mat, (i % CAPACITY) * 16);
      const c = varyFoliage(season, it.dL, it.dC, it.dH);
      tint[i * 4] = srgbToLinear(c[0]);
      tint[i * 4 + 1] = srgbToLinear(c[1]);
      tint[i * 4 + 2] = srgbToLinear(c[2]);
      tint[i * 4 + 3] = 1;
      i++;
    }
  }
  const rebuildMs = (performance.now() - t0) / reps;
  return { placeMsAvg: placeTotal / N, placeMsMax: placeMax, rebuildMs, instances: all.length };
}

// ---- pre-scan de hotspots de densidad por especie (mapa de biomas ±6 km, ventana 9×9) ----
function findHotspots(seed: number): Map<string, { cx: number; cz: number; est: number; biome: string }> {
  const R = 94; // chunks: ±94 → ±6016 m
  const size = 2 * R + 1;
  const density = new Map<string, Float32Array>(SPECIES_IDS.map((s) => [s, new Float32Array(size * size)]));
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const cx = i - R;
      const cz = j - R;
      const b = biomeAt(seed, (cx + 0.5) * CHUNK_SIZE, (cz + 0.5) * CHUNK_SIZE);
      for (const sp of b.species) {
        const arr = density.get(sp.id);
        if (arr) arr[j * size + i] = sp.perChunk;
      }
    }
  }
  const out = new Map<string, { cx: number; cz: number; est: number; biome: string }>();
  for (const s of SPECIES_IDS) {
    const arr = density.get(s)!;
    let best = -1;
    let bi = 0;
    let bj = 0;
    for (let j = 4; j < size - 4; j++) {
      for (let i = 4; i < size - 4; i++) {
        let sum = 0;
        for (let wj = -4; wj <= 4; wj++) for (let wi = -4; wi <= 4; wi++) sum += arr[(j + wj) * size + (i + wi)]!;
        if (sum > best) {
          best = sum;
          bi = i;
          bj = j;
        }
      }
    }
    const cx = bi - R;
    const cz = bj - R;
    out.set(s, { cx, cz, est: best, biome: biomeAt(seed, (cx + 0.5) * CHUNK_SIZE, (cz + 0.5) * CHUNK_SIZE).id });
  }
  return out;
}

// =========================== MAIN ===========================
const t0 = performance.now();
console.log('=== sim-scatter-budget: auditoría H1 (pool) + H2 (pop de entrada/salida) ===\n');

// --- H1+H2: caminatas 3 km × 8 direcciones × 3 semillas, sprint 7.04 m/s, 60 fps ---
const globalMax = new Map<string, { n: number; where: string }>(SPECIES_IDS.map((s) => [s, { n: 0, where: '' }]));
let worstBirthVis = 0;
let minBirthD = Infinity;
let totalVisibleDeaths = 0;
let minDeathD = Infinity;
let totalBirths = 0;
let totalKm = 0;
const hist = [0, 0, 0, 0, 0];
let maxTilesEver = 0;
let maxPendingEver = 0;
let maxDelayEver = 0;
let overflowUpdatesTotal = 0;

for (const seed of SEEDS) {
  for (let d = 0; d < 8; d++) {
    const st = runWalk({
      label: `seed=${seed} dir=${d * 45}°`,
      seed,
      startX: 0,
      startZ: 0,
      dirDeg: d * 45,
      distM: 3000,
      fps: 60,
      speed: SPRINT,
    });
    totalKm += st.km;
    totalBirths += st.births;
    for (let i = 0; i < 5; i++) hist[i]! += st.birthVisHist[i]!;
    if (st.maxBirthVis > worstBirthVis) worstBirthVis = st.maxBirthVis;
    if (st.minBirthDist3D < minBirthD) minBirthD = st.minBirthDist3D;
    totalVisibleDeaths += st.visibleDeaths;
    if (st.minDeathDist3D < minDeathD) minDeathD = st.minDeathDist3D;
    if (st.maxTiles > maxTilesEver) maxTilesEver = st.maxTiles;
    if (st.maxPending > maxPendingEver) maxPendingEver = st.maxPending;
    if (st.maxPendingDelay > maxDelayEver) maxDelayEver = st.maxPendingDelay;
    overflowUpdatesTotal += st.overflowUpdates;
    for (const [s, rec] of st.maxDemand) {
      const g = globalMax.get(s)!;
      if (rec.n > g.n) {
        g.n = rec.n;
        g.where = `${st.label} @(${rec.px.toFixed(0)},${rec.pz.toFixed(0)}) bioma=${rec.biome}`;
      }
    }
  }
  console.log(`[seed ${seed}] 8 direcciones × 3 km listas`);
}

console.log('\n--- H1: demanda máxima por especie (caminatas radiales, KEEP 9×9) ---');
for (const [s, g] of globalMax) {
  console.log(`  ${s.padEnd(7)} max=${String(g.n).padStart(4)} / ${CAPACITY} (${((100 * g.n) / CAPACITY).toFixed(1)}%)  ${g.where}`);
}
console.log(`  updates con overflow real (> ${CAPACITY}): ${overflowUpdatesTotal}`);
console.log(`  maxTiles en cache=${maxTilesEver} (teórico 81) · maxPending=${maxPendingEver} · maxDelay(throttle)=${maxDelayEver} updates`);

// --- H1 dirigida: hotspots de densidad y caminata a través de ellos ---
console.log('\n--- H1 dirigida: hotspots de densidad (pre-scan ±6 km) y caminata atravesándolos ---');
for (const seed of SEEDS) {
  const hs = findHotspots(seed);
  for (const s of ['pino', 'roble', 'abedul', 'roca'] as const) {
    const h = hs.get(s)!;
    const cxm = (h.cx + 0.5) * CHUNK_SIZE;
    const czm = (h.cz + 0.5) * CHUNK_SIZE;
    // caminata de 1.2 km que CRUZA el hotspot (empieza 600 m antes, en la dirección +X)
    const st = runWalk({
      label: `hotspot ${s} seed=${seed}`,
      seed,
      startX: cxm - 600,
      startZ: czm,
      dirDeg: 0,
      distM: 1200,
      fps: 60,
      speed: SPRINT,
    });
    const rec = st.maxDemand.get(s)!;
    console.log(
      `  seed=${seed} ${s.padEnd(7)} est.ventana=${h.est.toFixed(0)} bioma=${h.biome.padEnd(16)} → demanda REAL max=${rec.n}/${CAPACITY} (${((100 * rec.n) / CAPACITY).toFixed(1)}%) en bioma=${rec.biome}` +
        (st.overflowUpdates > 0 ? `  *** OVERFLOW en ${st.overflowUpdates} updates ***` : ''),
    );
    if (st.maxBirthVis > worstBirthVis) worstBirthVis = st.maxBirthVis;
    if (st.minBirthDist3D < minBirthD) minBirthD = st.minBirthDist3D;
    totalVisibleDeaths += st.visibleDeaths;
    totalBirths += st.births;
    totalKm += st.km;
    for (let i = 0; i < 5; i++) hist[i]! += st.birthVisHist[i]!;
  }
}

// --- merodeo adversarial: circuito cuadrado dentro del hotspot (llena el KEEP 9×9 al máximo) ---
console.log('\n--- H1 adversarial: MERODEO en circuito cuadrado (lado 384 m) dentro del hotspot (llena el KEEP) ---');
let worstLoopDemand = 0;
for (const seed of SEEDS) {
  const hs = findHotspots(seed);
  for (const s of ['pino', 'abedul'] as const) {
    const h = hs.get(s)!;
    const st = runWalk({
      label: `loop ${s} seed=${seed}`,
      seed,
      startX: (h.cx + 0.5) * CHUNK_SIZE,
      startZ: (h.cz + 0.5) * CHUNK_SIZE,
      dirDeg: 0,
      distM: 4000,
      fps: 60,
      speed: SPRINT,
      loopSide: 384,
    });
    const rec = st.maxDemand.get(s)!;
    if (rec.n > worstLoopDemand) worstLoopDemand = rec.n;
    console.log(
      `  seed=${seed} ${s.padEnd(7)} demanda max=${rec.n}/${CAPACITY} (${((100 * rec.n) / CAPACITY).toFixed(1)}%) · maxTiles=${st.maxTiles}/81 · overflowUpdates=${st.overflowUpdates} · muertes visibles=${st.visibleDeaths} · maxVis nacer=${st.maxBirthVis.toFixed(4)}`,
    );
  }
}

// --- sonda de truncado: capacidad sintética 2000 en el hotspot más denso (demuestra la dirección del fallo) ---
console.log('\n--- Sonda de truncado (CAP sintética=2000 < demanda real, hotspot pino seed=1337): ¿qué se cae y a qué distancia? ---');
{
  const hs = findHotspots(1337);
  const h = hs.get('pino')!;
  const cxm = (h.cx + 0.5) * CHUNK_SIZE;
  const czm = (h.cz + 0.5) * CHUNK_SIZE;
  const st = runWalk({
    label: 'probe cap=2000',
    seed: 1337,
    startX: cxm - 600,
    startZ: czm,
    dirDeg: 0,
    distM: 1200,
    fps: 60,
    speed: SPRINT,
    probeCap: 2000,
  });
  console.log(
    `  churn VISIBLE (aparece/desaparece con d<${FADE_END} m): ${st.probeVisiblePops} eventos en ${st.km} km` +
      ` · distancia mínima de un pop=${st.probeMinPopDist === Infinity ? '—' : st.probeMinPopDist.toFixed(1) + ' m'}` +
      ` · vis máxima de un pop=${st.probeMaxPopVis.toFixed(3)} (1=árbol a escala completa)`,
  );
  console.log('  (demuestra la DIRECCIÓN del truncado por orden de inserción: si el pool se desbordara, lo que se cae es el FRENTE de marcha, a plena vista)');
}

// --- re-barajado de instanceIndex entre rebuilds (re-roll del ditherHash) ---
console.log('\n--- MECANISMO 3: re-barajado de instanceIndex por rebuild (ditherHash sembrado en instanceIndex) ---');
{
  const hs = findHotspots(1337);
  const h = hs.get('pino')!;
  const st = runWalk({
    label: 'index-shift hotspot',
    seed: 1337,
    startX: (h.cx + 0.5) * CHUNK_SIZE - 600,
    startZ: (h.cz + 0.5) * CHUNK_SIZE,
    dirDeg: 0,
    distM: 1200,
    fps: 60,
    speed: SPRINT,
    trackIndexShift: true,
  });
  console.log(
    `  hotspot pino (1.2 km): rebuilds con re-barajado=${st.shiftRebuilds} (${(st.shiftRebuilds / st.km).toFixed(1)}/km ≈ cada ${(1000 / (st.shiftRebuilds / st.km) / SPRINT).toFixed(1)} s al sprint)`,
  );
  console.log(
    `  instancias en BANDA DE FADE (120–165 m, dithered) re-barajadas: total=${st.shiftDitheredTotal} · máx en UN rebuild=${st.shiftDitheredMax}`,
  );
  console.log(
    `  instancias CERCANAS (d<120 m) re-barajadas por rebuild (afectan si están en el corredor de oclusión): máx=${st.shiftNearMax}`,
  );
}

// --- H2: histograma de nacimientos + fps degradados ---
console.log('\n--- H2: nacimientos en fase de CAMINATA (todas las corridas de arriba) ---');
console.log(`  total nacimientos=${totalBirths} en ${totalKm.toFixed(1)} km`);
console.log(`  histograma por vis al nacer: invisibles(vis=0)=${hist[0]}  (0,0.25]=${hist[1]}  (0.25,0.5]=${hist[2]}  (0.5,0.75]=${hist[3]}  (0.75,1]=${hist[4]}`);
console.log(`  nacimientos VISIBLES por km=${(((hist[1]! + hist[2]! + hist[3]! + hist[4]!) as number) / totalKm).toFixed(3)}`);
console.log(`  distancia 3D mínima de un nacimiento=${minBirthD.toFixed(1)} m (FADE_END=${FADE_END}) · vis máxima al nacer=${worstBirthVis.toFixed(4)}`);
console.log(`  muertes por evicción VISIBLES (d<${FADE_END})=${totalVisibleDeaths} · distancia mínima de muerte=${minDeathD.toFixed(1)} m`);

console.log('\n--- H2 sensibilidad al frame-rate (misma ruta, seed=1337 dir=0°, 2 km) ---');
for (const fps of [60, 30, 10, 5]) {
  const st = runWalk({ label: `fps=${fps}`, seed: 1337, startX: 0, startZ: 0, dirDeg: 0, distM: 2000, fps, speed: SPRINT });
  const vis = st.birthVisHist[1]! + st.birthVisHist[2]! + st.birthVisHist[3]! + st.birthVisHist[4]!;
  console.log(
    `  ${String(fps).padStart(2)} fps: minBirthDist=${st.minBirthDist3D.toFixed(1)} m · maxVis al nacer=${st.maxBirthVis.toFixed(4)} · nacimientos visibles=${vis} · maxPendingDelay=${st.maxPendingDelay} updates · muertes visibles=${st.visibleDeaths}`,
  );
}

// --- settle inicial (spawn/teleport) como referencia ---
console.log('\n--- Referencia: settle inicial (spawn frío en el hotspot pino, seed=1337) ---');
{
  const hs = findHotspots(1337);
  const h = hs.get('pino')!;
  const st = runWalk({
    label: 'spawn',
    seed: 1337,
    startX: (h.cx + 0.5) * CHUNK_SIZE,
    startZ: (h.cz + 0.5) * CHUNK_SIZE,
    dirDeg: 0,
    distM: 10,
    fps: 60,
    speed: SPRINT,
  });
  console.log(`  nacimientos VISIBLES durante el settle=${st.spawnVisibleBirths} (vis máx=${st.spawnMaxVis.toFixed(3)}) — pop-in esperable en spawn/teleport, no al caminar`);
}

// --- coste CPU del rebuild y del placement ---
console.log('\n--- Coste CPU (esta máquina, Node): hitch del cruce de frontera ---');
{
  const hs = findHotspots(1337);
  const h = hs.get('pino')!;
  const c = measureCosts(1337, h.cx - 4, h.cz - 4);
  console.log(`  placeScatterInto: avg=${c.placeMsAvg.toFixed(2)} ms/chunk · max=${c.placeMsMax.toFixed(2)} ms (4 builds/update = ~${(4 * c.placeMsAvg).toFixed(1)} ms)`);
  console.log(`  rebuild (compose+varyFoliage, ${c.instances} instancias en ventana 9×9): ${c.rebuildMs.toFixed(2)} ms POR rebuild`);
  console.log('  (rebuild corre en CADA update dirty: cruces de chunk Y re-bakes de estación)');
}

console.log(`\n[FIN] ${(performance.now() - t0 / 1).toFixed(0)} ms totales`);
