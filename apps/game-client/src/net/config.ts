/** URLs del game-server para el cliente (con defaults de dev). */
export const netConfig = {
  apiUrl: import.meta.env.VITE_WORLD_API_URL ?? 'http://localhost:2567',
  wsUrl: import.meta.env.VITE_WORLD_WS_URL ?? 'ws://localhost:2567/world',
};

/**
 * Render-delay de interpolación de remotos (ms) — ADAPTATIVO desde D147: NetClient lo ajusta al
 * jitter real de llegada entre estos límites (red limpia ≈ MIN, red sucia sube sola). El instante
 * de render lo da `net.remoteRenderTime()`: TODO consumidor de remotos (avatares, y a futuro audio
 * espacial/acciones) DEBE leer ese mismo reloj o se desincronizan entre sí.
 * MIN = 1 intervalo de snapshot (50 ms a 20 Hz) + margen mínimo; MAX = el delay fijo histórico +50 %.
 */
export const INTERP_DELAY_MIN_MS = 60;
export const INTERP_DELAY_MAX_MS = 150;
