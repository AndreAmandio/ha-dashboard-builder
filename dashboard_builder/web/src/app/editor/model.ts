export type CardType = 'button' | 'entity' | 'light' | 'climate' | 'raw';
export interface Action { type: 'toggle' | 'call-service' | 'navigate' | 'more-info' | 'none'; service?: string; data?: Record<string, unknown>; path?: string }
export interface Card { id: string; type: CardType; entityId?: string; name?: string; icon?: string; action?: Action; style?: string; raw?: object }
export interface Section { id: string; title: string; areaId?: string; cards: Card[] }
export interface View { id: string; title: string; sections: Section[] }
export interface Theme { preset?: string; background?: string; blur?: number; radius?: number; accent?: string; font?: string }
export interface DashboardModel { id: string; slug: string; title: string; views: View[]; theme?: Theme }

export const CARD_TYPES: CardType[] = ['button', 'entity', 'light', 'climate', 'raw'];
export const ACTION_TYPES: Action['type'][] = ['toggle', 'call-service', 'navigate', 'more-info', 'none'];

let counter = 0;
export const newId = (p: string) => `${p}-${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export function moveItem<T>(arr: readonly T[], from: number, to: number): T[] {
  const a = [...arr];
  if (from < 0 || from >= a.length) return a;
  const t = Math.max(0, Math.min(to, a.length - 1));
  const [x] = a.splice(from, 1);
  a.splice(t, 0, x);
  return a;
}

const mapView = (d: DashboardModel, vid: string, f: (v: View) => View): DashboardModel =>
  ({ ...d, views: d.views.map(v => (v.id === vid ? f(v) : v)) });
const mapSection = (d: DashboardModel, vid: string, sid: string, f: (s: Section) => Section): DashboardModel =>
  mapView(d, vid, v => ({ ...v, sections: v.sections.map(s => (s.id === sid ? f(s) : s)) }));

export const addView = (d: DashboardModel, title = 'Nova vista'): DashboardModel => ({ ...d, views: [...d.views, { id: newId('view'), title, sections: [] }] });
export const renameView = (d: DashboardModel, vid: string, title: string) => mapView(d, vid, v => ({ ...v, title }));
export const moveView = (d: DashboardModel, from: number, to: number): DashboardModel => ({ ...d, views: moveItem(d.views, from, to) });
export const deleteView = (d: DashboardModel, vid: string): DashboardModel => ({ ...d, views: d.views.filter(v => v.id !== vid) });

export const addSection = (d: DashboardModel, vid: string, title = 'Nova secção') => mapView(d, vid, v => ({ ...v, sections: [...v.sections, { id: newId('sec'), title, cards: [] }] }));
export const updateSection = (d: DashboardModel, vid: string, sid: string, patch: Partial<Omit<Section, 'id' | 'cards'>>) => mapSection(d, vid, sid, s => ({ ...s, ...patch }));
export const moveSection = (d: DashboardModel, vid: string, from: number, to: number) => mapView(d, vid, v => ({ ...v, sections: moveItem(v.sections, from, to) }));
export const deleteSection = (d: DashboardModel, vid: string, sid: string) => mapView(d, vid, v => ({ ...v, sections: v.sections.filter(s => s.id !== sid) }));

export const newCard = (type: CardType = 'entity', entityId?: string): Card =>
  type === 'raw' ? { id: newId('card'), type, raw: { type: 'markdown', content: 'Olá' } }
    : { id: newId('card'), type, ...(entityId ? { entityId } : {}) };
export const addCard = (d: DashboardModel, vid: string, sid: string, card: Card) => mapSection(d, vid, sid, s => ({ ...s, cards: [...s.cards, card] }));
export const updateCard = (d: DashboardModel, vid: string, sid: string, cid: string, patch: Partial<Card>) =>
  mapSection(d, vid, sid, s => ({ ...s, cards: s.cards.map(c => (c.id === cid ? { ...c, ...patch } : c)) }));
export const deleteCard = (d: DashboardModel, vid: string, sid: string, cid: string) => mapSection(d, vid, sid, s => ({ ...s, cards: s.cards.filter(c => c.id !== cid) }));

/** Move a card within or across sections of one view. */
export function moveCard(d: DashboardModel, vid: string, fromSid: string, fromIdx: number, toSid: string, toIdx: number): DashboardModel {
  const v = d.views.find(x => x.id === vid);
  const src = v?.sections.find(s => s.id === fromSid);
  if (!v || !src || !v.sections.some(s => s.id === toSid) || !src.cards[fromIdx]) return d;
  if (fromSid === toSid) return mapSection(d, vid, fromSid, s => ({ ...s, cards: moveItem(s.cards, fromIdx, toIdx) }));
  const card = src.cards[fromIdx];
  return mapView(d, vid, vv => ({
    ...vv,
    sections: vv.sections.map(s => {
      if (s.id === fromSid) return { ...s, cards: s.cards.filter((_, i) => i !== fromIdx) };
      if (s.id === toSid) { const cs = [...s.cards]; cs.splice(Math.min(toIdx, cs.length), 0, card); return { ...s, cards: cs }; }
      return s;
    }),
  }));
}

export interface EntityLike { entity_id: string; area_id?: string | null }
export const cardTypeForEntity = (id: string): CardType => id.startsWith('light.') ? 'light' : id.startsWith('climate.') ? 'climate' : 'entity';

/** Bind a section to an area and bulk-add a card for each entity of the area not already present. */
export function bindArea(d: DashboardModel, vid: string, sid: string, areaId: string, entities: EntityLike[]): DashboardModel {
  return mapSection(d, vid, sid, s => {
    const have = new Set(s.cards.map(c => c.entityId));
    const add = entities.filter(e => e.area_id === areaId && !have.has(e.entity_id)).map(e => newCard(cardTypeForEntity(e.entity_id), e.entity_id));
    return { ...s, areaId: areaId || undefined, cards: [...s.cards, ...add] };
  });
}

export function setTheme(d: DashboardModel, patch: Partial<Theme>): DashboardModel {
  const t: Record<string, unknown> = { ...d.theme, ...patch };
  for (const k of Object.keys(t)) if (t[k] === undefined || t[k] === '' || (typeof t[k] === 'number' && Number.isNaN(t[k]))) delete t[k];
  const out = { ...d } as DashboardModel;
  if (Object.keys(t).length) out.theme = t as Theme; else delete out.theme;
  return out;
}

export const isMissing = (c: Card, known: ReadonlySet<string> | null): boolean =>
  !!c.entityId && c.type !== 'raw' && known !== null && !known.has(c.entityId);

export const MDI_SUGGESTIONS = ['mdi:lightbulb', 'mdi:lamp', 'mdi:ceiling-light', 'mdi:thermostat', 'mdi:radiator', 'mdi:fan', 'mdi:power', 'mdi:power-plug', 'mdi:home', 'mdi:sofa', 'mdi:bed', 'mdi:shower', 'mdi:door', 'mdi:garage', 'mdi:lock', 'mdi:window-open', 'mdi:blinds', 'mdi:television', 'mdi:speaker', 'mdi:music', 'mdi:camera', 'mdi:motion-sensor', 'mdi:thermometer', 'mdi:water-percent', 'mdi:flash', 'mdi:robot-vacuum', 'mdi:weather-sunny', 'mdi:car', 'mdi:wifi', 'mdi:bell'];
export const searchIcons = (q: string, limit = 8): string[] => {
  const n = q.trim().toLowerCase().replace(/^mdi:/, '');
  return MDI_SUGGESTIONS.filter(i => i.slice(4).includes(n)).slice(0, limit);
};
