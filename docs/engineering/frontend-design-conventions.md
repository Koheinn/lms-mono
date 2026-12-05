# Frontend Design Conventions

Shared visual language for `admin-fe` and `client-fe` without a shared packages directory.

## Brand

- Product name in UI: **NovaLearn**
- Primary hue: indigo / deep blue via CSS variables `--primary`
- Neutrals for surfaces (`--background`, `--card`, `--muted`)
- Consistent radius (`--radius: 0.75rem`)

## Typography

- Geist Sans as the UI font (`--font-sans`)
- Clear hierarchy: page title → section title → body → muted helper text
- Prefer `tracking-tight` on large headings

## Components

- Prefer existing Shadcn UI primitives (`button`, `card`, `badge`, `input`, `table`, `dialog`, `sheet`, …)
- Lucide icons at `size-4` / `size-5`
- Interactive controls must navigate, open UI, or filter data—never look clickable while doing nothing
- Disabled controls should explain why (e.g. “auth not connected”)

## Layout

- Admin: sticky header + desktop sidebar + mobile sheet navigation
- Client: sticky marketing header + footer; content max width ~`max-w-6xl`
- Spacing rhythm: section `py-14`, card grids `gap-4`

## Data

- Mock modules live under `lib/mock/`
- Keep shapes close to future API responses for easy replacement

## Do not

- Introduce a shared `packages/` UI library until duplication is painful
- Add chart libraries for simple visualizations (prefer CSS/SVG)
- Commit real secrets or wire auth in UI-only phases
