import { TestBed } from '@angular/core/testing';
import { EntityPicker } from './entity-picker';
import { filterRows, toRows } from './filter';

const entities = [
  { entity_id: 'light.kitchen_main', name: 'Main light', area_id: 'k' },
  { entity_id: 'switch.fan', original_name: 'Ceiling fan', area_id: 'b' },
  { entity_id: 'sensor.temp', name: null },
];
const areas = [{ area_id: 'k', name: 'Kitchen' }, { area_id: 'b', name: 'Bedroom' }];
const rows = toRows(entities, areas);
const ids = (q: string) => filterRows(rows, q).map(r => r.id);

describe('filterRows', () => {
  it('matches by name', () => expect(ids('ceiling')).toEqual(['switch.fan']));
  it('matches by area', () => expect(ids('kitchen')).toEqual(['light.kitchen_main']));
  it('matches by domain', () => expect(ids('sensor')).toEqual(['sensor.temp']));
  it('combines terms (AND)', () => expect(ids('light kitchen')).toEqual(['light.kitchen_main']));
  it('empty query returns all', () => expect(ids('  ')).toHaveLength(3));
});

describe('EntityPicker', () => {
  it('filters rendered list and emits pick', () => {
    const f = TestBed.createComponent(EntityPicker);
    f.componentRef.setInput('entities', entities);
    f.componentRef.setInput('areas', areas);
    f.detectChanges();
    expect(f.nativeElement.querySelectorAll('li').length).toBe(3);
    f.componentInstance.query.set('bedroom');
    f.detectChanges();
    const li = f.nativeElement.querySelectorAll('li');
    expect(li.length).toBe(1);
    let got = '';
    f.componentInstance.picked.subscribe((v: string) => (got = v));
    li[0].querySelector('button').click();
    expect(got).toBe('switch.fan');
  });
});
