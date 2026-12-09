import { Component, computed, inject, input, signal, effect } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { ApiService, type HaArea, type HaEntity } from '../core/api.service';
import { EntityPicker } from '../entities/entity-picker';
import { Preview } from '../preview/preview';
import { PRESETS } from '../preview/presets';
import * as M from './model';

type Sel = { sid: string; cid: string } | null;

@Component({
  selector: 'app-editor',
  imports: [FormsModule, CdkDropListGroup, CdkDropList, CdkDrag, EntityPicker, Preview],
  styles: [`
    .layout { display: grid; grid-template-columns: 1fr 320px 420px; gap: 16px; align-items: start; }
    .cdk-drag-preview { box-shadow: 0 4px 12px #0006; background: #fff; }
    .card-item { display: flex; gap: 6px; align-items: center; padding: 4px; border: 1px solid #ccc; margin: 2px 0; cursor: grab; }
    .card-item.selected { border-color: #06f; }
    .badge.missing { background: #d33; color: #fff; border-radius: 8px; padding: 0 6px; font-size: 11px; }
    .section { border: 1px solid #999; padding: 8px; margin: 8px 0; }
    .drop { min-height: 24px; }
    .error { color: #b00; } .ok { color: #070; }
  `],
  template: `
    @if (model(); as d) {
      <header>
        <a href="#/">← Dashboards</a>
        <input class="dash-title" [ngModel]="d.title" (ngModelChange)="mutate(m => ({ ...m, title: $event }))" aria-label="Dashboard title" />
        <button type="button" class="save" (click)="save()">Save</button>
        <button type="button" class="publish" (click)="confirming.set(true)">Publish</button>
        @if (dirty()) { <em class="dirty">unsaved</em> }
      </header>
      @if (confirming()) {
        <div class="confirm" role="dialog">
          <p>Publish “{{ d.title }}” to Home Assistant? This overwrites the managed Lovelace dashboard (a backup is kept).</p>
          <button type="button" class="confirm-yes" (click)="publish()">Confirm</button>
          <button type="button" class="confirm-no" (click)="confirming.set(false)">Cancel</button>
        </div>
      }
      @if (status(); as s) { <p class="status" [class.error]="s.kind === 'error'" [class.ok]="s.kind === 'ok'">{{ s.text }}</p> }

      <div class="layout">
        <main>
          <nav class="views">
            @for (v of d.views; track v.id; let i = $index) {
              <span class="view-tab" [class.active]="v.id === activeViewId()">
                <button type="button" class="view-select" (click)="activeViewId.set(v.id)">{{ v.title }}</button>
              </span>
            }
            <button type="button" class="add-view" (click)="addView()">+ View</button>
          </nav>
          @if (view(); as v) {
            <div class="view-tools">
              <input class="view-title" [ngModel]="v.title" (ngModelChange)="mutate(m => M.renameView(m, v!.id, $event))" aria-label="View title" />
              <button type="button" class="view-left" (click)="moveView(-1)">←</button>
              <button type="button" class="view-right" (click)="moveView(1)">→</button>
              <button type="button" class="view-delete" (click)="deleteView(v.id)">Delete view</button>
            </div>
            <div cdkDropListGroup>
              <div cdkDropList [cdkDropListData]="v.id" (cdkDropListDropped)="dropSection($event)">
                @for (s of v.sections; track s.id; let si = $index) {
                  <div class="section" cdkDrag [attr.data-section]="s.id">
                    <div class="section-head">
                      <input class="section-title" [ngModel]="s.title" (ngModelChange)="mutate(m => M.updateSection(m, v!.id, s.id, { title: $event }))" aria-label="Section title" />
                      <button type="button" class="section-up" (click)="mutate(m => M.moveSection(m, v!.id, si, si - 1))">↑</button>
                      <button type="button" class="section-down" (click)="mutate(m => M.moveSection(m, v!.id, si, si + 1))">↓</button>
                      <button type="button" class="section-delete" (click)="mutate(m => M.deleteSection(m, v!.id, s.id))">Delete</button>
                    </div>
                    <div class="area-bind">
                      <select class="area-select" [ngModel]="s.areaId ?? ''" (ngModelChange)="mutate(m => M.updateSection(m, v!.id, s.id, { areaId: $event || undefined }))" aria-label="Area">
                        <option value="">(no area)</option>
                        @for (a of areas(); track a.area_id) { <option [value]="a.area_id">{{ a.name }}</option> }
                      </select>
                      <button type="button" class="area-add" [disabled]="!s.areaId" (click)="bindArea(v.id, s.id, s.areaId!)">Add all area entities</button>
                    </div>
                    <div class="drop" cdkDropList [cdkDropListData]="s.id" (cdkDropListDropped)="dropCard($event)">
                      @for (c of s.cards; track c.id; let ci = $index) {
                        <div class="card-item" cdkDrag [class.selected]="sel()?.cid === c.id" (click)="sel.set({ sid: s.id, cid: c.id })">
                          <strong>{{ c.type }}</strong>
                          <span class="card-name">{{ c.name || c.entityId || '(raw)' }}</span>
                          @if (isMissing(c)) { <span class="badge missing">missing</span> }
                          <button type="button" class="card-up" (click)="mutate(m => M.moveCard(m, v!.id, s.id, ci, s.id, ci - 1)); $event.stopPropagation()">↑</button>
                          <button type="button" class="card-down" (click)="mutate(m => M.moveCard(m, v!.id, s.id, ci, s.id, ci + 1)); $event.stopPropagation()">↓</button>
                          <button type="button" class="card-delete" (click)="deleteCard(v.id, s.id, c.id); $event.stopPropagation()">✕</button>
                        </div>
                      }
                    </div>
                    <div class="add-card">
                      @for (t of cardTypes; track t) { <button type="button" [class]="'add-' + t" (click)="addCard(v.id, s.id, t)">+ {{ t }}</button> }
                    </div>
                  </div>
                } @empty { <p>No sections yet.</p> }
              </div>
            </div>
            <button type="button" class="add-section" (click)="mutate(m => M.addSection(m, v!.id))">+ Section</button>
          }

          <fieldset class="theme">
            <legend>Style</legend>
            <label>Preset <select class="t-preset" [ngModel]="d.theme?.preset ?? 'glass-dark'" (ngModelChange)="mutate(m => M.setTheme(m, { preset: $event }))">
              @for (p of presetNames; track p) { <option [value]="p">{{ p }}</option> }</select></label>
            <label>Background <input class="t-background" [ngModel]="d.theme?.background ?? ''" (ngModelChange)="mutate(m => M.setTheme(m, { background: $event }))" placeholder="rgba(20,20,30,0.45)" /></label>
            <label>Blur px <input class="t-blur" type="number" [ngModel]="d.theme?.blur ?? null" (ngModelChange)="mutate(m => M.setTheme(m, { blur: num($event) }))" /></label>
            <label>Radius px <input class="t-radius" type="number" [ngModel]="d.theme?.radius ?? null" (ngModelChange)="mutate(m => M.setTheme(m, { radius: num($event) }))" /></label>
            <label>Accent <input class="t-accent" [ngModel]="d.theme?.accent ?? ''" (ngModelChange)="mutate(m => M.setTheme(m, { accent: $event }))" placeholder="#4f9dff" /></label>
            <label>Font <input class="t-font" [ngModel]="d.theme?.font ?? ''" (ngModelChange)="mutate(m => M.setTheme(m, { font: $event }))" placeholder="Inter, sans-serif" /></label>
          </fieldset>
        </main>

        <aside class="props">
          <h3>Properties</h3>
          @if (card(); as c) {
            <label>Type <select class="p-type" [ngModel]="c.type" (ngModelChange)="patch({ type: $event, ...($event === 'raw' && !c.raw ? { raw: { type: 'markdown', content: 'Hello' } } : {}) })">
              @for (t of cardTypes; track t) { <option [value]="t">{{ t }}</option> }</select></label>
            @if (c.type !== 'raw') {
              <label>Name <input class="p-name" [ngModel]="c.name ?? ''" (ngModelChange)="patch({ name: $event || undefined })" /></label>
              <label>Icon <input class="p-icon" list="mdi-list" [ngModel]="c.icon ?? ''" (ngModelChange)="patch({ icon: $event || undefined })" placeholder="mdi:lightbulb" /></label>
              <datalist id="mdi-list">@for (i of iconSuggestions(c.icon ?? ''); track i) { <option [value]="i"></option> }</datalist>
              <label>Entity <input class="p-entity" [ngModel]="c.entityId ?? ''" (ngModelChange)="patch({ entityId: $event || undefined })" /></label>
              <app-entity-picker [entities]="entities()" [areas]="areas()" (picked)="patch({ entityId: $event })" />
              <label>Action <select class="p-action" [ngModel]="c.action?.type ?? 'toggle'" (ngModelChange)="setActionType($event)">
                @for (a of actionTypes; track a) { <option [value]="a">{{ a }}</option> }</select></label>
              @if (c.action?.type === 'call-service') {
                <label>Service <input class="p-service" [ngModel]="c.action?.service ?? ''" (ngModelChange)="patchAction({ service: $event })" placeholder="light.turn_on" /></label>
                <label>Data (JSON) <textarea class="p-data" [ngModel]="json(c.action?.data)" (ngModelChange)="setActionData($event)"></textarea></label>
                @if (dataError()) { <p class="error data-error">{{ dataError() }}</p> }
              }
              @if (c.action?.type === 'navigate') {
                <label>Path <input class="p-path" [ngModel]="c.action?.path ?? ''" (ngModelChange)="patchAction({ path: $event })" /></label>
              }
              <label>Style override (CSS) <textarea class="p-style" [ngModel]="c.style ?? ''" (ngModelChange)="patch({ style: $event || undefined })"></textarea></label>
            } @else {
              <label>Raw card (JSON) <textarea class="p-raw" [ngModel]="json(c.raw)" (ngModelChange)="setRaw($event)"></textarea></label>
              @if (rawError()) { <p class="error raw-error">{{ rawError() }}</p> }
            }
          } @else { <p class="hint">Select a card to edit it.</p> }
        </aside>

        <app-preview [dashboard]="d" [viewId]="activeViewId()" [known]="known()" />
      </div>
    } @else if (loadError()) { <p class="error">{{ loadError() }}</p> } @else { <p>Loading…</p> }`,
})
export class Editor {
  private api = inject(ApiService);
  id = input.required<string>();
  M = M;
  cardTypes = M.CARD_TYPES;
  actionTypes = M.ACTION_TYPES;
  presetNames = Object.keys(PRESETS);
  model = signal<M.DashboardModel | null>(null);
  dirty = signal(false);
  activeViewId = signal<string | null>(null);
  sel = signal<Sel>(null);
  entities = signal<HaEntity[]>([]);
  areas = signal<HaArea[]>([]);
  entitiesLoaded = signal(false);
  confirming = signal(false);
  status = signal<{ kind: 'ok' | 'error'; text: string } | null>(null);
  loadError = signal('');
  dataError = signal('');
  rawError = signal('');

