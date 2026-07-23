/**
 * flight — integración PURA del vuelo creativo (modo "god" del panel de TEST, estilo Minecraft).
 *
 * Es LOCAL al cliente: el mundo sigue siendo server-authoritative (el servidor sujeta y clampa a
 * todos). El vuelo NO viaja por red ni cambia el protocolo — solo permite explorar/probar el mundo
 * volando en la propia máquina. Por eso vive en `world-client` (no en `@polyheim/shared`) y su único
 * contrato con el terreno es el `groundY` INYECTADO (DIP, igual que `applyMovement`): así queda pura,
 * determinista y testeable sin Three.js ni terreno.
 *
 * Modelo: la velocidad 3D PERSIGUE a la objetivo con Δv acotado (peso, como la locomoción a pie),
 * SIN colisión ni freno de pendiente (noclip: se vuela sobre montañas). Sin gravedad: al soltar, la
 * velocidad vertical tiende a cero (flotar). Suelo y techo acotan la altura.
 */

/** Estado cinemático del vuelo: posición 3D + velocidad 3D (m, m/s). Superset de `MoveState`. */
export type FlyState = { x: number; y: number; z: number; vx: number; vy: number; vz: number };

/** Intención de vuelo: f/r como a pie (relativo al yaw de cámara); `up` = +1 subir, −1 bajar, 0 flotar. */
export type FlyInput = { f: number; r: number; yaw: number; up: number };

/** Rapidez horizontal de vuelo (m/s): "más movimiento" que a pie (MOVE_SPEED 5.2, sprint 7.8 — D146). */
export const FLY_SPEED = 12;
/** Rapidez vertical de ascenso/descenso (m/s). */
export const FLY_VERTICAL_SPEED = 8;
/** Aceleración 3D hacia la velocidad objetivo (m/s²): respuesta creativa ágil, con algo de peso. */
export const FLY_ACCEL = 40;
/** Altura máxima sobre el terreno LOCAL (m): frontera de cordura del vuelo. */
export const FLY_CEILING = 512;
/** Ventana del doble-toque de Espacio para activar/desactivar el vuelo (ms), estilo Minecraft. */
export const FLY_DOUBLE_TAP_MS = 350;

function clampUnit(v: number): number {
  if (Number.isNaN(v)) return 0;
  return v < -1 ? -1 : v > 1 ? 1 : v;
}

/**
 * Avanza `s` (posición + velocidad) según el input, el dt (s) y la altura del terreno `groundY` en
 * la (x,z) actual. Muta `s`. Determinista. El techo es RELATIVO a `groundY` (subir cuesta lo mismo
 * sobre el valle o la cima); el suelo evita bajar bajo el terreno (aterrizar limpio al dejar de volar).
 */
export function stepFlight(s: FlyState, input: FlyInput, dt: number, groundY: number): void {
  // Misma defensa en profundidad que `applyMovement`: entrada no finita ⇒ no-op (no envenenar el estado).
  if (!Number.isFinite(input.yaw) || !Number.isFinite(dt) || dt <= 0) return;
  const f = clampUnit(input.f);
  const r = clampUnit(input.r);
  const up = clampUnit(input.up);

  // Velocidad horizontal objetivo: dirección relativa al yaw × FLY_SPEED (idéntico convenio que a pie).
  let tvx = 0;
  let tvz = 0;
  if (f !== 0 || r !== 0) {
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
      tvx = mx * FLY_SPEED;
      tvz = mz * FLY_SPEED;
    }
  }
  const tvy = up * FLY_VERTICAL_SPEED;

  // La velocidad 3D persigue a la objetivo con Δv acotado (peso): mismo criterio que la locomoción.
  const dvx = tvx - s.vx;
  const dvy = tvy - s.vy;
  const dvz = tvz - s.vz;
  const dLen = Math.sqrt(dvx * dvx + dvy * dvy + dvz * dvz);
  const maxDv = FLY_ACCEL * dt;
  if (dLen <= maxDv) {
    s.vx = tvx;
    s.vy = tvy;
    s.vz = tvz;
  } else {
    const k = maxDv / dLen;
    s.vx += dvx * k;
    s.vy += dvy * k;
    s.vz += dvz * k;
  }

  // Integración semi-implícita (posición con la velocidad ya actualizada).
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.z += s.vz * dt;

  // Suelo y techo: no bajar bajo el terreno, no rebasar el techo relativo; anula la vy que empuja fuera.
  if (s.y < groundY) {
    s.y = groundY;
    if (s.vy < 0) s.vy = 0;
  }
  const ceiling = groundY + FLY_CEILING;
  if (s.y > ceiling) {
    s.y = ceiling;
    if (s.vy > 0) s.vy = 0;
  }
}
