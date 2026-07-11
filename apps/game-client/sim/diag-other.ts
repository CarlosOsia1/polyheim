/**
 * diag-other.ts — DIAGNÓSTICO 2: ¿hay OTRAS causas del parpadeo de árboles LEJOS del origen, además del
 * dither fp32 ya confirmado? Simulación headless con piezas PURAS (scatterPlacement, terrain) y emulación
 * fp32 con Math.fround. NO modifica fuentes. Correr:
 *   pnpm exec tsx apps/game-client/sim/diag-other.ts
 *
 * Constantes espejo (rutas):
 *  - WorldCanvas.tsx:65  camera { fov:50, near:0.1, far:12288, } (1080p ref)
 *  - ScatterManager.ts   LOAD_RADIUS 3 · KEEP_RADIUS 4 · CAPACITY 4096 · MAX_BUILDS 4 · FADE 120..165
 *  - scatterMaterial.ts  positionNode = positionLocal.add(sway).mul(vis); vis=1-smoothstep(120,165,distCam)
 *                        alphaTestNode = ditherHash(positionLocal.add(instOrigin))  [phase 'origin']
 *  - occlusionNode.ts    ditherHash(hp): hxy=fract(sin(hp.x*17+hp.y*0.1)*1e4*(|sin(hp.y*13+hp.x)|+0.1));
 *                        return fract(sin(hxy*17+hp.z*0.1)*1e4*(|sin(hp.z*13+hxy)|+0.1))
 */

import * as THREE from 'three';
import { CHUNK_SIZE, surfaceHeightAt } from '@polyheim/terrain';
import { placeScatterInto, type ScatterItem } from '../src/world/chunks/scatterPlacement';

const f = Math.fround;
const SEED = 1337; // DEFAULT_WORLD_SEED
const FPS = 60;
const DT = 1 / FPS;
const WALK = 4.4;
const SPRINT = 7.04;

// Camara (WorldCanvas.tsx)
const FOV = 50;
const NEAR = 0.1;
const FAR = 12288;
const SCREEN_H = 1080;
const FOCAL_PX = SCREEN_H / 2 / Math.tan((FOV * Math.PI) / 360); // px por rad-ish (perspectiva)

// ScatterManager
const LOAD_RADIUS = 3;
const KEEP_RADIUS = 4;
const CAPACITY = 4096;
const MAX_BUILDS = 4;
const FADE_START = 120;
const FADE_END = 165;

// Player rig (Player.tsx aprox)
const CAM_DIST = 7.5;
const ELEV = 0.42;

const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const visOf = (dist: number): number => 1 - smoothstep(FADE_START, FADE_END, dist);

// ---- emulacion fp32 de mat4(col-major three) * vec4, redondeando cada op ----
function m4v_fp32(e: Float32Array, x: number, y: number, z: number, w: number): [number, number, number, number] {
  x = f(x);
  y = f(y);
  z = f(z);
  w = f(w);
  const rx = f(f(f(f(e[0]! * x) + f(e[4]! * y)) + f(e[8]! * z)) + f(e[12]! * w));
  const ry = f(f(f(f(e[1]! * x) + f(e[5]! * y)) + f(e[9]! * z)) + f(e[13]! * w));
  const rz = f(f(f(f(e[2]! * x) + f(e[6]! * y)) + f(e[10]! * z)) + f(e[14]! * w));
  const rw = f(f(f(f(e[3]! * x) + f(e[7]! * y)) + f(e[11]! * z)) + f(e[15]! * w));
  return [rx, ry, rz, rw];
}
// fp64 exacto
function m4v_fp64(e: ArrayLike<number>, x: number, y: number, z: number, w: number): [number, number, number, number] {
  return [
    e[0]! * x + e[4]! * y + e[8]! * z + e[12]! * w,
    e[1]! * x + e[5]! * y + e[9]! * z + e[13]! * w,
    e[2]! * x + e[6]! * y + e[10]! * z + e[14]! * w,
    e[3]! * x + e[7]! * y + e[11]! * z + e[15]! * w,
  ];
}
const toF32 = (e: ArrayLike<number>): Float32Array => {
  const o = new Float32Array(16);
  for (let i = 0; i < 16; i++) o[i] = f(e[i]!);
  return o;
};

