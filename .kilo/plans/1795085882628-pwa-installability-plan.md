# PWA Installability Plan

Make AmalLink PIC Admin fully installable on iOS, Android, and desktop. The app
already has a manifest, a service worker, an install prompt, and SVG icons; this
plan closes the gaps that stop a clean install on each platform.

antislop active: DURING (session override). Direction: existing brand palette
burgundy `#7A1E3A`, green `#1E5E3A`, cream `#F7F4EE`/`#FAF7F2` from `AGENTS.md`.

## Goal and scope

- Fully installable everywhere (iOS + Android + desktop).
- PNG app icons generated from the existing SVG mark at build time using `sharp`.
- A dedicated maskable icon with the mark inside the 80% safe zone.

## Current state (verified)

- `public/manifest.json` uses two SVG icons both marked `purpose: "any maskable"`.
- No PNG icon, no `apple-touch-icon`, no iOS splash images.
- `public/sw.js` caches `/`, `/index.html`, `/manifest.json`, `/icons/*`, and
  runtime `/assets/*`; everything else goes to the network.
- `src/main.jsx` registers the SW only in production.
- `src/App.jsx` wires `beforeinstallprompt` and an `InstallModal`.

## Gaps to close

1. No PNG icons for installability / iOS.
2. No true maskable asset (mark sits at ~75%, gets clipped by round masks).
3. No `apple-touch-icon`, iOS splash, or standalone status bar handling.
4. Manifest is missing `id`, `scope`, `display_override`, and `start_url` is `/`
   (fine for root hosting, but needs explicit `id`/`scope` for multi-deploy safety).
5. The install button shows even when the app already runs standalone.
6. No SW update handling, so users can be stuck on a stale build.

## Design decisions

- **Rasterizer**: `sharp` as a dev dependency, invoked by a small Node script
  before the Vite build. No native binary beyond sharp's prebuilt binaries.
- **Maskable**: a separate `icon-maskable.svg` source where the mark scales to
  ~80% of the canvas on a solid cream background, used only for `purpose:
  "maskable"`.
- **`any` icon**: keep the current rounded-square art for `purpose: "any"`, plus a
  full-bleed square `any` variant so desktop/most platforms don't get a rounded
  transparent corner.
- **iOS assets**: `apple-touch-icon` PNG (180x180) plus `apple-touch-startup-image`
  for a single portrait launch (see risks).

## Ordered task list

1. **Add the maskable SVG source** `public/icons/icon-maskable.svg` (solid cream
   background, mark inside the 80% safe zone).

2. **Add the icon rasterization script** `scripts/generate-icons.cjs`:
   - Reads `public/icons/amallink-logo.svg` (or a dedicated full-bleed source) and
     `public/icons/icon-maskable.svg`.
   - Emits PNGs into `public/icons/`:
     - `icon-192.png` (192x192), `icon-512.png` (512x512) for `any`.
     - `icon-maskable-192.png`, `icon-maskable-512.png` for `maskable`.
     - `apple-touch-icon.png` (180x180).
   - Uses `sharp`; fails loudly with a clear message if sources are missing.

3. **Wire the script into the build**:
   - Add `sharp` to `devDependencies`.
   - Add `"prebuild": "node scripts/generate-icons.cjs"` and
     `"generate:icons": "node scripts/generate-icons.cjs"` to `package.json`.

4. **Rewrite `public/manifest.json`**:
   - Add `id: "/"` and `scope: "/"`.
   - Add `display_override: ["standalone", "minimal-ui"]`.
   - Replace the icon list with:
     - `icon-192.png` / `icon-512.png` with `purpose: "any"`.
     - `icon-maskable-192.png` / `icon-maskable-512.png` with `purpose: "maskable"`.
   - Keep `orientation: "portrait"`, `theme_color`, `background_color`.

5. **Update `index.html`**:
   - Add `<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />`.
   - Set `apple-mobile-web-app-status-bar-style` to `black-translucent` (or leave
     `default`; decide during implementation and note the reason).
   - Add a single portrait `apple-touch-startup-image` (see risks).
   - Add `<meta name="mobile-web-app-capable" content="yes" />` for older Android.

6. **Detect standalone in `src/App.jsx`**:
   - Track `navigator.standalone` (iOS) and `matchMedia('(display-mode:
     standalone)').matches` (Android/desktop) in state.
   - Hide the "Install App (PWA)" button when already running standalone.

7. **Add SW update handling in `src/main.jsx`**:
   - Listen for `updatefound` / `controllerchange`, and either auto-reload once
     when no form is mid-edit, or surface a minimal "New version ready" prompt.
   - Keep the existing static-only caching policy in `public/sw.js`.

8. **Keep the static-only SW policy**; do not cache Apps Script responses.

9. **Update `tests/gate.cjs`** (add checks, don't weaken existing ones):
   - Assert manifest declares both `any` and `maskable` PNG icons and an `id`.
   - Assert `index.html` references `apple-touch-icon`.
   - Assert the generated PNGs exist after `prebuild`.
   - Assert no `apple-touch-startup-image` is promised without a real file.

10. **Run the delivery gate**:
    - `npm run generate:icons` then `npm run build`.
    - `npm test` (backend, app click-through, gate).
    - Manual: open the built app in Chrome, confirm the install prompt fires and
      the standalone detection hides the install button; on iOS Safari, confirm
      "Add to Home Screen" uses the apple-touch-icon.

## Validation

- `npm run build` succeeds and `public/` gains all PNGs.
- `npm test` passes (gate checks the new manifest/icons).
- Chrome DevTools > Application shows no installability warnings and correct
  icons for both `any` and `maskable`.
- Manual install on one Android device/emulator and one desktop Chrome.

## Risks / notes

- **iOS splash images** require a full set of device-specific
  `apple-touch-startup-image` sizes to be useful; a single portrait image is a
  partial solution. Mark as optional, or ship a minimal set. Confirm which to do
  during implementation.
- `sharp` adds a native dependency; it ships prebuilt binaries for win32/linux/
  darwin, so no external toolchain is required.
- Manifest `start_url: "/"` and `id: "/"` assume the app is served from a domain
  root. If hosted under a subpath, these must change. Confirm the hosting base
  path during implementation.
- Maskable icons are only requested on Android; iOS ignores the maskable purpose
  and uses `apple-touch-icon`.
