/**
 * Cliente de verificación del world-server (S0.4 DoD). No es un test unitario:
 * abre conexiones reales contra el server corriendo y comprueba el flujo completo
 * (handshake, movimiento autoritativo, presencia, anti-replay de ticket, BYE y resume).
 *   pnpm --filter @polyheim/world-server verify   (con el server escuchando)
 */

import { WebSocket } from 'ws';
import {
  encode,
  decode,
  C2S,
  S2C,
  PROTOCOL_VERSION,
  DEFAULT_WORLD_ID,
  type S2CMessage,
  type DeltaEntity,
} from '@polyheim/shared';

const HTTP = process.env.WORLD_HTTP ?? 'http://localhost:2567';
const WS_URL = process.env.WORLD_WS ?? 'ws://localhost:2567/world';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getTicket(handle: string): Promise<string> {
  const res = await fetch(`${HTTP}/world/tickets`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ worldId: DEFAULT_WORLD_ID, handle }),
  });
  const json = (await res.json()) as { ticket: string };
  return json.ticket;
}

type Session = { ws: WebSocket; selfId: number; resumeToken: string; events: S2CMessage[] };

/** Abre una sesión: HELLO con `firstMessage` (ticket nuevo o resume), resuelve en WELCOME. */
function open(firstMessage: Uint8Array): Promise<Session> {
  return new Promise<Session>((resolve, reject) => {
    const ws = new WebSocket(WS_URL);
    const events: S2CMessage[] = [];
    const timer = setTimeout(() => reject(new Error('timeout esperando WELCOME')), 4000);
    ws.on('open', () => ws.send(firstMessage));
    ws.on('message', (data: Buffer) => {
      const msg = decode<S2CMessage>(data); // frames binarios
      if (!msg) return;
      events.push(msg);
      if (msg.op === S2C.WELCOME) {
        clearTimeout(timer);
        resolve({ ws, selfId: msg.selfId, resumeToken: msg.resumeToken, events });
      }
    });
    ws.on('error', reject);
  });
}

async function connect(handle: string): Promise<Session> {
  const ticket = await getTicket(handle);
  return open(encode({ op: C2S.HELLO, ticket, protocol: PROTOCOL_VERSION }));
}

/** Reconexión por resume: el server prueba identidad con el resumeToken (no requiere ticket). */
function resumeConnect(resumeToken: string): Promise<Session> {
  return open(encode({ op: C2S.HELLO, ticket: '', protocol: PROTOCOL_VERSION, resumeToken }));
}

function findSelf(events: S2CMessage[], selfId: number): DeltaEntity | undefined {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e && e.op === S2C.DELTA) return e.entities.find((x) => x.id === selfId);
  }
  return undefined;
}

