import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Editor } from './editor';
import type { DashboardModel } from './model';

const dash = (): DashboardModel => ({ id: 'd1', slug: 'casa', title: 'Casa', views: [
  { id: 'v1', title: 'Main', sections: [{ id: 's1', title: 'Living', cards: [
    { id: 'c1', type: 'light', entityId: 'light.ok' }, { id: 'c2', type: 'entity', entityId: 'sensor.gone' }] }] }] });

function setup() {
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
  const f = TestBed.createComponent(Editor);
  f.componentRef.setInput('id', 'd1');
  const http = TestBed.inject(HttpTestingController);
  f.detectChanges();
  http.expectOne('api/dashboards/d1').flush(dash());
  http.expectOne('api/entities').flush([{ entity_id: 'light.ok', area_id: 'kitchen' }, { entity_id: 'sensor.k', area_id: 'kitchen' }]);
  http.expectOne('api/areas').flush([{ area_id: 'kitchen', name: 'Kitchen' }]);
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  const click = (sel: string, i = 0) => { (el.querySelectorAll(sel)[i] as HTMLElement).click(); f.detectChanges(); };
  const type = (sel: string, v: string, i = 0) => { const e = el.querySelectorAll(sel)[i] as HTMLInputElement; e.value = v; e.dispatchEvent(new Event('input')); f.detectChanges(); };
  return { f, http, el, c: f.componentInstance, click, type };
}

describe('Editor', () => {
  it('add / delete section and card mutate model', () => {
    const { c, click } = setup();
    click('.add-section'); expect(c.model()!.views[0].sections.length).toBe(2);
    click('.add-light'); expect(c.model()!.views[0].sections[0].cards.length).toBe(3);
    click('.card-delete', 2); expect(c.model()!.views[0].sections[0].cards.length).toBe(2);
    click('.section-delete', 1); expect(c.model()!.views[0].sections.length).toBe(1);
  });
  it('move section/card via buttons', () => {
    const { c, click } = setup();
    click('.card-down', 0);
    expect(c.model()!.views[0].sections[0].cards.map(x => x.id)).toEqual(['c2', 'c1']);
  });
  it('add / rename / delete view', () => {
    const { c, click, type } = setup();
    click('.add-view'); expect(c.model()!.views.length).toBe(2);
    type('.view-title', 'Renamed'); expect(c.model()!.views[1].title).toBe('Renamed');
    click('.view-delete'); expect(c.model()!.views.length).toBe(1);
  });
  it('shows missing badge only for unknown entities', () => {
    const { el } = setup();
    const items = [...el.querySelectorAll('.card-item')];
    expect(items[0].querySelector('.badge.missing')).toBeNull();
    expect(items[1].querySelector('.badge.missing')).not.toBeNull();
    expect(el.querySelectorAll('app-preview .badge').length).toBe(1);
  });
  it('properties panel edits name, icon, entity, action, style', () => {
    const { c, click, type, f, el } = setup();
    click('.card-item', 0);
    type('.p-name', 'Lamp'); type('.p-icon', 'mdi:lamp'); type('.p-entity', 'light.new'); type('.p-style', 'ha-card{color:red}');
    const sel = el.querySelector('.p-action') as HTMLSelectElement; sel.value = 'call-service'; sel.dispatchEvent(new Event('change')); f.detectChanges();
    type('.p-service', 'light.turn_on'); type('.p-data', '{"brightness": 5}');
    const card = c.model()!.views[0].sections[0].cards[0];
    expect(card).toMatchObject({ name: 'Lamp', icon: 'mdi:lamp', entityId: 'light.new', style: 'ha-card{color:red}',
      action: { type: 'call-service', service: 'light.turn_on', data: { brightness: 5 } } });
    type('.p-data', '{bad'); expect(el.querySelector('.data-error')).not.toBeNull();
  });
  it('raw card JSON editor', () => {
    const { c, click, type, el } = setup();
    click('.add-raw'); type('.p-raw', '{"type":"markdown","content":"x"}');
    expect(c.card()!.raw).toEqual({ type: 'markdown', content: 'x' });
    type('.p-raw', 'nope'); expect(el.querySelector('.raw-error')).not.toBeNull();
  });
  it('section area binding bulk adds entities', () => {
    const { c, f, el, click } = setup();
    const sel = el.querySelector('.area-select') as HTMLSelectElement; sel.value = 'kitchen'; sel.dispatchEvent(new Event('change')); f.detectChanges();
    click('.area-add');
    expect(c.model()!.views[0].sections[0].cards.map(x => x.entityId)).toEqual(['light.ok', 'sensor.gone', 'sensor.k']);
  });
  it('theme edits flow to preview', () => {
    const { el, type } = setup();
    type('.t-blur', '3'); type('.t-radius', '7'); type('.t-accent', '#00ff00'); type('.t-background', 'rgba(9,9,9,0.3)');
    const phone = el.querySelector('app-preview .phone') as HTMLElement;
    expect(phone.style.getPropertyValue('--glass-blur')).toBe('3px');
    expect(phone.style.getPropertyValue('--glass-radius')).toBe('7px');
    expect(phone.style.getPropertyValue('--accent')).toBe('#00ff00');
    expect(phone.style.getPropertyValue('--glass-bg')).toBe('rgba(9,9,9,0.3)');
  });
  it('publish asks confirmation, saves then publishes', () => {
    const { http, click, el, f } = setup();
    click('.publish'); expect(el.querySelector('.confirm')).not.toBeNull();
    http.expectNone('api/dashboards/d1/publish');
    click('.confirm-yes');
    http.expectOne(r => r.method === 'PUT' && r.url === 'api/dashboards/d1').flush(dash());
    http.expectOne('api/dashboards/d1/publish').flush({ backupId: 1 });
    f.detectChanges(); expect(el.querySelector('.status')!.textContent).toContain('Publicado');
  });
  it('cancel does not publish', () => {
    const { http, click, el } = setup();
    click('.publish'); click('.confirm-no');
    expect(el.querySelector('.confirm')).toBeNull(); http.expectNone(() => true);
  });
  for (const [status, text] of [[409, 'não é gerido'], [503, 'offline']] as const) {
    it(`publish ${status} shows error`, () => {
      const { http, click, el, f } = setup();
      click('.publish'); click('.confirm-yes');
      http.expectOne(r => r.method === 'PUT').flush(dash());
      http.expectOne('api/dashboards/d1/publish').flush({ error: 'x' }, { status, statusText: 'x' });
      f.detectChanges();
      const s = el.querySelector('.status')!; expect(s.textContent).toContain(text); expect(s.classList).toContain('error');
    });
  }
});
