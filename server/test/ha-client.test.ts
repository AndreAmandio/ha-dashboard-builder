import { describe, it, expect, afterEach } from 'vitest';
import { WebSocketServer } from 'ws';
import { AddressInfo } from 'net';
import { HaClient, HaAuthError } from '../src/ha/client.js';

let wss: WebSocketServer;
function serve(token: string) {
  wss = new WebSocketServer({ port: 0 });
  wss.on('connection', (ws) => {
    ws.send(JSON.stringify({ type: 'auth_required' }));
    ws.on('message', (raw) => {
      const m = JSON.parse(raw.toString());
      if (m.type === 'auth') {
        ws.send(JSON.stringify({ type: m.access_token === token ? 'auth_ok' : 'auth_invalid' }));
      } else if (m.type === 'config/entity_registry/list') {
        ws.send(JSON.stringify({ id: m.id, type: 'result', success: true, result: [{ entity_id: 'light.a', name: 'A' }] }));
      } else {
        ws.send(JSON.stringify({ id: m.id, type: 'result', success: false, error: { code: 'x', message: 'nope' } }));
      }
    });
  });
  return `ws://127.0.0.1:${(wss.address() as AddressInfo).port}`;
}
afterEach(() => new Promise<void>((r) => wss.close(() => r())));

describe('HaClient', () => {
  it('getEntities returns entities', async () => {
    const c = new HaClient({ url: serve('tok'), token: 'tok' });
    await c.connect();
    expect(await c.getEntities()).toEqual([{ entity_id: 'light.a', name: 'A' }]);
    c.close();
  });
  it('rejects bad auth with HaAuthError', async () => {
    const c = new HaClient({ url: serve('tok'), token: 'bad' });
    await expect(c.connect()).rejects.toBeInstanceOf(HaAuthError);
  });
  it('rejects failed commands', async () => {
    const c = new HaClient({ url: serve('tok'), token: 'tok' });
    await c.connect();
    await expect(c.call('foo')).rejects.toThrow('nope');
    c.close();
  });
});
