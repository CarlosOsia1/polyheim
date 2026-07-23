/**
 * genPool (D149, A1) — pool de Web Workers de generación con FALLBACK SÍNCRONO transparente.
 *
 * Contrato clave: `requestTile`/`requestScatter` devuelven `Promise<T> | T`.
 *  - Con workers (navegador): Promise — el manager despacha y materializa al llegar (async).
 *  - Sin workers (tests en Node, entorno capado, worker roto): el MISMO resultado calculado
 *    inline, SÍNCRONO — los managers y sus tests se comportan EXACTAMENTE como antes de D149.
 * El resultado es bit-idéntico por determinismo del campo global (misma función pura, mismos args).
 *
 * Robustez: si un worker muere en runtime (error de carga del módulo, OOM), el pool se marca roto,
 * los requests EN VUELO se recalculan inline (nada queda colgado) y todo lo posterior va síncrono.
 */

import { buildTileGeometry } from './chunkGeometry';
import { placeScatter, type ScatterItem } from './scatterPlacement';
import { placeGrass, type GrassBlade } from './grassPlacement';
import type { GenRequest } from './genWorker';

export type TileResult = { positions: Float32Array; colors: Float32Array; indices: Uint16Array | Uint32Array };

/** Workers de generación: pocos y compartidos (el render y el main thread también quieren cores). */
const POOL_SIZE = Math.min(3, Math.max(1, (globalThis.navigator?.hardwareConcurrency ?? 4) - 2));

type PendingReq = { resolve: (v: never) => void; req: GenRequest; timer?: ReturnType<typeof setTimeout> };

/** Watchdog (D151): si un worker ni responde ni lanza `onerror` (mensaje perdido / colgado), el request
 *  se resuelve inline pasado este tiempo → jamás un hueco PERMANENTE en el terreno por una key atascada. */
const WATCHDOG_MS = 6000;

class GenPool {
  private workers: Worker[] | null = null;
  private broken = false; // un worker murió: todo lo demás va inline (jamás colgar un tile)
  private next = 0;
  private reqId = 0;
  private readonly pending = new Map<number, PendingReq>();

  private ensure(): Worker[] | null {
    if (this.broken) return null;
    if (this.workers) return this.workers;
    if (typeof Worker === 'undefined') return null; // Node (tests) / entorno sin workers
    try {
      this.workers = Array.from({ length: POOL_SIZE }, () => {
        const w = new Worker(new URL('./genWorker.ts', import.meta.url), { type: 'module' });
        w.onmessage = (ev: MessageEvent<{ id: number } & Record<string, unknown>>) => {
          const p = this.pending.get(ev.data.id);
          if (p) {
            if (p.timer) clearTimeout(p.timer);
            this.pending.delete(ev.data.id);
            p.resolve(ev.data as never);
          }
        };
        w.onerror = () => this.abandonWorkers();
        return w;
      });
      return this.workers;
    } catch {
      this.workers = null;
      this.broken = true;
      return null;
    }
  }

  /** Un worker falló: pool roto, y lo EN VUELO se resuelve inline (mismos bits, cero cuelgues). D151:
   *  AMORTIZADO — cada rescate en su propio macrotask (setTimeout 0) en vez de computar TODO el backlog
   *  síncrono en un frame (un pico justo cuando el sistema ya está degradado). Invariante intacto: jamás
   *  se cuelga un tile; solo se reparte el costo entre varios turnos del event-loop. */
  private abandonWorkers(): void {
    this.broken = true;
    const inFlight = [...this.pending.values()];
    this.pending.clear();
    for (const w of this.workers ?? []) w.terminate();
    this.workers = null;
    for (const p of inFlight) {
      if (p.timer) clearTimeout(p.timer);
      setTimeout(() => p.resolve(this.compute(p.req) as never), 0);
    }
  }

