/**
 * Movimiento a pie — la MISMA función pura que corren el servidor (autoritativo)
 * y el cliente (predicción), para que coincidan (S0.4-H1, base de S0.5; peso + colisión Ola 2 M1).
 *
 * El cliente NUNCA envía posiciones: envía intención (f, r, yaw). El servidor
 * (y el cliente, prediciendo) integra velocidad y posición con esta función. Anti-cheat:
 * velocidad/aceleración/frenado los fija el servidor (MOVE_*), el input se clampa a [-1, 1].
 */

import {
  MOVE_SPEED,
  MOVE_ACCEL,
  MOVE_BRAKE,
  MOVE_STOP_EPS,
  MAX_WALKABLE_SLOPE,
  SPRINT_MULTIPLIER,
} from './constants';
import { PLAYER_RADIUS, type Obstacle } from '../world/layout';

export type Vec2 = { x: number; z: number };

/** Estado cinemático del jugador: posición horizontal + velocidad (m/s). La sim es 2.5D: la altura
 *  `y` se DERIVA de (x,z) con el `HeightSampler`, no se integra ni viaja (F4 S4.1). */
export type MoveState = { x: number; z: number; vx: number; vz: number };

/**
 * Intención de movimiento: f=adelante(+)/atrás(−), r=derecha(+)/izquierda(−), yaw=azimut de cámara.
 * `sprint` (Shift) acelera SOLO al avanzar (estilo Minecraft); opcional (ausente = caminar) para que
 * los tests puros de locomoción 2D no tengan que declararlo. En red SIEMPRE viaja en el INPUT.
 */
export type MoveInput = { f: number; r: number; yaw: number; sprint?: boolean };

/** Altura del terreno en (x,z). Se INYECTA (DIP): `@polyheim/shared` no depende de `@polyheim/terrain`; el
 *  cliente y el servidor pasan el mismo sampler ligado a `WORLD_SEED` → misma sim 2.5D bit a bit. */
export type HeightSampler = (x: number, z: number) => number;

/** Máxima "subida" por metro horizontal admitida (tan de la pendiente máxima). Precalculado. */
const MAX_WALKABLE_RISE_PER_M = Math.tan(MAX_WALKABLE_SLOPE);

export function clampUnit(v: number): number {
  if (Number.isNaN(v)) return 0;
  return v < -1 ? -1 : v > 1 ? 1 : v;
}

/**
 * Avanza `state` (posición + velocidad) según el input y el dt (segundos). Muta `state`.
 * Locomoción con peso: la velocidad PERSIGUE a la velocidad objetivo (dirección del input ×
 * MOVE_SPEED, o cero al soltar) con Δv acotado por MOVE_ACCEL/MOVE_BRAKE; integra la posición
 * (Euler semi-implícito) y resuelve colisión de círculos contra `obstacles` (desliza, no rebota)
 * y contra el borde del claro. Determinista: mismo estado + inputs ⇒ mismo resultado en ambos lados.
 */
