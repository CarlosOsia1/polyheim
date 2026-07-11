/**
 * sim-render-occlusion-dither.ts — AUDITORÍA HEADLESS de dos mecanismos de PARPADEO residual que viven
 * en el MATERIAL del scatter (scatterMaterial.ts + occlusionNode.ts), reproducidos en matemática pura
 * (sin GPU, sin three/webgpu):
 *
 *  PARTE 1 — CORREDOR DE OCLUSIÓN SIN SUAVIZADO TEMPORAL.
 *    `occlusionFactor` (occlusionNode.ts) atenúa a alpha 0.18 el árbol cuyo origen XZ cae en el
 *    corredor cámara→avatar (radio copa + pluma 0.3 m). Es un cálculo GEOMÉTRICO POR FRAME: no hay
 *    lambda temporal (el claro sí lo tiene: Scene.tsx OCCLUDER_FADE_LAMBDA). Caminando, un árbol que
 *    cruza el corredor SALTA a 18% de opacidad en los ~frames que tarda en cruzar la pluma de 0.3 m.
 *    Aquí se replica el rig de cámara de Player.tsx + la fórmula EXACTA del nodo, caminando por bosque
 *    real (placeScatterInto, seed 1337), y se miden: episodios de atenuación por 100 m, su duración y
 *    la duración de la RAMPA de entrada (frames de occ 0.05→0.5) — si la rampa dura 1-3 frames, es un
 *    "pop" perceptible, no un fade.
 *
 *  PARTE 2 — RE-ROLL DEL DITHER POR REASIGNACIÓN DE instanceIndex EN CADA REBUILD.
 *    `ditherHash()` (occlusionNode.ts:68) siembra el grano en `positionLocal + instanceIndex*7.77`.
 *    El viento sí usa fase por ORIGEN ("estable ante re-builds", scatterMaterial.ts:72) pero el dither
 *    usa el ÍNDICE. ScatterManager.rebuild() re-empaqueta TODOS los pools en orden de iteración del
 *    Map: al EVICTAR un chunk (cruce de frontera de 64 m), casi todos los árboles posteriores cambian
 *    de índice → todo árbol con opacidad<1 (anillo de fade 120–165 m, u ocluido) re-sortea su patrón
 *    de disolución ESE frame → parpadeo simultáneo del anillo lejano. Aquí se espeja el streaming
 *    (LOAD 3 / KEEP 4 / MAX_BUILDS 4, indexado por especie en orden de inserción) y se cuenta, por
 *    evento de rebuild: cuántas instancias VISIBLES-DISOLVIÉNDOSE (0.02<vis<0.98) cambian de índice.
 *
 * Ejecutar: pnpm exec tsx apps/game-client/sim/sim-render-occlusion-dither.ts
 */

import { CHUNK_SIZE, surfaceHeightAt } from '@polyheim/terrain';
import { placeScatterInto, type ScatterItem } from '../src/world/chunks/scatterPlacement';

// ---------- Constantes espejo (rutas citadas) ----------
const SEED = 1337; // DEFAULT_WORLD_SEED (packages/shared/src/net/constants.ts:54)
// Player.tsx
const CAM_DIST = 7.5; // Player.tsx:41
const FOLLOW_LAMBDA = 14; // Player.tsx:45
const ELEV_DEFAULT = 0.42; // Player.tsx:84
const WALK_SPEED = 4.4;
const SPRINT_SPEED = 7.04;
// occlusionNode.ts
const OCCLUDER_ALPHA = 0.18; // :18
const NEAR_EXCLUDE_M = 0.9; // :20
const RING_FEATHER = 0.3; // :22
// ScatterManager.ts
const LOAD_RADIUS = 3; // :25
const KEEP_RADIUS = 4; // :26
const MAX_BUILDS_PER_UPDATE = 4; // :30
// scatterMaterial fade
const FADE_START = 120; // ScatterManager.ts:28
const FADE_END = 165; // ScatterManager.ts:29
// canopyRadius por especie (scatterSpecies.ts; solo FOLIAGE ocluye/dithera; rocas no)
const CANOPY: Record<string, number> = { pino: 0.9, roble: 1.1, abedul: 0.62, acacia: 1.55 };
const FOLIAGE = new Set(Object.keys(CANOPY));

const FPS = 60;
const DT = 1 / FPS;

