/**
 * Drenaje procedural POR PISO (S7, D116 / D124 — el «sistema difícil», agua P4a). Mapa GRUESO de flujo:
 * Priority-Flood (Barnes 2014) + acumulación de caudal (truco de mapgen4) sobre una rejilla gruesa
 * DETERMINISTA del dominio FINITO del piso. Es la capa PURA que alimentará `riverAt` (P4b) y el tallado de
 * cauce (P4c); AÚN no toca `waterLevelAt`/`surfaceHeightAt` (invisible: se verifica por golden/determinismo).
 *
 * ⭐ REENCUADRE D124 (investigación D114, verificada contra Barnes/mapgen4/Dwarf Fortress/TerraFirmaCraft):
 * el piso es FINITO (≤4 km, D44/D99), así que un flood ACOTADO a la rejilla del piso da acumulación de
 * caudal REAL (viable en mundos finitos: DF/mapgen4/Songs of Syx) — SIN el truco de partición-512m que solo
 * hace falta en mundos INFINITOS (Minecraft/TFC). Refina la letra de D116 («región 512 m»): el eje de acotado
 * es el PISO, no una rejilla de 512 m; misma familia (flood acotado, jamás global).
 *
 * DETERMINISMO BIT A BIT (la razón de cada decisión):
 *  · La altura se CUANTIZA a mm ENTERA (`Math.round(heightAt·1000)`) → el heap ordena por ENTEROS. Los floats
 *    en la cola de prioridad son la trampa clásica de desync cliente≠servidor (el pop diverge por el último bit).
 *  · Desempate por `hashNode` (reservado en `hash.ts` para EXACTAMENTE esto) + índice → ORDEN TOTAL: el pop del
 *    heap es único e idéntico en Node y navegador, sin depender del orden de inserción.
 *  · Vecindad D8 en orden FIJO y acumulación en orden FIJO (reversa del pop). Solo ops que dan igual C=S.
 * PURO: sin Three, sin red, sin `Math.random`, sin `Date.now` (guardia eslint del paquete). Cacheado por semilla.
 */

import { heightAt } from './height';
import { hashNode } from './noise/hash';
import { SUBSEED } from './config';

/** Dominio de hidrología: cuadrado centrado en el origen, [−HALF, +HALF] en X y Z (m) = el «piso» jugable. */
export const RIVER_DOMAIN_HALF = 1536;
/** Tamaño de celda de la rejilla gruesa de drenaje (m). 24 m → 128×128 celdas sobre el dominio de 3072 m. */
export const RIVER_CELL = 24;
/** Celdas por lado de la rejilla gruesa (entero por construcción: 2·HALF es múltiplo de CELL). */
export const RIVER_GRID = (2 * RIVER_DOMAIN_HALF) / RIVER_CELL;

/** Mapa de drenaje grueso del piso (una rejilla `n×n`). Índice de celda = `iz·n + ix`. */
export type DrainageMap = {
  /** Celdas por lado. */
  n: number;
  /** m por celda. */
  cell: number;
  /** Medio-extent del dominio (m): el centro de la celda (ix,iz) es `−half + (i+0.5)·cell`. */
  half: number;
  /** Altura NATURAL (`heightAt`) cuantizada a mm ENTERA por celda. */
  elev: Int32Array;
  /** Altura con depresiones RELLENAS al nivel de derrame (mm) — el «lago» de una cuenca cerrada. */
  filled: Int32Array;
  /** Índice de la celda AGUAS ABAJO (a la que drena); −1 = drena FUERA del dominio (celda de borde). */
  receptor: Int32Array;
  /** Caudal acumulado aguas arriba (lluvia = 1 por celda). Ancho de río ∝ √flow (Leopold-Maddock). */
  flow: Float64Array;
};

/** Centro de mundo (X o Z) de la columna/fila `i` de la rejilla gruesa. */
export function riverCellCenter(i: number): number {
  return -RIVER_DOMAIN_HALF + (i + 0.5) * RIVER_CELL;
}

// Vecindad D8 en ORDEN FIJO (determinista): NO, N, NE, O, E, SO, S, SE.
const DX8 = [-1, 0, 1, -1, 1, -1, 0, 1] as const;
const DZ8 = [-1, -1, -1, 0, 0, 1, 1, 1] as const;

/**
 * Computa el mapa de drenaje del piso (PURO, SIN caché). Priority-Flood D8 desde el borde hacia dentro
 * (rellena depresiones + fija dirección de flujo) y acumulación de caudal en reversa del orden de pop.
 */
