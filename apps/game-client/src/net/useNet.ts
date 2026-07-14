/**
 * Acceso al cliente de red (singleton) + estado reactivo de presencia.
 *
 * F1: SOLO ticket anónimo del game-server (dev). La identidad real (Steam → JWT propio,
 * doc 22 §9) llegará como otro `TicketProvider` sin tocar el NetClient (DIP heredada).
 * El lado SSO/identidad y la voz P2P del prototipo se quedaron en OSIA (G3).
 */

import { useSyncExternalStore } from 'react';
import { NetClient } from './NetClient';
import { subscribeNet, getNetState, type NetState } from './store';

let client: NetClient | null = null;

/** Singleton del cliente de red (creado perezosamente, solo en navegador). */
export function getNetClient(): NetClient {
  if (!client) {
    client = new NetClient(); // ticket anónimo del game-server (F1)
  }
  return client;
}

/** Estado de presencia reactivo (status, selfId, roster). */
export function useNetState(): NetState {
  return useSyncExternalStore(subscribeNet, getNetState, getNetState);
}

/**
 * Semilla del mundo REACTIVA (número primitivo → snapshot estable). La consumen los componentes que HORNEAN
 * geometría por semilla (agua/bosque/scatter): al llegar el WELCOME re-renderizan UNA vez y re-hornean con la
 * semilla real. NO usar `getNetClient().worldSeed` capturado al montar (queda pegado al DEFAULT → mundo equivocado).
 */
const selectWorldSeed = (): number => getNetState().worldSeed;
export function useWorldSeed(): number {
  return useSyncExternalStore(subscribeNet, selectWorldSeed, selectWorldSeed);
}
