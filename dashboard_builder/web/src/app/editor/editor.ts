import { Component, computed, inject, input, signal, effect } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { ApiService, type HaArea, type HaEntity } from '../core/api.service';
import { EntityPicker } from '../entities/entity-picker';
import { Preview } from '../preview/preview';
import { PRESETS } from '../preview/presets';
import { ConfirmDialog } from '../shared/confirm';
import { ACTION_LABELS, CARD_LABELS, glyph } from '../shared/glyphs';
import * as M from './model';

type Sel = { sid: string; cid: string } | null;
type Tab = 'structure' | 'props' | 'preview';

@Component({
  selector: 'app-editor',
  imports: [FormsModule, RouterLink, CdkDropListGroup, CdkDropList, CdkDrag, CdkDragHandle, EntityPicker, Preview, ConfirmDialog],
  template: `
    @if (model(); as d) {
      <div class="editor">
        <header class="glass ed-bar">
          <div class="row">
            <a class="back" routerLink="/">← Dashboards</a>
            <span class="grow"></span>
            @if (dirty()) { <em class="dirty">● Alterações por guardar</em> }
          </div>
          <input class="dash-title" [ngModel]="d.title" (ngModelChange)="mutate(m => ({ ...m, title: $event }))" aria-label="Título do dashboard" />
          <div class="row btns">
            <button type="button" class="btn save" (click)="save()">Guardar</button>
            <button type="button" class="btn btn-primary publish" (click)="confirming.set(true)">Publicar</button>
          </div>
        </header>

        @if (confirming()) {
          <app-confirm heading="Publicar no Home Assistant?" [message]="'Publicar «' + d.title + '» substitui o dashboard Lovelace gerido. É mantida uma cópia de segurança.'"
                       confirmLabel="Publicar" (confirmed)="publish()" (cancelled)="confirming.set(false)" />
        }
        @if (status(); as s) { <p class="toast status" role="status" [class.error]="s.kind === 'error'" [class.ok]="s.kind === 'ok'" (click)="status.set(null)">{{ s.text }}</p> }

        <nav class="glass tabs" aria-label="Painéis do editor">
          <button type="button" class="tab-structure" [class.active]="tab() === 'structure'" (click)="tab.set('structure')">Estrutura</button>
          <button type="button" class="tab-props" [class.active]="tab() === 'props'" (click)="tab.set('props')">Propriedades</button>
          <button type="button" class="tab-preview" [class.active]="tab() === 'preview'" (click)="tab.set('preview')">Pré-visualização</button>
        </nav>

        <div class="layout" [attr.data-tab]="tab()">
          <main class="pane pane-structure">
            <div class="view-bar">
              <div class="chips scroll views">
                @for (v of d.views; track v.id) {
                  <span class="view-tab"><button type="button" class="chip view-select" [class.active]="v.id === activeViewId()" (click)="activeViewId.set(v.id)">{{ v.title }}</button></span>
                }
                <button type="button" class="chip add-view" (click)="addView()">＋ Vista</button>
              </div>
              @if (view(); as v) {
                <div class="view-tools">
                  <input class="view-title" [ngModel]="v.title" (ngModelChange)="mutate(m => M.renameView(m, v!.id, $event))" aria-label="Título da vista" />
                  <button type="button" class="btn btn-icon view-left" aria-label="Mover vista para a esquerda" (click)="moveView(-1)">←</button>
                  <button type="button" class="btn btn-icon view-right" aria-label="Mover vista para a direita" (click)="moveView(1)">→</button>
                  <button type="button" class="btn btn-icon btn-danger view-delete" aria-label="Apagar vista" (click)="deleteView(v.id)">🗑</button>
                </div>
              }
            </div>
            @if (view(); as v) {
              <div cdkDropListGroup>
                <div cdkDropList [cdkDropListData]="v.id" (cdkDropListDropped)="dropSection($event)">
                  @for (s of v.sections; track s.id; let si = $index) {
                    <div class="glass panel section" cdkDrag [attr.data-section]="s.id">
                      <div class="panel-head section-head-row">
                        <span class="handle" cdkDragHandle aria-label="Arrastar secção">⠿</span>
                        <button type="button" class="btn btn-icon btn-ghost section-toggle" [attr.aria-expanded]="isOpen(s.id)" aria-label="Expandir ou recolher secção" (click)="toggle(s.id)">
                          <span class="chevron" [class.open]="isOpen(s.id)">›</span></button>
                        <input class="section-title" [ngModel]="s.title" (ngModelChange)="mutate(m => M.updateSection(m, v!.id, s.id, { title: $event }))" aria-label="Título da secção" />
                        <span class="badge">{{ s.cards.length }}</span>
                        <button type="button" class="btn btn-icon btn-sm btn-danger section-delete" aria-label="Apagar secção" (click)="mutate(m => M.deleteSection(m, v!.id, s.id))">🗑</button>
                      </div>
                      @if (isOpen(s.id)) {
                        <div class="panel-body">
                          <div class="toolbar">
                            <button type="button" class="btn btn-sm section-up" (click)="mutate(m => M.moveSection(m, v!.id, si, si - 1))">↑ Subir</button>
                            <button type="button" class="btn btn-sm section-down" (click)="mutate(m => M.moveSection(m, v!.id, si, si + 1))">↓ Descer</button>
                          </div>
                          <div class="area-bind">
                            <select class="area-select" [ngModel]="s.areaId ?? ''" (ngModelChange)="mutate(m => M.updateSection(m, v!.id, s.id, { areaId: $event || undefined }))" aria-label="Área da secção">
                              <option value="">(sem área)</option>
                              @for (a of areas(); track a.area_id) { <option [value]="a.area_id">{{ a.name }}</option> }
                            </select>
                            <button type="button" class="btn area-add" [disabled]="!s.areaId" (click)="bindArea(v.id, s.id, s.areaId!)">Adicionar todas as entidades da área</button>
                          </div>
                          <div class="drop" cdkDropList [cdkDropListData]="s.id" (cdkDropListDropped)="dropCard($event)">
                            @for (c of s.cards; track c.id; let ci = $index) {
                              <div class="tile card-item" cdkDrag [class.selected]="sel()?.cid === c.id" (click)="select(s.id, c.id)">
                                <span class="handle" cdkDragHandle aria-label="Arrastar cartão" (click)="$event.stopPropagation()">⠿</span>
                                <span class="ico">{{ glyph(c.icon, c.type) }}</span>
                                <span class="txt">
                                  <span class="card-name">{{ c.name || c.entityId || '(avançado)' }}</span>
                                  <span class="eid">{{ cardLabels[c.type] }}@if (c.entityId) { · {{ c.entityId }} }</span>
                                </span>
                                @if (isMissing(c)) { <span class="badge missing">em falta</span> }
                                <span class="tile-actions">
                                  <button type="button" class="btn btn-icon btn-sm reorder card-up" aria-label="Mover para cima" (click)="mutate(m => M.moveCard(m, v!.id, s.id, ci, s.id, ci - 1)); $event.stopPropagation()">↑</button>
                                  <button type="button" class="btn btn-icon btn-sm reorder card-down" aria-label="Mover para baixo" (click)="mutate(m => M.moveCard(m, v!.id, s.id, ci, s.id, ci + 1)); $event.stopPropagation()">↓</button>
                                  <button type="button" class="btn btn-icon btn-sm btn-danger card-delete" aria-label="Remover cartão" (click)="deleteCard(v.id, s.id, c.id); $event.stopPropagation()">✕</button>
                                </span>
                              </div>
                            } @empty { <div class="empty">Esta secção está vazia. Adicione um cartão abaixo.</div> }
                          </div>
                          <div class="add-row add-card">
                            <span class="lbl">Adicionar cartão</span>
                            @for (t of cardTypes; track t) { <button type="button" [class]="'btn btn-sm add-' + t" (click)="addCard(v.id, s.id, t)">＋ {{ cardLabels[t] }}</button> }
                          </div>
                        </div>
                      }
                    </div>
                  } @empty { <div class="empty">Ainda não há secções nesta vista. Crie uma para começar a organizar os cartões.</div> }
                </div>
              </div>
              <button type="button" class="btn btn-primary btn-block add-section" (click)="addSection(v.id)">＋ Nova secção</button>
            } @else { <div class="empty">Sem vistas. Toque em «＋ Vista» para criar a primeira.</div> }
          </main>

          <aside class="pane pane-props props">
            <section class="card">
              <h3>Propriedades</h3>
              @if (card(); as c) {
                <div class="pill-type"><span class="ico">{{ glyph(c.icon, c.type) }}</span><div><div class="item-title">{{ c.name || c.entityId || 'Cartão' }}</div><div class="slug">{{ cardLabels[c.type] }}</div></div></div>
                <div class="form-grid">
                  <label class="field">Tipo <select class="p-type" [ngModel]="c.type" (ngModelChange)="patch({ type: $event, ...($event === 'raw' && !c.raw ? { raw: { type: 'markdown', content: 'Olá' } } : {}) })">
                    @for (t of cardTypes; track t) { <option [value]="t">{{ cardLabels[t] }}</option> }</select></label>
                  @if (c.type !== 'raw') {
                    <label class="field">Nome <input class="p-name" [ngModel]="c.name ?? ''" (ngModelChange)="patch({ name: $event || undefined })" placeholder="Nome a mostrar" /></label>
                    <label class="field">Ícone <input class="p-icon" list="mdi-list" [ngModel]="c.icon ?? ''" (ngModelChange)="patch({ icon: $event || undefined })" placeholder="mdi:lightbulb" /></label>
                    <datalist id="mdi-list">@for (i of iconSuggestions(c.icon ?? ''); track i) { <option [value]="i"></option> }</datalist>
                    <label class="field">Entidade <input class="p-entity mono" [ngModel]="c.entityId ?? ''" (ngModelChange)="patch({ entityId: $event || undefined })" placeholder="light.sala" /></label>
                    <details class="collapsible">
                      <summary>Escolher entidade <span class="chevron">›</span></summary>
                      <app-entity-picker [entities]="entities()" [areas]="areas()" (picked)="patch({ entityId: $event })" />
                    </details>
                    <label class="field">Ação ao tocar <select class="p-action" [ngModel]="c.action?.type ?? 'toggle'" (ngModelChange)="setActionType($event)">
                      @for (a of actionTypes; track a) { <option [value]="a">{{ actionLabels[a] }}</option> }</select></label>
                    @if (c.action?.type === 'call-service') {
                      <label class="field">Serviço <input class="p-service mono" [ngModel]="c.action?.service ?? ''" (ngModelChange)="patchAction({ service: $event })" placeholder="light.turn_on" /></label>
                      <label class="field">Dados (JSON) <textarea class="p-data" [ngModel]="json(c.action?.data)" (ngModelChange)="setActionData($event)"></textarea></label>
                      @if (dataError()) { <p class="field-error error data-error">{{ dataError() }}</p> }
                    }
                    @if (c.action?.type === 'navigate') {
                      <label class="field">Caminho <input class="p-path mono" [ngModel]="c.action?.path ?? ''" (ngModelChange)="patchAction({ path: $event })" placeholder="/lovelace/0" /></label>
                    }
                    <label class="field">Estilo personalizado (CSS) <textarea class="p-style" [ngModel]="c.style ?? ''" (ngModelChange)="patch({ style: $event || undefined })"></textarea></label>
                  } @else {
                    <label class="field">Cartão avançado (JSON) <textarea class="p-raw" [ngModel]="json(c.raw)" (ngModelChange)="setRaw($event)"></textarea></label>
                    @if (rawError()) { <p class="field-error error raw-error">{{ rawError() }}</p> }
                  }
                </div>
              } @else { <div class="empty hint">Selecione um cartão na Estrutura para editar o nome, o ícone, a entidade e a ação.</div> }
            </section>

            <details class="card collapsible theme" open>
              <summary>Estilo do dashboard <span class="chevron">›</span></summary>
              <div class="theme-grid">
                <label class="field span2">Predefinição <select class="t-preset" [ngModel]="d.theme?.preset ?? 'glass-dark'" (ngModelChange)="mutate(m => M.setTheme(m, { preset: $event }))">
                  @for (p of presetNames; track p) { <option [value]="p">{{ p }}</option> }</select></label>
                <label class="field span2">Fundo dos cartões <input class="t-background" [ngModel]="d.theme?.background ?? ''" (ngModelChange)="mutate(m => M.setTheme(m, { background: $event }))" placeholder="rgba(20,20,30,0.45)" /></label>
                <label class="field">Desfoque (px) <input class="t-blur" type="number" inputmode="numeric" [ngModel]="d.theme?.blur ?? null" (ngModelChange)="mutate(m => M.setTheme(m, { blur: num($event) }))" /></label>
                <label class="field">Raio (px) <input class="t-radius" type="number" inputmode="numeric" [ngModel]="d.theme?.radius ?? null" (ngModelChange)="mutate(m => M.setTheme(m, { radius: num($event) }))" /></label>
                <label class="field">Cor de destaque <input class="t-accent mono" [ngModel]="d.theme?.accent ?? ''" (ngModelChange)="mutate(m => M.setTheme(m, { accent: $event }))" placeholder="#4f9dff" /></label>
                <label class="field">Tipo de letra <input class="t-font" [ngModel]="d.theme?.font ?? ''" (ngModelChange)="mutate(m => M.setTheme(m, { font: $event }))" placeholder="Inter, sans-serif" /></label>
              </div>
            </details>
          </aside>

          <div class="pane pane-preview"><app-preview [dashboard]="d" [viewId]="activeViewId()" [known]="known()" /></div>
        </div>
      </div>
    } @else if (loadError()) { <p class="page empty error">{{ loadError() }}</p> } @else { <p class="page muted">A carregar…</p> }`,
})
export class Editor {
  private api = inject(ApiService);
  id = input.required<string>();
  M = M;
  glyph = glyph;
  cardLabels = CARD_LABELS;
  actionLabels = ACTION_LABELS;
  tab = signal<Tab>('structure');
  private openSet = signal<ReadonlySet<string>>(new Set());
  isOpen = (sid: string) => this.openSet().has(sid);
  toggle(sid: string) { this.openSet.update(s => { const n = new Set(s); if (!n.delete(sid)) n.add(sid); return n; }); }
  select(sid: string, cid: string) { this.sel.set({ sid, cid }); if (typeof window !== 'undefined' && window.innerWidth < 1100) this.tab.set('props'); }
  addSection(vid: string) {
    this.mutate(m => M.addSection(m, vid));
    const v = this.model()!.views.find(x => x.id === vid); const last = v?.sections.at(-1);
    if (last) this.openSet.update(s => new Set(s).add(last.id));
  }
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
        next: d => { this.model.set(d); this.activeViewId.set(d.views[0]?.id ?? null); this.dirty.set(false);
          this.openSet.set(new Set(d.views.map(v => v.sections[0]?.id).filter((x): x is string => !!x))); },
        error: (e: HttpErrorResponse) => this.loadError.set(`Não foi possível carregar o dashboard: ${e.error?.error ?? e.message}`),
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
    try { const o = JSON.parse(text); if (typeof o !== 'object' || o === null || Array.isArray(o)) throw new Error('tem de ser um objeto'); this.dataError.set(''); this.patchAction({ data: o }); }
    catch (e) { this.dataError.set(`JSON inválido: ${(e as Error).message}`); }
  }
  setRaw(text: string) {
    try { const o = JSON.parse(text); if (typeof o !== 'object' || o === null) throw new Error('tem de ser um objeto'); this.rawError.set(''); this.patch({ raw: o }); }
    catch (e) { this.rawError.set(`JSON inválido: ${(e as Error).message}`); }
  }

  save(then?: () => void) {
    const m = this.model(); if (!m) return;
    this.api.saveDashboard(m).subscribe({
      next: () => { this.dirty.set(false); this.status.set({ kind: 'ok', text: 'Guardado' }); then?.(); },
      error: (e: HttpErrorResponse) => this.status.set({ kind: 'error', text: `Falha ao guardar: ${(e.error?.errors ?? [e.error?.error ?? e.message]).join(', ')}` }),
    });
  }
  publish() {
    this.confirming.set(false);
    this.save(() => this.api.publish(this.model()!.id).subscribe({
      next: () => this.status.set({ kind: 'ok', text: 'Publicado no Home Assistant' }),
      error: (e: HttpErrorResponse) => this.status.set({ kind: 'error', text:
        e.status === 409 ? 'Publicação recusada: o dashboard de destino não é gerido por esta app (409).'
        : e.status === 0 || e.status === 502 || e.status === 503 ? 'O Home Assistant está offline ou inacessível.'
        : `Falha ao publicar: ${e.error?.error ?? e.message}` }),
    }));
  }
}
