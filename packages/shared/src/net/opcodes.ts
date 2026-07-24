/**
 * Opcodes del protocolo de red de OSIA (S0.4-H1).
 * Fuente única de verdad cliente↔servidor. Espejo de docs/05 y docs/10.
 * C2S = cliente→servidor (0x0X) · S2C = servidor→cliente (0x8X).
 */

export const C2S = {
  HELLO: 0x01,
  INPUT: 0x02,
  ACK: 0x03,
  PING: 0x04,
  CHAT_SEND: 0x05,
  PORTAL_ENTER: 0x06,
  INTERACT: 0x07,
  VOICE_SIGNAL: 0x08,
  BYE: 0x09,
  VOICE_STATE: 0x0a,
  /** Signaling del canal de juego WebRTC (D148): offer/ice del cliente, tunelizado por el WS. */
  RTC_SIGNAL: 0x0b,
  /** Ráfaga REDUNDANTE de inputs (D148): los últimos N pendientes — el canal no-confiable pierde
   *  paquetes y el server dedupa por seq. Viaja por el datachannel (y es válido también por WS). */
  INPUT_BUNDLE: 0x0c,
  /** DEBUG (D152, SOLO DEV): teletransporta la entidad a (x,z). El server lo IGNORA en producción
   *  (`config.isProd`). Herramienta de test (llegar al borde del mundo, a un mob en F2, etc.). Additivo:
   *  no cambia el handshake ni el contrato de entidades → no requiere subir PROTOCOL_VERSION. */
  DEBUG_TP: 0x0d,
  /** COMBATE (F2·A, D154): evento discreto de ATAQUE. El cliente PIDE atacar (`button`); el server
   *  decide la acción concreta (L1/L2/L3…) y su timing — jamás manda daño ni frames (G1/D103). */
  ATTACK: 0x0e,
} as const;

export const S2C = {
  WELCOME: 0x81,
  SNAPSHOT: 0x82,
  DELTA: 0x83,
  ENTITY_JOIN: 0x84,
  ENTITY_LEAVE: 0x85,
  PONG: 0x86,
  CHAT_MSG: 0x87,
  ATMOSPHERE_UPDATE: 0x88,
  ATMOSPHERE_EVENT: 0x89,
  VOICE_STATE: 0x8a,
  VOICE_SIGNAL: 0x8b, // NOTA: el par de VOICE_SIGNAL es 0x8b, NO 0x88 (ese es ATMOSPHERE_UPDATE)
  PRESENCE: 0x8c,
  /** Signaling del canal de juego WebRTC (D148): answer/ice del server, tunelizado por el WS. */
  RTC_SIGNAL: 0x8d,
  ERROR: 0x8e,
} as const;

/** Tipos de mensaje de signaling del canal WebRTC (D148). Numéricos por compacidad en el cable. */
export const RtcSignalKind = {
  OFFER: 1,
  ANSWER: 2,
  ICE: 3,
} as const;
export type RtcSignalKindValue = (typeof RtcSignalKind)[keyof typeof RtcSignalKind];
export function isRtcSignalKind(v: number): v is RtcSignalKindValue {
  return v === 1 || v === 2 || v === 3;
}

export type C2SOpcode = (typeof C2S)[keyof typeof C2S];
export type S2COpcode = (typeof S2C)[keyof typeof S2C];

/**
 * Códigos de error del frame binario ERROR (0x8E) — numéricos por compacidad en el cable.
 * Distinto de la taxonomía REST `ErrorCode` (string, docs/10 §5.1, en `rest/errors.ts`):
 * esto es nivel-cable del world-server; aquélla es el contrato HTTP del ecosistema.
 */
export const WireErrorCode = {
  BAD_TICKET: 1,
  PROTOCOL_MISMATCH: 2,
  INSTANCE_FULL: 3,
  RATE_LIMIT: 4,
  BAD_MESSAGE: 5,
  TIMEOUT: 6,
} as const;

export type WireErrorCodeValue = (typeof WireErrorCode)[keyof typeof WireErrorCode];
