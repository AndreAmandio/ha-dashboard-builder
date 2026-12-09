import WebSocket from 'ws';

export class HaAuthError extends Error {
  constructor(msg = 'Home Assistant authentication failed') { super(msg); this.name = 'HaAuthError'; }
}
export interface HaEntity { entity_id: string; name?: string | null; original_name?: string | null; platform?: string; device_id?: string | null; area_id?: string | null; [k: string]: unknown }
export interface HaArea { area_id: string; name: string; [k: string]: unknown }
export interface HaDevice { id: string; name?: string | null; area_id?: string | null; [k: string]: unknown }
export interface HaClientOptions { url?: string; token?: string }

type Pending = { resolve: (v: any) => void; reject: (e: Error) => void };

export class HaClient {
  private ws?: WebSocket;
  private nextId = 1;
  private pending = new Map<number, Pending>();
  private url: string;
  private token: string;

  constructor(opts: HaClientOptions = {}) {
    this.url = opts.url ?? process.env.HA_WS_URL ?? 'ws://supervisor/core/websocket';
    this.token = opts.token ?? process.env.SUPERVISOR_TOKEN ?? '';
  }

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.url);
      this.ws = ws;
      let authed = false;
      ws.on('error', (e) => { if (!authed) reject(e); });
      ws.on('close', () => {
        if (!authed) reject(new Error('connection closed before auth'));
        for (const p of this.pending.values()) p.reject(new Error('connection closed'));
        this.pending.clear();
      });
      ws.on('message', (raw) => {
        const m = JSON.parse(raw.toString());
        if (!authed) {
          if (m.type === 'auth_required') ws.send(JSON.stringify({ type: 'auth', access_token: this.token }));
          else if (m.type === 'auth_ok') { authed = true; resolve(); }
          else if (m.type === 'auth_invalid') { reject(new HaAuthError(m.message)); ws.close(); }
          return;
        }
        if (m.type === 'result' && this.pending.has(m.id)) {
          const p = this.pending.get(m.id)!;
          this.pending.delete(m.id);
          if (m.success) p.resolve(m.result);
          else p.reject(new Error(m.error?.message ?? 'HA command failed'));
        }
      });
    });
  }

  call<T>(type: string, payload: object = {}): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return reject(new Error('not connected'));
      const id = this.nextId++;
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ ...payload, id, type }));
    });
  }

  getEntities() { return this.call<HaEntity[]>('config/entity_registry/list'); }
  getAreas() { return this.call<HaArea[]>('config/area_registry/list'); }
  getDevices() { return this.call<HaDevice[]>('config/device_registry/list'); }
  close() { this.ws?.close(); }
}
