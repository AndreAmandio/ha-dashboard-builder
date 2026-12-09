import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService, type Dashboard } from '../core/api.service';
import { DASHBOARD_FIELDS } from './form-config';

@Component({
  selector: 'app-dashboards',
  imports: [FormsModule, RouterLink],
  template: `
    <form (ngSubmit)="create()">
      @for (f of fields; track f.key) {
        <label>{{ f.label }}
          <input [name]="f.key" [placeholder]="f.placeholder ?? ''" [ngModel]="model()[f.key]" (ngModelChange)="set(f.key, $event)" />
        </label>
      }
      @if (errors().length) {
        <ul class="errors">@for (e of errors(); track $index) { <li>{{ e }}</li> }</ul>
      }
      <button type="submit">Create</button>
    </form>
    <ul class="dashboards">
      @for (d of dashboards(); track d.id) {
        <li><span>{{ d.title }}</span> <small>{{ d.slug }}</small>
          <a class="edit" [routerLink]="['/editor', d.id]">Edit</a>
          <button type="button" class="save-template" (click)="saveTemplate(d)">Guardar como template</button>
          <button type="button" class="delete" (click)="remove(d)">Delete</button></li>
      } @empty { <li class="empty">No dashboards yet</li> }
    </ul>
    @if (info()) { <p class="info">{{ info() }}</p> }`,
})
export class Dashboards {
  private api = inject(ApiService);
  fields = DASHBOARD_FIELDS;
  dashboards = signal<Dashboard[]>([]);
  errors = signal<string[]>([]);
  info = signal('');
  model = signal<Record<string, string>>({ title: '', slug: '' });

  constructor() { this.reload(); }

  set(key: string, value: string) { this.model.update(m => ({ ...m, [key]: value })); }
  reload() { this.api.dashboards().subscribe(d => this.dashboards.set(d)); }

  create() {
    const { title, slug } = this.model();
    this.api.createDashboard({ title, slug }).subscribe({
      next: () => { this.errors.set([]); this.model.set({ title: '', slug: '' }); this.reload(); },
      error: (e: HttpErrorResponse) => this.errors.set(e.error?.errors ?? [e.error?.error ?? e.message]),
    });
  }

  remove(d: Dashboard) {
    this.api.deleteDashboard(d.id).subscribe(() => this.reload());
  }

  saveTemplate(d: Dashboard) {
    this.api.saveAsTemplate(d.id).subscribe({
      next: t => this.info.set(`Template "${t.title}" guardado`),
      error: (e: HttpErrorResponse) => this.errors.set([e.error?.error ?? e.message]),
    });
  }
}
