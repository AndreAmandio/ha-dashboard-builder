import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { App } from './app';

describe('App', () => {
  it('loads with relative API urls', async () => {
    TestBed.configureTestingModule({ imports: [App], providers: [provideHttpClient(), provideHttpClientTesting()] });
    const f = TestBed.createComponent(App);
    const http = TestBed.inject(HttpTestingController);
    f.detectChanges();
    for (const u of ['api/entities', 'api/areas', 'api/dashboards']) http.expectOne(u).flush([]);
    expect(f.nativeElement.querySelector('h1').textContent).toContain('Builder');
  });
});
