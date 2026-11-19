# Phone View Redesign

## Goal and boundaries

Redesign every authenticated and unauthenticated phone view so PIC work is faster to scan, easier to operate with one thumb, and free of oversized chrome or long stacked detail. Keep all English copy, AmalLink burgundy/green/cream branding, the existing logo, Lucide icons, Inter/Fraunces typography, Firebase repository calls, CRUD behavior and desktop composition unchanged.

Reading this as: an internal PIC work console for coordinators using phones, in a calm civic-service visual language, dial ENERGY 1 / RHYTHM 1 / MOTION 1. Use burgundy only for primary actions and active navigation, green for progress and secondary project actions, cream/sand for surfaces, borders for grouping, and shadow only for overlays. Main text stays 14-16px; supporting text should normally be at least 12px. Motion is limited to short interaction feedback and respects reduced motion.

No new backend, URL router, dark theme, assets, invented data, feature additions, or Firestore changes. Native browser Back routing is out of scope; in-app Back buttons remain explicit.

## Implementation

1. **Build the compact phone shell in `src/App.jsx`.**
   - Replace the large centered mobile logo plus separate account row with one compact sticky header: small existing AmalLink mark/name, current section title, and a clearly labelled Account button.
   - Keep exactly three bottom-nav destinations: Dashboard, Projects and Volunteers. Give active state text plus icon treatment, not color alone.
   - Add a mobile Account bottom sheet, reusing the shared dialog focus behavior where practical. Show signed-in name/email and working actions for PIC accounts, Install App when applicable, and Sign out. Close via explicit Close, Escape and backdrop; trap and restore focus; include safe-area spacing.
   - Preserve the existing desktop sidebar and header below the existing `lg` boundary. Remove the old mobile back workaround once Account navigation provides a clear Back action.
   - Reserve fixed bottom-nav height in main padding and use safe-area insets so the final form action or list row is reachable. Keep the header compact and avoid overlapping long titles.

2. **Refine Login and shared states/dialogs.**
   - In `LoginView.jsx`, keep the current logo but use a phone-first single-column form with more readable labels/body text, 16px form inputs to avoid iOS zoom, full-width actions and safe keyboard scrolling. Keep login/signup validation and messages intact.
   - In `Dialog.jsx` and `InstallModal.jsx`, constrain dialogs to the dynamic viewport with internal scrolling, safe-area padding, full-width 44px actions and visible focus. Do not let long forms or the on-screen keyboard hide the active field/actions. Keep Escape, focus trap and focus return.
   - In `components/ui.jsx`, make loading, empty and error blocks consistent with the compact card language; retain descriptive text and retry/actions.

3. **Make Dashboard task-focused rather than card-heavy.**
   - In `DashboardView.jsx`, use a clear mobile page heading and one dominant active-project summary.
   - Put status, venue/date, task progress and registration count in a scannable hierarchy. Avoid squeezing several metadata values into tiny inline text; use a two-column definition grid only when values fit, otherwise stack.
   - Present Needs attention as compact actionable rows and recent volunteers as concise rows. Keep all values sourced from Firestore and preserve loading/error/empty handling.

4. **Split phone Projects into list and detail screens in `features/programs/index.jsx`.**
   - On phone, show the project list with a prominent New project action. Project cards show title, venue, status and the real registration/task counts; whole-card selection remains a native button with at least 44px height.
   - Selecting a project opens a detail-only phone screen with Back to projects, title, venue and status. Do not render the entire list above the detail. Desktop retains list plus detail side by side.
   - Keep Overview, Tasks, Form and Registrations as real tabs. Use an evenly fitted two-row mobile tab grid if four labels do not fit without horizontal scrolling; retain roles, selected state and keyboard operation. Reset scroll to the top when entering project detail and preserve selected project/tab behavior during saves and reloads.
   - If an invalid selected ID remains after deletion/reload, show the honest selection/empty state and provide a working route back to the list.

5. **Reformat each project panel for thumb use.**
   - `OverviewPanel.jsx`: stack long labels/values cleanly, show progress prominently, and order actions Edit project, Export CSV, then destructive Delete with clear separation. Keep all current actions and errors.
   - `TasksPanel.jsx`: use compact cards with title/status first and progressively disclosed long details; put status selection and Delete on separated full-width or wrapping 44px controls. Preserve add, status update and delete confirmation.
   - `FormBuilderPanel.jsx`: show base questions compactly, make question metadata wrap, group reorder/edit/delete controls without collisions, and make Copy link a 44px action with visible copied/error feedback rather than silent success/failure. Preserve sharing configuration behavior.
   - `RegistrationsPanel.jsx`: each mobile row initially shows name, phone, email and registered date. Add an inline View details/Hide details disclosure for custom answers with `aria-expanded` and `aria-controls`, allowing multiple rows to remain open. Keep CSV export and desktop table unchanged in behavior.

6. **Refine Volunteers and PIC accounts.**
   - `VolunteersView.jsx`: stack search/filter at phone widths with visible labels, 16px inputs and full-width controls. Make person cards scan name/contact/project count first; project links wrap without truncating access or overflowing. Keep filtered-empty distinct from no-data empty.
   - `PicsView.jsx`: use readable identity/status rows and full-width or two-column 44px actions that never collide. Preserve self-deactivation lock, reset confirmation, notices and errors.

7. **Update interaction coverage.**
   - Extend `tests/app.clickthrough.cjs` for the Account sheet, list-to-detail Back flow, registration disclosure, copy-link feedback, sign-out and existing CRUD paths.
   - Update the stale selectors/expectations in `tests/live.cjs` that target the removed mobile account bar. Add real-browser phone checks at 320, 375 and 390px plus a tablet width, 200% text zoom, last-content reachability, dialog keyboard behavior and zero horizontal overflow.
   - Do not run destructive live CRUD against production data. Use the existing mocked suite by default; run live validation only with an authorized test account/data source.

## Failure modes to handle

- Long project titles, email addresses, question labels/options and translated-length text must wrap without clipping or horizontal overflow.
- Many projects/registrations must not push detail below an unavoidable long list; disclosure state must not break reloads or exports.
- Fixed header, bottom nav, bottom sheet, safe areas and virtual keyboards must not hide focused inputs or final actions.
- All existing loading, error, no-data and filtered-empty states must remain reachable and informative.
- Closing Account or any dialog returns focus to its opener; Escape never triggers a destructive action.

## Validation and delivery gate

1. Run `npm test`, `node tests/gate.cjs` and `npm run build`; fix regressions rather than weakening assertions.
2. Run the app in Chrome and record an element-by-element click-through for Login/signup validation, all bottom-nav items, Account/PIC/install/sign-out, project create/edit/delete, all four tabs, tasks, questions/reorder/copy, registration disclosure/export, volunteer search/filter and every dialog close path.
3. Inspect 320/375/390px and tablet widths, portrait phone height, 200% zoom, reduced motion and keyboard-only use. Check console, overflow, target size/spacing, safe areas and final-item visibility.
4. Verify text and control contrast using the antislop contrast checker; keep visible focus, accessible names, native controls, labelled fields and non-color status cues.
5. Finish with the mandatory antislop Delivery Gate PASS/FAIL report plus UI, mobile and human checklists. Any FAIL blocks delivery until corrected. Explicitly report any real-device or live-Firebase check that was not performed.
