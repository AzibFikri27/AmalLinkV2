# Admin UI Redesign: Dashboard Layout, Project Cards, Project Detail Page

## Goal

Rearrange the admin console layout so each screen is built around the decision the PIC makes there, in the "community operations room" direction the user chose. Project list becomes a card grid, and tapping a card opens a dedicated project detail page. No new features, no new Firestore fields, no new routes library.

## Direction (antislop)

- Design Read: admin console for volunteer coordinators, warm community-operations visual language (AmalLink burgundy / green / sand), dial **ENERGY 2 / RHYTHM 2 / MOTION 1**.
- Palette stays burgundy + green + sand/cream neutrals plus one accent (burgundy) for primary actions. No gradients, glow, glass, or dark mode.
- Identity motif: the "link" from the logo mark, expressed as a repeated rule line above section titles and cards tied by a shared left-aligned title grid. No decorative left stripes.
- Typography: keep `font-display` for headings and `font-sans` for body, but fix a hierarchy (one h1 per screen, one sub line, small semibold labels, large semibold numbers).
- Motion: hover, focus, and color transitions only. All existing components already respect `prefers-reduced-motion` via `src/index.css`.
- Every number rendered comes from Firestore via `useResource`. No invented stats.

## In scope

1. Small app shell tweaks in `src/App.jsx` (layout only, no nav changes).
2. Dashboard re-composition in `src/features/dashboard/DashboardView.jsx`.
3. Projects list to card grid + dedicated detail view in `src/features/programs/index.jsx`.
4. Small shared fix in `src/components/ui.jsx` only if the new view needs it.
5. Update existing click-through and delivery-gate tests for the new project navigation and card layout (`tests/app.clickthrough.cjs`, `tests/live.cjs`, `tests/gate.cjs`).

The PWA remains an in-memory single-page app. No route library, manifest, install flow, or service-worker cache-policy changes are needed. Existing `public/sw.js` caches static assets only and leaves Firebase requests network-only; keep that invariant.

## Out of scope

- New features (weekly summary, overdue-task notices, cross-project search).
- Firestore rules, `firebaseRepository.js`, data model changes.
- Volunteers view, PIC accounts view, Login view (unchanged unless a shared component edit forces a visual fix).
- Routing library. Navigation stays in-memory state, consistent with the rest of the app.

## Current state (verified in code)

- `src/App.jsx` keeps `activeTab` + `showPics` state, renders `PicsView` as a boolean branch, and passes `onOpenProject={() => { setSelectedProjectId(id); setActiveTab('projects'); }}` (`openProject`, line 169).
- `src/features/programs/index.jsx` is a split list (320px) plus always-visible detail panel on desktop, and mobile swaps between list and detail using `hidden lg:block`. Detail tab is local state, never reset when `selectedProjectId` changes.
- `src/data/firebaseRepository.js` `listProjects()` already returns `title`, `venueName`, `venueAddress`, `eventDate`, `status`, `notes`, `imageDataUrl`, `createdAt`, `updatedAt`, `taskCount`, `registrationCount`. Nothing new is needed for cards.
- `NeedsAttention` today is exactly one rule: status `Active` and `registrationCount === 0`, skipping `Cancelled` and `Completed`.
- `listVolunteers()` returns unique volunteers in Firestore iteration order. It has no registration-time sort, so any dashboard preview must not claim recency.
- `public/manifest.json` is `display: standalone`, `orientation: portrait`, theme `#7A1E3A`; `src/index.css` handles focus, pointer cursor and reduced motion; `Dialog.jsx` handles safe-area insets and focus trap.

## Navigation decisions

- `ProjectsView` derives `mode` from `selectedProjectId`: `null` means card grid, a string means detail. No separate `mode` state is introduced, so there is one source of truth.
- Detail is shown when `selectedProjectId` is set, matching today's behaviour, so `openProject(id)` from Dashboard and Volunteers still lands on detail.
- Opening a card (or landing via `openProject`) always resets the detail tab to **Overview** and resets scroll to top.
- "Back to projects" is rendered in detail on all breakpoints (not `lg:hidden` like today) and calls `onSelectProject(null)`.
- A missing or deleted project keeps the existing "This project is no longer available" state with the back action.
- Tabs stay local to `ProjectsView` and are not synced into the URL. The PWA is served from `/` through the service worker, so deep-linked URLs would need history handling the app does not have yet. Reload lands on Dashboard, as today.

## Tasks

### 1. `src/App.jsx`: shell polish

