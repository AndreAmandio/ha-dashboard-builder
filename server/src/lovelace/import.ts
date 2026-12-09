import type { Action, Card, Dashboard, Section, View } from '../model/types.js';
import type { LovelaceConfig } from './generate.js';

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);

export function slugify(s: unknown, fallback: string): string {
  const r = String(s ?? '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return r || fallback;
}

const ACTION_KEYS: Record<string, string[]> = {
  toggle: ['action'], 'more-info': ['action'], none: ['action'],
  navigate: ['action', 'navigation_path'], 'call-service': ['action', 'service', 'service_data', 'data'],
};

function parseAction(a: unknown): Action | null {
  if (!isObj(a) || typeof a.action !== 'string') return null;
  const allowed = ACTION_KEYS[a.action];
  if (!allowed || Object.keys(a).some((k) => !allowed.includes(k))) return null;
  switch (a.action) {
    case 'navigate': return typeof a.navigation_path === 'string' ? { type: 'navigate', path: a.navigation_path } : null;
    case 'call-service': {
      if (typeof a.service !== 'string') return null;
      const data = (a.service_data ?? a.data) as Record<string, unknown> | undefined;
      return data ? { type: 'call-service', service: a.service, data } : { type: 'call-service', service: a.service };
    }
    default: return { type: a.action as Action['type'] };
  }
}

const TYPE_MAP: Record<string, Card['type']> = {
  'custom:mushroom-entity-card': 'entity', 'custom:mushroom-light-card': 'light', 'custom:mushroom-climate-card': 'climate',
  entity: 'entity', button: 'button', light: 'light', tile: 'entity',
};
const BASE_KEYS = ['type', 'entity', 'name', 'icon', 'tap_action', 'card_mod'];

function importCard(raw: unknown, id: string): Card {
  const rawCard = (): Card => ({ id, type: 'raw', raw: raw as object });
  if (!isObj(raw) || typeof raw.type !== 'string') return rawCard();
  const type = TYPE_MAP[raw.type];
  if (!type || typeof raw.entity !== 'string') return rawCard();
  const extra = type === 'light' && raw.type === 'custom:mushroom-light-card' ? ['show_brightness_control'] : [];
  if (Object.keys(raw).some((k) => ![...BASE_KEYS, ...extra].includes(k))) return rawCard(); // would lose data
  if (raw.show_brightness_control !== undefined && raw.show_brightness_control !== true) return rawCard();
  if (raw.name !== undefined && typeof raw.name !== 'string') return rawCard();
  if (raw.icon !== undefined && typeof raw.icon !== 'string') return rawCard();
  const card: Card = { id, type, entityId: raw.entity };
  if (raw.name) card.name = raw.name as string;
  if (raw.icon) card.icon = raw.icon as string;
  if (raw.tap_action !== undefined) {
    const a = parseAction(raw.tap_action);
    if (!a) return rawCard();
    // generator only emits tap_action for entity/button cards
    if (type !== 'entity' && type !== 'button') return rawCard();
    card.action = a;
    card.type = 'button';
  }
  return card;
}

export function importLovelace(cfg: LovelaceConfig): Dashboard {
  let n = 0;
  const used = new Set<string>();
  const next = (p: string) => `${p}${++n}`;
  const viewId = (v: Obj, i: number) => {
    let base = slugify(v.path ?? v.title, `view-${i + 1}`);
    let id = base, k = 2;
    while (used.has(id)) id = `${base}-${k++}`;
    used.add(id);
    return id;
  };
  const views: View[] = (cfg.views ?? []).map((v, i) => {
    const id = viewId(v, i);
    const sections: Section[] = [];
    const secs = Array.isArray(v.sections) ? v.sections : null;
    if (secs) {
      for (const s of secs) {
        const cards = isObj(s) && Array.isArray(s.cards) ? s.cards : [];
        const first = cards[0];
        const hasHeading = isObj(first) && first.type === 'heading' && typeof first.heading === 'string' && Object.keys(first).length === 2;
        const body = hasHeading ? cards.slice(1) : cards;
        sections.push({
          id: next('s'),
          title: hasHeading ? (first as Obj).heading as string : '',
          cards: body.map((c) => importCard(c, next('c'))),
        });
      }
    } else if (Array.isArray(v.cards)) {
      sections.push({ id: next('s'), title: '', cards: v.cards.map((c) => importCard(c, next('c'))) });
    }
    return { id, title: typeof v.title === 'string' ? v.title : id, sections };
  });
  const title = cfg.title || 'Imported dashboard';
  return { id: `imported-${slugify(title, 'dashboard')}`, slug: slugify(title, 'dashboard'), title, views };
}
