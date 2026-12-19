# Internationalization

DATACENTER supports English and Indonesian through `next-intl`.

## Locale policy

- Default locale: `en` (English).
- Additional locale: `id` (Bahasa Indonesia).
- The selected locale is stored in the `NEXT_LOCALE` HTTP-only cookie for one year.
- No locale prefix is added to URLs, so switching languages preserves the current route.
- A missing or unsupported locale cookie always resolves to English.

## Implementation

- `src/i18n/request.ts`: resolves the locale from the server-side cookie and loads the matching message catalog.
- `src/messages/en.json` and `src/messages/id.json`: translation catalogs.
- `src/app/actions/locale.ts`: validates and stores the locale selection.
- `src/components/language-switcher.tsx`: accessible language selector used in the dashboard and authentication screens.
- `src/app/layout.tsx`: provides locale-aware messages and sets the document language.
- `next.config.ts`: configures the next-intl plugin.

## Development rules

1. All new user-facing interface text must use translation keys; do not hardcode visible English or Indonesian copy in components.
2. Keep message keys structurally aligned across both catalogs.
3. Use `useTranslations` in Client Components and `getTranslations` in Server Components.
4. Use the active locale with `Intl.DateTimeFormat`, `Intl.NumberFormat`, and `toLocaleString` for dates, numbers, and currency.
5. Keep product identifiers, permission codes, API values, and audit action codes locale-neutral.
6. When adding a new locale, update the supported locale validation in `src/i18n/request.ts`, add its message catalog, and add a language option.
7. Do not translate secrets, environment variable names, database identifiers, or external provider identifiers.