// ---------- utilidades ----------
const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/** Fórmula EXACTA de occlusionFactor (occlusionNode.ts:37-59), en XZ. */
function occlusionFactor(
  camX: number, camZ: number,
  avaX: number, avaZ: number,
  treeX: number, treeZ: number,
  canopyRadius: number,
): number {
  const caX = avaX - camX, caZ = avaZ - camZ;
  const caLen2 = Math.max(caX * caX + caZ * caZ, 1e-6);
  const coX = treeX - camX, coZ = treeZ - camZ;
  const tRaw = (coX * caX + coZ * caZ) / caLen2;
  const closestX = camX + caX * tRaw, closestZ = camZ + caZ * tRaw;
  const dpx = treeX - closestX, dpz = treeZ - closestZ;
  const perp = Math.hypot(dpx, dpz);
  const radius = canopyRadius + RING_FEATHER;
  const ring = 1 - smoothstep(radius - RING_FEATHER, radius, perp);
  const inFront = smoothstep(0, 0.05, tRaw);
  const beforeAvatar = 1 - smoothstep(0.98, 1, tRaw);
  const distFromAvatar = (1 - tRaw) * Math.sqrt(caLen2);
  const nearGate = smoothstep(NEAR_EXCLUDE_M, NEAR_EXCLUDE_M + 0.15, distFromAvatar);
  return clamp01(ring * inFront * beforeAvatar * nearGate);
}

/** vis del fade DH (scatterMaterial.ts distanceVis): 1 cerca → 0 en FADE_END (distancia 3D a cámara). */
function distanceVis(ox: number, oy: number, oz: number, cx: number, cy: number, cz: number): number {
  const d = Math.hypot(ox - cx, oy - cy, oz - cz);
  return 1 - smoothstep(FADE_START, FADE_END, d);
}

// cache de chunks sembrados
const chunkCache = new Map<string, ScatterItem[]>();
function chunkItems(cx: number, cz: number): ScatterItem[] {
  const k = `${cx},${cz}`;
  let it = chunkCache.get(k);
  if (!it) {
    it = [];
    placeScatterInto(it, SEED, cx, cz);
    it = it.slice(); // placeScatterInto escribe in-place sobre out; copiamos para cachear
    chunkCache.set(k, it);
  }
  return it;
}

// ---------- Rig de cámara (Player.tsx:340-374, sin oclusión de cámara) ----------
type Rig = { px: number; pz: number; pivX: number; pivZ: number };
function stepRig(r: Rig, vx: number, vz: number, yaw: number): {
  avaX: number; avaZ: number; camX: number; camY: number; camZ: number;
} {
  r.px += vx * DT;
  r.pz += vz * DT;
  const a = 1 - Math.exp(-FOLLOW_LAMBDA * DT);
  r.pivX += (r.px - r.pivX) * a;
  r.pivZ += (r.pz - r.pivZ) * a;
  const horiz = Math.cos(ELEV_DEFAULT) * CAM_DIST;
  const gy = surfaceHeightAt(SEED, r.px, r.pz);
  // camera = pivot + offset (Player.tsx: lookAt+camRay*rayLen ≡ pivot+offset cuando no hay oclusión)
  const camX = r.pivX + Math.sin(yaw) * horiz;
  const camZ = r.pivZ + Math.cos(yaw) * horiz;
  const camY = gy + Math.sin(ELEV_DEFAULT) * CAM_DIST + 1.0;
  return { avaX: r.px, avaZ: r.pz, camX, camY, camZ };
}

// ---------- Búsqueda de un tramo de bosque denso para caminar ----------
function forestRow(): { z0: number; x0: number } {
  let best = { z0: 32, x0: 640, score: -1 };
  for (let rz = -20; rz <= 20; rz += 2) {
    for (let rx0 = 8; rx0 <= 60; rx0 += 4) {
      let n = 0;
      for (let c = 0; c < 16; c++) n += chunkItems(rx0 + c, rz).filter((i) => FOLIAGE.has(i.species)).length;
      if (n > best.score) best = { z0: rz * CHUNK_SIZE + 32, x0: rx0 * CHUNK_SIZE, score: n };
    }
  }
  console.log(`[setup] tramo elegido: x0=${best.x0} z=${best.z0} (${best.score} árboles en 16 chunks = ${(best.score / 16).toFixed(1)}/chunk)`);
  return best;
}