  known = computed<ReadonlySet<string> | null>(() => this.entitiesLoaded() ? new Set(this.entities().map(e => e.entity_id)) : null);
  view = computed(() => { const m = this.model(); return m?.views.find(v => v.id === this.activeViewId()) ?? m?.views[0] ?? null; });
  card = computed(() => { const s = this.sel(); const v = this.view(); return v?.sections.find(x => x.id === s?.sid)?.cards.find(c => c.id === s?.cid) ?? null; });

  constructor() {
    effect(() => {
      const id = this.id();
      this.api.getDashboard(id).subscribe({
        next: d => { this.model.set(d); this.activeViewId.set(d.views[0]?.id ?? null); this.dirty.set(false); },
        error: (e: HttpErrorResponse) => this.loadError.set(`Cannot load dashboard: ${e.error?.error ?? e.message}`),
      });
    });
    this.api.entities().subscribe({ next: e => { this.entities.set(e); this.entitiesLoaded.set(true); }, error: () => {} });
    this.api.areas().subscribe({ next: a => this.areas.set(a), error: () => {} });
  }

  isMissing = (c: M.Card) => M.isMissing(c, this.known());
  iconSuggestions = (q: string) => M.searchIcons(q);
  num = (v: unknown) => (v === null || v === '' ? undefined : Number(v));
  json = (v: unknown) => (v === undefined ? '' : JSON.stringify(v, null, 2));

