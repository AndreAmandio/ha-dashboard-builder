import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { importLovelace } from '../src/lovelace/import.js';
import { generateLovelace } from '../src/lovelace/generate.js';
import { GLASS_PRESETS } from '../src/lovelace/presets.js';
import { validateDashboard } from '../src/model/validate.js';

const cfg = JSON.parse(readFileSync(new URL('./fixtures/casa-mobile.json', import.meta.url), 'utf8'));
const cardsOf = (c: any, v = 0, s = 0) => c.views[v].sections[s].cards.slice(1);

describe('importLovelace', () => {
  const d = importLovelace(cfg);
  it('produces a valid dashboard', () => {
    expect(validateDashboard(d)).toEqual({ ok: true, errors: [] });
    expect(d.slug).toBe('casa-mobile');
    expect(d.views.map((v) => v.id)).toEqual(['home', 'security']);
    expect(d.views[0].sections[0].title).toBe('Living Room');
  });
  it('maps known cards', () => {
    const [light, tv, climate] = d.views[0].sections[0].cards;
    expect(light).toMatchObject({ type: 'light', entityId: 'light.living', name: 'Main', icon: 'mdi:ceiling-light' });
    expect(tv).toMatchObject({ type: 'button', entityId: 'switch.tv', action: { type: 'call-service', service: 'switch.toggle' } });
    expect(climate).toMatchObject({ type: 'climate', entityId: 'climate.living' });
  });
  it('unknown cards become raw, identical', () => {
    const raws = d.views[0].sections[0].cards.filter((c) => c.type === 'raw');
    expect(raws).toHaveLength(1);
    expect(raws[0].raw).toEqual(cfg.views[0].sections[0].cards[4]);
  });
  it('round-trips', () => {
    const out: any = generateLovelace(d, GLASS_PRESETS['glass-dark']);
    expect(out.title).toBe(cfg.title);
    expect(out.views.length).toBe(cfg.views.length);
    cfg.views.forEach((v: any, vi: number) => {
      expect(out.views[vi].path).toBe(v.path);
      expect(out.views[vi].title).toBe(v.title);
      v.sections.forEach((s: any, si: number) => {
        const src = s.cards, got = out.views[vi].sections[si].cards;
        expect(got.length).toBe(src.length);
        expect(got[0]).toEqual(src[0]);
        src.forEach((sc: any, i: number) => {
          const gc = got[i];
          const known = ['custom:mushroom-entity-card', 'custom:mushroom-light-card', 'custom:mushroom-climate-card'].includes(sc.type);
          if (!known) return expect(JSON.stringify(gc)).toBe(JSON.stringify(sc));
          expect(gc.type).toBe(sc.type);
          for (const k of ['entity', 'name', 'icon', 'tap_action']) expect(gc[k]).toEqual(sc[k]);
          expect(gc.card_mod).toBeDefined();
        });
      });
    });
  });
  it('card with unsupported keys stays raw (lossless)', () => {
    const c = { type: 'custom:mushroom-entity-card', entity: 'light.x', hold_action: { action: 'none' } };
    const r = importLovelace({ title: 'T', views: [{ title: 'V', cards: [c] }] });
    expect(r.views[0].sections[0].cards[0]).toMatchObject({ type: 'raw', raw: c });
    expect(validateDashboard(r).ok).toBe(true);
  });
  it('handles empty title/odd views', () => {
    expect(validateDashboard(importLovelace({ title: '', views: [{}, {}] })).ok).toBe(true);
  });
});
