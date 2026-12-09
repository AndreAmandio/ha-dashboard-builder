import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import type { Dashboard } from '../model/types.js';

const DIR = dirname(fileURLToPath(import.meta.url));

export function builtinTemplates(): Record<string, Dashboard> {
  const out: Record<string, Dashboard> = {};
  for (const f of readdirSync(DIR).filter(f => f.endsWith('.json')).sort())
    out[f.replace(/\.json$/, '')] = JSON.parse(readFileSync(join(DIR, f), 'utf8'));
  return out;
}

export function uniqueSlug(base: string, taken: Set<string>): string {
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
}

/** Deep-copies a dashboard with fresh ids and a slug not in `taken`. */
export function instantiate(t: Dashboard, taken: Set<string>, title?: string): Dashboard {
  const d: Dashboard = JSON.parse(JSON.stringify(t));
  d.id = randomUUID();
  if (title) d.title = title;
  d.slug = uniqueSlug(t.slug, taken);
  for (const v of d.views ?? []) {
    v.id = randomUUID();
    for (const s of v.sections ?? []) {
      s.id = randomUUID();
      for (const c of s.cards ?? []) c.id = randomUUID();
    }
  }
  return d;
}

export function slugify(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'template';
}
