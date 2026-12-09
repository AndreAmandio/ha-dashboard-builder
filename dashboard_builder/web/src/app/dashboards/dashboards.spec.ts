import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Dashboards } from './dashboards';

function setup() {
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
  const f = TestBed.createComponent(Dashboards);
  const http = TestBed.inject(HttpTestingController);
  f.detectChanges();
  http.expectOne('api/dashboards').flush([{ id: 'd1', slug: 'casa', title: 'Casa', views: [] }]);
  f.detectChanges();
  return { f, http, el: f.nativeElement as HTMLElement };
}

describe('Dashboards', () => {
  it('lists dashboards', () => expect(setup().el.querySelector('.dashboards')!.textContent).toContain('Casa'));

  it('create posts and reloads', () => {
    const { f, http } = setup();
    f.componentInstance.creating.set(true);
    f.componentInstance.set('title', 'New'); f.componentInstance.set('slug', 'new');
    f.componentInstance.create();
    const req = http.expectOne('api/dashboards');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ title: 'New', slug: 'new' });
    req.flush({ id: 'x', slug: 'new', title: 'New', views: [] }, { status: 201, statusText: 'Created' });
    http.expectOne('api/dashboards').flush([]);
  });

  it('shows translated server errors in the form', () => {
    const { f, http, el } = setup();
    f.componentInstance.creating.set(true);
    f.componentInstance.set('title', 'X'); f.componentInstance.set('slug', 'x');
    f.componentInstance.create();
    http.expectOne('api/dashboards').flush({ errors: ['invalid slug: ', 'title required', 'slug "x" already in use'] }, { status: 400, statusText: 'Bad Request' });
    f.detectChanges();
    const items = [...el.querySelectorAll('form .errors li')].map(l => l.textContent);
    expect(items).toEqual(['O slug é inválido. Use apenas minúsculas, números e hífenes.', 'O título é obrigatório.', 'O slug “x” já está em uso.']);
  });

  it('does not show validation messages until the user interacts, and blocks invalid submit', () => {
    const { f, http, el } = setup();
    f.componentInstance.creating.set(true); f.detectChanges();
    expect(el.querySelector('.field-error')).toBeNull();
    expect(el.querySelector('form .errors')).toBeNull();
    f.componentInstance.create(); f.detectChanges();
    const msgs = [...el.querySelectorAll('.field-error')].map(l => l.textContent);
    expect(msgs).toEqual(['Indique um título.', 'Indique um slug.']);
    http.expectNone(r => r.method === 'POST');
  });

  it('auto-generates the slug from the title until edited by hand', () => {
    const { f } = setup();
    f.componentInstance.set('title', 'Sala de Estar Ç');
    expect(f.componentInstance.model()['slug']).toBe('sala-de-estar-c');
    f.componentInstance.set('slug', 'custom');
    f.componentInstance.set('title', 'Outro');
    expect(f.componentInstance.model()['slug']).toBe('custom');
  });

  it('delete asks for confirmation, then calls API and reloads', () => {
    const { f, http, el } = setup();
    (el.querySelector('button.delete') as HTMLButtonElement).click(); f.detectChanges();
    http.expectNone('api/dashboards/d1');
    (el.querySelector('.confirm-yes') as HTMLButtonElement).click();
    const req = http.expectOne('api/dashboards/d1');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    http.expectOne('api/dashboards').flush([]);
  });

  it('publish asks for confirmation and posts', () => {
    const { f, http, el } = setup();
    (el.querySelector('button.publish') as HTMLButtonElement).click(); f.detectChanges();
    http.expectNone('api/dashboards/d1/publish');
    (el.querySelector('.confirm-yes') as HTMLButtonElement).click();
    http.expectOne('api/dashboards/d1/publish').flush({ backupId: 1 });
    f.detectChanges(); expect(f.componentInstance.info()).toContain('publicado');
  });

  it('save as template posts dashboard id', () => {
    const { f, http } = setup();
    f.componentInstance.saveTemplate({ id: 'd1', slug: 'casa', title: 'Casa', views: [] });
    const r = http.expectOne('api/templates');
    expect(r.request.body).toEqual({ dashboardId: 'd1' });
    r.flush({ name: 'casa', title: 'Casa', builtin: false });
    expect(f.componentInstance.info()).toContain('Casa');
  });
});