// ------------------------------------------------------------------------------------------------
// PARTE A — JITTER DE VERTICE fp32 en InstancedMesh lejos del origen.
// three sube modelViewMatrix (=viewMatrix aqui, mesh en identidad) en fp32 y la instanceMatrix en fp32;
// el shader hace viewPos = MV_fp32 * (instMat_fp32 * local). Lejos del origen ambas traslaciones son de
// miles → cancelacion catastrofica. Medimos el JITTER frame-a-frame (el error CONSTANTE es invisible;
// solo su VARIACION al caminar se ve) en px de pantalla (lateral) y en LSB del depth (z-fighting).
// ------------------------------------------------------------------------------------------------
function partA(worldBase: number, label: string): void {
  // avatar camina +Z desde (worldBase, worldBase); un arbol fijo ~140 m adelante (banda de fade)
  const treeX = worldBase + 0.37;
  const treeZ0 = worldBase + 140;
  const treeY = 0;
  const rotY = 1.234;
  const scale = 1.2;
  // instanceMatrix (fp64) y su copia fp32 (atributo subido)
  const instM = new THREE.Matrix4().compose(
    new THREE.Vector3(treeX, treeY, treeZ0),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY),
    new THREE.Vector3(scale, scale, scale),
  );
  const instF = toF32(instM.elements);

  // vertices locales representativos del arbol (base tronco, copa alta, hoja lateral)
  const verts: [string, number, number, number][] = [
    ['base-tronco', 0, 0, 0],
    ['copa-alta', 0, 3.05, 0],
    ['hoja-lateral', 0.9, 1.8, 0.0],
  ];

  const cam = new THREE.PerspectiveCamera(FOV, 16 / 9, NEAR, FAR);
  const proj = cam.projectionMatrix; // near/far fp64
  const projF = toF32(proj.elements);

  let avZ = worldBase; // avatar Z
  let prevErr: Record<string, [number, number, number]> = {};
  const maxLatPx: Record<string, number> = {};
  const maxDepthLSB: Record<string, number> = {};
  const maxErrAbs: Record<string, number> = {};
  const N = 240;
  for (let i = 0; i < N; i++) {
    avZ += WALK * DT; // caminando 4.4 m/s
    const avX = worldBase;
    const avY = surfaceHeightAt(SEED, avX, avZ);
    // camara 3ra persona detras (−Z) y arriba
    cam.position.set(avX, avY + CAM_DIST * Math.sin(ELEV) + 1.5, avZ - CAM_DIST * Math.cos(ELEV));
    cam.up.set(0, 1, 0);
    cam.lookAt(avX, avY + 1.5, avZ + 2);
    cam.updateMatrixWorld(true);
    const view = cam.matrixWorldInverse; // fp64
    const viewF = toF32(view.elements);

    for (const [name, lx, ly, lz] of verts) {
      // fp32: viewPos = MV32 * (instM32 * local)
      const w32 = m4v_fp32(instF, lx, ly, lz, 1);
      const v32 = m4v_fp32(viewF, w32[0], w32[1], w32[2], 1);
      const c32 = m4v_fp32(projF, v32[0], v32[1], v32[2], 1);
      // fp64: exacto
      const w64 = m4v_fp64(instM.elements, lx, ly, lz, 1);
      const v64 = m4v_fp64(view.elements, w64[0], w64[1], w64[2], 1);
      const c64 = m4v_fp64(proj.elements, v64[0], v64[1], v64[2], 1);

      // error en view-space
      const eV: [number, number, number] = [v32[0] - v64[0], v32[1] - v64[1], v32[2] - v64[2]];
      const zView = Math.abs(v64[2]) || 1e-6;
      maxErrAbs[name] = Math.max(maxErrAbs[name] ?? 0, Math.hypot(eV[0], eV[1], eV[2]));

      // jitter = cambio frame-a-frame del error (lo constante no se ve)
      const pe = prevErr[name];
      if (pe) {
        const dLat = Math.hypot(eV[0] - pe[0], eV[1] - pe[1]); // lateral (x,y view)
        const latPx = (dLat / zView) * FOCAL_PX;
        maxLatPx[name] = Math.max(maxLatPx[name] ?? 0, latPx);
        // depth: NDC z fp32 vs fp64 → LSB de un depth de 24 bits
        const ndc32 = c32[2] / c32[3];
        const ndc64 = c64[2] / c64[3];
        const dDepth = Math.abs(ndc32 - ndc64); // ya incluye error constante+jitter; tomamos magnitud
        maxDepthLSB[name] = Math.max(maxDepthLSB[name] ?? 0, dDepth * (1 << 24));
      }
      prevErr[name] = eV;
    }
  }

  console.log(`\n[A] JITTER fp32 de vertice · ${label} (avatar~${worldBase} m, arbol a 140 m, caminando 4.4 m/s, ${N} frames)`);
  console.log(`    FOCAL=${FOCAL_PX.toFixed(0)} px @${SCREEN_H}p, FOV ${FOV}°`);
  for (const [name] of verts) {
    console.log(
      `    ${name.padEnd(13)} err|view| max ${( (maxErrAbs[name] ?? 0) * 1000).toFixed(3)} mm · JITTER lateral max ${(maxLatPx[name] ?? 0).toFixed(5)} px/frame · depthΔ max ${(maxDepthLSB[name] ?? 0).toFixed(1)} LSB(24b)`,
    );
  }
}

