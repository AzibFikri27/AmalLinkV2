<!-- antislop:start -->
## antislop
For UI, copy, people, mobile layout, or code comments work, read these installed skill files directly (use these paths even if a same-named global skill exists):
- Core filter, always on: `antislop`: `.agents/skills/antislop/SKILL.md`
- UI / visual: `antislop-ui`: `.agents/skills/antislop-ui/SKILL.md`
- Copy & text: `antislop-copywriting`: `.agents/skills/antislop-copywriting/SKILL.md`
- People: `antislop-human`: `.agents/skills/antislop-human/SKILL.md`
- Mobile / responsive: `antislop-layoutmobile`: `.agents/skills/antislop-layoutmobile/SKILL.md`
- Code comments: `antislop-code`: `.agents/skills/antislop-code/SKILL.md`
Before starting, follow the core's "Two Usage Modes" section in strict order: explicit session instruction first, then global preference, then ask. A session instruction always wins. For a resolved mode, say `antislop active: <mode> (session override).` or `antislop active: <mode> (global preference).` once before presenting findings or making edits, using the actual mode and source. Acknowledging the user's request without naming the source does not replace this notice.
Only an explicit choice of antislop during or after selects a session mode. A request to review, audit, or avoid file edits does not select a mode; read the global preference in that case. Another skill's mode does not select antislop's mode.
If the mode is unresolved, ask during/after and end the response; wait for the answer before any UI review, planning, or concept. For read-only tasks, put the active-mode notice only at the start of the final answer, never in progress messages. For editing tasks, announce before the first edit and omit it from the final answer.
To update antislop later: `npx antislop-ai --update`, or run `npx antislop-ai` and pick Overwrite them.
<!-- antislop:end -->

# AmalLink PIC Admin

Internal admin console for AmalLink coordinators. Backend is Firebase: Authentication for PIC sign-in and Firestore for data. Everything runs on the client SDK against Firestore security rules; there are no Cloud Functions (free Spark plan).

## Architecture rules

- `src/lib/firebase.js` initializes the Firebase client SDK once (`app`, `auth`, `db`). Do not call `initializeApp` anywhere else.
- `src/data/firebaseRepository.js` exposes one function per action and is the only module that touches the SDK. Feature components never call Firebase directly.
- Admin reads and writes (projects, questions, tasks, registrations, volunteers) go straight to Firestore; `firestore.rules` requires an active, authenticated PIC.
- PIC accounts are Firestore `pics/{uid}` docs. New coordinators sign up and start `active: false`; an active PIC activates them with an `update`. Rules block self-deactivation and any delete. Reset-password uses `sendPasswordResetEmail`.
- The client SDK cannot create, disable or delete Auth users. Hard-deleting a PIC means removing the user in the Firebase Console and deleting their `pics/{uid}` doc.
- There is no `localStorage` data store and no seed data. If a view needs data, it comes from Firestore.
- Every number shown in the UI comes from Firestore. Never hardcode counts, names, or online states.
- Firestore rules are load-bearing. Hiding a nav item is not authentication.

## Environment

- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, and `VITE_FIREBASE_APP_ID` are required and come from the Firebase Console. See `.env.example`.
- `VITE_PUBLIC_SITE_URL` is optional and adds a shareable registration link per project.

## Commands

- `npm run dev` local development
- `npm run build` production build
- `npm test` jsdom click-through plus the delivery gate
- `node tests/gate.cjs` the antislop delivery gate checks

## Conventions

- Shared UI pieces live in `src/components/ui.jsx` (loading, empty, error, badge, progress) and `src/components/Dialog.jsx` (focus trap, Escape to close, focus return).
- Use `src/data/useResource.js` for backend reads so every view gets loading, error and data states.
- Statuses and field lists live in `src/data/programModel.js`.
- Brand palette: burgundy `#7A1E3A`, green `#1E5E3A`, cream `#F7F4EE` and `#FAF7F2`. The logo mark in `src/components/AmalLinkLogo.jsx` is reused as-is.
- Mobile: the registrations table becomes cards, and the bottom nav has three items. Tap targets are at least 44px.
- When you change `firestore.rules`, redeploy them with `npx firebase deploy --only firestore:rules`.

