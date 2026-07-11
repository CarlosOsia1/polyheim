/** URLs del game-server para el cliente (con defaults de dev). */
export const netConfig = {
  apiUrl: import.meta.env.VITE_WORLD_API_URL ?? 'http://localhost:2567',
  wsUrl: import.meta.env.VITE_WORLD_WS_URL ?? 'ws://localhost:2567/world',
};

/** Render-delay de interpolación de remotas (ms): se renderiza el pasado reciente para
 *  suavizar entre snapshots. Compartido por RemotePlayers (avatares) y, a futuro, el
 *  audio espacial → deben usar el MISMO delay o se desincronizan boca/cuerpo. */
export const INTERP_DELAY_MS = 100;
