# Plan: Layout PC Baru untuk AmalLink PWA

## Matlamat
- Tambah layout desktop (PC) yang baharu: sidebar tetap di kiri + grid 2 kolum untuk dashboard.
- Kekalkan layout mobile sedia ada sepenuhnya tanpa perubahan visual atau interaksi.
- Breakpoint: `lg` (>= 1024px) guna layout PC, `< 1024px` kekal layout mobile.

## Keputusan Design (antislop DURING)
- **Arah**: Kekalkan identiti sedia ada (burgundy `#7A1E3A`, green `#1E5E3A`, sand/cream background, system font, Lucide icons). Tiada warna, font, atau aset baharu.
- **Dial**: ENERGY 1 / RHYTHM 1 / MOTION 1 (tenang, konsisten, hover sahaja; tiada animasi baharu).
- **Sebab sidebar**: Dashboard ini tentang tugasan sukarelawan dan follow-up; sidebar beri akses pantas ke 4 modul tanpa menekan content, sesuai untuk skrin lebar.
- **Sebab grid 2 kolum**: Task Board List ialah kerja utama (kiri, lebih luas). Active Volunteers dan Install App ialah sokongan (kanan, lebih sempit). Active Program kekal di atas sebagai ringkasan.
- **Sebab kekalkan placeholder tab**: Skop hanya layout shell; tiada fungsi baharu ditambah.

## Fail Terlibat
- `src/App.jsx`: Restruktur shell untuk dua keadaan (mobile frame sedia ada + desktop shell baharu). Kongsi state dan handler yang sama.
- `src/features/dashboard/DashboardView.jsx`: Tambah varian layout desktop (grid 2 kolum) tanpa ubah varian mobile.
- `src/index.css`: Tambah utility kecil jika perlu (contoh: scroll desktop content), tanpa sentuh base styles sedia ada.
- `README.md`: Kemas kini bahagian struktur untuk nyatakan layout desktop.

## Langkah Pelaksanaan

### 1. Desktop Sidebar (dalam `App.jsx`)
- Cipta `<aside>` yang hanya muncul pada `lg` (`hidden lg:flex`), lebar tetap ~240-260px, penuh ketinggian viewport (`lg:h-screen lg:sticky lg:top-0`).
- Isi sidebar:
  - Logo AmalLink (guna semula `AmalLinkLogo` tetapi susun menegak/kiri; jangan ubah komponen asal jika ia menjejaskan mobile, boleh wrap dengan kelas atau buat salinan ringkas khusus desktop).
  - Nav menegak 4 tab: Dashboard, Tasks, Donors, Profile. Guna semula `activeTab` dan `setActiveTab`. Setiap item: ikon + label, keadaan aktif jelas (background burgundy lembut + teks burgundy), `role="tab"`, `aria-selected`.
  - Di bahagian bawah sidebar: info coordinator ringkas ("Syarif (Coordinator) - Masjid Al-Jihad") dan/atau butang Install App kecil.
- Pastikan semua item nav boleh dicapai keyboard, ada `:focus-visible`, dan `cursor: pointer` (sudah ada di base).

### 2. Desktop Content Shell (dalam `App.jsx`)
- Pada `lg`, ganti "mobile frame container" dengan container desktop: `lg:flex lg:w-full lg:max-w-none lg:min-h-screen lg:rounded-none lg:border-0 lg:shadow-none`.
- Struktur: `div.lg:flex` -> `<aside>` + `<main class="flex-1 overflow-y-auto">`.
- Kekalkan `header` logo hanya untuk mobile (`lg:hidden`), kerana desktop sudah ada logo dalam sidebar.
- Bottom navigation `footer` kekal untuk mobile sahaja (`lg:hidden`).
- Modals (`InstallModal`, `VolunteerModal`) kekal di luar container supaya berfungsi pada kedua-dua layout.

### 3. Dashboard Desktop Grid (dalam `DashboardView.jsx`)
- Tambah prop atau varian `isDesktop` (atau guna responsive classes sahaja) untuk mengubah susunan pada `lg`.
- Pada `lg`:
  - Wrapper: `lg:grid lg:grid-cols-3 lg:gap-6 lg:p-8` (atau `lg:grid-cols-[1fr_320px]`).
  - Active Program: span penuh (`lg:col-span-full`).
  - Task Board List: `lg:col-span-2` (kolum kiri dominan).
  - Kolum kanan (`lg:col-span-1`): Active Volunteers + Install App banner disusun menegak.
- Jangan ubah markup/kelas mobile sedia ada; hanya tambah prefix `lg:`.
- Pastikan saiz tap target dan kontras kekal; tiada angka/statistik baharu.

### 4. Tab Placeholder di Desktop
- Balut `TasksFeaturePlaceholder`, `DonorsFeaturePlaceholder`, `ProfileFeaturePlaceholder` dalam container desktop yang sama (content area di sebelah sidebar), tanpa mengubah komponen placeholder itu sendiri.
- Kekalkan butang "Back to Dashboard" untuk mobile; pada desktop ia boleh disembunyikan (`lg:hidden`) kerana sidebar sudah menyediakan navigasi.

### 5. Pengesahan (Delivery Gate)
- Jalankan `npm run build` untuk pastikan tiada ralat kompilasi.
- Jalankan `npm run dev`, buka di browser, dan uji:
  - **Mobile (<1024px)**: layout kekal seperti asal, bottom nav berfungsi, tiada horizontal overflow.
  - **Desktop (>=1024px)**: sidebar muncul, nav tukar tab, grid 2 kolum berfungsi, tiada horizontal overflow.
  - **Interaksi**: klik setiap nav item (mobile & desktop), toggle task, buka/tutup VolunteerModal dan InstallModal (termasuk `Escape`), assign volunteer, install banner.
  - **Keyboard**: Tab melalui semua kawalan, `Enter`/`Space` aktifkan, fokus jelas.
- Laporkan keputusan Delivery Gate dengan bukti klik-through.

## Had & Risiko
- Jangan ubah data, warna, atau copy sedia ada.
- Jangan tambah fungsi baharu pada tab placeholder.
- Jangan gunakan patch script; semua perubahan dibuat terus dalam fail sumber.
- Pastikan tiada horizontal overflow pada kedua-dua breakpoint dan tiada elemen interaktif mati.
