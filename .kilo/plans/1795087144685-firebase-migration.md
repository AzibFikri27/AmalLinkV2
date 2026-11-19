# AmalLink Firebase Migration

## Goal

Replace the Google Apps Script / Google Sheets backend with Firebase: Firebase Authentication (email/password) for PIC sign-in and Firestore for all data. Keep the PIC admin UI and the public volunteer actions working, with no changes to the brand palette or feature set.

Non-goals: no new features, no data migration (start empty), no changes to the brand colors or the existing UI design decisions.

## Decisions (confirmed)

1. **Scope**: full backend. Replace Apps Script for admin actions AND the public volunteer actions (`getPublicProject`, `submitRegistration`, `listPublicTasks`, `claimTask`).
2. **Products**: Firebase Authentication (email/password) + Firestore. No Firebase Security Rules planning beyond a per-collection access split (see Risks); admin access is enforced in Cloud Functions, public read/write is narrow.
3. **PIC ↔ Auth mapping**: 1:1. Every PIC is a Firebase Auth user. The `PIC accounts` view manages them through the Admin SDK.
4. **PIC account management**: a Cloud Function (callable) using the Admin SDK handles `createPic`, `deletePic`, `updatePic` (name/active), and reset-password, because the client SDK cannot create/delete arbitrary users.
5. **Data model**: mirror the Sheets 1:1 into top-level Firestore collections: `projects`, `questions`, `tasks`, `registrations`, `volunteers`, `pics`. `Sessions` is replaced by Firebase Auth.
6. **Bootstrap**: removed. The first PIC is created via a seed step or the Firebase Console. The `bootstrapStatus` / `bootstrap` / "Create the first PIC account" flow is deleted.
7. **Public actions**: reimplemented against Firestore (as callable functions with public access) so the separate volunteer site keeps working.
8. **Testing**: Firebase Emulator Suite for auth + functions + Firestore. Replace `appsscript/backend.test.cjs` with emulator-backed function tests.

## Current architecture (verified)

- Client layering: `src/data/apiClient.js` (single `fetch` door, `text/plain` CORS-safe body, `sessionStorage` token) → `src/data/sheetsRepository.js` (one function per action) → `src/data/useResource.js` (loading/error/data hook) → feature views.
- Auth: `App.jsx` calls `restoreSession` → `fetchMe`/`bootstrapStatus`, stores `session` (a `pic` object) in state; `LoginView.jsx` handles the login/bootstrap form.
- Backend `appsscript/Code.gs` (1179 lines) holds all handlers, token validation (`requireSession`), SHA-256 password hashing, and the six Sheets tables.
- `src/features/programs/programModel.js` is a dead duplicate of `src/data/programModel.js` (do not migrate it; delete it).
- Public site only builds a shareable URL `/programs/{id}` from `VITE_PUBLIC_SITE_URL`; the public volunteer site itself is a separate project that calls the public actions.

## Affected files / boundaries

New:
- `firebase/` (or `functions/`): Cloud Functions source (TypeScript), `firebase.json`, `firestore.rules`, `.firebaserc`, `emulator` config.
- `src/lib/firebase.js`: client SDK init (`initializeApp`, `getAuth`, `getFirestore`).
- `src/data/firebaseRepository.js`: replaces `sheetsRepository.js`; one function per action using the Firebase client SDK + callable functions.
- `functions/` test files (emulator-backed).

Changed:
- `src/data/apiClient.js` → delete or repurpose; token handling moves to Firebase Auth (`onAuthStateChanged`).
- `src/data/sheetsRepository.js` → replaced by `firebaseRepository.js`.
- `src/App.jsx` → swap `restoreSession`/`handleAuthSubmit`/`handleSignOut` to Firebase Auth; drop `bootstrapMode` and `bootstrapDone` bootstrap logic; `session` becomes the `pic` Firestore doc for the current auth user.
- `src/features/auth/LoginView.jsx` → drop bootstrap branch; keep login only.
- `src/features/pics/PicsView.jsx` → `listPics`/`createPic`/`updatePic`/`deletePic` call Cloud Functions.
- `src/data/useResource.js` → keep shape; the `ApiError.isUnauthorized` path maps to Firebase auth errors.
- `package.json` → add `firebase`, `firebase-functions`, `firebase-admin`, `firebase-tools`; new scripts (`emulators`, `test`).
- `.env.example` → replace `VITE_APPSCRIPT_URL` with `VITE_FIREBASE_*` config; keep `VITE_PUBLIC_SITE_URL`.
- `README.md`, `AGENTS.md` → update the architecture notes (they currently assert Apps Script / `sheetsRepository` / CORS `text/plain`).

Deleted:
- `appsscript/` (Code.gs, appsscript.json, backend.test.cjs).
- `src/features/programs/programModel.js` (dead duplicate).

## Data flow (target)

