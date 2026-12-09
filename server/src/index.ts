import Fastify from 'fastify';
import { HaClient } from './ha/client.js';
import { registerRoutes } from './api/routes.js';
import fastifyStatic from '@fastify/static';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db/db.js';

const ha = new HaClient();
await ha.connect();
const app = Fastify({ logger: true });
registerRoutes(app, ha, openDb());
const webDir = process.env.WEB_DIR ?? join(dirname(fileURLToPath(import.meta.url)), '../../web/dist/web/browser');
if (existsSync(webDir)) await app.register(fastifyStatic, { root: webDir, prefix: '/' });
await app.listen({ port: Number(process.env.PORT ?? 8099), host: '0.0.0.0' });
