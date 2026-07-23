/**
 * NetClient (S0.5) — cliente de presencia del mundo. Sin React.
 *
 * - Pide ticket (HTTP), abre WS, HELLO→WELCOME.
 * - Envía INPUT (intención f/r/yaw, nunca posiciones).
 * - Recibe DELTA: guarda el estado autoritativo de uno mismo (para reconciliación)
 *   y un buffer de muestras por entidad remota (para interpolación con render-delay).
 * - Reconexión con backoff exponencial; el heartbeat ping/pong lo maneja el
 *   navegador a nivel de protocolo.
 *
 * Las posiciones se leen por refs en useFrame (sin re-render); el store solo se
 * actualiza en cambios de roster/estado.
 */

import {
  encode,
  decode,
  C2S,
  S2C,
  WireErrorCode,
  normalizeChat,
  PROTOCOL_VERSION,
  RtcSignalKind,
  TICK_MS,
  DEFAULT_WORLD_ID,
  DEFAULT_WORLD_SEED,
  DEFAULT_ACCENT_COLOR,
  RESUME_TOKEN_STORAGE_KEY,
  HANDLE_STORAGE_KEY,
  MAX_VOICE_PAYLOAD_BYTES,
  asEntityId,
  type S2CMessage,
  type C2SMessage,
  type VoiceSignalKind,
  type EntityState,
} from '@polyheim/shared';
import { netConfig, INTERP_DELAY_MIN_MS, INTERP_DELAY_MAX_MS } from './config';
import {
  setNetState,
  pushChatMessage,
  setChatNotice,
  setVoiceFlags,
  clearRemote,
  resetAux,
  type NetStatus,
} from './store';
import { applyServerAtmosphere } from '../world/atmosphereRuntime';
import { reportServerOffset } from './serverClock';

/**
 * Muestra del buffer de interpolación de un remoto. `t` vive en la TIMELINE DEL SERVER
 * (tick × TICK_MS), NO en la hora de llegada (D147): las llegadas por WS/TCP vienen en ráfagas
 * (jitter) y usar `performance.now()` metía ese ruido directo en la interpolación → tembladera.
 * `vx/vz` es la velocidad AUTORITATIVA del cable: anima al remoto (bob/lean/heading) con la
 * MISMA señal suave que usa el jugador local — antes se re-derivaba numéricamente de la posición
 * interpolada y el ruido volvía loca la animación. `swimming` viaja para la pose de nado (futuras
 * animaciones leen de aquí, no re-derivan).
 */
export type Sample = {
  t: number;
  x: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  y?: number;
  vy?: number; // D148: reconstruye la parábola del salto (Hermite vertical) en vez de acordarla
  grounded?: boolean;
  swimming?: boolean;
};
type Remote = { handle: string; accentColor: string; buffer: Sample[] };

const HANDLES = [
  'Orión',
  'Vega',
  'Lyra',
  'Altair',
  'Sirio',
  'Polaris',
  'Rigel',
  'Mira',
  'Antares',
  'Deneb',
];
const BUFFER_MAX = 30;
/** Extrapolación MÁXIMA (s) cuando el buffer se agota (snapshot tardío): se avanza con la última
 *  velocidad del cable hasta este tope y luego se congela. Estándar de la industria (Source ~0.25 s);
 *  corto para no dispararse lejos ante un stall real. */
const EXTRAP_MAX_S = 0.2;
/** Máx. de inputs pendientes re-enviados por INPUT_BUNDLE (D148): redundancia para el canal
 *  no-confiable — si se pierde un datagrama, los próximos re-traen esos seqs (Quake-style). */
const INPUT_BUNDLE_MAX = 8;
/** Tope de inputs sin confirmar. Si el server deja de emitir DELTA con el WS abierto, `pending`
 *  crecería a ritmo de frame y el replay de reconciliación sería O(n)/frame; se descartan los
 *  más viejos (ya nunca se van a confirmar). Holgado: ~4 s a 60 fps. */
const MAX_PENDING = 256;
const TWO_PI = Math.PI * 2;
const voiceEnc = new TextEncoder(); // para medir el tamaño en bytes del payload de voz

/** Copia un Sample completo a `out` (clamps de sampleRemote; cero asignaciones). */
function copySample(s: Sample, out: Sample): void {
  out.t = s.t;
  out.x = s.x;
  out.z = s.z;
  out.yaw = s.yaw;
  out.vx = s.vx;
  out.vz = s.vz;
  out.y = s.y;
  out.vy = s.vy;
  out.grounded = s.grounded;
  out.swimming = s.swimming;
}

