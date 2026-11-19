# AmalLink PIC Admin (PWA)

An internal admin console for AmalLink coordinators (PICs). It manages projects, builds a registration form per project, tracks volunteer signups, posts tasks, and exports registration lists to CSV.

Data lives in **Firebase**: **Firebase Authentication** for PIC sign-in and **Firestore** for all records. Everything runs on the client SDK against Firestore security rules, so it works on the free Spark plan with no Cloud Functions. This app is a static Vite PWA and can be hosted on any free static host.

The public volunteer-facing website is a separate project; it reads the same Firestore data under its own rules.

## Stack

- React 18, Vite 6, Tailwind CSS 3
- Firebase Authentication (email/password) + Firestore as the source of truth
- Firestore security rules for access control; no Cloud Functions
- No localStorage data store. Auth state persists through Firebase Auth session persistence

## Features

- **Sign in**: email and password against Firebase Authentication. New coordinators create an account from the sign-in screen and start inactive; an existing coordinator activates them from the PIC accounts view. Reset-password uses Firebase's email link.
- **Dashboard**: the active project with its real task and registration counts, the projects waiting on the PIC, and the volunteers who have signed up.
- **Projects**: project list with status, registration count and task count. Selecting one opens tabs for Overview, Tasks, Form and Registrations.
  - Overview: venue, address, event date, budget, notes, progress, CSV export, edit and delete.
  - Tasks: post tasks, set status Open / In Progress / Done, see how many volunteers claimed each task, delete with confirmation.
  - Form: the registration form builder. Name, email and phone are always collected. Custom questions are added, edited, reordered and deleted.
  - Registrations: who registered, with one column per custom question. Reflows into cards on mobile.
- **Volunteers**: one row per person, filtered by project and searchable by name or email. The same email across projects stays one volunteer.

## Getting started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure Firebase

1. Create a Firebase project in the Firebase Console.
2. Enable **Authentication** with the Email/Password provider.
3. Create a **Firestore** database with the default `(default)` id (leave the database id blank).
4. From Project settings > General > Your apps, add a Web app and copy its config.
5. Deploy the security rules:

```bash
npx firebase deploy --only firestore:rules
```

6. Create the first PIC account: in Authentication > Users, add a user (email/password), then in Firestore create a `pics/{uid}` document with `{ "email": "you@example.com", "name": "Your Name", "active": true }`. Sign in, then activate other coordinators from the PIC accounts view.

### 3. Configure the frontend

Copy `.env.example` to `.env` and fill in the values:

```bash
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_PUBLIC_SITE_URL=
```

`VITE_PUBLIC_SITE_URL` is optional. When the volunteer site exists, the Form tab shows a shareable link per project.

### 4. Run

```bash
npm run dev
```

For production:

```bash
npm run build
```

## Architecture

- `src/lib/firebase.js` initializes the client SDK once (`app`, `auth`, `db`).
- `src/data/firebaseRepository.js` exposes one function per action and is the only module that touches the SDK. Feature components never call Firebase directly.
- Admin reads and writes (`projects`, `questions`, `tasks`, `registrations`, `volunteers`) go straight to Firestore; the rules require an active, authenticated PIC.
- PIC accounts are Firestore documents. New coordinators sign up through `createUserWithEmailAndPassword` and start inactive; an active PIC activates them with a Firestore `update` (rules block self-deactivate and any delete). Reset-password uses Firebase's built-in `sendPasswordResetEmail`.
- There are no Cloud Functions. PIC activation/deactivation and reset-password all work from the client SDK against `firestore.rules`.

For the staging backend contract, data model, security policies, and deployment details, see [BACKEND.md](BACKEND.md).

## PIC account model

- **Sign up**: a new coordinator chooses "Request access" on the sign-in screen, creates a Firebase Auth account, and their `pics/{uid}` doc is written with `active: false`.
- **Approve**: an active coordinator opens PIC accounts and clicks Activate, which writes `active: true` via Firestore (rules require the caller to be an active PIC and forbid self-deactivation).
- **Reset password**: the PIC accounts view emails a reset link (`sendPasswordResetEmail`).
- **Remove**: deactivate to revoke access. To permanently delete the Auth user, remove them in the Firebase Console and delete their `pics/{uid}` doc.

## Notes and limits

- Passwords are managed by Firebase Authentication; plaintext passwords are never stored.
- Sessions expire via Firebase Auth. The client uses `browserSessionPersistence`, so closing the tab signs the PIC out.
- Two PICs editing the same project at once means the last write wins.
- Deleting a project removes its questions, tasks and registrations, then recomputes the volunteer list.
- Custom answers are stored by question id, so renaming a question keeps the collected answers intact.
- A PIC cannot deactivate their own account, and deleting accounts is blocked by rules (use the Firebase Console to hard-delete a user).

## Tests

```bash
npm test
```

- `npm run test:app` renders the React app in jsdom against a mock Firebase SDK and clicks through sign-in, project creation, task posting, the form builder, registrations, CSV export, volunteers, PIC accounts and sign-out.
- `npm run test:functions` runs the Cloud Functions against the Firebase Emulator Suite (auth, Firestore and functions) to verify PIC management and the public actions.
- `npm run test:live` drives the real app in Chrome against a deployed backend. It needs `npm run dev` running and valid `.env` config.
- `npm run test:gate` checks the delivery gate: no em dashes in copy, WCAG AA contrast of the palette, 44px tap targets, mobile layout, the three-item navigation, the data layer, the service worker, and sized media.

## Project layout

```
src/lib/firebase.js        client SDK init (app, auth, db)
src/data/firebaseRepository.js  one function per action
src/data/programModel.js   shared field lists, status and date formatting
src/data/useResource.js    loading, error and data states for a backend read
src/features/auth          sign-in and sign-up (request access)
src/features/dashboard     overview of what needs the PIC's attention
src/features/programs      project list and the Overview, Tasks, Form, Registrations tabs
src/features/volunteers    global volunteer list
src/features/pics          PIC account management (activate/deactivate/reset)
src/components/ui.jsx      shared loading, empty, error, badge and progress pieces
src/components/Dialog.jsx  modal shell with focus trap and Escape to close
```
