# Plan: Active Program workspace (create, edit, shared view)

## Goal
Give the MVM Coordinator one place to create and manage Active Programs (title, venue details, status, target budget) so the team shares a single workspace. Every program records a creation timestamp, which is the baseline planning-speed metric.

Scope of this release: local-only persistence behind a repository boundary. Multi-user sync is out of scope (no backend exists in this repo).

## Existing state (verified)
- React 18 + Vite 6 + Tailwind 3 SPA. No router, no backend, no test runner.
- `src/App.jsx` holds all state (`tasks`, `volunteers`), a 4-tab nav (`dashboard`, `tasks`, `donors`, `profile`), a desktop sidebar and a mobile bottom nav (`grid-cols-4`).
- `src/features/dashboard/DashboardView.jsx` renders a hardcoded "Iftar & Friday Prep" card with a hardcoded 85% bar and "12 / 15 tasks finished". These numbers have no source (R-17).
- `src/features/{tasks,donors,profile}/index.jsx` are placeholder cards. `src/components/VolunteerModal.jsx` shows the existing dialog pattern (Escape to close, `role="dialog"`, `aria-modal`).
- `src/index.css` already sets `cursor: pointer` for interactive roles and a `:focus-visible` outline.
- No `DESIGN.md`. Direction comes from the shipped app identity: burgundy `#7A1E3A`, green `#1E5E3A`, cream `#FAF7F2` / `#F7F4EE`, system font stack, Lucide icons.

## Decisions (confirmed with the user)
| Decision | Value |
|---|---|
| antislop mode | DURING (session override) |
| Surface | New "Programs" nav tab, list + detail panel, create/edit via dialog |
| Persistence | React state + localStorage, behind a repository abstraction for a later server adapter |
| Program fields | title, venue name, venue address, status, target budget (RM, optional), notes, createdAt |
| Statuses | Draft / Active / Completed / Cancelled |
| Tasks | Each task gets `programId`. The seeded Active program owns the three existing tasks. New programs start with zero tasks |
| Dashboard card | Reads real data only, links to the Programs tab, hardcoded 85% / 12-of-15 removed |
| Seed | One seeded Active program on first run (Iftar & Friday Prep, Masjid Al-Jihad, RM 1,200). createdAt is the seed time, shown honestly, never backdated |

### Design Read
Reading this as: an operations workspace for a mosque volunteer coordinator, in the existing AmalLink language (warm cream, burgundy for coordinator actions, green for active status), dial ENERGY 1 / RHYTHM 1 / MOTION 1.

Reason per decision (R-31): the Programs tab reuses the app's existing card, badge, and dialog vocabulary rather than introducing a new visual language, so the workspace reads as part of one product. The list-detail split on desktop mirrors the Dashboard's existing two-column grid; on mobile the detail stacks under the list. Status is rendered as a small colored label because it is a real workflow state, not decoration. No new icons beyond one nav icon.

### Dials
ENERGY 1 / RHYTHM 1 / MOTION 1. Motion is hover and focus only, matching the rest of the app. Nothing animates longer than 5 seconds, and `prefers-reduced-motion` is respected by keeping motion to CSS transitions.

## Data model

```js
// Program
{
  id: string,            // uuid
  title: string,         // required, 1-80 chars
  venueName: string,     // required, 1-80 chars
  venueAddress: string,  // optional, up to 160 chars
  status: 'Draft' | 'Active' | 'Completed' | 'Cancelled',
  targetBudget: number | null,  // RM, positive, optional
  notes: string,         // optional, up to 500 chars
  createdAt: string,     // ISO 8601, set on create, never changed on edit
  updatedAt: string      // ISO 8601, set on edit
}
```

Task change: each task gains `programId`. The three seeded tasks get `programId` of the seeded program.

Metric log (separate from programs so it survives a program being deleted):
```js
// localStorage key: amallink.metrics.v1
[{ id, type: 'program_created', programId, title, createdAt }]
```
`createdAt` on the program is the metric; the log lets planning speed be measured later (time from request to creation) without a backend.

## Files

New:
- `src/data/storage.js`: `readJSON(key, fallback)`, `writeJSON(key, value)`, `removeKey(key)`. Wraps localStorage in try/catch. Exports `storageAvailable()`.
- `src/data/programsRepository.js`: `listPrograms()`, `saveProgram(program)`, `updateProgram(id, patch)`, `seedIfEmpty()`, `listTaskProgress(programId)`. Uses `storage.js`. This is the swap point for a future server adapter; UI code never touches localStorage directly.
- `src/features/programs/index.jsx`: `ProgramsView` (list + detail panel, states, dialog wiring).
- `src/features/programs/ProgramFormDialog.jsx`: create and edit form.
- `src/features/programs/programModel.js`: status metadata (label + color classes), field validation, budget formatting (`RM 1,200`), date formatting (`19 Nov 2026, 13:02`).

