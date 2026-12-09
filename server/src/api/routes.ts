import type { FastifyInstance } from 'fastify';
import type { HaClient } from '../ha/client.js';
import type { Db } from '../db/db.js';
import { createDashboardRepo } from '../db/db.js';
import { randomUUID } from 'node:crypto';
import { validateDashboard } from '../model/validate.js';
import type { Dashboard } from '../model/types.js';
import { importLovelace } from '../lovelace/import.js';
import { publish, HaUnavailableError, UnmanagedDashboardError } from '../lovelace/publish.js';

export function registerRoutes(app: FastifyInstance, ha: Pick<HaClient, 'getEntities'> & Partial<HaClient>, db?: Db) {
  app.get('/api/entities', async () => ha.getEntities());
  app.get('/api/areas', async (_req, reply) => {
    if (!ha.getAreas) return reply.code(503).send({ error: 'HA unavailable' });
    return ha.getAreas();
  });
  app.post<{ Body: { urlPath?: string } }>('/api/import', async (req, reply) => {
    const urlPath = req.body?.urlPath;
    if (typeof urlPath !== 'string' || !urlPath) return reply.code(400).send({ error: 'urlPath required' });
    if (!ha.call) return reply.code(503).send({ error: 'HA unavailable' });
    try {
      const cfg = await ha.call<any>('lovelace/config', { url_path: urlPath === 'lovelace' ? null : urlPath, force: false });
      return importLovelace(cfg);
    } catch (e) {
      return reply.code(502).send({ error: (e as Error).message });
    }
  });
  if (!db) return;
  const repo = createDashboardRepo(db);
  app.post<{ Params: { id: string } }>('/api/dashboards/:id/publish', async (req, reply) => {
    const d = repo.get(req.params.id);
    if (!d) return reply.code(404).send({ error: 'dashboard not found' });
    try {
      return await publish(ha as HaClient, d, { db });
    } catch (e) {
      if (e instanceof HaUnavailableError) return reply.code(503).send({ error: e.message });
      if (e instanceof UnmanagedDashboardError) return reply.code(409).send({ error: e.message });
      throw e;
    }
  });
  const save = (d: Dashboard, reply: any) => {
    const v = validateDashboard(d);
    if (!v.ok) return reply.code(400).send({ errors: v.errors });
    repo.save(d);
    return d;
  };
  app.get('/api/dashboards', async () => repo.list());
  app.post<{ Body: Dashboard }>('/api/dashboards', async (req, reply) => {
    const body = req.body;
    if (!body || typeof body !== 'object') return reply.code(400).send({ errors: ['dashboard must be an object'] });
    const d = { ...body, views: body.views ?? [], id: body.id || randomUUID() } as Dashboard;
    if (repo.get(d.id)) return reply.code(409).send({ error: 'dashboard exists' });
    const r = save(d, reply);
    if (r === d) reply.code(201);
    return r;
  });
  app.get<{ Params: { id: string } }>('/api/dashboards/:id', async (req, reply) => repo.get(req.params.id) ?? reply.code(404).send({ error: 'dashboard not found' }));
  app.put<{ Params: { id: string }; Body: Dashboard }>('/api/dashboards/:id', async (req, reply) => {
    if (!repo.get(req.params.id)) return reply.code(404).send({ error: 'dashboard not found' });
    return save({ ...(req.body as Dashboard), id: req.params.id }, reply);
  });
  app.delete<{ Params: { id: string } }>('/api/dashboards/:id', async (req, reply) => {
    if (!repo.get(req.params.id)) return reply.code(404).send({ error: 'dashboard not found' });
    repo.delete(req.params.id);
    return reply.code(204).send();
  });
}
