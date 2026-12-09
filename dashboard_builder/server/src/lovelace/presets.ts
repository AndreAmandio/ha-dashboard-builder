import type { Theme } from '../model/types.js';
export interface GlassPreset { name: string; background: string; blur: number; radius: number; border: string; color: string; accent?: string; font?: string }
export const GLASS_PRESETS: Record<string, GlassPreset> = {
  'glass-dark': { name: 'glass-dark', background: 'rgba(20,20,30,0.45)', blur: 16, radius: 20, border: '1px solid rgba(255,255,255,0.12)', color: '#fff' },
  'glass-light': { name: 'glass-light', background: 'rgba(255,255,255,0.45)', blur: 16, radius: 20, border: '1px solid rgba(255,255,255,0.6)', color: '#111' },
};

export function resolvePreset(theme?: Theme, fallback: GlassPreset = GLASS_PRESETS['glass-dark']): GlassPreset {
  const base = (theme?.preset && GLASS_PRESETS[theme.preset]) || fallback;
  if (!theme) return base;
  return { ...base,
    ...(theme.background ? { background: theme.background } : {}),
    ...(theme.blur !== undefined ? { blur: theme.blur } : {}),
    ...(theme.radius !== undefined ? { radius: theme.radius } : {}),
    ...(theme.accent ? { accent: theme.accent } : {}),
    ...(theme.font ? { font: theme.font } : {}) };
}