export function computeDrainage(seed: number): DrainageMap {
  const n = RIVER_GRID;
  const cell = RIVER_CELL;
  const half = RIVER_DOMAIN_HALF;
  const size = n * n;
  const elev = new Int32Array(size);
  const filled = new Int32Array(size);
  const receptor = new Int32Array(size).fill(-1);
  const hnode = new Float64Array(size); // hashNode (u32) por celda → desempate del heap
  const visited = new Uint8Array(size);

  // Altura NATURAL cuantizada a mm ENTERA (heightAt, NO surfaceHeightAt: el drenaje precede al tallado).
  for (let iz = 0; iz < n; iz++) {
    const zc = riverCellCenter(iz);
    for (let ix = 0; ix < n; ix++) {
      const idx = iz * n + ix;
      const e = Math.round(heightAt(seed, riverCellCenter(ix), zc) * 1000) | 0;
      elev[idx] = e;
      filled[idx] = e;
      hnode[idx] = hashNode(seed ^ SUBSEED.river, ix, iz) >>> 0;
    }
  }

  // Min-heap de índices de celda; clave (filled, hnode, idx) → ORDEN TOTAL determinista (pop único C=S).
  const heap: number[] = [];
  const less = (a: number, b: number): boolean => {
    if (filled[a]! !== filled[b]!) return filled[a]! < filled[b]!;
    if (hnode[a]! !== hnode[b]!) return hnode[a]! < hnode[b]!;
    return a < b;
  };
  const push = (idx: number): void => {
    heap.push(idx);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!less(heap[i]!, heap[p]!)) break;
      const t = heap[i]!;
      heap[i] = heap[p]!;
      heap[p] = t;
      i = p;
    }
  };
  const pop = (): number => {
    const top = heap[0]!;
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      const len = heap.length;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < len && less(heap[l]!, heap[m]!)) m = l;
        if (r < len && less(heap[r]!, heap[m]!)) m = r;
        if (m === i) break;
        const t = heap[i]!;
        heap[i] = heap[m]!;
        heap[m] = t;
        i = m;
      }
    }
    return top;
  };

  // Siembra: TODAS las celdas de BORDE drenan fuera del dominio (receptor −1, ya inicializado). Corner-safe.
  for (let ix = 0; ix < n; ix++) {
    for (const iz of [0, n - 1]) {
      const idx = iz * n + ix;
      if (!visited[idx]) {
        visited[idx] = 1;
        push(idx);
      }
    }
  }
  for (let iz = 0; iz < n; iz++) {
    for (const ix of [0, n - 1]) {
      const idx = iz * n + ix;
      if (!visited[idx]) {
        visited[idx] = 1;
        push(idx);
      }
    }
  }

  // Priority-Flood D8: pop la celda más baja; cada vecino no visto drena hacia ella y se rellena al nivel
  // de derrame (max(elev, filled[c])). El orden de pop (bajo→alto) se guarda para la acumulación en reversa.
  const order = new Int32Array(size);
  let popCount = 0;
  while (heap.length > 0) {
    const c = pop();
    order[popCount++] = c;
    const cx = c % n;
    const cz = (c / n) | 0;
    const fc = filled[c]!;
    for (let k = 0; k < 8; k++) {
      const nx = cx + DX8[k]!;
      const nz = cz + DZ8[k]!;
      if (nx < 0 || nx >= n || nz < 0 || nz >= n) continue;
      const nidx = nz * n + nx;
      if (visited[nidx]) continue;
      visited[nidx] = 1;
      const en = elev[nidx]!;
      filled[nidx] = en > fc ? en : fc; // rellena depresiones al nivel de derrame (cuenca cerrada → lago)
      receptor[nidx] = c;
      push(nidx);
    }
  }

  // Acumulación de caudal (mapgen4): lluvia 1/celda; recorre el orden EN REVERSA (aguas arriba → abajo)
  // sumando el caudal de cada celda a su receptor. Un solo barrido O(n), orden FIJO → determinista.
  const flow = new Float64Array(size).fill(1);
  for (let i = popCount - 1; i >= 0; i--) {
    const c = order[i]!;
    const r = receptor[c]!;
    if (r >= 0) flow[r] = flow[r]! + flow[c]!;
  }

  return { n, cell, half, elev, filled, receptor, flow };
}

// Caché por semilla (como `lakeLevel` en water.ts): el mapa del piso se computa UNA vez y se reusa. El
// cliente re-hornea al llegar la semilla real en el WELCOME (D121) → `drainageMap` recibe `seed` explícito.
let _seed: number | null = null;
let _map: DrainageMap | null = null;

/** Mapa de drenaje del piso, cacheado por semilla. FUENTE del río para `riverAt` (P4b) y el tallado (P4c). */
export function drainageMap(seed: number): DrainageMap {
  if (_seed !== seed || _map === null) {
    _map = computeDrainage(seed);
    _seed = seed;
  }
  return _map;
}
