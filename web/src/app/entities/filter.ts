import type { HaArea, HaEntity } from '../core/api.service';

export interface EntityRow { id: string; name: string; domain: string; area: string }

export const domainOf = (id: string) => id.split('.')[0];

export function toRows(entities: HaEntity[], areas: HaArea[]): EntityRow[] {
  const names = new Map(areas.map(a => [a.area_id, a.name]));
  return entities.map(e => ({
    id: e.entity_id,
    name: e.name ?? e.original_name ?? e.entity_id,
    domain: domainOf(e.entity_id),
    area: (e.area_id && names.get(e.area_id)) || '',
  }));
}

/** Every whitespace-separated term must match name, area, domain or id (case-insensitive). */
export function filterRows(rows: EntityRow[], query: string): EntityRow[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return rows;
  return rows.filter(r => {
    const hay = [r.name, r.area, r.domain, r.id].join('\n').toLowerCase();
    return terms.every(t => hay.includes(t));
  });
}