async function main(): Promise<void> {
  let fails = 0;
  const ok = (m: string) => console.log(`  ✓ ${m}`);
  const bad = (m: string) => {
    console.log(`  ✗ ${m}`);
    fails++;
  };

  console.log('world-server · verificación');

  // 1) HELLO → WELCOME
  const a = await connect('carlos');
  ok(`HELLO→WELCOME (selfId=${a.selfId})`);

  // 2) INPUT mueve la entidad (autoritativo)
  for (let i = 0; i < 16; i++) {
    a.ws.send(encode({ op: C2S.INPUT, seq: i + 1, f: 1, r: 0, yaw: 0, dtMs: 50, sprint: false, jump: false, dash: false }));
    await sleep(50);
  }
  await sleep(150);
  const me = findSelf(a.events, a.selfId);
  if (me && me.z < 5.5) ok(`INPUT mueve la entidad por el server (z=${me.z.toFixed(2)})`);
  else bad(`la entidad no se movió (${JSON.stringify(me)})`);

  // 2.5) SALTO (v10, D115): un INPUT con jump eleva la `y` autoritativa y luego aterriza (grounded).
  const groundedY = me?.y ?? 0;
  let peakY = groundedY;
  a.ws.send(encode({ op: C2S.INPUT, seq: 100, f: 0, r: 0, yaw: 0, dtMs: 50, sprint: false, jump: true, dash: false }));
  for (let i = 0; i < 14; i++) {
    a.ws.send(encode({ op: C2S.INPUT, seq: 101 + i, f: 0, r: 0, yaw: 0, dtMs: 50, sprint: false, jump: false, dash: false }));
    await sleep(50);
    const s = findSelf(a.events, a.selfId);
    if (s) peakY = Math.max(peakY, s.y);
  }
  await sleep(150);
  if (peakY > groundedY + 0.3) ok(`SALTO eleva la entidad por el server (pico +${(peakY - groundedY).toFixed(2)} m)`);
  else bad(`el salto no elevó la entidad (pico +${(peakY - groundedY).toFixed(2)} m)`);
  const landed = findSelf(a.events, a.selfId);
  if (landed?.grounded) ok('SALTO: la entidad volvió al suelo (grounded)');
  else bad(`no aterrizó (grounded=${landed?.grounded})`);

  // 3) segundo cliente → el primero recibe ENTITY_JOIN
  const mark = a.events.length;
  const b = await connect('ana');
  await sleep(200);
  if (a.events.slice(mark).some((e) => e.op === S2C.ENTITY_JOIN))
    ok('ENTITY_JOIN recibido por el primer cliente');
  else bad('no llegó ENTITY_JOIN');

  // 4) ticket reusado se rechaza (un solo uso)
  const reuse = await getTicket('mallory');
  await new Promise<void>((resolve) => {
    let rejected = false;
    const ws = new WebSocket(WS_URL);
    ws.on('open', () => {
      ws.send(encode({ op: C2S.HELLO, ticket: reuse, protocol: PROTOCOL_VERSION }));
      const ws2 = new WebSocket(WS_URL);
      ws2.on('open', () =>
        ws2.send(encode({ op: C2S.HELLO, ticket: reuse, protocol: PROTOCOL_VERSION })),
      );
      ws2.on('message', (d: Buffer) => {
        const m = decode<S2CMessage>(d);
        if (m && m.op === S2C.ERROR) {
          rejected = true;
          ok('ticket reusado rechazado (ERROR)');
        }
        ws.close();
        ws2.close();
        resolve();
      });
    });
    setTimeout(() => {
      if (!rejected) bad('el ticket reusado no fue rechazado');
      resolve();
    }, 1500);
  });

  // 5) BYE (salida limpia) → ENTITY_LEAVE PRONTO (no espera la gracia, docs/05 §2.2)
  const mark2 = a.events.length;
  b.ws.send(encode({ op: C2S.BYE }));
  await sleep(300);
  if (a.events.slice(mark2).some((e) => e.op === S2C.ENTITY_LEAVE))
    ok('ENTITY_LEAVE tras BYE (inmediato)');
  else bad('no llegó ENTITY_LEAVE tras BYE');

  // 6) caída ABRUPTA + RESUME dentro de la gracia → re-adopta la MISMA entidad
  const c = await connect('beto');
  const cId = c.selfId;
  c.ws.close(); // caída abrupta (no BYE): la gracia conserva la entidad
  await sleep(300);
  const resumed = await resumeConnect(c.resumeToken);
  if (resumed.selfId === cId) ok(`resume re-adoptó la misma entidad (selfId=${cId})`);
  else bad(`resume creó una entidad nueva (${resumed.selfId} ≠ ${cId})`);

  resumed.ws.send(encode({ op: C2S.BYE }));
  a.ws.send(encode({ op: C2S.BYE }));
  console.log(fails === 0 ? '\n✅ world-server OK' : `\n❌ ${fails} fallo(s)`);
  await sleep(50);
  process.exit(fails === 0 ? 0 : 1);
}

main().catch((e: unknown) => {
  console.error('error de verificación:', e);
  process.exit(1);
});
