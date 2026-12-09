# Task 10 — UI redesign (glass, mobile-first, PT-PT)

Status: DONE (with concerns below).

## Changes
- `src/styles.css`: tokens (--text, --muted, --surface, --border, --accent, --danger, --radius, --blur, --tap…), global base, buttons (primary/secondary/danger/icon), inputs/selects, chips, badges, dialog/overlay, toast, entity list, editor layout.
- New `shared/confirm.ts` (modal confirm), `shared/glyphs.ts` (emoji icons + PT labels).
- Dashboards: "Novo dashboard" toggles form; slug auto-generated from title (resumes if slug cleared); client validation in PT-PT shown only after blur/submit; server errors translated; cards with Editar / Publicar / Guardar como template / Apagar (confirm for delete and publish).
- Templates cards ("Usar"), "Importar do HA" section, entity picker with domain/area chips, entity_id muted mono.
- Editor: collapsible glass section panels, tile cards (icon, name, entity), drag handles (cdk), reorder buttons on selected tile, add buttons, properties form, theme panel, publish confirm dialog, toasts. <1100px: tab bar Estrutura / Propriedades / Pré-visualização; >=1100px: 3 columns structure | preview | properties.
- Preview: 390px phone frame (max-width:100% so no overflow on 390 viewport).
- index.html: lang pt-PT, title, viewport-fit, base href "./" kept; all API URLs remain relative; no API contract changes.
- Specs updated only for changed labels/behaviour (delete/publish now confirm; PT messages; new tests for validation-on-interaction, slug auto-gen, publish confirm).

## Verification
- `ng test`: 41/41 pass. server `vitest`: 36/36 pass. `ng build`: OK (main 418 kB, styles 12 kB).
- Playwright (chromium) vs real server + fake HA ws (30 PT entities), dark context, 390x844@2x and 1280x800: 39 PNGs in `~/.hermes/cache/scratch/ui-shots/` (m-* mobile, d-* desktop): list, form pristine/validation/auto-slug, delete confirm, templates, import, entity picker (search/domain/picked), editor structure/expanded/card selected/props/picker/theme, preview, publish dialog, publish toast. Scripts: fake-ha.cjs, shots.cjs, run.sh (same dir).
- documentElement.scrollWidth == clientWidth at every checkpoint on both viewports (no horizontal scroll). No console errors.

## Concerns
- Tab layout is used up to 1099px (not only <=720px); 3 columns only at >=1100px, since 3 columns don't fit between.
- Verified in headless Chromium, not real iOS Safari inside HA ingress iframe (backdrop-filter / 100vh quirks unverified).
- Full-page screenshots show sticky header/tabs overlapping mid-page (capture artefact only).
- Emoji glyphs used as icons (no mdi font); rendering varies per OS. Drag-and-drop was not exercised via Playwright (only unit-level model tests + reorder buttons).
- Server-side error strings other than slug/title/duplicate remain in English.
- Preset names (glass-dark/glass-light) and theme "mdi:" icon names are not translated.
