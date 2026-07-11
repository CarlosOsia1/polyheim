/**
 * godMode — modo de juego LOCAL de pruebas (panel de TEST). `normal` = juego habitual
 * server-authoritative; `god` = modo creativo LOCAL (vuelo estilo Minecraft, ver `flight.ts`).
 *
 * NO toca el protocolo ni la autoridad del servidor: el modo creativo se simula SOLO en el cliente
 * para explorar/probar el mundo (los demás jugadores te siguen viendo donde el servidor te sujeta; al
 * volver a `normal` el cliente se re-sincroniza con el servidor). Store mínimo (mismo patrón que
 * `settingsStore`/`net/store`): el panel de TEST escribe (React); `Player` lo lee en useFrame (fuera de
 * React); se recuerda en localStorage entre sesiones de desarrollo.
 */

export type GameMode = 'normal' | 'god';

const STORAGE_KEY = 'osia.mode.v1';
const DEFAULT_MODE: GameMode = 'normal';

function load(): GameMode {
  if (typeof window === 'undefined') return DEFAULT_MODE;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'god' ? 'god' : DEFAULT_MODE;
  } catch {
    return DEFAULT_MODE;
  }
}

let mode: GameMode = load();
const listeners = new Set<() => void>();

export function getMode(): GameMode {
  return mode;
}

/**
 * Snapshot para SSR (getServerSnapshot de useSyncExternalStore): SIEMPRE el default, no `getMode` (que
 * lee localStorage y difiere server↔cliente → mismatch de hidratación). Tras hidratar, React re-lee
 * `getMode` y re-renderiza una vez con el modo real, sin warning.
 */
export function getServerMode(): GameMode {
  return DEFAULT_MODE;
}

/** Lectura de conveniencia para el hot path (Player en useFrame). */
export function isGod(): boolean {
  return mode === 'god';
}

export function setMode(next: GameMode): void {
  if (next === mode) return;
  mode = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // storage lleno/bloqueado: la preferencia vive en memoria esta sesión (no rompemos el juego).
    }
  }
  for (const l of listeners) l();
}

export function subscribeMode(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
