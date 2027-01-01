import { click, css, dots, guide, look, pick, step, tab, type } from "../write";
import type { HelpPage } from "../types";

/* Kalender, Forum, dan Catatan. */

const CALENDAR = { at: "/dashboard/calendar", as: "admin" } as const;
export const calendar: HelpPage = {
  route: "/dashboard/calendar",
  title: "Kalender",
  about: {
    ADMIN: "Semua tanggal penting sekolah: ujian, libur, kegiatan, dan batas waktu. Semua orang di sekolah melihatnya.",
    TEACHER: "Semua tanggal penting sekolah. Kamu juga bisa menambah acara sendiri.",
    STUDENT: "Semua tanggal penting sekolah: ujian, libur, kegiatan, dan batas waktu.",
    PARENT: "Semua tanggal penting sekolah: ujian, libur, rapat orang tua, dan pembagian rapor.",
  },
  guides: [
    guide(
      "calendar-read",
      "Melihat acara sekolah",
      { ...CALENDAR, perRole: true },
      step("Titik berwarna artinya ada acara di tanggal itu.", look(css("main .month"))),
      step("Rincian acaranya ditulis di daftar ini.", look(css("main .list"))),
      step("Tekan panah ini untuk melihat bulan berikutnya.", click("Bulan berikutnya")),
      step("Hanya mau melihat kegiatan sekolah? Tekan Kegiatan.", click(tab("Kegiatan"))),
    ),
    guide(
      "calendar-add",
      "Menambah acara",
      { ...CALENDAR, perRole: true, roles: ["ADMIN", "TEACHER"] },
      step("Tekan Tambah acara.", click("Tambah acara")),
      step("Tulis nama acaranya.", type(css("#event-title"), "Pentas Seni")),
      step("Pilih jenisnya. Kalau dipilih Libur, pelajaran hari itu ikut ditandai libur di Jadwal.", pick(css("#event-type"), "Kegiatan")),
      step("Pilih tanggal mulainya.", type(css("#event-date"), "2026-11-21")),
      step("Kalau lebih dari sehari, isi juga tanggal selesainya.", look(css("#event-end"))),
      step("Tekan Simpan. Acaranya langsung terlihat oleh semua orang di sekolah.", click("Simpan")),
    ),
    guide(
      "calendar-edit",
      "Mengubah atau menghapus acara",
      { ...CALENDAR, roles: ["ADMIN"] },
      step("Cari acaranya di daftar, lalu tekan titik tiga.", click(dots("Batas Pengumpulan Nilai"))),
      step("Pilih Ubah. Kalau acaranya batal, pilih Hapus.", click("Ubah")),
      step("Perbaiki yang perlu, misalnya tanggalnya.", type(css("#event-date"), "2026-11-27")),
      step("Tekan Simpan.", click("Simpan")),
    ),
    guide(
      "calendar-edit-teacher",
      "Mengubah atau menghapus acara buatanmu",
      { at: "/dashboard/calendar", as: "teacher", roles: ["TEACHER"] },
      step("Acara yang kamu buat punya titik tiga di ujungnya. Tekan titik tiganya.", click(dots("Pengambilan Alat Praktikum"))),
      step("Pilih Ubah. Kalau acaranya batal, pilih Hapus.", click("Ubah")),
      step("Perbaiki yang perlu, misalnya tanggalnya.", type(css("#event-date"), "2026-11-20")),
      step("Tekan Simpan. Semua orang langsung melihat tanggal yang baru.", click("Simpan")),
      step("Acara lain tidak punya titik tiga, karena hanya admin sekolah yang bisa mengubahnya.", look(css("main .list"))),
    ),
  ],
  asks: [
    { q: "Kenapa aku tidak bisa mengubah sebuah acara?", a: "Guru hanya bisa mengubah acara yang dibuatnya sendiri. Acara lain diubah oleh admin sekolah.", roles: ["TEACHER"] },
    { q: "Apakah aku mendapat pengingat sebelum acaranya?", a: "Acara yang sudah dekat muncul di Beranda. Untuk tugas yang hampir habis waktunya, kabarnya ada di lonceng pemberitahuan." },
  ],
};

