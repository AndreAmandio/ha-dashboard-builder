import { Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { HaArea, HaEntity } from '../core/api.service';
import { filterRows, toRows, type EntityRow } from './filter';

@Component({
  selector: 'app-entity-picker',
  imports: [FormsModule],
  template: `
    <div class="picker">
      <input class="search" type="search" [placeholder]="placeholder()" aria-label="Pesquisar entidades" [ngModel]="query()" (ngModelChange)="query.set($event)" />
      @if (domains().length) {
        <div class="chips scroll domain-chips" role="group" aria-label="Filtrar por domínio">
          <button type="button" class="chip" [class.active]="!domain()" (click)="domain.set('')">Todos</button>
          @for (d of domains(); track d) { <button type="button" class="chip" [class.active]="domain() === d" (click)="domain.set(domain() === d ? '' : d)">{{ d }}</button> }
        </div>
      }
      @if (areaNames().length) {
        <div class="chips scroll area-chips" role="group" aria-label="Filtrar por área">
          <button type="button" class="chip" [class.active]="!area()" (click)="area.set('')">Todas as áreas</button>
          @for (a of areaNames(); track a) { <button type="button" class="chip" [class.active]="area() === a" (click)="area.set(area() === a ? '' : a)">{{ a }}</button> }
        </div>
      }
      <p class="hint">{{ results().length }} de {{ total() }} entidades</p>
      <ul class="entity-list entities">
        @for (r of results(); track r.id) {
          <li><button type="button" (click)="picked.emit(r.id)">
            <strong>{{ r.name }}</strong>
            <span class="eid">{{ r.id }}</span>
            <span class="chips">@if (r.area) { <span class="chip static">{{ r.area }}</span> }<span class="chip static">{{ r.domain }}</span></span>
          </button></li>
        } @empty { <li class="empty">Nenhuma entidade corresponde à pesquisa.</li> }
      </ul>
    </div>`,
})
export class EntityPicker {
  entities = input<HaEntity[]>([]);
  areas = input<HaArea[]>([]);
  placeholder = input('Pesquisar por nome, área ou domínio');
  limit = input(100);
  picked = output<string>();
  query = signal('');
  domain = signal('');
  area = signal('');
  private rows = computed(() => toRows(this.entities(), this.areas()));
  total = computed(() => this.rows().length);
  domains = computed(() => [...new Set(this.rows().map(r => r.domain))].sort());
  areaNames = computed(() => [...new Set(this.rows().map(r => r.area).filter(Boolean))].sort());
  results = computed<EntityRow[]>(() => filterRows(this.rows(), this.query())
    .filter(r => (!this.domain() || r.domain === this.domain()) && (!this.area() || r.area === this.area()))
    .slice(0, this.limit()));
}
