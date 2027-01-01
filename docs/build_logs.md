# Build Logs

Chronological handoff log for AI-implemented work. Every AI agent MUST append one entry after completing a task. The human maintainer uses this log to decide what to commit.

---

## Rules

1. **Append an entry after every completed task** — even documentation-only changes.
2. **Do NOT run `git add` or `git commit`** — you only document what should be staged and committed.
3. **Use the exact template below** — the human and the next agent depend on consistent formatting.
4. **Newest entries go at the top** (below this rules section).
5. **Existing entries below the template are historical** — do not modify them.

---

## Entry Template

Copy this template for each new entry:

```md
## YYYY-MM-DD HH:mm TZ - <short task title>

**Agent:** <model/tool used>
**Goal:** <1-2 sentence description of what was accomplished>

### Changes Made
- <bullet list of what was done>

### Files Changed
- `path/to/file1.ts` — <brief description of change>
- `path/to/file2.ts` — <brief description of change>

### Git Instructions

**Stage these files:**
\```bash
git add path/to/file1.ts path/to/file2.ts
\```

**Suggested commit message:**
\```
feat: <concise description in Indonesian conventional commit style>

<optional body with context>
\```

### Verification
- <commands run and their results>

### Follow-ups
- <anything remaining or blocked>
```

---

## 2026-12-27 - Sign out other devices on password change

- Agent/tool: Claude Code.
- Goal: A password change or reset ends sessions created before it.
- Changes made: `AuthCredential.passwordChangedAt` (migration `20261227000000_add_password_changed_at`), check in `lib/session-validity.ts` used by `requireAuth` and by `proxy.ts` for pages.
- Deploy note: run `prisma migrate deploy` before merging to `main`.

## 2026-12-27 - Print and password checks

- Agent/tool: Claude Code.
- Goal: Test report card printing and the password form end to end.
- Changes made: Print styles in `components/dash/dash.css` (page break before, exact header colour, `@page` margin); clearer Indonesian messages for demo mode, login and password change.

## 2026-12-27 - App icon

- Agent/tool: Claude Code.
- Goal: Replace the leftover Lovable favicon with an icon of Schoolio's own.
- Changes made: `app/{icon.svg,favicon.ico,apple-icon.png,manifest.ts}`, `public/icons/`; the narrow menu shows the mark; removed the duplicate `public/favicon.ico` and the `ICON` constant. The s is the Gabarito 900 outline.

## 2026-12-26 - Home page rows and tinted table headers

- Agent/tool: Claude Code.
- Goal: Bring the home pages level with the inner pages and give table headers their own colour.
- Changes made: Marks in the home rows (`components/dash/parts.tsx`, `TeacherHome`, `AdminHome`); `--tint` on the headers of `.marks`, `.week-table`, `.month`, `.roster-head` and the home boxes; `EVENT_HUES` shared from `marks.tsx`; the status dots on the admin home (a pseudo-element inside `:is()` never matched).

## 2026-12-26 - Polish the inner dashboard pages

- Agent/tool: Claude Code.
- Goal: Bring the schedule, profile and list pages up to the level of the home page.
- Changes made: Timetable grid and day strip (`components/schedules/Week.tsx`); subject icons and row marks (`components/dash/{subject-icons,marks}.tsx`) on every list; `FormPart` and `FileInput`; months in Materials; phone layout of rows; removed the subject colour field, which nothing displayed.
- Checks: 669 tests, type check, lint, production build, 135 page views without overflow.

## 2026-12-26 19:57 WIB - Bobot nilai, rapor, profil, dan notifikasi

**Agent:** Claude Code (Opus 5.6)
**Goal:** Melengkapi layar yang belum ada: bobot nilai, rapor, pilihan notifikasi, dan halaman galat.

### Changes Made
- Penilaian menampilkan rata-rata PR, kuis, ujian, praktik, dan nilai akhir. Guru mengubah bobotnya di sana.
- Halaman Rapor: admin menerbitkan per kelas, wali kelas melihat kelasnya, siswa dan orang tua melihat yang sudah terbit. Bisa dicetak.
- Profil ditulis ulang: data diri, kata sandi, pilihan notifikasi, dan untuk orang tua daftar anak.
- Kabar di lonceng membuka halamannya. Email notifikasi dikirim setelah respons lewat `after()`.
- Halaman 404 berbahasa Indonesia, ditambah `app/error.tsx` dan `app/dashboard/error.tsx`.
- Tabel nilai di HP jadi baris biasa. Pesan server memakai "kamu". Istilah diseragamkan.

### Files Changed
- `components/pages/ReportCards.tsx`, `ReportCardClass.tsx`, `Profile.tsx`, `Grades.tsx`, `Attendance.tsx`, `NotFound.tsx`, `LostPage.tsx`, `QuestionBank.tsx`
- `components/grades/`, `components/settings/`, `components/dash/`, `components/landing/entry.css`, `components/layout/DashboardLayout.tsx`, `hooks/useRoleContext.tsx`
- `app/dashboard/report-cards/`, `app/error.tsx`, `app/dashboard/error.tsx`, `app/api/grades/weights/route.ts`
- `lib/notification-service.ts`, `lib/demo-sandbox.ts`, `lib/handlers/grades.ts`, `lib/constants.ts`, `prisma/seed.ts`
- `tests/unit/report-cards.unit.test.ts`

### Git Instructions

**Suggested commit message:**
```
feat(rapor): tambah bobot nilai, rapor, dan pilihan notifikasi
```

### Verification
- 669 tes lolos, ESLint 0 error, `next build` berhasil.
- 129 tampilan (43 halaman, tiga lebar layar, empat peran) dibuka: tidak ada yang melebar keluar layar.
- Dicoba di browser sebagai admin, guru, siswa, dan orang tua.

### Follow-ups
- Produksi: jalankan `prisma migrate deploy` sebelum cabang ini masuk ke `main`.

---

## 2026-12-26 15:45 WIB - Layar penilaian untuk guru

**Agent:** Claude Code (Opus 5.6)
**Goal:** Guru bisa membaca jawaban siswa, memberi nilai, dan menulis catatan. Siswa melihat hasilnya.

### Changes Made
- Halaman baru `/dashboard/assignments/[assignmentId]`: daftar siswa di kiri, satu jawaban dan form nilai di kanan. Di HP tampil satu per satu.
- Setelah disimpan, halaman pindah ke jawaban berikutnya yang belum dinilai. Siswa yang belum mengumpulkan disebut namanya.
- Panel samping lama di halaman Tugas dihapus. Daftar tugas menyebut jumlah yang belum dinilai, dan judul tugas di beranda guru bisa diklik.
- Siswa dan orang tua melihat catatan guru di Tugas dan Nilai. Notifikasi nilai menyebut judul tugas dan nilainya, bukan id.
- API: nilai harus angka bulat 0 sampai 100, status dinilai wajib punya nilai, dan guru tidak bisa mengubah jawaban siswa.
- API: `gradingPolicy` HIGHEST hanya berlaku antarpercobaan, jadi salah ketik bisa diturunkan.
- API: status dan waktu pengumpulan ditentukan server, tidak lagi dari body request.