// ------------------------------------------------------------------------------------------------
// Anclaje DITHER: sensibilidad del hash a 1 ulp fp32 de hp.x, a varias X de mundo (reconfirma al ingeniero).
// ------------------------------------------------------------------------------------------------
function ditherHash(hx: number, hy: number, hz: number): number {
  const fract = (v: number) => v - Math.floor(v);
  const hxy = fract(Math.sin(hx * 17 + hy * 0.1) * 1e4 * (Math.abs(Math.sin(hy * 13 + hx)) + 0.1));
  return fract(Math.sin(hxy * 17 + hz * 0.1) * 1e4 * (Math.abs(Math.sin(hz * 13 + hxy)) + 0.1));
}
// nextafter fp32 exacto (siguiente representable por encima)
const _fa = new Float32Array(1);
const _ia = new Int32Array(_fa.buffer);
function nextUpF32(x: number): number {
  _fa[0] = x;
  if (x >= 0) _ia[0]! += 1;
  else _ia[0]! -= 1;
  return _fa[0]!;
}
function ditherAnchor(): void {
  console.log(`\n[ANCLA] Dither fp32: correlacion del grano entre valores fp32 ADYACENTES de hp.x (hp = positionLocal + instOrigin)`);
  console.log(`        mean|Δhash| entre fp32 consecutivos: ~0.333 = ruido blanco (HIERVE) · <<0.333 = correlacionado (grano ESTABLE)`);
  const hy = 1.83,
    hz = 0.4;
  const K = 2000;
  for (const X of [3, 140, 512, 4096, 8192]) {
    const base = f(X + 0.9); // hoja lateral
    let x = base;
    let s = 0;
    for (let k = 0; k < K; k++) {
      const xn = nextUpF32(x);
      s += Math.abs(ditherHash(xn, hy, hz) - ditherHash(x, hy, hz));
      x = xn;
    }
    const ulp = nextUpF32(base) - base;
    console.log(
      `    worldX=${String(X).padEnd(6)} ulp=${ulp.toExponential(2)} m · mean|Δhash| entre fp32 vecinos = ${(s / K).toFixed(3)}`,
    );
  }
  // longitud de decorrelacion L: δ donde hash(x) y hash(x+δ) se vuelven ~independientes (cerca del origen)
  let L = 0;
  {
    const hx0 = 3.9;
    for (let e = -8; e <= -2; e++) {
      const dlt = 10 ** e;
      let s = 0;
      const M = 400;
      for (let k = 0; k < M; k++) {
        const x = hx0 + (k / M) * 0.01;
        s += Math.abs(ditherHash(x + dlt, hy, hz) - ditherHash(x, hy, hz));
      }
      if (s / M > 0.3) {
        L = dlt;
        break;
      }
    }
  }
  console.log(`    longitud de decorrelacion del hash ≈ ${L.toExponential(1)} m (δ que ya descorrelaciona).`);
  console.log(`    CLAVE: cerca ulp(3 m)=3.6e-7 m << L → grano correlacionado (pintado en la superficie, no hierve).`);
  console.log(`           lejos ulp(4096 m)=4.9e-4 m >> L → cada paso fp32 de hp es ruido blanco → el grano HIERVE al caminar.`);
}

