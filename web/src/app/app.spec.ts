import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Router } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  it('loads with relative API urls', async () => {
    TestBed.configureTestingModule({ imports: [App], providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()] });
    const f = TestBed.createComponent(App);
    const http = TestBed.inject(HttpTestingController);
    await TestBed.inject(Router).navigateByUrl('/');
    f.detectChanges();
    for (const u of ['api/entities', 'api/areas', 'api/dashboards']) http.expectOne(u).flush([]);
    expect(f.nativeElement.querySelector('h1').textContent).toContain('Builder');
  });
});
