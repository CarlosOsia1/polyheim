/**
 * genWorker (D149, A1) — Web Worker de GENERACIÓN: el muestreo procedural pesado (altura/suelo por
 * vértice del tile de terreno; siembra de scatter) sale del hilo principal, que solo materializa
 * BufferGeometry/instancias con los typed arrays ya listos. Mata los microhitches al cruzar chunks.
 *
 * PURO por construcción: solo importa los módulos puros (`chunkGeometry`, `scatterPlacement` →
 * `@polyheim/terrain`), sin Three ni DOM. El determinismo es el del campo global por semilla — un
 * worker produce EXACTAMENTE los mismos bits que el hilo principal (misma función, mismos args).
 */

import { buildTileGeometry } from './chunkGeometry';
import { placeScatter } from './scatterPlacement';

export type TileRequest = {
  kind: 'tile';
  id: number;
  seed: number;
  originX: number;
  originZ: number;
  tileSize: number;
  resolution: number;
  skirt: number;
};
export type ScatterRequest = { kind: 'scatter'; id: number; seed: number; cx: number; cz: number };
export type GenRequest = TileRequest | ScatterRequest;

const ctx = self as unknown as {
  onmessage: ((ev: MessageEvent<GenRequest>) => void) | null;
  postMessage: (msg: unknown, transfer?: Transferable[]) => void;
};

ctx.onmessage = (ev: MessageEvent<GenRequest>) => {
  const msg = ev.data;
  if (msg.kind === 'tile') {
    const { positions, colors, indices } = buildTileGeometry(
      msg.seed,
      msg.originX,
      msg.originZ,
      msg.tileSize,
      msg.resolution,
      msg.skirt,
    );
    // Transferencia (no copia): los buffers cambian de dueño hacia el hilo principal.
    ctx.postMessage({ id: msg.id, kind: 'tile', positions, colors, indices }, [
      positions.buffer,
      colors.buffer,
      indices.buffer,
    ]);
  } else {
    ctx.postMessage({ id: msg.id, kind: 'scatter', items: placeScatter(msg.seed, msg.cx, msg.cz) });
  }
};
