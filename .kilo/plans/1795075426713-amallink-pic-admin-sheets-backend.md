# AmalLink PIC Admin (Google Sheets Backend)

## Goal

Convert this PWA from a volunteer-facing app into a **PIC/admin console** that:

1. Manages projects (programs) with details
2. Builds a per-project volunteer registration form
3. Lists everyone who submitted that registration form
4. Posts tasks per project (volunteers self-claim on the volunteer site later; PIC only sees a count of claims)
5. Exports a registration list to CSV

Data lives in **Google Sheets** via a **Google Apps Script Web App** backend. The admin app stays a static Vite PWA on free static hosting.

## Decisions (settled with the user)

| Topic | Decision |
|---|---|
| Role of this app | PIC/admin only. Volunteer-facing site is a separate future project. |
| Form scope | Form builder lives here. Volunteer site later consumes the same backend. |
| Backend | Google Apps Script Web App + Google Sheets |
| Data storage | Google Sheets (no localStorage as source of truth) |
| PIC login | Email + password, PIC list stored in a `PIC` sheet, passwords hashed |
| First PIC account | Bootstrap endpoint, callable once, then manage accounts in-app |
| Session | Custom Apps Script session token, 24h TTL, `sessionStorage` on client |
| Project visibility | All PICs see and edit all projects |
| Form per project | Each project has its own form; PIC adds custom questions |
| Fixed base questions | Name, email, phone always present. PIC adds the rest. |
| Volunteer identity | Email is the identity key. Same email across projects = one volunteer record. |
| Approval | None. Every registrant is immediately assignable/visible |
| Tasks | PIC posts tasks with status Open / In Progress / Done. No assignee tracking. |
| Task claims | Volunteers claim on the volunteer site later. PIC sees only the claim count. |
| Attendance | Not tracked |
| Volunteer list | Global page, filterable by project |
| CSV export | Yes, per project |
| UI language | English |
| Pages | Dashboard, Projects, Volunteers (Donors/Tasks/Profile placeholders removed) |
| Seed data | Dropped. Start empty. |
| Visual identity | Keep existing AmalLink identity: burgundy `#7A1E3A`, green `#1E5E3A`, cream `#F7F4EE`/`#FAF7F2`, existing logo mark |
| Hosting | Free static hosting (Netlify/Vercel/Cloudflare Pages) |
| PWA | Keep manifest, service worker, install prompt |

## Why Apps Script over a hosted server

The volunteer network is small and non-commercial. Sheets-as-database keeps hosting cost and maintenance at zero, and the same Apps Script deployment serves the volunteer site later, so there is no second backend to build. The tradeoffs are accepted: request latency is higher, there is a daily execution quota, and Sheets is not suited to high-concurrency writes.

## Data model (Google Sheets tabs)

**PIC**
`id | email | name | passwordHash | salt | createdAt | active`

**Projects**
`id | title | venueName | venueAddress | eventDate | status | targetBudget | notes | createdAt | updatedAt`
`status`: Draft | Active | Completed | Cancelled

**FormQuestions**
`id | projectId | label | type | required | options | order`
`type`: text | textarea | number | date | select | checkbox
Base questions (name, email, phone) are implied by the schema, not stored as rows.

**Registrations**
`id | projectId | volunteerEmail | volunteerName | phone | answersJson | registeredAt`

**Volunteers** (derived, maintained by the backend)
`email | name | phone | firstRegisteredAt | lastRegisteredAt | projectCount`

**Tasks**
`id | projectId | title | details | status | claimCount | createdAt | updatedAt`
`status`: Open | In Progress | Done
`claimCount` is incremented by the volunteer site via the public claim endpoint.

**Sessions**
`token | picId | issuedAt | expiresAt`

### Answer storage

Because each project has a different question set, custom answers are stored as a JSON string in `Registrations.answersJson`, keyed by question id. The backend returns registrations with answers already mapped to their question labels, so the admin app never has to join question ids to labels itself.

## Apps Script API

All endpoints are `doPost` with a JSON body `{ action, ...payload }` and return `{ ok: true, data }` or `{ ok: false, error }`.

**Auth required**