const STUDENT_FORUM = { at: "/dashboard/forum", as: "student" } as const;
export const forum: HelpPage = {
  route: "/dashboard/forum",
  title: "Forum",
  about: {
    TEACHER: "Tempat siswa bertanya soal pelajaran. Kamu bisa menjawab, menandai jawaban terbaik, dan menjaga diskusinya tetap tertib.",
    STUDENT: "Tempat bertanya soal pelajaran. Guru dan teman sekelasmu bisa ikut menjawab.",
  },
  roles: ["TEACHER", "STUDENT"],
  guides: [
    guide(
      "forum-start",
      "Mengajukan pertanyaan",
      { ...STUDENT_FORUM, roles: ["STUDENT"] },
      step("Tekan Mulai diskusi.", click("Mulai diskusi")),
      step("Pilih mata pelajarannya.", pick(css("#thread-subject"), "Fisika")),
      step("Tulis pertanyaannya dengan singkat.", type(css("#thread-title"), "Apa beda kelajuan dan kecepatan?")),
      step("Ceritakan bagian mana yang membingungkan, supaya mudah dijawab.", type(css("#thread-content"), "Di buku rumusnya mirip. Kapan memakai yang mana?")),
      step("Tekan Kirim. Kalau ada yang menjawab, kamu mendapat kabar di lonceng.", click("Kirim")),
    ),
    guide(
      "forum-own-best",
      "Memilih jawaban yang paling membantu",
      { ...STUDENT_FORUM, roles: ["STUDENT"] },
      step("Buka pertanyaan yang kamu tulis.", click(css(".list-row button", "Kenapa simpangan bandul"))),
      step("Baca balasannya. Tekan titik tiga di balasan yang paling membantu.", click(dots("balasan Deni Kurniawan"))),
      step("Tekan Pilih jadi jawaban terbaik. Teman yang bingung soal yang sama jadi cepat tahu jawabannya.", click("Pilih jadi jawaban terbaik")),
    ),
    guide(
      "forum-own-edit",
      "Memperbaiki atau menghapus pertanyaanmu",
      { ...STUDENT_FORUM, roles: ["STUDENT"] },
      step("Buka pertanyaan yang kamu tulis.", click(css(".list-row button", "Kenapa simpangan bandul"))),
      step("Tekan titik tiga di sebelah namamu.", click(dots("diskusi ini"))),
      step("Ubah untuk memperbaiki tulisannya. Hapus untuk membuangnya, dan semua balasannya ikut hilang.", look(css("[role=menu]"))),
      step("Misalnya, pilih Ubah.", click("Ubah")),
      step("Perbaiki judul atau isinya.", type(css("#thread-title"), "Kenapa simpangan bandul harus kecil?")),
      step("Tekan Simpan.", click(css("[role=dialog] button[type=submit]"))),
    ),
    guide(
      "forum-start-teacher",
      "Membuka diskusi untuk kelas",
      { at: "/dashboard/forum", as: "teacher", roles: ["TEACHER"] },
      step("Tekan Mulai diskusi.", click("Mulai diskusi")),
      step("Pilih mata pelajarannya.", pick(css("#thread-subject"), "Fisika")),
      step("Pilih kelas yang bisa melihatnya.", pick(css("#thread-class"), "X MIPA 1")),
      step("Tulis judulnya.", type(css("#thread-title"), "Persiapan praktikum hari Kamis")),
      step("Tulis isinya.", type(css("#thread-content"), "Tulis di sini kalau ada alat yang belum lengkap.")),
      step("Tekan Kirim. Siswa di kelas itu langsung bisa membalas.", click("Kirim")),
    ),
    guide(
      "forum-reply",
      "Membaca dan membalas",
      { ...STUDENT_FORUM, perRole: true, roles: ["TEACHER", "STUDENT"] },
      step("Tekan judul diskusi yang mau dibaca.", click(css(".list-row button", "Kenapa simpangan bandul"))),
      step("Pertanyaannya ada di atas, balasannya di bawah. Jawaban yang paling tepat diberi tanda Jawaban terbaik.", look(css("[role=dialog]"))),
      step("Tulis balasanmu di sini.", type(css("[aria-label=Balasan]"), "Terima kasih, sekarang jadi jelas.")),
      step("Tekan Kirim balasan.", click("Kirim balasan")),
    ),
    guide(
      "forum-best",
      "Menandai jawaban terbaik",
      { at: "/dashboard/forum", as: "teacher", roles: ["TEACHER"] },
      step("Buka diskusinya.", click(css(".list-row button", "Kenapa simpangan bandul"))),
      step("Tekan titik tiga di balasan yang paling tepat.", click(dots("balasan Deni Kurniawan"))),
      step("Tekan Pilih jadi jawaban terbaik. Siswa lain jadi tahu mana yang benar.", click("Pilih jadi jawaban terbaik")),
    ),
    guide(
      "forum-moderate",
      "Menyematkan, mengunci, atau menghapus",
      { at: "/dashboard/forum", as: "teacher", roles: ["TEACHER"] },
      step("Buka diskusinya.", click(css(".list-row button", "Kenapa simpangan bandul"))),
      step("Tekan titik tiga di sebelah nama penanyanya.", click(dots("diskusi ini"))),
      step("Sematkan di atas membuatnya selalu tampil paling atas. Kunci diskusi membuat orang tidak bisa membalas lagi.", look(css("[role=menu]"))),
      step("Misalnya, pilih Sematkan di atas.", click("Sematkan di atas")),
    ),
  ],
  asks: [
    { q: "Siapa saja yang bisa membaca tulisanku?", a: "Guru pelajaran itu dan siswa di kelas yang sama. Orang tua tidak bisa membuka Forum." },
    { q: "Apa gunanya tombol Suka?", a: "Untuk menunjukkan bahwa sebuah jawaban membantumu. Tidak berpengaruh ke nilai." },
    { q: "Balasanku salah tulis. Bisa diubah?", a: "Bisa. Tekan titik tiga di balasanmu, lalu pilih Ubah atau Hapus." },
  ],
};

