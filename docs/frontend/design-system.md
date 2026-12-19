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

Use **Plus Jakarta Sans** as the primary typeface across the entire application. Load it through `next/font/google` in the root layout so Next.js self-hosts the font assets at build time and avoids a runtime dependency on Google's CSS endpoint. Expose it through the `--font-plus-jakarta-sans` CSS variable and map Tailwind's `font-sans` token to that variable. Keep `sans-serif` as the fallback.

Recommended weights: 400 for body copy, 500 for navigation and supporting UI, 600 for labels and section headings, and 700–800 for page titles and key metrics. Use the same font in authentication, dashboard navigation, forms, tables, dialogs, and notifications. Avoid unnecessary weight variation and preserve readable line-height.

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


## Icon styling and navigation

Solar Icons v2 is the sole icon system. Select styles intentionally rather than forcing every icon to Linear:

- **Linear** is the default for utility actions, secondary navigation, and low-emphasis controls.
- **Bold** is used selectively for primary navigation and compact icon-only contexts where stronger silhouettes improve scanning.
- **Bold Duotone** is reserved for active/high-priority navigation and a small number of semantic highlights. Use the interface primary color as the secondary tone; avoid applying duotone to every icon.
- Keep icon size and alignment consistent within a navigation group. Use 18–20px for sidebar navigation and 16–18px for compact toolbar actions.
- Prefer per-style, per-icon imports (for example, `@solar-icons/react/linear/...`, `/bold/...`, and `/bold-duotone/...`) to preserve tree-shaking. Do not use the dynamic bundle unless runtime style switching is genuinely required.

## Dashboard navigation behavior

- Desktop sidebar supports expanded and icon-only collapsed states.
- Persist the desktop collapse preference in local storage.
- Icon-only items retain accessible names and hover/focus titles.
- The active route must remain visually identifiable in both sidebar states.
- Mobile navigation uses an off-canvas drawer with a backdrop and Escape-to-close behavior; it must not compress the desktop sidebar into a tiny rail.
- The dashboard shell is shared by all authenticated dashboard routes.


## Main Content System

HeroUI v3 is the component foundation for the authenticated main-content area. Pin the React packages to the reviewed release and keep the existing application shell independent.

- Use `@heroui/react` and `@heroui/styles` v3.2.9.
- Import `tailwindcss` before `@heroui/styles` in the global stylesheet.
- Map HeroUI's `--accent` token to DATACENTER's existing `--primary` token; keep the Google-inspired light/dark palettes as the source of truth.
- Use HeroUI components for content primitives such as Card, Button, Badge, Tabs, Table, Alert, Skeleton, and Pagination where appropriate.
- Keep the sidebar, topbar, command palette, and navigation as DATACENTER-owned components. Solar Icons remains the icon source.
- Keep existing Radix-based primitives in place until a specific component is deliberately migrated; do not perform a wholesale UI rewrite.
- Wrap library components in small DATACENTER components when a stable product-level API is useful. Page layout primitives such as PageContainer, PageHeader, PageSection, and MetricCard belong to DATACENTER, not to the third-party library.
- Prefer Server Components. Add client boundaries only for interactive HeroUI patterns that require them.
- Test light/dark theme contrast, keyboard interaction, responsive layouts, and production build before promoting changes.

## Reusable Data Management System

`PageToolbar` and `DataTable` under `src/components/content` provide the shared data UI foundation. Search is debounced (250 ms); sorting supports strings, numbers, and ISO dates; controlled filters compose with search; pagination supports 10, 25, and 50 rows; selection applies to visible rows and persists across pages; CSV export runs locally and respects active query/filter/sort; loading skeleton and empty/error states are included. HeroUI v3 Table provides accessible table structure while DATACENTER owns toolbar, pagination, selection UX, and design tokens. Client-side filtering is never an authorization boundary. Destructive bulk actions require separately authorized server actions, confirmation, and audit events.


## Dashboard Overview 2.0

The overview is a command-center landing page for workspace readiness and next actions. It may describe implemented product capabilities (authentication, RBAC, admin management, protected audit history), but it must not imply that infrastructure telemetry is live when no provider integration exists. Project and infrastructure cards must use explicit states such as "Not connected", "Planned", or "Unavailable" until backed by verified server-side data. Links to admin management and audit history are permission-checked by their destination routes. Keep the overview a Server Component unless a genuinely interactive widget requires a client boundary.


## Selective Google color accents

Use the Google brand palette as a restrained accent system, not as a rainbow treatment. Keep neutral surfaces and text as the default. Apply color only where it improves scanning or communicates meaning:

- Blue: primary actions, active navigation, identity/security highlights, and key links.
- Green: available, healthy, enabled, and successful states.
- Yellow: attention, planned/next-step markers, and neutral caution states.
- Red: unavailable, disconnected, destructive, or error states; never use red merely as decoration.
- Use low-saturation tinted surfaces behind prominent icons, with the matching stronger hue for the icon or a short status value.
- Do not color long descriptions, entire cards, or every icon. Keep dark-mode accents tuned for contrast.
- Shared tokens: `--google-blue`, `--google-red`, `--google-yellow`, `--google-green` and their `-soft` surfaces. Use `accent-*` classes only for intentional semantic accents.


## Selective Google color accents

Use the Google brand palette as a restrained accent system, not a rainbow treatment. Keep neutral surfaces and text as the default. Apply color only where it improves scanning or communicates meaning:

- Blue: primary actions, active navigation, identity/security highlights, and key links.
- Green: available, healthy, enabled, and successful states.
- Yellow: attention, planned/next-step markers, and neutral caution states.
- Red: unavailable, disconnected, destructive, or error states; never use red merely as decoration.
- Use low-saturation tinted surfaces behind prominent icons, with the matching stronger hue for the icon or a short status value.
- Do not color long descriptions, entire cards, or every icon. Keep dark-mode accents tuned for contrast.
- Shared tokens: `--google-blue`, `--google-red`, `--google-yellow`, `--google-green` and their `-soft` surfaces. Use `accent-*` classes only for intentional semantic accents.
