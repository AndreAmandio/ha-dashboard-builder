import { describe, it, expect } from 'vitest';
import Fastify from 'fastify';
import { openDb } from '../src/db/db.js';
import { registerRoutes } from '../src/api/routes.js';
import { builtinTemplates } from '../src/templates/templates.js';
import { validateDashboard } from '../src/model/validate.js';

function app(call?: any) {
  const a = Fastify();
  registerRoutes(a, { async getEntities() { return []; }, call } as any, openDb(':memory:'));
  return a;
}
const ids = (d: any) => d.views.flatMap((v: any) => [v.id, ...v.sections.flatMap((s: any) => [s.id, ...s.cards.map((c: any) => c.id)])]);

describe('templates', () => {
  it('builtins are valid', () => {
    const t = builtinTemplates();
    expect(Object.keys(t).sort()).toEqual(['controlo-rapido', 'quarto', 'sala']);
    for (const d of Object.values(t)) expect(validateDashboard(d).errors).toEqual([]);
  });
  it('lists and instantiates twice with unique ids/slug', async () => {
    const a = app();
    expect((await a.inject('/api/templates')).json().map((t: any) => t.name)).toContain('sala');
    const r1 = await a.inject({ method: 'POST', url: '/api/templates/sala/instantiate', payload: {} });
    const r2 = await a.inject({ method: 'POST', url: '/api/templates/sala/instantiate', payload: {} });
    expect(r1.statusCode).toBe(201); expect(r2.statusCode).toBe(201);
    const [d1, d2] = [r1.json(), r2.json()];
    expect(validateDashboard(d1).ok).toBe(true);
    expect(d1.slug).toBe('sala'); expect(d2.slug).toBe('sala-2');
    expect(d1.id).not.toBe(d2.id);
    expect(ids(d1).filter((i: string) => ids(d2).includes(i))).toEqual([]);
    expect((await a.inject('/api/dashboards')).json()).toHaveLength(2);
    expect((await a.inject({ method: 'POST', url: '/api/templates/nope/instantiate', payload: {} })).statusCode).toBe(404);
  });
  it('save-as-template round-trips', async () => {
    const a = app();
    const d = (await a.inject({ method: 'POST', url: '/api/templates/quarto/instantiate', payload: { title: 'Meu Quarto' } })).json();
    const s = await a.inject({ method: 'POST', url: '/api/templates', payload: { dashboardId: d.id } });
    expect(s.statusCode).toBe(201);
    const { name } = s.json();
    expect(name).toBe('meu-quarto');
    expect((await a.inject('/api/templates')).json().find((t: any) => t.name === name).builtin).toBe(false);
    const n = (await a.inject({ method: 'POST', url: `/api/templates/${name}/instantiate`, payload: {} })).json();
    expect(validateDashboard(n).ok).toBe(true);
    expect(n.id).not.toBe(d.id);
    expect(n.slug).toBe('meu-quarto');
    expect(n.views[0].sections.map((x: any) => x.title)).toEqual(d.views[0].sections.map((x: any) => x.title));
    expect(ids(n).filter((i: string) => ids(d).includes(i))).toEqual([]);
    expect((await a.inject({ method: 'POST', url: '/api/templates', payload: { dashboardId: 'x' } })).statusCode).toBe(404);
  });
  it('lists lovelace dashboards incl. default', async () => {
    const calls: string[] = [];
    const a = app(async (t: string) => { calls.push(t); return [{ url_path: 'mobile', title: 'Mobile', mode: 'storage' }]; });
    const r = (await a.inject('/api/lovelace-dashboards')).json();
    expect(calls).toEqual(['lovelace/dashboards/list']);
    expect(r).toEqual([{ url_path: null, title: 'Overview', mode: 'storage' }, { url_path: 'mobile', title: 'Mobile', mode: 'storage' }]);
    expect((await app().inject('/api/lovelace-dashboards')).statusCode).toBe(503);
  });
});
