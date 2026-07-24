/**
 * Codec del protocolo (S0.7) — BINARIO. Una sola puerta de (de)serialización: el resto
 * del código solo usa encode()/decode() y no sabe del formato del cable.
 *
 * Formato: 1 byte de opcode + campos empacados (DataView, big-endian). Strings con
 * prefijo u16 de longitud + UTF-8. Floats en f64 (round-trip EXACTO → la predicción del
 * cliente y la del server coinciden sin drift). Mucho más chico/rápido que JSON.
 *
 * DECISIÓN F0 (SHD-02): el hot path (INPUT/DELTA) usa f64 sin cuantizar. docs/05 §5.2
 * pide q16/f16 para el presupuesto ≤1.5 KB/jugador/tick; con ≤12 entidades, f64 cabe de
 * sobra (~28 B/entidad) y el round-trip EXACTO evita reintroducir el drift de predicción
 * que la cuantización de posiciones puede causar. La cuantización (+ bitmask delta + AOI)
 * se implementa cuando se MIDA que la banda real supera el presupuesto, no antes.
 */

import { C2S, S2C, isRtcSignalKind } from './opcodes';
import { asEntityId } from '../domain/ids';
import { isVoiceSignalKind } from './voiceState';
import { safeWeatherFromWire } from './schemas/atmosphere';
import type { NetMessage, C2SMessage, S2CMessage } from './messages';

const te = new TextEncoder();
const td = new TextDecoder();

class Writer {
  private buf = new Uint8Array(128);
  private view = new DataView(this.buf.buffer);
  private off = 0;
  private ensure(n: number): void {
    if (this.off + n <= this.buf.byteLength) return;
    let cap = this.buf.byteLength * 2;
    while (cap < this.off + n) cap *= 2;
    const next = new Uint8Array(cap);
    next.set(this.buf);
    this.buf = next;
    this.view = new DataView(this.buf.buffer);
  }
  u8(v: number): void {
    this.ensure(1);
    this.view.setUint8(this.off, v);
    this.off += 1;
  }
  u16(v: number): void {
    this.ensure(2);
    this.view.setUint16(this.off, v);
    this.off += 2;
  }
  u32(v: number): void {
    this.ensure(4);
    this.view.setUint32(this.off, v >>> 0);
    this.off += 4;
  }
  i8(v: number): void {
    this.ensure(1);
    this.view.setInt8(this.off, v);
    this.off += 1;
  }
  f64(v: number): void {
    this.ensure(8);
    this.view.setFloat64(this.off, v);
    this.off += 8;
  }
  str(s: string): void {
    const bytes = te.encode(s);
    if (bytes.length > 0xffff) throw new RangeError(`str() excede u16: ${bytes.length} bytes`); // falla ruidoso, no trunca
    this.u16(bytes.length);
    this.ensure(bytes.length);
    this.buf.set(bytes, this.off);
    this.off += bytes.length;
  }
  out(): Uint8Array {
    return this.buf.subarray(0, this.off);
  }
}

class Reader {
  private bytes: Uint8Array;
  private view: DataView;
  private off = 0;
  constructor(data: ArrayBuffer | Uint8Array) {
    this.bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    this.view = new DataView(this.bytes.buffer, this.bytes.byteOffset, this.bytes.byteLength);
  }
  /** Bounds-check: un frame truncado/mentiroso (prefijo u16 mayor que lo que hay) lanza →
   *  decode() lo atrapa y devuelve null, en vez de aceptar datos corruptos silenciosamente. */
  private ensure(n: number): void {
    if (this.off + n > this.bytes.byteLength) throw new RangeError('lectura fuera de límites');
  }
  u8(): number {
    this.ensure(1);
    const v = this.view.getUint8(this.off);
    this.off += 1;
    return v;
  }
  u16(): number {
    this.ensure(2);
    const v = this.view.getUint16(this.off);
    this.off += 2;
    return v;
  }
  u32(): number {
    this.ensure(4);
    const v = this.view.getUint32(this.off);
    this.off += 4;
    return v;
  }
  i8(): number {
    this.ensure(1);
    const v = this.view.getInt8(this.off);
    this.off += 1;
    return v;
  }
  f64(): number {
    this.ensure(8);
    const v = this.view.getFloat64(this.off);
    this.off += 8;
    return v;
  }
  str(): string {
    const n = this.u16();
    this.ensure(n); // el prefijo de longitud no puede exceder lo que queda en el buffer
    const s = td.decode(this.bytes.subarray(this.off, this.off + n));
    this.off += n;
    return s;
  }
}

