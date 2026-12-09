import { Component, inject, signal } from '@angular/core';
import { ApiService, type HaArea, type HaEntity } from './core/api.service';
import { Dashboards } from './dashboards/dashboards';
import { EntityPicker } from './entities/entity-picker';

@Component({
  selector: 'app-root',
  imports: [Dashboards, EntityPicker],
  template: `
    <h1>HA Dashboard Builder</h1>
    <section><h2>Dashboards</h2><app-dashboards /></section>
    <section><h2>Entities</h2>
      <app-entity-picker [entities]="entities()" [areas]="areas()" (picked)="selected.set($event)" />
      @if (selected()) { <p>Selected: {{ selected() }}</p> }
    </section>`,
})
export class App {
  private api = inject(ApiService);
  entities = signal<HaEntity[]>([]);
  areas = signal<HaArea[]>([]);
  selected = signal('');
  constructor() {
    this.api.entities().subscribe(e => this.entities.set(e));
    this.api.areas().subscribe(a => this.areas.set(a));
  }
}
