/**
 * @polyheim/shared — Tipos, contrato de red y utilidades compartidas del juego.
 *
 * Extraído del prototipo OSIA (G3): SOLO el subconjunto de juego (net/ + world/ +
 * ids + texto). El lado social/vestíbulo/identidad del prototipo se quedó atrás
 * a propósito — Polyheim construye sus apps limpias encima de este contrato.
 */

// --- Identificadores de dominio (branded) ---
export * from './domain/ids';
export * from './domain/avatar';

// --- Contrato de red (mundo en tiempo real) ---
export * from './net/opcodes';
export * from './net/constants';
export * from './net/movement';
export * from './net/entities';
export * from './net/messages';
export * from './net/codec';
export * from './net/voiceState';
export * from './net/schemas/atmosphere';

// --- Combate (F2·A, D154/D156): parámetros por arma + máquina de acción pura (fases en ms, sub-tick) ---
export * from './combat/actions';
export * from './combat/weapons';

// --- Layout del mundo (obstáculos: render + spawn-safety) ---
export * from './world/layout';

// --- Utilidades de texto ---
export * from './text/sanitizeChat';

// --- Utilidades de entorno ---
export * from './util/env-list';

// --- Tipos del Motor de Atmósfera (única superficie de import) ---
// Re-exportados para que cliente y servidor consuman los MISMOS tipos del cielo
// desde @polyheim/shared. La lógica vive en @polyheim/atmosphere (pura); aquí solo
// el contrato.
export type {
  AtmosphereParams,
  AtmosphereKeyframe,
  AtmosphereEventPolicy,
  WeatherKind,
  WeatherState,
  RGB,
  Vec3,
} from '@polyheim/atmosphere';
