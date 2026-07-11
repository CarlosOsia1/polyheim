/**
 * sim-grass-budget.ts — AUDITORÍA HEADLESS del WorldGrassManager (parpadeo residual al caminar).
 *
 * Espeja EXACTAMENTE la lógica de streaming de WorldGrassManager.ts (sin three):
 *   - LOAD_RADIUS=1 (3×3), KEEP_RADIUS=2 (evict Chebyshev>2), CAPACITY=2600,
 *     MAX_BUILDS_PER_UPDATE=4, fade 26→40 m, chunks de 64 m.
 *   - rebuild(): recorre tileCache en ORDEN DE INSERCIÓN y TRUNCA en CAPACITY.
 *
 * Mide:
 *  (a) distancia mínima jugador→brizna en el frame en que NACE (build) y MUERE (evict / truncado),
 *      con throttle real de 4 builds/update a 7.04 m/s (60 fps y variantes 30/10 fps),
 *      backlog máximo de pendientes tras cruzar fronteras (recta y diagonal por esquina).
 *  (b) demanda máxima de briznas en cache vs CAPACITY=2600 en caminatas de 2 km, seed 1337,
 *      varias direcciones + zigzag + merodeo adversarial (maximiza tiles en cache).
 *
 * Ejecutar: pnpm exec tsx apps/game-client/sim/sim-grass-budget.ts
 */

import { CHUNK_SIZE } from '@polyheim/terrain';
import { placeGrassInto, type GrassBlade } from '../src/world/chunks/grassPlacement';

const LOAD_RADIUS = 1;
const KEEP_RADIUS = 2;
const CAPACITY = 2600;
const FADE_END = 40;
const MAX_BUILDS_PER_UPDATE = 4;
const SPRINT = 7.04; // m/s (4.4 × 1.6)
const SEED = 1337;

type Stats = {
  minBirthDist: number; // distancia mínima jugador→brizna al nacer (tras el frame del build)
  minDeathDist: number; // distancia mínima jugador→brizna al morir (evicción)
  minDroppedDist: number; // distancia mínima de una brizna DESCARTADA por overflow (truncado)
  maxDemand: number; // suma de briznas en cache (antes de truncar)
  maxTiles: number; // tiles simultáneos en cache
  maxPending: number; // backlog máximo de chunks pendientes en un update
  maxPendingDelayFrames: number; // frames que un chunk pasó pendiente antes de construirse
  overflowFrames: number; // updates con demanda > CAPACITY
  births: number;
  deaths: number;
};

class GrassMirror {
  readonly tileCache = new Map<string, GrassBlade[]>();
  private pendingSince = new Map<string, number>(); // key → frame en que entró al rango LOAD sin construir
  readonly stats: Stats = {
    minBirthDist: Infinity,
    minDeathDist: Infinity,
    minDroppedDist: Infinity,
    maxDemand: 0,
    maxTiles: 0,
    maxPending: 0,
    maxPendingDelayFrames: 0,
    overflowFrames: 0,
    births: 0,
    deaths: 0,
  };

  constructor(private seed: number) {}

  private static minBladeDist(items: GrassBlade[], px: number, pz: number): number {
    let m = Infinity;
    for (const b of items) {
      const d = Math.hypot(b.x - px, b.z - pz);
      if (d < m) m = d;
    }
    return m;
  }

