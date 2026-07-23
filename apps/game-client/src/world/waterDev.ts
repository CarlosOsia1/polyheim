/**
 * waterDev (D139/D141) — flags del agua toggleables EN RUNTIME (sin recargar → sin fantasmas de HMR, lección
 * D131/D134). Nació como BISECTOR de la cacería de fps (D139) y cerró la cacería (D140: acantilado de ocupación
 * de GPU). Estado tras las decisiones de Carlos (D141):
 *   - REFRACCIÓN: ya no existe (se quitó del shader al 100 % — no hay flag).
 *   - ESPUMA: **toggle OFICIAL, APAGADA POR DEFECTO** — la tecla `8` la ENCIENDE (2 worley + 2 warp por píxel:
 *     el otro gran peso del acantilado). Sobrevive aunque el resto del bisector se retire.
 *   - `4` agua entera · `5` olas · `7` lecturas de depth: instrumentos de diagnóstico (retirables al cerrar).
 * Al toggler, `Water.tsx` RECONSTRUYE los materiales (mismo patrón que el re-bake por WELCOME) — las features
 * apagadas NO se compilan (cero ALU/lecturas), que es lo que un uniform en 0 no logra.
 * ⚠️ Con `7` apagado la orilla pierde el recorte por depth (los lagos pintan su rejilla cuadrada): es un modo de
 * MEDICIÓN, no un look.
 */

export type WaterDevFlags = {
  /** `4` — agua entera visible (visible=false: ni draws ni updates de reflector; sin dispose → sin crash D133). */
  water: boolean;
  /** `5` — olas Gerstner (vertex). */
  waves: boolean;
  /** `7` — lecturas del depth-buffer (`viewportDepthTexture`: profundidad en metros, orilla, banda de espuma). */
  depthRead: boolean;
  /** `8` — espuma celular. ⭐ D141: OFF por defecto (decisión de Carlos); la tecla la enciende. */
  foam: boolean;
};

export const waterDev: WaterDevFlags = { water: true, waves: true, depthRead: true, foam: false };

let _version = 0;
const _subs = new Set<() => void>();

/** Versión monótona para `useSyncExternalStore` (cambia en cada toggle → los materiales se re-hornean). */
export function waterDevVersion(): number {
  return _version;
}

export function subscribeWaterDev(cb: () => void): () => void {
  _subs.add(cb);
  return () => _subs.delete(cb);
}

export function toggleWaterDev(k: keyof WaterDevFlags): void {
  waterDev[k] = !waterDev[k];
  _version++;
  for (const cb of _subs) cb();
  // Log para que el estado quede junto al fps que Carlos anota (instrumento de medición).
  console.log(
    `[waterDev] agua:${waterDev.water ? 'ON' : 'off'} olas:${waterDev.waves ? 'ON' : 'off'} depth:${waterDev.depthRead ? 'ON' : 'off'} espuma:${waterDev.foam ? 'ON' : 'off'}`,
  );
}
