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
  GRAVITY_UP,
  GRAVITY_DOWN,
  JUMP_SPEED,
  TERMINAL_VELOCITY,
  AIR_CONTROL_ACCEL,
  GROUND_EPS,
  LEDGE_DROP,
  COYOTE_S,
  JUMP_BUFFER_S,
} from './constants';
import { PLAYER_RADIUS, type Obstacle } from '../world/layout';

export type Vec2 = { x: number; z: number };

/** Estado cinemático del jugador. Horizontal SIEMPRE (x,z + velocidad vx/vz). VERTICAL (v10, opcional):
 *  presente en la sim EN RED —el caller pasa `y`— y ausente en los tests de locomoción 2D pura. Con `y`
 *  definido, la sim integra gravedad/salto (3D); sin él, la altura la DERIVA el caller de (x,z) (2.5D
 *  histórica, sin cambios). `grounded`/`airTime`/`jumpBuffer`/`jumpHeld` son caché POR-TICK (semilla de
 *  coyote/buffer), NO verdad autoritativa: `grounded` se recomputa cada tick de (y, vy, groundY). */
export type MoveState = {
  x: number;
  z: number;
  vx: number;
  vz: number;
  y?: number;
  vy?: number;
  grounded?: boolean;
  airTime?: number;
  jumpBuffer?: number;
  jumpHeld?: boolean;
};

/**
 * Intención de movimiento: f=adelante(+)/atrás(−), r=derecha(+)/izquierda(−), yaw=azimut de cámara.
 * `sprint` (Shift) acelera SOLO al avanzar (estilo Minecraft). `jump` (v10) = FLANCO de salto latido
 * desde la última vez que se envió (sobrevive al coalescing 60→20 Hz; el server valida el suelo, así un
 * bit falso jamás produce un salto en el aire). Ambos opcionales (ausentes = caminar) para que los tests
 * puros de locomoción 2D no tengan que declararlos. En red SIEMPRE viajan en el INPUT.
 */
export type MoveInput = { f: number; r: number; yaw: number; sprint?: boolean; jump?: boolean };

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

  // Camino 3D-VERTICAL (salto/gravedad, v10): opt-in cuando el caller trae altura (`state.y`) + un
  // `sampler`. Sin AMBOS se conserva EXACTAMENTE la locomoción 2.5D histórica — los tests dorados y el
  // runtime actual (que aún no pasan `y`) no cambian ni un bit.
  if (sampler !== undefined && state.y !== undefined) {
    applyMovement3D(state, input, dt, obstacles, sampler);
    return;
  }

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

/**
 * Camino 3D-VERTICAL (v10, D115): añade SALTO + GRAVEDAD sobre la MISMA locomoción con peso. Se activa
 * solo cuando el caller trae altura (`state.y`) — el runtime 2.5D y los tests 2D quedan intactos.
 * DETERMINISTA (mismo Euler semi-implícito + mismo dt del replay ⇒ cliente == servidor bit a bit).
 * `grounded` se DERIVA cada tick de (y, vy, groundY): nunca un booleano pegajoso (patrón Source
 * `CategorizePosition`, con el fast-out `vy≤0` para no re-pisar en el tick de despegue). En SUELO:
 * locomoción idéntica a la 2.5D + freno de pendiente + pegado al relieve (mata el parpadeo airborne
 * cuesta abajo). En AIRE: gravedad ASIMÉTRICA (sube 25 / cae 45 = «con peso»), timón parcial que
 * conserva el momentum, y el freno de pendiente NO aplica (el salto libra la cara empinada; el
 * montañismo se cierra en el ATERRIZAJE — pulido de P4).
 */
