import type { Theme } from '../editor/model';
export interface PreviewPreset { background: string; blur: number; radius: number; border: string; color: string; accent: string; font: string; page: string }
export const PRESETS: Record<string, PreviewPreset> = {
  'glass-dark': { background: 'rgba(20,20,30,0.45)', blur: 16, radius: 20, border: '1px solid rgba(255,255,255,0.12)', color: '#fff', accent: '#4f9dff', font: 'system-ui, sans-serif', page: 'linear-gradient(160deg,#1b2a49,#4a2c5a)' },
  'glass-light': { background: 'rgba(255,255,255,0.45)', blur: 16, radius: 20, border: '1px solid rgba(255,255,255,0.6)', color: '#111', accent: '#0a6cff', font: 'system-ui, sans-serif', page: 'linear-gradient(160deg,#cfe3ff,#f3d9ff)' },
};
export function resolveTheme(t?: Theme): PreviewPreset {
  const base = PRESETS[t?.preset ?? 'glass-dark'] ?? PRESETS['glass-dark'];
  return { ...base,
    ...(t?.background ? { background: t.background } : {}),
    ...(t?.blur !== undefined ? { blur: t.blur } : {}),
    ...(t?.radius !== undefined ? { radius: t.radius } : {}),
    ...(t?.accent ? { accent: t.accent } : {}),
    ...(t?.font ? { font: t.font } : {}) };
}
