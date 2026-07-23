/**
 * settingsStore — preferencias del jugador que NO viven en el pasaporte (SSO) sino LOCALES a este PC
 * (localStorage, decisión de Carlos D142: «configs personales de cada player, no del server»): distancia
 * de visión del terreno (preset del clipmap, S4.2), DISTANCIA DE DETALLE del entorno (D142 — árboles,
 * agua viva y TODO detalle-por-distancia futuro: regla vinculante en CLAUDE.md), sombras (distancia +
 * calidad del mapa), escala de resolución, agua (olas/espuma/refracción/reflejos) y alcance del agua de
 * ríos (D143). Store externo mínimo (mismo patrón que `perfStore`/`net/store`): el menú (React) escribe;
 * los sistemas fuera de React leen por getter o se suscriben (WorldTerrain, lod.ts, Atmosphere, Water).
 *
 * ⛔ VETADO (decisión de Carlos, D143): densidad de vegetación como ajuste. «Esto es un MMO online, todos
 * deben ver lo mismo» — y además los árboles TIENEN COLISIÓN (treeCollidersNearInto): un jugador sin el
 * árbol chocaría contra aire. El detalle-por-distancia (fade) sí es ajustable; la EXISTENCIA de cosas, no.
 *
 * Singleton por módulo (dedupe del bundler): el menú y los sistemas comparten la misma instancia.
 */

import { VIEW_DISTANCE_LEVELS, type ViewDistancePreset } from '../world/chunks/clipmap';

export type { ViewDistancePreset };
export const VIEW_DISTANCE_PRESETS = Object.keys(VIEW_DISTANCE_LEVELS) as ViewDistancePreset[];

/** Calidad del REFLEJO planar del agua (resolución del render target; el mapeo a escalas vive en Water.tsx). */
export type ReflectionQuality = 'baja' | 'media' | 'alta';
export const REFLECTION_QUALITIES: readonly ReflectionQuality[] = ['baja', 'media', 'alta'];

/** MODO del reflejo del agua (D150, C6): `sspr` = espacio de pantalla (DEFAULT desde v4, confirmado por
 *  ojos de Carlos — raymarch contra el framebuffer: casi gratis, cielo reflejado a cualquier ángulo);
 *  `planar` = reflector clásico (re-render de escena, más caro; queda como comparación mientras la beta
 *  del SSPR madura). Solo aplica con `waterReflections` encendido. */
export type ReflectionMode = 'planar' | 'sspr';
export const REFLECTION_MODES: readonly ReflectionMode[] = ['planar', 'sspr'];

/** Tamaños válidos del shadow map (px). */
export const SHADOW_MAP_SIZES = [1024, 2048, 4096] as const;
export type ShadowMapSize = (typeof SHADOW_MAP_SIZES)[number];

export type Settings = {
  /** Preset de distancia de visión del terreno (mapea a `maxLevel` del clipmap). */
  viewDistance: ViewDistancePreset;
  /** ⭐ DISTANCIA DE DETALLE del entorno (m, D142): donde TERMINA el fade de árboles y del agua viva.
   *  Gobierna TODO el detalle-por-distancia presente y futuro (regla en CLAUDE.md): se lee de `world/lod.ts`. */
  detailDistance: number;
  /** Semiancho del frustum de sombra del sol (m). 64 = decisión de ojos D130. */
  shadowDistance: number;
  /** Calidad de sombras: tamaño del shadow map (px). Más = bordes más nítidos, más costo (D143). */
  shadowMapSize: ShadowMapSize;
  /** Escala de RESOLUCIÓN de render (0.5–1 × el dpr nativo). La palanca de fps más grande (D143). */
  renderScale: number;
  /** Olas Gerstner del agua. */
  waterWaves: boolean;
  /** Espuma celular del agua (D141: OFF por defecto — 2 worley + 2 warp por píxel). */
  waterFoam: boolean;
  /** Refracción del agua = ver el fondo a través (copia+lectura del framebuffer). Gráficos altos (D142). */
  waterRefraction: boolean;
  /** Reflejos planares del agua (lagos + RÍO — el del río va ON por defecto, decisión de Carlos D143). */
  waterReflections: boolean;
  /** Calidad (resolución) de esos reflejos. */
  reflectionQuality: ReflectionQuality;
  /** Modo del reflejo (D150): clásico (planar) o espacio de pantalla (sspr, BETA). */
  reflectionMode: ReflectionMode;
  /** Alcance de render del agua de RÍOS (m, D135/D136: 320 por defecto; la niebla esconde el resto). */
  riverWaterDistance: number;
};

/** Rangos de sliders. Detalle: techo 240 (LOAD_RADIUS del scatter escala hasta 5 chunks). */
export const DETAIL_DISTANCE_MIN = 100;
export const DETAIL_DISTANCE_MAX = 240;
export const SHADOW_DISTANCE_MIN = 32;
export const SHADOW_DISTANCE_MAX = 128;
export const RENDER_SCALE_MIN = 0.5;
export const RENDER_SCALE_MAX = 1;
export const RIVER_WATER_DIST_MIN = 160;
export const RIVER_WATER_DIST_MAX = 520;

export type GraphicsPreset = 'bajo' | 'medio' | 'alto' | 'ultra';
export const GRAPHICS_PRESET_IDS: readonly GraphicsPreset[] = ['bajo', 'medio', 'alto', 'ultra'];