### Files Changed
- `components/pages/AssignmentMarking.tsx`, `app/dashboard/assignments/[assignmentId]/page.tsx` — halaman baru
- `components/pages/Assignments.tsx`, `AssignmentWork.tsx`, `Grades.tsx`, `components/dash/TeacherHome.tsx`, `Bell.tsx`, `dash.css`
- `app/api/submissions/[id]/route.ts`, `app/api/assignments/[id]/submissions/route.ts`, `app/api/grades/route.ts`
- `lib/handlers/assignments.ts`, `lib/schemas.ts`, `tests/unit/marking.unit.test.ts`

### Follow-ups
- Soal dari bank soal belum tampil di halaman pengerjaan siswa maupun di layar penilaian.

---

## 2026-12-26 15:20 WIB - Berkas tugas tersimpan, lampiran bisa diunduh

**Agent:** Claude Code (Opus 5.6)
**Goal:** Isi berkas tugas siswa benar-benar terkirim dan tersimpan, dan lampiran materi bisa diunduh.

### Changes Made
- Isi berkas disimpan di tabel baru `StoredFile`. Sebelumnya ditulis ke disk server, yang tidak bertahan di Vercel.
- Tugas berupa berkas dikirim lewat multipart. Berkas dan jawabannya disimpan dalam satu transaksi. Tanpa isi berkas, pengumpulan ditolak.
- Siswa hanya bisa mengumpulkan tugas kelasnya sendiri.
- Unduhan baru untuk lampiran materi dan berkas tugas, dengan aturan akses yang sama seperti halamannya. Orang tua tidak bisa membuka berkas tugas.
- Kunci berkas selalu diambil dari data server, tidak pernah dari body request.
- Batas ukuran jadi 4 MB, dan `MAX_UPLOAD_SIZE_BYTES` tidak lagi dibaca dari env. Vercel menolak request di atas 4,5 MB.
- Menghapus materi yang punya lampiran sekarang ikut membersihkan lampiran dan berkasnya. Sebelumnya tertahan relasi database.
- Data demo mendapat PDF contoh lewat `prisma/sample-files.ts`, dipanggil juga oleh seed.

### Files Changed
- `prisma/schema.prisma`, `prisma/migrations/20261226160000_add_stored_files/`, `prisma/seed.ts`, `prisma/sample-files.ts`
- `lib/`: `object-storage.ts`, `upload-rules.ts`, `upload-intent.ts`, `submission-file.ts`, `file-response.ts`, `authz.ts`, `rate-limit.ts`, `api-client.ts`, `schemas.ts`, `handlers/assignments.ts`, `handlers/materials.ts`
- `app/api/`: `assignments/[id]/submissions`, `submissions/[id]` (dan `/file`), `materials` (dan `/[id]`, `/attachments/[attachmentId]`, `/file`), `uploads/intents`, `grades`
- `components/pages/`: `AssignmentWork.tsx`, `Assignments.tsx`, `Materials.tsx`
- `tests/unit/stored-files.unit.test.ts`, dua tes integrasi disesuaikan

### Validation
- `npx vitest run` (dengan `DATABASE_URL` tiruan), `npx tsc --noEmit`, dan ESLint.
- Dicoba di browser pada salinan proyek dengan database sementara: siswa mengirim PDF, guru dan admin mengunduhnya, isinya sama persis (SHA-256). Guru menambah lampiran dan mengunduhnya.

### Follow-ups
- Produksi: jalankan `prisma migrate deploy` SEBELUM kode ini tayang, karena kolom `fileKey` dibaca di daftar nilai. Lalu `npx tsx prisma/sample-files.ts` untuk sekolah demo.
- Belum ada pemindai virus. Berkas dikirim sebagai unduhan, tidak pernah dibuka di dalam halaman.
- Kalau berkas makin banyak, pindahkan `lib/object-storage.ts` ke penyimpanan khusus seperti Vercel Blob.

---

## 2026-12-26 15:15 WIB - Data demo satu tahun dan dashboard yang lebih tenang

**Agent:** Claude Opus 5.6 (Claude Code)
**Goal:** Mengisi database lokal seperti sekolah yang sudah berjalan setahun, dan mengganti tampilan dashboard yang terasa generik dengan susunan yang tenang (acuan: dashboard Olympio).

### Changes Made
- Seed baru: 96 siswa (24 di antaranya sudah lulus), 12 guru, dua tahun ajaran, 765 tugas, sekitar 8.400 pengumpulan, 46.000 catatan hadir.
- Penyalinan sekolah demo per pengunjung kini berkelompok, supaya sanggup menyalin data sebanyak itu.
- Semua halaman dashboard memakai `PageHead` (judul, satu kalimat fakta, tombol) dan `List`/`Row` (baris dalam satu kartu putih). Panel hero, kartu angka, lencana, bayangan, dan garis tepi berwarna dihapus.
- Jadwal kini tabel sepekan; Absensi memakai tombol Hadir/Alpa/Sakit/Izin; kalender kehadiran dipakai bersama (`AttendanceMonth`); Laporan satu halaman tanpa grafik lingkaran.
- Panel detail kelas, forum, materi, dan tugas ditulis ulang.

### Bug yang Ikut Diperbaiki
- Forum dan Catatan gagal dimuat untuk siswa (403).
- Guru melihat jumlah jawaban menunggu dinilai milik seluruh sekolah.
- Detail kelas menulis jenis kelamin semua siswa "Tidak diketahui".
- Jumlah siswa per jenis kelamin di Laporan ikut menghitung alumni; jumlah kelas per mapel ikut menghitung tahun lalu.
- Pencarian tugas guru tidak berfungsi.
- Kontrol tanpa fungsi dihapus: Import/Export pengguna, Export Rekap, pensil tugas, jempol forum, Unduh lampiran.

### Verification
- `npx vitest run` (dengan `DATABASE_URL` tiruan): 46 berkas, 571 tes lolos.
- `npx tsc --noEmit`: bersih di luar error lama di `tests/`. ESLint bersih untuk berkas yang diubah.
- Dicek di browser: admin, guru, dan siswa di desktop; orang tua, guru, dan siswa di 390px; Jadwal di 820px. Belum dicek: admin di HP, orang tua di desktop (selain beranda), dan sebagian besar formulir.

### Follow-ups
- Lampiran materi tersimpan tetapi belum ada route untuk mengunduhnya.
- Pengumpulan tugas berupa berkas hanya menyimpan nama, ukuran, dan tipe berkas; isinya tidak ikut terkirim.

---

## 2026-12-25 02:28 WIB - Batasi semua API ke sekolah sendiri

**Agent:** Claude Opus 5.6 (Claude Code)
**Goal:** Memastikan satu sekolah tidak bisa membaca atau mengubah data sekolah lain lewat API.

