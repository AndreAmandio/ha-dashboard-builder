import { Component, computed, input } from '@angular/core';
import { isMissing, type DashboardModel } from '../editor/model';
import { resolveTheme } from './presets';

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
                  <span class="icon" [style.color]="'var(--accent)'">{{ c.icon ?? defaultIcon(c.type) }}</span>
                  <span class="name">{{ c.name || c.entityId || c.type }}</span>
                  @if (missing(c)) { <span class="badge">missing</span> }
                }
              </div>
            } @empty { <div class="empty">No cards</div> }
          </section>
        } @empty { <div class="empty">No sections</div> }
      }
    </div>`,
  styles: [`
    .phone { box-sizing: border-box; padding: 12px; min-height: 480px; border-radius: 28px; border: 8px solid #222; }
    .glass-card { background: var(--glass-bg); backdrop-filter: blur(var(--glass-blur)); -webkit-backdrop-filter: blur(var(--glass-blur));
      border-radius: var(--glass-radius); border: var(--glass-border); padding: 12px; margin: 6px 0; display: flex; gap: 8px; align-items: center; }
    .badge { margin-left: auto; background: #d33; color: #fff; border-radius: 8px; padding: 0 6px; font-size: 11px; }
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
  defaultIcon = (t: string) => ({ light: 'mdi:lightbulb', climate: 'mdi:thermostat', button: 'mdi:gesture-tap', entity: 'mdi:shape' } as Record<string, string>)[t] ?? 'mdi:help';
}