  /** Espejo fiel de WorldGrassManager.update() + rebuild(). */
  update(px: number, pz: number, frame: number, skipFirstFrames = 0): void {
    const pcx = Math.floor(px / CHUNK_SIZE);
    const pcz = Math.floor(pz / CHUNK_SIZE);
    let dirty = false;

    // 1) Evicción (idéntica): Chebyshev > KEEP_RADIUS
    for (const key of [...this.tileCache.keys()]) {
      const c = key.indexOf(',');
      const cx = Number(key.slice(0, c));
      const cz = Number(key.slice(c + 1));
      if (Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz)) > KEEP_RADIUS) {
        const items = this.tileCache.get(key)!;
        if (frame >= skipFirstFrames && items.length > 0) {
          const d = GrassMirror.minBladeDist(items, px, pz);
          if (d < this.stats.minDeathDist) this.stats.minDeathDist = d;
          this.stats.deaths++;
        }
        this.tileCache.delete(key);
        dirty = true;
      }
    }

    // 2) Pendientes 3×3 (idéntico) + orden por distancia al centro + throttle 4
    const pending: { cx: number; cz: number; key: string; dist: number }[] = [];
    for (let dz = -LOAD_RADIUS; dz <= LOAD_RADIUS; dz++) {
      for (let dx = -LOAD_RADIUS; dx <= LOAD_RADIUS; dx++) {
        const cx = pcx + dx;
        const cz = pcz + dz;
        const key = `${cx},${cz}`;
        if (this.tileCache.has(key)) continue;
        pending.push({ cx, cz, key, dist: Math.hypot((cx + 0.5) * CHUNK_SIZE - px, (cz + 0.5) * CHUNK_SIZE - pz) });
        if (!this.pendingSince.has(key)) this.pendingSince.set(key, frame);
      }
    }
    if (frame >= skipFirstFrames && pending.length > this.stats.maxPending) this.stats.maxPending = pending.length;
    pending.sort((a, b) => a.dist - b.dist);
    for (let i = 0; i < pending.length && i < MAX_BUILDS_PER_UPDATE; i++) {
      const p = pending[i]!;
      const items: GrassBlade[] = [];
      placeGrassInto(items, this.seed, p.cx, p.cz);
      this.tileCache.set(p.key, items);
      const delay = frame - (this.pendingSince.get(p.key) ?? frame);
      if (delay > this.stats.maxPendingDelayFrames) this.stats.maxPendingDelayFrames = delay;
      this.pendingSince.delete(p.key);
      if (frame >= skipFirstFrames && items.length > 0) {
        const d = GrassMirror.minBladeDist(items, px, pz);
        if (d < this.stats.minBirthDist) this.stats.minBirthDist = d;
        this.stats.births++;
      }
      dirty = true;
    }

    // 3) rebuild(): demanda total + truncado por orden de inserción (idéntico al break en CAPACITY)
    if (dirty) {
      let demand = 0;
      for (const items of this.tileCache.values()) demand += items.length;
      if (demand > this.stats.maxDemand) this.stats.maxDemand = demand;
      if (this.tileCache.size > this.stats.maxTiles) this.stats.maxTiles = this.tileCache.size;
      if (demand > CAPACITY) {
        this.stats.overflowFrames++;
        // ¿qué briznas se descartan? las que quedan después de la brizna nº CAPACITY en orden de inserción
        let n = 0;
        for (const items of this.tileCache.values()) {
          for (const b of items) {
            if (n >= CAPACITY) {
              const d = Math.hypot(b.x - px, b.z - pz);
              if (d < this.stats.minDroppedDist) this.stats.minDroppedDist = d;
            }
            n++;
          }
        }
      }
    }
  }
}

type Walk = { name: string; fps: number; path: (t: number) => [number, number] };

function runWalk(w: Walk, distance: number, start: [number, number]): Stats {
  const mirror = new GrassMirror(SEED);
  const dt = 1 / w.fps;
  const totalTime = distance / SPRINT;
  const frames = Math.ceil(totalTime / dt);
  // frame 0 = spawn (cold start): lo medimos aparte con skipFirstFrames=3 (los 9 tiles iniciales
  // tardan ceil(9/4)=3 updates; nacimientos de arranque no son "parpadeo al caminar")
  for (let f = 0; f <= frames; f++) {
    const t = f * dt;
    const [ox, oz] = w.path(t * SPRINT);
    mirror.update(start[0] + ox, start[1] + oz, f, 3);
  }
  return mirror.stats;
}

const straight = (angleDeg: number): ((s: number) => [number, number]) => {
  const a = (angleDeg * Math.PI) / 180;
  return (s) => [s * Math.cos(a), s * Math.sin(a)];
};

// Zigzag: tramos de 96 m alternando ±45° sobre el eje x (cruza esquinas a menudo)
const zigzag = (s: number): [number, number] => {
  const leg = 96;
  const n = Math.floor(s / leg);
  const r = s - n * leg;
  const c = Math.SQRT1_2;
  let x = n * leg * c;
  let z = (n % 2 === 0 ? 0 : leg * c) * 0; // acumulado z
  // acumular z de tramos completos: +,-,+,-…
  let zz = 0;
  for (let i = 0; i < n; i++) zz += (i % 2 === 0 ? 1 : -1) * leg * c;
  x = n * leg * c + r * c;
  z = zz + (n % 2 === 0 ? 1 : -1) * r * c;
  return [x, z];
};

// Merodeo adversarial: órbita de radio 96 m (1.5 chunks) — maximiza tiles vivos en cache
const orbit = (s: number): [number, number] => {
  const R = 96;
  const ang = s / R;
  return [R * Math.cos(ang), R * Math.sin(ang)];
};

function fmt(x: number): string {
  return x === Infinity ? '—' : x.toFixed(2);
}