  mutate(f: (m: M.DashboardModel) => M.DashboardModel) { const m = this.model(); if (!m) return; this.model.set(f(m)); this.dirty.set(true); }

  addView() { this.mutate(m => M.addView(m)); this.activeViewId.set(this.model()!.views.at(-1)!.id); this.sel.set(null); }
  moveView(delta: number) {
    const m = this.model(); const i = m?.views.findIndex(v => v.id === this.view()?.id) ?? -1;
    if (i >= 0) this.mutate(x => M.moveView(x, i, i + delta));
  }
  deleteView(vid: string) {
    this.mutate(m => M.deleteView(m, vid));
    this.activeViewId.set(this.model()!.views[0]?.id ?? null); this.sel.set(null);
  }
  addCard(vid: string, sid: string, t: M.CardType) {
    const c = M.newCard(t);
    this.mutate(m => M.addCard(m, vid, sid, c));
    this.sel.set({ sid, cid: c.id });
  }
  deleteCard(vid: string, sid: string, cid: string) {
    this.mutate(m => M.deleteCard(m, vid, sid, cid));
    if (this.sel()?.cid === cid) this.sel.set(null);
  }
  bindArea(vid: string, sid: string, areaId: string) { this.mutate(m => M.bindArea(m, vid, sid, areaId, this.entities())); }
  dropSection(e: CdkDragDrop<string>) { this.mutate(m => M.moveSection(m, e.container.data, e.previousIndex, e.currentIndex)); }
  dropCard(e: CdkDragDrop<string>) {
    const vid = this.view()!.id;
    this.mutate(m => M.moveCard(m, vid, e.previousContainer.data, e.previousIndex, e.container.data, e.currentIndex));
  }

