import { describe, it, expect } from 'vitest';
import { validateDashboard } from '../src/model/validate.js';
import type { Dashboard } from '../src/model/types.js';
const mk = (slug = 'casa'): Dashboard => ({ id: 'd1', slug, title: 'Casa', views: [{ id: 'v1', title: 'V', sections: [{ id: 's1', title: 'S', cards: [{ id: 'c1', type: 'light', entityId: 'light.x' }] }] }] });
describe('validateDashboard', () => {
  it('accepts valid', () => expect(validateDashboard(mk()).ok).toBe(true));
  it('rejects invalid slug', () => { for (const s of ['Bad Slug', '', 'a_b', '-a']) expect(validateDashboard(mk(s)).ok).toBe(false); });
  it('rejects duplicate ids', () => { const d = mk(); d.views[0].sections[0].cards.push({ id: 'c1', type: 'button' }); expect(validateDashboard(d).ok).toBe(false); });
});

import { validateDashboard as vd } from '../src/model/validate.js';
describe('theme validation', () => {
  const base = { id: 'd', slug: 's', title: 'T', views: [] } as any;
  it('accepts valid theme', () => expect(vd({ ...base, theme: { preset: 'glass-dark', blur: 10, accent: '#fff' } }).ok).toBe(true));
  it('rejects bad theme', () => {
    const r = vd({ ...base, theme: { preset: 'nope', blur: -1, font: 'a;b' } });
    expect(r.errors).toEqual(expect.arrayContaining(['invalid theme preset: nope', 'invalid theme blur', 'invalid theme font']));
  });
});
