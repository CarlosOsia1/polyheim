/**
 * settingsStore — preferencias del jugador que NO viven en el pasaporte (SSO) sino LOCALES a este PC
 * (localStorage, decisión de Carlos D142: «configs personales de cada player, no del server»): distancia
 * de visión del terreno (preset del clipmap, S4.2), DISTANCIA DE DETALLE del entorno (D142 — árboles,
 * agua viva, y TODO detalle-por-distancia futuro: regla vinculante en CLAUDE.md), distancia de sombras y
 * las opciones del agua (olas/espuma/refracción, D141/D142). Store externo mínimo (mismo patrón que
 * `perfStore`/`net/store`): el menú de ajustes (React) escribe; los sistemas fuera de React leen por
 * getter o se suscriben (WorldTerrain, lod.ts). Persiste en localStorage → se recuerda entre sesiones.
 * El idioma NO vive aquí (cookie `osia.locale` para SSR de i18n).
 *
 * Singleton por módulo (dedupe del bundler): el menú y los sistemas comparten la misma instancia.
 */

import { VIEW_DISTANCE_LEVELS, type ViewDistancePreset } from '../world/chunks/clipmap';

export type { ViewDistancePreset };
export const VIEW_DISTANCE_PRESETS = Object.keys(VIEW_DISTANCE_LEVELS) as ViewDistancePreset[];

export type Settings = {
  /** Preset de distancia de visión del terreno (mapea a `maxLevel` del clipmap). */
  viewDistance: ViewDistancePreset;
  /** ⭐ DISTANCIA DE DETALLE del entorno (m, D142): donde TERMINA el fade de árboles y del agua viva
   *  (olas/espuma/destellos/malla fina). Gobierna TODO el detalle-por-distancia presente y futuro
   *  (regla en CLAUDE.md): los sistemas la leen de `world/lod.ts`, JAMÁS hardcodean metros. */
  detailDistance: number;
  /** Semiancho del frustum de sombra del sol (m). 64 = decisión de ojos D130; menos = +fps, −alcance. */
  shadowDistance: number;
  /** Olas Gerstner del agua. */
  waterWaves: boolean;
  /** Espuma celular del agua (D141: OFF por defecto — 2 worley + 2 warp por píxel). */
  waterFoam: boolean;
  /** Refracción del agua = ver el fondo a través (copia+lectura del framebuffer). D141 la quitó del
   *  default por el acantilado de GPU (D140); D142 la vuelve OPCIÓN de gráficos altos. */
  waterRefraction: boolean;
};

/** Rango del slider de detalle (m). Techo 240: LOAD_RADIUS del scatter escala hasta 5 chunks (pool con
 *  margen); más allá exigiría redimensionar pools (P-futuro). */
export const DETAIL_DISTANCE_MIN = 100;
export const DETAIL_DISTANCE_MAX = 240;
/** Rango de la distancia de sombras (m). */
export const SHADOW_DISTANCE_MIN = 32;
export const SHADOW_DISTANCE_MAX = 128;

/** ⭐ CONFIGURACIÓN RECOMENDADA (D142) = exactamente lo que Carlos calibró con ojos en S9/S10. */
export const RECOMMENDED_SETTINGS: Settings = {
  viewDistance: 'lejos',
  detailDistance: 165, // la línea de los árboles (D137)
  shadowDistance: 64, //  D130 («dibujemos las sombras a 64 m alrededor»)
  waterWaves: true,
  waterFoam: false, //    D141
  waterRefraction: false, // D141/D142 (opción de gráficos altos)
};

const STORAGE_KEY = 'polyheim.settings.v2';
const STORAGE_KEY_V1 = 'polyheim.settings.v1'; // migración: solo traía viewDistance

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Valida contra el storage (puede venir viejo/corrupto/manipulado): tipos, rangos y presets conocidos. */
function sanitize(parsed: Partial<Settings>): Settings {
  const d = RECOMMENDED_SETTINGS;
  return {
    viewDistance:
      parsed.viewDistance && parsed.viewDistance in VIEW_DISTANCE_LEVELS ? parsed.viewDistance : d.viewDistance,
    detailDistance:
      typeof parsed.detailDistance === 'number' && Number.isFinite(parsed.detailDistance)
        ? clamp(Math.round(parsed.detailDistance), DETAIL_DISTANCE_MIN, DETAIL_DISTANCE_MAX)
        : d.detailDistance,
    shadowDistance:
      typeof parsed.shadowDistance === 'number' && Number.isFinite(parsed.shadowDistance)
        ? clamp(Math.round(parsed.shadowDistance), SHADOW_DISTANCE_MIN, SHADOW_DISTANCE_MAX)
        : d.shadowDistance,
    waterWaves: typeof parsed.waterWaves === 'boolean' ? parsed.waterWaves : d.waterWaves,
    waterFoam: typeof parsed.waterFoam === 'boolean' ? parsed.waterFoam : d.waterFoam,
    waterRefraction: typeof parsed.waterRefraction === 'boolean' ? parsed.waterRefraction : d.waterRefraction,
  };
}

function load(): Settings {
  if (typeof window === 'undefined') return RECOMMENDED_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) return sanitize(JSON.parse(raw) as Partial<Settings>);
    const rawV1 = window.localStorage.getItem(STORAGE_KEY_V1); // migra el viewDistance viejo
    if (rawV1) return sanitize(JSON.parse(rawV1) as Partial<Settings>);
    return RECOMMENDED_SETTINGS;
  } catch {
    return RECOMMENDED_SETTINGS;
  }
}

let current: Settings = load();
const listeners = new Set<() => void>();

export function getSettings(): Settings {
  return current;
}

/** Actualiza (parcial), persiste y notifica. Fuente ÚNICA de escritura — el menú pasa por aquí. */
export function updateSettings(patch: Partial<Settings>): void {
  const next = sanitize({ ...current, ...patch });
  if (
    next.viewDistance === current.viewDistance &&
    next.detailDistance === current.detailDistance &&
    next.shadowDistance === current.shadowDistance &&
    next.waterWaves === current.waterWaves &&
    next.waterFoam === current.waterFoam &&
    next.waterRefraction === current.waterRefraction
  ) {
    return;
  }
  current = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch {
      // storage lleno/bloqueado: la preferencia vive en memoria esta sesión (no rompemos el juego).
    }
  }
  for (const l of listeners) l();
}

/** Compat: setter dedicado que ya usaba WorldTerrain/documentación previa. */
export function setViewDistance(viewDistance: ViewDistancePreset): void {
  updateSettings({ viewDistance });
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
