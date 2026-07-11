/** Configuración del game-server desde el entorno (con defaults de dev). */

import {
  DEV_WORLD_TICKET_SECRET,
  WORLD_TICKET_MIN_SECRET_LEN,
  DEFAULT_WORLD_SEED,
  parseCsvList,
} from '@polyheim/shared';

const envList = (name: string, fallback: string): string[] =>
  parseCsvList(process.env[name] ?? fallback);

const port = Number(process.env.WORLD_SERVER_PORT ?? 2567);
const isProd = process.env.NODE_ENV === 'production';

/**
 * Emisión ANÓNIMA de tickets (`POST /world/tickets`): la vía de DEV de F1 para entrar al mundo
 * local sin cuentas. En prod los tickets los emitirá el servicio de auth (Steam → JWT propio,
 * doc 22 §9); dejar el endpoint anónimo vivo permitiría entrar/suplantar un handle sin cuenta.
 * Por eso: dev = permitido, prod = PROHIBIDO (y encenderlo explícito en prod es error fatal,
 * ver guard abajo).
 */
const allowAnonEnv = process.env.WORLD_ALLOW_ANON_TICKETS;
const allowAnonTickets = allowAnonEnv === 'true' ? true : allowAnonEnv === 'false' ? false : !isProd;

export const config = {
  port,
  ticketSecret: process.env.WORLD_TICKET_SECRET ?? DEV_WORLD_TICKET_SECRET,
  corsOrigins: envList('WORLD_CORS_ORIGINS', 'http://localhost:5173'), // Vite dev (D106)
  biome: process.env.WORLD_BIOME ?? 'bosque-celeste', // bioma FIJO del mundo compartido
  // Semilla global del mundo (F4 S4.1): la comparten el clima determinista y el terreno procedural.
  worldSeed: Number(process.env.WORLD_SEED ?? DEFAULT_WORLD_SEED) || DEFAULT_WORLD_SEED,
  isProd,
  allowAnonTickets,
  // URL pública del WS que se devuelve al cliente. En prod: wss://ws.tu-dominio/world
  publicWsUrl: process.env.WORLD_PUBLIC_WS_URL ?? `ws://localhost:${port}/world`,
  // Checkpoint de clima durable: si está ausente, el game-server corre SIN DB (NullStore).
  databaseUrl: process.env.DATABASE_URL,
} as const;

// Seguridad (§8): en PRODUCCIÓN el secret no puede ser el default NI uno débil. Un HS256
// con secret corto/baja entropía se fuerza por fuerza bruta → suplantación de tickets.
if (
  config.isProd &&
  (config.ticketSecret === DEV_WORLD_TICKET_SECRET ||
    config.ticketSecret.length < WORLD_TICKET_MIN_SECRET_LEN)
) {
  throw new Error(
    `WORLD_TICKET_SECRET ausente, default inseguro, o demasiado corto (<${WORLD_TICKET_MIN_SECRET_LEN} chars) en producción — configura uno robusto.`,
  );
}

// Seguridad: encender la emisión anónima de tickets en producción es un fallo fatal, no una
// opción. El endpoint anónimo dejaría entrar al mundo (y suplantar cualquier handle) sin cuenta;
// en prod los tickets los emite el servicio de auth (doc 22 §9). Fallar ruidoso evita el pie de bala.
if (config.isProd && allowAnonEnv === 'true') {
  throw new Error(
    'WORLD_ALLOW_ANON_TICKETS=true en producción: prohibido. Los tickets del mundo los emite apps/api autenticado; el endpoint anónimo permitiría entrada/suplantación sin cuenta.',
  );
}
