import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMovement,
  COYOTE_S,
  SWIM_SPEED,
  SWIM_VMAX,
  SWIM_BUOYANCY,
  SWIM_VDRAG,
  SWIM_FLOAT_DEPTH,
  WATER_ENTER_DEPTH,
  WATER_EXIT_DEPTH,
  WORLD_RADIUS,
  WORLD_EDGE_SOFT_M,
  type MoveState,
  type MoveInput,
  type HeightSampler,
  type WaterSampler,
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

test('frontera del mundo circular (D152): jamás se cruza WORLD_RADIUS; el empuje suave frena en la banda', () => {
  // Cerca del borde (+X), empujando hacia AFUERA sostenido: el empuje suave (D49) lo frena y NUNCA cruza.
  const s: MoveState = { x: WORLD_RADIUS - 20, z: 0, vx: 0, vz: 0 };
  for (let i = 0; i < 600; i++) applyMovement(s, fwdX, DT, [], flat); // 10 s empujando el borde
  const r = Math.hypot(s.x, s.z);
  // ⭐ INVARIANTE DURO: nunca cruza el radio del mundo (mundo finito, server-authoritative).
  assert.ok(r <= WORLD_RADIUS + 1e-6, `nunca cruza el radio (r=${r.toFixed(2)} ≤ ${WORLD_RADIUS})`);
  // Quedó frenado DENTRO de la banda del borde (el empuje suave engranó; no cruzó al vacío exterior).
  assert.ok(r > WORLD_RADIUS - WORLD_EDGE_SOFT_M, `frenado en la banda del borde (r=${r.toFixed(2)})`);
  // Moverse HACIA ADENTRO desde el borde es LIBRE (la frontera solo frena la componente saliente).
  const before = Math.hypot(s.x, s.z);
  for (let i = 0; i < 30; i++) applyMovement(s, { f: 1, r: 0, yaw: Math.PI / 2 }, DT, [], flat); // −X, hacia el centro
  assert.ok(Math.hypot(s.x, s.z) < before - 1, 'hacia el centro se aleja del borde sin traba');
});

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

/**
 * ── NADO SUPERFICIAL (P3 · D46/D116) — golden + DETERMINISMO + NO-DESTRUCTIVIDAD.
 * Samplers SINTÉTICOS: lecho plano en y=0 y lámina de agua a y=5 (5 m de hondo) → el nado se prueba como
 * MATEMÁTICA PURA, aislada del agua real de @polyheim/terrain (que ya tiene sus propios golden).
 * La regla dura: SIN `water` la sim debe comportarse EXACTAMENTE como antes (opt-in, igual que el salto).
 */
const lake: WaterSampler = () => 5; // lámina a y=5 sobre lecho plano y=0 ⇒ 5 m de columna
const dry: WaterSampler = () => null; // tierra seca en todas partes

/** Corre `n` ticks de la sim con agua y devuelve el estado. */
function swimFor(s: MoveState, input: MoveInput, n: number, water: WaterSampler = lake): MoveState {
  for (let i = 0; i < n; i++) applyMovement(s, input, DT, [], flat, water);
  return s;
}

test('nado: OPT-IN — sin waterSampler la sim es IDÉNTICA bit a bit (no-destructivo, como el salto)', () => {
  // Misma semilla de estado e inputs: con `undefined` y con un sampler SECO deben coincidir exactamente.
  const a = grounded(0);
  const b = grounded(0);
  for (let i = 0; i < 40; i++) {
    applyMovement(a, jumpTap, DT, [], flat); // sin agua (firma histórica)
    applyMovement(b, jumpTap, DT, [], flat, dry); // con sampler seco
  }
  assert.deepEqual({ y: a.y, vy: a.vy, x: a.x, z: a.z }, { y: b.y, vy: b.vy, x: b.x, z: b.z });
  assert.equal(a.swimming, false, 'sin agua jamás se entra en modo nado');
});

test('nado: cayendo al lago se ENTRA en modo agua y el cuerpo FLOTA a la línea (cabeza fuera, sin buceo D46)', () => {
  const s: MoveState = { x: 0, z: 0, vx: 0, vz: 0, y: 9, vy: 0, grounded: false, airTime: 1, jumpBuffer: Infinity };
  swimFor(s, idle, 240); // 4 s: cae, entra, se estabiliza
  assert.equal(s.swimming, true, 'dentro del lago el modo es AGUA');
  assert.ok(Math.abs((s.y as number) - (5 - SWIM_FLOAT_DEPTH)) < 0.05, `flota en la línea (y≈${5 - SWIM_FLOAT_DEPTH})`);
  assert.ok(Math.abs(s.vy as number) < 0.1, 'la flotación está AMORTIGUADA: reposa, no rebota como corcho');
  assert.equal(s.grounded, false, 'flotando NO estás grounded (D116)');
});

