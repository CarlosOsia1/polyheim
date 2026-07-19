/**
 * Estado COMPARTIDO: ¿la cámara está bajo el agua? (S6). Fuente ÚNICA = `AtmosphereFX` (el mismo cruce que
 * dispara el tinte submarino, con histéresis). Lo LEEN los efectos aéreos que NO deben verse estando sumergido:
 * lluvia, nieve, arena (y a futuro cualquier VFX de cielo/clima). Solo-cliente, cosmético, cero asignaciones
 * (singleton mutado). No toca la sim ni la red.
 *
 * A diferencia de `swimDebug` (instrumento temporal de diagnóstico), esto es un contrato PERMANENTE entre el
 * post submarino y los efectos de clima — no se borra al confirmar el nado.
 */
export const underwater = { submerged: false };