function applyMovement3D(
  state: MoveState,
  input: MoveInput,
  dt: number,
  obstacles: readonly Obstacle[],
  sampler: HeightSampler,
): void {
  const px = state.x;
  const pz = state.z;
  const f = clampUnit(input.f);
  const r = clampUnit(input.r);
  const idle = f === 0 && r === 0;

  let y = state.y as number;
  let vy = state.vy ?? 0;
  let airTime = state.airTime ?? 0;
  let jumpBuffer = state.jumpBuffer ?? Infinity;

  // ── Suelo DERIVADO + decisión de salto (con la gracia de coyote AÚN por consumir) ──
  const groundY = sampler(px, pz);
  let grounded = y - groundY <= GROUND_EPS && vy <= 0;
  const jumpDown = input.jump === true;
  const pressEdge = jumpDown && state.jumpHeld !== true; // flanco: el cliente late el edge (sobrevive al coalescing 60→20 Hz)
  if (pressEdge && (grounded || airTime <= COYOTE_S)) {
    vy = JUMP_SPEED; // impulso SET, no suma: sin super-saltos por rampa/caída (patrón Quake/MC)
    grounded = false;
    jumpBuffer = Infinity; // consumido
  } else if (pressEdge) {
    jumpBuffer = 0; // en el aire fuera de coyote: se buffea para ejecutarlo al aterrizar
  } else if (!grounded) {
    jumpBuffer += dt;
  }
  // airTime avanza DESPUÉS de decidir (la gracia mide el tiempo YA transcurrido, no incluye este tick).
  airTime = grounded ? 0 : airTime + dt;

  if (grounded) {
    // ── SUELO: locomoción con peso (idéntica a la 2.5D) + colisión + freno de pendiente + pegado ──
    pursueGround(state, input, dt, f, r, idle);
    state.x += state.vx * dt;
    state.z += state.vz * dt;
    resolveCollisions(state, obstacles);
    applySlopeGate(state, px, pz, sampler);
    const newGroundY = sampler(state.x, state.z);
    if (groundY - newGroundY > LEDGE_DROP) {
      grounded = false; // caminó por un borde real → pasa a caer desde la altura vieja
      vy = 0;
      y = groundY;
    } else {
      y = newGroundY; // pegado al relieve (sube/baja suave: cero parpadeo)
      vy = 0;
    }
  } else {
    // ── AIRE: timón parcial + momentum + gravedad asimétrica (Euler semi-implícito) ──
    pursueAir(state, input, dt, f, r);
    state.x += state.vx * dt;
    state.z += state.vz * dt;
    resolveCollisions(state, obstacles);
    const g = vy > 0 ? GRAVITY_UP : GRAVITY_DOWN;
    vy = Math.max(vy - g * dt, -TERMINAL_VELOCITY);
    y += vy * dt;
    const newGroundY = sampler(state.x, state.z);
    if (y <= newGroundY) {
      y = newGroundY; // aterrizó
      vy = 0;
      grounded = true;
      if (jumpBuffer <= JUMP_BUFFER_S) {
        vy = JUMP_SPEED; // salto buffereado: pulsado justo antes de tocar suelo
        grounded = false;
      }
      jumpBuffer = Infinity;
    }
  }

  state.y = y;
  state.vy = vy;
  state.grounded = grounded;
  state.airTime = airTime;
  state.jumpBuffer = jumpBuffer;
  state.jumpHeld = jumpDown;
}

/** Locomoción horizontal EN SUELO: réplica exacta del bloque 2.5D (velocidad objetivo → persecución con
 *  Δv acotado por MOVE_ACCEL/MOVE_BRAKE → cero exacto bajo el eps). NO integra posición (lo hace el caller). */
function pursueGround(
  state: MoveState,
  input: MoveInput,
  dt: number,
  f: number,
  r: number,
  idle: boolean,
): void {
  let tvx = 0;
  let tvz = 0;
  if (!idle) {
    const sin = Math.sin(input.yaw);
    const cos = Math.cos(input.yaw);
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
      const speed = input.sprint === true && f > 0 ? MOVE_SPEED * SPRINT_MULTIPLIER : MOVE_SPEED;
      tvx = mx * speed;
      tvz = mz * speed;
    }
  }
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
  if (idle && Math.sqrt(state.vx * state.vx + state.vz * state.vz) < MOVE_STOP_EPS) {
    state.vx = 0;
    state.vz = 0;
  }
}

/** Locomoción horizontal EN AIRE: timón PARCIAL (Δv acotado por AIR_CONTROL_ACCEL) que CONSERVA la
 *  rapidez del despegue (tope = velocidad de carrera) → nunca gana velocidad (mata el strafe-jump/bunny-hop).
 *  Sin input horizontal, conserva el momentum (no hay fricción de aire). */
function pursueAir(state: MoveState, input: MoveInput, dt: number, f: number, r: number): void {
  if (f === 0 && r === 0) return; // sin timón: momentum intacto
  const sin = Math.sin(input.yaw);
  const cos = Math.cos(input.yaw);
  const fwdX = -sin;
  const fwdZ = -cos;
  const rightX = -fwdZ;
  const rightZ = fwdX;
  let mx = fwdX * f + rightX * r;
  let mz = fwdZ * f + rightZ * r;
  const len = Math.sqrt(mx * mx + mz * mz);
  if (len === 0) return;
  mx /= len;
  mz /= len;
  const cur = Math.sqrt(state.vx * state.vx + state.vz * state.vz);
  const steerSpeed = cur > MOVE_SPEED ? cur : MOVE_SPEED; // conserva la rapidez; jamás la aumenta
  const tvx = mx * steerSpeed;
  const tvz = mz * steerSpeed;
  const dvx = tvx - state.vx;
  const dvz = tvz - state.vz;
  const dLen = Math.sqrt(dvx * dvx + dvz * dvz);
  const maxDv = AIR_CONTROL_ACCEL * dt;
  if (dLen <= maxDv) {
    state.vx = tvx;
    state.vz = tvz;
  } else {
    const s = maxDv / dLen;
    state.vx += dvx * s;
    state.vz += dvz * s;
  }
}
