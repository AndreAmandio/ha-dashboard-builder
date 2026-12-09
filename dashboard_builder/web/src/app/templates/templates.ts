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
      <div class="section-head"><div><h2>Templates</h2><p>Comece com um ponto de partida pronto a usar.</p></div></div>
      <ul class="cards-grid">
        @for (t of templates(); track t.name) {
          <li class="card">
            <div class="item-title">{{ t.title }}</div>
            <div class="chips" style="margin-top:6px"><span class="chip static">{{ t.builtin ? 'Incluído' : 'Meu template' }}</span></div>
            <div class="actions"><button type="button" class="btn btn-primary use-template" (click)="useTemplate(t)">Usar</button></div>
          </li>
        } @empty { <li class="empty">Sem templates disponíveis. Guarde um dashboard como template para o reutilizar.</li> }
      </ul>
    </section>
    <section class="ha-import" style="margin-top:24px">
      <div class="section-head">
        <div><h2>Importar do HA</h2><p>Copia um dashboard Lovelace existente (só leitura no Home Assistant).</p></div>
        <button type="button" class="btn load-ha" (click)="loadHa()">{{ haList() === null ? 'Procurar dashboards' : 'Atualizar lista' }}</button>
      </div>
      @if (haList() !== null) {
        <ul class="ha-list card-list">
          @for (d of haList()!; track d.url_path) {
            <li class="card" style="display:flex;align-items:center;justify-content:space-between;gap:10px">
              <div style="min-width:0"><div class="item-title">{{ d.title }}</div><div class="slug">{{ d.url_path ?? 'lovelace' }}</div></div>
              <button type="button" class="btn import" (click)="importDashboard(d)">Importar</button>
            </li>
          } @empty { <li class="empty">Nenhum dashboard encontrado no Home Assistant.</li> }
        </ul>
      }
    </section>
    @if (error()) { <p class="toast error error-msg" role="alert" (click)="error.set('')">{{ error() }}</p> }`,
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
