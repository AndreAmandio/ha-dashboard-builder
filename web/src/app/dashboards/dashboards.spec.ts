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
    f.componentInstance.set('title', 'New'); f.componentInstance.set('slug', 'new');
    f.componentInstance.create();
    const req = http.expectOne('api/dashboards');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ title: 'New', slug: 'new' });
    req.flush({ id: 'x', slug: 'new', title: 'New', views: [] }, { status: 201, statusText: 'Created' });
    http.expectOne('api/dashboards').flush([]);
  });

  it('shows validation errors in the form', () => {
    const { f, http, el } = setup();
    f.componentInstance.create();
    http.expectOne('api/dashboards').flush({ errors: ['invalid slug: ', 'title required'] }, { status: 400, statusText: 'Bad Request' });
    f.detectChanges();
    const items = [...el.querySelectorAll('form .errors li')].map(l => l.textContent);
    expect(items).toEqual(['invalid slug: ', 'title required']);
  });

  it('delete calls API and reloads', () => {
    const { http, el } = setup();
    (el.querySelector('button.delete') as HTMLButtonElement).click();
    const req = http.expectOne('api/dashboards/d1');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    http.expectOne('api/dashboards').flush([]);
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