/**
 * GRACIA del salto (v11, D115 P4) + NADO (v12, D46/D116 P3): +3 bytes por entidad para reconciliar coyote/buffer
 * sin pop, sin gastar un f64. **v12 mete `swimming` en el bit2 de los FLAGS que ya existían → CERO bytes extra.**
 * (`swimming` DEBE viajar, como `grounded`: lleva HISTÉRESIS, así que es memoria y no una derivación pura — si el
 * cliente lo re-derivara, en la banda de la orilla divergiría del server.)
 * f64. Layout: 1 byte de FLAGS (bit0=grounded, bit1=jumpHeld, bit2=swimming), + 1 byte
 * `airTime` (ms, satura a 255 → coyote expirado, conductualmente idéntico a cualquier valor >COYOTE_S) + 1 byte
 * `jumpBuffer` (ms, con 255 como CENTINELA de `Infinity` = sin buffer; finito clampa a [0,254], >JUMP_BUFFER_S no dispara).
 */
type Grace = { grounded: boolean; jumpHeld: boolean; airTime: number; jumpBuffer: number; swimming: boolean };
function encU8ms(t: number): number {
  return Math.min(255, Math.max(0, Math.round(t * 1000)));
}
function encJumpBuffer(t: number): number {
  return Number.isFinite(t) ? Math.min(254, Math.max(0, Math.round(t * 1000))) : 255;
}
function encGrace(w: Writer, e: Grace): void {
  w.u8((e.grounded ? 1 : 0) | (e.jumpHeld ? 2 : 0) | (e.swimming ? 4 : 0));
  w.u8(encU8ms(e.airTime));
  w.u8(encJumpBuffer(e.jumpBuffer));
}
function decGrace(rd: Reader): Grace {
  const flags = rd.u8();
  const airTime = rd.u8() / 1000;
  const jb = rd.u8();
  return {
    grounded: (flags & 1) !== 0,
    jumpHeld: (flags & 2) !== 0,
    swimming: (flags & 4) !== 0,
    airTime,
    jumpBuffer: jb === 255 ? Infinity : jb / 1000,
  };
}

/**
 * COMBATE (v14, F2·A/D154): estado de ACCIÓN por entidad — +3 bytes (1 byte `actionKind` + u16
 * `actionElapsedMs`, ms desde el inicio; 0 cuando NONE). La FASE (startup/active/recovery) NO viaja:
 * cliente y servidor la derivan con `actionPhaseAt` (fuente única, resolución en ms → sub-tick). El
 * elapsed clampa a [0, 65535] ms — de sobra para acciones <1 s; nunca satura en la práctica.
 */
type Action = { actionKind: number; actionElapsedMs: number };
function encAction(w: Writer, e: Action): void {
  w.u8(e.actionKind & 0xff);
  w.u16(Math.min(65535, Math.max(0, Math.round(e.actionElapsedMs))));
}
function decAction(rd: Reader): Action {
  return { actionKind: rd.u8(), actionElapsedMs: rd.u16() };
}

