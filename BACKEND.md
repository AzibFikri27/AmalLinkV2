# Backend Documentation

AmalLink PWA uses Firebase as its backend. The browser calls Firebase Authentication and Firestore directly through `src/data/firebaseRepository.js`; the application has no REST API or Cloud Functions.

## Services

| Service | Purpose |
| --- | --- |
| Firebase Authentication | Email/password sign-in, account creation, sign-out, and password-reset email |
| Cloud Firestore | Projects, custom questions, tasks, registrations, volunteers, and PIC account records |
| Firestore Security Rules | Authentication and authorization for every collection |

The public volunteer-facing website is a separate project. It reads or writes the shared Firestore collections under that project's own security rules. This repository is the PIC admin PWA.

## Configuration

Copy `.env.example` to `.env` and configure these values from Firebase Console > Project settings > General > Your apps:

```text
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_PUBLIC_SITE_URL=
```

`VITE_PUBLIC_SITE_URL` is optional and is used to build public registration links. `src/lib/firebase.js` initializes the Firebase app and browser-session authentication once.

## Enable Firebase

1. Create a Firebase project.
2. Enable Authentication with the Email/Password provider.
3. Create the default Firestore database.
4. Register a Web app and copy its configuration.
5. Deploy the security rules:

```bash
npx firebase deploy --only firestore:rules
```

6. Create the first PIC account in Authentication, then create `pics/{uid}` in Firestore:

```json
{
  "email": "pic@example.com",
  "name": "PIC Name",
  "active": true
}
```

Use the Auth user's UID as the document ID.

## Authentication model

### Sign in

`login({ email, password })` signs in with Firebase Authentication, then reads `pics/{uid}`. The account is accepted only when the document exists and `active` is `true`.

### Request access

`signup({ email, name, password })`:

- creates a Firebase Authentication user;
- creates `pics/{uid}` with `active: false`;
- signs the user out.

An inactive account cannot access admin collections.

### Active PIC actions

An active PIC can:

- list PIC documents;
- rename or activate/deactivate another PIC;
- reset another PIC's password by sending Firebase's password-reset email;
- manage projects and their related records.

A PIC cannot deactivate themselves or delete PIC documents. Permanent Auth-user deletion must be done in Firebase Console.

## Firestore collections

### `pics/{uid}`

| Field | Type | Description |
| --- | --- | --- |
| `email` | string | Lowercase PIC email |
| `name` | string | Display name |
| `active` | boolean | Whether admin access is allowed |
| `createdAt` | ISO string | Created on initial self-signup |

Document ID must equal the Firebase Authentication UID.

### `projects/{projectId}`

| Field | Type | Description |
| --- | --- | --- |
| `title` | string | Project title |
| `venueName` | string | Venue name |
| `venueAddress` | string | Venue address |
| `eventDate` | string | Event date |
| `status` | string | Project status, commonly Draft, Open, or Closed |
| `notes` | string | Internal notes |
| `imageDataUrl` | string | Optional JPEG data URL (base64), resized client-side to max 1280px; absent when the project has no cover image |
| `paymentRequired` | boolean | Optional; absent or `false` means payment is not required |
| `paymentQrDataUrl` | string | Optional JPEG data URL (base64), at most 800px and 200KB; publicly readable with the project when payment is required |
| `paymentInstructions` | string | Optional public instructions, maximum 300 characters; visible on the volunteer registration form when payment is required |
| `whatsappGroupUrl` | string | Optional WhatsApp group invite link, stored as `''` when not set; publicly readable with the project and shown by the volunteer site after registration |
| `createdAt` | ISO string | Creation time |
| `updatedAt` | ISO string | Last update time |

`listProjects()` also calculates `taskCount` and `registrationCount`.

The payment fields are written by the PIC admin PWA and read by the public volunteer site. Existing project documents without them stay valid: a missing `paymentRequired` means payment is not required. Turning payment off clears `paymentRequired`, `paymentQrDataUrl` and `paymentInstructions`; enabling it requires a QR.

Public `projects` reads mean the QR image and instructions are visible to anyone who opens the project. Store only the payment QR code and instructions volunteers may see, never account credentials or PIC-only information. The registration form shows them for reference and does not collect or confirm payments.

`whatsappGroupUrl` is optional. The admin accepts an `https` link (for example `https://chat.whatsapp.com/...`), keeps it under 200 characters, and writes an empty string when it is cleared, so a project document always carries the field after a save. Legacy documents without it are read as `''`. The volunteer site should treat `''` as "no link yet".

### `questions/{questionId}`

| Field | Type | Description |
| --- | --- | --- |
| `projectId` | string | Related project ID |
| `label` | string | Question text |
| `type` | string | Field type, normally `text` or `select` |
| `required` | boolean | Whether a response is required |
| `options` | string | Options for select fields |
| `order` | number | Display order |

The required compound index is configured in `firestore.indexes.json`.

### `tasks/{taskId}`

| Field | Type | Description |
| --- | --- | --- |
| `projectId` | string | Related project ID |
| `title` | string | Task title |
| `details` | string | Task details |
| `claimCount` | number | Number of volunteers who claimed the task |
| `createdAt` | ISO string | Creation time |
| `updatedAt` | ISO string | Last update time |