const NOTES = { at: "/dashboard/notes", as: "student" } as const;
export const notes: HelpPage = {
  route: "/dashboard/notes",
  title: "Catatan",
  about: {
    TEACHER: "Tempat menyimpan catatanmu. Bisa untuk diri sendiri, bisa juga dibagikan ke satu kelas.",
    STUDENT: "Tempat menyimpan catatanmu, dan membaca catatan yang dibagikan ke kelasmu.",
  },
  roles: ["TEACHER", "STUDENT"],
  guides: [
    guide(
      "notes-create",
      "Membuat catatan",
      { ...NOTES, roles: ["STUDENT"] },
      step("Tekan Buat catatan.", click("Buat catatan")),
      step("Tulis judulnya.", type(css("#note-title"), "Rumus Usaha")),
      step("Tulis isinya.", type(css("#note-content"), "W = F x s. Gaya dikali jarak, satuannya joule.")),
      step("Pilih mata pelajarannya, supaya mudah dicari.", pick(css("#note-subject"), "Fisika")),
      step("Tekan Simpan.", click(css("[role=dialog] button[type=submit]"))),
    ),
    guide(
      "notes-own",
      "Membuat catatan untuk diri sendiri",
      { at: "/dashboard/notes", as: "teacher", roles: ["TEACHER"] },
      step("Tekan Buat catatan.", click("Buat catatan")),
      step("Tulis judulnya.", type(css("#note-title"), "Ide praktikum bulan depan")),
      step("Tulis isinya.", type(css("#note-content"), "Coba pegas dengan tiga beban berbeda. Cek dulu stok di lab.")),
      step("Di sini tertulis Hanya saya. Artinya siswa dan guru lain tidak bisa membacanya.", look(css("#note-reader"))),
      step("Tekan Simpan.", click(css("[role=dialog] button[type=submit]"))),
    ),
    guide(
      "notes-share",
      "Membagikan catatan ke kelas",
      { at: "/dashboard/notes", as: "teacher", roles: ["TEACHER"] },
      step("Tekan Buat catatan.", click("Buat catatan")),
      step("Tulis judulnya.", type(css("#note-title"), "Yang dibawa saat praktikum")),
      step("Tulis isinya.", type(css("#note-content"), "Jas lab, buku catatan, dan penggaris 30 cm.")),
      step("Di sini tentukan siapa yang bisa membaca. Pilih kelasnya.", pick(css("#note-reader"), "Kelas X MIPA 1")),
      step("Tekan Simpan. Siswa di kelas itu langsung bisa membacanya.", click(css("[role=dialog] button[type=submit]"))),
    ),
    guide(
      "notes-pin",
      "Menyematkan catatan penting",
      { ...NOTES, perRole: true, roles: ["TEACHER", "STUDENT"] },
      step("Tekan titik tiga di catatan yang penting.", click(css("article.note:nth-of-type(2) .row-menu"))),
      step("Pilih Sematkan. Catatan itu sekarang selalu tampil di bagian atas.", click("Sematkan")),
      step("Di menu yang sama ada Ubah untuk memperbaiki tulisannya, dan Hapus untuk membuangnya.", click(css("article.note .row-menu")), look(css("[role=menu]"))),
    ),
    guide(
      "notes-class",
      "Membaca catatan kelas",
      { ...NOTES, roles: ["STUDENT"] },
      step("Tekan Catatan kelas.", click(tab("Catatan kelas"))),
      step("Ini catatan yang dibagikan ke kelasmu.", look(css("article.note"))),
      step("Cari dengan mengetik sebagian isinya.", type(css("[aria-label='Cari catatan']"), "Sudut")),
    ),
  ],
  asks: [
    { q: "Apakah guru bisa membaca catatan pribadiku?", a: "Tidak. Catatan yang hanya untukmu tidak bisa dibuka orang lain.", roles: ["STUDENT"] },
    { q: "Di mana catatan yang sudah kubagikan?", a: "Tekan Catatan kelas di atas daftarnya. Catatan yang hanya untukmu ada di Catatan saya.", roles: ["TEACHER"] },
    { q: "Catatan yang sudah dihapus bisa kembali?", a: "Tidak bisa. Karena itu Schoolio bertanya dulu sebelum menghapus." },
  ],
};
