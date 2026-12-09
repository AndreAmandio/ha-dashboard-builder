import type { Action, Card, Dashboard } from '../model/types.js';
import { resolvePreset, type GlassPreset } from './presets.js';

export interface LovelaceConfig { title: string; views: Array<Record<string, unknown>> }
type Out = Record<string, unknown>;

function actionOut(a: Action): Out {
  switch (a.type) {
    case 'call-service': { const o: Out = { action: 'call-service', service: a.service }; if (a.data) o.service_data = a.data; return o; }
    case 'navigate': return { action: 'navigate', navigation_path: a.path };
    case 'more-info': return { action: 'more-info' };
    case 'none': return { action: 'none' };
    default: return { action: 'toggle' };
  }
}

function glass(p: GlassPreset, extra?: string): Out {
  return { style: `ha-card {\n  background: ${p.background};\n  backdrop-filter: blur(${p.blur}px);\n  -webkit-backdrop-filter: blur(${p.blur}px);\n  border-radius: ${p.radius}px;\n  border: ${p.border};\n  color: ${p.color};${p.accent ? `\n  --primary-color: ${p.accent};\n  --rgb-primary-color: ${p.accent};` : ''}${p.font ? `\n  font-family: ${p.font};` : ''}\n}${extra ? '\n' + extra : ''}` };
}

function genCard(c: Card, p: GlassPreset, known?: Set<string>): Out {
  if (c.type === 'raw') return (c.raw ?? { type: 'markdown', content: '⚠️ Empty raw card' }) as Out;
  if (c.entityId && known && !known.has(c.entityId)) {
    return { type: 'markdown', content: `⚠️ Entity not found: ${c.entityId}`, card_mod: glass(p) };
  }
  const base: Out = { entity: c.entityId };
  if (c.name) base.name = c.name;
  if (c.icon) base.icon = c.icon;
  let out: Out;
  switch (c.type) {
    case 'button':
      out = { type: 'custom:mushroom-entity-card', ...base, tap_action: c.action ? actionOut(c.action) : { action: 'toggle' } }; break;
    case 'light':
      out = { type: 'custom:mushroom-light-card', ...base, show_brightness_control: true }; break;
    case 'climate':
      out = { type: 'custom:mushroom-climate-card', ...base }; break;
    default:
      out = { type: 'custom:mushroom-entity-card', ...base };
      if (c.action) out.tap_action = actionOut(c.action);
  }
  out.card_mod = glass(p, c.style);
  return out;
}

export function generateLovelace(d: Dashboard, basePreset: GlassPreset, knownEntities?: Set<string>): LovelaceConfig {
  const preset = resolvePreset(d.theme, basePreset);
  return {
    title: d.title,
    views: d.views.map((v) => ({
      title: v.title,
      path: v.id,
      type: 'sections',
      sections: v.sections.map((s) => ({
        type: 'grid',
        cards: [
          { type: 'heading', heading: s.title },
          ...s.cards.map((c) => genCard(c, preset, knownEntities)),
        ],
      })),
    })),
  };
}