  patch(p: Partial<M.Card>) {
    const s = this.sel(); const v = this.view(); if (!s || !v) return;
    this.mutate(m => M.updateCard(m, v!.id, s.sid, s.cid, p));
  }
  setActionType(t: M.Action['type']) { this.patch({ action: { ...this.card()?.action, type: t } }); }
  patchAction(p: Partial<M.Action>) { this.patch({ action: { ...(this.card()?.action ?? { type: 'call-service' }), ...p } as M.Action }); }
  setActionData(text: string) {
    if (!text.trim()) { this.dataError.set(''); this.patchAction({ data: undefined }); return; }
    try { const o = JSON.parse(text); if (typeof o !== 'object' || o === null || Array.isArray(o)) throw new Error('must be an object'); this.dataError.set(''); this.patchAction({ data: o }); }
    catch (e) { this.dataError.set(`Invalid JSON: ${(e as Error).message}`); }
  }
  setRaw(text: string) {
    try { const o = JSON.parse(text); if (typeof o !== 'object' || o === null) throw new Error('must be an object'); this.rawError.set(''); this.patch({ raw: o }); }
    catch (e) { this.rawError.set(`Invalid JSON: ${(e as Error).message}`); }
  }

  save(then?: () => void) {
    const m = this.model(); if (!m) return;
    this.api.saveDashboard(m).subscribe({
      next: () => { this.dirty.set(false); this.status.set({ kind: 'ok', text: 'Saved' }); then?.(); },
      error: (e: HttpErrorResponse) => this.status.set({ kind: 'error', text: `Save failed: ${(e.error?.errors ?? [e.error?.error ?? e.message]).join(', ')}` }),
    });
  }
  publish() {
    this.confirming.set(false);
    this.save(() => this.api.publish(this.model()!.id).subscribe({
      next: () => this.status.set({ kind: 'ok', text: 'Published to Home Assistant' }),
      error: (e: HttpErrorResponse) => this.status.set({ kind: 'error', text:
        e.status === 409 ? 'Publish refused: the target dashboard is not managed by this app (409).'
        : e.status === 0 || e.status === 502 || e.status === 503 ? 'Home Assistant is offline or unreachable.'
        : `Publish failed: ${e.error?.error ?? e.message}` }),
    }));
  }
}
