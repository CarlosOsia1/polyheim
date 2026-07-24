import type * as THREE from 'three';
import { actionWindowsMs, ActionKind, DEFAULT_WEAPON } from '@polyheim/shared';

/**
 * Coreografía del ARMA durante una acción de combate (F2·A, D155/D156) — 100% cliente, cosmético.
 *
 * MODELO origen→destino en (YAW, PITCH): cada golpe define ORIGEN y DESTINO como un par (yaw, pitch); el
 * `active` interpola LINEALMENTE en yaw/pitch → el filo sigue el arco natural (un corte horizontal se
 * queda horizontal; uno diagonal sube linealmente). ⚠️ interpolar CUATERNIONES (nlerp) hacía que un corte
 * horizontal se abombara hacia ARRIBA a mitad (se veía «en diagonal» — reporte de Carlos); interpolar los
 * ÁNGULOS lo evita. startup mantiene el ORIGEN (sin barrido de aproximación); recovery mantiene el DESTINO
 * (NO vuelve al centro — «que termine ahí», Carlos). La estela (SwordTrail) solo traza en el `active`.
 *
 * DIRECCIONES (D156): +yaw = IZQUIERDA (+X) · −yaw = DERECHA (−X) · +pitch = ARRIBA · frente = +Z.
 *   L1 = horizontal izq→der (termina a la derecha) · L2 = espejo (der→izq) · L3 = diagonal ASCENDENTE
 *   abajo-izq→arriba-der · L4 = espejo (abajo-der→arriba-izq) · FUERTE = overhead vertical (cae de arriba).
 * Anclada en research D114 (research/f2-espada-choreography.md); valores BASE a afinar con OJOS (D120).
 *
 * Las VENTANAS (startup/active/recovery) salen del ARMA (weapons.ts) → el timing del arco sigue al arma.
 */

/** Offsets locales de la hoja (m desde el pivote, que está en el HOMBRO) — compartidos por AvatarMesh
 *  (dibuja la hoja) y SwordTrail (traza el filo). El pivote en el HOMBRO hace que el swing viaje en un
 *  ARCO amplio en vez de girar en el sitio (= «cachetada»). Radio del arco ≈ BLADE_TIP_Y desde el hombro. */
export const BLADE_BASE_Y = 0.45; // guarda/mano
export const BLADE_TIP_Y = 1.5; // punta de la hoja

type Quat = [number, number, number, number];

/** Cuaternión que orienta el filo (que apunta a +Y) para que apunte a (dx,dy,dz). Rotación mínima +Y→d
 *  (sin roll parásito): con a=(0,1,0), a×d=(dz,0,−dx), w=1+d·a → q=[dz,0,−dx,1+dy] normalizado. */
function bladeToward(dx: number, dy: number, dz: number): Quat {
  const m = 1 / Math.hypot(dx, dy, dz);
  const x = dx * m;
  const y = dy * m;
  const z = dz * m;
  const q: Quat = [z, 0, -x, 1 + y];
  const qm = 1 / Math.hypot(q[0], q[1], q[2], q[3]);
  return [q[0] * qm, q[1] * qm, q[2] * qm, q[3] * qm];
}
/** Cuaternión del filo desde (yaw, pitch): yaw>0=izquierda(+X), pitch>0=arriba, frente=+Z. */
function quatYP(yaw: number, pitch: number): Quat {
  const cp = Math.cos(pitch);
  return bladeToward(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp);
}

function clamp01(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}
const smooth = (t: number): number => t * t * (3 - 2 * t); // accel/decel del slash
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

const YAW = 0.95; // amplitud horizontal del barrido (rad, base)
const RISE = 0.42; // elevación de la diagonal ascendente (rad, base)

/** Cada golpe: [yawOrigen, pitchOrigen] → [yawDestino, pitchDestino]. */
type Pose = { from: [number, number]; to: [number, number] };
const POSES: Partial<Record<number, Pose>> = {
  // L1 — HORIZONTAL izq→der (pitch 0 en TODO el barrido → perfectamente horizontal); termina a la derecha.
  [ActionKind.LIGHT1]: { from: [YAW, 0], to: [-YAW, 0] },
  // L2 — ESPEJO: empieza a la DERECHA (= fin de L1) y va a la izquierda.
  [ActionKind.LIGHT2]: { from: [-YAW, 0], to: [YAW, 0] },
  // L3 — DIAGONAL ASCENDENTE: abajo-izquierda → arriba-derecha.
  [ActionKind.LIGHT3]: { from: [YAW, -RISE], to: [-YAW, RISE] },
  // L4 — ESPEJO de L3: abajo-derecha → arriba-izquierda.
  [ActionKind.LIGHT4]: { from: [-YAW, -RISE], to: [YAW, RISE] },
  // FUERTE — OVERHEAD vertical: alzado atrás/arriba (pitch 2.1) → cae al frente/abajo (pitch −0.53), yaw 0.
  [ActionKind.HEAVY]: { from: [0.0, 2.1], to: [-0.5, -0.53] },
  // PARRY «Juicio» — GUARDA: el filo sube rápido (startup 3f) a una guarda casi vertical al frente y hace un
  // pequeño desvío (abajo-izq→arriba-der) durante el active; NO se echa atrás (≠ windup del fuerte).
  [ActionKind.PARRY]: { from: [0.2, 0.7], to: [-0.2, 1.25] },
};

