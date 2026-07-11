/**
 * settingsStore — preferencias del jugador que NO viven en el pasaporte (SSO) sino locales al Mundo:
 * hoy la DISTANCIA DE VISIÓN (preset del clipmap LOD, S4.2). Store externo mínimo (mismo patrón que
 * `perfStore`/`net/store`): el menú de ajustes (React) escribe; el `TerrainManager` (fuera de React) lo
 * lee por getter. Persiste en localStorage → se recuerda entre sesiones. El idioma NO vive aquí (usa la
 * cookie `osia.locale` que lee el server para SSR de i18n); el menú lo cambia aparte.
 *
 * Singleton por módulo (webpack dedupe): el menú y el terreno comparten la misma instancia.
 */

import { VIEW_DISTANCE_LEVELS, type ViewDistancePreset } from '../world/chunks/clipmap';

export type { ViewDistancePreset };
export const VIEW_DISTANCE_PRESETS = Object.keys(VIEW_DISTANCE_LEVELS) as ViewDistancePreset[];

export type Settings = {
  /** Preset de distancia de visión del terreno (mapea a `maxLevel` del clipmap). */
  viewDistance: ViewDistancePreset;
};

const STORAGE_KEY = 'polyheim.settings.v1';
const DEFAULT_SETTINGS: Settings = { viewDistance: 'lejos' };

function load(): Settings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    // Valida el preset contra la lista conocida (no confiar en el storage: puede venir viejo/corrupto).
    const vd =
      parsed.viewDistance && parsed.viewDistance in VIEW_DISTANCE_LEVELS
        ? parsed.viewDistance
        : DEFAULT_SETTINGS.viewDistance;
    return { viewDistance: vd };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

let current: Settings = load();
const listeners = new Set<() => void>();

export function getSettings(): Settings {
  return current;
}

export function setViewDistance(viewDistance: ViewDistancePreset): void {
  if (viewDistance === current.viewDistance) return;
  current = { ...current, viewDistance };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch {
      // storage lleno/bloqueado: la preferencia vive en memoria esta sesión (no rompemos el juego).
    }
  }
  for (const l of listeners) l();
}

export function subscribeSettings(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

// ---------- Lock de input mientras el menú de ajustes está abierto (no caminar con el menú abierto,
// mismo criterio que el chat). Flag de módulo simple (como `isChatTyping`); lo lee Player en useFrame. ----
let menuOpen = false;
export function setMenuOpen(v: boolean): void {
  menuOpen = v;
}
export function isMenuOpen(): boolean {
  return menuOpen;
}
