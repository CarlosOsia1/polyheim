/**
 * Rastreador de bioma (S4.2, transversal) — muestrea el bioma bajo el jugador FUERA de React y expone,
 * por referencia, (a) el id del bioma actual para el HUD y (b) los PESOS de cielo para la atmósfera.
 * Determinista: `biomeAt`/`skyWeightsAt` del campo global `@polyheim/terrain` (Node=navegador bit a bit).
 *
 * No es un componente ni corre su propio timer: `tickBiomeTracker(delta)` se llama desde el `useFrame`
 * de `Atmosphere` y se AUTO-LIMITA a ~5 Hz (el bioma no cambia rápido; el cielo se promedia suave). El
 * cielo es COSMÉTICO y client-only (no viaja por red). Lo consumen: el HUD (`currentId`) y `Atmosphere`
 * (`skyWeights`); H6 sumará el sonido. Es 100% posicional: el bioma/cielo se descubren CAMINANDO.
 */

import { biomeAt, skyWeightsAt, SKY_IDS } from '@polyheim/terrain';
import { getNetClient } from '../net/useNet';
import { localPlayer } from './localPlayer';

/** Pesos de cielo (mismo orden que `SKY_IDS`, Σ=1) puros en un cielo: 1 en `skyId`, 0 en el resto. */
function pureSky(skyId: string): Float64Array {
  const w = new Float64Array(SKY_IDS.length);
  const i = SKY_IDS.indexOf(skyId);
  w[i >= 0 ? i : 0] = 1;
  return w;
}

/** Estado vivo del bioma bajo el jugador. Default = el claro-origen (pradera / cielo celeste puro). */
export const biomeTracker: {
  currentId: string;
  /** Pesos de cielo MOSTRADOS (orden `SKY_IDS`, Σ=1), suavizados por frame. Atmosphere promedia por estos. */
  skyWeights: Float64Array;
} = {
  currentId: 'pradera',
  skyWeights: pureSky('celeste'),
};

/** Pesos OBJETIVO: se remuestrean a 5 Hz; los mostrados los persiguen suave cada frame (D109, ATMO-1). */
const skyTarget = pureSky('celeste');

const SAMPLE_S = 0.2; // ~5 Hz: muestreo del OBJETIVO (el bioma no cambia por frame; barato)
// Constante de tiempo del suavizado exponencial de los pesos MOSTRADOS. Sin esto, Atmosphere consumía
// el objetivo escalonado a 5 Hz → cielo/niebla/luz/exposición congelados 12 frames y saltando de golpe
// (pulso rítmico al cruzar fronteras de cielo). Con τ≈0.25 s la transición es continua frame a frame y,
// de paso, amortigua los hitches. La suma se conserva (target y actual suman 1 → la mezcla también).
const SMOOTH_TAU = 0.25;
let accum = 0;

/** Avanza el muestreo del bioma. `delta` en segundos (del useFrame). */
export function tickBiomeTracker(delta: number): void {
  // 1) Remuestrear el OBJETIVO a ~5 Hz (bioma bajo el jugador → id para el HUD + pesos de cielo).
  accum += delta;
  if (accum >= SAMPLE_S) {
    accum = 0;
    if (localPlayer.ready) {
      const seed = getNetClient().worldSeed;
      biomeTracker.currentId = biomeAt(seed, localPlayer.x, localPlayer.z).id;
      skyWeightsAt(seed, localPlayer.x, localPlayer.z, skyTarget);
    }
  }
  // 2) Perseguir el objetivo CADA frame (mata el escalón de 5 Hz). Interpolación exponencial estable
  //    a cualquier fps: k = 1 − e^(−dt/τ). §7: cero asignaciones (bucle sobre arrays preexistentes).
  const k = 1 - Math.exp(-delta / SMOOTH_TAU);
  const w = biomeTracker.skyWeights;
  for (let i = 0; i < w.length; i++) w[i]! += (skyTarget[i]! - w[i]!) * k;
}
