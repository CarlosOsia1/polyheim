/**
 * windMath (F4 S4.2-H4) — la MATEMÁTICA PURA del viento (SIN three): las constantes del mecido son las
 * EXACTAS del claro que Carlos aprobó (fuente única del FEEL) y la fórmula de ángulos. El shader
 * (`windNode`) replica esta fórmula en GPU; aquí vive testeable en Node y para cualquier consumidor
 * no-GPU. Cambiar cuánto/cómo se mece el mundo entero se hace SOLO aquí.
 */

export const WIND = {
  swayAmp: 0.0165, // amplitud del mecido principal (rad de inclinación de la copa)
  swaySecondaryAmp: 0.012, // segundo eje (movimiento orgánico, no péndulo puro)
  freqPrimary: 1.1,
  freqSecondary: 0.85,
  secondaryPhase: 1.2,
  phaseStep: 1.3, // desfase por índice de árbol (claro): bosque "vivo", no sincronizado
} as const;

/**
 * Ángulos de mecido (rad) en el instante `t` con desfase `phase` — la MISMA fórmula que el shader.
 * Determinista y puro.
 */
export function swayAngles(t: number, phase: number): { thetaX: number; thetaZ: number } {
  return {
    thetaX: Math.sin(t * WIND.freqPrimary + phase) * WIND.swayAmp,
    thetaZ: Math.sin(t * WIND.freqSecondary + phase + WIND.secondaryPhase) * WIND.swaySecondaryAmp,
  };
}
