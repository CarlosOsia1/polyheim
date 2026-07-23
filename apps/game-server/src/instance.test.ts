import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMovement,
  asEntityId as E,
  AOI_ENTER_M,
  AOI_EXIT_M,
  MONOLITH,
  PLAYER_RADIUS,
  WORLD_OBSTACLES,
} from '@polyheim/shared';
import { Instance } from './instance';

test('Instance.step: drena inputs y aplica el movimiento autoritativo', () => {
  const inst = new Instance('hub');
  // Zona despejada (el centro es el monolito: allí la colisión empuja y ensucia el assert).
  const rt = inst.add(E(1), 'a', '#CBB89A', { x: 10, z: 10 }, 'tok');
  rt.inputs.push({ seq: 1, f: 1, r: 0, yaw: 0, dt: 0.05 }); // adelante
  inst.step();
  assert.ok(rt.state.z < 10, 'con f=1, yaw=0 avanza hacia -Z');
  assert.equal(rt.lastSeq, 1, 'lastSeq = último seq drenado (ackSeq)');
  assert.equal(rt.inputs.length, 0, 'la cola de inputs queda vacía');
});

test('Instance.step: sin inputs no mueve la entidad', () => {
  const inst = new Instance('hub');
  const rt = inst.add(E(1), 'a', '#CBB89A', { x: 5, z: 5 }, 'tok');
  inst.step();
  assert.deepEqual({ x: rt.state.x, z: rt.state.z }, { x: 5, z: 5 });
});

test('Instance.step: token bucket — dt inflado SOSTENIDO queda a ~tiempo real (sin 2× de velocidad)', () => {
  const inst = new Instance('hub');
  // Zona despejada; el tramposo mete 0.1 s de dt por tick (2× tiempo real), el honesto 0.05 s.
  const cheater = inst.add(E(1), 'x', '#CBB89A', { x: 10, z: 10 }, 't1');
  const honest = inst.add(E(2), 'y', '#CBB89A', { x: -10, z: 10 }, 't2');
  for (let t = 1; t <= 100; t++) {
    cheater.inputs.push({ seq: t, f: 1, r: 0, yaw: 0, dt: 0.1 });
    honest.inputs.push({ seq: t, f: 1, r: 0, yaw: 0, dt: 0.05 });
    inst.step();
  }
  const cheatDist = 10 - cheater.state.z;
  const honestDist = 10 - honest.state.z;
  // Acotado a ~SIM_BANK_REFILL_RATE (1.05×) + el crédito inicial del cap (0.25 s ≈ 1.1 m).
  assert.ok(
    cheatDist <= honestDist * 1.1 + 1.2,
    `sostenido: tramposo ${cheatDist.toFixed(2)} m vs honesto ${honestDist.toFixed(2)} m (antes sostenía 2×)`,
  );
  assert.ok(cheater.inputs.length > 0, 'el excedente del tramposo espera en cola (no se ackea)');
  assert.ok(cheater.lastSeq < 100, 'no ackea lo que no procesó');
});

test('Instance.step: ráfaga honesta (hitch) — NADA se descarta y coincide con el replay del cliente', () => {
  const inst = new Instance('hub');
  const rt = inst.add(E(1), 'a', '#CBB89A', { x: 10, z: 10 }, 'tok');
  // Hitch/ráfaga TCP: 3 inputs de 0.1 s llegan en el MISMO tick (0.3 s > cap 0.25).
  rt.inputs.push({ seq: 1, f: 1, r: 0, yaw: 0.4, dt: 0.1 });
  rt.inputs.push({ seq: 2, f: 1, r: 0, yaw: 0.4, dt: 0.1 });
  rt.inputs.push({ seq: 3, f: 1, r: 1, yaw: 0.4, dt: 0.1 });
  inst.step(); // crédito 0.25: procesa 2, difiere 1
  assert.equal(rt.lastSeq, 2, 'ackea SOLO lo procesado');
  assert.equal(rt.inputs.length, 1, 'el excedente queda en cola');
  inst.step(); // refill: procesa el tercero
  assert.equal(rt.lastSeq, 3, 'el diferido se procesa al tick siguiente');
  assert.equal(rt.inputs.length, 0);
  // La posición final DEBE coincidir bit a bit con el replay puro de los 3 inputs (lo que el
  // cliente predijo): el bucket difiere, JAMÁS descarta (el descarte era el snap del QA M5).
  const ref = { x: 10, z: 10, vx: 0, vz: 0 };
  applyMovement(ref, { f: 1, r: 0, yaw: 0.4 }, 0.1, WORLD_OBSTACLES);
  applyMovement(ref, { f: 1, r: 0, yaw: 0.4 }, 0.1, WORLD_OBSTACLES);
  applyMovement(ref, { f: 1, r: 1, yaw: 0.4 }, 0.1, WORLD_OBSTACLES);
  assert.deepEqual(
    { x: rt.state.x, z: rt.state.z, vx: rt.state.vx, vz: rt.state.vz },
    ref,
    'autoridad == predicción (cero descarte)',
  );
});

