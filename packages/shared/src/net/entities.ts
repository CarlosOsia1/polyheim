/**
 * Entidades del mundo en el cable (S0.4-H1). Separado de `messages.ts` para que el
 * contrato `net/{opcodes,messages,entities,codec}` sea explícito (docs/10).
 */

import type { EntityId } from '../domain/ids';

/** Estado completo de una entidad (jugador). F0: posición + yaw. F1 (S1.8-H2): acento del pasaporte
 *  (identidad visible). Ola 2 M1: + velocidad (vx/vz) — el resume re-ancla la predicción con la
 *  MISMA inercia. v10 (D115): + estado VERTICAL (y altura integrada · vy · grounded) para el salto.
 *  Se envía en WELCOME/ENTITY_JOIN (cold path), NO en el DELTA por tick. */
export type EntityState = {
  id: EntityId;
  handle: string;
  /** Color de acento del residente (hex de la paleta de marca); tinte de avatar + nameplate. */
  accentColor: string;
  x: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  /** Altura integrada (v10): en SUELO = altura del terreno; en el AIRE, la posición vertical del salto. */
  y: number;
  /** Velocidad vertical (v10): 0 en suelo, >0 subiendo, <0 cayendo. Viaja para reconciliar sin snap. */
  vy: number;
  /** En el suelo (v10): DERIVADO por el server cada tick; baseline de reconciliación (mispredecir el
   *  grounded es causa nº1 de desync de salto). */
  grounded: boolean;
  /** GRACIA del salto (v11, D115 P4): tiempo en el aire para el COYOTE (s). Viaja para que la reconciliación
   *  la siembre del ancla en vez de reconstruirla como Infinity → sin pop cuando el ancla está en el aire. */
  airTime: number;
  /** GRACIA del salto (v11): tiempo del salto BUFFEREADO pendiente (s); `Infinity` = ninguno. */
  jumpBuffer: number;
  /** GRACIA del salto (v11): el bit de salto estaba pulsado el tick anterior (para el FLANCO al reconciliar). */
  jumpHeld: boolean;
  /** NADO (v12, D46/D116 P3): el cuerpo está en modo AGUA. VIAJA (no se re-deriva) porque lleva HISTÉRESIS
   *  —entra a WATER_ENTER_DEPTH, sale a WATER_EXIT_DEPTH—: es memoria, y si el cliente la re-derivara,
   *  en la banda de la orilla divergiría del server. Va GRATIS en el bit2 de los flags que ya existían. */
  swimming: boolean;
  /** COMBATE (v14, F2·A/D154): acción de combate EN CURSO (ActionKind; 0 = NONE). La decide el server
   *  (autoridad); el cliente la reproduce. La FASE (startup/active/recovery) NO viaja: se deriva de
   *  `actionKind` + `actionElapsedMs` con `actionPhaseAt` (fuente única, resolución en ms → sub-tick). */
  actionKind: number;
  /** COMBATE (v14): ms transcurridos desde el inicio de la acción (0 cuando NONE). El server lo avanza
   *  TICK_MS por tick y la entidad vuelve a NONE al superar la duración total (combat/actions.ts). */
  actionElapsedMs: number;
  /** ESTAMINA (v15, D28): recurso 0–100 de dash/sprint, server-authoritative + reconciliada (viaja como la posición). */
  stamina: number;
  /** DASH (v16, D10): segundos restantes del dash (0 = no dasheando), server-authoritative + reconciliado. */
  dashT: number;
};

/** Entidad en el hot path (DELTA): SIN handle — el nombre no cambia, no se reenvía cada tick.
 *  Lleva la velocidad (M1): con locomoción con peso, el replay de la reconciliación DEBE partir
 *  de la misma inercia que el server o la predicción diverge. v10 (D115): + y/vy/grounded para que
 *  el remoto se vea en el aire y la reconciliación vertical parta de la misma inercia. */
export type DeltaEntity = {
  id: EntityId;
  x: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  y: number;
  vy: number;
  grounded: boolean;
  /** GRACIA del salto (v11): coyote (airTime, s) + buffer (jumpBuffer, s; Infinity=ninguno) + jumpHeld (flanco).
   *  Viaja en el hot path para que la reconciliación del cliente NO reconstruya la gracia como Infinity (pop). */
  airTime: number;
  jumpBuffer: number;
  jumpHeld: boolean;
  /** NADO (v12, D46/D116 P3): el cuerpo está en modo AGUA. VIAJA (no se re-deriva) porque lleva HISTÉRESIS
   *  —entra a WATER_ENTER_DEPTH, sale a WATER_EXIT_DEPTH—: es memoria, y si el cliente la re-derivara,
   *  en la banda de la orilla divergiría del server. Va GRATIS en el bit2 de los flags que ya existían. */
  swimming: boolean;
  /** COMBATE (v14, F2·A/D154): acción en curso (ActionKind; 0 = NONE) + ms desde su inicio. En el hot
   *  path para que el remoto reproduzca el swing y la reconciliación del propio parta de la misma acción.
   *  La FASE se deriva con `actionPhaseAt` (resolución en ms, sub-tick) — no viaja. */
  actionKind: number;
  actionElapsedMs: number;
  /** ESTAMINA (v15, D28): recurso 0–100 de dash/sprint, server-authoritative + reconciliada (viaja como la posición). */
  stamina: number;
  /** DASH (v16, D10): segundos restantes del dash (0 = no dasheando), server-authoritative + reconciliado. */
  dashT: number;
};