function randomHandle(): string {
  const name = HANDLES[Math.floor(Math.random() * HANDLES.length)] ?? 'Viajero';
  return `${name}-${Math.floor(Math.random() * 90 + 10)}`;
}

// resumeToken + handle se guardan en sessionStorage (POR PESTAÑA) para que un RELOAD re-adopte
// la misma entidad dentro de la ventana de gracia, en vez de crear un viajero nuevo. Las claves
// viven en @polyheim/shared (contrato, no literales sueltos).
const SS_TOKEN = RESUME_TOKEN_STORAGE_KEY;
const SS_HANDLE = HANDLE_STORAGE_KEY;
function ssGet(k: string): string | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage.getItem(k) : null;
  } catch {
    return null;
  }
}
function ssSet(k: string, v: string): void {
  try {
    if (typeof window !== 'undefined') window.sessionStorage.setItem(k, v);
  } catch {
    /* sessionStorage no disponible (modo privado estricto, etc.) */
  }
}
function loadHandle(): string {
  const saved = ssGet(SS_HANDLE);
  if (saved) return saved;
  const h = randomHandle();
  ssSet(SS_HANDLE, h);
  return h;
}

export type WorldTicket = { ticket: string; wsUrl?: string };
/** Abstracción de obtención de ticket (inversión de dependencias, §1.5-D): el NetClient no sabe
 *  si el ticket viene anónimo del world-server (F0) o autenticado de apps/api (S1.8). */
export type TicketProvider = () => Promise<WorldTicket>;

/** Provider por defecto (F0): ticket ANÓNIMO del world-server con handle aleatorio. */
function anonymousTicketProvider(handle: string): TicketProvider {
  return async () => {
    const res = await fetch(`${netConfig.apiUrl}/world/tickets`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ worldId: DEFAULT_WORLD_ID, handle }),
    });
    if (!res.ok) throw new Error(`ticket http ${res.status}`);
    return (await res.json()) as WorldTicket;
  };
}

/** ¿El error del provider indica falta de sesión (→ volver al Vestíbulo, sin reintentar)? */
function isUnauthenticated(e: unknown): boolean {
  return (
    typeof e === 'object' && e !== null && (e as { unauthenticated?: boolean }).unauthenticated === true
  );
}

export class NetClient {
  readonly handle = loadHandle(); // estable entre reloads (misma pestaña)
  selfId: number | null = null;
  /** Semilla global del mundo (llega en WELCOME, F4 S4.1). Antes del WELCOME, el default del contrato:
   *  el claro-origen coincide por ser el mismo seed. Se usa para derivar la altura del terreno. */
  worldSeed: number = DEFAULT_WORLD_SEED;
  /** Estado autoritativo propio (posición + velocidad + eje VERTICAL v10): ancla del replay de la
   *  reconciliación. y/vy/grounded viajan para reconciliar el salto sin snap (los usa el render en P2). */
  serverSelf: {
    x: number;
    z: number;
    yaw: number;
    vx: number;
    vz: number;
    y: number;
    vy: number;
    grounded: boolean;
    airTime: number; // gracia del salto (v11): la reconciliación la siembra del ancla (sin pop)
    jumpBuffer: number;
    jumpHeld: boolean;
    swimming: boolean; // v12 (P3): modo AGUA con histéresis → viene del server, NO se re-deriva
  } | null = null;

  /** Callbacks de voz (los conecta MeshVoice; NetClient sólo transporta, sin lógica WebRTC). */
  onVoiceSignal: ((srcId: number, kind: number, payload: string) => void) | null = null;
  onVoiceState: ((id: number, flags: number) => void) | null = null;
  onReset: (() => void) | null = null; // (re)WELCOME → MeshVoice cierra las PCs
  /** Se invoca si el ticket no se pudo emitir por falta de sesión (S1.8 → volver al Vestíbulo). */
  onUnauthenticated: (() => void) | null = null;

  private readonly ticketProvider: TicketProvider;

  constructor(opts?: { ticketProvider?: TicketProvider; onUnauthenticated?: () => void }) {
    this.ticketProvider = opts?.ticketProvider ?? anonymousTicketProvider(this.handle);
    if (opts?.onUnauthenticated) this.onUnauthenticated = opts.onUnauthenticated;
  }

