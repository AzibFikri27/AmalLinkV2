# AmalLink PIC Admin: Professional UI Redesign

## Goal

Redesign the admin console to feel more professional while keeping the burgundy
(`#7A1E3A`) and green (`#1E5E3A`) identity and the warm cream/sand base. The
redesign covers the shared design system AND every screen's layout, and is
mobile + desktop friendly.

## Decisions (agreed)

- **Direction:** warm institutional, keep cream. Sharpen typography, spacing,
  surface hierarchy, and edges; no new colors, no dark mode.
- **Typography:** Fraunces (serif) for headings, Inter (sans) for body/UI.
- **Font loading:** self-hosted via `@fontsource` packages (PWA offline-safe).
- **Theme:** light only.
- **Logo:** keep `AmalLinkMark` SVG and the two-tone wordmark as-is.
- **Desktop shell:** remove the phone-mockup frame (`sm:max-w-md`,
  `sm:rounded-[36px]`, `sm:border`). Real full-width sidebar + content.
- **Scope:** design system + shell + rework every screen.

## Dials (antislop)

- **Design read:** charity/volunteer-coordination admin console for PIC
  coordinators, warm trustworthy institutional language.
- **ENERGY 2 / RHYTHM 2 / MOTION 1.** Hover/active states only; no
  scroll-reveal, no loops.

## Design system (tokens to add in `tailwind.config.js` + `index.css`)

- **Fonts:** add `font-display` (Fraunces) and `font-sans` (Inter) families.
  Add `@fontsource` imports in `main.jsx` (or `index.css`).
- **Radius scale:** keep `rounded-2xl` for cards, but reduce button/input
  radius to a tighter `rounded-lg`/`rounded-md` to feel more institutional and
  less pill-like. Define explicit tokens (`radius-sm/md/lg/xl`) rather than
  scattering arbitrary classes.
- **Shadow:** replace the default soft `shadow-2xl`/`shadow-xl` with one subtle
  elevation token (e.g. `shadow-card`) used only on surfaces that lift (the
  active project card, dialogs). Remove shadows from flat rows/cards.
- **Surfaces:** cream page background, white cards with a single hairline
  border. Sidebar stays cream; content sits on white cards with clear section
  headers.
- **Type scale:** headings use Fraunces at a slightly larger optical size with
  tighter tracking; body/labels use Inter. Uppercase micro-labels keep current
  intent but with Inter 600 and modest tracking (not wide-tracked decorative).
- **Spacing:** establish a consistent section rhythm; vary it where content
  hierarchy warrants (RHYTHM 2), never identical padding everywhere.

## Shell changes (`App.jsx`)

1. Remove the phone-mockup wrapper (`sm:max-w-md`, `sm:rounded-[36px]`,
   `sm:border`, `sm:min-h-[850px]`). Render a single full-width `lg:flex`
   layout with the sidebar and content column.
2. Keep the desktop sidebar (264px) but restyle: Fraunces wordmark/logo block,
   refined nav item active state (burgundy wash + left indicator with a real
   `aria-current`, not just color), cleaner footer with the session info and
   actions.
3. Keep the mobile top header (logo + account bar) and the 3-item bottom nav.
   Preserve `grid-cols-3` and `safe-area-inset-bottom` strings (gate checks).
4. Keep the desktop top header showing the active section title/subtitle in
   Fraunces.
5. Keep the `main-panel` id and the view switch logic unchanged (behavior only).

## Shared components

- **`ui.jsx`:** restyle `LoadingBlock`, `ErrorBlock`, `EmptyBlock`,
  `StatusBadge`, `ProgressBar` to the new type/radius/surface tokens. Keep all
  `role`/`aria` attributes and the `role="progressbar"` semantics.
- **`Dialog.jsx`:** keep focus trap + Escape logic; restyle the panel surface,
  header (Fraunces title), and close button. Keep `role="dialog"`,
  `aria-modal`, `aria-labelledby`.
- **Buttons/inputs:** a consistent "button" and "field" treatment (primary =
  burgundy filled, secondary = green filled for positive, outline = bordered).
  All interactive elements keep `min-h-[44px]` or equivalent (gate).

## Screen reworks

- **Dashboard:** replace the flat card list with a clear hierarchy: a larger
  "focus project" hero card (Fraunces title) with the progress bar, then
  "Needs attention" and "Recent volunteers" as clearly distinct sections.
  Keep all text strings the click-through test asserts (`Nothing to look at
  yet`, `Needs attention`, etc.).