  /** Cálculo inline (fallback y rescate): la MISMA función pura que corre el worker. */
  private compute(req: GenRequest): unknown {
    if (req.kind === 'tile') {
      const { positions, colors, indices } = buildTileGeometry(req.seed, req.originX, req.originZ, req.tileSize, req.resolution, req.skirt);
      return { id: req.id, kind: 'tile', positions, colors, indices };
    }
    if (req.kind === 'scatter') return { id: req.id, kind: 'scatter', items: placeScatter(req.seed, req.cx, req.cz) };
    return { id: req.id, kind: 'grass', blades: placeGrass(req.seed, req.cx, req.cz) };
  }

  private dispatch<T>(req: GenRequest): Promise<T> {
    const ws = this.ensure();
    if (!ws) return Promise.resolve(this.compute(req) as T);
    const w = ws[this.next++ % ws.length]!;
    return new Promise<T>((resolve) => {
      // Watchdog (D151): si el worker no respondió en WATCHDOG_MS, resolver inline (fallback) y descartar
      // la entrada → una key jamás queda atascada en `inflight` dejando un hueco permanente en el mundo.
      const timer = setTimeout(() => {
        if (this.pending.delete(req.id)) resolve(this.compute(req) as T);
      }, WATCHDOG_MS);
      this.pending.set(req.id, { resolve: resolve as (v: never) => void, req, timer });
      w.postMessage(req);
    });
  }

  /**
   * Estado del pool para el PerfHUD (D151 — regla de honestidad de estado D114/D120): si el pool cayó a
   * modo síncrono (worker roto o entorno sin Worker), la generación reintroduce los hitches que los
   * workers evitan, SIN señal visible. Esto lo hace ver a los ojos de Carlos.
   *  - 'workers': corriendo en el pool (lo esperado). `pending` = jobs en vuelo.
   *  - 'broken': un worker murió → todo va inline (degradado).
   *  - 'sync': no hay Worker en este entorno (tests/headless) → inline desde el arranque.
   */
  get status(): { mode: 'workers' | 'broken' | 'sync'; pending: number } {
    const mode = this.broken ? 'broken' : this.workers ? 'workers' : typeof Worker === 'undefined' ? 'sync' : 'workers';
    return { mode, pending: this.pending.size };
  }

  /** Malla de un tile de terreno. Promise con workers; resultado DIRECTO síncrono sin ellos. */
  requestTile(seed: number, originX: number, originZ: number, tileSize: number, resolution: number, skirt: number): Promise<TileResult> | TileResult {
    if (this.ensure() === null) return buildTileGeometry(seed, originX, originZ, tileSize, resolution, skirt);
    const req: GenRequest = { kind: 'tile', id: ++this.reqId, seed, originX, originZ, tileSize, resolution, skirt };
    return this.dispatch<TileResult>(req);
  }

  /** Siembra de scatter de un chunk. Promise con workers; array DIRECTO síncrono sin ellos. */
  requestScatter(seed: number, cx: number, cz: number): Promise<ScatterItem[]> | ScatterItem[] {
    if (this.ensure() === null) return placeScatter(seed, cx, cz);
    const req: GenRequest = { kind: 'scatter', id: ++this.reqId, seed, cx, cz };
    return this.dispatch<{ items: ScatterItem[] }>(req).then((r) => r.items);
  }

  /** Siembra de PASTO de un chunk (D151). Promise con workers; array DIRECTO síncrono sin ellos. */
  requestGrass(seed: number, cx: number, cz: number): Promise<GrassBlade[]> | GrassBlade[] {
    if (this.ensure() === null) return placeGrass(seed, cx, cz);
    const req: GenRequest = { kind: 'grass', id: ++this.reqId, seed, cx, cz };
    return this.dispatch<{ blades: GrassBlade[] }>(req).then((r) => r.blades);
  }
}

/** Pool ÚNICO del cliente (los managers lo comparten; los tests caen al fallback síncrono solos). */
export const genPool = new GenPool();
