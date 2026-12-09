import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { Templates } from './templates';

function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const f = TestBed.createComponent(Templates);
  const http = TestBed.inject(HttpTestingController);
  f.detectChanges();
  http.expectOne('api/templates').flush([{ name: 'sala', title: 'Sala', builtin: true }]);
  f.detectChanges();
  const created: unknown[] = [];
  f.componentInstance.created.subscribe(d => created.push(d));
  return { f, http, created, el: f.nativeElement as HTMLElement };
}

describe('Templates', () => {
  it('instantiates a template', () => {
    const { f, http, created, el } = setup();
    expect(el.textContent).toContain('Novo a partir de template');
    (el.querySelector('.use-template') as HTMLButtonElement).click();
    const r = http.expectOne('api/templates/sala/instantiate');
    expect(r.request.method).toBe('POST');
    r.flush({ id: 'n1', slug: 'sala', title: 'Sala', views: [] });
    expect(created).toHaveLength(1);
    f.detectChanges();
  });

  it('lists HA dashboards and imports one into a new dashboard', () => {
    const { f, http, created, el } = setup();
    (el.querySelector('.load-ha') as HTMLButtonElement).click();
    http.expectOne('api/lovelace-dashboards').flush([{ url_path: null, title: 'Overview' }, { url_path: 'mobile', title: 'Mobile' }]);
    f.detectChanges();
    const items = [...el.querySelectorAll('.ha-list li')].map(l => l.textContent);
    expect(items[0]).toContain('Overview'); expect(items[1]).toContain('Mobile');
    (el.querySelectorAll('.ha-list .import')[1] as HTMLButtonElement).click();
    const imp = http.expectOne('api/import');
    expect(imp.request.body).toEqual({ urlPath: 'mobile' });
    imp.flush({ id: 'imported-mobile', slug: 'mobile', title: 'Mobile', views: [] });
    http.expectOne('api/dashboards').flush([{ id: 'a', slug: 'mobile', title: 'x', views: [] }]);
    const post = http.expectOne(r => r.url === 'api/dashboards' && r.method === 'POST');
    expect(post.request.body.slug).toBe('mobile-2');
    expect(post.request.body.id).toBeUndefined();
    post.flush({ id: 'new', slug: 'mobile-2', title: 'Mobile', views: [] });
    expect(created).toHaveLength(1);
    http.verify();
  });

  it('default dashboard imports with urlPath lovelace', () => {
    const { f, http, el } = setup();
    (el.querySelector('.load-ha') as HTMLButtonElement).click();
    http.expectOne('api/lovelace-dashboards').flush([{ url_path: null, title: 'Overview' }]);
    f.detectChanges();
    (el.querySelector('.ha-list .import') as HTMLButtonElement).click();
    expect(http.expectOne('api/import').request.body).toEqual({ urlPath: 'lovelace' });
  });
});