- **Projects:** keep the two-column list + detail layout and the four tabs
  (Overview / Tasks / Form / Registrations). Preserve the exact
  `lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]` string (gate). Restyle the
  project list items (remove the `border-l-4` colored stripe; mark selection
  with the burgundy fill + `aria-current`), the tab bar (keep `role="tab"`,
  `aria-selected`), and the detail panels.
- **Overview panel:** restyle the `<dl>` metadata, progress, and action
  buttons (green primary "Edit project", burgundy outline "Delete project").
- **Tasks panel:** restyle task rows, status select, and the AddTaskDialog.
- **Form builder:** restyle question rows, the "Always included" locked
  section, and the public-link card. Keep the base-question lock wording.
- **Registrations:** keep the desktop table / mobile cards split. Preserve the
  exact `hidden lg:block` (table) and `lg:hidden space-y-2` (cards) strings
  (gate). Restyle table header rows and card layout.
- **Volunteers:** restyle search + filter bar, volunteer cards, and project
  chips. Keep the search/filter ids and the empty-state strings the test
  asserts.
- **PICs:** restyle PIC account cards, active/inactive badges, and the
  reset-password dialog. Keep the self-deactivation-disable behavior.
- **Login:** restyle to a cleaner centered card with the Fraunces wordmark,
  refined fields, and the burgundy primary button. Keep all ids
  (`login-email`, `login-password`, `login-name`) and error strings.

## Copy and content (antislop)

- No em dashes anywhere (gate checks all source). Use commas/periods.
- No fabricated numbers, testimonials, avatars, or logos. All counts stay
  sourced from Firestore. No new sections with invented content.
- Keep CTAs specific and existing (no new "Get Started"/"Learn More").

## Accessibility / mobile (antislop)

- All controls ≥ 44px, `cursor: pointer`, native elements, visible labels,
  focus indicators via existing `:focus-visible`.
- `prefers-reduced-motion` already handled in `index.css`; keep it.
- Mobile: bottom nav stays 3 items, registrations stay cards, project list
  stacks. No horizontal overflow; test the 600–1024px band (three states).

## Tests and gate

- `npm test` runs `tests/app.clickthrough.cjs` (jsdom click-through) and
  `tests/gate.cjs` (static). Both assert on current strings/classes.
- The gate checks to keep green:
  - `lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]` (projects index)
  - `hidden lg:block` and `lg:hidden space-y-2` (registrations)
  - `grid-cols-3`, `safe-area-inset-bottom`, no `donors`/`profile`/`tasks` nav
  - contrast pairs vs `#7A1E3A`, `#1E5E3A`, `#F7F4EE`, `#FFFFFF`, gray scale,
    `#FDF2F4`, `#EBF7EE` (do not change hex values; only their usage)
  - no `<img>` without `width`/`height`
- If a class string must change, update `tests/gate.cjs` in the same commit and
  re-run to confirm.
- Verify `npm run build` succeeds (PWA icons regenerate via prebuild).

## Risks

- **Font offline:** self-hosting via `@fontsource` avoids a runtime CDN
  dependency; confirm the packages are added to `package.json` and bundled.
- **Test coupling:** the click-through asserts exact labels and some class
  strings; the redesign must not silently rename them. Where a rename is
  intended, update the test.
- **Contrast:** burgundy/green on the cream/white bases already pass 4.5:1;
  keep those exact hex values and re-verify with the gate.
- **Layout shift (R-40):** Fraunces/Inter are self-hosted and sized; ensure
  `font-display` swap is configured to reserve space.

## Open question (none blocking)

- None remaining. If the user wants a specific accent moment (e.g. a burgundy
  header band on the dashboard hero), that is a small follow-up, not required
  for this plan.

## Ordered task list (for the implementing agent)

1. Add `@fontsource` packages (Fraunces + Inter) and import them.
2. Add `font-display`/`font-sans` and radius/shadow/spacing tokens to
   `tailwind.config.js` and `index.css`.
3. Rework the shell in `App.jsx` (remove phone frame, restyle sidebar/header).
4. Restyle `ui.jsx` and `Dialog.jsx` shared components.
5. Rework `LoginView`, `DashboardView`, `ProjectsView` + panels, `VolunteersView`,
   `PicsView` to the new system.
6. Run `npm test` and `npm run build`; fix any gate/click-through failures.
7. Manual check: desktop, tablet (~768px), mobile (~375px), keyboard-only, and
   reduced-motion.
