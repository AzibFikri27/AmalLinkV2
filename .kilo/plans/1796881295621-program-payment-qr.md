# Program payment QR code

## Goal
Allow an admin PIC to mark a program as payment-required, upload its payment QR and instructions, and show those details to volunteers on the public registration page. Do not implement volunteer proof-of-payment upload or any payment verification workflow.

## Decisions
- Public audience: volunteers visiting `AmalLinkCDA`.
- Payment fields on the existing Firestore `projects/{id}` document: `paymentRequired` (boolean), `paymentQrDataUrl` (optional JPEG data URL), and `paymentInstructions` (optional text, max 300 characters).
- Admin uploads QR; QR is shown in admin Overview and in the public registration form before submit.
- Payment section is conditional on `paymentRequired`; no checkbox, proof attachment, or payment confirmation.
- QR accepts JPEG/PNG/WebP input and converts to JPEG; max dimension 800px and output maximum 200KB. Validate decoded image and output size. Preserve square QR geometry with contain-style previews. Do not alter the existing cover-image processing.
- Existing public Firestore rules already allow unauthenticated project reads and active-PIC writes; no rules change is needed.
- Keep legacy projects valid: absent fields mean payment is not required.

## Implementation steps
1. **Admin data model and repository (`AmalLinkPWA`)**
   - Extend `emptyProgramDraft`, `programToDraft`, and `draftToProgramPayload` in `src/data/programModel.js` to carry the three payment fields.
   - Extend `listProjects` and `saveProject` in `src/data/firebaseRepository.js` to map/persist them. Preserve update semantics: disabling payment removes/clears QR and instructions rather than leaving stale public data; editing unrelated fields on legacy docs must not erase existing values.
   - Add QR-specific image processing in `src/data/imageResize.js` (or a separate helper) without changing cover resize behavior. Check actual encoded data URL size after conversion; reject if over 200KB and report a useful message.
2. **Admin authoring and review**
   - In `ProgramFormDialog.jsx`, add a labelled payment-required checkbox. When enabled, reveal QR upload, preview, remove action, and optional payment instructions textarea. Require a QR when payment is enabled; block submission while processing and show validation/errors accessibly. When disabled, clear QR/instructions in the draft and saved payload.
   - In `OverviewPanel.jsx`, display the stored QR and instructions when enabled. Keep image intrinsic dimensions and `object-contain`; omit section for non-payment programs. This lets PIC verify the saved QR without reopening Edit.
3. **Public data and registration UI (`AmalLinkCDA`)**
   - Extend `src/types/program.ts` with optional payment fields and map them in `src/services/programService.ts`.
   - In `src/pages/RegisterPage.tsx`, render an accessible payment section inside the form after custom questions and before submit, only when payment is required. Show QR and instructions; no file input or payment-status assertion. Ensure image dimensions/aspect are reserved and QR stays sharp/contained on mobile.
4. **Regression coverage and model notes**
   - Extend the admin click-through test to create a payment-required project and verify persisted payment fields, admin Overview preview, editing/removal behavior, and legacy project behavior. Mock image decoding/resizing as needed.
   - Add/update the public project's existing test coverage if present; otherwise validate the relevant mapping and registration UI by build and code-level checks.
   - Update `BACKEND.md` project schema with the payment fields, their optionality, and the public visibility implication. Do not update unrelated docs or rules.

## Risks and edge cases
- Firestore document maximum is 1 MiB. A QR capped at 200KB plus the project's other fields should remain within the limit; validate exact data URL size before save.
- Public `projects` reads mean these payment fields are publicly readable. Store only the QR image and public payment instructions, never account credentials or PIC-only information.
- Existing project documents have no payment fields. Treat missing `paymentRequired` as false and do not break edit/save.
- Removing or disabling payment must not leave a stale QR or instructions visible publicly.
- Resizing can reduce QR scan reliability. Use high-quality resampling, avoid aggressive lossy quality, and inspect a representative output at mobile dimensions; if 200KB cannot be met while remaining legible, show a clear error rather than silently damaging the QR.
- Upload is not payment confirmation. The UI must not claim payment was received or verified.

## Validation
- Admin project create/edit with payment disabled; verify no payment UI on Overview/public form.
- Enable payment, upload valid QR, enter instructions; verify save and round-trip through admin repository and Overview, and public service mapping/rendering.
- Reject non-image, corrupt image, and over-200KB processed output; verify clear error and no save. Verify remove and disabling payment clears stored fields.
- Check legacy project load/edit without payment fields.
- Run `npm test` in AmalLinkPWA, including delivery gate, and `npm run build` in AmalLinkCDA.
- Manually inspect public registration page at phone and desktop widths, check QR is scannable/contained, payment section is before submit, keyboard form flow and no console errors. Do not deploy Firebase rules; no rules change is planned.