### Changes Made
- Kebocoran dibuktikan dulu dengan tes di atas kode lama (203 kasus gagal), baru diperbaiki. Handler asli dijalankan terhadap database tiruan berisi dua sekolah.
- Daftar, detail, ubah, dan hapus kini dibatasi ke sekolah pengguna untuk: kalender, nilai, bobot nilai, ringkasan nilai, catatan, absensi guru, materi, lampiran, unggahan, tugas, pengumpulan tugas, bank soal, paket soal, forum, dan record absensi.
- Body request yang menunjuk mapel, kelas, guru, siswa, jadwal, sesi, soal, atau paket milik sekolah lain ditolak (403). Id berbentuk objek seperti `{ "set": "..." }` juga ditolak atau diabaikan.
- `resolveAcademicYearScope` kini wajib menerima `schoolId`, jadi route yang lupa mengirimnya gagal di TypeScript.
- Seeding sesi absensi hanya memakai tahun ajaran, jadwal, dan hari libur sekolah sendiri.
- Tidak ada perubahan skema database dan tidak ada migrasi. `CalendarEvent` dibatasi lewat sekolah pembuatnya (atau kelasnya bila pembuat sudah dihapus). `Question` dan `QuestionPackage` dibatasi lewat mapelnya.

### Perubahan Perilaku
- Akun tanpa sekolah mendapat 403 di route-route di atas.
- Event tanpa pembuat dan tanpa kelas, serta soal atau paket tanpa mapel, tidak tampil di sekolah mana pun karena pemiliknya tidak bisa dipastikan. Datanya tidak dihapus.
- Soal dan paket baru wajib punya mapel yang ada di sekolah itu (400 bila tidak). Mengubah soal tanpa menyebut mapel kini mempertahankan mapel lama; sebelumnya mapelnya terhapus.
- Pin, lock, upvote, ubah, dan hapus pada thread, balasan, soal, atau paket yang tidak ada kini 404; sebelumnya 500.

### Files Changed
- `lib/school-scope.ts` — helper baru: pemeriksa referensi lintas sekolah, filter event kalender, pencari mapel sekolah
- `lib/academic-year-scope.ts` — `schoolId` wajib
- `app/api/**/route.ts` (43 berkas) — pembatasan sekolah
- `tests/unit/school-isolation.unit.test.ts` — 434 tes isolasi sekolah
- `tests/unit/helpers/fake-prisma.ts`, `tests/unit/helpers/two-schools.ts` — database tiruan dan isi dua sekolah
- `tests/integration/*.test.ts` (8 berkas) — mock disesuaikan; pemeriksaannya tidak dikurangi

### Git Instructions
Sudah digabung ke `feat/illustrated-landing` sebagai satu commit.

### Verification
- `npx vitest run` dengan `DATABASE_URL` palsu: 46 berkas, 566 tes lolos.
- Tanpa `DATABASE_URL`, 6 berkas tes gagal dimuat (4 di `tests/unit`: audit, demo-sandbox, rate-limit, waitlist). Ini sudah terjadi sebelum perubahan ini.
- `npx tsc --noEmit`: tidak ada error di luar `tests/`.
- `npx eslint .`: 0 error, 32 peringatan lama.
- Belum diuji dengan PostgreSQL sungguhan.

### Follow-ups
- Periksa di database asli: jumlah event tanpa pembuat dan kelas, jumlah soal atau paket tanpa mapel, dan data yang sudah telanjur tercampur antar sekolah.

---

## 2026-12-25 01:48 WIB - Dashboard shell and role home pages in the new look

**Agent:** Claude Opus 5.6 (Claude Code)
**Goal:** Give /dashboard the look of the new landing, with a home page made for each role. The other modules get the new menu and colours only.

### Changes Made
- Menu in the role's colour; on phones a bottom bar plus a sheet with every page.
- Real notifications list behind the bell (it showed a fixed "3"); the search box that did nothing is gone.
- Home pages for student, teacher, parent and admin. Each block loads, fails and retries on its own.
- Admins land on the new home; the charts stay at `/dashboard/analytics` and are now in the menu as "Laporan".
- Dashboard colours are set with `:root:has(.dash)`, so the landing and `/v2` keep theirs.
- Repaired broken characters in Materials and Profile; the debug panel scrolls instead of widening phones.

### Files Changed
- `components/dash/*` — new: menu, bars, notifications, home pages, styles
- `components/layout/DashboardLayout.tsx`, `Sidebar.tsx`, `DebugPanel.tsx`
- `components/pages/Dashboard.tsx`, `Materials.tsx`, `Profile.tsx`
- `app/dashboard/page.tsx`
- `lib/handlers/users.ts` — `includeAllAcademicYears` for a parent's children

### Git Instructions

**Stage these files:**
```bash
git add components/dash components/layout/DashboardLayout.tsx components/layout/Sidebar.tsx components/layout/DebugPanel.tsx components/pages/Dashboard.tsx components/pages/Materials.tsx components/pages/Profile.tsx app/dashboard/page.tsx lib/handlers/users.ts docs/build_logs.md
```

**Suggested commit message:**
```
feat: desain ulang kerangka dan beranda dashboard untuk tiap peran
```

### Verification
- ESLint, TypeScript (outside tests/), 70/70 unit tests, production build.
- Simulated API: all four roles at 1440x900 and 390x780; some at 360x640, 820x1180, 1024x700; empty and failed states, sign-out, demo ribbon.
- Not tested: a real database, Safari, real phones.

### Follow-ups
- Restyle the other modules one by one.

---

## 2026-12-25 01:31 WIB - Onboarding and change-password in the new look

**Agent:** Claude Opus 5.6 (Claude Code)
**Goal:** Give `/onboarding` and `/change-password` the same look as the new landing, login and demo pages.

### Changes Made
- Rewrote the onboarding page: role picker, one page to confirm the role and enter its code, six admin steps, and one profile page for the other roles. Requests to the server are the same as before.
- Teachers, students and parents now save their profile and finish with one button (it was two).
- Every role gets a confirmation page first, because a role cannot be changed afterwards.
- Errors show above the buttons instead of in a toast. Optional fields are folded under "Tambahan, boleh nanti".
- Rewrote the change-password page and gave both pages a title.
- Moved the pieces shared with login and demo into `EntrySide`, `RoleTiles` and `fields`.

### Files Changed
- `app/onboarding/page.tsx`
- `app/change-password/page.tsx`
- `components/pages/Onboarding.tsx`
- `components/pages/ForceChangePassword.tsx`
- `components/pages/Auth.tsx`
- `components/pages/Demo.tsx`
- `components/landing/entry.css`
- `components/landing/EntrySide.tsx`
- `components/landing/RoleTiles.tsx`
- `components/landing/fields.tsx`
- `docs/build_logs.md`

### Git Instructions
```bash
git add app/onboarding/page.tsx app/change-password/page.tsx components/pages/Onboarding.tsx components/pages/ForceChangePassword.tsx components/pages/Auth.tsx components/pages/Demo.tsx components/landing docs/build_logs.md
git commit -m "feat: samakan onboarding dan ganti kata sandi dengan landing baru"
```

### Verification
- ESLint clean on the changed files, `tsc` clean outside `tests/`, 70/70 unit tests pass, production build passes.
- Headless Chrome with a simulated API: every role, invite links, all six admin steps, errors, back, skip, resuming halfway, and changing the password, on laptop and phone sizes.
- Login and demo look the same as before the shared pieces were split out (24 screenshots, at most 0.05% different).
- Not tested: a real database, Safari, real phones.

