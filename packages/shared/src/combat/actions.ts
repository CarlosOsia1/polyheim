/**
 * Combate — MÁQUINA DE ACCIÓN (F2·A, D154/D156). Módulo PURO compartido cliente=servidor: resuelve la
 * FASE de una acción por TIEMPO (ms) leyendo el frame-data del ARMA (`WeaponDef`, ver weapons.ts).
 *
 * ⭐ EL PUENTE 60 fps ↔ 20 Hz (backlog A3): el frame-data se AUTORÍA a 60 fps; la sim corre a 20 Hz
 * (TICK_MS=50). El puente es que las VENTANAS se resuelven en MILISEGUNDOS (`elapsedMs`), NO contando
 * ticks — una ventana más fina que el tick no se pierde. `actionPhaseAt` es la fuente única.
 *
 * Los parámetros (frames, daño, alcance, cadena, cooldown) viven POR ARMA en `weapons.ts` → estas
 * funciones reciben el `WeaponDef`. Import type-only de WeaponDef → sin ciclo (weapons.ts importa
 * ActionKind de aquí, en un solo sentido en runtime).
 */

import type { WeaponDef } from './weapons';

/** Acciones de combate. El VALOR es estable en el cable (u8 en EntityState/DeltaEntity) — NO reordenar. */
export const ActionKind = {
  NONE: 0,
  LIGHT1: 1, // cadena ligera — golpe 1 (horizontal, D155/D156)
  LIGHT2: 2, // cadena ligera — golpe 2 (horizontal inverso)
  LIGHT3: 3, // cadena ligera — golpe 3 (diagonal ASCENDENTE, D156)
  HEAVY: 4, // ataque fuerte/cargado (F2·A+): overhead «veredicto que cae» (D31, ficha espada §2)
  LIGHT4: 5, // cadena ligera — golpe 4 (D156: diagonal ascendente ESPEJO del L3; cadena de 4 golpes)
  PARRY: 6, // parry «Juicio» (D27) — verbo defensivo; conectar-en-red (favor-defensor) = F2·B
} as const;
export type ActionKindValue = (typeof ActionKind)[keyof typeof ActionKind];

/** Un frame a 60 fps, en ms — el frame-data se autoría a 60 fps; convertir a ms es EL PUENTE al tick de 20 Hz. */
export const FRAME_MS = 1000 / 60; // 16.6667 ms
export function framesToMs(frames: number): number {
  return frames * FRAME_MS;
}

export const ActionPhase = {
  STARTUP: 'startup',
  ACTIVE: 'active',
  RECOVERY: 'recovery',
  DONE: 'done', // la acción terminó (elapsed ≥ total): la entidad vuelve a NONE
} as const;
export type ActionPhaseValue = (typeof ActionPhase)[keyof typeof ActionPhase];

/** ¿`kind` es una acción con frame-data en este arma (no NONE / no desconocida)? */
export function isAction(weapon: WeaponDef, kind: number): boolean {
  return weapon.attacks[kind] !== undefined;
}

/** Duración total de la acción (ms). 0 para NONE / desconocida. */
export function actionTotalMs(weapon: WeaponDef, kind: number): number {
  const a = weapon.attacks[kind];
  return a ? framesToMs(a.startup + a.active + a.recovery) : 0;
}

/** Ventanas de la acción en MS (startup/active/recovery + total), o null si no es una acción del arma. */
export function actionWindowsMs(
  weapon: WeaponDef,
  kind: number,
): { startup: number; active: number; recovery: number; total: number } | null {
  const a = weapon.attacks[kind];
  if (!a) return null;
  const startup = framesToMs(a.startup);
  const active = framesToMs(a.active);
  const recovery = framesToMs(a.recovery);
  return { startup, active, recovery, total: startup + active + recovery };
}

/**
 * FASE de la acción a `elapsedMs` de su inicio — RESUELTA EN MS (sub-tick, A3). NONE / desconocida ⇒ DONE.
 */
export function actionPhaseAt(weapon: WeaponDef, kind: number, elapsedMs: number): ActionPhaseValue {
  const w = actionWindowsMs(weapon, kind);
  if (!w) return ActionPhase.DONE;
  if (elapsedMs < w.startup) return ActionPhase.STARTUP;
  if (elapsedMs < w.startup + w.active) return ActionPhase.ACTIVE;
  if (elapsedMs < w.total) return ActionPhase.RECOVERY;
  return ActionPhase.DONE;
}

/** ¿La acción ya terminó a `elapsedMs`? (elapsed ≥ total). El server la usa para volver a NONE. */
export function actionDone(weapon: WeaponDef, kind: number, elapsedMs: number): boolean {
  return elapsedMs >= actionTotalMs(weapon, kind);
}

// ── CADENA LIGERA (D156/A7): recorre `weapon.chain` en orden; persiste `weapon.chainWindowMs`. ──

/** El golpe que toca desde `chainPos` (0-based) + la posición SIGUIENTE (con wrap al primero). */
export function nextChainAction(weapon: WeaponDef, chainPos: number): { kind: number; nextPos: number } {
  const chain = weapon.chain;
  const i = chainPos >= 0 && chainPos < chain.length ? chainPos : 0;
  return { kind: chain[i]!, nextPos: (i + 1) % chain.length };
}

/**
 * ¿Se puede lanzar/encadenar un ataque AHORA? Sí si está libre (NONE), o si el golpe actual ya pasó a
 * RECOVERY (o terminó) — así los clics rápidos cancelan el recovery y fluyen. NO se puede cancelar
 * startup/active: te comprometes a los frames activos del golpe (respeta el frame-data).
 *
 * EXCEPCIÓN — acción COMPROMETIDA (`committed`, p. ej. la fuerte): su RECUPERACIÓN tampoco se cancela →
 * solo se puede actuar cuando la acción TERMINA (DONE). Ese bloqueo = «la pausa» que gobierna su recovery.
 */
export function canChainInto(weapon: WeaponDef, kind: number, elapsedMs: number): boolean {
  if (kind === ActionKind.NONE) return true;
  const p = actionPhaseAt(weapon, kind, elapsedMs);
  if (weapon.attacks[kind]?.committed) return p === ActionPhase.DONE;
  return p === ActionPhase.RECOVERY || p === ActionPhase.DONE;
}