test('Instance.step: la locomoción acumula velocidad entre ticks (peso)', () => {
  const inst = new Instance('hub');
  // Nace en zona despejada (fuera del anillo de árboles y lejos del monolito): la colisión no
  // contamina la medición de aceleración.
  const rt = inst.add(E(1), 'a', '#CBB89A', { x: 10, z: 10 }, 'tok');
  rt.inputs.push({ seq: 1, f: 1, r: 0, yaw: 0, dt: 0.05 });
  inst.step();
  const v1 = Math.hypot(rt.state.vx, rt.state.vz);
  const d1 = 10 - rt.state.z; // desplazamiento del tick 1 (avanza hacia -Z)
  const z1 = rt.state.z;
  rt.inputs.push({ seq: 2, f: 1, r: 0, yaw: 0, dt: 0.05 });
  inst.step();
  const v2 = Math.hypot(rt.state.vx, rt.state.vz);
  const d2 = z1 - rt.state.z; // desplazamiento del tick 2
  assert.ok(v1 > 0 && v2 > v1, `la velocidad crece entre ticks (${v1} → ${v2})`);
  assert.ok(d2 > d1, 'el segundo tick desplaza más que el primero (acelerando)');
});

test('Instance.step: no atraviesa el monolito (colisión autoritativa)', () => {
  const inst = new Instance('hub');
  // Nace al sur del monolito (0,0 radio 1.6) y camina de frente hacia el centro varios ticks.
  const rt = inst.add(E(1), 'a', '#CBB89A', { x: 0, z: 4 }, 'tok');
  for (let t = 0; t < 40; t++) {
    rt.inputs.push({ seq: t + 1, f: 1, r: 0, yaw: 0, dt: 0.05 });
    inst.step();
  }
  const d = Math.hypot(rt.state.x, rt.state.z);
  const clear = MONOLITH.radius + PLAYER_RADIUS;
  assert.ok(d >= clear - 1e-9, `el server lo detiene en el radio del monolito (d=${d} >= ${clear})`);
});

test('Instance.step (v10): un INPUT con jump eleva la y autoritativa y luego aterriza (grounded)', () => {
  const inst = new Instance('hub', () => 0); // sampler PLANO → sim 3D-vertical (sin él sería 2.5D)
  const rt = inst.add(E(1), 'a', '#CBB89A', { x: 10, z: 10 }, 'tok'); // zona despejada
  // Accesor fresco (closure): evita que assert estreche `grounded` a un literal y rompa comparaciones.
  const airborne = (): boolean => rt.state.grounded === false;
  assert.ok(rt.state.grounded && rt.state.y === 0, 'nace pegado al suelo (grounded, y=0)');
  // Pulsa salto (flanco) y luego varios ticks sin input: sube y cae.
  rt.inputs.push({ seq: 1, f: 0, r: 0, yaw: 0, dt: 0.05, jump: true });
  inst.step();
  assert.ok(rt.state.vy > 0 && airborne(), 'despegó (vy>0, airborne)');
  let peak = rt.state.y;
  for (let s = 2; s < 20 && airborne(); s++) {
    rt.inputs.push({ seq: s, f: 0, r: 0, yaw: 0, dt: 0.05, jump: false });
    inst.step();
    peak = Math.max(peak, rt.state.y);
  }
  assert.ok(peak > 0.5, `el server integró el arco del salto (pico ${peak.toFixed(2)} m)`);
  assert.ok(!airborne(), 'aterrizó (grounded)');
  assert.ok(Math.abs(rt.state.y) < 1e-9, 'y=0 exacto al aterrizar');
});