test('nado: el clamp vertical se respeta SIEMPRE (ni zambullida balística ni géiser)', () => {
  const s: MoveState = { x: 0, z: 0, vx: 0, vz: 0, y: 40, vy: -19, grounded: false, airTime: 3, jumpBuffer: Infinity };
  for (let i = 0; i < 300; i++) {
    applyMovement(s, idle, DT, [], flat, lake);
    if (s.swimming === true) assert.ok(Math.abs(s.vy as number) <= SWIM_VMAX + 1e-9, 'vy nunca excede SWIM_VMAX');
  }
});

test('nado: cruzar es LENTO — la rapidez converge a SWIM_SPEED, nunca a MOVE_SPEED (D46: no es atajo)', () => {
  const s: MoveState = { x: 0, z: 0, vx: 0, vz: 0, y: 3.75, vy: 0, grounded: false, airTime: 0, jumpBuffer: Infinity };
  swimFor(s, fwdX, 180); // 3 s nadando de frente
  const speed = Math.hypot(s.vx, s.vz);
  assert.ok(Math.abs(speed - SWIM_SPEED) < 0.05, `nada a ~${SWIM_SPEED} m/s (medido ${speed.toFixed(2)})`);
  assert.ok(s.x > 0, 'avanza hacia +X');
});

test('nado: el SPRINT no acelera en el agua (nadar rápido sería un atajo)', () => {
  const base: MoveState = { x: 0, z: 0, vx: 0, vz: 0, y: 3.75, vy: 0, grounded: false, airTime: 0, jumpBuffer: Infinity };
  const spr: MoveState = { ...base };
  swimFor(base, fwdX, 180);
  swimFor(spr, { ...fwdX, sprint: true }, 180);
  assert.ok(Math.abs(Math.hypot(spr.vx, spr.vz) - Math.hypot(base.vx, base.vz)) < 1e-9, 'sprint es no-op nadando');
});

test('nado: HISTÉRESIS — el modo NO parpadea en la banda entre entrar y salir (la razón de almacenarlo)', () => {
  // Cuerpo dentro de la banda (sumersión entre EXIT y ENTER): el modo debe CONSERVAR su estado previo.
  const mid = 5 - (WATER_ENTER_DEPTH + WATER_EXIT_DEPTH) / 2; // sumersión = 1.15 m ∈ (1.0, 1.3)
  const wasSwimming: MoveState = { x: 0, z: 0, vx: 0, vz: 0, y: mid, vy: 0, swimming: true, jumpBuffer: Infinity };
  applyMovement(wasSwimming, idle, DT, [], flat, lake);
  assert.equal(wasSwimming.swimming, true, 'venía nadando y en la banda SIGUE nadando (no sale antes de tiempo)');
  const wasWalking: MoveState = { x: 0, z: 0, vx: 0, vz: 0, y: mid, vy: 0, swimming: false, grounded: false, jumpBuffer: Infinity };
  applyMovement(wasWalking, idle, DT, [], flat, lake);
  assert.equal(wasWalking.swimming, false, 'venía caminando y en la banda NO entra a nadar (sin parpadeo)');
});

test('nado: el bajío se CAMINA (sumersión < entrada) — no se nada en un charco', () => {
  const shallow: WaterSampler = () => 0.5; // 0.5 m de agua sobre el lecho: por debajo de WATER_ENTER_DEPTH
  const s = grounded(0);
  applyMovement(s, idle, DT, [], flat, shallow);
  assert.equal(s.swimming, false, 'con medio metro de agua se camina, no se nada');
  assert.equal(s.grounded, true, 'sigue haciendo pie');
});

test('nado: SALTAR en agua honda NO hace nada (flotando no estás grounded, D116)', () => {
  const s: MoveState = { x: 0, z: 0, vx: 0, vz: 0, y: 3.75, vy: 0, swimming: true, jumpHeld: false, jumpBuffer: Infinity };
  const y0 = s.y as number;
  swimFor(s, jumpTap, 12); // 0.2 s pulsando salto en 5 m de agua (lecho lejísimos)
  assert.equal(s.swimming, true, 'sigue nadando: el salto no lo saca del agua');
  assert.ok((s.y as number) - y0 < 0.2, 'no hay impulso de salto en agua honda (sin cohete acuático)');
});

test('nado: EXIT-HOP — en la ORILLA (lecho cerca) el salto SÍ empuja para salir (D116)', () => {
  // Lámina a 5 y lecho a 3.5 ⇒ 1.5 m de agua (≤ EXIT_HOP_MAX_DEPTH): la orilla. La línea de flotación (3.75)
  // queda SOBRE el lecho, así que el cuerpo flota de verdad ahí (escenario coherente, no un estado imposible).
  const shore: HeightSampler = () => 3.5;
  const s: MoveState = { x: 0, z: 0, vx: 0, vz: 0, y: 3.75, vy: 0, swimming: true, jumpHeld: false, jumpBuffer: Infinity };
  applyMovement(s, jumpTap, DT, [], shore, lake);
  assert.ok((s.vy as number) > 0, 'el exit-hop da impulso ASCENDENTE para librar el labio');
});

