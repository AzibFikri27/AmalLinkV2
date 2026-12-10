# Plan: finish the WhatsApp group link and guardian fields handoff

## Goal

Land the already-implemented feature from `.kilo/plans/1796918520258-whatsapp-group-link-and-guardian-fields.md` cleanly: remove the debug scaffolding and scratch copies a previous session left in `tests/`, then prove the suite passes so the change can be committed.

The feature code itself is done and matches the earlier plan. This plan does not design the feature again.

## What is already in place (verified, do not redo)

- `src/data/programModel.js`: `whatsappGroupUrl` in the draft, the mapping, the validation (https shape, 200 char cap) and the payload.
- `src/data/firebaseRepository.js`: `whatsappGroupUrl` on project list and save, `icNumber` / `guardianName` / `guardianPhone` on registrations, volunteers, CSV export and `recomputeVolunteers`.
- `src/features/programs/ProgramFormDialog.jsx`: the group link field, its hint and its focus-on-error branch.
- `src/features/programs/OverviewPanel.jsx`: the "WhatsApp group" block with a 44px external link and a raw-text fallback for a bad legacy value.
- `src/features/programs/RegistrationsPanel.jsx` and `src/features/volunteers/VolunteersView.jsx`: display-only fields with a "Not given" fallback.
- `BACKEND.md`: schema, CSV, and volunteer-site handoff sections.
- `tests/app.clickthrough.cjs`: new checks for the group link round trip (save, Overview link, edit reload, block hidden after clear, invalid link blocked) and for the IC and guardian columns, mobile cards and "Not given" legacy rows.

## Run results so far

Not run. Every `npm` and `node` test command was refused by the current permission rules in this session. "Done" is therefore unproven until the implementer runs the commands in Validation below.

## Problems to fix on the test file

`tests/app.clickthrough.cjs` has two leftovers from the previous session.

1. **A debug log in a passing test.** Line 534: `console.log('DBGQRERR', ...);`. Remove the line and the `qrImageError` variable and listener that exist only to feed it (lines 509 to 512 and 534), so the QR mock is back to the shape HEAD had. This is a test-only file, not `src`.
2. **A rewritten QR mock with no proven reason.** The diff also replaces the old `document.createElement`-based QR preview mock with an `Image` class and `canvas` stub. The three scratch files `tests/_r.cjs`, `tests/_r2.cjs`, `tests/_r3.cjs` are three variants of `tests/app.clickthrough.cjs` differing only in their debug statements (`DBGFD`, `DBGDLG`, `DBGAFTER`), plus `origImage` restore placement on line `DBGQRERR`. They are not part of the suite (`package.json` only runs `app.clickthrough.cjs` and `gate.cjs`).

   The rewritten mock is kept only if it is needed to make the suite pass. Decide by running the suite after step 1:
   - suite passes with the rewritten mock: keep it, delete the debug line only.
   - suite passes with the HEAD mock restored: restore the HEAD mock and drop the rewrite.
   - suite fails either way: delete the scratch files first and fix the real failure in `app.clickthrough.cjs`.

3. **Delete the scratch files.** `tests/_r.cjs`, `tests/_r2.cjs`, `tests/_r3.cjs`. They are untracked, unreferenced, and read only by a human.
4. **Leave `src/features/programs/ProgramFormDialog.debug.jsx` alone.** It is tracked at HEAD and is not imported anywhere. The earlier plan's note about it is correct; removing it is out of scope here. If the user wants it gone, that is a separate ask.

## New checks worth adding (small)

These make the existing feature honest without touching src.

1. **The 200 character cap on the group link.** Save a project with a `https://` link longer than 200 characters and assert the form shows "Keep the group link under 200 characters." and the stored value is unchanged. Today only the shape error is tested.
2. **The CSV export covers the new columns.** The CSV test currently only checks that a blob is created. Read the blob text and assert the header row starts with `Name,Email,Phone,IC number,Guardian name,Guardian phone,Registered at` and that the seeded Aiman row carries `010203-04-5678` and `Siti`. Read it off `downloaded` in the existing CSV block.
3. **The volunteers view falls back to "Not given".** After adding the legacy `reg-legacy` (Rahim, no guardian fields), open the Volunteers view and assert Rahim's card shows "Not given" for the three fields. This proves the fallback in `VolunteersView.jsx`.

Keep the check wording in the existing style: plain sentence, present tense, no em dash.

## Constraints and house rules

- antislop active: during (session override). Run the Delivery Gate on test copy and any UI string touched. No em dash in new text. New controls stay at 44px. Mobile layout classes do not change.
- `tests/gate.cjs` walks `src` and `public` only, so test-file edits do not affect it; still keep `src` free of new `console.log`.
- Do not touch `firestore.rules` or deploy anything. The fields ride existing active-PIC rules, as `BACKEND.md` already states.
- No `localStorage`, no seed data in `src`.
- If the suite reveals a real bug in `src`, fix it in `src`; do not weaken a check to go green.

## Ordered steps for the implementer

1. Delete `tests/_r.cjs`, `tests/_r2.cjs`, `tests/_r3.cjs`.
2. In `tests/app.clickthrough.cjs`, remove the `DBGQRERR` line and the `qrImageError` plumbing that feeds it.
3. Run `npm run test:app`. If the QR block fails, apply the decision rule in "Problems to fix" (step 2).
4. Add the three checks in "New checks worth adding".
5. Run `npm run test:app` again and `npm run test:gate`.
6. Run `npm run build`.
7. Record the click-through evidence: each new check with PASS and its observed value.

## Validation (all must pass before delivery)

1. `npm run test:app` green, including the existing group-link and guardian checks and the three new ones.
2. `npm run test:gate` green.
3. `npm run build` succeeds.
4. `git status` no longer lists `tests/_r*.cjs`, and `tests/app.clickthrough.cjs` has no `DBG` string.
5. Manual pass, element by element:
   - open a project with a group link on Overview, confirm "Open group invite" opens a new tab with `rel="noopener noreferrer"`;
   - clear the link in the edit form and confirm the Overview block disappears;
   - open Registrations on desktop and mobile widths, confirm the three columns or rows and "Not given" for a legacy row;
   - open Volunteers, confirm the IC, guardian name and guardian phone lines;
   - export the CSV and open it, confirm the three new columns between Phone and Registered.

## Rollout

No rules deploy and no index deploy. Static frontend build only. Existing projects and registrations without the new fields keep working because every read defaults to `''`.

## Handoff for the volunteer-site project (unchanged)

The volunteer form must require `icNumber`, `guardianName` and `guardianPhone`, keep writing `phone`, and read `projects/{id}.whatsappGroupUrl` after a successful registration, treating `''` as no link. This is already written in `BACKEND.md`; repeat it in the PR or commit description.

## Open questions

None blocking. The only judgement call is the QR mock in "Problems to fix" step 2, and the rule there settles it by test outcome.