export function applyMovement(
  state: MoveState,
  input: MoveInput,
  dt: number,
  obstacles: readonly Obstacle[],
  sampler?: HeightSampler,
): void {
  // Defensa en profundidad: el codec ya rechaza INPUT con yaw/dtMs no finitos, pero esta función
  // es pura y compartida (la llaman también predicción y tests) — un dt/yaw no finito envenena el
  // estado sin retorno. Un no-op ante entrada corrupta preserva el invariante server-authoritative.
  if (!Number.isFinite(input.yaw) || !Number.isFinite(dt) || dt <= 0) return;
  // Posición ANTES de integrar: la usa el freno de pendiente (2.5D) para medir la subida del paso.
  const px = state.x;
  const pz = state.z;
  const f = clampUnit(input.f);
  const r = clampUnit(input.r);
  const idle = f === 0 && r === 0;
  if (idle && state.vx === 0 && state.vz === 0) return; // quieto y sin inercia: nada que integrar

  // Velocidad objetivo: dirección relativa al yaw de cámara × MOVE_SPEED (cero si no hay input).
  let tvx = 0;
  let tvz = 0;
  if (!idle) {
    const sin = Math.sin(input.yaw);
    const cos = Math.cos(input.yaw);
    // "hacia adentro" (lejos de la cámara) y derecha
    const fwdX = -sin;
    const fwdZ = -cos;
    const rightX = -fwdZ;
    const rightZ = fwdX;
    let mx = fwdX * f + rightX * r;
    let mz = fwdZ * f + rightZ * r;
    const len = Math.sqrt(mx * mx + mz * mz);
    if (len > 0) {
      mx /= len;
      mz /= len;
      // Sprint (Ctrl) SOLO al avanzar (f>0), como Minecraft: retroceder/strafe puro no corre.
      const speed = input.sprint === true && f > 0 ? MOVE_SPEED * SPRINT_MULTIPLIER : MOVE_SPEED;
      tvx = mx * speed;
      tvz = mz * speed;
    }
  }

  // La velocidad persigue a la objetivo con Δv acotado (peso). Frenar > acelerar: responde sin patinar.
  const dvx = tvx - state.vx;
  const dvz = tvz - state.vz;
  const dLen = Math.sqrt(dvx * dvx + dvz * dvz);
  const maxDv = (idle ? MOVE_BRAKE : MOVE_ACCEL) * dt;
  if (dLen <= maxDv) {
    state.vx = tvx;
    state.vz = tvz;
  } else {
    const s = maxDv / dLen;
    state.vx += dvx * s;
    state.vz += dvz * s;
  }

  // Sin input y casi parado: velocidad a CERO exacto (corta el drift subnormal y habilita el
  // early-out de arriba). El residuo descartado es < 0.02·dt m — imperceptible e idéntico en
  // servidor y cliente (determinista).
  if (idle && Math.sqrt(state.vx * state.vx + state.vz * state.vz) < MOVE_STOP_EPS) {
    state.vx = 0;
    state.vz = 0;
    return;
  }

  // Integración semi-implícita: la posición avanza con la velocidad YA actualizada (estable).
  state.x += state.vx * dt;
  state.z += state.vz * dt;

  resolveCollisions(state, obstacles);
  // Freno de pendiente (2.5D): subir una montaña demasiado empinada se bloquea (deslizando por la
  // base). Solo si hay sampler (server/cliente en red); los tests puros de locomoción 2D lo omiten.
  if (sampler) applySlopeGate(state, px, pz, sampler);
}

/**
 * Bloquea SUBIR pendientes por encima de `MAX_WALKABLE_SLOPE` (bajar es libre): la montaña es una
 * pared natural — y anti-cheat, porque el server corre esto mismo. Revierte el desplazamiento y
 * anula la componente de velocidad que apunta a la subida (desliza por la base, no se pega). Muestrea
 * la altura 2× por paso; determinista si el `sampler` lo es (cliente=servidor bit a bit).
 */
function applySlopeGate(state: MoveState, px: number, pz: number, sampler: HeightSampler): void {
  const dx = state.x - px;
  const dz = state.z - pz;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d <= 0) return; // no se movió (colisión lo frenó): nada que evaluar
  const rise = sampler(state.x, state.z) - sampler(px, pz);
  if (rise <= d * MAX_WALKABLE_RISE_PER_M) return; // pendiente caminable (o cuesta abajo)
  const invd = 1 / d;
  const nx = dx * invd;
  const nz = dz * invd;
  state.x = px;
  state.z = pz;
  const vn = state.vx * nx + state.vz * nz;
  if (vn > 0) {
    state.vx -= vn * nx;
    state.vz -= vn * nz;
  }
}

/**
 * Colisión de círculos (jugador de radio PLAYER_RADIUS vs obstáculos): empuja fuera del solape y
 * proyecta la velocidad sobre la tangente (DESLIZAR, no rebotar — game-feel estándar). Dos pasadas
 * cubren la esquina entre obstáculos vecinos. (El borde del claro ya NO clampa: mundo infinito, F4.)
 */
function resolveCollisions(state: MoveState, obstacles: readonly Obstacle[]): void {
  for (let pass = 0; pass < 2; pass++) {
    let pushed = false;
    for (const o of obstacles) {
      const minDist = o.radius + PLAYER_RADIUS;
      const dx = state.x - o.x;
      const dz = state.z - o.z;
      const d2 = dx * dx + dz * dz;
      if (d2 >= minDist * minDist) continue;
      const d = Math.sqrt(d2);
      // Centro exacto (d=0): normal fija determinista — mismo empuje en server y cliente.
      const nx = d > 0 ? dx / d : 1;
      const nz = d > 0 ? dz / d : 0;
      state.x = o.x + nx * minDist;
      state.z = o.z + nz * minDist;
      const vn = state.vx * nx + state.vz * nz;
      if (vn < 0) {
        state.vx -= vn * nx;
        state.vz -= vn * nz;
      }
      pushed = true;
    }
    if (!pushed) break;
  }
}