test('nado: DETERMINISMO — dos corridas dan traza bit a bit igual (cliente == servidor)', () => {
  const trace = (): string[] => {
    const s: MoveState = { x: 0, z: 0, vx: 0, vz: 0, y: 9, vy: 0, grounded: false, airTime: 1, jumpBuffer: Infinity };
    const out: string[] = [];
    for (let i = 0; i < 200; i++) {
      applyMovement(s, i % 3 === 0 ? fwdX : idle, DT, [], flat, lake);
      out.push(`${s.y},${s.vy},${s.x},${s.z},${s.vx},${s.vz},${s.swimming}`);
    }
    return out;
  };
  assert.deepEqual(trace(), trace());
});

test('nado: GUARDRAIL — la flotación debe estar CRÍTICAMENTE amortiguada (ζ ≥ 1), o el jugador «brinca»', () => {
  // Bug REAL de P3 (visto por Carlos): con k=30 y c=6 → ζ=0.55 (subamortiguado) el avatar oscilaba sin parar
  // —se hundía y volvía a subir—, y la reconciliación lo re-excitaba 20 veces/s así que jamás se asentaba.
  // El invariante físico del oscilador ÿ = −k·(y−flot) − c·ẏ es ζ = c / (2·√k). Este test rompe si alguien
  // vuelve a tocar el par a una zona que oscila. Es el chequeo que faltaba.
  const zeta = SWIM_VDRAG / (2 * Math.sqrt(SWIM_BUOYANCY));
  assert.ok(zeta >= 1, `ζ=${zeta.toFixed(2)} < 1: la flotación OSCILARÍA (subamortiguada). Sube SWIM_VDRAG o baja SWIM_BUOYANCY.`);
});

test('nado: la flotación NO hace SOBREPICO — se posa en la línea sin rebotar (consecuencia de ζ≥1)', () => {
  // Cae al lago desde arriba y se observa la traza: con ζ≥1 la altura NUNCA supera la línea de flotación
  // (no hay rebote de corcho). Es la comprobación de COMPORTAMIENTO del invariante de arriba.
  const s: MoveState = { x: 0, z: 0, vx: 0, vz: 0, y: 9, vy: 0, grounded: false, airTime: 1, jumpBuffer: Infinity };
  const floatY = 5 - SWIM_FLOAT_DEPTH;
  let maxAfterEntry = -Infinity;
  for (let i = 0; i < 400; i++) {
    applyMovement(s, idle, DT, [], flat, lake);
    if (s.swimming === true) maxAfterEntry = Math.max(maxAfterEntry, s.y as number);
  }
  assert.ok(maxAfterEntry <= floatY + 0.02, `sin sobrepico: máx ${maxAfterEntry.toFixed(3)} ≤ línea ${floatY}`);
});

test('nado: GUARDRAIL — FLOTACIÓN > ENTRADA > SALIDA, o el nado es un estado INESTABLE (el avatar «brinca»)', () => {
  // Bug REAL de P3 (visto por Carlos, diagnosticado con el HUD: sumersión 1.30 vs umbral 1.3 y «nadando: no»).
  // La posición de EQUILIBRIO del muelle (la línea de flotación) DEBE seguir cumpliendo la condición de ENTRADA.
  // Con FLOAT(1.25) < ENTER(1.3) el nado solo se sostenía por la histéresis: como la reconciliación re-siembra
  // `swimming` del server 20 veces/s, al resetearse ya no se podía RE-entrar desde la línea → gravedad → hundirse
  // → cruzar ENTER → nadar → subir → resetear → ... = oscilación permanente. Este test fija el invariante.
  assert.ok(
    SWIM_FLOAT_DEPTH > WATER_ENTER_DEPTH,
    `FLOAT(${SWIM_FLOAT_DEPTH}) debe ser > ENTER(${WATER_ENTER_DEPTH}): si no, flotar te saca de la condición de entrada y el nado oscila.`,
  );
  assert.ok(
    WATER_ENTER_DEPTH > WATER_EXIT_DEPTH,
    `ENTER(${WATER_ENTER_DEPTH}) debe ser > EXIT(${WATER_EXIT_DEPTH}): sin banda de histéresis el modo parpadea en la orilla.`,
  );
});

test('nado: el estado es AUTO-SOSTENIDO — reseteando `swimming` cada tick (como la reconciliación) NO se hunde', () => {
  // Simula el caso REAL que rompía: el ancla del server re-siembra `swimming=false` en cada snapshot. Con el
  // invariante correcto, al flotar la sumersión (1.25) sigue cumpliendo ENTER (1.1) → se re-entra en el acto y
  // la altura NO se mueve. Antes, esto hacía que el avatar se hundiera y volviera sin parar.
  const s: MoveState = { x: 0, z: 0, vx: 0, vz: 0, y: 9, vy: 0, grounded: false, airTime: 1, jumpBuffer: Infinity };
  swimFor(s, idle, 240); // entra y se estabiliza en la línea
  const settled = s.y as number;
  for (let i = 0; i < 120; i++) {
    s.swimming = false; // ← el reseteo hostil de la reconciliación, cada tick
    applyMovement(s, idle, DT, [], flat, lake);
    assert.ok(Math.abs((s.y as number) - settled) < 0.05, `tick ${i}: la altura NO se hunde pese al reseteo (${s.y})`);
  }
});
