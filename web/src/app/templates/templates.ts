import { Component, inject, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ApiService, type Dashboard, type LovelaceDashboardInfo, type TemplateInfo } from '../core/api.service';

export function uniqueSlug(base: string, taken: Set<string>): string {
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
}

@Component({
  selector: 'app-templates',
  template: `
    <section class="templates">
      <h3>Novo a partir de template</h3>
      <ul>
        @for (t of templates(); track t.name) {
          <li><span>{{ t.title }}</span>
            <button type="button" class="use-template" (click)="useTemplate(t)">Usar</button></li>
        } @empty { <li class="empty">Sem templates</li> }
      </ul>
    </section>
    <section class="ha-import">
      <h3>Importar do HA</h3>
      <button type="button" class="load-ha" (click)="loadHa()">Importar do HA</button>
      @if (haList() !== null) {
        <ul class="ha-list">
          @for (d of haList()!; track d.url_path) {
            <li><span>{{ d.title }}</span>
              <button type="button" class="import" (click)="importDashboard(d)">Importar</button></li>
          } @empty { <li class="empty">Nenhum dashboard encontrado</li> }
        </ul>
      }
    </section>
    @if (error()) { <p class="error">{{ error() }}</p> }`,
})
export class Templates {
  private api = inject(ApiService);
  templates = signal<TemplateInfo[]>([]);
  haList = signal<LovelaceDashboardInfo[] | null>(null);
  error = signal('');
  created = output<Dashboard>();

  constructor() { this.api.templates().subscribe(t => this.templates.set(t)); }

  private fail = (e: HttpErrorResponse) => this.error.set(e.error?.errors?.join?.('; ') ?? e.error?.error ?? e.message);

  useTemplate(t: TemplateInfo) {
    this.error.set('');
    this.api.instantiateTemplate(t.name).subscribe({ next: d => this.created.emit(d), error: this.fail });
  }

  loadHa() {
    this.error.set('');
    this.api.lovelaceDashboards().subscribe({ next: l => this.haList.set(l), error: this.fail });
  }

  /** Import is read-only on the HA side: we only POST to api/import (server reads) and create a new local dashboard. */
  importDashboard(d: LovelaceDashboardInfo) {
    this.error.set('');
    this.api.importFromHa(d.url_path ?? 'lovelace').subscribe({
      error: this.fail,
      next: imp => this.api.dashboards().subscribe({
        error: this.fail,
        next: existing => {
          const { id: _drop, ...rest } = imp;
          const slug = uniqueSlug(imp.slug, new Set(existing.map(x => x.slug)));
          this.api.createDashboard({ ...rest, slug }).subscribe({ next: c => this.created.emit(c), error: this.fail });
        },
      }),
    });
  }
}