// =====================================================================================
// PARTE 1 — episodios de oclusión (pop a alpha 0.18) caminando
// =====================================================================================
type Episode = { peak: number; frames: number; onsetFrames: number };
function runOcclusionWalk(label: string, speed: number, moveOffYawRad: number, meters: number, z0: number, x0: number): void {
  // yaw fijo (mirada adelante +X); velocidad girada moveOffYawRad respecto de la vista (strafe diagonal).
  const yaw = -Math.PI / 2; // fwd=(1,0,0) → camina +X (Player.tsx:203)
  const vx = Math.cos(moveOffYawRad) * speed;
  const vz = Math.sin(moveOffYawRad) * speed;
  const rig: Rig = { px: x0, pz: z0, pivX: x0 - 1, pivZ: z0 };
  const frames = Math.ceil((meters / speed) * FPS);

  const active = new Map<string, { occ: number; frames: number; peak: number; onsetDone: boolean; onsetFrames: number; sub005: boolean }>();
  const episodes: Episode[] = [];

  for (let f = 0; f < frames; f++) {
    const { avaX, avaZ, camX, camZ } = stepRig(rig, vx, vz, yaw);
    const pcx = Math.floor(avaX / CHUNK_SIZE), pcz = Math.floor(avaZ / CHUNK_SIZE);
    const seen = new Set<string>();
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      for (const it of chunkItems(pcx + dx, pcz + dz)) {
        if (!FOLIAGE.has(it.species)) continue;
        const occ = occlusionFactor(camX, camZ, avaX, avaZ, it.x, it.z, CANOPY[it.species]!);
        const key = `${it.x.toFixed(2)},${it.z.toFixed(2)}`;
        if (occ > 0.01) {
          seen.add(key);
          let st = active.get(key);
          if (!st) { st = { occ: 0, frames: 0, peak: 0, onsetDone: false, onsetFrames: 0, sub005: true }; active.set(key, st); }
          st.occ = occ;
          st.frames++;
          st.peak = Math.max(st.peak, occ);
          if (!st.onsetDone) {
            if (occ >= 0.5) st.onsetDone = true;
            else st.onsetFrames++;
          }
        }
      }
    }
    // cerrar episodios de árboles que salieron del corredor
    for (const [key, st] of active) {
      if (!seen.has(key)) {
        if (st.peak >= 0.5) episodes.push({ peak: st.peak, frames: st.frames, onsetFrames: st.onsetFrames });
        active.delete(key);
      }
    }
  }

  const per100 = episodes.length / (meters / 100);
  const med = (arr: number[]): number => arr.length ? arr.sort((a, b) => a - b)[Math.floor(arr.length / 2)]! : 0;
  const durs = episodes.map((e) => e.frames);
  const onsets = episodes.map((e) => e.onsetFrames);
  const deep = episodes.filter((e) => e.peak > 0.95).length;
  console.log(`\n[P1 ${label}] ${meters} m @ ${speed} m/s (${frames} frames)`);
  console.log(`  episodios con occ≥0.5 (alpha≤0.59): ${episodes.length}  (${per100.toFixed(2)} por 100 m)`);
  console.log(`  · a fondo (occ>0.95 → alpha≈${OCCLUDER_ALPHA}): ${deep}`);
  console.log(`  · duración mediana del episodio: ${med(durs)} frames (${(med(durs) / FPS * 1000).toFixed(0)} ms)`);
  console.log(`  · RAMPA de entrada mediana (occ 0→0.5): ${med(onsets)} frames (${(med(onsets) / FPS * 1000).toFixed(0)} ms)  ← si ≤3 frames es un POP, no un fade`);
}

