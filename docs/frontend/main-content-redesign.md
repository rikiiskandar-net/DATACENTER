# Main Content Redesign

Status: implemented as a controlled visual refactor on `feat/main-content-redesign`.

## Scope
- Main Content Area only.
- Sidebar, Topbar, authentication, authorization, Supabase schema, server actions, and business workflows are out of scope.
- Existing CRUD, filters, search, sort, pagination, export, role management, audit access, and project handoff flows must remain intact.

## Design direction
Premium Operations Console: editorial page hierarchy, varied content composition, layered but restrained surfaces, richer table density, deliberate form grouping, and purposeful interaction states.

## Shared visual rules
- Plus Jakarta Sans remains the application typeface.
- Existing Google-inspired semantic palette and light/dark tokens remain the source of truth.
- HeroUI v3 remains the main content primitive foundation; Solar Icons v2 remains the icon system.
- Page containers use a consistent responsive gutter and content width.
- Page headers establish clear title/action hierarchy.
- Sections use restrained depth and spacing rather than repeated heavy borders.
- Tables emphasize row hierarchy, readable density, filters, selection, and pagination.
- Forms use consistent control heights, focus states, label hierarchy, and grouped spacing.
- Reduced-motion preferences are respected.

## Safety constraints
- No fabricated operational metrics or chart series.
- No server action, query, permission, or database contract changes as part of visual styling.
- Do not modify the dashboard shell, sidebar, or Topbar.
- Any future chart must use verified data and explicitly distinguish unavailable telemetry from live data.

## Verification checklist
- TypeScript, ESLint, and production build.
- Verify Overview, Projects registry, create/edit Project, Project detail, Handoff, Admin Management, and Audit Logs.
- Exercise search, filters, sorting, pagination, CSV export, forms, and permission-based actions.
- Check light/dark, keyboard focus, narrow mobile widths, and reduced motion.
