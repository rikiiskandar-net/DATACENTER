# DATACENTER Frontend Design System

Status: approved foundation specification  
Scope: frontend foundation and shared application shell

## Design direction

DATACENTER combines:
- Kleon-inspired dashboard composition: clear sidebar, compact top bar, information-dense cards, and varied dashboard panels.
- Google-inspired color clarity: neutral surfaces, restrained blue primary actions, and semantic status colors.
- macOS-inspired refinement: polished spacing, subtle depth, smooth transitions, and system-aware themes.

This is a design reference, not a pixel-for-pixel copy of a third-party product.

## Principles

1. Information hierarchy before decoration.
2. Light and dark themes receive equal design attention.
3. Use color semantically; do not decorate every component with brand colors.
4. Prefer subtle borders and shadows over heavy outlines.
5. Keep motion purposeful and respect reduced-motion preferences.
6. Maintain keyboard access, visible focus, and readable contrast.
7. Build reusable primitives before module-specific UI.
8. Dashboard values must be clearly distinguished as live, stale, unavailable, or placeholder data.

## Color tokens

### Light theme

| Token | Value | Purpose |
| --- | --- | --- |
| background | #F8F9FA | Application canvas |
| surface | #FFFFFF | Cards, menus, panels |
| surface-muted | #F1F3F4 | Secondary surfaces |
| foreground | #202124 | Primary text |
| muted | #5F6368 | Secondary text |
| subtle | #80868B | Tertiary text |
| border | #E8EAED | Default separators |
| primary | #1A73E8 | Primary actions and active navigation |
| success | #188038 | Healthy/success state |
| warning | #B06000 | Warning state |
| danger | #D93025 | Error/danger state |
| info | #039BE5 | Informational state |

### Dark theme

| Token | Value | Purpose |
| --- | --- | --- |
| background | #111318 | Application canvas |
| surface | #191C22 | Cards, menus, panels |
| surface-muted | #22262E | Secondary surfaces |
| foreground | #E8EAED | Primary text |
| muted | #A1A8B3 | Secondary text |
| subtle | #7E8794 | Tertiary text |
| border | #2B3039 | Default separators |
| primary | #8AB4F8 | Primary actions and active navigation |
| success | #81C995 | Healthy/success state |
| warning | #FDD663 | Warning state |
| danger | #F28B82 | Error/danger state |
| info | #7FCFFF | Informational state |

## Iconography

- Primary icon library: Solar Icons v2 (`@solar-icons/react`).
- Default style: Linear, with a consistent 1.8 stroke width for standard navigation/action icons where supported.
- Use per-icon imports from the style-specific package paths; avoid the dynamic package unless runtime style switching is a genuine product requirement.
- Keep icon size consistent by context: 16px compact, 18px standard, 20–24px prominent.
- Icons inherit `currentColor`; semantic colors are reserved for status or action meaning.
- Attribution: original Solar Icon Set by 480 Design, licensed under CC BY 4.0. See `docs/frontend/icon-attribution.md`.

## Layout

- Desktop: fixed-width collapsible-capable sidebar, sticky top bar, flexible content workspace.
- Tablet: narrower navigation and two-column metric layout.
- Mobile: compact header and single-column content; navigation must be exposed through a dedicated mobile navigation interaction before production.
- Use a consistent spacing scale and 18px card radius as the initial baseline.

## Typography

Use a system-first sans-serif stack. Establish a type scale for page titles, section headings, labels, body copy, and metadata. Avoid overly small text for critical information.

## Component roadmap

1. Application shell: sidebar, top bar, content container.
2. Foundations: button, icon button, card, badge, input, tooltip, dialog, dropdown.
3. Data display: metric card, status indicator, table, empty state, loading state.
4. Navigation: breadcrumbs, command palette, responsive navigation.
5. Feedback: toast, confirmation dialog, inline validation.
6. Theme: light, dark, and system preference.

## Engineering constraints

- Use Server Components by default; isolate browser-only behavior in small Client Components.
- Do not treat hidden navigation or disabled buttons as authorization.
- All protected data and actions must be authorized server-side.
- Do not show fabricated operational metrics as real telemetry.
- Never place Supabase secret/service-role credentials in browser bundles or NEXT_PUBLIC variables.
- Prefer accessible semantic HTML and keyboard-operable controls.
