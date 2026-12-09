export type CardType = 'button' | 'entity' | 'light' | 'climate' | 'raw';
export interface Action { type: 'toggle' | 'call-service' | 'navigate' | 'more-info' | 'none'; service?: string; data?: Record<string, unknown>; path?: string }
export interface Card { id: string; type: CardType; entityId?: string; name?: string; icon?: string; action?: Action; style?: string; raw?: object }
export interface Section { id: string; title: string; areaId?: string; cards: Card[] }
export interface View { id: string; title: string; sections: Section[] }
export interface Theme { preset?: string; background?: string; blur?: number; radius?: number; accent?: string; font?: string }
export interface Dashboard { id: string; slug: string; title: string; views: View[]; theme?: Theme }
export interface ValidationResult { ok: boolean; errors: string[] }
export interface DashboardRepo {
  list(): Dashboard[];
  get(id: string): Dashboard | undefined;
  save(d: Dashboard): void;
  delete(id: string): void;
}