Modified:
- `src/App.jsx`: add `programs` nav item, programs state hydrated from the repository, `selectedProgramId`, `isProgramFormOpen`, `editingProgram`, CRUD handlers, task-to-program scoping.
- `src/features/dashboard/DashboardView.jsx`: replace the hardcoded card with real data; add "Open programs" action.
- `src/index.css`: no change expected. Only add a base-layer rule if a new focus case appears.
- `README.md`: document the Programs tab, the model, and the localStorage keys.
- `AGENTS.md`: no change required (it points at the antislop skills only).

## Implementation steps

1. **Storage and repository**
   - `storage.js` reads with a try/catch and returns the fallback on missing key, malformed JSON, or a thrown `localStorage` access (private mode). Writes report success as a boolean.
   - `programsRepository.seedIfEmpty()` writes the seeded program and its three tasks on first run only, keyed off `amallink.programs.v1` being absent.
   - `createdAt` and `updatedAt` are set inside the repository, never from the form.

2. **Program model helpers**
   - `STATUS_META` maps each status to its label and tailwind classes, reusing the palette already in the app: Draft (grey), Active (emerald `#1E5E3A`), Completed (slate), Cancelled (rose `#7A1E3A`). Contrast checked against white.
   - `validateProgram(draft)` returns a field-keyed error map. Rules: title required, 80 max; venueName required, 80 max; venueAddress max 160; targetBudget optional but must be a number greater than 0 when present; notes max 500.
   - `formatBudget(amount)` returns `RM 1,200` or null when unset. `formatDate(iso)` returns `19 Nov 2026, 13:02`.

3. **App state and handlers**
   - `programs`, `tasks` hydrated once on mount through the repository, with `loading` true until hydration finishes.
   - `createProgram(draft)` builds the record with `createdAt = new Date().toISOString()`, appends the `program_created` metric, selects the new program, closes the dialog.
   - `updateProgram(id, draft)` keeps `createdAt`, sets `updatedAt`.
   - Task state now carries `programId`. `handleToggleTask` and the assign flow stay as they are but operate on the scoped task.
   - Persistence: any change to `programs` or `tasks` writes back through the repository in a `useEffect`. A failed write sets a non-blocking inline error strip ("Could not save locally. Changes are kept for this session only.").

4. **Programs nav item**
   - Icon: `Flag` from lucide-react, plus `aria-hidden="true"`. Reason: a flag marks a bounded campaign, which is distinct from `CheckSquare` (tasks) and `Wallet` (donors), and it does not duplicate an existing glyph.
   - Sidebar: add the item after Dashboard in `NAV_ITEMS`; the sidebar list is vertical so no layout change is needed.
   - Mobile bottom nav: change `grid-cols-4` to `grid-cols-5` so five tabs fit without shrinking tap targets. Each tab keeps a `w-6 h-6` icon box and a `text-[10px]` label, keeping the 44px minimum height; verify at 360px width that no label wraps or overflows.
   - `aria-selected`, `role="tab"`, `aria-controls="main-panel"` are already applied by the shared map, so the new item inherits keyboard and screen reader behavior.

5. **ProgramsView**
   - Layout: mobile stack (list, then detail of the selected program); desktop `lg:grid lg:grid-cols-[1fr_360px] lg:gap-6`, list left, detail right. Same grid vocabulary as the Dashboard.
   - Header row: heading "Programs" plus a "New program" button. Button copy is specific, not "Get Started" (R-15). The button is a real `<button>` with a visible label and `cursor: pointer` from the base layer.
   - List: one card per program showing title, venue name, status label, and target budget when set. The selected card is marked with `aria-current="true"` and a burgundy left border. Clicking a card selects it (keyboard: the card title is a real `<button>` so Enter and Space work without custom key handling).
   - Detail panel: title, status label, venue name, venue address, target budget, notes, and "Created 19 Nov 2026, 13:02" with the raw ISO timestamp in a `title` attribute for precision. An "Edit program" button opens the dialog pre-filled.
   - Task progress inside the detail: `X of Y tasks done` computed from `tasks.filter(t => t.programId === program.id)`, and a percentage bar only when Y > 0. New programs with zero tasks show "No tasks attached yet" instead of a 0% bar. No hardcoded percentages anywhere.
   - States (R-27):
     - Loading: a skeleton list of three neutral rows with `aria-busy="true"` on the region.
     - Empty: "No programs yet" with one line of guidance and a "Create your first program" button that opens the same dialog.
     - Error: if hydration or a write fails, an inline alert with a "Try again" button that re-runs hydration.
     - Detail empty: before a program is selected, the panel shows "Select a program to see venue, budget and creation time." The first program is auto-selected after load so this is rarely seen.