  private ws: WebSocket | null = null;
  private wantConnected = false;
  private attempts = 0;
  private seq = 0;
  /** Inputs enviados aún NO confirmados por el server (se re-aplican en la reconciliación).
   *  `dtMs` guarda el valor EXACTO del cable (D148): el INPUT_BUNDLE re-manda esos mismos bits →
   *  el server integra dtMs/1000 idéntico al replay local (bit a bit, como el INPUT simple). */
  pending: { seq: number; f: number; r: number; yaw: number; dt: number; dtMs: number; sprint: boolean; jump: boolean }[] = [];
  ackSeq = 0; // último seq que el server confirmó haber procesado (del DELTA)
  private resumeToken: string | null = ssGet(SS_TOKEN); // re-adoptar la entidad (sobrevive al reload)
  private epoch = 0; // invalida intentos de conexión en vuelo (StrictMode / carreras async)
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null; // PING app para sync de reloj
  private remotes = new Map<number, Remote>();

  // ── Timeline de interpolación de remotos (D147, patrón Gaffer/Mirror): el buffer se indexa por el
  //    TICK del server (t = tick × TICK_MS) y se reproduce a `remoteRenderTime()` = estimación de
  //    «ahora del server» − delay ADAPTATIVO. El offset persigue el MÍNIMO de (llegada − tickMs)
  //    (la ruta sin cola); el jitter medido dimensiona el delay: red limpia ≈ INTERP_DELAY_MIN_MS
  //    (~35 ms menos que el fijo de antes), red sucia sube sola hasta el MAX.
  private lastTickMs = 0; // t (timeline server) del último DELTA — siembra los buffers de JOIN
  private tickOffset = 0; // EWMA de performance.now() − tickMs (estima el reloj de ticks en local)
  private tickOffsetInited = false;
  private jitterMs = 0; // EWMA de la desviación de llegada (dimensiona el delay)
  private interpDelayMs = INTERP_DELAY_MAX_MS; // arranca conservador; converge al jitter real

  // ── Canal de juego WebRTC (D148): hot path (INPUT↑/DELTA↓) por datachannel NO-CONFIABLE y sin
  //    orden; el WS queda de canal de CONTROL y de fallback transparente. `lastDeltaTick` descarta
  //    DELTAs fuera de orden (posibles solo en el datachannel; por WS es un no-op).
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private lastDeltaTick = 0;

  connect(): void {
    if (this.wantConnected) return;
    this.wantConnected = true;
    void this.open(++this.epoch);
  }

  disconnect(): void {
    this.wantConnected = false;
    this.epoch++; // cualquier open() en vuelo se aborta al volver de su await
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    this.stopPing();
    this.stopRtc(); // D148: el canal de juego muere con la sesión
    this.ws?.close();
    this.ws = null;
    this.selfId = null;
    this.serverSelf = null;
    this.pending.length = 0;
    this.ackSeq = 0;
    this.resumeToken = null; // en memoria; el token persistido se limpia solo al cerrar la pestaña
    // NO borramos SS_TOKEN: así un reload (o el doble-montaje de StrictMode) re-adopta la entidad.
    this.remotes.clear();
    this.publish('idle');
  }

  private async open(myEpoch: number): Promise<void> {
    if (!this.wantConnected || myEpoch !== this.epoch) return;
    this.publish(this.attempts > 0 ? 'reconnecting' : 'connecting');
    try {
      const data = await this.ticketProvider();
      // Si llegó un disconnect o un open() más nuevo mientras pedíamos el ticket, abortar.
      if (!this.wantConnected || myEpoch !== this.epoch) return;

      const ws = new WebSocket(data.wsUrl ?? netConfig.wsUrl);
      ws.binaryType = 'arraybuffer'; // protocolo binario
      this.ws = ws;
      ws.onopen = () =>
        ws.send(
          encode({
            op: C2S.HELLO,
            ticket: data.ticket,
            protocol: PROTOCOL_VERSION,
            resumeToken: ssGet(SS_TOKEN) ?? undefined, // fuente de verdad: sobrevive reload y StrictMode
          }),
        );
      ws.onmessage = (ev) => {
        if (ev.data instanceof ArrayBuffer) this.onMessage(ev.data);
      };
      ws.onclose = () => {
        if (this.ws === ws) this.onClose(); // ignora el close de un socket ya reemplazado
      };
      ws.onerror = () => ws.close();
    } catch (e) {
      // Sin sesión / ticket denegado (S1.8): no reintentar, volver al Vestíbulo.
      if (isUnauthenticated(e)) {
        this.wantConnected = false;
        this.publish('unauthenticated');
        this.onUnauthenticated?.();
        return;
      }
      if (myEpoch === this.epoch) this.scheduleReconnect();
    }
  }