| Action | Payload | Returns |
|---|---|---|
| `bootstrap` | `{ email, name, password }` | `{ token, pic }`. Fails if the PIC sheet already has any row. |
| `login` | `{ email, password }` | `{ token, pic }` |
| `logout` | — | — |
| `me` | — | `{ pic }` |
| `listPics` | — | `[{ id, email, name, active }]` |
| `createPic` | `{ email, name, password }` | `{ pic }` |
| `updatePic` | `{ id, name?, password?, active? }` | `{ pic }` |
| `deletePic` | `{ id }` | — |

**Projects, forms, tasks, registrations**

| Action | Payload | Returns |
|---|---|---|
| `listProjects` | — | `[project]` each with `taskCount`, `registrationCount` |
| `saveProject` | `{ id?, title, venueName, venueAddress, eventDate, status, targetBudget, notes }` | `{ program }` |
| `deleteProject` | `{ id }` | — (also deletes its questions, tasks, registrations) |
| `listQuestions` | `{ projectId }` | `[question]` |
| `saveQuestion` | `{ id?, projectId, label, type, required, options, order }` | `{ question }` |
| `deleteQuestion` | `{ id }` | — |
| `listTasks` | `{ projectId }` | `[task]` |
| `saveTask` | `{ id?, projectId, title, details, status }` | `{ task }` |
| `deleteTask` | `{ id }` | — |
| `listRegistrations` | `{ projectId }` | `[{ id, volunteerEmail, volunteerName, phone, answers, registeredAt }]` |
| `listVolunteers` | `{ projectId? }` | `[{ email, name, phone, projectCount, projects: [{ id, title }] }]` |
| `exportRegistrationsCsv` | `{ projectId }` | `{ filename, csv }` |

**Public (no session, used by the volunteer site later)**

| Action | Payload | Returns |
|---|---|---|
| `getPublicProject` | `{ projectId }` | `{ project: { id, title, venueName, venueAddress, eventDate, notes }, questions: [...] }` |
| `submitRegistration` | `{ projectId, name, email, phone, answers }` | `{ ok }`. Rejects if the program is not Active. Upserts into `Volunteers`. |
| `listPublicTasks` | `{ projectId }` | `[task]` where `status !== 'Done'` |
| `claimTask` | `{ taskId, email, name }` | `{ claimCount }`. Increments `claimCount` and upserts into `Volunteers`. |

### Security notes

- Password hashing: SHA-256 of `salt + password`, salt generated per user in Apps Script.
- Session token: `Utilities.getUuid()`, 24h expiry, stored in the `Sessions` sheet.
- `doPost` verifies the token on every auth-required action; expired or unknown token returns a specific `unauthorized` error so the client can redirect to login.
- The public endpoints are the same shape the volunteer site will use, so that project only needs to implement form rendering and a claim button.

## Client app changes

### Replace the data layer

`src/data/programsRepository.js` currently owns all `localStorage` reads and writes. It becomes a thin adapter over `fetch`:

- New `src/data/apiClient.js`: holds the Apps Script base URL and session token, wraps `fetch` into `callApi(action, payload)`, normalises the `{ ok, data, error }` envelope, throws typed errors (`unauthorized`, `network`, `server`).
- New `src/data/sheetsRepository.js`: one exported function per API action, returning plain data. This keeps the existing "repository is the only module that talks to storage" boundary described in `README.md`.
- `src/data/storage.js` and the `amallink.*.v1` localStorage keys are deleted. `src/data/programModel.js` is kept for the shared field list and status metadata, and gains `REGISTRATION_STATUS` / `TASK_STATUS` maps.
- Seed data in `programsRepository.js` (`SEED_PROGRAM`, `SEED_TASKS`) is dropped entirely.

Base URL and token storage:
- `VITE_APPSCRIPT_URL` in `.env` (documented in `.env.example`).
- Token in `sessionStorage` under `amallink.session`. On mount the app calls `me`; if it returns `unauthorized`, the login screen shows.

### Login and PIC account management

- New `src/features/auth/LoginView.jsx`: email and password fields with visible labels, inline validation, submit button, loading and error states.
- New `src/features/pics/PicsView.jsx`: list of PIC accounts, create form, activate/deactivate toggle, reset password, delete with confirmation. Passwords are write-only: never fetched back, only set.
- `src/App.jsx` holds `session` state: `null` means signed out. When `null`, only the login view renders. When set, the admin shell renders.

