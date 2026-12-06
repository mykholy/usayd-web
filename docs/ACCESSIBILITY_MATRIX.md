# Accessibility and viewport matrix (USYD-114 / USYD-T0069)

Scope: actual pre-launch availability route (`/`), not acceptance of the future UX-PUBLIC-001 marketing screen. No production routes, data, or flags are changed.

- 4 viewport widths (320/390/768/1440) × 2 locales (AR/EN) × 2 explicit themes (light/dark) = 16 combinations, executed by each existing Chromium and mobile Chromium project.
- WCAG 2.0/2.1 A/AA and WCAG 2.2 AA axe-core rules; no blanket rule exclusions. Pin axe-core to the already resolved lockfile version 4.14.1.
- Check document direction/language/theme, one pressed option per preference group, headings, accessible names, 44px targets, no horizontal overflow and keyboard focus. Preserve noindex and the closed-registration state.
- Attach screenshots and axe results to Playwright's test records. Screenshots are diagnostic evidence, not approved pixel baselines or manual WCAG certification.

Run from the repository root:

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm lint && pnpm typecheck && pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm e2e
```

Source: delivery planning/tasks/USYD-T0069.md; original 02_design_system/COMPONENTS.md, COLOR_AND_DARK_MODE.md, COMPONENTS_MODERN_v0.7.md and 03_screens/SCREEN_INVENTORY.csv.

Extend the same matrix to each real implemented screen as it lands. Do not assert the 169 screens are implemented or compliant based on this one route. Approved visual comparison baselines, manual accessibility review, and CI evidence remain necessary. No local test results are claimed by this change.
