import { describe, it, expect } from 'vitest';
import { generateLovelace } from '../src/lovelace/generate.js';
import { GLASS_PRESETS } from '../src/lovelace/presets.js';
import type { Dashboard, Card } from '../src/model/types.js';

const dash = (cards: Card[]): Dashboard => ({ id: 'd', slug: 's', title: 'T',
  views: [{ id: 'v', title: 'V', sections: [{ id: 's', title: 'S', cards }] }] });
const cardsOf = (c: any) => c.views[0].sections[0].cards.slice(1);

describe('generateLovelace', () => {
  it('toggle button -> tap_action', () => {
    const c = generateLovelace(dash([{ id: 'a', type: 'button', entityId: 'light.x', action: { type: 'toggle' } }]), GLASS_PRESETS['glass-dark']);
    expect(cardsOf(c)[0].tap_action).toEqual({ action: 'toggle' });
  });
  it('raw passes unchanged', () => {
    const raw = { type: 'markdown', content: 'hi' };
    expect(cardsOf(generateLovelace(dash([{ id: 'a', type: 'raw', raw }]), GLASS_PRESETS['glass-dark']))[0]).toEqual(raw);
  });
  it('glass preset applies card_mod blur', () => {
    const c = generateLovelace(dash([{ id: 'a', type: 'entity', entityId: 'sensor.x' }]), GLASS_PRESETS['glass-light']);
    expect(JSON.stringify(cardsOf(c)[0].card_mod)).toContain('blur');
  });
  it('unknown entity warns without throwing', () => {
    const c = generateLovelace(dash([{ id: 'a', type: 'light', entityId: 'light.nope' }]), GLASS_PRESETS['glass-dark'], new Set(['light.x']));
    expect(cardsOf(c)[0].type).toBe('markdown');
    expect(cardsOf(c)[0].content).toContain('light.nope');
  });
});