### Follow-ups
- `/dashboard` still has the original design.
- Set `SESSION_SECRET` before going live: `lib/server-auth.ts` falls back to a fixed development secret when it is missing.

---

## 2026-12-25 01:03 +07:00 - Match the sign-in and demo pages to the new landing

**Agent:** Claude Opus 5.6 (Claude Code)
**Goal:** Restyle `/auth` and `/demo` in the look of the new landing (flat characters, colour panels, Gabarito headlines, plain dark buttons). API calls, redirects and invite links work as before.

### Changes Made
- `/auth`: a character stands beside the form and reacts to it (different person per mode, different pose on error and success). Errors and the reset-password results now appear on the page instead of in a toast. The show-password button has a label for screen readers, and the fields support password managers.
- `/auth` is rendered per request, so the form is in the HTML. Before, the page stayed blank until the scripts had loaded.
- `/demo`: four large role tiles with the characters. A failed start now shows a message; before, the error was never displayed. The commented-out credentials block is gone and the page no longer passes the demo password to the browser.
- Shared colours, type, buttons and character styles moved from `landing.css` to `base.css`. `Cast` moved to its own file. The landing looks the same.

### Files Changed
- `components/landing/base.css`, `components/landing/entry.css`, `components/landing/Cast.tsx` — new
- `components/landing/landing.css`, `components/landing/Landing.tsx` — shared parts moved out
- `components/pages/Auth.tsx`, `components/pages/Demo.tsx` — new design
- `app/auth/page.tsx`, `app/demo/page.tsx` — titles, per-request rendering, fewer props

### Git Instructions

**Stage these files:**
```bash
git add app/auth/page.tsx app/demo/page.tsx components/pages/Auth.tsx components/pages/Demo.tsx components/landing docs/build_logs.md
```

(Needs the landing from the entry below: commit that one first or both together.)

**Suggested commit message:**
```
feat: samakan halaman login dan demo dengan landing baru

Pesan gagal kini tampil di halaman, termasuk saat demo tidak bisa dibuka.
```

### Verification
- eslint on the changed files — clean. `tsc --noEmit` — no errors outside `tests/`.
- `npx vitest run tests/unit` (with a placeholder `DATABASE_URL`) — 70 passed.
- `next build` in isolated copies, demo mode on and off — passed.
- Headless Chrome with simulated API replies: login, register, forgot (both reply types), reset, wrong password, forced password change, onboarding with `schoolCode`, demo opening and demo failure. Screenshots at 8 sizes from 360x740 to 1440x900, plus dark mode with reduced motion at 1440x900.
- Landing compared with the prototype after the CSS split: same apart from the changed links and animations caught mid-way.
- Not tested: real sign-in against a database, Safari, real phones.

### Follow-ups
- `/onboarding`, `/change-password` and `/dashboard` still have the original design.

---

## 2026-12-25 00:55 +07:00 - Serve the new illustrated landing at /

**Agent:** Claude Opus 5.6 (Claude Code)
**Goal:** Port the user-approved prototype (`prototypes/landing/index.html`) to the Next.js app and make it the main landing page. The v2 landing stays available at `/v2`.

### Changes Made
- `/` now renders `components/landing/Landing.tsx`: server-rendered markup, styles scoped under `.lp`, and one client module (`scenes.ts`) that plays the demos while scrolling and handles clicks.
- With demo mode on, the page links only to `/demo` (because `/auth` redirects there). With it off, it links only to `/auth` (because `/demo` is a 404).
- Gabarito (headlines) is self-hosted. `next/font/google` was tried first and broke `next dev` on Next 16.1.1.
- The new landing has no waitlist form. The previous one at `/v2` still has it.

### Files Changed
- `app/page.tsx` — renders the new landing, new metadata
- `components/landing/` — new: page, styles, copy, artwork, fonts, demos
- `public/fonts/gabarito-latin.woff2`, `public/fonts/GABARITO-OFL.txt` — new font and its licence

### Git Instructions

**Stage these files:**
```bash
git add app/page.tsx components/landing public/fonts docs/build_logs.md
```

(`prototypes/landing/` is the design source and is optional to commit. `app/v2`, `components/v2` and the deleted `components/pages/Index.tsx` belong to earlier entries.)

**Suggested commit message:**
```
feat: landing page baru dengan ilustrasi dan demo interaktif

Demo jadwal, absensi, PR, dan nilai berjalan mengikuti scroll dan tetap
bisa diklik sendiri. Landing v2 tetap tersedia di /v2.
```

### Verification
- `npx eslint app/page.tsx components/landing` — clean. `tsc --noEmit` — no errors outside `tests/`.
- `npx vitest run tests/unit` (with a placeholder `DATABASE_URL`) — 70 passed.
- `next build` in isolated copies, demo mode on and off — passed, `/` prerendered static.
- Headless Chrome at 1440x900 and 390x664: screenshots match the prototype apart from the changed links; all demos work by scroll and by hand; opening `/demo` or `/auth` and going back works.
- Not tested: Safari, real phones, a real database.

### Follow-ups
- Comments in `components/v2/pages/Index.tsx` and `landing-metadata.ts` still say the v2 landing is served at `/`.
- `/auth`, `/demo` and `/dashboard` still have the original design.

---

## 2026-10-05 00:15 +07:00 - Serve the v2 landing at /

**Agent:** Claude Opus 5.5 (Claude Code)
**Goal:** Make the v2 landing the main landing page. Per the user's choice, only the landing is swapped: `/auth`, `/demo`, and `/dashboard` stay on the original screens, and `/v2/*` keeps working as before.

### Changes Made
- `/` now renders the v2 landing inside `.v2-root`, with `app/v2/v2.css` imported. The v2 theme is scoped to `.v2-root`, so it never restyles the original screens, including after client-side navigation from `/`.
- The landing takes `basePath`. At `/` its links go to `/auth` or `/demo` and the wordmark to `/`. At `/v2` they go to `/v2/auth` or `/v2/demo` and `/v2`, as before.
- Title and description are shared by both routes through `landing-metadata.ts`, a server module.
- Removed the old landing component `components/pages/Index.tsx` (no longer referenced; it can be restored from git).
- Docs: `DESIGN_V2.md` scope section; one stale line in `DESIGN_V3.md`.

### Files Changed
- `app/page.tsx` — renders the v2 landing
- `app/v2/page.tsx` — passes `basePath="/v2"`, uses shared metadata
- `components/v2/pages/Index.tsx` — `basePath` prop
- `components/v2/pages/landing-metadata.ts` — new
- `components/pages/Index.tsx` — deleted
- `docs/DESIGN_V2.md`, `docs/DESIGN_V3.md`, `docs/build_logs.md`

### Git Instructions

**Stage these files:**
```bash
git add app/page.tsx app/v2 components/v2 components/pages/Index.tsx docs/DESIGN_V2.md docs/DESIGN_V3.md docs/build_logs.md
```

(`git add` on the deleted `components/pages/Index.tsx` stages its removal. The rest of v2 and v3 is still untracked; see the earlier entries.)

