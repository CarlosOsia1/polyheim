/**
 * Canal de juego WebRTC del world-server (D148) — el HOT PATH (INPUT↑ / DELTA↓) sobre un
 * DataChannel NO-CONFIABLE y SIN ORDEN (maxRetransmits 0, unordered), como los grandes: TCP/WS
 * sufre head-of-line blocking (un paquete perdido retiene TODOS los siguientes); en UDP/SCTP un
 * snapshot perdido simplemente no llega y el siguiente lo cubre (la interpolación D147 ya lo
 * tolera y el INPUT_BUNDLE es redundante a propósito).
 *
 * ARQUITECTURA (patrón estándar «canal de control + canal de estado»):
 *  - El WS SIGUE SIENDO el canal de CONTROL (HELLO/WELCOME/JOIN/LEAVE/chat/voz/clima): confiable
 *    y en orden, como debe ser. El signaling del datachannel viaja POR el WS (como el de voz).
 *  - El datachannel lleva SOLO el hot path. Si no levanta (navegador raro, red que bloquea UDP,
 *    módulo nativo ausente), NADA se rompe: todo cae al WS como hasta hoy (fallback transparente).
 *  - DTLS trae sus certificados propios (WebRTC) → CERO infraestructura TLS extra en dev.
 *
 * `node-datachannel` (libdatachannel) se carga PEREZOSO y a prueba de fallos: si el binario nativo
 * no está (plataforma sin prebuilt), el server sigue 100 % funcional por WS.
 */

import { S2C, C2S, RtcSignalKind, decode, type C2SMessage, type RtcSignalMsg } from '@polyheim/shared';
import { log } from './logger';
import { send } from './send';
import type { Conn, World } from './state';

/** Tope de tamaño del payload de signaling (SDP/ICE ~2-6 KB reales) — anti amplificación, como voz. */
const MAX_RTC_PAYLOAD_BYTES = 20000;

type Ndc = typeof import('node-datachannel');
let ndcPromise: Promise<Ndc | null> | null = null;
/** Carga perezosa y a prueba de fallos del módulo nativo (sin él, el server queda WS-only). */
function loadNdc(): Promise<Ndc | null> {
  ndcPromise ??= import('node-datachannel').catch((e: unknown) => {
    log.warn({ err: String(e) }, 'node-datachannel no disponible: canal de juego WS-only');
    return null;
  });
  return ndcPromise;
}

/** Estado RTC de una conexión (vive en `Conn.rtc`). Tipos laxos a propósito: el módulo es opcional. */
export type ConnRtc = {
  pc: import('node-datachannel').PeerConnection;
  dc: import('node-datachannel').DataChannel | null;
};

/**
 * Maneja un C2S RTC_SIGNAL (offer/ice del cliente, llegado por WS). El answer/ice de vuelta
 * salen también por WS (S2C RTC_SIGNAL). El PeerConnection se crea al primer OFFER.
 */
export async function onRtcSignal(world: World, conn: Conn, msg: RtcSignalMsg): Promise<void> {
  if (conn.entityId === null) return;
  if (msg.payload.length > MAX_RTC_PAYLOAD_BYTES) return; // borde anti-abuso (mismo criterio que voz)
  const ndc = await loadNdc();
  if (!ndc) return; // sin módulo nativo: el cliente nunca recibe answer → se queda en WS (fallback)
  if (conn.ws.readyState !== 1 /* OPEN */) return; // la conexión murió mientras cargaba el módulo

  try {
    if (msg.kind === RtcSignalKind.OFFER) {
      // Re-OFFER (reconexión del pc del cliente): descartar el peer anterior.
      closeRtc(conn);
      const parsed = JSON.parse(msg.payload) as { sdp?: string };
      if (typeof parsed.sdp !== 'string') return;
      const pc = new ndc.PeerConnection(`game-${conn.entityId}`, { iceServers: [] });
      conn.rtc = { pc, dc: null };
      pc.onLocalDescription((sdp: string, type: string) => {
        send(conn.ws, { op: S2C.RTC_SIGNAL, kind: RtcSignalKind.ANSWER, payload: JSON.stringify({ sdp, type }) });
      });
      pc.onLocalCandidate((candidate: string, mid: string) => {
        send(conn.ws, { op: S2C.RTC_SIGNAL, kind: RtcSignalKind.ICE, payload: JSON.stringify({ candidate, mid }) });
      });
      pc.onDataChannel((dc) => {
        // Un solo canal («game»). Mensajes: SOLO el hot path C2S (INPUT_BUNDLE) — cualquier otro
        // opcode por aquí se ignora (el canal no-confiable jamás lleva control).
        if (conn.rtc) conn.rtc.dc = dc;
        dc.onMessage((data: string | ArrayBuffer | Buffer) => {
          if (typeof data === 'string') return;
          onDcMessage(world, conn, data instanceof ArrayBuffer ? new Uint8Array(data) : data);
        });
        dc.onClosed(() => {
          if (conn.rtc?.dc === dc) conn.rtc.dc = null;
        });
      });
      // libdatachannel genera el ANSWER automáticamente al fijar el OFFER remoto.
      pc.setRemoteDescription(parsed.sdp, 'offer' as never);
    } else if (msg.kind === RtcSignalKind.ICE) {
      const parsed = JSON.parse(msg.payload) as { candidate?: string; mid?: string };
      if (typeof parsed.candidate !== 'string') return;
      conn.rtc?.pc.addRemoteCandidate(parsed.candidate, parsed.mid ?? '0');
    }
    // ANSWER del cliente no existe en este flujo (el cliente SIEMPRE ofrece; el server contesta).
  } catch (e) {
    log.warn({ id: conn.entityId, err: String(e) }, 'rtc signaling falló (la conexión sigue por WS)');
    closeRtc(conn);
  }
}

/** Router del datachannel: SOLO INPUT_BUNDLE (hot path C2S). Redundante → dedup en enqueueInput. */
function onDcMessage(world: World, conn: Conn, raw: Uint8Array): void {
  if (conn.entityId === null || raw.length === 0 || raw[0] !== C2S.INPUT_BUNDLE) return;
  const msg = decode<C2SMessage>(raw);
  if (!msg || msg.op !== C2S.INPUT_BUNDLE) return;
  conn.lastSeen = Date.now(); // el datachannel también es señal de vida (heartbeat)
  for (const i of msg.inputs) world.hub.enqueueInput(conn.entityId, i);
}

/** Intenta enviar `data` por el datachannel; true si salió. El loop cae a WS si devuelve false. */
export function trySendRtc(conn: Conn, data: Uint8Array): boolean {
  const dc = conn.rtc?.dc;
  if (!dc) return false;
  try {
    if (!dc.isOpen()) return false;
    dc.sendMessageBinary(Buffer.from(data.buffer, data.byteOffset, data.byteLength));
    return true;
  } catch {
    return false; // canal moribundo: el DELTA de este tick sale por WS y el onClosed limpiará
  }
}

/** Cierra y limpia el peer RTC de una conexión (close/bye/re-offer). Idempotente. */
export function closeRtc(conn: Conn): void {
  const rtc = conn.rtc;
  if (!rtc) return;
  conn.rtc = undefined;
  try {
    rtc.dc?.close();
  } catch {
    /* ya cerrado */
  }
  try {
    rtc.pc.close();
  } catch {
    /* ya cerrado */
  }
}
