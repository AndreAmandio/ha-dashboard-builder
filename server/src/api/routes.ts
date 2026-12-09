import type { FastifyInstance } from 'fastify';
import type { HaClient } from '../ha/client.js';
import type { Db } from '../db/db.js';
import { createDashboardRepo } from '../db/db.js';
import { publish, HaUnavailableError, UnmanagedDashboardError } from '../lovelace/publish.js';

export function registerRoutes(app: FastifyInstance, ha: Pick<HaClient, 'getEntities'> & Partial<HaClient>, db?: Db) {
  app.get('/api/entities', async () => ha.getEntities());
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
}