1. On load, `App.jsx` uses `onAuthStateChanged` (or the current user) to detect sign-in. When signed in, read the `pics/{uid}` doc to build the `session` PIC object (id, email, name, active). If the doc is missing or `active` is false, sign out.
2. Admin reads (listProjects, listTasks, listQuestions, listRegistrations, listVolunteers) use the Firestore client SDK directly, filtered by `projectId` where relevant, relying on Firestore rules to require an authenticated user.
3. Admin writes (saveProject/deleteProject/saveQuestion/deleteQuestion/saveTask/deleteTask) also use the client SDK, with rules requiring authentication.
4. PIC account management (createPic/updatePic/deletePic/reset-password) goes through a callable Cloud Function `picAdmin` using the Admin SDK, because only the Admin SDK can create/delete Auth users and toggle `disabled`.
5. Public actions (getPublicProject/submitRegistration/listPublicTasks/claimTask) are callable functions with public access (or direct Firestore reads for the public-read paths with open rules), keeping the volunteer site working.
6. `useResource` stays the read hook; its error branch maps Firebase errors (`auth/user-disabled`, `permission-denied`) to the existing "session expired" behavior by dispatching `amallink:unauthorized`.

## Task list

1. **Scaffold Firebase.** Add `firebase`, `firebase-admin`, `firebase-functions`, `firebase-tools` deps. Create `firebase.json` (emulators + functions), `.firebaserc`, `firestore.rules`, and `src/lib/firebase.js` (client init). Wire `.env.example` with `VITE_FIREBASE_*`.
2. **Auth swap in the client.** Replace `apiClient.js` token/session logic with Firebase Auth: `signInWithEmailAndPassword`, `signOut`, `onAuthStateChanged`. Update `App.jsx` to drop bootstrap and derive `session` from the `pics/{uid}` doc.
3. **LoginView.** Remove the bootstrap branch; keep the email/password login form and its validation.
4. **Repository rewrite.** Replace `sheetsRepository.js` with `firebaseRepository.js` exposing the same function names so feature views keep working with minimal changes (list/save/delete for projects, questions, tasks, registrations, volunteers; list/create/update/delete for pics via callable).
5. **Cloud Functions.** Implement `picAdmin` (create/update/delete/reset-password PIC via Admin SDK) and the four public volunteer functions (`getPublicProject`, `submitRegistration`, `listPublicTasks`, `claimTask`) against Firestore.
6. **Firestore rules.** Require auth for admin collections; allow only the public functions' narrow access (or open read on public-project fields). Keep admin writes off-limits to unauthenticated callers.
7. **PIC accounts view.** Point `PicsView` at the callable for create/update/delete/reset-password; keep the self-disable/self-delete guards client-side and server-side (Admin SDK must re-check `uid !== targetUid`).
8. **Delete dead code.** Remove `appsscript/`, `src/features/programs/programModel.js`, and the old `apiClient.js`/`sheetsRepository.js`.
9. **Tests.** Add Firebase Emulator tests for the Cloud Functions (auth + PIC management + public actions). Update `tests/app.clickthrough.cjs` (jsdom) to mock the Firebase client SDK and keep the click-through green. Update `tests/gate.cjs` if it asserts any removed data-layer strings.
10. **Docs.** Update `README.md` and `AGENTS.md` architecture rules (remove the `text/plain` CORS and `sheetsRepository` notes).

## Risks

- **Security rules are load-bearing.** Client SDK admin writes now depend on Firestore rules, not server-side `requireSession`. Rules must be written so an unauthenticated caller cannot read/write admin data, while the four public functions still work. Test rules in the emulator.
- **PIC management needs Admin SDK.** Without the callable, create/delete/reset-password/deactivate are impossible from the client. Keep the server-side self-guard (`uid !== targetUid` and "at least one PIC remains") as a hard check.
- **Public action surface.** `claimTask` currently has no per-email dedupe and `submitRegistration` dedupes only by email; these behaviors are carried over as-is (not fixed in this migration) to avoid scope creep.
- **Auth error mapping.** The existing `useResource` "session expired" event is triggered by an `ApiError` code `unauthorized`. Replace with Firebase auth error codes so sign-out on expiry still works.
- **Test coupling.** `tests/app.clickthrough.cjs` mocks a `fetch` backend; it must be rewritten to mock the Firebase SDK. `tests/gate.cjs` checks for `mode: 'cors'` / `text/plain` / `sessionStorage` in `apiClient.js`, which is being removed — those assertions must be updated or removed.

## Validation

- `firebase emulators:exec` runs the function tests green (auth + PIC + public actions).
- `npm test` green (updated jsdom clickthrough + gate).
- `npm run build` succeeds with no Apps Script references.
- Manual: sign in, sign out, add/delete/deactivate/reset a PIC, create/edit/delete a project, add/edit/delete/reorder tasks and questions, CSV export, registrations table/cards, and the four public actions via the emulator.

## Open questions (none blocking)

- Whether the public volunteer site should be re-pointed to the new Firestore functions in this repo or tracked separately. The admin repo only needs to keep the actions working and the shareable link intact.
