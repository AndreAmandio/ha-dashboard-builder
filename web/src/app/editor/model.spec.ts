import * as M from './model';

const base = (): M.DashboardModel => ({ id: 'd', slug: 's', title: 'T', views: [
  { id: 'v1', title: 'V1', sections: [
    { id: 's1', title: 'A', cards: [{ id: 'c1', type: 'light', entityId: 'light.a' }, { id: 'c2', type: 'entity', entityId: 'sensor.b' }] },
    { id: 's2', title: 'B', cards: [] }] }] });

describe('editor model', () => {
  it('adds, renames, moves, deletes views', () => {
    let d = M.addView(base(), 'X');
    expect(d.views.map(v => v.title)).toEqual(['V1', 'X']);
    d = M.renameView(d, 'v1', 'Home');
    d = M.moveView(d, 1, 0);
    expect(d.views.map(v => v.title)).toEqual(['X', 'Home']);
    expect(M.deleteView(d, 'v1').views.length).toBe(1);
  });
  it('adds/moves/deletes sections', () => {
    let d = M.addSection(base(), 'v1', 'C');
    expect(d.views[0].sections.map(s => s.title)).toEqual(['A', 'B', 'C']);
    d = M.moveSection(d, 'v1', 2, 0);
    expect(d.views[0].sections.map(s => s.title)).toEqual(['C', 'A', 'B']);
    d = M.deleteSection(d, 'v1', 's1');
    expect(d.views[0].sections.map(s => s.id)).not.toContain('s1');
  });
  it('adds/moves/deletes cards, across sections', () => {
    let d = M.addCard(base(), 'v1', 's2', M.newCard('button'));
    expect(d.views[0].sections[1].cards.length).toBe(1);
    d = M.moveCard(d, 'v1', 's1', 0, 's2', 0);
    expect(d.views[0].sections[0].cards.map(c => c.id)).toEqual(['c2']);
    expect(d.views[0].sections[1].cards[0].id).toBe('c1');
    d = M.moveCard(d, 'v1', 's2', 0, 's2', 1);
    expect(d.views[0].sections[1].cards[1].id).toBe('c1');
    d = M.deleteCard(d, 'v1', 's1', 'c2');
    expect(d.views[0].sections[0].cards).toEqual([]);
  });
  it('does not mutate input', () => {
    const b = base(); M.deleteCard(b, 'v1', 's1', 'c1');
    expect(b.views[0].sections[0].cards.length).toBe(2);
  });
  it('binds area: adds missing entities only', () => {
    const d = M.bindArea(base(), 'v1', 's1', 'kitchen', [
      { entity_id: 'light.a', area_id: 'kitchen' }, { entity_id: 'climate.k', area_id: 'kitchen' }, { entity_id: 'light.z', area_id: 'bed' }]);
    const s = d.views[0].sections[0];
    expect(s.areaId).toBe('kitchen');
    expect(s.cards.map(c => c.entityId)).toEqual(['light.a', 'sensor.b', 'climate.k']);
    expect(s.cards[2].type).toBe('climate');
  });
  it('setTheme merges and prunes empty values', () => {
    let d = M.setTheme(base(), { blur: 8, accent: '#f00' });
    expect(d.theme).toEqual({ blur: 8, accent: '#f00' });
    d = M.setTheme(d, { accent: '' });
    d = M.setTheme(d, { blur: undefined });
    expect(d.theme).toBeUndefined();
  });
  it('isMissing', () => {
    const c = { id: 'x', type: 'light' as const, entityId: 'light.q' };
    expect(M.isMissing(c, new Set())).toBe(true);
    expect(M.isMissing(c, new Set(['light.q']))).toBe(false);
    expect(M.isMissing(c, null)).toBe(false);
  });
  it('icon search', () => expect(M.searchIcons('mdi:therm')).toContain('mdi:thermostat'));
});
