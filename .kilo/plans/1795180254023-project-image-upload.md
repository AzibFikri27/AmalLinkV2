# Project image upload (base64 in Firestore)

Add one optional cover image per project. Coordinators upload it in the
New/Edit project dialog; the image is resized client-side and stored as a
base64 data URL directly in the project document, so the volunteer-facing site
can render it without an empty-looking detail page.

## Decision summary

- Storage: base64 data URL in the `projects/{id}` document. No Firebase Cloud
  Storage, no Cloud Functions, no new SDK. Fits the zero-cost Spark plan.
- One image per project.
- Upload UI lives in `ProgramFormDialog` (New/Edit project).
- Image is optional. A project with no image renders exactly as today.

## Scope notes

This repository is the PIC admin PWA only. The volunteer-facing website is a
separate project that reads the same Firestore collections. Storing the image
on the project document is what lets that site render it; we do not touch the
volunteer site here. The field we add is the contract the volunteer site reads.

## Data model change

`projects/{id}` gains one optional field:

- `imageDataUrl` (string, optional): a JPEG data URL, e.g.
  `data:image/jpeg;base64,...`. Absent when the project has no image.

Preservation on edit: `saveProject` writes the whole row with `setDoc`
(overwrite, not merge). To avoid dropping the image when a coordinator edits a
project without touching the image field, the value must round-trip through the
draft untouched: `programToDraft` copies `imageDataUrl` into the draft, and
`draftToProgramPayload` writes it back. An edit that changes only the title must
therefore re-save the same `imageDataUrl`, never `''`.

Constraints enforced at write time:

- Max image dimension 1280px on the longest side (client-side resize before
  save). Keeps the stored string small and safely under the Firestore 1 MB
  document limit.
- JPEG re-encode at quality ~0.8.
- Remove the field (write nothing, or empty) when the user clears the image.

## File-by-file changes

### 1. `src/data/programModel.js`

- Add `imageDataUrl` to `emptyProgramDraft()` (value `''`).
- Add `imageDataUrl` to `programToDraft(program)` (value
  `program.imageDataUrl || ''`).
- Add `imageDataUrl` to `draftToProgramPayload(draft)`: only include a truthy
  value so clearing the image omits the field. Use a trimmed non-empty string;
  otherwise omit.

Do not add validation on length/size in `validateProgram`. Resize caps size at
the source; a malformed data URL is the only failure we surface at the UI.

### 2. `src/data/firebaseRepository.js`

- In `saveProject(payload)`, persist `imageDataUrl` into the row when
  `payload.imageDataUrl` is a non-empty string, otherwise omit the key. Return
  `imageDataUrl` in the saved `program`.
- In `listProjects()`, add `imageDataUrl: row.imageDataUrl || ''` to the
  returned project object so the admin list and any future admin preview can
  read it.

No other repository changes. No `deleteDoc`/cleanup needed because the image is
stored inline on the project document and disappears with it.

### 3. `src/features/programs/ProgramFormDialog.jsx`

Add an image field above Notes, with:

- A file input (`<input type="file" accept="image/jpeg,image/png,image/webp">`)
  styled to match the existing fields. Use a real `<label>` and native input.
- A client-side resize helper (local function in the file, or a small
  `src/data/imageResize.js` module): read the file via `FileReader`, draw to a
  `<canvas>` at max 1280px longest side, export `toDataURL('image/jpeg', 0.8)`.
- A preview thumbnail when `draft.imageDataUrl` is set, with a Remove/clear
  control.
- A visible validation/error state for an unreadable or unsupported file.

Behavior:

- Selecting a file resizes and sets `draft.imageDataUrl`.
- Clearing removes `draft.imageDataUrl`.
- Existing image (edit mode) loads into the preview via `programToDraft`.

Resize isolation: put the resize logic in a small module
(`src/data/imageResize.js`) that imports only browser globals (`FileReader`,
`Image`, `canvas`, `URL.createObjectURL`) and is called only inside the
file-change handler, never at render or module load. `tests/app.clickthrough.cjs`
runs in jsdom, which has no `FileReader`/`canvas`/`toDataURL`; because the
handler is never triggered in the existing flow, the test stays green. Do not
add the resize call to any render path.

Design notes (antislop): reuse the existing field pattern (label + input +
error text), burgundy accent, `min-h-[44px]` tap targets, `rounded-lg` not
pill. The preview is a real `<img>` and MUST carry `width` and `height`
attributes to satisfy `tests/gate.cjs` R-40 media check. Use a fixed preview
size (e.g. 320 x 180) with `object-cover` and `alt` describing the image.

### 4. `src/features/programs/OverviewPanel.jsx`

Show the image in the Overview tab when `project.imageDataUrl` is present:
a full-width `<img>` with `width`/`height` (or `aspect-ratio`), `object-cover`,
and a meaningful `alt` (e.g. "Cover image for {title}"). Absent image renders
nothing, keeping current layout. This gives the coordinator a preview of what
the volunteer site will show.

### 5. `src/features/programs/index.jsx`

- The project list item and detail header do not need the image, but the
  detail section passes `selected` to `OverviewPanel` already, so no change
  required beyond the OverviewPanel edit. Confirm `selected` already carries
  `imageDataUrl` from `listProjects`.

## Volunteer site contract (documentation only)

The volunteer-facing site reads `projects/{id}.imageDataUrl`. When present it
is a JPEG data URL renderable directly in an `<img src>`. Document this in
`BACKEND.md` under the `projects` collection table (add an `imageDataUrl` row).

## Validation plan

- `npm run build` succeeds.
- `npm test` (jsdom click-through + gate) passes. The gate's `no img without
  width and height` check must stay green for the new preview thumbnails.
- The click-through test submits the project form with only title + venue set
  and expects success; the image field MUST stay optional with no empty-state
  validation, so the existing `querySelector('form')` submit path keeps passing.
  The new file input renders but is not exercised by the test (jsdom lacks
  `FileReader`/`canvas`).
- Manual click-through: create a project with an image, confirm it saves and
  renders in Overview; edit to change the image; clear the image and confirm
  the field is removed and Overview no longer renders it; confirm a project
  with no image still saves and renders as before.
- Confirm an exported/large image is resized down so the saved string stays
  well under the Firestore document limit.

## Risks

- Firestore 1 MB document limit: mitigated by the 1280px + JPEG 0.8 resize.
  Still document the cap in the UI (help text) so coordinators do not expect
  high-resolution uploads.
- Data URL doubles storage cost vs. a reference URL, but there is no extra
  infra and images are small after resize.
- The volunteer site must be updated separately to render `imageDataUrl`; this
  repo only produces the field.

## Open questions (defaults chosen, flag if different)

- Exact max dimension (1280px) and JPEG quality (0.8) are defaults; adjust if a
  different ceiling is wanted.
