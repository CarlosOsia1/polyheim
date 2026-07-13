import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMovement,
  COYOTE_S,
  type MoveState,
  type MoveInput,
  type HeightSampler,
} from '@polyheim/shared';

/**
 * Sim vertical (salto/gravedad, v10 · D115) — golden + DETERMINISMO. Samplers SINTÉTICOS (sin
 * @polyheim/terrain): el salto/gravedad/aterrizaje/coyote/buffer se prueban como MATEMÁTICA PURA,
 * aislada del terreno real. El eje X se derecha con yaw=−π/2 (fwd = +X). dt = 1/60 = el frame-dt real
 * con el que el cliente predice (y con el que el server replayea cada input): el pico depende del dt.
 */

const flat: HeightSampler = () => 0;
const DT = 1 / 60;
const idle: MoveInput = { f: 0, r: 0, yaw: 0 };
const jumpTap: MoveInput = { f: 0, r: 0, yaw: 0, jump: true };
const fwdX: MoveInput = { f: 1, r: 0, yaw: -Math.PI / 2 }; // avanza hacia +X

function grounded(y = 0): MoveState {
  return { x: 0, z: 0, vx: 0, vz: 0, y, vy: 0, grounded: true, airTime: 0, jumpBuffer: Infinity, jumpHeld: false };
}

test('el runtime 2.5D (sin state.y) NO cambia: la locomoción histórica es intacta', () => {
  // Sin y ⇒ camino 2D puro. Un paso adelante (yaw 0) avanza hacia −Z, exactamente como antes.
  const s: MoveState = { x: 0, z: 0, vx: 0, vz: 0 };
  applyMovement(s, { f: 1, r: 0, yaw: 0 }, DT, []);
  assert.ok(s.z < 0 && s.vx === 0, 'f=1,yaw=0 avanza −Z, sin componente vertical/lateral');
  assert.equal(s.y, undefined, 'la ruta 2D jamás introduce y (no toca el eje vertical)');
});

test('salto: despega, alcanza ~1,1 m de pico y aterriza limpio (flat)', () => {
  const s = grounded();
  applyMovement(s, jumpTap, DT, [], flat); // pulsa salto (flanco)
  assert.ok((s.vy ?? 0) > 0 && s.grounded === false, 'despegó (vy>0, airborne)');
  let peak = s.y ?? 0;
  for (let i = 0; i < 120 && s.grounded === false; i++) {
    applyMovement(s, idle, DT, [], flat); // suelta el salto y deja caer
    peak = Math.max(peak, s.y ?? 0);
  }
  assert.ok(peak > 1.0 && peak < 1.2, `pico utilitario ~1,1 m (fue ${peak.toFixed(3)})`);
  assert.equal(s.grounded, true, 'terminó en el suelo');
  assert.ok(Math.abs(s.y ?? 1) < 1e-9, 'aterrizó a y=0 exacto (sin penetrar el terreno)');
  assert.equal(s.vy, 0, 'vy=0 al aterrizar');
});

test('DETERMINISMO: dos corridas dan traza (y,vy,x,z,vx,vz) bit a bit igual (cliente == servidor)', () => {
  const seq: MoveInput[] = [jumpTap, ...Array.from({ length: 30 }, () => fwdX)];
  const trace = (s: MoveState) =>
    seq.map((inp) => {
      applyMovement(s, inp, DT, [], flat);
      return [s.y, s.vy, s.x, s.z, s.vx, s.vz];
    });
  assert.deepEqual(trace(grounded()), trace(grounded()), 'función pura y determinista (misma entrada ⇒ misma traza)');
});

test('sin doble salto: pulsar en el aire (fuera de coyote) NO relanza', () => {
  const s = grounded();
  applyMovement(s, jumpTap, DT, [], flat);
  for (let i = 0; i < 10; i++) applyMovement(s, idle, DT, [], flat); // >coyote, aún subiendo
  assert.ok((s.airTime ?? 0) > COYOTE_S && (s.vy ?? 0) > 0, 'en el aire, fuera de coyote, subiendo');
  const vyBefore = s.vy ?? 0;
  applyMovement(s, jumpTap, DT, [], flat); // intento de doble salto (flanco nuevo: jumpHeld estaba false)
  assert.ok((s.vy ?? 0) < vyBefore, 'la gravedad siguió mandando: no hubo relanzamiento');
});

test('coyote: airborne reciente (airTime ≤ coyote, cayendo) SÍ permite saltar', () => {
  // Suelo 1 m por debajo: acabas de dejar el borde (grounded=false, vy=0), aún en la ventana.
  const below: HeightSampler = () => -1;
  const s: MoveState = { x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0, grounded: false, airTime: 0.04, jumpBuffer: Infinity, jumpHeld: false };
  applyMovement(s, jumpTap, DT, [], below);
  assert.ok((s.vy ?? 0) > 0, 'el coyote permitió saltar tras el borde');
});

test('sin coyote: airborne viejo (airTime > coyote) NO salta (sigue cayendo)', () => {
  const below: HeightSampler = () => -1;
  const s: MoveState = { x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0, grounded: false, airTime: 0.2, jumpBuffer: Infinity, jumpHeld: false };
  applyMovement(s, jumpTap, DT, [], below);
  assert.ok((s.vy ?? 0) <= 0, 'fuera de coyote no relanza');
});

test('jump buffer: pulsado en el aire justo antes del suelo relanza AL aterrizar', () => {
  // Cayendo, 0,1 m sobre el suelo, rápido → aterriza este mismo tick; el buffer (edge en el aire) relanza.
  const s: MoveState = { x: 0, z: 0, vx: 0, vz: 0, y: 0.1, vy: -6, grounded: false, airTime: 0.5, jumpBuffer: Infinity, jumpHeld: false };
  applyMovement(s, jumpTap, DT, [], flat);
  assert.ok((s.vy ?? 0) > 0 && s.grounded === false, 'el buffer relanzó el salto al tocar el suelo');
});

test('momentum en el aire: sin timón horizontal, conserva la velocidad del despegue', () => {
  const s = grounded();
  for (let i = 0; i < 25; i++) applyMovement(s, fwdX, DT, [], flat); // corre en +X hasta ~MOVE_SPEED
  const vxRun = s.vx;
  assert.ok(vxRun > 3, `corriendo en +X (vx=${vxRun.toFixed(2)})`);
  applyMovement(s, { f: 0, r: 0, yaw: -Math.PI / 2, jump: true }, DT, [], flat); // salta soltando el input
  for (let i = 0; i < 6; i++) applyMovement(s, { f: 0, r: 0, yaw: -Math.PI / 2 }, DT, [], flat);
  assert.equal(s.grounded, false, 'aún en el aire');
  assert.ok(Math.abs(s.vx - vxRun) < 0.3, `momentum conservado en el aire (${vxRun.toFixed(2)} → ${s.vx.toFixed(2)})`);
});

test('cuesta abajo suave: sigue PEGADO al terreno (sin parpadeo airborne)', () => {
  const slope: HeightSampler = (x) => -0.2 * x; // baja 0,2 m/m (suave, < LEDGE_DROP por paso)
  const s = grounded(0);
  for (let i = 0; i < 30; i++) {
    applyMovement(s, fwdX, DT, [], slope);
    assert.equal(s.grounded, true, `tick ${i}: pegado al bajar la cuesta (no parpadea airborne)`);
    assert.ok(Math.abs((s.y ?? 0) - slope(s.x, s.z)) < 1e-9, 'y pegado exacto al relieve');
  }
});