/** Serializa un mensaje a binario (Uint8Array). */
export function encode(msg: NetMessage): Uint8Array {
  const w = new Writer();
  w.u8(msg.op);
  switch (msg.op) {
    // ---- C2S ----
    case C2S.HELLO:
      w.str(msg.ticket);
      w.u8(msg.protocol);
      w.str(msg.resumeToken ?? '');
      break;
    case C2S.INPUT:
      w.u32(msg.seq);
      w.i8(msg.f);
      w.i8(msg.r);
      w.f64(msg.yaw);
      w.f64(msg.dtMs);
      w.u8(msg.sprint ? 1 : 0); // bit de sprint (Ctrl) — server-authoritative
      w.u8(msg.jump ? 1 : 0); // bit de salto (v10, D115) — FLANCO latido; el server valida el suelo
      w.u8(msg.dash ? 1 : 0); // bit de dash (v16, D10) — FLANCO latido; el server valida tierra/estamina
      break;
    case C2S.INPUT_BUNDLE:
      // D148: los últimos N inputs pendientes, redundantes (canal no-confiable). Mismo layout que
      // INPUT por registro, precedidos por el conteo (u8: el bundle se capa muy por debajo de 255).
      w.u8(msg.inputs.length);
      for (const i of msg.inputs) {
        w.u32(i.seq);
        w.i8(i.f);
        w.i8(i.r);
        w.f64(i.yaw);
        w.f64(i.dtMs);
        w.u8(i.sprint ? 1 : 0);
        w.u8(i.jump ? 1 : 0);
        w.u8(i.dash ? 1 : 0); // v16: bit de dash (D10)
      }
      break;
    case C2S.RTC_SIGNAL:
      w.u8(msg.kind);
      w.str(msg.payload);
      break;
    case C2S.DEBUG_TP:
      w.f64(msg.x);
      w.f64(msg.z);
      break;
    case C2S.ATTACK:
      w.u8(msg.button);
      w.f64(msg.dtMs);
      break;
    case C2S.PING:
      w.f64(msg.t);
      break;
    case C2S.CHAT_SEND:
      w.str(msg.text);
      break;
    case C2S.BYE:
      break;
    case C2S.VOICE_SIGNAL:
      w.u32(msg.dstId);
      w.u8(msg.kind);
      w.str(msg.payload);
      break;
    case C2S.VOICE_STATE:
      w.u8(msg.flags);
      break;
    // ---- S2C ----
    case S2C.WELCOME:
      w.u32(msg.selfId);
      w.str(msg.instanceId);
      w.u8(msg.protocol);
      w.u8(msg.tickHz);
      w.u32(msg.worldSeed); // semilla global (F4 S4.1)
      w.u16(msg.entities.length);
      for (const e of msg.entities) {
        w.u32(e.id);
        w.str(e.handle);
        w.str(e.accentColor);
        w.f64(e.x);
        w.f64(e.z);
        w.f64(e.yaw);
        w.f64(e.vx);
        w.f64(e.vz);
        w.f64(e.y); // v10: estado vertical del salto
        w.f64(e.vy);
        encGrace(w, e); // v11: flags(grounded|jumpHeld) + airTime + jumpBuffer
        encAction(w, e); // v14: acción de combate (F2·A, D154)
        w.u8(Math.min(255, Math.max(0, Math.round(e.stamina)))); // v15: estamina (D28)
        w.u16(Math.min(65535, Math.max(0, Math.round(e.dashT * 1000)))); // v16: dash restante (D10, ms)
      }
      w.str(msg.atmosphere.biome);
      w.str(msg.atmosphere.weather.kind);
      w.f64(msg.atmosphere.weather.intensity);
      w.f64(msg.serverTime);
      w.str(msg.resumeToken);
      break;
    case S2C.DELTA:
      w.u32(msg.tick);
      w.u32(msg.ackSeq);
      w.u16(msg.entities.length);
      for (const e of msg.entities) {
        w.u32(e.id);
        w.f64(e.x);
        w.f64(e.z);
        w.f64(e.yaw);
        w.f64(e.vx);
        w.f64(e.vz);
        w.f64(e.y); // v10: estado vertical del salto (hot path)
        w.f64(e.vy);
        encGrace(w, e); // v11: flags(grounded|jumpHeld) + airTime + jumpBuffer
        encAction(w, e); // v14: acción de combate (F2·A, D154)
        w.u8(Math.min(255, Math.max(0, Math.round(e.stamina)))); // v15: estamina (D28)
        w.u16(Math.min(65535, Math.max(0, Math.round(e.dashT * 1000)))); // v16: dash restante (D10, ms)
      }
      break;
    case S2C.ENTITY_JOIN:
      w.u32(msg.entity.id);
      w.str(msg.entity.handle);
      w.str(msg.entity.accentColor);
      w.f64(msg.entity.x);
      w.f64(msg.entity.z);
      w.f64(msg.entity.yaw);
      w.f64(msg.entity.vx);
      w.f64(msg.entity.vz);
      w.f64(msg.entity.y); // v10: estado vertical del salto
      w.f64(msg.entity.vy);
      encGrace(w, msg.entity); // v11: flags(grounded|jumpHeld) + airTime + jumpBuffer
      encAction(w, msg.entity); // v14: acción de combate (F2·A, D154)
      w.u8(Math.min(255, Math.max(0, Math.round(msg.entity.stamina)))); // v15: estamina (D28)
      w.u16(Math.min(65535, Math.max(0, Math.round(msg.entity.dashT * 1000)))); // v16: dash restante (D10, ms)
      break;
    case S2C.ENTITY_LEAVE:
      w.u32(msg.id);
      break;
    case S2C.PONG:
      w.f64(msg.t);
      w.f64(msg.serverTime);
      break;
    case S2C.CHAT_MSG:
      w.u32(msg.id);
      w.str(msg.handle);
      w.str(msg.text);
      break;
    case S2C.ATMOSPHERE_UPDATE:
      w.str(msg.biome);
      w.str(msg.weather.kind);
      w.f64(msg.weather.intensity);
      break;
    case S2C.VOICE_SIGNAL:
      w.u32(msg.srcId);
      w.u8(msg.kind);
      w.str(msg.payload);
      break;
    case S2C.VOICE_STATE:
      w.u32(msg.id);
      w.u8(msg.flags);
      break;
    case S2C.RTC_SIGNAL:
      w.u8(msg.kind);
      w.str(msg.payload);
      break;
    case S2C.ERROR:
      w.u8(msg.code);
      w.str(msg.message);
      break;
    default:
      break; // opcodes reservados sin mensaje en F0 (SNAPSHOT/PORTAL_ENTER/INTERACT/ATMOSPHERE_EVENT/PRESENCE)
  }
  return w.out();
}