// ------------------------------------------------------------------------------------------------
// PARTE B — REBUILD RESIDUAL: al cruzar chunk, rebuild() re-empaqueta pools en orden de inserción del Map.
// El dither ya NO usa indice (RD-1). ¿Cambia algo VISIBLE? Medimos: (1) overflow por especie (>CAPACITY),
// (2) si un arbol VISIBLE (vis>0.02) cambia de slot y si por overflow cae fuera del set dibujado.
// El color/matriz se re-hornean del MISMO (dL,dC,dH, x,y,z) → identicos bit a bit salvo reordenacion.
// ------------------------------------------------------------------------------------------------
type Item = ScatterItem & { cx: number; cz: number };

function placeChunk(cx: number, cz: number): Item[] {
  const out: ScatterItem[] = [];
  placeScatterInto(out, SEED, cx, cz);
  return out.map((it) => ({ ...it, cx, cz }));
}

function partB(startChunk: number, label: string): void {
  // tileCache = Map<key, items> con orden de INSERCION (como JS Map). Emulamos update() exacto.
  const tileCache = new Map<string, Item[]>();
  const keyOf = (cx: number, cz: number) => `${cx},${cz}`;

  let maxCountPerSpecies = new Map<string, number>();
  let overflowEvents = 0;
  let visibleSlotChanges = 0;
  let visibleCulled = 0;
  let visibleInspected = 0;
  let rebuilds = 0;
  let maxCacheChunks = 0;

  // estado previo del empaquetado: species → (globalTreeId → slot) y set dibujado
  const treeId = (it: Item) => `${it.cx},${it.cz}|${it.x.toFixed(3)},${it.z.toFixed(3)}`;
  let prevPack: Map<string, Map<string, { slot: number; drawn: boolean }>> | null = null;

  // empaqueta como rebuild(): recorre tileCache en orden, asigna slot por especie, cap CAPACITY
  function pack(): Map<string, Map<string, { slot: number; drawn: boolean }>> {
    const counts = new Map<string, number>();
    const map = new Map<string, Map<string, { slot: number; drawn: boolean }>>();
    for (const items of tileCache.values()) {
      for (const it of items) {
        const sp = it.species;
        const c = counts.get(sp) ?? 0;
        let per = map.get(sp);
        if (!per) {
          per = new Map();
          map.set(sp, per);
        }
        const drawn = c < CAPACITY;
        per.set(treeId(it), { slot: c, drawn });
        counts.set(sp, c + 1);
      }
    }
    for (const [sp, c] of counts) {
      maxCountPerSpecies.set(sp, Math.max(maxCountPerSpecies.get(sp) ?? 0, c));
      if (c > CAPACITY) overflowEvents++;
    }
    return map;
  }

  // camina en +X a lo largo de varios chunks; en cada update aplica LOAD/KEEP/MAX_BUILDS y rebuild si dirty
  const cz0 = startChunk;
  let px = startChunk * CHUNK_SIZE + 1;
  const pz = cz0 * CHUNK_SIZE + 32;
  const metersTotal = 64 * 12; // cruza ~12 chunks
  const steps = Math.ceil(metersTotal / (SPRINT * DT));

  // camara detras del avatar para vis: dist arbol→camara
  function frameVisibleTrees(): Item[] {
    const camX = px - CAM_DIST * Math.cos(ELEV);
    const camZ = pz;
    const camY = CAM_DIST * Math.sin(ELEV) + 1.5;
    const out: Item[] = [];
    for (const items of tileCache.values()) {
      for (const it of items) {
        const d = Math.hypot(it.x - camX, it.z - camZ, it.y - camY);
        if (visOf(d) > 0.02) out.push(it);
      }
    }
    return out;
  }

  for (let s = 0; s <= steps; s++) {
    px += SPRINT * DT;
    const pcx = Math.floor(px / CHUNK_SIZE);
    const pcz = Math.floor(pz / CHUNK_SIZE);
    let dirty = false;

    // evict > KEEP
    for (const key of [...tileCache.keys()]) {
      const [cx, cz] = key.split(',').map(Number) as [number, number];
      if (Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz)) > KEEP_RADIUS) {
        tileCache.delete(key);
        dirty = true;
      }
    }
    // load <= LOAD, throttle MAX_BUILDS, nearest-first
    const pending: { cx: number; cz: number; key: string; dist: number }[] = [];
    for (let dz = -LOAD_RADIUS; dz <= LOAD_RADIUS; dz++) {
      for (let dx = -LOAD_RADIUS; dx <= LOAD_RADIUS; dx++) {
        const cx = pcx + dx;
        const cz = pcz + dz;
        const key = keyOf(cx, cz);
        if (tileCache.has(key)) continue;
        pending.push({ cx, cz, key, dist: Math.hypot((cx + 0.5) * CHUNK_SIZE - px, (cz + 0.5) * CHUNK_SIZE - pz) });
      }
    }
    pending.sort((a, b) => a.dist - b.dist);
    for (let i = 0; i < pending.length && i < MAX_BUILDS; i++) {
      const p = pending[i]!;
      tileCache.set(p.key, placeChunk(p.cx, p.cz));
      dirty = true;
    }

    maxCacheChunks = Math.max(maxCacheChunks, tileCache.size);

    if (dirty) {
      // arboles visibles ANTES del rebuild (con el pack previo)
      const visBefore = frameVisibleTrees();
      const newPack = pack();
      rebuilds++;
      if (prevPack) {
        for (const it of visBefore) {
          const sp = it.species;
          const id = treeId(it);
          const before = prevPack.get(sp)?.get(id);
          const after = newPack.get(sp)?.get(id);
          if (before && after) {
            visibleInspected++;
            if (before.slot !== after.slot) visibleSlotChanges++;
            if (before.drawn && !after.drawn) visibleCulled++;
            if (!before.drawn && after.drawn) visibleCulled++; // flip en cualquier sentido
          }
        }
      }
      prevPack = newPack;
    }
  }

  console.log(`\n[B] REBUILD residual · ${label} (sprint ${SPRINT} m/s, ${(metersTotal).toFixed(0)} m, ${rebuilds} rebuilds)`);
  console.log(`    cache máx ${maxCacheChunks} chunks · overflow-events(>${CAPACITY}) ${overflowEvents}`);
  const sc = [...maxCountPerSpecies.entries()].map(([k, v]) => `${k}:${v}`).join(' ');
  console.log(`    conteo máx por especie: ${sc}`);
  console.log(
    `    arboles VISIBLES inspeccionados ${visibleInspected} · cambian de SLOT ${visibleSlotChanges} · flip DIBUJADO (culled/uncull) ${visibleCulled}`,
  );
  console.log(`    (slot cambia pero color+matriz se re-hornean identicos → cambio de slot = INVISIBLE salvo flip de dibujado)`);
}

