import Fastify from 'fastify';
import { HaClient } from './ha/client.js';
import { registerRoutes } from './api/routes.js';
import { openDb } from './db/db.js';

const ha = new HaClient();
await ha.connect();
const app = Fastify({ logger: true });
registerRoutes(app, ha, openDb());
await app.listen({ port: Number(process.env.PORT ?? 8099), host: '0.0.0.0' });
