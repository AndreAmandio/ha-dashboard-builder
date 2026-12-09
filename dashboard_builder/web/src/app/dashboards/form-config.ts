// Data-driven form definition: add a field here and it shows up in the form.
export interface FieldDef { key: 'title' | 'slug'; label: string; placeholder?: string; required?: boolean; mono?: boolean }
export const DASHBOARD_FIELDS: FieldDef[] = [
  { key: 'title', label: 'Título', placeholder: 'A minha casa', required: true },
  { key: 'slug', label: 'Slug', placeholder: 'a-minha-casa', required: true, mono: true },
];

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const slugify = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export function validate(m: Record<string, string>): Partial<Record<'title' | 'slug', string>> {
  const e: Partial<Record<'title' | 'slug', string>> = {};
  if (!m['title']?.trim()) e.title = 'Indique um título.';
  if (!m['slug']?.trim()) e.slug = 'Indique um slug.';
  else if (!SLUG_RE.test(m['slug'])) e.slug = 'Use apenas minúsculas, números e hífenes (ex.: sala-de-estar).';
  return e;
}

/** Server messages are English; show Portuguese for the known ones. */
export function translateError(msg: string): string {
  if (/^invalid slug/i.test(msg)) return 'O slug é inválido. Use apenas minúsculas, números e hífenes.';
  if (/^title required/i.test(msg)) return 'O título é obrigatório.';
  const dup = /^slug "(.+)" already in use/i.exec(msg);
  if (dup) return `O slug “${dup[1]}” já está em uso.`;
  return msg;
}