- Desktop sidebar: keep width 264px; replace the small gray partnership line with a two-line block (brand line + partnership in `text-[11px] text-gray-600 leading-snug`). Keep the sign-out and PIC accounts buttons.
- Desktop main area: widen content container from `lg:max-w-5xl` to `lg:max-w-6xl` so the card grid has room at larger widths. Keep card count governed by `ProjectsView` grid breakpoints, not shell width alone.
- Desktop page header: title + hint only. Actions stay in the corresponding view header, preserving current ownership and avoiding a new header-actions abstraction.
- Active nav item: remove the absolute left stripe; use the existing burgundy-tint fill plus thicker icon stroke. Purpose: active state is already conveyed by the fill; the extra stripe adds a redundant cue.
- Mobile header must remain sticky and retain the current safe-area top padding. Bottom nav remains fixed with three items, 48px targets, safe-area bottom padding. Main content must reserve bottom-nav space. Do not change PWA install flow.

### 2. `src/features/dashboard/DashboardView.jsx`: re-composition

Purpose of the screen: "What needs my attention today, and which project do I act on first."

Layout, mobile first (single column), then desktop:

- Focal block first: "What needs you today" heading. It lists the attention items from the single existing rule (status `Active` and `registrationCount === 0`, skipping `Cancelled` and `Completed`) as full-width rows. Each row is a button to `onOpenProjects(projectId)` with project title, venue, and the reason "Active but no registrations yet". Empty case: the sentence "Nothing is waiting on you." with no card chrome.
- Second block: "Your projects" list. Every project with title, status badge, registration count, task count, and event date when present. Each row is a button to `onOpenProjects(project.id)`. This replaces the current single "Active project" focus card.
  - Still one focal point: the attention rows carry the burgundy text and larger type; the project strip is secondary with gray labels.
- Third block: "Volunteers". Keep the current unique-volunteer count plus up to five volunteers returned by `listVolunteers`, but do not call them recent or add a chronological sort. Render as a plain list inside one surface instead of nested cards.
- Loading: reuse `LoadingBlock` with `rows={4}`.
- Error: reuse `ErrorBlock` with retry that calls both `reloadProjects` and `reloadVolunteers`.
- Empty (no projects at all): reuse `EmptyBlock` with the existing copy and "Open projects" action.

Constraints:

- Do not add stat cards with deltas, charts, or feeds.
- Do not duplicate `projects.length` in three different places; each count appears once per screen.
- Replace the `ArrowRight` icons currently used as decoration on every row; keep one chevron only on the attention rows to signal navigation.

### 3. `src/features/programs/index.jsx`: card grid and detail page

#### List mode

- Replace the current list + always-visible desktop detail pane with a responsive card grid:
  - `grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-4`.
  - 2 columns is the working width on laptops and portrait tablets, the common PWA case (`orientation: portrait`); a third column appears only when there is room for readable titles.
- Card contents, in decision order:
  1. Project title (`font-display text-base font-semibold`, break-words).
  2. Venue name with `MapPin`.
  3. Status badge (`StatusBadge` + `statusMeta`).
  4. One line of counts: registrations and tasks (both real values already returned by `listProjects`).
  5. Event date when `eventDate` exists, formatted with `formatDay`.
- Card is a single `<button type="button">` wrapping the content, `min-h-[44px]`, full-width, with hover border and focus ring. Accessible name comes from the visible text.
- Keep the "New project" primary button above the grid on all breakpoints; remove the duplicate hidden-on-mobile copy pattern if it becomes redundant.
- Empty state: keep existing `EmptyBlock` ("No projects yet") with the "Create your first project" action.
- Loading and error states unchanged (`LoadingBlock`, `ErrorBlock` with `reload`).

#### Detail mode

- Rendered when `selectedProjectId` matches a project.
- Header: back button "Back to projects" (always visible in detail, not just mobile), project title as the page heading, venue line, status badge, and the export action that today lives in `OverviewPanel` can remain inside Overview; do not duplicate it in the header unless it saves a click and is not repeated.
- Tabs: keep the four existing tabs (Overview, Tasks, Form, Registrations) with their keyboard handling. Reset `activeTab` to `'overview'` and `tabVisit` to 0 whenever `selectedProjectId` changes (covers both card click and external `openProject`).
- Panels: reuse `OverviewPanel`, `TasksPanel`, `FormBuilderPanel`, `RegistrationsPanel` unchanged.
- Dialogs: keep `ProgramFormDialog` and `ConfirmDeleteDialog` mounted at the view root so they work in both modes.
- Detail scroll behaviour: keep existing `window.scrollTo({ top: 0 })` on `selectedProjectId` change.

Constraints:

- No route library, no `window.history` changes.
- No fabricated card data; only fields returned by `listProjects` (`title`, `venueName`, `status`, `registrationCount`, `taskCount`, `eventDate`).
- Keep `selectedProjectId` as the single source of "which project is open".

### 4. `src/components/ui.jsx`: leave unchanged

