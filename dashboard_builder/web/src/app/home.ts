import { Component, inject, signal } from '@angular/core';
import { ApiService, type HaArea, type HaEntity } from './core/api.service';
import { Router } from '@angular/router';
import { Templates } from './templates/templates';
import { Dashboards } from './dashboards/dashboards';
import { EntityPicker } from './entities/entity-picker';

@Component({
  selector: 'app-home',
  imports: [Dashboards, EntityPicker, Templates],
  template: `
    <main class="page">
      <section><app-dashboards /></section>
      <section><app-templates (created)="open($event.id)" /></section>
      <section>
        <div class="section-head"><div><h2>Entidades</h2><p>Explore as entidades do Home Assistant disponíveis para os seus cartões.</p></div></div>
        <div class="card">
          <app-entity-picker [entities]="entities()" [areas]="areas()" (picked)="selected.set($event)" />
          @if (selected()) { <p class="pick-selected" style="margin-top:10px">Selecionada: <code>{{ selected() }}</code></p> }
        </div>
      </section>
    </main>`,
})
export class Home {
  private api = inject(ApiService);
  private router = inject(Router);
  open(id: string) { this.router.navigate(['/editor', id]); }
  entities = signal<HaEntity[]>([]);
  areas = signal<HaArea[]>([]);
  selected = signal('');
  constructor() {
    this.api.entities().subscribe(e => this.entities.set(e));
    this.api.areas().subscribe(a => this.areas.set(a));
  }
}
