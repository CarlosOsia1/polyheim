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
  STAMINA_MAX,
  STAMINA_REGEN,
  SPRINT_DRAIN,
  DASH_SPEED,
  DASH_DURATION_S,
  DASH_COST,
  WORLD_RADIUS,
  WORLD_EDGE_SOFT_M,
  GRAVITY_UP,
  GRAVITY_DOWN,
  JUMP_SPEED,
  TERMINAL_VELOCITY,
  AIR_CONTROL_ACCEL,
  GROUND_EPS,
  LEDGE_DROP,
  COYOTE_S,
  JUMP_BUFFER_S,
  SWIM_SPEED,
  SWIM_ACCEL,
  SWIM_BRAKE,
  WATER_ENTER_DEPTH,
  WATER_EXIT_DEPTH,
  SWIM_FLOAT_DEPTH,
  SWIM_BUOYANCY,
  SWIM_VDRAG,
  SWIM_VMAX,
  EXIT_HOP_SPEED,
  EXIT_HOP_MAX_DEPTH,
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
  /** NADO (P3, D46/D116): ¿el cuerpo está en modo AGUA? Es el `moveMode` de D116 reducido a su único eje que
   *  necesita memoria: suelo/aire se DERIVAN cada tick (sin histéresis), pero agua SÍ lleva histéresis (entra a
   *  WATER_ENTER_DEPTH, sale a WATER_EXIT_DEPTH) → se ALMACENA y VIAJA por el cable, como `grounded`. Sin esto,
   *  en la línea de flotación el modo parpadearía tick a tick. */
  swimming?: boolean;
  /** ESTAMINA (D28, F2·A): recurso 0–100 que gobierna dash/sprint. Opt-in (si el caller la trae): la sim
   *  la drena al esprintar y la regenera al soltar; VIAJA por el cable (reconciliada como la posición). */
  stamina?: number;
  /** DASH (D10, F2·A): segundos RESTANTES del dash en curso (0 = no dasheando). Mientras >0, la sim
   *  mantiene la velocidad del dash (no decelera). VIAJA (u16 ms) para reconciliar el override sin pop. */
  dashT?: number;
};

/**
 * Intención de movimiento: f=adelante(+)/atrás(−), r=derecha(+)/izquierda(−), yaw=azimut de cámara.
 * `sprint` (Shift) acelera SOLO al avanzar (estilo Minecraft). `jump` (v10) = FLANCO de salto latido
 * desde la última vez que se envió (sobrevive al coalescing 60→20 Hz; el server valida el suelo, así un
 * bit falso jamás produce un salto en el aire). Ambos opcionales (ausentes = caminar) para que los tests
 * puros de locomoción 2D no tengan que declararlos. En red SIEMPRE viajan en el INPUT.
 */
export type MoveInput = { f: number; r: number; yaw: number; sprint?: boolean; jump?: boolean; dash?: boolean };

/** Altura del terreno en (x,z). Se INYECTA (DIP): `@polyheim/shared` no depende de `@polyheim/terrain`; el
 *  cliente y el servidor pasan el mismo sampler ligado a `WORLD_SEED` → misma sim 2.5D bit a bit. */
export type HeightSampler = (x: number, z: number) => number;

/**
 * Cota de la SUPERFICIE del agua en (x,z), o `null` si es tierra seca (P3, D46/D116). Se INYECTA igual que el
 * `HeightSampler` (DIP): `@polyheim/shared` no depende de `@polyheim/terrain`; cliente y servidor pasan el mismo
 * sampler ligado a `WORLD_SEED` (envoltorio de `waterLevelAt`, la FUENTE ÚNICA determinista) → nado bit a bit
 * idéntico en ambos lados. OPT-IN: sin él, la sim se comporta EXACTAMENTE como antes (no hay agua).
 */
export type WaterSampler = (x: number, z: number) => number | null;

/** Máxima "subida" por metro horizontal admitida (tan de la pendiente máxima). Precalculado. */
const MAX_WALKABLE_RISE_PER_M = Math.tan(MAX_WALKABLE_SLOPE);
const WORLD_SOFT_INNER = WORLD_RADIUS - WORLD_EDGE_SOFT_M; // radio donde EMPIEZA el empuje suave
const WORLD_SOFT_INNER_SQ = WORLD_SOFT_INNER * WORLD_SOFT_INNER;

