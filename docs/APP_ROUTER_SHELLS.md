# USYD-111 / USYD-T0066 — shell foundation

Reusable public, auth and role presentation shells use canonical `u-pub`, `u-foot`, `u-app`, `u-side`, `u-top`, `u-mbar`, and `u-content` primitives. Role shell is presentation only; callers must perform server-side authorization before rendering and supply implemented, authorized links. No demo navigation, fake data, route authorization inferred from locale, or new API.

Implemented integration: localized real Next.js not-found page with the public shell and home navigation; root segment error boundary with localized safe copy and retry. Existing prelaunch home and noindex unchanged. Login, learner, teacher, supervisor and admin routes intentionally remain unavailable until authenticated session/permission contracts and their actual screens are implemented.

Source: UX-PUBLIC-001, UX-AUTH-003, UX-LEARNER-001, UX-TEACHER-002, UX-SUP-001, UX-ADMIN-001; canonical COMPONENTS.md and usayd-ui.css. Foundation only, not pixel-perfect acceptance of the future screens.

Tests: pnpm lint; pnpm typecheck; pnpm test; pnpm build; pnpm e2e. Browser tests exercise localized 404, narrow layout and fail-closed absent role routes; unit SSR tests cover all shell variants. Live role integration, authenticated navigation, visual comparison, accessibility testing of each real screen and full error states remain pending. No local execution claimed. Roll back by reverting this increment.
