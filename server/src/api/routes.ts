import type { FastifyInstance } from 'fastify';
import type { HaClient } from '../ha/client.js';

export function registerRoutes(app: FastifyInstance, ha: Pick<HaClient, 'getEntities'>) {
  app.get('/api/entities', async () => ha.getEntities());
}