// ------------------------------------------------------------------------------------------------
// PARTE C — FADE por ENCOGIMIENTO: positionNode = positionLocal.mul(vis), vis=1-smoothstep(120,165,dCam).
// ¿Suave? ¿el arbol se hunde en el suelo? Medimos Δvis/frame (walk/sprint) y la trayectoria de la copa.
// ------------------------------------------------------------------------------------------------
function partC(): void {
  console.log(`\n[C] FADE por encogimiento (positionLocal.mul(vis))`);
  const dv = 1.5 / (FADE_END - FADE_START); // derivada máx de smoothstep en el medio (por metro)
  for (const [name, speed] of [
    ['walk 4.4', WALK],
    ['sprint 7.04', SPRINT],
  ] as const) {
    const perFrame = speed * DT * dv; // Δvis/frame en el punto más empinado
    console.log(`    ${name.padEnd(12)} máx Δvis/frame ≈ ${(perFrame * 100).toFixed(2)}% (banda ${FADE_START}-${FADE_END} m dura ${((FADE_END - FADE_START) / (speed * DT)).toFixed(0)} frames)`);
  }
  // trayectoria de la copa: y_local=3.05 → y_world = treeY + 3.05*vis. base y_local=0 → y_world=treeY (nunca baja).
  console.log(`    copa: y_world = y_base + y_local·vis ; base (y_local=0) FIJA en el suelo → el arbol se ENCOGE hacia su pie, NO se hunde.`);
  console.log(`    en dist: vis(120)=${visOf(120).toFixed(3)} vis(140)=${visOf(140).toFixed(3)} vis(165)=${visOf(165).toFixed(3)} → C1 (smoothstep), sin salto.`);
}

