/**
 * Mensajes del protocolo. Tipados al opcode para que cliente y servidor compartan
 * exactamente la misma forma. Se serializan en BINARIO (ver codec.ts).
 */

import { C2S, S2C } from './opcodes';
import type { WireErrorCodeValue, RtcSignalKindValue } from './opcodes';
import type { WeatherState } from '@polyheim/atmosphere';
import type { EntityId } from '../domain/ids';
import type { EntityState, DeltaEntity } from './entities';
import type { VoiceSignalKind } from './voiceState';

export type { EntityState, DeltaEntity };

/** Estado de atmósfera autoritativo del mundo: bioma + clima (WeatherState es el tipo canónico). */
export type AtmosphereState = { biome: string; weather: WeatherState };

// ---- Cliente → Servidor ----
export type HelloMsg = { op: typeof C2S.HELLO; ticket: string; protocol: number; resumeToken?: string };
export type InputMsg = { op: typeof C2S.INPUT; seq: number; f: number; r: number; yaw: number; dtMs: number; sprint: boolean; jump: boolean; dash: boolean };
export type PingMsg = { op: typeof C2S.PING; t: number };
export type ChatSendMsg = { op: typeof C2S.CHAT_SEND; text: string };
export type ByeMsg = { op: typeof C2S.BYE };
/** Voz P2P: el cliente tuneliza SDP/ICE hacia otro par (dstId); el server reescribe a S2C. */
export type VoiceSignalMsg = { op: typeof C2S.VOICE_SIGNAL; dstId: EntityId; kind: VoiceSignalKind; payload: string };
/** Estado de voz propio (bits: 1=mic 2=hablando 4=sordo) anunciado al roster. */
export type VoiceStateMsg = { op: typeof C2S.VOICE_STATE; flags: number };

/** Un input dentro del BUNDLE redundante (D148): el cuerpo del INPUT sin el opcode. */
export type BundledInput = { seq: number; f: number; r: number; yaw: number; dtMs: number; sprint: boolean; jump: boolean; dash: boolean };
/** Ráfaga redundante de inputs para el canal NO-CONFIABLE (D148): los últimos N pendientes por
 *  frame — si un datagrama se pierde, el siguiente re-trae esos seqs y el server dedupa (O(1)). */
export type InputBundleMsg = { op: typeof C2S.INPUT_BUNDLE; inputs: BundledInput[] };
/** DEBUG (D152, solo dev): teletransporte de la entidad propia a (x,z). El server lo ignora en prod. */
export type DebugTpMsg = { op: typeof C2S.DEBUG_TP; x: number; z: number };
/** COMBATE (F2·A, D154): evento discreto de ATAQUE. El cliente PIDE atacar con `button` (0 = ligero,
 *  único en F2·A; 1 = fuerte, reservado) — el server decide la ACCIÓN (L1/L2/L3…) y su timing (G1/D103:
 *  el cliente no manda daño ni frames). `dtMs` = timing sub-tick del input (como INPUT); reservado para
 *  el arranque SUB-TICK del parry en F2·B (en F2·A el server timestampa la acción al tick). */
export type AttackMsg = { op: typeof C2S.ATTACK; button: number; dtMs: number };
/** Signaling WebRTC del canal de juego (D148), tunelizado por el WS (como el de voz). */
export type RtcSignalMsg = { op: typeof C2S.RTC_SIGNAL; kind: RtcSignalKindValue; payload: string };
export type RtcSignalRelayMsg = { op: typeof S2C.RTC_SIGNAL; kind: RtcSignalKindValue; payload: string };

export type C2SMessage = HelloMsg | InputMsg | InputBundleMsg | PingMsg | ChatSendMsg | ByeMsg | VoiceSignalMsg | VoiceStateMsg | RtcSignalMsg | DebugTpMsg | AttackMsg;

// ---- Servidor → Cliente ----
export type WelcomeMsg = {
  op: typeof S2C.WELCOME;
  selfId: EntityId;
  instanceId: string;
  protocol: number;
  tickHz: number;
  worldSeed: number; // semilla global del mundo (F4 S4.1) → el cliente deriva la altura del terreno
  entities: EntityState[];
  atmosphere: AtmosphereState; // estado de clima/bioma actual (sync inmediato al entrar)
  serverTime: number; // hora del server (ms) → sincroniza el ciclo día/noche entre clientes
  resumeToken: string; // para re-adoptar esta entidad si hay una reconexión (grace window)
};
/** El server dicta el clima (autoritativo); todos los clientes lo sincronizan. */
export type AtmosphereUpdateMsg = { op: typeof S2C.ATMOSPHERE_UPDATE; biome: string; weather: WeatherState };
export type DeltaMsg = { op: typeof S2C.DELTA; tick: number; ackSeq: number; entities: DeltaEntity[] };
export type EntityJoinMsg = { op: typeof S2C.ENTITY_JOIN; entity: EntityState };
export type EntityLeaveMsg = { op: typeof S2C.ENTITY_LEAVE; id: EntityId };
export type PongMsg = { op: typeof S2C.PONG; t: number; serverTime: number };
export type ChatBroadcastMsg = { op: typeof S2C.CHAT_MSG; id: EntityId; handle: string; text: string };
/** Voz P2P relayada: SDP/ICE de srcId (inyectado por el server, anti-spoof). */
export type VoiceSignalRelayMsg = { op: typeof S2C.VOICE_SIGNAL; srcId: EntityId; kind: VoiceSignalKind; payload: string };
/** Estado de voz de otro par (id) difundido al roster. */
export type VoiceStateRelayMsg = { op: typeof S2C.VOICE_STATE; id: EntityId; flags: number };
export type ErrorMsg = { op: typeof S2C.ERROR; code: WireErrorCodeValue; message: string };

export type S2CMessage =
  | WelcomeMsg
  | DeltaMsg
  | EntityJoinMsg
  | EntityLeaveMsg
  | PongMsg
  | ChatBroadcastMsg
  | AtmosphereUpdateMsg
  | VoiceSignalRelayMsg
  | VoiceStateRelayMsg
  | RtcSignalRelayMsg
  | ErrorMsg;

export type NetMessage = C2SMessage | S2CMessage;