// =====================================================================================
// PARTE 2 — re-roll del dither por cambio de instanceIndex en rebuild (espejo del streaming)
// =====================================================================================
function runDitherWalk(label: string, speed: number, meters: number, z0: number, x0: number): void {
  const yaw = -Math.PI / 2;
  const rig: Rig = { px: x0, pz: z0, pivX: x0 - 1, pivZ: z0 };
  const frames = Math.ceil((meters / speed) * FPS);

  // espejo del tileCache de ScatterManager (Map = orden de inserción) — clave: streaming con pos de CÁMARA
  const tileCache = new Map<string, ScatterItem[]>();
  // índice previo por árbol (clave estable) POR ESPECIE (pools separados: n[pi], ScatterManager.ts:174-205)
  let prevIndex = new Map<string, number>();

  let rebuilds = 0, rebuildsWithEvict = 0, walkFrames = 0;
  let rerollEventsVisible = 0, totalVisibleRerolled = 0, maxVisibleRerolled = 0;
  const visibleRingSizes: number[] = [];

  const update = (camX: number, camY: number, camZ: number): void => {
    const pcx = Math.floor(camX / CHUNK_SIZE), pcz = Math.floor(camZ / CHUNK_SIZE);
    let dirty = false, evicted = false;
    for (const key of tileCache.keys()) {
      const c = key.indexOf(',');
      const cx = Number(key.slice(0, c)), cz = Number(key.slice(c + 1));
      if (Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz)) > KEEP_RADIUS) { tileCache.delete(key); dirty = true; evicted = true; }
    }
    const pending: { key: string; cx: number; cz: number; dist: number }[] = [];
    for (let dz = -LOAD_RADIUS; dz <= LOAD_RADIUS; dz++) for (let dx = -LOAD_RADIUS; dx <= LOAD_RADIUS; dx++) {
      const cx = pcx + dx, cz = pcz + dz, key = `${cx},${cz}`;
      if (!tileCache.has(key)) pending.push({ key, cx, cz, dist: Math.hypot((cx + 0.5) * CHUNK_SIZE - camX, (cz + 0.5) * CHUNK_SIZE - camZ) });
    }
    pending.sort((a, b) => a.dist - b.dist);
    for (let i = 0; i < pending.length && i < MAX_BUILDS_PER_UPDATE; i++) {
      const p = pending[i]!;
      tileCache.set(p.key, chunkItems(p.cx, p.cz));
      dirty = true;
    }
    if (!dirty) return;

    rebuilds++;
    if (evicted) rebuildsWithEvict++;
    // re-empaquetado por especie en orden de iteración (rebuild(), ScatterManager.ts:169-205)
    const counters = new Map<string, number>();
    const nextIndex = new Map<string, number>();
    let visibleRerolled = 0, visibleRing = 0;
    for (const items of tileCache.values()) {
      for (const it of items) {
        if (!FOLIAGE.has(it.species)) continue; // solo foliage tiene alphaTestNode=ditherHash
        const i = counters.get(it.species) ?? 0;
        counters.set(it.species, i + 1);
        const key = `${it.species}:${it.x.toFixed(2)},${it.z.toFixed(2)}`;
        nextIndex.set(key, i);
        const vis = distanceVis(it.x, it.y, it.z, camX, camY, camZ);
        const dissolving = vis > 0.02 && vis < 0.98; // opacidad<1 → el dither ES visible en pantalla
        if (dissolving) {
          visibleRing++;
          const prev = prevIndex.get(key);
          if (prev !== undefined && prev !== i) visibleRerolled++;
        }
      }
    }
    if (walkFrames > FPS * 3) { // ignora el warm-up
      visibleRingSizes.push(visibleRing);
      if (visibleRerolled > 0) {
        rerollEventsVisible++;
        totalVisibleRerolled += visibleRerolled;
        maxVisibleRerolled = Math.max(maxVisibleRerolled, visibleRerolled);
      }
    }
    prevIndex = nextIndex;
  };

  // warm-up: deja que el streaming llene el LOAD window antes de contar (como al aparecer en el mundo)
  for (let f = 0; f < FPS * 3; f++) {
    const { camX, camY, camZ } = stepRig(rig, 0, 0, yaw);
    update(camX, camY, camZ);
    walkFrames++;
  }
  for (let f = 0; f < frames; f++) {
    const { camX, camY, camZ } = stepRig(rig, speed, 0, yaw);
    update(camX, camY, camZ);
    walkFrames++;
  }

  const km = meters / 1000;
  const avgRing = visibleRingSizes.length ? visibleRingSizes.reduce((a, b) => a + b, 0) / visibleRingSizes.length : 0;
  console.log(`\n[P2 ${label}] ${meters} m @ ${speed} m/s — rebuilds: ${rebuilds} (${rebuildsWithEvict} con evicción)`);
  console.log(`  anillo visible disolviéndose (0.02<vis<0.98): ~${avgRing.toFixed(0)} árboles en promedio`);
  console.log(`  EVENTOS de re-roll con árboles visibles afectados: ${rerollEventsVisible} (${(rerollEventsVisible / km).toFixed(1)} por km; 1 evento = 1 frame de parpadeo del anillo)`);
  console.log(`  árboles visibles re-rolleados: media ${(rerollEventsVisible ? totalVisibleRerolled / rerollEventsVisible : 0).toFixed(0)} / evento, máx ${maxVisibleRerolled}`);
}

// =====================================================================================
const { z0, x0 } = forestRow();
runOcclusionWalk('caminar recto', WALK_SPEED, 0, 1000, z0, x0);
runOcclusionWalk('sprint recto', SPRINT_SPEED, 0, 1000, z0, x0);
runOcclusionWalk('sprint diagonal (f+r, vista fija)', SPRINT_SPEED, Math.PI / 4, 1000, z0, x0);
runDitherWalk('caminar recto', WALK_SPEED, 2000, z0, x0);
runDitherWalk('sprint recto', SPRINT_SPEED, 2000, z0, x0);