### Admin shell

- Sidebar nav (desktop) and bottom nav (mobile) become three items: Dashboard, Projects, Volunteers. The bottom nav currently uses `grid-cols-5`; it becomes `grid-cols-3`.
- `src/features/tasks`, `src/features/donors`, `src/features/profile` are deleted along with their placeholder components and the `Donors` / `Profile` nav entries. The Tasks tab is folded into the project detail, since tasks are always per project.
- `src/components/VolunteerModal.jsx` and `src/components/Avatars.jsx` are deleted. The old volunteer list was hardcoded in `App.jsx` and assigned tasks by name; both are gone with the assignment model.
- The install button and `InstallModal` stay. `AmalLinkLogo` stays, but the hardcoded "Syarif (Coordinator)" name is replaced with the signed-in PIC's name from `me`.
- Sidebar footer gains a signed-in PIC row with a sign-out button, and a link to PIC account management.

### Dashboard

Rewrite `src/features/dashboard/DashboardView.jsx` around one decision: **which project needs attention this week**. Content:

- Active programs list with real counts from the API: registrations received, tasks posted, tasks done. No invented percentages beyond what the task data actually supports.
- Recent registrations across all projects (name, project, date), real rows only.
- Projects with no form questions yet, and tasks still Open, as a short "needs attention" list.

The current dashboard's "Active Volunteers: N / Online" card with a pulsing dot is removed. That count was hardcoded and the green "Online" dot marks a state that does not exist (R-13, R-31).

### Projects

`src/features/programs/index.jsx` becomes the main workspace:

- Left: project list with status badge, registration count, task progress. Selecting a project loads its detail.
- Right (desktop) / stacked (mobile): tabs within the project detail, `Overview`, `Tasks`, `Form`, `Registrations`.
- **Overview**: existing fields, editable through `ProgramFormDialog` (`src/features/programs/ProgramFormDialog.jsx`), plus a CSV export button for registrations.
- **Tasks**: list of tasks with status badge and claim count ("2 volunteers claimed this"), add task form, status change control, delete with confirmation.
- **Form**: the question builder. Base questions (name, email, phone) shown as a locked list. Custom questions are added, edited, reordered, and deleted. The panel also shows the public form URL for that project so PIC can share it.
- **Registrations**: table of registrants. Columns come from the decision PIC makes here, which is who showed up and with what: name, email, phone, registered date, then one column per custom question, then CSV export. On mobile the table reflows into stacked cards rather than a scrolling table.

The registration table must handle the empty case explicitly: a project with no registrations shows why and what to do (share the form link), per R-27.

### Volunteers

- New `src/features/volunteers/VolunteersView.jsx`: global list of unique volunteers, one row per email, with the projects they registered for and the count. Filter by project via a select. Search by name or email. Each row links to the program detail.

### CSV export

`exportRegistrationsCsv` returns CSV text; the client builds a Blob and triggers a download. Headers are the base fields plus one column per custom question label. The client does not need to be trusted for this, but the backend owns the column order so the two agree.

## Implementation order

1. `src/data/apiClient.js` and `src/data/sheetsRepository.js`. Delete `storage.js` and the localStorage seed path in `programsRepository.js`.
2. `App.jsx` session bootstrap (`me` on mount) and the sign-in gate.
3. `LoginView.jsx`.
4. Backend Apps Script `Code.gs` and `appsscript.json`, with the sheet tabs and headers.
5. Projects: list, detail tabs, `ProgramFormDialog` wiring.
6. Form builder within the project detail.
7. Tasks within the project detail.
8. Registrations table and CSV export.
9. Volunteers page.
10. Dashboard rewrite.
11. PIC account management page.
12. Delete unused features and components, update `README.md` and `AGENTS.md`.
13. Delivery Gate (below).

## Backend deployment steps (to run once, by hand)

1. Create a Google Sheet named e.g. "AmalLink PIC Admin".
2. Extensions → Apps Script. Paste `Code.gs` from this repo.
3. Create the tabs and header rows listed in the data model, or let a `setup()` function run once to create them.
4. Deploy → New deployment → type "Web app", execute as "Me", who has access "Anyone".
5. Copy the `/exec` URL into `VITE_APPSCRIPT_URL` in the admin app's env file.
6. Open the admin app, use the bootstrap flow to create the first PIC.

