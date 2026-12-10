# Plan: WhatsApp group link on projects, IC and waris fields in registrations

## Goal

1. Admin can save one optional WhatsApp group invite link per project, in Firestore, so the volunteer site can show it after a volunteer registers.
2. The shared registration schema carries three new volunteer fields that the volunteer form must require: `icNumber`, `guardianName` (nama waris), `guardianPhone` (no. telefon waris).
3. The admin console displays the new registration fields and the group link. The admin does not collect or edit them, because there is no admin-side registration form. Enforcement of "required" lives in the volunteer form, which is a separate project.

## Decisions already made (do not reopen)

- Group link: one optional URL per project, field name `whatsappGroupUrl`, saved like the payment QR. Blank is allowed.
- Registration field names: `icNumber`, `guardianName`, `guardianPhone`. Same camelCase as `volunteerEmail`, `volunteerName`, `phone`.
- Admin behaviour for the three fields: display only. Empty values render as "Not given". No editing, no validation, no missing-field badge.
- Admin shows the group link in the project form (editable field plus a URL-shape error) and as a "WhatsApp group" block on Overview with an external link.

## Out of scope

- Building the volunteer registration form and volunteer site. That project must make the three fields required on its own side.
- Firestore rules changes. `projects` and `registrations` already require an active PIC (`firestore.rules`). New fields are covered by the existing `write: if isActivePic()` rule, so no rules deploy.
- Copying the group link into each registration document. The volunteer site reads `projects/{id}.whatsappGroupUrl`.
- Backfill of existing data. Existing projects and registrations must keep working with the new fields absent.

## Files and changes

### 1. `src/data/programModel.js` (project link: draft, mapping, validation, payload)

- `emptyProgramDraft()`: add `whatsappGroupUrl: ''`.
- `programToDraft(program)`: add `whatsappGroupUrl: program.whatsappGroupUrl || ''`.
- `validateProgram(draft)`:
  - Trim the value. Ignore if empty.
  - Reject if longer than 200 characters, message: "Keep the group link under 200 characters."
  - Reject if it is not a valid URL. Accept `https` with a host that is `chat.whatsapp.com` or `wa.me`, and also allow any other `https` host so old or future invite domains are not blocked. Require the `https:` protocol. Error message: "Enter the full group invite link, starting with https://."
  - Regex idea: `/^https:\/\/[^\s]+\.[^\s]+$/i` for URL shape, then host check for the WhatsApp hint.
- `draftToProgramPayload(draft)`: include `whatsappGroupUrl` only when non-empty after trim, mirroring how `imageDataUrl` is only included when set.

### 2. `src/data/firebaseRepository.js` (project persistence and registration reads)

- `listProjects()`: add `whatsappGroupUrl: row.whatsappGroupUrl || ''` to the returned project object.
- `saveProject(payload)`: add `whatsappGroupUrl: (payload.whatsappGroupUrl || '').trim()` into the `row` always (empty string clears it, same as `venueAddress`). Keep the existing QR-clearing pattern untouched.
- `listRegistrations(projectId)`: add `icNumber: data.icNumber || ''`, `guardianName: data.guardianName || ''`, `guardianPhone: data.guardianPhone || ''` to each returned registration.
- `listVolunteers()`: carry `icNumber`, `guardianName`, `guardianPhone` on the per-email entry the same way `phone` is carried (first non-empty value wins): add the fields to the entry object, then `if (!entry.icNumber) entry.icNumber = r.icNumber || '';` and the same for the other two.
- `exportRegistrationsCsv(projectId)`: extend the fixed headers to `['Name', 'Email', 'Phone', 'IC number', 'Guardian name', 'Guardian phone', 'Registered at']` and add the three values to each row before the custom-question answers.
- `recomputeVolunteers()`: add the three fields to the `volunteers/{email}` document so the derived collection stays consistent with `listVolunteers`. First non-empty `icNumber`, `guardianName`, `guardianPhone` per email, same as `phone`.

