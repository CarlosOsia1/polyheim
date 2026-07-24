import test from 'node:test';
import assert from 'node:assert/strict';
import { encode, decode, C2S, S2C, WireErrorCode, PROTOCOL_VERSION, type S2CMessage } from '@polyheim/shared';
import type { IncomingMessage } from 'node:http';
import type { WebSocket } from 'ws';
import { registerConnection } from './handlers';
import { createWorld } from './state';

/**
 * Cobertura UNITARIA de las RUTAS DE RECHAZO de handlers.ts (D151, deuda de tests marcada por la
 * auditoría de F1: handlers.ts solo tenía cobertura E2E de los caminos felices vía verify-client).
 * Aquí se cubren los rechazos de seguridad/protocolo con un WebSocket simulado — sin socket real ni
 * ticket (esos caminos exigen crypto y ya los ejerce el verify E2E). Es la higiene pre-F2: el parry
 * se apoyará en este transporte.
 */

/** WebSocket simulado: captura los frames enviados y permite disparar los handlers registrados. */
class MockWs {
  readyState = 1; // WebSocket.OPEN
  sent: Uint8Array[] = [];
  closed = false;
  private handlers: Record<string, (...a: unknown[]) => void> = {};
  on(ev: string, cb: (...a: unknown[]) => void): this {
    this.handlers[ev] = cb;
    return this;
  }
  send(data: Uint8Array): void {
    this.sent.push(data);
  }
  close(): void {
    this.closed = true;
    this.readyState = 3;
  }
  ping(): void {}
  terminate(): void {
    this.closed = true;
  }
  fire(ev: string, ...args: unknown[]): void {
    this.handlers[ev]?.(...args);
  }
  /** Mensajes S2C ya decodificados que el server envió a este socket. */
  received(): S2CMessage[] {
    return this.sent.map((d) => decode<S2CMessage>(d)).filter((m): m is S2CMessage => m !== null);
  }
  errorCodes(): number[] {
    return this.received().filter((m) => m.op === S2C.ERROR).map((m) => (m as { code: number }).code);
  }
}

const REQ = { headers: { origin: undefined } } as unknown as IncomingMessage;
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0)); // deja correr el onMessage async

function connect(): { world: ReturnType<typeof createWorld>; ws: MockWs } {
  const world = createWorld();
  const ws = new MockWs();
  registerConnection(world, ws as unknown as WebSocket, REQ);
  return { world, ws };
}

test('handlers: un opcode con el bit alto (S2C spoofeado) se rechaza con BAD_MESSAGE', async () => {
  const { ws } = connect();
  ws.fire('message', Buffer.from([0x83, 0, 0])); // 0x83 = S2C.DELTA: prohibido del cliente
  await flush();
  assert.ok(ws.errorCodes().includes(WireErrorCode.BAD_MESSAGE), 'rechaza el opcode S2C');
});

test('handlers: un mensaje ANTES del HELLO se rechaza (esperaba HELLO)', async () => {
  const { ws } = connect();
  ws.fire('message', Buffer.from(encode({ op: C2S.INPUT, seq: 1, f: 1, r: 0, yaw: 0, dtMs: 16, sprint: false, jump: false, dash: false })));
  await flush();
  assert.ok(ws.errorCodes().includes(WireErrorCode.BAD_MESSAGE), 'exige HELLO primero');
});

test('handlers: HELLO con protocolo distinto → PROTOCOL_MISMATCH y cierre', async () => {
  const { ws } = connect();
  ws.fire('message', Buffer.from(encode({ op: C2S.HELLO, ticket: 'x.y.z', protocol: PROTOCOL_VERSION + 999 })));
  await flush();
  assert.ok(ws.errorCodes().includes(WireErrorCode.PROTOCOL_MISMATCH), 'rechaza el protocolo viejo');
  assert.ok(ws.closed, 'cierra el socket tras el mismatch');
});

test('handlers: un frame binario corrupto (no decodable) se rechaza con BAD_MESSAGE', async () => {
  const { ws } = connect();
  ws.fire('message', Buffer.from([C2S.HELLO, 0xff, 0xff, 0xff])); // prefijo de string mentiroso → decode falla
  await flush();
  assert.ok(ws.errorCodes().includes(WireErrorCode.BAD_MESSAGE), 'frame corrupto rechazado, no crashea');
});

test('handlers: PING antes de HELLO también exige HELLO (no responde PONG a un desconocido)', async () => {
  const { ws } = connect();
  ws.fire('message', Buffer.from(encode({ op: C2S.PING, t: 123 })));
  await flush();
  assert.ok(ws.errorCodes().includes(WireErrorCode.BAD_MESSAGE), 'PING sin HELLO rechazado');
  assert.ok(!ws.received().some((m) => m.op === S2C.PONG), 'no hay PONG para un no autenticado');
});