6. **ProgramFormDialog**
   - Follows the `VolunteerModal` pattern: `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, Escape closes, backdrop click closes, close button with `aria-label`.
   - Focus management: on open, focus the title input; on close, focus returns to the button that opened it. Tab is kept inside the dialog by cycling focusable elements on Tab and Shift+Tab.
   - Fields, each with a visible `<label for>`: Program title, Venue name, Venue address, Status (`<select>` with the four statuses), Target budget RM (`type="number"`, `min="0"`, `step="1"`), Notes (`<textarea>`).
   - Validation: on submit, `validateProgram` runs; invalid fields get `aria-invalid="true"`, `aria-describedby` pointing at their error text, a red border, and an error message. The first invalid field receives focus. Errors are announced through `role="alert"` on the message region.
   - Footer: "Cancel" and a submit button labeled "Create program" in create mode, "Save changes" in edit mode. The submit button is disabled only when the form is submitting.
   - The create button is disabled while the title is empty, with the reason visible in helper text rather than a dead control.

7. **Dashboard card becomes real**
   - `DashboardView` receives `activeProgram`, `programTaskProgress`, and `onOpenPrograms`.
   - The card shows the Active program's title, status label, target budget, created date, and the derived `X of Y tasks done` with the computed bar. The hardcoded `85%`, `aria-valuenow={85}`, and `12 / 15 tasks finished` are removed.
   - If there is more than one Active program, the card shows the most recently created one plus the count ("2 active programs"), and the Programs tab holds the rest.
   - If there is no Active program, the card shows an empty state: "No active program" with a button that switches to the Programs tab.
   - The card's action is a real `<button>` that calls `onOpenPrograms`, which sets `activeTab` to `programs`. No nav link points to a destination that does not exist (R-24).

8. **Copy and microcopy**
   - No em dashes (R-02). No buzzwords (R-16). Buttons name the action: "New program", "Create program", "Save changes", "Edit program", "Try again", "Cancel".
   - No invented statistics. The only numbers are user-entered budget values, real task counts, and the real creation timestamp.

## Risks and boundaries
- Task-to-program scoping touches existing Dashboard behavior. The three seeded tasks keep their current titles, statuses, and assignees, so the Dashboard looks the same apart from the now-computed numbers.
- 5 mobile bottom-nav tabs at 360px is the tightest layout change. Verify no label wraps, no horizontal overflow, and tap targets stay at least 44px.
- If `localStorage` is unavailable, the app must still work in-session; the error strip explains that changes are not persisted.
- Multi-device sync, permissions, budgets spent vs target, and donors integration are out of scope.
- No new dependencies. No patch scripts (R-33). All edits go into source files directly.

## Validation (Delivery Gate)
1. `npm run build` completes with no errors.
2. `npm run dev`, then click through and record the result for each:
   - Programs nav (sidebar and mobile) opens the tab.
   - "New program" opens the dialog; Escape closes it; backdrop click closes it.
   - Submitting an empty title shows the validation message and moves focus to the title field.
   - Target budget `abc` is rejected; `1200` saves and displays as `RM 1,200`.
   - Create succeeds: the new program appears in the list, is auto-selected, and the detail shows the creation timestamp of today's date.
   - "Edit program" pre-fills every field; changing the status and saving updates both list and detail; `createdAt` is unchanged.
   - Reload the page: the program and its `createdAt` survive, and the seeded program is not duplicated.
   - Clear `amallink.programs.v1`: the app reseeds one Active program with the seed-time timestamp.
   - Dashboard card shows the real program with derived `X of Y tasks done` and no hardcoded 85% or 12/15.
   - Dashboard "Open programs" button switches to the Programs tab.
   - Force a storage failure (disable localStorage in devtools): an error strip appears, and the session keeps working.
3. Mobile at 360px and 390px: no horizontal overflow, five bottom tabs fit, labels do not wrap, dialog fields remain reachable.
4. Desktop at 1280px: sidebar shows five items, Programs tab shows the two-column grid, detail panel stays readable.
5. Keyboard only: Tab through sidebar, bottom nav, list, and dialog; Enter and Space activate each control; Escape closes the dialog; focus returns to the opener; the focus ring is visible on every stop.
6. Console: zero errors and zero warnings after the full pass.
7. Report the Delivery Gate as PASS/FAIL per item with the recorded click-through evidence.