- `LoadingBlock`, `ErrorBlock`, `EmptyBlock` and `StatusBadge` are reused as-is. Changing their appearance leaks into Volunteers and PIC accounts, which are out of scope. If the new detail header or card grid cannot fit an existing primitive, add a local small component inside the owning view file instead.

## Copy rules

- No em dashes anywhere.
- Plain sentences, no marketing words.
- Labels name the thing the user decides ("What needs you today", "Your projects", "Volunteers", "Back to projects").

## Tests to update

Existing tests pin the current layout. They must change with the design, not be deleted:

- `tests/app.clickthrough.cjs` (lines ~447 to ~457): replace `ul[aria-label="Project list"] button` and the "phone detail" language with the card grid selector and the detail header. Keep the tab assertions. Add checks that a card opens Overview first, "Back to projects" returns to the grid, and the grid uses the new column classes.
- `tests/live.cjs` (lines ~63 to ~65): the dashboard no longer renders "Active project". Assert the new headings ("What needs you today", "Your projects") or the empty state instead.
- `tests/gate.cjs` (lines ~103 to ~108): the check `lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]` no longer exists. Replace it with a check for the new grid classes and keep the mobile-card/table checks for registrations.
- Keep the 44px tap-target check satisfied: card buttons need `min-h-[44px]` or padding that reaches 44px per the existing scanner.

## Risks

- `ProjectsView` currently relies on `showPhoneDetail = Boolean(selectedProjectId)`. After the rewrite, make sure the missing-project state still renders with the back action.
- Removing the desktop side-by-side pane changes how `openProject` feels; verify Dashboard and Volunteers deep-links still land on detail.
- Dashboard rewrite must not call `listProjects` or `listVolunteers` more than the two calls already made today.
- The detail view is client state. A reload inside a project returns to Dashboard, and browser back does not close the detail. This is accepted for this iteration and must be stated in the PR, not hidden.

## Validation

- `npm run build` passes.
- `npm test` passes (jsdom click-through plus delivery gate).
- Manual click-through (record each step):
  - Dashboard loads, attention rows navigate to the right project detail.
  - "Your projects" rows navigate to the right project detail.
  - Back to projects returns to the card grid, on mobile and on desktop.
  - Card click opens detail at Overview tab.
  - Each tab opens and renders its panel; keyboard arrows move between tabs; Escape closes dialogs.
  - New project dialog creates a project and lands on its detail; back returns to the grid with the card visible.
  - Edit and delete work from detail; deletion returns to the grid without a stale card.
  - Empty, loading, and error states reachable for dashboard and projects.
  - Card grid: 1 column below sm, 2 columns at sm to 2xl, 3 columns at 2xl and above.
  - Mobile width 360px and 320px: no horizontal overflow, cards stack, tap targets at least 44px, content clears the fixed bottom nav and safe area.
  - Installed PWA: open the app from the home screen, sign in, open a project, press back to the grid. No install prompt or service-worker change appears in the diff.
  - Keyboard-only pass across card grid, detail tabs, back button, dialogs.

## Delivery Gate (antislop, to run after implementation)

- Hard Gate: no em dash, no overflow at 320px/360px, no invented numbers, no dead controls, all three states present, contrast checked on gray labels against cream, keyboard reachable, no patching scripts, no unsized images in new code.
- Purpose-Gate: no gradients/glow/glass; Lucide icons kept only where they carry meaning (MapPin, existing status icons); no decorative arrows on every control.
- Liveliness: dials restated in the PR description; one focal point per screen; whitespace separates decision zones; burgundy accents reserved for primary actions and attention items; identity motif = the logo's link mark expressed as a repeated section rule, not decorative stripes.
- Quality Locks: radius set consistent (large surfaces `rounded-2xl`, controls `rounded-lg`, status badges `rounded-full`); palette unchanged and within burgundy + green + one accent; no template dashboard shapes; every decision has a one-line reason recorded in the PR.

## Plan summary (ordered)

1. `src/App.jsx`: widen main container, drop the active nav stripe, keep mobile header and bottom nav behaviour.
2. `src/features/dashboard/DashboardView.jsx`: rebuild into three blocks, attention rows first (one rule, `Active` with zero registrations), "Your projects", "Volunteers" without recency claims.
3. `src/features/programs/index.jsx`: card grid list mode, detail mode driven by `selectedProjectId`, tab reset to Overview, back action on all breakpoints, missing-project state.
4. Update `tests/app.clickthrough.cjs`, `tests/live.cjs`, `tests/gate.cjs` to the new layout without weakening coverage.
5. Run build, tests, and the manual click-through list above; then run the antislop Delivery Gate and report it with the diff.

## Open questions

None. Notes: volunteering view, PIC accounts, login view, manifest, service worker and Firestore rules are explicitly untouched.