### 3. `src/features/programs/ProgramFormDialog.jsx` (the admin field)

- Add a field block, after the Notes textarea and before the payment section, using the existing `inputClass`, `fieldError` and `describedBy` helpers:
  - Label: "WhatsApp group invite" with "(optional)" in the muted span used by other optional fields.
  - `id="program-whatsapp-group"`, `name="whatsappGroupUrl"`, `type="url"`, `inputMode="url"`, `maxLength={200}`, `placeholder="https://chat.whatsapp.com/..."`.
  - Hint: "Volunteers see this link on the volunteer site after they register. Leave it empty if the group is not ready."
  - Keep `aria-invalid` and `aria-describedby` wired exactly like the other inputs.
- No new state. The existing `update()` and error-clearing behaviour already covers it.

### 4. `src/features/programs/OverviewPanel.jsx` (the admin display)

- Add a "WhatsApp group" section below the notes and above the payment block, conditional on `project.whatsappGroupUrl`:
  - Heading styled like the payment heading (`text-sm font-semibold text-gray-900`, with a `pt-4 border-t` wrapper only if the layout needs separation).
  - `<a href={project.whatsappGroupUrl} target="_blank" rel="noopener noreferrer">` with a `MessageCircle` icon from `lucide-react` (`aria-hidden="true"`) and the text "Open group invite". Min height `min-h-[44px]` so the tap target passes the gate.
  - A short line: "Shown to volunteers on the volunteer site once they register." Wording must avoid em dashes.
  - If the value is not a URL, do not render the anchor. Render the raw text so a bad legacy value is still visible, since the admin cannot fix it from Overview.

### 5. `src/features/programs/RegistrationsPanel.jsx` (display only)

- Desktop table: add columns after Phone and before Registered: `IC number`, `Guardian`, `Guardian phone` (keep header cells at the existing `text-[11px] font-bold` style). Each cell shows `row.icNumber || 'Not given'`, `row.guardianName || 'Not given'`, `row.guardianPhone || 'Not given'`.
- Mobile card: add three label/value rows (`IC number`, `Guardian`, `Guardian phone`) under the phone line, each with "Not given" fallback.
- The table already scrolls horizontally on desktop (`overflow-x-auto`). Extra columns are acceptable, but confirm the six-column plus custom-question layout does not break at `lg` (1024px). If it gets tight, keep the new columns and let the horizontal scroll do its job.
- Custom-question columns stay as they are.

### 6. `src/features/volunteers/VolunteersView.jsx` (display only)

- Add IC number and guardian lines under the existing phone line, each only when present (`volunteer.icNumber` etc.), plus a "Not given" fallback only if you decide the line must always show. Recommendation: show them with the same fallback style as phone, so a coordinator sees the gap.

### 7. `tests/app.clickthrough.cjs` (keep the click-through honest)

- The seeded registration at reg-1 gets `icNumber: '010203-04-5678'`, `guardianName: 'Siti'`, `guardianPhone: '013-000 0000'`.
- Add checks after the registrations tab render:
  - The IC number is shown in both the desktop table markup path and the mobile card (match the existing approach of querying `ul.lg\\:hidden` for mobile).
  - The guardian name and guardian phone are shown.
- Add a legacy registration without the three fields (e.g. `reg-legacy`) and check that "Not given" appears for it, so the empty-field path is covered.
- After saving the project with a group link (extend the "Payment QR on a project" flow or add a small block after it):
  - Set `#program-whatsapp-group` to `https://chat.whatsapp.com/abc123`, submit, and check `store.projects[0].whatsappGroupUrl === 'https://chat.whatsapp.com/abc123'`.
  - Check the Overview shows the "WhatsApp group" block and an `a[href="https://chat.whatsapp.com/abc123"]` with `rel="noopener noreferrer"`.
  - Submit an invalid value (`not a url`), check the inline error "Enter the full group invite link, starting with https://." appears and the stored value is unchanged.
