/**
 * Posición del jugador LOCAL en el mundo (S4.2) — singleton de módulo escrito por `Player.tsx` en su
 * `useFrame` (§7: se muta, no se asigna). Lo leen, por referencia y SIN provocar re-render de React, los
 * sistemas que muestrean el mundo bajo el jugador: el rastreador de bioma (cielo/sonido/HUD). Es la
 * posición RENDERIZADA (predicción + preview), la misma que ve el jugador.
 */
export const localPlayer = {
  x: 0,
  z: 0,
  /** false hasta el primer frame con avatar montado (evita muestrear (0,0) antes de tiempo). */
  ready: false,
};
