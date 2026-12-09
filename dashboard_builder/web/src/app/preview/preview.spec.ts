import { TestBed } from '@angular/core/testing';
import { Preview } from './preview';
import type { DashboardModel } from '../editor/model';

const d = (theme?: DashboardModel['theme']): DashboardModel => ({ id: 'd', slug: 's', title: 'Casa', theme, views: [
  { id: 'v', title: 'V', sections: [{ id: 's', title: 'Living', cards: [
    { id: 'a', type: 'light', entityId: 'light.a', name: 'Lamp' }, { id: 'b', type: 'entity', entityId: 'sensor.gone' }, { id: 'r', type: 'raw', raw: { type: 'markdown' } }] }] }] });

function mk(model: DashboardModel, known: Set<string> | null = new Set(['light.a'])) {
  const f = TestBed.createComponent(Preview);
  f.componentRef.setInput('dashboard', model); f.componentRef.setInput('known', known); f.detectChanges();
  return { f, el: f.nativeElement as HTMLElement };
}

describe('Preview', () => {
  it('renders 390px phone with model content', () => {
    const { el } = mk(d());
    expect((el.querySelector('.phone') as HTMLElement).style.width).toBe('390px');
    expect(el.textContent).toContain('Living'); expect(el.textContent).toContain('Lamp');
    expect(el.querySelectorAll('.glass-card').length).toBe(3);
  });
  it('flags missing entities, not when unknown/loaded', () => {
    expect(mk(d()).el.querySelectorAll('.badge').length).toBe(1);
    expect(mk(d(), null).el.querySelectorAll('.badge').length).toBe(0);
  });
  it('reflects theme changes', () => {
    const { f, el } = mk(d());
    const phone = () => el.querySelector('.phone') as HTMLElement;
    expect(phone().style.getPropertyValue('--glass-blur')).toBe('16px');
    f.componentRef.setInput('dashboard', d({ preset: 'glass-light', blur: 2, radius: 4, accent: '#abc', background: 'rgba(1,1,1,0.1)', font: 'Inter' }));
    f.detectChanges();
    expect(phone().style.getPropertyValue('--glass-blur')).toBe('2px');
    expect(phone().style.getPropertyValue('--glass-radius')).toBe('4px');
    expect(phone().style.getPropertyValue('--accent')).toBe('#abc');
    expect(phone().style.getPropertyValue('--glass-bg')).toBe('rgba(1,1,1,0.1)');
    expect(phone().style.fontFamily).toBe('Inter');
  });
});