### `registrations/{registrationId}`

| Field | Type | Description |
| --- | --- | --- |
| `projectId` | string | Related project ID |
| `volunteerEmail` | string | Volunteer email |
| `volunteerName` | string | Volunteer name |
| `phone` | string | Volunteer phone |
| `icNumber` | string | Volunteer IC number; required by the volunteer form, display only in the admin |
| `guardianName` | string | Guardian (waris) name; required by the volunteer form, display only in the admin |
| `guardianPhone` | string | Guardian phone; required by the volunteer form, display only in the admin |
| `answers` | map | Custom answers keyed by question ID |
| `registeredAt` | ISO string | Registration time |

Custom answers are keyed by question ID, not question label, so renaming a question preserves existing answers.

Older registration documents may lack `icNumber`, `guardianName` and `guardianPhone`. The admin reads each as an empty string and renders "Not given" rather than failing.

### `volunteers/{email}`

| Field | Type | Description |
| --- | --- | --- |
| `email` | string | Lowercase volunteer email; also the document ID |
| `name` | string | Volunteer name |
| `phone` | string | Volunteer phone |
| `icNumber` | string | First non-empty IC number across the volunteer's registrations |
| `guardianName` | string | First non-empty guardian name across the volunteer's registrations |
| `guardianPhone` | string | First non-empty guardian phone across the volunteer's registrations |
| `firstRegisteredAt` | ISO string | Earliest registration |
| `lastRegisteredAt` | ISO string | Latest registration |
| `projectIds` | string[] | Projects the volunteer joined |

Deleting a project deletes its related questions, tasks, and registrations, then recomputes the volunteer collection.

## Security rules

The rules in `firestore.rules` implement these policies:

- Admin collections (`projects`, `questions`, `tasks`, `registrations`, `volunteers`) require an authenticated, active PIC.
- A signed-in user can read PIC records.
- A user can create only `pics/{uid}` for their own UID.
- A self-created PIC record must have `active: false`.
- The PIC email must match the Authentication token email.
- An active PIC can update another PIC's `name` or `active` fields.
- A PIC cannot update themselves or delete PIC records.
- Project and registration operations do not use custom Cloud Functions; authorization is enforced by Firestore rules.

Security must be enforced in Firestore rules. Hiding a navigation item or component does not protect data.

## Repository actions

`src/data/firebaseRepository.js` is the only module that directly imports the Firebase SDK. Feature components call these exported actions:

| Area | Actions |
| --- | --- |
| Auth | `login`, `signup`, `logout`, `fetchMe`, `subscribeToAuth` |
| PICs | `listPics`, `updatePic`, `resetPicPassword` |
| Projects | `listProjects`, `saveProject`, `deleteProject` |
| Questions | `listQuestions`, `saveQuestion`, `deleteQuestion` |
| Tasks | `listTasks`, `saveTask`, `deleteTask` |
| Registrations | `listRegistrations`, `exportRegistrationsCsv` |
| Volunteers | `listVolunteers` |

Returns are plain JavaScript objects and arrays. Errors are normalized to `ApiError` with a `code`, a user-facing `message`, and an `isUnauthorized` property for session expiration.

Notable error codes include:

- `bad_credentials`
- `account_disabled`
- `duplicate_email`
- `invalid_input`
- `unauthorized`
- `not_found`
- `server`

## CSV export

`exportRegistrationsCsv(projectId)` exports Name, Email, Phone, IC number, Guardian name, Guardian phone, Registered at, and one column per custom question. Output is a CSV string plus a generated filename:

```text
{slug}-registrations-{YYYY-MM-DD}.csv
```

CSV values containing commas, quotes, line breaks, or carriage returns are quoted and escaped.

## Volunteer site handoff

The admin PWA never creates registrations, so it cannot enforce required fields. The public volunteer form, in the separate project, must:

- require `icNumber`, `guardianName` and `guardianPhone`, and write them into `registrations/{id}`;
- keep writing `phone`, which the admin phone column still shows;
- read `projects/{id}.whatsappGroupUrl` after a successful registration and show it as an external link (`rel="noopener noreferrer"`), treating an empty string as no link.

These fields need no rules change. `projects` and `registrations` are already guarded by `isActivePic()`, so adding fields does not require a Firestore rules deploy.

## Local development

Start the frontend:

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
```

Firebase Emulator Suite can be started with configuration from `firebase.json`:

```bash
npx firebase emulators:start
```

The emulator ports are:

- Authentication: `9099`
- Firestore: `8080`
- Emulator UI: `4000`

Staging test commands:

```bash
npm run test:app
npm run test:gate
npm test
npm run test:live
```

`test:live` requires a running frontend and valid Firebase environment variables.

## Deployment

The PWA can be built and hosted on a static host:

```bash
npm run build
npx firebase deploy --only firestore:rules
npx firebase deploy --only firestore:indexes
```

Deploying rules and indexes is separate from deploying the static frontend. Firestore rules and indexes should be reviewed and deployed to each Firebase environment (staging or production) configured in that environment.
