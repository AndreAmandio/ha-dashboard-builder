/** Lightweight emoji glyphs for card/icon names (no icon font needed). */
const BY_MDI: Record<string, string> = {
  'mdi:lightbulb': '💡', 'mdi:lamp': '🛋️', 'mdi:thermostat': '🌡️', 'mdi:gesture-tap': '👆', 'mdi:shape': '🔹',
  'mdi:fan': '🌀', 'mdi:power': '⏻', 'mdi:television': '📺', 'mdi:door': '🚪', 'mdi:window-open': '🪟', 'mdi:blinds': '🪟',
  'mdi:home': '🏠', 'mdi:thermometer': '🌡️', 'mdi:water': '💧', 'mdi:lock': '🔒', 'mdi:garage': '🚗', 'mdi:sofa': '🛋️',
  'mdi:bed': '🛏️', 'mdi:flash': '⚡', 'mdi:weather-sunny': '☀️', 'mdi:speaker': '🔊', 'mdi:robot-vacuum': '🤖',
};
const BY_TYPE: Record<string, string> = { light: '💡', climate: '🌡️', button: '👆', entity: '🔹', raw: '{ }' };
export const glyph = (icon: string | undefined, type: string): string => (icon && BY_MDI[icon]) || BY_TYPE[type] || '▫️';

export const CARD_LABELS: Record<string, string> = { button: 'Botão', entity: 'Entidade', light: 'Luz', climate: 'Clima', raw: 'Avançado' };
export const ACTION_LABELS: Record<string, string> = { toggle: 'Alternar', 'call-service': 'Chamar serviço', navigate: 'Navegar', 'more-info': 'Mais informação', none: 'Nenhuma' };