The Apps Script source lives in this repo (e.g. `appsscript/Code.gs`) so it is version controlled alongside the frontend.

## Risks and mitigations

- **CORS between the static host and `script.google.com`.** Apps Script responses do not carry `Access-Control-Allow-Origin`, so a plain `fetch` from a different origin is blocked by the browser. Mitigation: send requests with `mode: 'no-cors'` and `Content-Type: text/plain;charset=utf-8`, then read the response as text and JSON-parse it. This is the standard Apps Script pattern and must be applied consistently in `apiClient.js`, or every call fails in the browser while working fine in Postman.
- **Apps Script `no-cors` responses are opaque.** `response.text()` is readable under `no-cors` in practice for Apps Script deployments, but `response.ok` is not meaningful. `apiClient.js` must treat any unparseable body as a network error rather than a silent success.
- **Quota.** Apps Script has a daily execution limit and a per-user concurrent execution limit of 30s. The volunteer site hitting the same backend will share that quota. If the volunteer site grows, move to a hosted backend behind the same endpoint contract; the client only talks to `apiClient.js`.
- **Concurrent edits.** Two PICs editing the same project at once means the last write wins. Acceptable at current scale. Note it in the README.
- **Sheets row limits.** 10 million cells per spreadsheet. Registration volume for a volunteer network will not approach this, but combined tabs share the limit.
- **Service worker caching stale data.** The current `public/sw.js` caches every GET. The admin app must never serve a cached API response. The service worker either excludes `/api` paths entirely or only caches static assets. Verify this before deploying.

## Validation

Build and run, then exercise every path:

- `npm run build` passes with no errors.
- `npm run dev`, then in the browser: log in with the bootstrapped PIC, confirm the dashboard loads real rows.
- Wrong password shows an error message. Empty fields show validation, not a silent no-op.
- Create a project, edit it, delete it (with confirmation). Verify it disappears from the list.
- Add a custom question, reload, confirm it persisted to Sheets.
- Add a task, set it to Done, confirm the progress reflects it.
- `submitRegistration` called against the deployed backend (curl or the volunteer-site endpoint) adds a registrant; the admin app shows them under Registrations with their custom answer in the right column.
- The CSV download opens in a spreadsheet with correct headers and one row per registrant.
- Register the same email on a second project, confirm it appears once in Volunteers with projectCount 2.
- Every navigation item reaches a real view. No dead controls.
- Keyboard only: Tab through the whole app, confirm visible focus, Escape closes every dialog.
- Mobile width 375px: no horizontal scroll, bottom nav shows three items, the registrations table reflows to cards, all tap targets at least 44px.
- Loading, empty, and error states exist on Dashboard, Programs, Registrations, and Volunteers.
- Browser console is clean.

## Antislop delivery gate

- R-02: no em dashes in any UI copy written for this app.
- R-03: mobile layout reflows, no overflow, 44px targets.
- R-17 / R-18 / R-36 / R-38: no invented counts, no fake volunteer names, no fabricated testimonials. Every number comes from the API.
- R-23 / R-37: keep the existing AmalLink identity (burgundy and green on cream, existing logo). No new assets invented. The logo mark is reused as-is.
- R-24 / R-26: sidebar and bottom nav contain only Dashboard, Projects, Volunteers. Every button does something real.
- R-27: loading, empty, error states on every data view.
- R-31: write down the reason for each colour, layout, and type choice. Existing palette carries over because the brand carries over.
- R-32 / R-39: keyboard reachable, visible focus, `cursor: pointer` already set globally in `src/index.css`, accessible names on icon buttons.
- R-40: no unsized media, no third-party scripts in `<head>`.

Design read: **internal admin console for a small volunteer organisation, keeping the AmalLink brand, dial ENERGY 1 / RHYTHM 2 / MOTION 1**. The interface is a work tool, so it stays calm and dense; rhythm comes from the program detail tabs, not from decoration; motion is limited to hover and focus states.

## Out of scope

- The volunteer-facing website (separate project, consumes the public endpoints)
- Attendance tracking
- Task assignment to named volunteers
- Per-PIC project ownership
- Email notifications
- Volunteer photos or profile pictures
