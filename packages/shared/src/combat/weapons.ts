/**
 * Armas — DEFINICIÓN DE PARÁMETROS por arma (F2·A, D156). La fuente ÚNICA de los números de cada arma:
 * para crear otra espada (u otra arma), se COPIA un `WeaponDef` y se cambian los números. El motor de
 * combate (server + cliente) lee de aquí; nada de frame-data hardcodeado disperso.
 *
 * Separación: aquí viven los parámetros de GAMEPLAY (frames, daño, alcance, cadena, cooldown). La
 * COREOGRAFÍA visual (dirección de cada corte) vive en el cliente (`avatarCombat.ts`) porque el server
 * no la necesita; por defecto todas las armas comparten esa coreografía y una arma puede sobrescribirla.
 */

import { ActionKind } from './actions';

/** Parámetros de UN ataque (por ActionKind). Todo el frame-data se autoría a 60 fps. */
export type AttackParams = {
  /** «Tiempo de espera del slash»: frames en los que el filo ya salió pero AÚN no golpea (anticipación). */
  startup: number;
  /** Frames ACTIVOS (los que golpean). */
  active: number;
  /** Frames de recuperación (cancelables para encadenar). */
  recovery: number;
  /** Daño: multiplicador del ATK del arma (0.60 = 60 %). */
  coef: number;
  /** Alcance del golpe (m). */
  reach: number;
  /** Cooldown propio de ESTE ataque (ms) — p. ej. el CD del fuerte. Ausente/0 = sin CD extra. */
  cooldownMs?: number;
  /** COMPROMETIDA: si true, la RECUPERACIÓN NO es cancelable → tras activarla no puedes hacer NADA (la
   *  misma u otra acción) hasta que TERMINE. Es «la pausa». Los ligeros son cancelables (la cadena fluye);
   *  la fuerte suele ser comprometida. La duración de la pausa = su `recovery`. */
  committed?: boolean;
};

/**
 * Definición COMPLETA de un arma. Crear otra espada = copiar esto y cambiar números.
 */
export type WeaponDef = {
  id: string;
  name: string;
  /** ATK base del arma (N10 v0.4). */
  atk: number;
  /** ActionKinds de la cadena ligera, EN ORDEN (L1→L2→…). */
  chain: number[];
  /** Persistencia de la posición de la cadena (ms): pasado sin atacar, vuelve al primer golpe. */
  chainWindowMs: number;
  /** Tiempo mínimo entre golpes (ms), ADEMÁS del frame-data (0 = solo el frame-data manda). */
  slashCooldownMs: number;
  /** CARGA por MANTENER el clic (D159, F2·A): ms que hay que sostener el clic izquierdo para que el
   *  ataque se resuelva como FUERTE en vez de ligero. Soltar antes = ligero (cadena); soltar después =
   *  fuerte. El windup del fuerte vive en este tiempo de mantener (la carga = el alzado). */
  chargeMs: number;
  /** Parámetros por ataque (indexado por ActionKind). */
  attacks: Record<number, AttackParams>;
};

/** ESPADA «Filosangre» (D31/D155/D156) — arma patrón de F2. Números v0.4 (BASE a calibrar). */
export const FILOSANGRE: WeaponDef = {
  id: 'filosangre',
  name: 'Filosangre',
  atk: 38,
  chain: [ActionKind.LIGHT1, ActionKind.LIGHT2, ActionKind.LIGHT3, ActionKind.LIGHT4],
  chainWindowMs: 1000,
  slashCooldownMs: 0,
  chargeMs: 300, // mantener ≥300 ms el clic izq = FUERTE; soltar antes = ligero (D159, umbral base a afinar)
  attacks: {
    [ActionKind.LIGHT1]: { startup: 10, active: 5, recovery: 19, coef: 0.6, reach: 2.5 },
    [ActionKind.LIGHT2]: { startup: 10, active: 5, recovery: 21, coef: 0.7, reach: 2.5 },
    [ActionKind.LIGHT3]: { startup: 14, active: 6, recovery: 26, coef: 1.0, reach: 2.5 },
    [ActionKind.LIGHT4]: { startup: 12, active: 6, recovery: 26, coef: 1.1, reach: 2.5 }, // ⚠️ balance a recalibrar (4 golpes)
    [ActionKind.HEAVY]: { startup: 5, active: 6, recovery: 40, coef: 2.6, reach: 2.8, committed: true }, // D159: el WINDUP vive en el MANTENER (carga); al soltar, arranque corto (5f) → chop pronto. Sin CD (el costo es el tiempo de carga). COMPROMETIDA: la pausa = recovery (40f ≈ 0.67 s)
    [ActionKind.PARRY]: { startup: 3, active: 9, recovery: 36, coef: 0, reach: 0, committed: true }, // parry «Juicio» (D27): 3/9/36f, 0 estamina, COMPROMETIDO (whiff = 600 ms vulnerable). Conectar-en-red = F2·B.
  },
};

/** Arma activa por defecto en F2·A (una sola espada; la selección por jugador llega en F3). */
export const DEFAULT_WEAPON: WeaponDef = FILOSANGRE;