const WALKS: Walk[] = [
  { name: 'recta 0° (E) @60fps', fps: 60, path: straight(0) },
  { name: 'recta 90° (N) @60fps', fps: 60, path: straight(90) },
  { name: 'recta 180° (O) @60fps', fps: 60, path: straight(180) },
  { name: 'recta 270° (S) @60fps', fps: 60, path: straight(270) },
  { name: 'diagonal 45° @60fps', fps: 60, path: straight(45) },
  { name: 'diagonal 135° @60fps', fps: 60, path: straight(135) },
  { name: 'diagonal 225° @60fps', fps: 60, path: straight(225) },
  { name: 'diagonal 315° @60fps', fps: 60, path: straight(315) },
  { name: 'rumbo 30° @60fps', fps: 60, path: straight(30) },
  { name: 'rumbo 60° @60fps', fps: 60, path: straight(60) },
  { name: 'zigzag ±45° @60fps', fps: 60, path: zigzag },
  { name: 'órbita R=96m @60fps', fps: 60, path: orbit },
  { name: 'diagonal 45° @30fps', fps: 30, path: straight(45) },
  { name: 'diagonal 45° @10fps (hitch)', fps: 10, path: straight(45) },
];

const STARTS: [number, number][] = [
  [0, 0],
  [3200, -1600], // otro vecindario de biomas
  [-5000, 4000],
];

console.log(`sim-grass-budget — seed=${SEED}, sprint=${SPRINT} m/s, 2 km por caminata`);
console.log(`CAPACITY=${CAPACITY}, FADE_END=${FADE_END} m, LOAD=1, KEEP=2, builds/update=${MAX_BUILDS_PER_UPDATE}\n`);

let gMinBirth = Infinity;
let gMinDeath = Infinity;
let gMinDropped = Infinity;
let gMaxDemand = 0;
let gMaxTiles = 0;
let gMaxPending = 0;
let gMaxDelay = 0;
let gOverflow = 0;

for (const start of STARTS) {
  console.log(`--- inicio en (${start[0]}, ${start[1]}) ---`);
  for (const w of WALKS) {
    const s = runWalk(w, 2000, start);
    gMinBirth = Math.min(gMinBirth, s.minBirthDist);
    gMinDeath = Math.min(gMinDeath, s.minDeathDist);
    gMinDropped = Math.min(gMinDropped, s.minDroppedDist);
    gMaxDemand = Math.max(gMaxDemand, s.maxDemand);
    gMaxTiles = Math.max(gMaxTiles, s.maxTiles);
    gMaxPending = Math.max(gMaxPending, s.maxPending);
    gMaxDelay = Math.max(gMaxDelay, s.maxPendingDelayFrames);
    gOverflow += s.overflowFrames;
    console.log(
      `${w.name.padEnd(30)} nace≥${fmt(s.minBirthDist).padStart(7)} m  muere≥${fmt(s.minDeathDist).padStart(7)} m  ` +
        `demandaMax=${String(s.maxDemand).padStart(4)}  tilesMax=${String(s.maxTiles).padStart(2)}  ` +
        `pendMax=${s.maxPending}  delayMax=${s.maxPendingDelayFrames}f  overflow=${s.overflowFrames}` +
        (s.minDroppedDist < Infinity ? `  ¡DROP a ${fmt(s.minDroppedDist)} m!` : ''),
    );
  }
}

console.log('\n=== GLOBAL (todas las caminatas) ===');
console.log(`nacimiento más cercano:      ${fmt(gMinBirth)} m   (visible si < ${FADE_END} m)`);
console.log(`muerte más cercana:          ${fmt(gMinDeath)} m   (visible si < ${FADE_END} m)`);
console.log(`brizna descartada más cerca: ${fmt(gMinDropped)} m`);
console.log(`demanda máx:                 ${gMaxDemand} / ${CAPACITY} briznas (${((gMaxDemand / CAPACITY) * 100).toFixed(1)} %)`);
console.log(`tiles máx en cache:          ${gMaxTiles} / 25`);
console.log(`backlog pendiente máx:       ${gMaxPending} chunks; delay máx de build: ${gMaxDelay} frames`);
console.log(`updates con overflow:        ${gOverflow}`);

// --- Cota teórica de demanda: 25 tiles × densidad máx del catálogo ---
import { TERRAIN_BIOMES } from '@polyheim/terrain';
const maxGrass = Math.max(...TERRAIN_BIOMES.map((b) => b.grass));
console.log(`\nCota teórica: 25 tiles × grass máx (${maxGrass}) = ${25 * maxGrass} (CAPACITY=${CAPACITY})`);

// --- Cold start: ¿a qué distancia nacen las briznas del arranque? (frames 0..2) ---
{
  const mirror = new GrassMirror(SEED);
  for (let f = 0; f < 3; f++) mirror.update(32, 32, f, 999); // centro del chunk (0,0); skip stats de caminata
  let demand = 0;
  for (const items of mirror.tileCache.values()) demand += items.length;
  console.log(`\nCold start en (32,32): 9 tiles en ${Math.ceil(9 / MAX_BUILDS_PER_UPDATE)} updates, demanda=${demand}.`);
  console.log('En el arranque las briznas del propio chunk nacen a <40 m POR DISEÑO (carga inicial, no caminata).');
}
