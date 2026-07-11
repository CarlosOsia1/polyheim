/**
 * zoom — helpers PUROS del zoom estilo OptiFine (tecla C, NATIVO, no de TEST).
 *
 * OptiFine: mantener la tecla de zoom (C por defecto) hace un ZOOM ÓPTICO reduciendo el FOV de la
 * cámara (efecto telefoto ~4×) con transición suave, y baja la sensibilidad del ratón en proporción
 * para que la velocidad angular EN PANTALLA sea constante (apuntar con zoom queda preciso). Al soltar,
 * el FOV vuelve. Aquí replicamos ese comportamiento: `zoomedFovDeg` calcula el FOV objetivo con la
 * fórmula de zoom óptico real (no un simple ×factor), y `sensScaleForFov` da la escala de sensibilidad.
 *
 * Puro y determinista (trigonometría, sin estado ni DOM) → testeable. El suavizado del FOV y el
 * enganche a la cámara/ratón viven en `Player` (donde están la cámara y el mouse-look).
 */

/** Magnificación del zoom (telefoto): ~4× como el zoom por defecto de OptiFine. */
export const ZOOM_MAGNIFICATION = 4;
/** Suavizado exponencial del FOV al entrar/salir del zoom (mayor = más rápido). */
export const ZOOM_LAMBDA = 22;

const DEG_TO_HALF_RAD = Math.PI / 360; // (deg → rad) / 2, para trabajar con el semiángulo del FOV

/**
 * FOV (grados) al hacer zoom `mag×` sobre un FOV base. Zoom óptico REAL: el semiángulo se divide en el
 * espacio de la tangente (`atan(tan(base/2)/mag)`), no el ángulo — así 4× magnifica de verdad, sin la
 * distorsión de dividir el ángulo linealmente. Base 50° con 4× ⇒ ≈13.3°.
 */
export function zoomedFovDeg(baseFovDeg: number, mag: number = ZOOM_MAGNIFICATION): number {
  const half = baseFovDeg * DEG_TO_HALF_RAD;
  return Math.atan(Math.tan(half) / mag) / DEG_TO_HALF_RAD;
}

/**
 * Escala de sensibilidad del ratón para el FOV actual: `tan(fov/2) / tan(base/2)`. Mantiene constante
 * la velocidad angular en pantalla al hacer zoom (a 4× ⇒ ≈0.25 → apuntar preciso, como OptiFine).
 * Devuelve 1 sin zoom (fov == base).
 */
export function sensScaleForFov(curFovDeg: number, baseFovDeg: number): number {
  const base = Math.tan(baseFovDeg * DEG_TO_HALF_RAD);
  if (base <= 0) return 1;
  return Math.tan(curFovDeg * DEG_TO_HALF_RAD) / base;
}
