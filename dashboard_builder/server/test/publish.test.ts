import { describe, it, expect } from 'vitest';
import Fastify from 'fastify';
import { openDb, createDashboardRepo } from '../src/db/db.js';
import { publish, HaUnavailableError, UnmanagedDashboardError } from '../src/lovelace/publish.js';
import { registerRoutes } from '../src/api/routes.js';
import type { Dashboard } from '../src/model/types.js';

const dash: Dashboard = { id: 'd1', slug: 'casa', title: 'Casa', views: [{ id: 'v', title: 'V', sections: [{ id: 's', title: 'S', cards: [{ id: 'c', type: 'raw', raw: { type: 'markdown' } }] }] }] };

function fakeHa(opts: { dashboards?: any[]; offline?: boolean } = {}) {
  const dashboards = opts.dashboards ?? [];
  const configs: Record<string, unknown> = {};
  const calls: { type: string; payload: any }[] = [];
  const ha: any = {
    calls, configs, dashboards,
    async call(type: string, payload: any = {}) {
      calls.push({ type, payload });
      if (opts.offline) throw new Error('not connected');
      if (type === 'lovelace/dashboards/list') return dashboards;
      if (type === 'lovelace/dashboards/create') { dashboards.push({ url_path: payload.url_path, mode: 'storage' }); return {}; }
      if (type === 'lovelace/config') { if (!(payload.url_path in configs)) throw new Error('config_not_found'); return configs[payload.url_path]; }
      if (type === 'lovelace/config/save') { configs[payload.url_path] = payload.config; return null; }
      throw new Error('unknown ' + type);
    },
    async getEntities() { return []; },
  };
  return ha;
}
const writes = (ha: any) => ha.calls.filter((c: any) => /create|save/.test(c.type));

describe('publish', () => {
  it('creates dashboard when missing, then saves', async () => {
    const ha = fakeHa(); const db = openDb(':memory:');
    const { backupId } = await publish(ha, dash, { db });
    expect(backupId).toBe(1);
    const types = ha.calls.map((c: any) => c.type);
    expect(types).toContain('lovelace/dashboards/create');
    expect(types.indexOf('lovelace/dashboards/create')).toBeLessThan(types.indexOf('lovelace/config/save'));
    expect(ha.calls.find((c: any) => c.type === 'lovelace/dashboards/create').payload.url_path).toBe('builder-casa');
    expect(ha.configs['builder-casa']).toBeDefined();
  });
  it('stores previous config as backup before saving', async () => {
    const ha = fakeHa({ dashboards: [{ url_path: 'builder-casa', mode: 'storage' }] });
    ha.configs['builder-casa'] = { title: 'old', views: [] };
    const db = openDb(':memory:');
    const { backupId } = await publish(ha, dash, { db });
    const row = db.prepare('SELECT config, dashboard_id FROM backups WHERE id=?').get(backupId) as any;
    expect(JSON.parse(row.config)).toEqual({ title: 'old', views: [] });
    expect(row.dashboard_id).toBe('d1');
    const types = ha.calls.map((c: any) => c.type);
    expect(types.indexOf('lovelace/config')).toBeLessThan(types.indexOf('lovelace/config/save'));
    expect(ha.calls.some((c: any) => c.type === 'lovelace/dashboards/create')).toBe(false);
  });
  it('offline -> HaUnavailableError, no writes, no backup', async () => {
    const ha = fakeHa({ offline: true }); const db = openDb(':memory:');
    await expect(publish(ha, dash, { db })).rejects.toBeInstanceOf(HaUnavailableError);
    expect(writes(ha)).toEqual([]);
    expect(db.prepare('SELECT count(*) c FROM backups').get()).toEqual({ c: 0 });
  });
  it('publishing twice creates two backups', async () => {
    const ha = fakeHa(); const db = openDb(':memory:');
    await publish(ha, dash, { db }); await publish(ha, dash, { db });
    expect(db.prepare('SELECT count(*) c FROM backups').get()).toEqual({ c: 2 });
  });
  it('never touches other dashboards; refuses non-storage collision', async () => {
    const ha = fakeHa({ dashboards: [{ url_path: 'other-dash', mode: 'storage' }, { url_path: 'builder-casa', mode: 'yaml' }] });
    const db = openDb(':memory:');
    await expect(publish(ha, dash, { db })).rejects.toBeInstanceOf(UnmanagedDashboardError);
    expect(writes(ha)).toEqual([]);
    const ha2 = fakeHa({ dashboards: [{ url_path: 'other-dash', mode: 'storage' }] });
    await publish(ha2, dash, { db });
    expect(writes(ha2).every((c: any) => c.payload.url_path === 'builder-casa')).toBe(true);
  });
  it('route publishes, 404 unknown, 503 offline, entities intact', async () => {
    const db = openDb(':memory:'); createDashboardRepo(db).save(dash);
    const app = Fastify(); registerRoutes(app, fakeHa(), db);
    expect((await app.inject({ method: 'POST', url: '/api/dashboards/d1/publish' })).json()).toEqual({ backupId: 1 });
    expect((await app.inject({ method: 'POST', url: '/api/dashboards/zz/publish' })).statusCode).toBe(404);
    expect((await app.inject({ url: '/api/entities' })).statusCode).toBe(200);
    const app2 = Fastify(); registerRoutes(app2, fakeHa({ offline: true }), db);
    expect((await app2.inject({ method: 'POST', url: '/api/dashboards/d1/publish' })).statusCode).toBe(503);
  });
});