**Suggested commit message:**
```
feat: landing v2 menjadi halaman utama di /

Halaman auth, demo, dan dashboard tetap versi lama. /v2 tetap tersedia
sebagai pratinjau. Komponen landing lama dihapus.
```

### Verification
- `npx eslint app/page.tsx app/v2 components/v2` — clean. `tsc --noEmit` — no errors outside `tests/`.
- Playwright on the dev server (all passed):
  - `/` has the v2 title, hero, and theme;
  - its header entry and both CTAs point at `/auth` (demo off), and the wordmark at `/`;
  - after clicking from `/` to `/auth`, `/auth` has its original theme and screen;
  - `/v2` still links to `/v2/auth` and `/v2`;
  - no console errors.
- axe on `/` (1440 light, 390 dark) — 0 violations.
- `next build` in an isolated copy with demo mode on — 98 pages, `/` prerendered static. Production `/` links only to `/demo` and `/`. `/auth` redirects to `/demo` and `/v2/auth` to `/v2/demo`, as before.

### Follow-ups
- `/auth`, `/demo`, `/dashboard`, onboarding, and change-password are still the original design. The v2 auth and demo screens are ready under `/v2` whenever you want to swap those too.

---

## 2026-10-04 23:50 +07:00 - v2 landing, second pass: "one school day, marked up"

**Agent:** Claude Opus 5.5 (Claude Code)
**Goal:** The user asked for a landing page that is "so much better" than the first finish pass. Rebuild `/v2` around a single narrative device, add sections that sell the product's real differentiators, and add purposeful motion, without breaking accessibility, no-JS rendering, or truthfulness.

### Changes Made
- **Narrative:** the page now follows one Monday at a made-up school. Each chapter opens with a big Fraunces timestamp (06:30 timetable, 07:15 attendance, 09:40 assignment, 19:45 parent view). The parent view now shows Dimas, the student marked absent at 07:15, on that same Monday.
- **Sticky header + day-line:** the header is sticky. A 06–21 day-line hangs under it while the reader is in the day, steps aside while a big timestamp is near the top, and moves a marigold marker between moments.
- **Hero ruler is navigation:** its four marigold dots link to the chapters (hover/focus shows the label). The hero has a load sequence (rise, marker swash draws, a red-pen "100" is circled, sparkles pop) in pure CSS.
- **Red-pen mark-up:** hand-drawn circles, underlines, arrows and Fraunces-italic margin notes on the previews, drawn on scroll (`Ink.tsx`, `data-draw`).
- **New "Who sees what":** one attendance record fans out on ink wires to four role columns. Each column has the role copy, a mini view of what that role sees of the record, and a "Sees" tag, aligned with subgrid. A dashed note says everyone else sees nothing.
- **New contents:** the feature list becomes a table of contents with dotted leaders and role marks taken from the real per-role sidebar menus.
- **New "Safe keeping" section:** cloud or own server, five verified security facts, and a rubber-stamp doodle.
- **FAQ:** grows to eight answers in two columns with a sticky heading. The answers cover parents and answers, WhatsApp groups, the app's language, self-hosting, and e-Rapor.
- **Closing and footer:** the closing gets the "together" illustration taped in like a photo. The footer gets a colophon and a large faint wordmark.
- **Honesty fix:** the page no longer says absence alerts arrive "in the app". There is no notification inbox UI (the v1 bell is a placeholder). Alerts are emailed when the school has email configured. Audit and correction claims were also narrowed to what the code does.
- **Bug fixes found while testing (both pre-existing):**
  - The community illustration's container collapsed to 0 px on phones until the lazy image loaded, shifting the page by about 230 px and making anchor jumps land wrong. It now has a definite width.
  - The mobile menu pushed content down. It now floats over the page.
- `useReveal` arms only elements below the fold, does nothing under reduced motion, and leaves everything visible without JavaScript.

### Files Changed
- `components/v2/pages/Index.tsx`, `components/v2/pages/Index.module.css` — page structure, new sections, sticky header, motion, layout fixes
- `components/v2/landing/Ink.tsx`, `Ink.module.css` — new: TimeRule, Note, InkCircle, InkUnderline, InkArrow
- `components/v2/landing/DayLine.tsx`, `DayLine.module.css` — new: sticky day-line
- `components/v2/landing/RecordViews.tsx`, `RecordViews.module.css` — new: one absence, four views
- `components/v2/landing/Contents.tsx`, `Contents.module.css` — new: table of contents with role marks
- `components/v2/landing/useReveal.ts` — new: scroll reveal
- `components/v2/landing/DayRuler.tsx`, `ParentView.tsx`, `TimetableBoard.tsx`, `AssignmentTracker.tsx`, `Doodles.tsx`, `Visuals.module.css` — ruler links, Monday parent view, red-pen marks, stamp
- `app/v2/v2.css` — reveal/draw utilities, landing scroll padding
- `docs/DESIGN_V2.md`, `docs/V2_ASSET_PLAN.md`, `docs/build_logs.md`
- `.claude/launch.json` — new, untracked: a `schoolio-dev` preview config (port 3100) used for checking; safe to delete

### Git Instructions

**Stage these files:**
```bash
git add app/v2 components/v2 docs/DESIGN_V2.md docs/V2_ASSET_PLAN.md docs/build_logs.md
```

(Plus the files listed in the previous v2 entry if they are still uncommitted.)

**Suggested commit message:**
```
feat: landing v2 mengikuti satu hari sekolah dengan coretan pena merah

Setiap bab dibuka dengan jam besar dan garis hari yang menempel di header.
Pratinjau ditandai pena merah, satu catatan absen ditelusuri ke empat peran,
daftar modul menjadi daftar isi, dan ada bagian keamanan data serta FAQ baru.
Klaim notifikasi diperbaiki: peringatan dikirim lewat email bila diaktifkan.
```

### Verification
- `npx eslint components/v2 app/v2` — clean. `tsc --noEmit` — no errors outside `tests/` (existing `vi` global errors only).
- `npx vitest run tests/unit/middleware-onboarding.unit.test.ts` — 13 passed.
- `next build` in an isolated copy with demo mode on and a dummy `DATABASE_URL` — compiled, type-checked, 98 pages; `/v2` prerendered static.
- axe-core (WCAG 2 A/AA, 2.1 AA, best-practice) after scrolling the full page — 0 violations at 1440 and 390, light and dark, on the dev server and on the production build.
- Playwright on dev and production:
  - all 13 in-page links have targets and land at the 136 px offset below the sticky header (116 px on mobile);
  - no console or page errors;
  - the mobile menu has 4 links and closes;
  - no horizontal overflow or out-of-bounds elements at 320–1920 px (11 widths);
  - the demo-mode waitlist renders.
- No JavaScript and reduced motion: nothing in the page is left hidden or armed (once the CSS hero entrance finishes, about 1.5 s).
- Screenshots reviewed at 390, 768, 1024, 1440 (light) and 1440 (dark), plus viewport captures of the day-line at several scroll positions.