export type SwingPose = { quat: Quat; visible: boolean };
const _pose: SwingPose = { quat: [0, 0, 0, 1], visible: false }; // reutilizado (§7: sin alloc por frame)

/**
 * Orientación del arma (cuaternión) según la fase de la acción — PURA. NONE / desconocida / pasada la
 * duración ⇒ oculta. startup mantiene el ORIGEN; active interpola yaw/pitch ORIGEN→DESTINO; recovery
 * mantiene el DESTINO. Las ventanas vienen del ARMA activa (DEFAULT_WEAPON en F2·A).
 */
export function swingPose(kind: number, elapsedMs: number): SwingPose {
  const p = POSES[kind];
  const w = actionWindowsMs(DEFAULT_WEAPON, kind);
  if (!p || !w || elapsedMs >= w.total) {
    _pose.visible = false;
    return _pose;
  }
  let yaw: number;
  let pitch: number;
  if (elapsedMs < w.startup) {
    [yaw, pitch] = p.from; // cocido, listo (sin barrido de aproximación)
  } else if (elapsedMs < w.startup + w.active) {
    const t = smooth(clamp01((elapsedMs - w.startup) / w.active));
    yaw = lerp(p.from[0], p.to[0], t);
    pitch = lerp(p.from[1], p.to[1], t);
  } else {
    [yaw, pitch] = p.to; // se mantiene en el destino (no vuelve al centro)
  }
  const q = quatYP(yaw, pitch);
  _pose.quat[0] = q[0];
  _pose.quat[1] = q[1];
  _pose.quat[2] = q[2];
  _pose.quat[3] = q[3];
  _pose.visible = true;
  return _pose;
}

// ── CARGA (D159): mantener el clic izq muestra el arma QUIETA en el origen del próximo ligero; pasado el
//    umbral del arma (`chargeMs`) la hoja SUBE al windup del fuerte y se queda ahí (cargado). Es 100 %
//    anticipación visual del cliente (la decisión ligero/fuerte se toma al SOLTAR; el server solo recibe el
//    ATTACK final). Investigación D114 (research/f2-carga-mantener-soltar.md): windup en el hold; telegrafía
//    del cruce = la subida de pose; feedback inmediato en el press = la espada aparece al instante.
const CHARGE_RISE_MS = 150; // duración de la subida al windup una vez cruzado el umbral (visual, base)

/**
 * Pose del arma DURANTE la carga (mantener clic izq) — PURA. `heldMs` = tiempo sostenido. Bajo el umbral
 * (`DEFAULT_WEAPON.chargeMs`): quieta en el ORIGEN del próximo ligero (sin barrido → «aparece la espada»).
 * Sobre el umbral: interpola yaw/pitch del origen del ligero → windup del FUERTE (`POSES[HEAVY].from`) en
 * CHARGE_RISE_MS y se mantiene (cargado). Enlaza sin salto con `swingPose`: soltar arranca la acción en su
 * `from`, que es justo donde quedó la carga (ligero: su propio origen; fuerte: el windup).
 */
export function chargePose(nextLightKind: number, heldMs: number): SwingPose {
  const light = POSES[nextLightKind] ?? POSES[ActionKind.LIGHT1]!;
  const heavy = POSES[ActionKind.HEAVY]!;
  let yaw: number;
  let pitch: number;
  if (heldMs < DEFAULT_WEAPON.chargeMs) {
    [yaw, pitch] = light.from; // zona LIGERA: quieta, lista en el origen del próximo ligero
  } else {
    const t = smooth(clamp01((heldMs - DEFAULT_WEAPON.chargeMs) / CHARGE_RISE_MS));
    yaw = lerp(light.from[0], heavy.from[0], t); // zona FUERTE: sube al windup y se queda
    pitch = lerp(light.from[1], heavy.from[1], t);
  }
  const q = quatYP(yaw, pitch);
  _pose.quat[0] = q[0];
  _pose.quat[1] = q[1];
  _pose.quat[2] = q[2];
  _pose.quat[3] = q[3];
  _pose.visible = true;
  return _pose;
}

/** Aplica la pose de CARGA al Object3D (siempre visible mientras se carga). Cero asignaciones/frame (§7). */
export function applyChargePose(
  weapon: THREE.Object3D | null | undefined,
  nextLightKind: number,
  heldMs: number,
): void {
  if (!weapon) return;
  const s = chargePose(nextLightKind, heldMs);
  weapon.visible = true;
  weapon.quaternion.set(s.quat[0], s.quat[1], s.quat[2], s.quat[3]);
}

/**
 * Aplica la orientación del arma al Object3D (visible solo durante la acción). Cero asignaciones/frame (§7).
 * `weapon` opcional/null (no todo avatar lo cablea) → no-op seguro.
 */
export function applyWeaponPose(
  weapon: THREE.Object3D | null | undefined,
  kind: number,
  elapsedMs: number,
): void {
  if (!weapon) return;
  const s = swingPose(kind, elapsedMs);
  weapon.visible = s.visible;
  if (s.visible) weapon.quaternion.set(s.quat[0], s.quat[1], s.quat[2], s.quat[3]);
}
