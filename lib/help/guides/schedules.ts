import { OTHER_CHILD, click, css, desktop, dots, guide, look, on, phone, pick, step } from "../write";
import type { HelpPage } from "../types";

const ADMIN = { at: "/dashboard/schedules", as: "admin", roles: ["ADMIN" as const] } as const;
const TABLE = on(css(".week-table"), css(".week-strip"));

export const schedules: HelpPage = {
  route: "/dashboard/schedules",
  title: "Jadwal",
  about: {
    ADMIN: "Jadwal pelajaran semua kelas. Cukup disusun sekali, lalu berulang setiap pekan. Guru, siswa, dan orang tua melihat jadwalnya dari sini.",
    TEACHER: "Jadwal mengajarmu dalam seminggu. Yang menyusunnya admin sekolah.",
    STUDENT: "Jadwal pelajaran kelasmu dalam seminggu.",
    PARENT: "Jadwal pelajaran anakmu dalam seminggu.",
  },
  guides: [
    guide(
      "schedules-read",
      "Membaca jadwal",
      { ...ADMIN, roles: undefined, perRole: true },
      step(
        on("Setiap kolom adalah satu hari. Urut dari pagi di atas sampai siang di bawah.", "Ini pelajaran hari ini, urut dari pagi sampai siang."),
        look(TABLE),
      ),
      step(
        on("Tekan nama harinya untuk melihat rinciannya: jam, ruangan, dan gurunya.", "Tekan hari lain di atas untuk melihat pelajarannya."),
        desktop(click(css(".week-table h2 button", "Rabu"))),
        phone(click(css(".week-strip .days button", "Rab"))),
      ),
      step(
        on("Tutup lagi dengan tanda silang di pojok.", "Pelajaran hari itu langsung tampil."),
        desktop(click("Tutup")),
        phone(look(css(".week-strip ol"))),
      ),
      step("Tekan panah ini untuk melihat pekan berikutnya.", click("Pekan berikutnya")),
      step("Tekan Pekan ini untuk kembali.", click("Pekan ini")),
    ),
    guide(
      "schedules-add",
      "Menambah pelajaran ke jadwal",
      ADMIN,
      step("Pilih dulu kelas yang mau disusun jadwalnya.", pick(css("[aria-label='Filter kelas']"), "X MIPA 1")),
      step("Tekan Tambah jadwal.", click("Tambah jadwal")),
      step("Pilih mata pelajarannya.", pick(css("#schedule-subject"), "Informatika")),
      step("Pilih gurunya. Yang mengajar pelajaran itu ada paling atas.", pick(css("#schedule-teacher"), "Hana Rosyidah")),
      step("Pilih harinya.", pick(css("#schedule-day"), "Sabtu")),
      step("Pilih jam mulainya.", pick(css("#schedule-template"), "Jam 7")),
      step("Kalau lebih dari satu jam pelajaran, pilih juga jam terakhirnya.", pick(css("#schedule-template-secondary"), "Jam 8")),
      step("Tekan Simpan. Pelajarannya langsung berulang setiap pekan, tidak perlu dibuat lagi.", click("Simpan")),
    ),
    guide(
      "schedules-clash",
      "Kalau jadwalnya bentrok",
      ADMIN,
      step("Schoolio menjaga supaya satu kelas tidak punya dua pelajaran di jam yang sama. Tekan Tambah jadwal.", click("Tambah jadwal")),
      step("Misalnya kamu memilih hari Senin.", pick(css("#schedule-subject"), "Informatika"), pick(css("#schedule-day"), "Senin")),
      step("Lalu jam pertama, padahal jam itu sudah terisi.", pick(css("#schedule-template"), "Jam 1")),
      step("Muncul peringatan pelajaran apa yang bentrok. Pilih jam atau hari lain sampai peringatannya hilang.", look(css("[role=dialog] [role=alert], [role=dialog] .text-destructive"))),
      step("Hari Sabtu siang masih kosong, jadi peringatannya hilang dan jadwalnya bisa disimpan.", pick(css("#schedule-day"), "Sabtu"), pick(css("#schedule-template"), "Jam 7")),
    ),
    guide(
      "schedules-edit",
      "Mengganti guru, jam, atau menghapus",
      ADMIN,
      step(
        "Pilih kelasnya, lalu tekan hari pelajarannya.",
        look(css("[aria-label='Filter kelas']")),
        desktop(click(css(".week-table h2 button", "Senin"))),
        phone(click(css(".week-strip .days button", "Sen"))),
      ),
      step("Tekan titik tiga di pelajaran yang mau diubah.", click(dots("Geografi"))),
      step("Pilih Ubah. Kalau pelajarannya tidak ada lagi, pilih Hapus.", click("Ubah")),
      step("Ganti yang perlu, misalnya gurunya.", pick(css("#schedule-teacher"), "Mira Lestari")),
      step("Tekan Simpan. Absensi yang sudah tercatat tidak berubah.", click("Simpan")),
    ),
    guide(
      "schedules-substitute",
      "Menunjuk guru pengganti",
      ADMIN,
      step("Kalau ada guru yang sakit atau izin hari ini, kotak ini muncul sendiri.", look(css("main .rounded-lg, main [class*=card]", "Butuh guru pengganti hari ini"))),
      step("Pilih guru penggantinya. Guru yang sedang mengajar di jam itu tidak bisa dipilih.", pick(css("[aria-label^='Pilih guru pengganti']"), "Nanda Putra")),
      step("Tekan Tetapkan. Guru itu sekarang bisa mengisi absensi kelasnya.", click("Tetapkan")),
    ),
  ],
  asks: [
    { q: "Apakah jadwal harus dibuat lagi setiap minggu?", a: "Tidak. Sekali disimpan, pelajarannya muncul di setiap pekan sampai semester selesai.", roles: ["ADMIN"] },
    { q: "Pilihan jam pelajarannya salah. Di mana menggantinya?", a: "Di halaman Pengaturan, bagian Jam pelajaran.", roles: ["ADMIN"] },
    { q: "Jadwalku salah. Bagaimana memperbaikinya?", a: "Hanya admin sekolah yang bisa mengubah jadwal. Beri tahu admin hari, jam, dan kelas yang salah.", roles: ["TEACHER", "STUDENT", "PARENT"] },
    { q: "Apa tulisan Tugas di bawah nama pelajaran?", a: "Tugas dari pelajaran itu yang batas waktunya belum lewat. Rinciannya ada di halaman Tugas.", roles: ["TEACHER", "STUDENT", "PARENT"] },
    OTHER_CHILD,
    { q: "Kenapa ada hari yang tertulis Libur?", a: "Karena hari itu hari libur di Kalender sekolah. Pelajarannya tidak berjalan di hari itu." },
  ],
};
