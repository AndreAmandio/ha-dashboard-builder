// Data-driven form definition: add a field here and it shows up in the form.
export interface FieldDef { key: 'title' | 'slug'; label: string; placeholder?: string; required?: boolean }
export const DASHBOARD_FIELDS: FieldDef[] = [
  { key: 'title', label: 'Title', placeholder: 'My dashboard', required: true },
  { key: 'slug', label: 'Slug', placeholder: 'my-dashboard', required: true },
];