// ------------------------------------------------------------------------------------------------
// PARTE D — POP-IN en la FRONTERA DE CARGA: LOAD_RADIUS=3 (192 m) vs FADE_END=165 m. Un chunk recien
// cargado, ¿trae arboles ya VISIBLES (vis>0.02) por estar dentro de la banda de fade al cargar? (throttle
// MAX_BUILDS puede retrasar la carga → el chunk queda mas cerca al cargar). Independiente del origen.
// ------------------------------------------------------------------------------------------------
function partD(startChunk: number, speed: number, label: string): void {
  const tileCache = new Map<string, Item[]>();
  const keyOf = (cx: number, cz: number) => `${cx},${cz}`;
  const cz0 = startChunk;
  let px = startChunk * CHUNK_SIZE + 1;
  const pz = cz0 * CHUNK_SIZE + 32;
  const metersTotal = 64 * 16;
  const steps = Math.ceil(metersTotal / (speed * DT));

  let popEvents = 0;
  let maxPopVis = 0;
  let minPopDist = Infinity;
  const popByVisBucket = { '0.02-0.1': 0, '0.1-0.3': 0, '0.3-0.6': 0, '>0.6': 0 } as Record<string, number>;

  for (let s = 0; s <= steps; s++) {
    px += speed * DT;
    const pcx = Math.floor(px / CHUNK_SIZE);
    const pcz = Math.floor(pz / CHUNK_SIZE);
    // evict
    for (const key of [...tileCache.keys()]) {
      const [cx, cz] = key.split(',').map(Number) as [number, number];
      if (Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz)) > KEEP_RADIUS) tileCache.delete(key);
    }
    const pending: { cx: number; cz: number; key: string; dist: number }[] = [];
    for (let dz = -LOAD_RADIUS; dz <= LOAD_RADIUS; dz++) {
      for (let dx = -LOAD_RADIUS; dx <= LOAD_RADIUS; dx++) {
        const cx = pcx + dx;
        const cz = pcz + dz;
        const key = keyOf(cx, cz);
        if (tileCache.has(key)) continue;
        pending.push({ cx, cz, key, dist: Math.hypot((cx + 0.5) * CHUNK_SIZE - px, (cz + 0.5) * CHUNK_SIZE - pz) });
      }
    }
    pending.sort((a, b) => a.dist - b.dist);
    // camara detras
    const camX = px - CAM_DIST * Math.cos(ELEV);
    const camZ = pz;
    const camY = CAM_DIST * Math.sin(ELEV) + 1.5;
    for (let i = 0; i < pending.length && i < MAX_BUILDS; i++) {
      const p = pending[i]!;
      const items = placeChunk(p.cx, p.cz);
      // ¿algun arbol de ESTE chunk aparece ya visible en el frame que carga?
      for (const it of items) {
        const d = Math.hypot(it.x - camX, it.z - camZ, it.y - camY);
        const v = visOf(d);
        if (v > 0.02) {
          popEvents++;
          maxPopVis = Math.max(maxPopVis, v);
          minPopDist = Math.min(minPopDist, d);
          if (v < 0.1) popByVisBucket['0.02-0.1']!++;
          else if (v < 0.3) popByVisBucket['0.1-0.3']!++;
          else if (v < 0.6) popByVisBucket['0.3-0.6']!++;
          else popByVisBucket['>0.6']!++;
        }
      }
      tileCache.set(p.key, items);
    }
  }

  console.log(`\n[D] POP-IN en frontera de carga · ${label} (${speed} m/s, ${metersTotal} m)`);
  console.log(`    LOAD_RADIUS=${LOAD_RADIUS} → ${LOAD_RADIUS * CHUNK_SIZE} m ; FADE_END=${FADE_END} m`);
  console.log(
    `    arboles que POPEAN visibles al cargar su chunk: ${popEvents} · vis máx ${maxPopVis.toFixed(3)} · dist mín ${minPopDist === Infinity ? '—' : minPopDist.toFixed(0) + ' m'}`,
  );
  console.log(`    por bucket de vis-al-aparecer: ${JSON.stringify(popByVisBucket)}`);
}

// ================================================================================================
console.log('==================== DIAGNOSTICO 2 · otras causas del parpadeo de arboles ====================');
partA(3, 'CERCA del origen (control)');
partA(4096, 'LEJOS del origen (4096 m)');
ditherAnchor();
partB(64, 'cerca'); // startChunk 64 → ~4096 m mundo tambien; densidad depende del bioma
partB(0, 'origen');
partC();
partD(0, WALK, 'walk cerca origen');
partD(0, SPRINT, 'sprint cerca origen');
partD(64, SPRINT, 'sprint lejos (chunk 64 ~4096 m)');
console.log('\n==================== FIN ====================');