/** Deserializa binario; devuelve null si el mensaje no es válido. */
export function decode<T extends NetMessage = NetMessage>(
  data: ArrayBuffer | Uint8Array,
): T | null {
  try {
    const rd = new Reader(data);
    const op = rd.u8();
    switch (op) {
      // ---- C2S ----
      case C2S.HELLO: {
        const ticket = rd.str();
        const protocol = rd.u8();
        const resumeToken = rd.str();
        return { op, ticket, protocol, ...(resumeToken ? { resumeToken } : {}) } as T;
      }
      case C2S.INPUT: {
        const seq = rd.u32();
        const f = rd.i8();
        const r = rd.i8();
        const yaw = rd.f64();
        const dtMs = rd.f64();
        const sprint = rd.u8() === 1; // bit de sprint (Ctrl)
        const jump = rd.u8() === 1; // bit de salto (v10, D115) — leído ANTES del guard (consume el frame)
        const dash = rd.u8() === 1; // bit de dash (v16, D10) — leído ANTES del guard (consume el frame)
        // Un f64 no finito (NaN/±Infinity) en yaw/dtMs corrompe la posición autoritativa de
        // forma permanente (sin(NaN)→NaN, y el clamp de distancia no recupera: NaN>R es false)
        // y se difunde a todos por DELTA. Rechazar el frame es la validación de borde de §5.
        if (!Number.isFinite(yaw) || !Number.isFinite(dtMs)) return null;
        return { op, seq, f, r, yaw, dtMs, sprint, jump, dash } as T;
      }
      case C2S.INPUT_BUNDLE: {
        const n = rd.u8();
        const inputs = [];
        for (let i = 0; i < n; i++) {
          const seq = rd.u32();
          const f = rd.i8();
          const r = rd.i8();
          const yaw = rd.f64();
          const dtMs = rd.f64();
          const sprint = rd.u8() === 1;
          const jump = rd.u8() === 1;
          const dash = rd.u8() === 1; // v16: bit de dash (D10)
          // La MISMA validación de borde que INPUT: un f64 no finito envenena la sim → frame fuera.
          if (!Number.isFinite(yaw) || !Number.isFinite(dtMs)) return null;
          inputs.push({ seq, f, r, yaw, dtMs, sprint, jump, dash });
        }
        return { op, inputs } as T;
      }
      case C2S.RTC_SIGNAL: {
        const kind = rd.u8();
        if (!isRtcSignalKind(kind)) return null;
        return { op, kind, payload: rd.str() } as T;
      }
      case C2S.DEBUG_TP: {
        const x = rd.f64();
        const z = rd.f64();
        if (!Number.isFinite(x) || !Number.isFinite(z)) return null; // borde: coords no finitas fuera
        return { op, x, z } as T;
      }
      case C2S.ATTACK: {
        const button = rd.u8();
        const dtMs = rd.f64();
        if (!Number.isFinite(dtMs)) return null; // borde: dtMs no finito fuera (misma regla que INPUT)
        return { op, button, dtMs } as T;
      }
      case C2S.PING:
        return { op, t: rd.f64() } as T;
      case C2S.CHAT_SEND:
        return { op, text: rd.str() } as T;
      case C2S.BYE:
        return { op } as T;
      case C2S.VOICE_SIGNAL: {
        const dstId = asEntityId(rd.u32());
        const kind = rd.u8();
        if (!isVoiceSignalKind(kind)) return null; // frame malformado → rechazar
        return { op, dstId, kind, payload: rd.str() } as T;
      }
      case C2S.VOICE_STATE:
        return { op, flags: rd.u8() } as T;
      // ---- S2C ----
      case S2C.WELCOME: {
        const selfId = rd.u32();
        const instanceId = rd.str();
        const protocol = rd.u8();
        const tickHz = rd.u8();
        const worldSeed = rd.u32();
        const n = rd.u16();
        const entities = [];
        for (let i = 0; i < n; i++) {
          entities.push({
            id: asEntityId(rd.u32()),
            handle: rd.str(),
            accentColor: rd.str(),
            x: rd.f64(),
            z: rd.f64(),
            yaw: rd.f64(),
            vx: rd.f64(),
            vz: rd.f64(),
            y: rd.f64(), // v10: estado vertical
            vy: rd.f64(),
            ...decGrace(rd), // v11: grounded/jumpHeld (flags) + airTime + jumpBuffer
            ...decAction(rd), // v14: acción de combate (F2·A, D154)
            stamina: rd.u8(), // v15: estamina (D28)
            dashT: rd.u16() / 1000, // v16: dash restante (D10, ms → s)
          });
        }
        const biome = rd.str();
        const kind = rd.str();
        const intensity = rd.f64();
        const serverTime = rd.f64();
        const resumeToken = rd.str();
        return {
          op,
          selfId: asEntityId(selfId),
          instanceId,
          protocol,
          tickHz,
          worldSeed,
          entities,
          atmosphere: { biome, weather: safeWeatherFromWire(kind, intensity) },
          serverTime,
          resumeToken,
        } as T;
      }
      case S2C.DELTA: {
        const tick = rd.u32();
        const ackSeq = rd.u32();
        const n = rd.u16();
        const entities = [];
        for (let i = 0; i < n; i++)
          entities.push({
            id: asEntityId(rd.u32()),
            x: rd.f64(),
            z: rd.f64(),
            yaw: rd.f64(),
            vx: rd.f64(),
            vz: rd.f64(),
            y: rd.f64(), // v10: estado vertical (hot path)
            vy: rd.f64(),
            ...decGrace(rd), // v11: grounded/jumpHeld (flags) + airTime + jumpBuffer
            ...decAction(rd), // v14: acción de combate (F2·A, D154)
            stamina: rd.u8(), // v15: estamina (D28)
            dashT: rd.u16() / 1000, // v16: dash restante (D10, ms → s)
          });
        return { op, tick, ackSeq, entities } as T;
      }
      case S2C.ENTITY_JOIN:
        return {
          op,
          entity: {
            id: asEntityId(rd.u32()),
            handle: rd.str(),
            accentColor: rd.str(),
            x: rd.f64(),
            z: rd.f64(),
            yaw: rd.f64(),
            vx: rd.f64(),
            vz: rd.f64(),
            y: rd.f64(), // v10: estado vertical
            vy: rd.f64(),
            ...decGrace(rd), // v11: grounded/jumpHeld (flags) + airTime + jumpBuffer
            ...decAction(rd), // v14: acción de combate (F2·A, D154)
            stamina: rd.u8(), // v15: estamina (D28)
            dashT: rd.u16() / 1000, // v16: dash restante (D10, ms → s)
          },
        } as T;
      case S2C.ENTITY_LEAVE:
        return { op, id: asEntityId(rd.u32()) } as T;
      case S2C.PONG:
        return { op, t: rd.f64(), serverTime: rd.f64() } as T;
      case S2C.CHAT_MSG:
        return { op, id: asEntityId(rd.u32()), handle: rd.str(), text: rd.str() } as T;
      case S2C.ATMOSPHERE_UPDATE: {
        const biome = rd.str();
        const k = rd.str();
        const intensity = rd.f64();
        return { op, biome, weather: safeWeatherFromWire(k, intensity) } as T;
      }
      case S2C.VOICE_SIGNAL: {
        const srcId = asEntityId(rd.u32());
        const kind = rd.u8();
        if (!isVoiceSignalKind(kind)) return null; // frame malformado → rechazar
        return { op, srcId, kind, payload: rd.str() } as T;
      }
      case S2C.VOICE_STATE:
        return { op, id: asEntityId(rd.u32()), flags: rd.u8() } as T;
      case S2C.RTC_SIGNAL: {
        const kind = rd.u8();
        if (!isRtcSignalKind(kind)) return null;
        return { op, kind, payload: rd.str() } as T;
      }
      case S2C.ERROR:
        return { op, code: rd.u8(), message: rd.str() } as T;
      default:
        return null;
    }
  } catch {
    return null;
  }
}

export type { NetMessage, C2SMessage, S2CMessage };