/** ⭐ PRESETS DE GRÁFICOS (D143). «medio» = LA CONFIGURACIÓN RECOMENDADA (lo calibrado con ojos S9/S10,
 *  con reflejos ON — decisión de Carlos). «ultra» enciende todo lo caro (refracción, espuma, 4k shadows). */
export const GRAPHICS_PRESETS: Record<GraphicsPreset, Settings> = {
  bajo: {
    viewDistance: 'media',
    detailDistance: 100,
    shadowDistance: 32,
    shadowMapSize: 1024,
    renderScale: 0.75,
    waterWaves: false,
    waterFoam: false,
    waterRefraction: false,
    waterReflections: false,
    reflectionQuality: 'baja',
    reflectionMode: 'sspr',
    riverWaterDistance: 200,
  },
  medio: {
    viewDistance: 'lejos',
    detailDistance: 165,
    shadowDistance: 64,
    shadowMapSize: 2048,
    renderScale: 1,
    waterWaves: true,
    waterFoam: false,
    waterRefraction: false,
    waterReflections: true,
    reflectionQuality: 'media',
    reflectionMode: 'sspr',
    riverWaterDistance: 320,
  },
  alto: {
    viewDistance: 'lejos',
    detailDistance: 200,
    shadowDistance: 96,
    shadowMapSize: 2048,
    renderScale: 1,
    waterWaves: true,
    waterFoam: true,
    waterRefraction: false,
    waterReflections: true,
    reflectionQuality: 'media',
    reflectionMode: 'sspr',
    riverWaterDistance: 400,
  },
  ultra: {
    viewDistance: 'epica',
    detailDistance: 240,
    shadowDistance: 128,
    shadowMapSize: 4096,
    renderScale: 1,
    waterWaves: true,
    waterFoam: true,
    waterRefraction: true,
    waterReflections: true,
    reflectionQuality: 'alta',
    reflectionMode: 'sspr',
    riverWaterDistance: 520,
  },
};

/** La RECOMENDADA (botón «restaurar recomendado» + defaults de primer arranque) = preset «medio». */
export const RECOMMENDED_SETTINGS: Settings = GRAPHICS_PRESETS.medio;

/** ¿Los ajustes actuales coinciden EXACTOS con un preset? (para resaltar el botón en el menú). */
export function matchingPreset(s: Settings): GraphicsPreset | null {
  for (const id of GRAPHICS_PRESET_IDS) {
    const p = GRAPHICS_PRESETS[id];
    if (
      p.viewDistance === s.viewDistance &&
      p.detailDistance === s.detailDistance &&
      p.shadowDistance === s.shadowDistance &&
      p.shadowMapSize === s.shadowMapSize &&
      p.renderScale === s.renderScale &&
      p.waterWaves === s.waterWaves &&
      p.waterFoam === s.waterFoam &&
      p.waterRefraction === s.waterRefraction &&
      p.waterReflections === s.waterReflections &&
      p.reflectionQuality === s.reflectionQuality &&
      p.riverWaterDistance === s.riverWaterDistance
    ) {
      return id;
    }
  }
  return null;
}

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
    shadowMapSize: SHADOW_MAP_SIZES.includes(parsed.shadowMapSize as ShadowMapSize)
      ? (parsed.shadowMapSize as ShadowMapSize)
      : d.shadowMapSize,
    renderScale:
      typeof parsed.renderScale === 'number' && Number.isFinite(parsed.renderScale)
        ? clamp(Math.round(parsed.renderScale * 20) / 20, RENDER_SCALE_MIN, RENDER_SCALE_MAX)
        : d.renderScale,
    waterWaves: typeof parsed.waterWaves === 'boolean' ? parsed.waterWaves : d.waterWaves,
    waterFoam: typeof parsed.waterFoam === 'boolean' ? parsed.waterFoam : d.waterFoam,
    waterRefraction: typeof parsed.waterRefraction === 'boolean' ? parsed.waterRefraction : d.waterRefraction,
    waterReflections: typeof parsed.waterReflections === 'boolean' ? parsed.waterReflections : d.waterReflections,
    reflectionQuality: REFLECTION_QUALITIES.includes(parsed.reflectionQuality as ReflectionQuality)
      ? (parsed.reflectionQuality as ReflectionQuality)
      : d.reflectionQuality,
    reflectionMode: REFLECTION_MODES.includes(parsed.reflectionMode as ReflectionMode)
      ? (parsed.reflectionMode as ReflectionMode)
      : d.reflectionMode,
    riverWaterDistance:
      typeof parsed.riverWaterDistance === 'number' && Number.isFinite(parsed.riverWaterDistance)
        ? clamp(Math.round(parsed.riverWaterDistance), RIVER_WATER_DIST_MIN, RIVER_WATER_DIST_MAX)
        : d.riverWaterDistance,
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

/** Actualiza (parcial), persiste y notifica. Fuente ÚNICA de escritura — el menú y el benchmark pasan por aquí. */
export function updateSettings(patch: Partial<Settings>): void {
  const next = sanitize({ ...current, ...patch });
  if ((Object.keys(next) as (keyof Settings)[]).every((k) => next[k] === current[k])) return;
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