  private onClose(): void {
    this.ws = null;
    this.stopPing();
    this.stopRtc(); // D148: sin WS de control no hay peer válido; el próximo WELCOME re-negocia
    if (this.wantConnected) this.scheduleReconnect();
    else this.publish('idle');
  }

  /** PING aplicativo periódico → mide offset de reloj con el server (sync día/noche). */
  private startPing(): void {
    this.stopPing();
    const ping = () => {
      if (this.ws?.readyState === WebSocket.OPEN)
        this.ws.send(encode({ op: C2S.PING, t: Date.now() }));
    };
    ping();
    this.pingTimer = setInterval(ping, 2500);
  }
  private stopPing(): void {
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = null;
  }

  private scheduleReconnect(): void {
    this.attempts++;
    // Backoff exponencial con JITTER ±30%: si el server reinicia, todos los clientes reintentarían
    // en los mismos instantes (thundering herd) contra el WS y el endpoint de tickets. El jitter
    // dispersa los reintentos.
    const base = Math.min(8000, 500 * 2 ** Math.min(this.attempts, 4));
    const delay = Math.round(base * (0.7 + Math.random() * 0.6));
    this.publish('reconnecting');
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    const ep = ++this.epoch;
    this.reconnectTimer = setTimeout(() => {
      if (this.wantConnected) void this.open(ep);
    }, delay);
  }