// Distancias RELATIVAS a las constantes (D147): los tests sobreviven a re-afinar los radios.
const INSIDE = AOI_ENTER_M - 10; // claramente dentro
const BETWEEN = (AOI_ENTER_M + AOI_EXIT_M) / 2; // en la banda de histéresis
const OUTSIDE = AOI_EXIT_M + 5; // claramente fuera

test('Instance AOI: el DELTA siempre incluye al propio + los visibles', () => {
  const inst = new Instance('hub');
  inst.add(E(1), 'a', '#CBB89A', { x: 0, z: 0 }, 't1');
  const b = inst.add(E(2), 'b', '#B8A07E', { x: INSIDE, z: 0 }, 't2');

  inst.updateVisibility();
  assert.deepEqual(
    inst
      .visibleDeltaFor(E(1))
      .map((e) => e.id)
      .sort(),
    [1, 2],
    'self + vecino cercano',
  );

  b.state.x = OUTSIDE;
  inst.updateVisibility();
  assert.deepEqual(
    inst.visibleDeltaFor(E(1)).map((e) => e.id),
    [1],
    'solo self',
  );
});

test('Instance AOI: histéresis (entra a AOI_ENTER, sale a AOI_EXIT)', () => {
  const inst = new Instance('hub');
  inst.add(E(1), 'a', '#CBB89A', { x: 0, z: 0 }, 't1');
  const b = inst.add(E(2), 'b', '#B8A07E', { x: INSIDE, z: 0 }, 't2');

  const sees = () => inst.visibleDeltaFor(E(1)).some((e) => e.id === E(2));

  inst.updateVisibility();
  assert.ok(sees(), 'dentro: visible');

  b.state.x = BETWEEN; // en la banda: estaba visible → SIGUE visible
  inst.updateVisibility();
  assert.ok(sees(), 'banda de histéresis: lo mantiene visible');

  b.state.x = OUTSIDE;
  inst.updateVisibility();
  assert.ok(!sees(), 'fuera: deja de verse');

  b.state.x = BETWEEN; // en la banda pero estaba FUERA → no re-entra (necesita < AOI_ENTER)
  inst.updateVisibility();
  assert.ok(!sees(), 'banda de histéresis: NO lo re-incluye (re-entra solo < AOI_ENTER)');
});

test('Instance AOI (D147): updateVisibility reporta ENTER/EXIT por viewer al cruzar el radio', () => {
  const inst = new Instance('hub');
  inst.add(E(1), 'a', '#CBB89A', { x: 0, z: 0 }, 't1');
  const b = inst.add(E(2), 'b', '#B8A07E', { x: OUTSIDE, z: 0 }, 't2');
  const events: string[] = [];
  const run = () =>
    inst.updateVisibility(
      (viewer, target) => events.push(`enter:${viewer}->${target.state.id}`),
      (viewer, targetId) => events.push(`exit:${viewer}->${targetId}`),
    );

  run(); // lejos: sin transiciones
  assert.deepEqual(events, [], 'lejos: sin eventos');

  b.state.x = INSIDE;
  run(); // b entra al AOI de a (y a al de b): un ENTER por viewer, una sola vez
  assert.deepEqual(events.sort(), ['enter:1->2', 'enter:2->1'], 'un ENTER por viewer');
  events.length = 0;
  run(); // sin moverse: SIN eventos repetidos (solo transiciones)
  assert.deepEqual(events, [], 'estable: sin eventos');

  b.state.x = OUTSIDE;
  run();
  assert.deepEqual(events.sort(), ['exit:1->2', 'exit:2->1'], 'un EXIT por viewer al salir');
});

