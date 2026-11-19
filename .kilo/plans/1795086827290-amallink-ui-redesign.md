# AmalLink PIC Admin UI Redesign

## Goal

Redesign the layout of the internal PIC admin console, keeping the existing burgundy/green/cream brand palette, so it is (a) PWA-friendly on mobile and (b) a cleaner, more usable desktop experience.

Non-goals: no backend/Apps Script changes, no new data features, no changes to the brand colors themselves.

## Direction (R-37)

- **Mode:** antislop `during`.
- **Character:** Calm & focused. An internal tool for PIC coordinators managing volunteer projects.
- **Dials:** ENERGY 1 / RHYTHM 2 / MOTION 1.
- **Palette (kept as-is):** burgundy `#7A1E3A`, green `#1E5E3A`, cream `#F7F4EE` / `#FAF7F2`. Logo mark reused unchanged.
- **One deliberate accent:** burgundy remains the primary action / active-state color; green reserved for positive/success/progress states and secondary actions. No new colors introduced.

## Current state (verified)

- Shell is in `src/App.jsx`. It already does a mobile "phone frame" that expands to a desktop left sidebar at `lg:` (1024px). Bottom nav (3 items) is mobile-only; sidebar holds nav + account + PIC + sign out + install.
- Components hardcode hex values instead of the `amal.*` tokens already defined in `tailwind.config.js` (this is the one palette inconsistency to fix).
- Data views already implement loading/empty/error states (`src/components/ui.jsx`), desktop table → mobile cards (`RegistrationsPanel.jsx`), and a reusable focus-trapped `Dialog`.
- `tests/gate.cjs` and `tests/app.clickthrough.cjs` assert specific class strings (e.g. `grid-cols-3`, `lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]`, `hidden lg:block`, `safe-area-inset-bottom`). Any layout change must preserve or update these assertions and the click-through expectations.

## Design decisions (one-line reasons)

- **Sidebar + top header (desktop):** a persistent left nav plus a top header showing the current page title/context gives coordinators a stable way-finding anchor and a place for page-level actions.
- **Mobile bottom nav stays at 3 items:** three primary destinations fit one thumb comfortably and match the existing IA; account/sign-out stay in a top-right icon cluster.
- **Reuse `amal.*` tokens:** centralizes the palette and removes duplicated hex values, keeping the brand consistent and easy to audit (R-31).
- **Calm register (ENERGY 1, MOTION 1):** predictable grid, quiet hover states only, no scroll-reveal/parallax; matches an internal tool where speed and clarity matter more than flourish.

## Affected files / boundaries

- `src/App.jsx` — desktop shell (sidebar + top header), mobile top bar + bottom nav, account/PIC/sign-out/install placement.
- `src/components/AmalLinkLogo.jsx` — header/logo presentation per breakpoint.
- `src/components/ui.jsx`, `src/components/Dialog.jsx`, `src/components/InstallModal.jsx` — token adoption + minor spacing/radius consistency.
- Feature views: `DashboardView.jsx`, `programs/index.jsx` + panels, `VolunteersView.jsx`, `PicsView.jsx`, `LoginView.jsx` — token adoption, spacing rhythm, desktop width use, mobile reflow.
- `tailwind.config.js` — fill any missing token aliases (only if a shade is needed); do not change existing color values.
- `tests/gate.cjs`, `tests/app.clickthrough.cjs` — update assertions that change; keep the delivery gate green.

## Task list

1. **Token adoption.** Replace hardcoded brand hex values with `amal.*` tokens across `src/` (burgundy/burgundyDark/burgundyLight, green/greenDark/greenLight, sand/cream/beige). Keep gray-scale Tailwind classes as-is. Add any missing alias in `tailwind.config.js` without changing hex values.

2. **Desktop shell (App.jsx).** Keep left sidebar (nav + account/PIC/sign-out/install) but add a top header bar in the content column showing the active section title and any section-level primary action. Widen the content region (remove the narrow `max-w-md` phone-frame constraints at `lg:`). Use a single deliberate content max-width for readability.

3. **Mobile shell (App.jsx).** Keep the 3-item bottom nav; keep the top account bar with sign-out and PIC icon buttons (44px targets); ensure `env(safe-area-inset-bottom)` and bottom content padding still apply so the nav never covers content.

4. **Dashboard.** Improve the desktop grid so "focus project" and "needs attention / recent volunteers" use the full width; keep the mobile stack. Reuse tokens and keep progress/status semantics.

5. **Projects.** Preserve the mobile stack / desktop split; verify the project list → detail master/detail reflow still works across widths (single column → two columns). Keep the tab strip scrollable on mobile.

6. **Registrations.** Keep desktop table → mobile cards split; token adoption only.

7. **Volunteers, PIC accounts, Login.** Token adoption, spacing rhythm, and mobile reflow checks; keep all empty/loading/error states.

8. **Shared components.** Adopt tokens in `ui.jsx`, `Dialog.jsx`, `InstallModal.jsx`; keep focus trap, Escape-to-close, focus return, `prefers-reduced-motion`, and pointer/focus rules intact.

9. **Tests.** Update `tests/gate.cjs` and `tests/app.clickthrough.cjs` assertions that change (nav columns, grid class strings, new header markup). Run `npm test` and `node tests/gate.cjs` until green.

## Validation

- `npm run build` — no errors.
- `npm test` — backend + jsdom click-through pass.
- `node tests/gate.cjs` — delivery gate passes.
- Manual click-through (per R-35, recorded element by element): nav switching, bottom nav on mobile, sign out, PIC accounts, install modal open/close, project create/edit/delete flows, task add/status/delete, question add/edit/delete/reorder, CSV export, every loading/empty/error state.
- Responsive sweep: drag viewport across phone → tablet → desktop; confirm no horizontal overflow, no clipped content, ≥44px tap targets, and the registrations table/card split.
- Keyboard: Tab/Shift+Tab order, visible focus ring, Escape closes dialogs.

## Risks

- `tests/gate.cjs` and `app.clickthrough.cjs` assert exact class strings; changing them without updating tests will fail CI. Keep changes minimal and update tests in the same commit.
- Do not change color hex values themselves (contrast is already gate-checked); only switch literals to tokens.

## Open questions (none blocking)

- Whether to remove the `amal.*` tokens entirely in favor of raw hex, or adopt them everywhere. Plan adopts them everywhere (recommended); confirm during implementation if the team prefers raw values.
