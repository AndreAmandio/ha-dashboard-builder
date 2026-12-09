import { Component, computed, input } from '@angular/core';
import { isMissing, type DashboardModel } from '../editor/model';
import { resolveTheme } from './presets';
import { glyph } from '../shared/glyphs';

@Component({
  selector: 'app-preview',
  template: `
    <div class="phone" [style.width.px]="390" [style.background]="t().page" [style.font-family]="t().font" [style.color]="t().color"
         [style.--glass-bg]="t().background" [style.--glass-blur.px]="t().blur" [style.--glass-radius.px]="t().radius"
         [style.--glass-border]="t().border" [style.--accent]="t().accent">
      <h3 class="dash-title">{{ dashboard().title }}</h3>
      @if (view(); as v) {
        @for (s of v.sections; track s.id) {
          <section class="p-section">
            <h4>{{ s.title }}</h4>
            @for (c of s.cards; track c.id) {
              <div class="glass-card" [class.missing]="missing(c)" [attr.data-type]="c.type">
                @if (c.type === 'raw') { <code>raw: {{ rawType(c) }}</code> }
                @else {
                  <span class="icon" [style.color]="'var(--accent)'">{{ glyph(c.icon, c.type) }}</span>
                  <span class="name">{{ c.name || c.entityId || c.type }}</span>
                  @if (missing(c)) { <span class="badge">em falta</span> }
                }
              </div>
            } @empty { <div class="empty">Sem cartões</div> }
          </section>
        } @empty { <div class="empty">Sem secções</div> }
      }
    </div>`,
  styles: [`
    :host { display: block; max-width: 100%; }
    .phone { box-sizing: border-box; max-width: 100%; padding: 16px 12px 20px; min-height: 560px; border-radius: 36px; border: 8px solid #05060f;
      box-shadow: 0 20px 50px rgba(0,0,0,.5), 0 0 0 1px rgba(255,255,255,.12); overflow: hidden; }
    .dash-title { margin: 6px 4px 14px; font-size: 20px; font-weight: 650; }
    h4 { margin: 14px 4px 6px; font-size: 12px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; opacity: .7; }
    .glass-card { background: var(--glass-bg); backdrop-filter: blur(var(--glass-blur)); -webkit-backdrop-filter: blur(var(--glass-blur));
      border-radius: var(--glass-radius); border: var(--glass-border); padding: 12px; margin: 6px 0; display: flex; gap: 10px; align-items: center; min-height: 56px; }
    .icon { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,.12); font-size: 17px; flex: none; }
    .name { font-weight: 550; font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
    code { font-size: 12px; opacity: .8; }
    .empty { opacity: .6; font-size: 13px; padding: 12px; text-align: center; }
    .badge { margin-left: auto; background: #d33; color: #fff; border-radius: 8px; padding: 1px 7px; font-size: 11px; flex: none; }
    .missing { outline: 1px dashed #d33; }
  `],
})
export class Preview {
  dashboard = input.required<DashboardModel>();
  viewId = input<string | null>(null);
  /** null = entities not loaded yet, nothing flagged missing. */
  known = input<ReadonlySet<string> | null>(null);
  t = computed(() => resolveTheme(this.dashboard().theme));
  view = computed(() => this.dashboard().views.find(v => v.id === this.viewId()) ?? this.dashboard().views[0]);
  missing = (c: Parameters<typeof isMissing>[0]) => isMissing(c, this.known());
  rawType = (c: { raw?: object }) => (c.raw as { type?: string } | undefined)?.type ?? '?';
  glyph = glyph;
}