test('Instance AOI (D147): visibleSnapshotFor = self + cercanos, y SIEMBRA el set (sin JOIN duplicado)', () => {
  const inst = new Instance('hub');
  inst.add(E(1), 'a', '#CBB89A', { x: 0, z: 0 }, 't1');
  inst.add(E(2), 'b', '#B8A07E', { x: INSIDE, z: 0 }, 't2');
  inst.add(E(3), 'c', '#B8A07E', { x: OUTSIDE, z: 0 }, 't3');

  const snap = inst.visibleSnapshotFor(E(1));
  assert.deepEqual(snap.map((e) => e.id).sort(), [1, 2], 'self + el cercano; el lejano NO va');
  assert.equal(snap[0]?.handle, 'a', 'lleva el estado completo (con handle)');

  // El próximo updateVisibility NO debe re-emitir ENTER de lo que el WELCOME ya entregó.
  const events: string[] = [];
  inst.updateVisibility((viewer, target) => events.push(`enter:${viewer}->${target.state.id}`));
  assert.ok(!events.includes('enter:1->2'), 'sembrado: sin ENTER duplicado para el viewer 1');
});

test('Instance delta-skip (D148): la entidad QUIETA no viaja; la propia viaja SIEMPRE', () => {
  const inst = new Instance('hub');
  const a = inst.add(E(1), 'a', '#CBB89A', { x: 10, z: 10 }, 't1');
  inst.add(E(2), 'b', '#B8A07E', { x: 12, z: 10 }, 't2');
  inst.updateVisibility();

  // Recién creadas: dirty de nacimiento → viajan (el primer DELTA siembra al cliente).
  assert.deepEqual(inst.visibleDeltaFor(E(1), false).map((e) => e.id).sort(), [1, 2], 'nacen dirty');
  inst.clearDirty();

  // Nadie se movió: solo la propia (ancla de reconciliación + ackSeq).
  assert.deepEqual(inst.visibleDeltaFor(E(1), false).map((e) => e.id), [1], 'quietos: solo self');
  // Keepalive (includeIdle=true): todos, aunque quietos.
  assert.deepEqual(inst.visibleDeltaFor(E(1), true).map((e) => e.id).sort(), [1, 2], 'keepalive: todos');

  // `a` se mueve → su dirty se enciende y viaja en el DELTA de `b`.
  a.inputs.push({ seq: 1, f: 1, r: 0, yaw: 0, dt: 0.05 });
  inst.step();
  assert.deepEqual(inst.visibleDeltaFor(E(2), false).map((e) => e.id).sort(), [1, 2], 'el que se movió viaja');
  inst.clearDirty();
  // `a` suelta las teclas (input f=0): FRENA — la velocidad decae → sigue cambiando → sigue viajando.
  a.inputs.push({ seq: 2, f: 0, r: 0, yaw: 0, dt: 0.05 });
  inst.step();
  assert.ok(inst.visibleDeltaFor(E(2), false).some((e) => e.id === E(1)), 'frenando aún viaja');
});

test('Instance.enqueueInput (D148): puerta única — dedup por seq, clamp de dt y yaw normalizado', () => {
  const inst = new Instance('hub');
  const rt = inst.add(E(1), 'a', '#CBB89A', { x: 10, z: 10 }, 't1');

  inst.enqueueInput(E(1), { seq: 3, f: 1, r: 0, yaw: 0, dtMs: 50 });
  inst.enqueueInput(E(1), { seq: 3, f: 1, r: 0, yaw: 0, dtMs: 50 }); // duplicado exacto (bundle)
  inst.enqueueInput(E(1), { seq: 2, f: 1, r: 0, yaw: 0, dtMs: 50 }); // más viejo que el máximo
  assert.equal(rt.inputs.length, 1, 'los seqs repetidos/viejos caen (redundancia del bundle)');

  inst.enqueueInput(E(1), { seq: 4, f: 1, r: 0, yaw: 1e9, dtMs: 5000 }); // dt inflado + yaw absurdo
  const inp = rt.inputs[1]!;
  assert.equal(inp.dt, 0.1, 'dt clampeado a MAX_INPUT_DT_S');
  assert.ok(inp.yaw >= -Math.PI && inp.yaw <= Math.PI, 'yaw fuera de rango: normalizado sin bucles');
});

