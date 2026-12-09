import { Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService, type Dashboard } from '../core/api.service';
import { ConfirmDialog } from '../shared/confirm';
import { DASHBOARD_FIELDS, slugify, translateError, validate } from './form-config';

type Pending = { kind: 'delete' | 'publish'; d: Dashboard } | null;

@Component({
  selector: 'app-dashboards',
  imports: [FormsModule, RouterLink, ConfirmDialog],
  template: `
    <div class="section-head">
      <div><h2>Dashboards</h2><p>Os seus dashboards guardados neste add-on.</p></div>
      <button type="button" class="btn new-dashboard" [class.btn-primary]="!creating()" (click)="toggleForm()">{{ creating() ? 'Fechar' : '＋ Novo dashboard' }}</button>
    </div>

    @if (creating()) {
      <form class="card form-grid new-form" (ngSubmit)="create()" novalidate>
        <h3>Novo dashboard</h3>
        @for (f of fields; track f.key) {
          <label class="field">{{ f.label }}
            <input [name]="f.key" [attr.name]="f.key" [class.mono]="f.mono" [class.invalid]="!!shown()[f.key]" [placeholder]="f.placeholder ?? ''" autocomplete="off" autocapitalize="off"
                   [ngModel]="model()[f.key]" (ngModelChange)="set(f.key, $event)" (blur)="touch(f.key)" />
            @if (shown()[f.key]; as msg) { <span class="field-error">{{ msg }}</span> }
          </label>
        }
        @if (errors().length) {
          <ul class="errors" role="alert">@for (e of errors(); track $index) { <li>{{ e }}</li> }</ul>
        }
        <div class="actions" style="margin-top:0">
          <button type="button" class="btn" (click)="toggleForm()">Cancelar</button>
          <button type="submit" class="btn btn-primary">Criar dashboard</button>
        </div>
      </form>
    }

    <ul class="dashboards card-list">
      @for (d of dashboards(); track d.id) {
        <li class="card">
          <div class="item-title">{{ d.title }}</div>
          <div class="slug">{{ d.slug }}</div>
          <div class="actions">
            <a class="btn btn-primary edit" [routerLink]="['/editor', d.id]">Editar</a>
            <button type="button" class="btn publish" (click)="pending.set({ kind: 'publish', d })">Publicar</button>
            <button type="button" class="btn save-template" (click)="saveTemplate(d)">Guardar como template</button>
            <button type="button" class="btn btn-danger delete" (click)="pending.set({ kind: 'delete', d })">Apagar</button>
          </div>
        </li>
      } @empty {
        <li class="empty">Ainda não tem dashboards. Toque em «Novo dashboard» ou comece a partir de um template.</li>
      }
    </ul>

    @if (pending(); as p) {
      @if (p.kind === 'delete') {
        <app-confirm heading="Apagar dashboard?" [message]="'«' + p.d.title + '» será apagado deste add-on. O dashboard já publicado no Home Assistant não é alterado.'"
                     confirmLabel="Apagar" [danger]="true" (confirmed)="remove(p.d)" (cancelled)="pending.set(null)" />
      } @else {
        <app-confirm heading="Publicar no Home Assistant?" [message]="'Publicar «' + p.d.title + '» substitui o dashboard Lovelace gerido (é guardada uma cópia de segurança).'"
                     confirmLabel="Publicar" (confirmed)="publish(p.d)" (cancelled)="pending.set(null)" />
      }
    }
    @if (info()) { <p class="toast info info-msg" role="status" (click)="info.set('')">{{ info() }}</p> }`,
})
export class Dashboards {
  private api = inject(ApiService);
  fields = DASHBOARD_FIELDS;
  dashboards = signal<Dashboard[]>([]);
  errors = signal<string[]>([]);
  info = signal('');
  creating = signal(false);
  pending = signal<Pending>(null);
  model = signal<Record<string, string>>({ title: '', slug: '' });
  private touched = signal<Record<string, boolean>>({});
  private slugEdited = false;
  private submitted = signal(false);

  /** Client-side validation messages, shown only after the user interacted (blur / submit). */
  shown = computed(() => {
    const v = validate(this.model()); const t = this.touched(); const s = this.submitted();
    return { title: s || t['title'] ? v.title : undefined, slug: s || t['slug'] ? v.slug : undefined } as Record<string, string | undefined>;
  });

  constructor() { this.reload(); }

  toggleForm() {
    this.creating.update(v => !v);
    this.errors.set([]); this.touched.set({}); this.submitted.set(false); this.slugEdited = false;
    this.model.set({ title: '', slug: '' });
  }
  touch(key: string) { this.touched.update(t => ({ ...t, [key]: true })); }
  set(key: string, value: string) {
    if (key === 'slug') this.slugEdited = value !== '';
    this.model.update(m => ({ ...m, [key]: value, ...(key === 'title' && !this.slugEdited ? { slug: slugify(value) } : {}) }));
  }
  reload() { this.api.dashboards().subscribe(d => this.dashboards.set(d)); }

  create() {
    this.submitted.set(true);
    const { title, slug } = this.model();
    if (Object.keys(validate({ title, slug })).length) return;
    this.api.createDashboard({ title, slug }).subscribe({
      next: () => { this.creating.set(false); this.errors.set([]); this.model.set({ title: '', slug: '' }); this.touched.set({}); this.submitted.set(false); this.slugEdited = false; this.reload(); },
      error: (e: HttpErrorResponse) => this.errors.set((e.error?.errors ?? [e.error?.error ?? e.message]).map(translateError)),
    });
  }

  remove(d: Dashboard) {
    this.pending.set(null);
    this.api.deleteDashboard(d.id).subscribe(() => this.reload());
  }

  publish(d: Dashboard) {
    this.pending.set(null);
    this.api.publish(d.id).subscribe({
      next: () => this.info.set(`«${d.title}» publicado no Home Assistant.`),
      error: (e: HttpErrorResponse) => this.info.set(e.status === 409 ? 'Publicação recusada: o dashboard de destino não é gerido por esta app.' : 'Não foi possível publicar (Home Assistant inacessível?).'),
    });
  }

  saveTemplate(d: Dashboard) {
    this.api.saveAsTemplate(d.id).subscribe({
      next: t => this.info.set(`Template "${t.title}" guardado`),
      error: (e: HttpErrorResponse) => this.info.set(`Erro ao guardar template: ${e.error?.error ?? e.message}`),
    });
  }
}
