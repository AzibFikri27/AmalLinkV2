# Buang target budget, buang task status, toggle password, persistent session

## Goals
1. Buang field **target budget** dari semua tempat (form, list, overview, dashboard, data model, repo).
2. Buang **task status** sepenuhnya (data, UI, dashboard progress).
3. Tambah **butang mata (show/hide password)** pada login page.
4. Tukar sesi login supaya **kekal** selepas tutup webapp (persistent session).

---

## 1. Persistent session

Fail `src/lib/firebase.js` baris 2 dan 22.

- Tukar import `browserSessionPersistence` kepada `browserLocalPersistence`.
- Tukar `setPersistence(auth, browserSessionPersistence)` kepada `setPersistence(auth, browserLocalPersistence)`.

Ini sahaja punca user kena login semula setiap kali buka webapp.

---

## 2. Buang target budget

### `src/data/programModel.js`
- `emptyProgramDraft()`: buang `targetBudget: ''`.
- `programToDraft(program)`: buang blok `targetBudget` (baris 81-84).
- `validateProgram(draft)`: buang `budgetRaw` (baris 95) dan blok validasi budget (baris 118-125).
- `draftToProgramPayload(draft)`: buang `budgetRaw` (baris 135) dan `targetBudget` dari return (baris 142).
- Buang fungsi `formatBudget(amount)` (baris 147-151) jika tiada pemakai lain (sahkan tiada import lain).

### `src/data/firebaseRepository.js`
- `listProjects()`: buang `targetBudget` dari objek project (baris 235-236).
- `saveProject(payload)`: buang blok budget (baris 261-268) dan `targetBudget` dari `row` (baris 276) dan return (baris 283).

### `src/features/programs/ProgramFormDialog.jsx`
- Buang blok field target budget (baris 199-216).
- Kemaskini `description` dialog (baris 93-94):
  - edit: `'Venue, budget and status can be corrected at any time. The creation time stays as it is.'` → buang "budget" (cth `'Venue and status can be corrected at any time. The creation time stays as it is.'`).
  - create: `'Record the venue, status and target budget so the team works from one shared plan.'` → `'Record the venue and status so the team works from one shared plan.'`

### `src/features/programs/OverviewPanel.jsx`
- Buang blok "Target budget" (baris 38-41).
- Buang import `formatBudget` (baris 3), kekalkan `formatDate`, `formatDay`.

### `src/features/programs/index.jsx`
- Buang import `formatBudget` (baris 10).
- Buang blok `formatBudget(project.targetBudget)` dalam list (baris 182-184).
- Kemaskini teks empty state (baris 144): `"A project holds the venue, budget and registration form for one round of volunteer work."` → buang "budget" (cth `"A project holds the venue, tasks and registration form for one round of volunteer work."`).

### `src/features/dashboard/DashboardView.jsx`
- Buang import `formatBudget` (baris 5); kekalkan `formatDay`, `statusMeta`.
- Buang blok "Target budget" (baris 121-126).

---

## 3. Buang task status sepenuhnya

### `src/data/programModel.js`
- Buang `TASK_STATUSES` (baris 26).
- Buang `TASK_STATUS_META` (baris 28-41).
- Buang `taskStatusMeta(status)` (baris 58-60).

### `src/data/firebaseRepository.js`
- `listTasks()`: buang `status: data.status || 'Open'` (baris 396).
- `saveTask(payload)`: buang `status: payload.status || 'Open'` (baris 422).
- `listProjects()`: buang `project.tasksDone = ...` (baris 243). Kekalkan `taskCount`.

### `src/features/programs/TasksPanel.jsx`
- Buang import `TASK_STATUSES, taskStatusMeta` (baris 5) menjadi tiada import dari programModel.
- `handleStatusChange`: buang fungsi sepenuhnya (baris 24-38).
- `TaskCard`:
  - Buang badge status (baris 140-144).
  - Buang dropdown status (baris 170-184) termasuk label + `<select>`.
  - Buang prop `onStatusChange` dan pemanggilan.
