import type { FastifyInstance } from 'fastify';
import type { HaClient } from '../ha/client.js';
import type { Db } from '../db/db.js';
import { createDashboardRepo } from '../db/db.js';
import { randomUUID } from 'node:crypto';
import { validateDashboard } from '../model/validate.js';
import type { Dashboard } from '../model/types.js';
import { importLovelace } from '../lovelace/import.js';
import { builtinTemplates, instantiate, slugify, uniqueSlug } from '../templates/templates.js';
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
  app.get('/api/lovelace-dashboards', async (_req, reply) => {
    if (!ha.call) return reply.code(503).send({ error: 'HA unavailable' });
    try {
      const list = await ha.call<any[]>('lovelace/dashboards/list');
      return [{ url_path: null, title: 'Overview', mode: 'storage' }, ...(list ?? []).filter(d => d.url_path)].map(d => ({ url_path: d.url_path ?? null, title: d.title ?? d.url_path ?? 'Overview', mode: d.mode }));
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
    const clash = repo.list().find(x => x.slug === d.slug && x.id !== d.id);
    if (clash) return reply.code(409).send({ errors: [`slug "${d.slug}" already in use`] });
    try { repo.save(d); } catch (e: any) {
      if (e?.code === 'SQLITE_CONSTRAINT_UNIQUE') return reply.code(409).send({ errors: [`slug "${d.slug}" already in use`] });
      throw e;
    }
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
  const customTemplates = () => db.prepare('SELECT name, title, data FROM templates ORDER BY title').all() as { name: string; title: string; data: string }[];
  const findTemplate = (name: string): Dashboard | undefined => {
    const r = db.prepare('SELECT data FROM templates WHERE name = ?').get(name) as { data: string } | undefined;
    return r ? JSON.parse(r.data) : builtinTemplates()[name];
  };
  app.get('/api/templates', async () => [
    ...Object.entries(builtinTemplates()).map(([name, t]) => ({ name, title: t.title, builtin: true })),
    ...customTemplates().map(t => ({ name: t.name, title: t.title, builtin: false })),
  ]);
  app.post<{ Params: { name: string }; Body: { title?: string } }>('/api/templates/:name/instantiate', async (req, reply) => {
    const t = findTemplate(req.params.name);
    if (!t) return reply.code(404).send({ error: 'template not found' });
    const d = instantiate(t, new Set(repo.list().map(x => x.slug)), req.body?.title);
    const r = save(d, reply);
    if (r === d) reply.code(201);
    return r;
  });
  app.post<{ Body: { dashboardId?: string; title?: string } }>('/api/templates', async (req, reply) => {
    const d = req.body?.dashboardId ? repo.get(req.body.dashboardId) : undefined;
    if (!d) return reply.code(404).send({ error: 'dashboard not found' });
    const title = req.body?.title || d.title;
    const taken = new Set([...Object.keys(builtinTemplates()), ...customTemplates().map(t => t.name)]);
    const name = uniqueSlug(slugify(title), taken);
    const data = { ...d, title, slug: name };
    db.prepare('INSERT INTO templates(name, title, data) VALUES (?, ?, ?)').run(name, title, JSON.stringify(data));
    return reply.code(201).send({ name, title, builtin: false });
  });
}
