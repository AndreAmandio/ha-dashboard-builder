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

describe('theme overrides', () => {
  const d = (theme: any): Dashboard => ({ ...dash([{ id: 'a', type: 'entity', entityId: 'sensor.x' }]), theme });
  const style = (c: any) => cardsOf(c)[0].card_mod.style as string;
  it('overrides background/blur/radius/accent/font', () => {
    const s = style(generateLovelace(d({ background: 'rgba(1,2,3,0.5)', blur: 7, radius: 5, accent: '#ff0000', font: 'Inter' }), GLASS_PRESETS['glass-dark']));
    expect(s).toContain('background: rgba(1,2,3,0.5)');
    expect(s).toContain('blur(7px)');
    expect(s).toContain('border-radius: 5px');
    expect(s).toContain('\n  --primary-color: #ff0000');
    expect(s).toContain('font-family: Inter');
  });
  it('theme preset selects base preset', () => {
    expect(style(generateLovelace(d({ preset: 'glass-light' }), GLASS_PRESETS['glass-dark']))).toContain(GLASS_PRESETS['glass-light'].background);
  });
  it('no theme keeps preset', () => {
    expect(style(generateLovelace(d(undefined), GLASS_PRESETS['glass-dark']))).toContain('blur(16px)');
  });
});
