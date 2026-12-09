import { Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { HaArea, HaEntity } from '../core/api.service';
import { filterRows, toRows, type EntityRow } from './filter';

@Component({
  selector: 'app-entity-picker',
  imports: [FormsModule],
  template: `
    <input class="search" type="search" [placeholder]="placeholder()" [ngModel]="query()" (ngModelChange)="query.set($event)" />
    <ul class="entities">
      @for (r of results(); track r.id) {
        <li><button type="button" (click)="picked.emit(r.id)">
          <strong>{{ r.name }}</strong> <small>{{ r.id }}</small>
          @if (r.area) { <em>{{ r.area }}</em> }
        </button></li>
      } @empty { <li class="empty">No entities match</li> }
    </ul>`,
})
export class EntityPicker {
  entities = input<HaEntity[]>([]);
  areas = input<HaArea[]>([]);
  placeholder = input('Search by name, area or domain');
  limit = input(100);
  picked = output<string>();
  query = signal('');
  private rows = computed(() => toRows(this.entities(), this.areas()));
  results = computed<EntityRow[]>(() => filterRows(this.rows(), this.query()).slice(0, this.limit()));
}