/**
 * FRONTERA DEL MUNDO CIRCULAR (D152/D44/D49) — el mundo es finito (radio WORLD_RADIUS). Server-authoritative
 * y determinista (mismo código cliente=servidor). En la banda blanda [WORLD_SOFT_INNER, WORLD_RADIUS] la
 * velocidad hacia AFUERA se amortigua a cero (empuje suave, D49: no un muro seco); en el borde duro se
 * reposiciona EXACTO en el radio y se anula la salida. Solo toca la componente RADIAL saliente → moverse en
 * paralelo al borde o hacia adentro es libre. Muta `state` (x,z,vx,vz). Se llama tras integrar la posición.
 */
function applyWorldBound(state: MoveState): void {
  const r2 = state.x * state.x + state.z * state.z;
  if (r2 <= WORLD_SOFT_INNER_SQ) return; // bien dentro: sin efecto (el caso común)
  const r = Math.sqrt(r2);
  const nx = r > 0 ? state.x / r : 1; // normal radial hacia afuera
  const nz = r > 0 ? state.z / r : 0;
  const vOut = state.vx * nx + state.vz * nz; // velocidad radial (>0 = alejándose del centro)
  if (r >= WORLD_RADIUS) {
    state.x = nx * WORLD_RADIUS; // borde duro: pegado al radio exacto
    state.z = nz * WORLD_RADIUS;
    if (vOut > 0) {
      state.vx -= vOut * nx; // anula TODA la salida (desliza por el borde, no rebota)
      state.vz -= vOut * nz;
    }
  } else if (vOut > 0) {
    // Banda blanda: escala la salida por (1−t), t=0 al entrar a la banda → 1 en el borde (empuje suave).
    const t = (r - WORLD_SOFT_INNER) / WORLD_EDGE_SOFT_M;
    const dv = -vOut * t; // resta creciente de la componente saliente
    state.vx += dv * nx;
    state.vz += dv * nz;
  }
}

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
  water?: WaterSampler,
): void {
  // Defensa en profundidad: el codec ya rechaza INPUT con yaw/dtMs no finitos, pero esta función
  // es pura y compartida (la llaman también predicción y tests) — un dt/yaw no finito envenena el
  // estado sin retorno. Un no-op ante entrada corrupta preserva el invariante server-authoritative.
  if (!Number.isFinite(input.yaw) || !Number.isFinite(dt) || dt <= 0) return;

  // Camino 3D-VERTICAL (salto/gravedad, v10): opt-in cuando el caller trae altura (`state.y`) + un
  // `sampler`. Sin AMBOS se conserva EXACTAMENTE la locomoción 2.5D histórica — los tests dorados y el
  // runtime actual (que aún no pasan `y`) no cambian ni un bit.
  if (sampler !== undefined && state.y !== undefined) {
    applyMovement3D(state, input, dt, obstacles, sampler, water);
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
  applyWorldBound(state); // frontera del mundo circular (D152): empuje suave hacia adentro en el borde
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
  water?: WaterSampler,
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
  let dashT = state.dashT ?? 0;

  // ── Suelo DERIVADO + decisión de salto (con la gracia de coyote AÚN por consumir) ──
  const groundY = sampler(px, pz);

  // ── MODO AGUA (P3, D46/D116), con HISTÉRESIS: se entra a nadar cuando el cuerpo se sumerge
  //    WATER_ENTER_DEPTH y se sale con MENOS (WATER_EXIT_DEPTH) → en la orilla el modo NO parpadea.
  //    Por eso `swimming` se ALMACENA (y viaja por el cable): es memoria, no una derivación pura.
  //    Sin `water` (opt-in) esto es un no-op exacto: `swimming` queda false y todo sigue como antes.
  const waterY = water !== undefined ? water(px, pz) : null;
  const wasSwimming = state.swimming === true;
  const submersion = waterY !== null ? waterY - y : -Infinity; // m del cuerpo bajo la lámina
  const swimming = waterY === null ? false : wasSwimming ? submersion > WATER_EXIT_DEPTH : submersion >= WATER_ENTER_DEPTH;

  // ── ESTAMINA (D28, F2·A): el sprint (avanzando, en tierra) la DRENA; al no esprintar, REGENERA. Opt-in
  //    (solo si el caller trae `stamina`). Determinista → cliente y servidor coinciden; viaja y reconcilia.
  let sprintEff = input.sprint === true && f > 0; // = «QUIERE esprintar» (aún sin gatear por estamina)
  if (state.stamina !== undefined) {
    if (sprintEff && !swimming && state.stamina > 0) {
      state.stamina = Math.max(0, state.stamina - SPRINT_DRAIN * dt); // esprintando: DRENA
    } else if (!sprintEff) {
      state.stamina = Math.min(STAMINA_MAX, state.stamina + STAMINA_REGEN * dt); // NO quiere esprintar: REGENERA
    }
    // Si QUIERE esprintar pero está a 0 (o nadando): ni drena ni regenera. Clave: NO regenerar mientras
    // intentas esprintar evita que a 0 la regen suba un pelín cada tick y el sprint OSCILE (correr con la
    // barra vacía). A 0 caminas hasta soltar Shift / dejar de avanzar (entonces regenera).
    sprintEff = sprintEff && state.stamina > 0; // sin estamina no se corre
  }

  if (swimming) {
    // ── AGUA: NADO SUPERFICIAL (D46: lento, sin atacar, no es refugio; SIN buceo en v1). ──
    applySwim(state, input, dt, f, r, idle, obstacles, sampler, waterY as number, y, vy);
    return;
  }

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

  // ── DASH «Paso del Cazador» (D10/D28): edge del dash, EN TIERRA, con estamina y no ya dasheando. Fija la
  //    velocidad en la dirección del input (o el frente si estás quieto) y arranca el temporizador; cuesta
  //    DASH_COST. Determinista → cliente y servidor coinciden; `dashT` viaja y reconcilia el override.
  if (input.dash === true && grounded && dashT <= 0 && (state.stamina === undefined || state.stamina >= DASH_COST)) {
    const sin = Math.sin(input.yaw);
    const cos = Math.cos(input.yaw);
    let dxv = -sin; // frente de la cámara (dirección por defecto, sin input)
    let dzv = -cos;
    if (!idle) {
      const rightX = cos; // = -fwdZ con fwdZ=-cos
      const rightZ = -sin; // = fwdX con fwdX=-sin
      const mx = dxv * f + rightX * r;
      const mz = dzv * f + rightZ * r;
      const len = Math.sqrt(mx * mx + mz * mz);
      if (len > 0) {
        dxv = mx / len;
        dzv = mz / len;
      }
    }
    state.vx = dxv * DASH_SPEED;
    state.vz = dzv * DASH_SPEED;
    dashT = DASH_DURATION_S;
    if (state.stamina !== undefined) state.stamina = Math.max(0, state.stamina - DASH_COST);
  }

  if (grounded) {
    // ── SUELO: locomoción con peso + colisión + freno de pendiente + pegado. Si hay DASH en curso, se
    //    mantiene la velocidad fijada (no decela) y solo corre su temporizador; si no, locomoción normal. ──
    if (dashT > 0) dashT = Math.max(0, dashT - dt);
    else pursueGround(state, input, dt, f, r, idle, sprintEff);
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
    dashT = 0; // el dash es de tierra: al despegar se cancela (no dashea en el aire)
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

  // ── FIN DEL DASH (D10): tras el burst, la velocidad puede seguir siendo la ALTA del dash → si la
  //    locomoción normal la decelera desde ahí, «desliza» larguísimo (bug del dash super largo). Se recorta
  //    al tope de SPRINT cuando ya no hay dash. No afecta la locomoción normal (que nunca supera el sprint);
  //    el burst en sí ya movió durante dashT>0, así que la DISTANCIA la gobierna DASH_SPEED × DASH_DURATION_S.
  if (dashT <= 0) {
    const maxN = MOVE_SPEED * SPRINT_MULTIPLIER;
    const spd2 = state.vx * state.vx + state.vz * state.vz;
    if (spd2 > maxN * maxN) {
      const k = maxN / Math.sqrt(spd2);
      state.vx *= k;
      state.vz *= k;
    }
  }

  applyWorldBound(state); // frontera del mundo circular (D152): empuje suave en el borde (suelo/aire)
  state.y = y;
  state.vy = vy;
  state.grounded = grounded;
  state.airTime = airTime;
  state.jumpBuffer = jumpBuffer;
  state.jumpHeld = jumpDown;
  state.dashT = dashT; // v16 (D10): tiempo restante del dash (viaja para reconciliar el override)
  state.swimming = false; // salimos por suelo/aire: el modo agua se apaga (la histéresis ya decidió arriba)
}

/**
 * NADO SUPERFICIAL (P3, D46/D116) — el TERCER modo de la misma sim compartida. Filosofía D46: cruzar ríos/lagos
 * es posible pero LENTO (2.5 vs 4.4 m/s caminando), sin atacar, y el agua NO es refugio. SIN BUCEO en v1 → el
 * cuerpo BUSCA la superficie: un muelle AMORTIGUADO lo lleva a la línea de flotación (cabeza fuera) con la
 * velocidad vertical CLAMPEADA → ni zambullida balística al caer, ni rebote de corcho eterno. Determinista
 * (mismo Euler semi-implícito + mismo dt del replay ⇒ cliente == servidor bit a bit, como el salto D115).
 *
 * SALTO: deshabilitado nadando (flotando NO estás grounded, D116) — EXCEPTO el EXIT-HOP: si el lecho está cerca
 * (haciendo pie en la orilla) el salto da el empujón para salir por el labio en vez de quedarse pegado al borde.
 */
function applySwim(
  state: MoveState,
  input: MoveInput,
  dt: number,
  f: number,
  r: number,
  idle: boolean,
  obstacles: readonly Obstacle[],
  sampler: HeightSampler,
  waterY: number,
  y0: number,
  vy0: number,
): void {
  let y = y0;
  let vy = vy0;

  // ── Horizontal: MISMO patrón de persecución con Δv acotado que suelo/aire, con las cifras del agua.
  pursueSwim(state, input, dt, f, r, idle);
  state.x += state.vx * dt;
  state.z += state.vz * dt;
  resolveCollisions(state, obstacles);
  applyWorldBound(state); // frontera del mundo circular (D152): tampoco se nada fuera del mundo

  // ── Vertical: muelle hacia la línea de flotación + AMORTIGUACIÓN + clamp duro (D116: «amortiguada+clampeada»).
  //    El muelle solo empuja hacia la superficie; la amortiguación mata la oscilación de corcho; el clamp hace
  //    la caída al agua creíble y, sobre todo, dt-independiente (determinista, como TERMINAL_VELOCITY).
  const floatY = waterY - SWIM_FLOAT_DEPTH;
  vy += (floatY - y) * SWIM_BUOYANCY * dt;
  vy -= vy * SWIM_VDRAG * dt;
  if (vy > SWIM_VMAX) vy = SWIM_VMAX;
  else if (vy < -SWIM_VMAX) vy = -SWIM_VMAX;

  // ── EXIT-HOP en la ORILLA (el salto nadando no hace nada en aguas hondas — D116).
  const bedY = sampler(state.x, state.z);
  const jumpDown = input.jump === true;
  const pressEdge = jumpDown && state.jumpHeld !== true; // mismo flanco que el salto (sobrevive al coalescing)
  if (pressEdge && waterY - bedY <= EXIT_HOP_MAX_DEPTH) vy = EXIT_HOP_SPEED;

  y += vy * dt;
  if (y < bedY) {
    y = bedY; // el LECHO sigue siendo suelo: se hace pie en el bajío, no se atraviesa
    vy = 0;
  }

  state.y = y;
  state.vy = vy;
  state.grounded = false; // flotando NO estás grounded (D116) → el salto normal jamás engancha en el agua
  state.airTime = 0; // sin coyote desde el agua (no acabas de dejar un borde)
  state.jumpBuffer = Infinity; // no se buffea un salto mientras nadas
  state.jumpHeld = jumpDown;
  state.swimming = true;
}

/** Locomoción horizontal NADANDO: misma persecución con Δv acotado, pero LENTA (SWIM_SPEED) y con el arrastre
 *  del agua al soltar (SWIM_BRAKE ≪ MOVE_BRAKE → se desliza, no frena en seco). El SPRINT no aplica a propósito:
 *  nadar rápido sería un atajo y D46 quiere que cruzar CUESTE. */
function pursueSwim(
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
      tvx = mx * SWIM_SPEED;
      tvz = mz * SWIM_SPEED;
    }
  }
  const dvx = tvx - state.vx;
  const dvz = tvz - state.vz;
  const dLen = Math.sqrt(dvx * dvx + dvz * dvz);
  const maxDv = (idle ? SWIM_BRAKE : SWIM_ACCEL) * dt;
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

/** Locomoción horizontal EN SUELO: réplica exacta del bloque 2.5D (velocidad objetivo → persecución con
 *  Δv acotado por MOVE_ACCEL/MOVE_BRAKE → cero exacto bajo el eps). NO integra posición (lo hace el caller). */
function pursueGround(
  state: MoveState,
  input: MoveInput,
  dt: number,
  f: number,
  r: number,
  idle: boolean,
  sprint: boolean, // sprint EFECTIVO (ya gateado por estamina en applyMovement3D)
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
      const speed = sprint ? MOVE_SPEED * SPRINT_MULTIPLIER : MOVE_SPEED;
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