test('Instance.enqueueInput (D151, determinismo): un yaw EN RANGO se pasa BIT A BIT (sin round-trip atan2)', () => {
  const inst = new Instance('hub');
  inst.add(E(1), 'a', '#CBB89A', { x: 10, z: 10 }, 't1');
  // El cliente YA normaliza a (-π, π] y guarda ESE valor en pending; el server debe integrar el MISMO
  // número (si re-aplicara atan2(sin,cos) divergiría ~1 ulp del replay del cliente).
  const y = 1.2345678901234; // en rango
  inst.enqueueInput(E(1), { seq: 1, f: 1, r: 0, yaw: y, dtMs: 50 });
  assert.equal(inst.entities.get(E(1))!.inputs[0]!.yaw, y, 'yaw en rango pasa idéntico (bit a bit)');
  // El borde exacto ±π también pasa tal cual (holgura de 1e-6).
  inst.enqueueInput(E(1), { seq: 2, f: 1, r: 0, yaw: Math.PI, dtMs: 50 });
  assert.equal(inst.entities.get(E(1))!.inputs[1]!.yaw, Math.PI, '±π pasa idéntico');
});

test('Instance.stateAt (D148, lag comp): rebobina a la posición de hace N ticks', () => {
  const inst = new Instance('hub');
  const rt = inst.add(E(1), 'a', '#CBB89A', { x: 10, z: 10 }, 't1');
  // 20 ticks avanzando: velocidad estable la mayor parte del camino.
  for (let t = 1; t <= 20; t++) {
    rt.inputs.push({ seq: t, f: 1, r: 0, yaw: 0, dt: 0.05 });
    inst.step();
  }
  const now = { x: 0, z: 0, y: 0 };
  assert.ok(inst.stateAt(E(1), 0, now), 'la entidad existe');
  assert.ok(Math.abs(now.x - rt.state.x) < 1e-9 && Math.abs(now.z - rt.state.z) < 1e-9, 'age 0 = ahora');

  // Hace 4 ticks (200 ms → el CAP de LAG_COMP_MAX_MS): estaba más ATRÁS en su marcha hacia -Z.
  const past = { x: 0, z: 0, y: 0 };
  assert.ok(inst.stateAt(E(1), 200, past));
  assert.ok(past.z > rt.state.z + 0.3, `rebobinado queda atrás (past.z=${past.z.toFixed(2)} vs now=${rt.state.z.toFixed(2)})`);

  // Un age absurdo (10 s) clampa al CAP, no al fondo del anillo: mismo resultado que 250 ms.
  const capped = { x: 0, z: 0, y: 0 };
  const at250 = { x: 0, z: 0, y: 0 };
  inst.stateAt(E(1), 10_000, capped);
  inst.stateAt(E(1), 250, at250);
  assert.deepEqual(capped, at250, 'age > LAG_COMP_MAX_MS clampa al cap (no castiga con pings absurdos)');

  // Entidad inexistente → false.
  assert.equal(inst.stateAt(E(9), 100, past), false);
});

test('Instance.remove: limpia los sets de AOI', () => {
  const inst = new Instance('hub');
  inst.add(E(1), 'a', '#CBB89A', { x: 0, z: 0 }, 't1');
  inst.add(E(2), 'b', '#B8A07E', { x: 5, z: 0 }, 't2');
  inst.updateVisibility();
  assert.ok(inst.visibleDeltaFor(E(1)).some((e) => e.id === E(2)));
  inst.remove(E(2));
  assert.deepEqual(
    inst.visibleDeltaFor(E(1)).map((e) => e.id),
    [1],
    'tras remove, 2 no aparece',
  );
});