  private onMessage(raw: ArrayBuffer): void {
    const msg = decode<S2CMessage>(raw);
    if (!msg) return;
    switch (msg.op) {
      case S2C.WELCOME: {
        this.selfId = msg.selfId;
        this.worldSeed = msg.worldSeed; // semilla del mundo → altura del terreno (F4 S4.1)
        setNetState({ worldSeed: msg.worldSeed }); // REACTIVA: agua/bosque/scatter re-hornean con la semilla real
        this.attempts = 0;
        this.pending.length = 0;
        this.ackSeq = 0;
        this.remotes.clear();
        // Timeline de remotos (D147): reconectar puede traer OTRO conteo de ticks (server reiniciado)
        // → re-estimar desde cero (el primer DELTA la vuelve a sembrar).
        this.lastTickMs = 0;
        this.tickOffsetInited = false;
        this.jitterMs = 0;
        this.interpDelayMs = INTERP_DELAY_MAX_MS;
        this.lastDeltaTick = 0; // el conteo de ticks puede reiniciar con el server (D148)
        this.startRtc(); // canal de juego WebRTC: se (re)negocia por el WS recién autenticado
        this.onReset?.(); // cierra las PCs de voz (la roster puede traer ids nuevos)
        resetAux(); // limpia voz/burbujas de la sesión anterior
        for (const e of msg.entities) {
          if (e.id === msg.selfId)
            this.serverSelf = { x: e.x, z: e.z, yaw: e.yaw, vx: e.vx, vz: e.vz, y: e.y, vy: e.vy, grounded: e.grounded, airTime: e.airTime, jumpBuffer: e.jumpBuffer, jumpHeld: e.jumpHeld, swimming: e.swimming };
          else this.remotes.set(e.id, { handle: e.handle, accentColor: e.accentColor, buffer: [this.seedSample(e)] });
        }
        applyServerAtmosphere(msg.atmosphere.biome, msg.atmosphere.weather); // sync de clima al entrar
        reportServerOffset(msg.serverTime - Date.now(), true); // offset inicial (lo refina el PING)
        this.resumeToken = msg.resumeToken; // guardado por si hay una reconexión
        ssSet(SS_TOKEN, msg.resumeToken); // persistido → sobrevive a un reload de la página
        this.startPing();
        this.publish('connected');
        break;
      }
      case S2C.DELTA: {
        // Dedup/orden (D148): por el datachannel los DELTA pueden llegar FUERA DE ORDEN — uno más
        // viejo que el último aplicado se descarta entero (por WS esto es un no-op: TCP ordena).
        if (msg.tick <= this.lastDeltaTick) break;
        this.lastDeltaTick = msg.tick;
        // ── Timeline del server (D147): el sample se sella con el TICK, no con la hora de llegada.
        const tMs = msg.tick * TICK_MS;
        this.observeTick(tMs);
        for (const e of msg.entities) {
          if (e.id === this.selfId) {
            this.serverSelf = { x: e.x, z: e.z, yaw: e.yaw, vx: e.vx, vz: e.vz, y: e.y, vy: e.vy, grounded: e.grounded, airTime: e.airTime, jumpBuffer: e.jumpBuffer, jumpHeld: e.jumpHeld, swimming: e.swimming };
            continue;
          }
          let r = this.remotes.get(e.id);
          if (!r) {
            // Carrera rara (el JOIN del AOI viaja ANTES en el mismo tick): default hasta que llegue.
            r = { handle: '', accentColor: DEFAULT_ACCENT_COLOR, buffer: [] };
            this.remotes.set(e.id, r);
            this.publish();
          }
          r.buffer.push({ t: tMs, x: e.x, z: e.z, yaw: e.yaw, vx: e.vx, vz: e.vz, y: e.y, vy: e.vy, grounded: e.grounded, swimming: e.swimming });
          if (r.buffer.length > BUFFER_MAX) r.buffer.shift();
        }
        // Reconciliación: descartar los inputs que el server ya confirmó (seq <= ackSeq).
        this.ackSeq = msg.ackSeq;
        if (this.pending.length) this.pending = this.pending.filter((i) => i.seq > msg.ackSeq);
        break;
      }
      case S2C.ENTITY_JOIN: {
        // D147: JOIN ahora también significa «(re)entró a TU AOI». Si el remoto ya existía (carrera
        // DELTA-antes-que-JOIN, o re-entrada), se actualiza identidad y se RESETEA el buffer: sin
        // esto, interpolaría desde samples viejos de antes del despawn → un barrido por el mapa.
        const e = msg.entity;
        if (e.id !== this.selfId) {
          const r = this.remotes.get(e.id);
          if (r) {
            r.handle = e.handle;
            r.accentColor = e.accentColor;
            r.buffer.length = 0;
            r.buffer.push(this.seedSample(e));
          } else {
            this.remotes.set(e.id, { handle: e.handle, accentColor: e.accentColor, buffer: [this.seedSample(e)] });
          }
          this.publish();
        }
        break;
      }
      case S2C.ENTITY_LEAVE: {
        if (this.remotes.delete(msg.id)) {
          clearRemote(msg.id); // limpia su voz + burbuja
          this.publish();
        }
        break;
      }
      case S2C.ATMOSPHERE_UPDATE: {
        applyServerAtmosphere(msg.biome, msg.weather); // el server dicta el clima
        break;
      }
      case S2C.CHAT_MSG: {
        pushChatMessage(msg.id, msg.handle, msg.text); // log + burbuja sobre el avatar
        break;
      }
      case S2C.ERROR: {
        // Código estable; el componente lo traduce (i18n). NetClient no arma copy de UI.
        if (msg.code === WireErrorCode.RATE_LIMIT) setChatNotice('rateLimited');
        break;
      }
      case S2C.VOICE_SIGNAL: {
        this.onVoiceSignal?.(msg.srcId, msg.kind, msg.payload); // → MeshVoice
        break;
      }
      case S2C.VOICE_STATE: {
        setVoiceFlags(msg.id, msg.flags); // roster/HUD
        this.onVoiceState?.(msg.id, msg.flags);
        break;
      }
      case S2C.PONG: {
        // offset = hora del server (estimada al instante de recibir) − hora local
        const rtt = Date.now() - msg.t;
        reportServerOffset(msg.serverTime + rtt / 2 - Date.now());
        break;
      }
      case S2C.RTC_SIGNAL: {
        // Signaling del canal de juego (D148): answer/ice del server, por el WS.
        void this.onRtcSignal(msg.kind, msg.payload);
        break;
      }
      default:
        break;
    }
  }