- `AddTaskDialog`:
  - Buang state `status` dan `setStatus` (baris 201, 209).
  - Buang field status `<select>` (baris 272-288).
  - Buang `status` dari `saveTask` payload (baris 223).

### `src/features/programs/OverviewPanel.jsx`
- Buang blok progress bar (baris 56-62): buang `done`, `total`, `percent` (baris 14-16) dan `<ProgressBar>` (baris 57-61), serta import `ProgressBar` (baris 4).

### `src/features/dashboard/DashboardView.jsx`
- Buang blok progress bar focus project (baris 103-114).
- Buang import `ProgressBar` (baris 6).
- `NeedsAttention()` (baris 206-256): buang cawangan `project.taskCount === 0` (baris 211-218). Baki cawangan hanya "Active but no registrations". Update empty-state text (baris 232) daripada `"Every project has tasks posted. Nothing is waiting on you."` kepada sesuatu yang tak sebut "tasks" (cth `"Nothing is waiting on you."`).

### `src/components/ui.jsx`
- `ProgressBar` (baris 80-103) kini tiada pemakai selepas buang dua kegunaan di atas. Buang `ProgressBar` dari `ui.jsx` supaya tak jadi dead code. (Sahkan tiada import `ProgressBar` lain tersisa selepas langkah di atas.)

---

## 4. Butang mata (show/hide password) pada login

Fail `src/features/auth/LoginView.jsx`.

- Import ikon `Eye`, `EyeOff` dari `lucide-react` (baris 2).
- Tambah state `showPassword` (default `false`).
- Ubah input password (baris 161-172): `type={showPassword ? 'text' : 'password'}`.
- Bungkus input password dalam `relative` container, tambah `<button type="button">` di hujung kanan input:
  - `onClick={() => setShowPassword(v => !v)}`
  - `aria-label` bertukar (cth "Show password" / "Hide password").
  - `aria-pressed={showPassword}`.
  - Ikon `Eye` / `EyeOff`, saiz ikon kecil, `min-h`/`min-w` untuk tap target 44px (jangan paksa tinggi input lebih; guna padding button cukup besar, pastikan tak pecah layout).
  - `tabIndex` normal supaya boleh guna keyboard.
- Pastikan button `type="button"` supaya tak submit form.
- Pastikan placeholder "At least 8 characters" dikekalkan untuk signup; untuk login, biarkan placeholder sedia ada.

---

## 5. Kemaskini test

### `tests/app.clickthrough.cjs`
- Buang/ubah langkah yang uji task status (baris 492-503): buang `taskSelect`, tukar jadi sahkan task disenaraikan tanpa status.
- Semak langkah yang uji "0 registrations" dan lain; kekal.
- Jika ada assertion berkaitan target budget, buang.
- Pastikan assertion "detail has four tabs" kekal (tabs tak berubah: Overview, Tasks, Form, Registrations).

### `tests/live.cjs`
- Baris 82 (`selectOption('#program-status', 'Active')`) kekal (status project, bukan task).
- Semak sebarang rujukan budget; buang jika ada.

---

## 6. Kemaskini dokumentasi

### `BACKEND.md`
- Baris 104: buang baris `| targetBudget | number or null | ... |`.
- Baris 109: tukar `listProjects() also calculates taskCount, tasksDone, and registrationCount.` → `listProjects() also calculates taskCount and registrationCount.`
- Baris 131: buang baris `| status | string | Open, In Progress, or Done |` dari jadual `tasks`.

---

## 7. Validation

- `npm test` lulus.
- `node tests/gate.cjs` lulus (antislop delivery gate).
- `npm run build` lulus tanpa error.

---

## Nota / risiko
- Data lama di Firestore yang masih ada `targetBudget` dan `status` pada task tidak dibuang secara fizikal. Ini selamat (UI abaikan), tapi jika nak bersihkan data lama, perlu langkah manual / migration. Tandakan sebagai out of scope buat masa ini.
- `firestore.rules` tidak berubah; tiada deploy diperlukan.
- "Needs attention" di dashboard akan kekal hanya cawangan "Active but no registrations". Sahkan empty-state text tak mengelirukan.