- No `console.log` may be added to `src`. The demo debug file `ProgramFormDialog.debug.jsx` is unused and should stay untouched; a `console.log` added there would fail the gate's no-`localStorage`/copy checks only if it reaches the build, so leave it alone.

### 8. `BACKEND.md` (schema documentation)

- `projects/{projectId}` table: add `whatsappGroupUrl` | string | Optional invite link (`https://chat.whatsapp.com/...`), publicly readable with the project, shown by the volunteer site after registration.
- `registrations/{registrationId}` table: add `icNumber` | string | Volunteer IC number, required by the volunteer form (display only in admin); `guardianName` | string | Guardian (waris) name, required by the volunteer form; `guardianPhone` | string | Guardian phone, required by the volunteer form.
- Note that older registration documents may lack these fields, and the admin renders "Not given".
- Update the CSV export section: "exports Name, Email, Phone, IC number, Guardian name, Guardian phone, Registered at, and one column per custom question".
- `volunteers/{email}` table: add the three new fields.
- State the handoff explicitly: the volunteer site's form must require `icNumber`, `guardianName`, `guardianPhone`, and must read `projects/{id}.whatsappGroupUrl` to show the group link after a successful registration.

### 9. `AGENTS.md` (one line, only if the user wants the convention recorded)

- Optional: note that the volunteer form makes IC and waris fields required. Skip unless asked.

## Failure modes and edge cases to handle

- Project saved without a link: no group field in payload, Overview shows nothing, volunteer site shows nothing. Must not throw.
- Link cleared on edit: `saveProject` writes `whatsappGroupUrl: ''`, Overview hides the block. Confirm the volunteer site treats an empty string as "no link".
- Link with trailing spaces or without `https://`: rejected in the form with the inline error, nothing written.
- Link longer than 200 characters: rejected with the length error.
- Legacy project document with no `whatsappGroupUrl`: `listProjects` defaults to `''`, Overview renders nothing.
- Legacy registration with no IC or waris: `listRegistrations` defaults each to `''`, panels show "Not given", CSV writes empty strings.
- Two registrations for the same volunteer email, one with an IC and one without: `listVolunteers` and `recomputeVolunteers` keep the first non-empty value, so the volunteer row still shows the IC.
- URL that is not a WhatsApp domain but is still `https`: allowed by the form, so a different invite provider will not be blocked. Document this leniency in the hint if needed, or tighten the host check later.

## Validation (must all pass before delivery)

1. `npm run test:app` passes with the new checks (IC and waris shown, "Not given" for legacy, group link saved, invalid link blocked with the message, Overview link present).
2. `npm run test:gate` passes: no em dash in new copy, every new `<button>`/`<a>` reaches 44px (`min-h-[44px]` on "Open group invite"), no `<img>` without width and height, registrations table keeps `hidden lg:block` and mobile cards keep `lg:hidden space-y-2`.
3. `npm run build` succeeds.
4. Manual click-through, recorded element by element: open a project, edit, type a valid link and save, confirm the Overview link opens in a new tab; clear the link and confirm the block disappears; open Registrations and confirm the three columns show for a seeded row and "Not given" for a legacy row; open a mobile viewport and confirm the cards and the 44px targets; check the Volunteers view shows the IC and guardian lines.
5. Firestore rules deploy is not required, because `projects` and `registrations` are already PIC-guarded. Say this explicitly in the handoff so nobody deploys unnecessarily.

## Handoff note for the volunteer-site project

This repo cannot enforce the three required fields, because it never creates registrations. The volunteer form in the separate project must:

- mark `icNumber`, `guardianName`, `guardianPhone` as required, and write them into `registrations/{id}`;
- read `projects/{id}.whatsappGroupUrl` and show the invite link (as an external link with `rel="noopener noreferrer"`) after a successful registration, including for existing projects where it is empty;
- keep writing `phone` as before, because the admin's existing phone column depends on it.