### Follow-ups
- Consider an in-app notification inbox. Until one exists, keep landing copy to "emailed when set up".
- Authenticated dashboard and module screens are still the originals (no database in this checkout).
- Optional: generate the student illustration (A02) and place it in the 09:40 chapter.

---

## 2026-10-04 23:05 +07:00 - v2: finish the landing (grid, role colours, product previews) and align auth/demo

**Agent:** Claude Sonnet 5.5 (Claude Code)
**Goal:** Per user feedback ("v2 is the better direction but looks unfinished; keep v3's grid and colour"), finish the `/v2` landing: replace the three empty image placeholders with real in-code visuals, bring in v3's planner grid and role colours, and make `/v2/auth` and `/v2/demo` look like part of the same page.

### Changes Made
- **Placeholders replaced.** A01 (timetable) and A03 (parent view) are now in-code previews built from fictional data and labelled "static example with sample data". The student illustration (A02) is not on the page; the assignment section uses a new assignment tracker instead. The A02 brief stays in `docs/V2_ASSET_PLAN.md` for an image model.
- **Grid from v3.** A bounded, faded 40px planner grid appears behind the hero art, on the timetable board (deep green, like v3's board), behind the attendance sheet, as the tinted field around the assignment and parent previews, in the feature and closing bands, and behind the illustration on auth/demo. A new hour ruler (06–21, marigold marker at 07:15) closes the hero.
- **Colour from v3.** The four role colours (diamond, circle, triangle, arch) are now shared tokens in `app/v2/v2.css` with a tint and a text-safe ink per role. They colour the hero role chips, the four role cards (with a "Sees" scope tag), the attendance statuses, the assignment steps and states, the parent view, and the demo role picker. Marigold is the highlight (marker swash under "More school.", sparkles, clash note).
- **Attendance sheet** now shows all four real statuses (present, sick, excused, absent) plus the in-app alert an absence sends to the student and linked parents (checked against `app/api/attendance/sessions/[id]/records/route.ts`).
- **Responsive previews** use container queries instead of viewport breakpoints (timetable: full names, short names with room, short names only; cards tighten below 440px). Fixes text collisions at tablet widths.
- **Auth and demo:** shared editorial `Wordmark`, Fraunces headlines, rust eyebrows, role chips and grid-framed artwork; the demo role rows use each role's colour and shape. Copy, forms, and behaviour are unchanged (still Indonesian).
- Moved the Fraunces `@font-face` into `app/v2/v2.css` so all `/v2` routes share it. Removed the now-dead placeholder CSS.
- Docs: `DESIGN_V2.md` rewritten to match; `V2_ASSET_PLAN.md` updated (A01/A03 shipped as previews, A02 optional with a placement note).

### Files Changed
- `components/v2/pages/Index.tsx`, `components/v2/pages/Index.module.css` — landing composition, role cards, attendance sheet, feature/closing bands, grid and token cleanup
- `components/v2/landing/TimetableBoard.tsx`, `AssignmentTracker.tsx`, `ParentView.tsx`, `DayRuler.tsx`, `RoleShape.tsx`, `Doodles.tsx`, `Visuals.module.css` — new visuals and their styles
- `components/v2/Wordmark.tsx`, `components/v2/Wordmark.module.css` — shared wordmark
- `components/v2/pages/Auth.tsx`, `components/v2/pages/Demo.tsx` — presentation only
- `app/v2/v2.css` — Fraunces font-face, role/marigold/grid tokens, `.v2-display`, `.v2-eyebrow`, `.v2-gridfield`
- `docs/DESIGN_V2.md`, `docs/V2_ASSET_PLAN.md`, `docs/build_logs.md`

### Git Instructions

**Stage these files:**
```bash
git add app/v2 components/v2 public/fonts public/illustrations docs/DESIGN_V2.md docs/V2_ASSET_PLAN.md docs/ILLUSTRATION_BRIEFS.md docs/illustrations docs/build_logs.md style.yaml style_v2.yaml
```

Note: the rest of v2 (from before this task) is still untracked, so `app/v2` and `components/v2` are staged whole. `proxy.ts` and `tests/unit/middleware-onboarding.unit.test.ts` hold uncommitted v2 and v3 changes; this task did not touch them.

**Suggested commit message:**
```
feat: selesaikan landing v2 dengan grid, warna peran, dan pratinjau produk

Tiga slot gambar kosong diganti pratinjau produk berbasis kode (jadwal,
tugas, tampilan orang tua) dengan data contoh. Grid perencana dan warna
peran dari v3 dibawa ke v2. Halaman auth dan demo disamakan tampilannya.
```

### Verification
- `npx eslint app/v2 components/v2` — clean.
- `tsc --noEmit` — no errors outside `tests/` (the `vi` global errors in tests were already there).
- `npx vitest run tests/unit/middleware-onboarding.unit.test.ts` — 13 passed.
- `next build` in an isolated copy with `NEXT_PUBLIC_DEMO_MODE_ENABLED=true` and a dummy `DATABASE_URL` — compiled, type-checked, 98 static pages generated.
- axe-core (WCAG 2 A/AA, 2.1 AA, best-practice) on `/v2` (1440 and 390, light and dark), `/v2/auth` (1440 light, 390 dark), `/v2/demo` (1440 light, 390 dark) — 0 violations.
- Playwright on the demo-mode production build: no console or page errors; one `h1`; entry links point at `/v2/demo`; all three nav anchors land at the 90px scroll offset; mobile menu opens and closes; waitlist form shows an honest error when the API fails (no database here); no horizontal overflow or out-of-bounds elements at 320, 360, 375, 414, 600, 768, 900, 1024, 1280, 1440, 1920px.
- Screenshots reviewed at 390, 768, 1024, and 1440px in light mode and at 1440px in dark mode (landing); auth and demo at 1440 and 390px, plus dark.

### Follow-ups
- Not reviewed: the authenticated dashboard and module pages (they still re-export the original screens inside a recoloured shell) and the full demo sign-in flow. This checkout has no database.
- The timetable and parent view are previews, not captures. Replace them with real screenshots once those screens are redesigned (see `docs/V2_ASSET_PLAN.md`).
- Optional: generate the student illustration (A02 brief) and place it under the assignment steps.
- Auth and demo still use Indonesian copy while the landing is English; align once the product's locale approach is decided.

---

## 2026-10-04 14:30 +07:00 - v3: green-yellow palette and new fonts

**Agent:** Claude Opus 5.5 (Claude Code)
**Goal:** Per user feedback, return v3 to the previous green and yellow scheme and try a different font, keeping the v3 layout and concept.

### Changes Made
- Palette: navy + orange replaced with forest green (`#155c45`, board `#0f3b2e`) + sunflower yellow (`#f8c537`) on cream (`#f6f3e9`). Added `--v3-primary` and `--v3-signal-line` tokens (yellow strokes on light surfaces). Siswa role colour is now coral so it doesn't clash with the signal. Light and dark themes both updated.
- Fonts: Bricolage Grotesque + Instrument Sans replaced with **Fraunces** (soft serif, green italics for emphasis) + **Plus Jakarta Sans** (Tokotype, Indonesia). JetBrains Mono stays for times and labels. The two old font files are deleted.
- Display letter-spacing and weights retuned for the serif; `font-stretch` removed (Fraunces has no width axis).
- `docs/DESIGN_V3.md` §1–5 updated to match.

### Files Changed
- `app/v3/fonts.ts`, `app/v3/v3.css`, `app/v3/fonts/*` (Fraunces normal + italic added; Bricolage + Instrument Sans removed; OFL.txt updated)
- `components/v3/landing/Landing.module.css`, `components/v3/landing/SchoolDayBoard.module.css` — colours and type
- `docs/DESIGN_V3.md`, `docs/build_logs.md`

### Git Instructions

**Stage these files:**
```bash
git add app/v3 components/v3 docs/DESIGN_V3.md docs/build_logs.md
```

**Suggested commit message:**
```
style: palet hijau-kuning dan font Fraunces + Plus Jakarta Sans untuk v3
```

### Verification
- `npx eslint app/v3 components/v3` — clean.
- Manual in the browser at 1440px and 390px, light/dark: hero, board, roles, modules, terms, CTA, footer. No horizontal overflow on mobile.

### Follow-ups
- Same as the previous entry (`/v3/demo`, `/v3/auth`, dashboard shell, OG image).

---

## 2026-10-04 13:55 +07:00 - Landing page v3 ("Sinyal") di /v3

**Agent:** Claude Opus 5.5 (Claude Code)
**Goal:** A from-scratch v3 design direction for Schoolio, starting with a new landing page at `/v3`. It shares nothing with v1/v2 styling and is meant to be rolled out to the rest of the product next.

### Changes Made
- New direction "Sinyal" with the headline "Catat sekali. Yang perlu tahu, langsung tahu.": navy + one signal orange, a colour and shape per role, Bricolage Grotesque / Instrument Sans / JetBrains Mono (self-hosted, OFL).
- New `/v3` route with tokens scoped through `:root:has(.v3-root)` (the same pattern as v2), shadcn tokens remapped, dark mode.
- Landing sections: hero with a notification stack, an interactive "Satu hari di SMA Al Hikmah Nusantara" board (6 moments × 4 roles, wires/signal animation, WAI-ARIA tabs, autoplay with pause rules, swipeable card row on phones), struck-through before/after list, role cards + "Siapa melihat apa" access matrix (cards on phones), module index by academic-year phase, Indonesian terms, cloud vs self-host + security list, FAQ, CTA (waitlist form in demo mode), footer with a giant wordmark.
- All product claims checked against PRODUCT.md §6, TECHNICAL.md §6 and the notification routes (attendance/assignments/submissions). The board uses the public demo cast.
- `proxy.ts`: added `/v3` to the matcher so the landing gets the CSRF cookie the waitlist form needs. New unit test.
- `docs/DESIGN_V3.md`: principles, tokens, type, motion, components, and the rollout plan.

### Files Changed
- `app/v3/layout.tsx`, `app/v3/page.tsx`, `app/v3/fonts.ts`, `app/v3/v3.css` — new v3 route, fonts and theme
- `app/v3/fonts/*` — 3 woff2 files + `OFL.txt`
- `components/v3/Logo.tsx` — v3 wordmark
- `components/v3/landing/*` — Landing, SiteHeader, SchoolDayBoard (+ data in `school-day.tsx`), Reveal, WaitlistForm, `content.ts`, CSS modules
- `proxy.ts` — `/v3` added to the matcher
- `tests/unit/middleware-onboarding.unit.test.ts` — test for the `/v3` matcher + CSRF cookie
- `docs/DESIGN_V3.md` — new
- `docs/build_logs.md` — this entry

### Git Instructions

**Stage these files:**
```bash
git add app/v3 components/v3 docs/DESIGN_V3.md docs/build_logs.md proxy.ts tests/unit/middleware-onboarding.unit.test.ts
```

Note: `proxy.ts` and `tests/unit/middleware-onboarding.unit.test.ts` also contain uncommitted v2 changes from before this task. Commit v2 first, or use `git add -p` on those two files to take only the `/v3` lines.

**Suggested commit message:**
```
feat: landing page v3 "Sinyal" di /v3

Arah desain baru: biru dongker + satu warna sinyal, papan "satu hari di
sekolah" interaktif, matriks akses per peran, dan font self-host.
/v3 masuk matcher proxy agar cookie CSRF tersedia untuk form daftar tunggu.
```

### Verification
- `npx eslint app/v3 components/v3 proxy.ts tests/unit/middleware-onboarding.unit.test.ts` — clean.
- `npx tsc --noEmit` — no errors outside `tests/` (the `vi` global errors in tests were already there).
- `npx vitest run` — 123 tests passed; 6 suites failed to load because this checkout has no `DATABASE_URL` (environment, unrelated).
- `next build` in an isolated copy with `NEXT_PUBLIC_DEMO_MODE_ENABLED=true` — succeeded, `/v3` prerendered as static.
- Manual in the browser: 1440px and 390px, light/dark, board autoplay/tabs/swipe, CSRF cookie issued on `/v3`, waitlist reaching the API (500 only because the isolated build had no database; the UI shows the Indonesian fallback message).

### Follow-ups
- Build `/v3/demo`, `/v3/auth`, and the v3 dashboard shell (see DESIGN_V3.md §7). Until then the landing CTAs point to `/demo` and `/auth`.
- Open Graph image for `/v3`.

---

## 2026-05-05 — Documentation restructuring

**Agent:** Claude Opus 4.6
**Goal:** Audit, consolidate, and restructure all project documentation into 6 clear source-of-truth documents for future AI agent continuity.

### Changes Made
- Created `docs/PRODUCT.md` — product strategy, roadmap, positioning, acceptance criteria
- Created `docs/DESIGN.md` — merged design system (style guide + illustration + image lock + PLANS.md tokens)
- Created `docs/TECHNICAL.md` — architecture, 47 models, 95 API routes, RBAC, auth, conventions
- Created `docs/AGENT_HANDOFF.md` — explicit AI agent workflow protocol
- Rewrote `docs/build_logs.md` — enhanced format with staging/commit instructions
- Rewrote `llms.txt` — updated to point to new doc structure
- Old files to be deleted (content absorbed into new docs)

### Files Changed
- `docs/PRODUCT.md` — new file (product strategy and direction)
- `docs/DESIGN.md` — new file (complete design system reference)
- `docs/TECHNICAL.md` — new file (technical architecture reference)
- `docs/AGENT_HANDOFF.md` — new file (AI agent workflow protocol)
- `docs/build_logs.md` — rewritten with new format + preserved history
- `llms.txt` — rewritten to point to new structure
- `docs/PLANS.md` — to be deleted (content distributed to new docs)
- `docs/README.md` — to be deleted (replaced by AGENT_HANDOFF.md)
- `docs/ILLUSTRATION_GUIDE.md` — to be deleted (absorbed into DESIGN.md)
- `docs/IMAGE_STYLE_LOCK.yaml` — to be deleted (absorbed into DESIGN.md)
- `overview.md` — to be deleted (absorbed into PRODUCT.md)
- `schoolio_design_system_style_guide.md` — to be deleted (absorbed into DESIGN.md)

### Git Instructions

**Stage the new/modified files:**
```bash
git add docs/PRODUCT.md docs/DESIGN.md docs/TECHNICAL.md docs/AGENT_HANDOFF.md docs/build_logs.md llms.txt
```

**Then remove the old files:**
```bash
git rm docs/PLANS.md docs/README.md docs/ILLUSTRATION_GUIDE.md docs/IMAGE_STYLE_LOCK.yaml overview.md schoolio_design_system_style_guide.md
```

**Suggested commit message:**
```
docs: restructure documentation into 6 source-of-truth documents

Decomposed monolithic PLANS.md into focused documents:
- PRODUCT.md (strategy, roadmap, priorities)
- DESIGN.md (merged design system + illustration + image style)
- TECHNICAL.md (architecture, models, API, RBAC, auth)
- AGENT_HANDOFF.md (AI agent workflow protocol)
- build_logs.md (enhanced format with staging/commit guidance)

Deleted redundant files whose content was absorbed.
```

### Verification
- All content from PLANS.md accounted for in new documents
- Design system fully merged from 3 source files
- No duplicate content across new documents
- BUILD_LOGS template includes explicit git staging instructions

### Follow-ups
- Align `app/globals.css` tokens with DESIGN.md warm-paper direction (current uses blue-primary)
- First implementation task: EmptyState component (see PRODUCT.md Phase 2)

---

## Historical Entries

- 2026-04-29: Wired the dashboard sidebar sign-out button to `POST /api/auth/logout` and redirected users back to `/auth`. Archived the leftover governance runtime from the active app by removing the admin menu entry, page, API routes, frontend handlers, tests, and active roadmap references while leaving `docs/archive/` intact as historical reference.

- 2026-04-29: Rebuilt `prisma/seed.ts` into a realistic school demo dataset for SMA Al Hikmah Nusantara. Added login-ready `AuthCredential` rows, teacher/student/parent relationships, schedules, assignments, attendance, forum, notifications, report-card examples, and published [docs/DEMO_CREDENTIALS.md](docs/DEMO_CREDENTIALS.md) with usable demo accounts.

- 2026-04-28: Removed obsolete governance readiness automation now that the old approval plan lives under `docs/archive/`. Deleted legacy governance sync/readiness scripts and CI workflows, cleaned active references from `llms.txt` and `docs/PLANS.md`, and restored archive docs to passive-reference status.

## 2026-04-25 14:44 +07:00 - Add AI entrypoint and build log workflow

- Agent/tool: Codex, `docs-writer` skill.
- Goal: Add a root AI handoff file and a durable workflow log for future AI agents.
- Changes made: Created `llms.txt`, created this build log, updated AI quick-start/workflow rules.
- Files changed: `llms.txt`, `docs/build_logs.md`, `docs/PLANS.md`, `docs/README.md`.
- Verification run: Confirmed files exist and references updated.

## 2026-04-25 14:55 +07:00 - Invalidate reset tokens after password change

- Agent/tool: Codex.
- Goal: Close P0 auth gap so password changes invalidate outstanding reset links.
- Changes made: Added shared reset-token invalidation helper, wired into change/reset flows, added tests.
- Files changed: `lib/password-reset.ts`, auth route files, related tests.
- Verification run: `npm run test`; `npm run lint`.

## 2026-04-25 15:01 +07:00 - Harden teacher subject/class authorization

- Agent/tool: Codex.
- Goal: Close P0 AUTHZ matrix gap for teacher-scoped subject/class management.
- Changes made: Made `canTeacherManageSubjectClass` tenant-aware, added tenant checks.
- Files changed: `lib/authz.ts`, schedule/material/attendance routes, related tests.
- Verification run: `npm run test`; `npm run lint`.

## 2026-04-25 15:05 +07:00 - Add P0 auth and upload rate limiting

- Agent/tool: Codex.
- Goal: Add rate limiting for high-risk endpoints.
- Changes made: Added in-memory token bucket, wired into auth and upload endpoints.
- Files changed: `lib/rate-limit.ts`, auth/upload route files, related tests.
- Verification run: `npm run test`; `npm run lint`.

## 2026-04-25 15:11 +07:00 - Add P0 CSRF middleware

- Agent/tool: Codex.
- Goal: Enforce double-submit CSRF protection.
- Changes made: Added CSRF utilities, middleware enforcement, client header sending.
- Files changed: `lib/csrf.ts`, `middleware.ts`, `lib/api-client.ts`, related tests.
- Verification run: `npm run test`; `npm run lint`.

## 2026-04-25 15:52 +07:00 - Restore production build gate

- Agent/tool: Codex.
- Goal: Make project compile cleanly under Next 16 + React 19 + TypeScript.
- Changes made: Migrated route params, fixed type mismatches, wrapped pages in Suspense.
- Files changed: Multiple route/component/lib files.
- Verification run: `npm run build`; `npm run test`.

## 2026-04-25 16:03 +07:00 - Add shared audit writer

- Agent/tool: Codex.
- Goal: Centralize audit writes for sensitive mutations.
- Changes made: Added `lib/audit.ts`, wired `recordAudit` into sensitive endpoints.
- Files changed: `lib/audit.ts`, sensitive API routes, related tests.
- Verification run: `npm run build`; `npm run test`.

## 2026-04-25 16:07 +07:00 - Tenant-scope schedule clash detection

- Agent/tool: Codex.
- Goal: Scope schedule clash validation by school.
- Changes made: Scoped academic-year resolution and overlap lookups by schoolId.
- Files changed: Schedule route files, related tests.
- Verification run: `npm run build`; `npm run test`.

## 2026-04-25 16:11 +07:00 - Harden attendance session uniqueness

- Agent/tool: Codex.
- Goal: Verify sessionKey cannot be client-bypassed.
- Changes made: Kept sessionKey server-generated only, scoped writes by school.
- Files changed: Attendance session routes, related tests.
- Verification run: `npm run build`; `npm run test`.

## 2026-04-25 16:14 +07:00 - Wire Resend notification email

- Agent/tool: Codex.
- Goal: Deliver notification email through Resend when configured.
- Changes made: Generalized Resend client, added notification templates, wired into notification service.
- Files changed: `lib/resend.ts`, `lib/notification-service.ts`, `lib/email-templates/notifications.ts`, tests.
- Verification run: `npm run build`; `npm run test`.

## 2026-04-25 17:12 +07:00 - Defer scanner security backlog

- Agent/tool: Codex.
- Goal: Reprioritize toward school usability over deeper security hardening.
- Changes made: Marked scanner and distributed rate limiting as deferred.
- Files changed: Documentation only.

## 2026-04-25 17:25 +07:00 - Add standalone landing page concept

- Agent/tool: Codex.
- Goal: Create standalone landing page HTML concept.
- Changes made: Added `landing-page.html`.
- Files changed: `landing-page.html`.

## 2026-04-25 17:53 +07:00 - Add and rewrite overview document

- Agent/tool: Codex.
- Goal: Create neutral product overview for stakeholders.
- Changes made: Added then rewrote `overview.md` to be factual product inventory.
- Files changed: `overview.md`.
