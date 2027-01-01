import { OTHER_CHILD, click, css, guide, look, on, pick, step, type } from "../write";
import type { HelpPage } from "../types";

const TEACHER = { at: "/dashboard/attendance", as: "teacher", roles: ["TEACHER" as const] } as const;
const ADMIN = { at: "/dashboard/attendance", as: "admin", roles: ["ADMIN" as const] } as const;
const SCREEN = on(css("main .month"), css("main .month"));
const answer = (name: string, status: string) => click(css(`[aria-label='Kehadiran ${name}'] button`, status));

export const attendance: HelpPage = {
  route: "/dashboard/attendance",
  title: { ADMIN: "Absensi", TEACHER: "Absensi", STUDENT: "Kehadiran", PARENT: "Kehadiran" },
  about: {
    ADMIN: "Catatan kehadiran semua siswa dan guru, bulan demi bulan. Yang mengisi absensi siswa adalah gurunya.",
    TEACHER: "Tempat mencatat siapa yang hadir di pelajaranmu. Diisi setiap kali mengajar.",
    STUDENT: "Catatan kehadiranmu, bulan demi bulan. Yang mengisinya gurumu.",
    PARENT: "Catatan kehadiran anakmu, bulan demi bulan. Yang mengisinya gurunya.",
  },
  guides: [
    guide(
      "attendance-take",
      "Mengisi absensi kelas",
      TEACHER,
      step("Pilih pelajarannya. Kalau hanya ada satu hari ini, sudah terpilih sendiri.", look(css("#attendance-session"))),
      step("Tekan Mulai pelajaran. Daftar siswanya muncul.", click("Mulai pelajaran")),
      step("Cara paling cepat: tekan Semua hadir dulu.", click("Semua hadir")),
      step("Lalu ubah siswa yang tidak masuk. Misalnya yang ini sakit.", answer("Ghea Maharani", "Sakit")),
      step("Alpa artinya tidak masuk tanpa kabar. Izin artinya sudah memberi tahu.", look(css("[aria-label='Kehadiran Ghea Maharani']"))),
      step("Tekan Simpan absensi. Orang tua siswa yang tidak hadir bisa langsung melihatnya.", click("Simpan absensi")),
    ),
    guide(
      "attendance-fix",
      "Memperbaiki absensi yang salah",
      TEACHER,
      step("Pilih pelajaran yang mau diperbaiki.", look(css("#attendance-session"))),
      step("Yang sudah kamu isi tadi tampil lagi di sini.", look(css("main .roster-head"))),
      step("Tekan pilihan yang benar. Misalnya, siswa ini ternyata izin.", answer("Hanifah Santoso", "Izin")),
      step("Tekan Simpan absensi lagi. Perbaikan hanya bisa dilakukan di hari yang sama.", click("Simpan absensi")),
    ),
    guide(
      "attendance-absent",
      "Kalau kamu sendiri tidak bisa mengajar",
      TEACHER,
      step("Tekan Saya tidak hadir.", click("Saya tidak hadir")),
      step("Pilih alasannya: sakit atau izin.", pick(css("#absent-type"), "Sakit")),
      step("Kalau perlu, tulis keterangannya.", type(css("#absent-note"), "Demam, sudah ke dokter")),
      step("Centang ini kalau kamu tidak masuk seharian.", click(css("#absent-all-day"))),
      step("Tekan Simpan. Admin langsung tahu dan bisa menunjuk guru pengganti.", click(css("main button", "Simpan"))),
    ),
    guide(
      "attendance-admin",
      "Melihat kehadiran seseorang",
      ADMIN,
      step("Pilih siswa atau guru.", look(css("[aria-label='Siswa atau guru']"))),
      step("Pilih namanya.", pick(css("[aria-label='Pilih siswa']"), "Alya Safitri")),
      step("Kotak-kotak ini adalah tanggal. Angkanya menunjukkan berapa pelajaran ia hadir, sakit, izin, atau alpa.", look(SCREEN)),
      step("Tekan panah ini untuk melihat bulan sebelumnya.", click("Bulan sebelumnya")),
    ),
    guide(
      "attendance-admin-teachers",
      "Melihat kehadiran guru",
      ADMIN,
      step("Ganti pilihan ini menjadi Guru.", pick(css("[aria-label='Siswa atau guru']"), "Guru")),
      step("Pilih nama gurunya.", pick(css("[aria-label='Pilih guru']"), "Deni Kurniawan")),
      step("Kalendernya sekarang menunjukkan kapan guru itu hadir, sakit, atau izin.", look(SCREEN)),
    ),
    guide(
      "attendance-student",
      "Membaca catatan kehadiran",
      { at: "/dashboard/attendance", as: "student", roles: ["STUDENT"] },
      step("Kotak-kotak ini adalah tanggal di bulan ini. Angkanya menunjukkan berapa pelajaran kamu hadir hari itu.", look(SCREEN)),
      step("Hari saat kamu tidak masuk ditulis lagi di daftar ini, lengkap dengan pelajarannya.", look(css("main .list"))),
      step("Tekan panah ini untuk melihat bulan sebelumnya.", click("Bulan sebelumnya")),
    ),
    guide(
      "attendance-parent",
      "Membaca catatan kehadiran",
      { at: "/dashboard/attendance", as: "parent", roles: ["PARENT"] },
      step("Kotak-kotak ini adalah tanggal di bulan ini. Angkanya menunjukkan berapa pelajaran anakmu hadir hari itu.", look(SCREEN)),
      step("Hari saat anakmu tidak masuk ditulis lagi di daftar ini, lengkap dengan pelajarannya.", look(css("main .list"))),
      step("Tekan panah ini untuk melihat bulan sebelumnya.", click("Bulan sebelumnya")),
    ),
  ],
  asks: [
    { q: "Apa beda sakit, izin, dan alpa?", a: "Sakit: tidak masuk karena sakit. Izin: tidak masuk, tapi sudah memberi tahu sekolah. Alpa: tidak masuk tanpa kabar apa pun." },
    { q: "Kenapa satu hari bisa punya beberapa catatan?", a: "Karena absensi diisi di setiap pelajaran. Kalau ada empat pelajaran, ada empat catatan di hari itu." },
    { q: "Catatannya salah. Siapa yang bisa memperbaiki?", a: "Gurunya, di hari yang sama. Kalau sudah lewat harinya, sampaikan ke gurunya atau ke admin sekolah.", roles: ["STUDENT", "PARENT"] },
    { q: "Aku lupa mengisi absensi kemarin. Masih bisa?", a: "Absensi hanya bisa diisi sampai pagi berikutnya. Kalau sudah lewat, hubungi admin sekolah.", roles: ["TEACHER"] },
    { q: "Aku ditunjuk jadi guru pengganti. Di mana mengisi absensinya?", a: "Di halaman ini juga. Pelajaran yang kamu gantikan ada di pilihan Pelajaran, bersama pelajaranmu sendiri.", roles: ["TEACHER"] },
    OTHER_CHILD,
    { q: "Anakku akan izin besok. Apa yang harus kulakukan?", a: "Beri tahu wali kelas atau gurunya seperti biasa. Gurunya yang mencatat izin itu di Schoolio, lalu tampil di halaman ini.", roles: ["PARENT"] },
  ],
};
