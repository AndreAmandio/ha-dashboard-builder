import { describe, it, expect } from 'vitest';
import Fastify from 'fastify';
import { openDb } from '../src/db/db.js';
import { registerRoutes } from '../src/api/routes.js';

function app() {
  const a = Fastify();
  registerRoutes(a, { async getEntities() { return []; }, async getAreas() { return [{ area_id: 'k', name: 'Kitchen' }]; } } as any, openDb(':memory:'));
  return a;
}
describe('dashboard REST', () => {
  it('crud + validation', async () => {
    const a = app();
    expect((await a.inject('/api/areas')).json()).toEqual([{ area_id: 'k', name: 'Kitchen' }]);
    const bad = await a.inject({ method: 'POST', url: '/api/dashboards', payload: { slug: 'Bad Slug', title: '' } });
    expect(bad.statusCode).toBe(400);
    expect(bad.json().errors.length).toBeGreaterThan(0);
    const ok = await a.inject({ method: 'POST', url: '/api/dashboards', payload: { slug: 'casa', title: 'Casa' } });
    expect(ok.statusCode).toBe(201);
    const id = ok.json().id;
    expect((await a.inject('/api/dashboards')).json()).toHaveLength(1);
    expect((await a.inject(`/api/dashboards/${id}`)).json().slug).toBe('casa');
    const put = await a.inject({ method: 'PUT', url: `/api/dashboards/${id}`, payload: { slug: 'x y', title: 'T', views: [] } });
    expect(put.statusCode).toBe(400);
    const put2 = await a.inject({ method: 'PUT', url: `/api/dashboards/${id}`, payload: { slug: 'casa2', title: 'T', views: [] } });
    expect(put2.json().slug).toBe('casa2');
    expect((await a.inject({ method: 'DELETE', url: `/api/dashboards/${id}` })).statusCode).toBe(204);
    expect((await a.inject(`/api/dashboards/${id}`)).statusCode).toBe(404);
  });
  it('duplicate slug returns 409', async () => {
    const a = app();
    const first = await a.inject({ method: 'POST', url: '/api/dashboards', payload: { slug: 'casa', title: 'Casa' } });
    expect(first.statusCode).toBe(201);
    const dup = await a.inject({ method: 'POST', url: '/api/dashboards', payload: { slug: 'casa', title: 'Outra' } });
    expect(dup.statusCode).toBe(409);
    expect(dup.json().errors.length).toBeGreaterThan(0);
    const other = await a.inject({ method: 'POST', url: '/api/dashboards', payload: { slug: 'sala', title: 'Sala' } });
    const put = await a.inject({ method: 'PUT', url: `/api/dashboards/${other.json().id}`, payload: { slug: 'casa', title: 'Sala', views: [] } });
    expect(put.statusCode).toBe(409);
    expect(put.json().errors.length).toBeGreaterThan(0);
  });
});
