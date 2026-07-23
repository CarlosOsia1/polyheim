/**
 * Estado del world-server: tipo de conexión + contexto compartido (World) que las piezas
 * (http/handlers/loop) reciben por inyección. Separa el ESTADO del transporte y los handlers
 * (§1.1-S): antes todo vivía en index.ts (módulo-dios).
 */

import type { WebSocket } from 'ws';
import { asEntityId, type EntityId, type HeightSampler, type WaterSampler } from '@polyheim/shared';
import { surfaceHeightAt, waterLevelAt } from '@polyheim/terrain';
import { config } from './config';
import { Instance } from './instance';
import { WeatherDirector } from './weather';
import { TickMetrics } from './metrics';
import { createWeatherCheckpointStore, type WeatherCheckpointStore } from './weatherCheckpoint';
import type { TokenBucket } from './rateLimit';

export type Conn = {
  ws: WebSocket;
  entityId: EntityId | null;
  lastSeen: number; // último instante con señal del cliente (pong/mensaje) → timeout de heartbeat
  helloTimer?: ReturnType<typeof setTimeout>; // cierra el socket si no llega HELLO a tiempo
  chat?: TokenBucket; // anti-spam de chat (creado al primer mensaje)
  voiceBucket?: TokenBucket; // anti-flood del signaling de voz
  /** Canal de juego WebRTC (D148): peer + datachannel del HOT PATH. Ausente = WS-only (fallback). */
  rtc?: import('./rtc').ConnRtc;
};

export type World = {
  hub: Instance;
  /** Semilla global del mundo (F4 S4.1): viaja en WELCOME; el cliente deriva la altura del terreno. */
  worldSeed: number;
  /** Altura del terreno ligada a `worldSeed` (sim 2.5D + reubicación de spawn). */
  sampler: HeightSampler;
  director: WeatherDirector; // clima autoritativo + determinista
  metrics: TickMetrics;
  conns: Set<Conn>;
  peers: Map<EntityId, Conn>; // entityId → conn (ruteo O(1) del signaling de voz)
  graceTimers: Map<EntityId, ReturnType<typeof setTimeout>>; // borrado diferido tras una caída (resume)
  weatherCheckpoint: WeatherCheckpointStore; // reanudación del clima tras reinicio (S2-B4)
  atmosphereBroadcasts: number; // contador de difusiones de ATMOSPHERE_UPDATE (observabilidad, S2-C1)
  /** Acuña el siguiente EntityId (autoridad: el cliente nunca impone su id). */
  mintId: () => EntityId;
};

export function createWorld(): World {
  let next = 1;
  const worldSeed = config.worldSeed;
  // Sampler ligado a la semilla (cero asignaciones en el hot path: una sola closure por proceso).
  const sampler: HeightSampler = (x, z) => surfaceHeightAt(worldSeed, x, z);
  // Agua (P3, D46/D116): la MISMA fuente única determinista que usa el cliente (`waterLevelAt`) → el nado es
  // bit a bit idéntico en ambos lados. Devuelve la cota de la lámina o null (seco). Una closure por proceso.
  const water: WaterSampler = (x, z) => waterLevelAt(worldSeed, x, z)?.level ?? null;
  return {
    hub: new Instance('hub', sampler, worldSeed, water),
    worldSeed,
    sampler,
    director: new WeatherDirector(config.biome, Date.now, worldSeed),
    metrics: new TickMetrics(),
    conns: new Set<Conn>(),
    peers: new Map(),
    graceTimers: new Map(),
    weatherCheckpoint: createWeatherCheckpointStore(config.databaseUrl),
    atmosphereBroadcasts: 0,
    mintId: () => asEntityId(next++),
  };
}