  sendInput(f: number, r: number, yaw: number, dt: number, sprint: boolean, jump = false): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || this.selfId === null) return;
    this.seq++;
    // El server integra `dtMs / 1000`; el replay local debe usar EXACTAMENTE ese mismo valor
    // (dt*1000/1000 difiere de dt en ~1 ulp a veces) — autoridad y predicción, bit a bit (QA M5).
    const dtMs = dt * 1000;
    this.pending.push({ seq: this.seq, f, r, yaw, dt: dtMs / 1000, dtMs, sprint, jump }); // replay de reconciliación
    // Cap del backlog: si el server dejó de confirmar (stall), no dejar crecer `pending` sin fin.
    if (this.pending.length > MAX_PENDING) this.pending.splice(0, this.pending.length - MAX_PENDING);
    // Canal de juego (D148): con el datachannel VIVO, el input va en un BUNDLE redundante (los
    // últimos ≤INPUT_BUNDLE_MAX pendientes) por el canal no-confiable — un datagrama perdido no
    // deja hueco (el próximo re-trae esos seqs y el server dedupa). Sin datachannel: WS clásico.
    if (this.dc && this.dc.readyState === 'open') {
      const from = Math.max(0, this.pending.length - INPUT_BUNDLE_MAX);
      const inputs = [];
      for (let i = from; i < this.pending.length; i++) {
        const p = this.pending[i]!;
        inputs.push({ seq: p.seq, f: p.f, r: p.r, yaw: p.yaw, dtMs: p.dtMs, sprint: p.sprint, jump: p.jump });
      }
      try {
        this.dc.send(encode({ op: C2S.INPUT_BUNDLE, inputs }) as Uint8Array<ArrayBuffer>);
        return;
      } catch {
        // canal moribundo: cae al WS de abajo; el onclose del dc lo limpiará
      }
    }
    this.ws.send(encode({ op: C2S.INPUT, seq: this.seq, f, r, yaw, dtMs, sprint, jump }));
  }

  sendChat(text: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || this.selfId === null) return;
    const clean = normalizeChat(text); // mismo límite que el server; vuelve por broadcast
    if (clean) this.ws.send(encode({ op: C2S.CHAT_SEND, text: clean }));
  }

  /** Voz: tuneliza SDP/ICE hacia un par. El server lo reescribe a S2C con srcId (anti-spoof). */
  sendVoiceSignal(dstId: number, kind: VoiceSignalKind, payload: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || this.selfId === null) return;
    // Mismo límite de NEGOCIO que el server autoritativo (no un literal divergente): un payload
    // mayor lo descartaría el server en silencio (relay byte-ciego), rompiendo la negociación.
    if (voiceEnc.encode(payload).length > MAX_VOICE_PAYLOAD_BYTES) return;
    // dstId es el id de un par (originado en el decode, ya entidad); se marca como EntityId
    // al re-entrar al contrato tipado, igual que el server lo hace al acuñarlo.
    this.ws.send(encode({ op: C2S.VOICE_SIGNAL, dstId: asEntityId(dstId), kind, payload }));
  }

  sendVoiceState(flags: number): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || this.selfId === null) return;
    this.ws.send(encode({ op: C2S.VOICE_STATE, flags }));
  }

  // ── Canal de juego WebRTC (D148) ──────────────────────────────────────────────────────────────

  /** ¿Por dónde viaja el hot path AHORA? (observabilidad: PerfHUD). */
  get transport(): 'rtc' | 'ws' {
    return this.dc?.readyState === 'open' ? 'rtc' : 'ws';
  }

  /** Abre el peer y OFRECE el datachannel de juego (no-confiable, sin orden). Si el entorno no
   *  tiene WebRTC (Node del verify, navegador capado) o la negociación muere, se queda en WS. */
  private startRtc(): void {
    if (typeof RTCPeerConnection === 'undefined') return; // entorno sin WebRTC → WS-only
    this.stopRtc();
    try {
      const pc = new RTCPeerConnection(); // sin STUN: dev/LAN; servers ICE llegan por config en F2
      this.pc = pc;
      const dc = pc.createDataChannel('game', { ordered: false, maxRetransmits: 0 });
      dc.binaryType = 'arraybuffer';
      dc.onopen = () => {
        if (this.pc === pc) this.dc = dc;
      };
      dc.onclose = () => {
        if (this.dc === dc) this.dc = null; // fallback silencioso a WS
      };
      dc.onmessage = (ev) => {
        if (ev.data instanceof ArrayBuffer) this.onMessage(ev.data);
      };
      pc.onicecandidate = (ev) => {
        if (ev.candidate?.candidate)
          this.wsSend({
            op: C2S.RTC_SIGNAL,
            kind: RtcSignalKind.ICE,
            payload: JSON.stringify({ candidate: ev.candidate.candidate, mid: ev.candidate.sdpMid ?? '0' }),
          });
      };
      void pc
        .createOffer()
        .then(async (offer) => {
          await pc.setLocalDescription(offer);
          if (this.pc !== pc) return; // reemplazado durante el await (reconexión)
          this.wsSend({ op: C2S.RTC_SIGNAL, kind: RtcSignalKind.OFFER, payload: JSON.stringify({ sdp: offer.sdp }) });
        })
        .catch(() => this.stopRtc());
    } catch {
      this.stopRtc(); // WebRTC presente pero inoperante: WS sigue mandando
    }
  }

  private stopRtc(): void {
    this.dc = null;
    if (this.pc) {
      try {
        this.pc.close();
      } catch {
        /* ya cerrado */
      }
      this.pc = null;
    }
  }

  /** Answer/ICE del server (por WS). Cualquier fallo deja el fallback WS intacto. */
  private async onRtcSignal(kind: number, payload: string): Promise<void> {
    const pc = this.pc;
    if (!pc) return;
    try {
      if (kind === RtcSignalKind.ANSWER) {
        const parsed = JSON.parse(payload) as { sdp?: string };
        if (typeof parsed.sdp === 'string') await pc.setRemoteDescription({ type: 'answer', sdp: parsed.sdp });
      } else if (kind === RtcSignalKind.ICE) {
        const parsed = JSON.parse(payload) as { candidate?: string; mid?: string };
        if (typeof parsed.candidate === 'string')
          await pc.addIceCandidate({ candidate: parsed.candidate, sdpMid: parsed.mid ?? '0' });
      }
    } catch {
      /* negociación rota: el dc jamás abre y el WS sigue siendo el camino */
    }
  }

  /** Envío por el WS de control (helper de los signaling). */
  private wsSend(msg: C2SMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(encode(msg));
  }

  /** Sample-semilla de un EntityState (WELCOME/JOIN): sellado al último tick conocido — entra a la
   *  MISMA timeline que los DELTA que siguen (con 0 el clamp de sampleRemote lo sirve igual). */
  private seedSample(e: EntityState): Sample {
    return { t: this.lastTickMs, x: e.x, z: e.z, yaw: e.yaw, vx: e.vx, vz: e.vz, y: e.y, vy: e.vy, grounded: e.grounded, swimming: e.swimming };
  }

  /**
   * Alimenta la estimación del reloj de ticks (D147). `tickOffset` ≈ now − tickMs por la ruta SIN
   * cola: baja rápido (llegada temprana = mejor estimación) y sube lentísimo (solo deriva real de
   * reloj). `jitterMs` mide la desviación típica de llegada y dimensiona el delay adaptativo:
   * delay = 1 intervalo de snapshot + 3× jitter + margen, clamp [MIN, MAX] — Gaffer/Mirror.
   */
  private observeTick(tMs: number): void {
    const off = performance.now() - tMs;
    if (!this.tickOffsetInited || Math.abs(off - this.tickOffset) > 1000) {
      this.tickOffset = off; // primera muestra o discontinuidad (stall largo/reinicio): snap
      this.jitterMs = 0;
      this.tickOffsetInited = true;
    } else if (off < this.tickOffset) {
      this.tickOffset += (off - this.tickOffset) * 0.25; // ruta más rápida vista: adoptar pronto
    } else {
      this.tickOffset += (off - this.tickOffset) * 0.002; // deriva de reloj: seguirla despacio
    }
    const dev = off - this.tickOffset; // ≥ ~0: cuánto llegó ENCOLADO este DELTA vs la ruta limpia
    this.jitterMs += (Math.max(0, dev) - this.jitterMs) * 0.05;
    const target = Math.min(INTERP_DELAY_MAX_MS, Math.max(INTERP_DELAY_MIN_MS, TICK_MS + this.jitterMs * 3 + 5));
    this.interpDelayMs += (target - this.interpDelayMs) * 0.05; // sin saltos: el delay DERIVA suave
  }

  /**
   * Instante (en la TIMELINE del server, ms) al que se renderizan los remotos este frame:
   * «ahora del server» estimado − delay adaptativo. Todo consumidor de remotos (avatares, y a
   * futuro audio espacial/acciones) DEBE leer este mismo reloj o se desincronizan entre sí.
   */
  remoteRenderTime(): number {
    return performance.now() - this.tickOffset - this.interpDelayMs;
  }

  /** Delay de interpolación vigente (ms) — observabilidad (PerfHUD) y consumidores futuros. */
  get interpolationDelayMs(): number {
    return this.interpDelayMs;
  }

  getRemoteIds(): number[] {
    return [...this.remotes.keys()];
  }

  /** Ids remotos como iterador (sin materializar un array): para el hot path de useFrame (§7). */
  remoteIds(): IterableIterator<number> {
    return this.remotes.keys();
  }

  /**
   * Muestra interpolada de una entidad remota en `renderTime`, ESCRITA en `out` (reutilizable,
   * cero asignaciones por frame — §7). Devuelve true si hubo muestra, false si no.
   */
  sampleRemote(id: number, renderTime: number, out: Sample): boolean {
    const r = this.remotes.get(id);
    if (!r || r.buffer.length === 0) return false;
    const buf = r.buffer;
    const first = buf[0]!;
    if (renderTime <= first.t) {
      copySample(first, out);
      return true;
    }
    for (let i = 0; i < buf.length - 1; i++) {
      const a = buf[i]!;
      const b = buf[i + 1]!;
      if (renderTime >= a.t && renderTime <= b.t) {
        const span = Math.max(1, b.t - a.t);
        const k = (renderTime - a.t) / span;
        out.t = renderTime;
        // HERMITE cúbica (D148, patrón Source): posición + velocidad en ambos extremos definen la
        // curva real del movimiento, no la cuerda. A 20 Hz la lineal cortaba las esquinas (giros) y
        // aplanaba la parábola del salto; la cúbica pasa por los mismos puntos con la MISMA suavidad
        // que la sim. h00/h10/h01/h11 = base estándar; las velocidades van en m/s → ×(span/1000).
        const k2 = k * k;
        const k3 = k2 * k;
        const h00 = 2 * k3 - 3 * k2 + 1;
        const h10 = k3 - 2 * k2 + k;
        const h01 = -2 * k3 + 3 * k2;
        const h11 = k3 - k2;
        const dtS = span / 1000;
        out.x = h00 * a.x + h10 * a.vx * dtS + h01 * b.x + h11 * b.vx * dtS;
        out.z = h00 * a.z + h10 * a.vz * dtS + h01 * b.z + h11 * b.vz * dtS;
        // Velocidad del CABLE interpolada (D147): la señal que anima al remoto (bob/lean/heading) —
        // suave por construcción, igual que la del jugador local (nunca derivar de la posición).
        out.vx = a.vx + (b.vx - a.vx) * k;
        out.vz = a.vz + (b.vz - a.vz) * k;
        // v10: altura del salto (D148: la parábola ya no se acuerda — se reconstruye con vy cuando
        // AMBOS extremos están en el aire; en suelo la y del caller la pisa el relieve igual).
        const ay = a.y ?? 0;
        const by = b.y ?? 0;
        out.y =
          a.grounded === false && b.grounded === false && a.vy !== undefined && b.vy !== undefined
            ? h00 * ay + h10 * a.vy * dtS + h01 * by + h11 * b.vy * dtS
            : ay + (by - ay) * k;
        out.grounded = (a.grounded ?? true) && (b.grounded ?? true); // en el aire si CUALQUIER extremo lo está
        out.swimming = (k < 0.5 ? a.swimming : b.swimming) ?? false; // booleano: el extremo más cercano
        // Yaw es un ángulo: interpolar por el ARCO CORTO (normalizar el delta a [-π, π]). Sin esto,
        // cruzar ±π gira el camino largo (~360° fantasma) y desalinea el audio espacial del remoto.
        let dyaw = b.yaw - a.yaw;
        if (dyaw > Math.PI) dyaw -= TWO_PI;
        else if (dyaw < -Math.PI) dyaw += TWO_PI;
        out.yaw = a.yaw + dyaw * k;
        return true;
      }
    }
    // Buffer agotado (snapshot tardío): EXTRAPOLAR con la última velocidad del cable, acotado a
    // EXTRAP_MAX_S (D147). Antes se congelaba en seco → microtirones con cada llegada tardía; ahora
    // el remoto sigue su inercia 1-2 ticks y el próximo snapshot lo re-engancha casi sin costura.
    const last = buf[buf.length - 1]!;
    copySample(last, out);
    const ahead = Math.min((renderTime - last.t) / 1000, EXTRAP_MAX_S);
    if (ahead > 0 && last.grounded !== false) {
      // Solo en SUELO/AGUA (movimiento ~lineal). En el AIRE no: la parábola extrapolada linealmente
      // dispara el arco del salto (mejor sostener el último punto que inventar uno peor).
      out.x += last.vx * ahead;
      out.z += last.vz * ahead;
    }
    return true;
  }

  private publish(status?: NetStatus): void {
    const remotes = [...this.remotes.entries()].map(([id, r]) => ({
      id,
      handle: r.handle,
      accentColor: r.accentColor,
    }));
    setNetState({
      ...(status ? { status } : {}),
      selfId: this.selfId,
      remotes,
      count: remotes.length + (this.selfId !== null ? 1 : 0),
    });
  }
}
