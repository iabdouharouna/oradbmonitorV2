# UI Shell Alignment (MVP Foundation) — Subtask 13

## Scope
This deliverable implements and aligns the reusable frontend shell/layout/navigation foundation with `UI_maquette` (especially post-login shell patterns seen in `00_home_view*.htm` and related MVP screens), while keeping feature-screen implementations placeholder/minimal per task sequencing.

**In scope**: app shell, sidebar/navigation/header regions, responsive behavior, theme/token centralization hooks, loading/empty/error presentation primitives for future screen integration.  
**Out of scope**: full data/API integrations for supervision/alerts/users/settings screens, advanced modals/forms workflows, and pixel-perfect completion of all feature views (covered in later subtasks).

## Implemented components and primitives
- `frontend/src/components/layout/AppShell.vue`
  - Reusable shell container (sidebar + header + main content slot) with responsive mobile sidebar toggling/backdrop and route-change auto-close.
  - Provides a single composition point for authenticated app layout usage.
- `frontend/src/components/layout/AppNavigation.vue`
  - Centralized navigation structure aligned to maquette sections: **Vue d'ensemble** (Supervision, Historique des alertes, Alertes Oracle), **Aide** (Documentation), **Système** (Paramètres, Utilisateurs, langue, placeholder menu utilisateur).
  - Active route styling, icon/label/description hierarchy, and navigation callback hook for mobile close behavior.
- `frontend/src/components/layout/AppSidebar.vue`
  - Sidebar shell (brand block, navigation slot/composition, status/version footer) styled to maquette dark sidebar direction.
- `frontend/src/components/layout/AppHeader.vue`
  - Sticky page header with responsive menu toggle, route-derived title, and placeholder status/action area.
- `frontend/src/layouts/AppLayout.vue`
  - Updated to compose `AppShell` so routed app pages render inside the shared shell.
- `frontend/src/styles/theme/tokens.css`
  - Centralized oradbmon theme/design tokens (brand gradient/colors, surfaces/text/borders, sidebar palette, radii/shadows/focus, layout dimensions, PrimeVue-oriented variable hooks).
- `frontend/src/composables/useUiState.ts`
  - Shared UI state primitive for later screen integrations (`idle/loading/success/empty/error`, messages, setters, data-resolution helpers, async `run` wrapper).
- `frontend/src/components/common/PagePlaceholder.vue` (enhanced)
  - Reusable presentation primitive with state-aware rendering slots/sections for `loading`, `error`, `empty`, and default/content states (used by placeholder views now, feature views later).

## Theme and styling alignment (PrimeVue + maquette direction)
- PrimeVue remains configured in `frontend/src/main.ts` with Aura preset/theme options; custom tokens are layered via `frontend/src/styles/theme/tokens.css` and `frontend/src/styles/main.css`.
- Visual alignment targets from maquettes: dark gradient sidebar, orange/red brand accents, light content surface/background, rounded cards/controls, sticky header/toolbar feel, and clear active/hover/focus states.
- The approach favors maintainable tokenized styling and component composition over copying exported maquette HTML/CSS.

## Navigation and IA alignment (MVP)
- Sidebar navigation reflects prioritized MVP domains from `docs/planning/ui-maquette-alignment.md` and session context:
  - Supervision (`/supervision`)
  - Historique des alertes (`/alerts-history`)
  - Alertes Oracle / analyse alert.log (`/alert-log-analysis`)
  - Documentation (`/documentation`)
  - Paramètres (`/settings`)
  - Utilisateurs (`/users`)
- Auth shell route (`/login`) remains separate via `AuthLayout`.
- Locale toggle (FR/EN) and user menu area are present as shell-level placeholders for later functional integration.

## Responsive behavior
- Desktop: persistent sidebar + sticky header/content shell.
- Tablet/mobile (`<=1023px`): sidebar becomes off-canvas drawer with backdrop and toggle button; closes on navigation.
- Content padding and typography scale adjust for smaller viewports; shell/components use flexible layout primitives to preserve usability at common breakpoints.

## 4-stage design workflow (applied at foundation level)
1. **Layout**: established reusable shell regions (sidebar/header/main), navigation grouping, and content container constraints.
2. **Theme**: centralized tokens and brand/surface/state variables aligned to maquette direction.
3. **Implementation**: refactored layout components to composable `AppShell`/`AppNavigation` + primitives (`useUiState`, enhanced placeholder states).
4. **Validation pass (foundation)**: prepared for local dev/build/type checks (`npm run typecheck`, `npm run build`) and responsive smoke verification in browser (manual follow-up recommended in environment with frontend deps installed).

## ExternalScout consultation notes
- PrimeVue/Vue 3/Vite theming and setup guidance reviewed via existing fetched context: `.tmp/external-context/primevue/setup-theming-vue3-vite.md` (styled tokens/presets, config, icons, version caveats).
- Additional live ExternalScout fetches were not executed in this step if not required; implementation should re-consult current PrimeVue/Vue Router/Vite docs when adding advanced component theming, dialog/table patterns, or auth-guard/navigation behaviors in subsequent subtasks.

## Follow-up integration points (later subtasks)
- Replace placeholder user menu/language actions with real auth/profile/i18n state and interactions.
- Bind shell/header badges/counters and supervision filters to backend API contracts.
- Use `useUiState` + `PagePlaceholder`/feature components consistently for loading/empty/error states on data-driven screens.
- Continue incremental visual refinement toward `UI_maquette` parity (cards/table toolbars, dialogs, badges, forms) using shared tokens and PrimeVue customization.
