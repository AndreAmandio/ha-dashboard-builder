import type { Dashboard, ValidationResult } from './types.js';
import { GLASS_PRESETS } from '../lovelace/presets.js';
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const TYPES = ['button', 'entity', 'light', 'climate', 'raw'];
export function validateDashboard(d: Dashboard): ValidationResult {
  const errors: string[] = [];
  if (!d || typeof d !== 'object') return { ok: false, errors: ['dashboard must be an object'] };
  if (!d.id) errors.push('id required');
  if (typeof d.slug !== 'string' || !SLUG.test(d.slug)) errors.push(`invalid slug: ${d.slug}`);
  if (!d.title) errors.push('title required');
  if (d.theme !== undefined) {
    const t = d.theme as unknown as Record<string, unknown>;
    if (!t || typeof t !== 'object' || Array.isArray(t)) errors.push('theme must be an object');
    else {
      if (t.preset !== undefined && (typeof t.preset !== 'string' || !GLASS_PRESETS[t.preset])) errors.push(`invalid theme preset: ${String(t.preset)}`);
      for (const k of ['background', 'accent', 'font']) if (t[k] !== undefined && (typeof t[k] !== 'string' || /[;{}]/.test(t[k] as string))) errors.push(`invalid theme ${k}`);
      for (const k of ['blur', 'radius']) if (t[k] !== undefined && (typeof t[k] !== 'number' || !(t[k] as number >= 0) || (t[k] as number) > 200)) errors.push(`invalid theme ${k}`);
    }
  }
  const ids = new Set<string>();
  const chk = (id: string, what: string) => {
    if (!id) errors.push(`${what} id required`);
    else if (ids.has(id)) errors.push(`duplicate id: ${id}`);
    else ids.add(id);
  };
  for (const v of d.views ?? []) {
    chk(v.id, 'view');
    for (const s of v.sections ?? []) {
      chk(s.id, 'section');
      for (const c of s.cards ?? []) {
        chk(c.id, 'card');
        if (!TYPES.includes(c.type)) errors.push(`invalid card type: ${c.type}`);
        if (c.type === 'raw' && !c.raw) errors.push(`raw card ${c.id} needs raw`);
        if (c.type !== 'raw' && !c.entityId && c.type !== 'button') errors.push(`card ${c.id} needs entityId`);
      }
    }
  }
  return { ok: errors.length === 0, errors };
}
