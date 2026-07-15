/**
 * Bus de DEBUG del nado y la cámara submarina (P3) — instrumento OBSERVABLE (regla D114: diagnosticar hasta la
 * raíz con una prueba que Carlos pueda VER, en vez de fixes a ciegas). Singleton de módulo que se MUTA (§7: cero
 * asignaciones por frame): lo escriben `Player.tsx` (estado del nado predicho) y `AtmosphereFX` (cámara), y lo
 * lee el `PerfHUD`. Es solo-cliente, cosmético y sin coste real.
 *
 * TEMPORAL: cuando el nado y la cámara submarina estén confirmados por los ojos de Carlos, esto se puede borrar
 * (o dejar tras un flag de debug). No toca la sim ni la red.
 */
export const swimDebug = {
  /** ¿La sim predicha dice que el jugador está NADANDO? (state.swimming del preview renderizado) */
  swimming: false,
  /** Altura RENDERIZADA del jugador (la que se dibuja). */
  playerY: 0,
  /** Cota de la lámina bajo el JUGADOR; NaN = tierra seca ahí. */
  waterY: NaN,
  /** Altura de la CÁMARA. */
  camY: 0,
  /** Cota de la lámina bajo la CÁMARA; NaN = no hay agua bajo la cámara. */
  camWaterY: NaN,
  /** ¿El post-proceso considera la cámara SUMERGIDA? (lo que dispara el tinte verde) */
  submerged: false,
};
