import { click, css, dots, guide, look, pick, row, step, type } from "../write";
import type { HelpPage } from "../types";

/* Kelas, Jurusan, dan Mata Pelajaran: susunan sekolahnya. */

const CLASSES = { at: "/dashboard/classes", as: "admin" } as const;
export const classes: HelpPage = {
  route: "/dashboard/classes",
  title: "Kelas",
  about: "Daftar kelas di tahun ajaran ini. Di sini kamu membuat kelas, menentukan wali kelas, dan melihat siapa saja siswanya.",
  roles: ["ADMIN"],
  guides: [
    guide(
      "classes-tour",
      "Mengenal halaman Kelas",
      CLASSES,
      step("Setiap baris adalah satu kelas, dengan wali kelas dan jumlah siswanya.", look(css("main .list"))),
      step("Tekan tingkatnya di sini kalau hanya mau melihat kelas 10, 11, atau 12.", click(css("[role=tab]", "Kelas 11"))),
      step("Tekan nama kelas untuk melihat daftar siswanya.", click("XI MIPA 1")),
      step("Ini semua siswa di kelas itu.", look(css("[role=dialog]"))),
    ),
    guide(
      "classes-add",
      "Membuat kelas baru",
      CLASSES,
      step("Tekan Tambah kelas.", click("Tambah kelas")),
      step("Pilih tingkatnya.", pick(css("#grade, [role=dialog] [role=combobox]"), "Kelas 10")),
      step("Tulis kelompoknya, misalnya 2 untuk kelas kedua di jurusan itu.", type(css("#section"), "2")),
      step("Pilih jurusannya. Kalau sekolahmu tidak punya jurusan, lewati saja.", pick(css("#major"), "MIPA")),
      step("Nama kelasnya terisi sendiri. Kalau kurang cocok, boleh diganti.", look(css("#name"))),
      step("Pilih wali kelasnya.", pick(css("#teacher"), "Hana Rosyidah")),
      step("Tekan Simpan. Setelah ini, masukkan siswanya lewat halaman Pengguna.", click("Simpan")),
    ),
    guide(
      "classes-homeroom",
      "Mengganti wali kelas",
      CLASSES,
      step("Tekan titik tiga di ujung baris kelasnya.", click(dots("X MIPA 1"))),
      step("Pilih Ubah.", click("Ubah")),
      step("Pilih guru yang jadi wali kelas baru.", pick(css("#teacher"), "Hana Rosyidah")),
      step("Tekan Simpan. Wali kelas baru langsung bisa melihat rapor kelas ini.", click("Simpan")),
    ),
    guide(
      "classes-delete",
      "Menghapus kelas",
      CLASSES,
      step("Tekan titik tiga di ujung baris kelasnya.", click(dots("XII IPS 1"))),
      step("Pilih Hapus.", click("Hapus")),
      step("Schoolio bertanya dulu. Yang sudah dihapus tidak bisa dikembalikan, jadi kalau ragu tekan Batal.", click("Batal")),
    ),
  ],
  asks: [
    { q: "Bagaimana memasukkan siswa ke kelas?", a: "Buka halaman Pengguna, tekan titik tiga di baris siswanya, pilih Ubah, lalu pilih kelasnya." },
    { q: "Tahun ajaran baru, apakah kelasnya dibuat lagi?", a: "Ya. Setiap tahun ajaran punya daftar kelas sendiri, supaya nilai tahun lalu tidak tercampur. Ganti dulu tahun ajarannya di Pengaturan, lalu buat kelasnya." },
    { q: "Apa itu wali kelas di Schoolio?", a: "Guru yang bertanggung jawab atas satu kelas. Wali kelas bisa melihat dan mencetak rapor kelasnya." },
  ],
};

const MAJORS = { at: "/dashboard/majors", as: "admin" } as const;
export const majors: HelpPage = {
  route: "/dashboard/majors",
  title: "Jurusan",
  about: "Daftar jurusan, misalnya MIPA, IPS, atau Rekayasa Perangkat Lunak. Kalau sekolahmu tidak punya jurusan, halaman ini boleh dilewati.",
  roles: ["ADMIN"],
  guides: [
    guide(
      "majors-tour",
      "Melihat isi sebuah jurusan",
      MAJORS,
      step("Setiap baris adalah satu jurusan, dengan jumlah guru, kelas, dan siswanya.", look(css("main .list"))),
      step("Tekan namanya untuk melihat isinya.", click(css(".list-row button", "Matematika"))),
      step("Di sini ada semua kelas dan guru di jurusan itu.", look(css("[role=dialog]"))),
    ),
    guide(
      "majors-add",
      "Membuat jurusan",
      MAJORS,
      step("Tekan Tambah jurusan.", click("Tambah jurusan")),
      step("Tulis nama lengkapnya.", type(css("#major-name"), "Bahasa dan Budaya")),
      step("Tulis singkatannya. Singkatan ini dipakai di nama kelas.", type(css("#major-code"), "BHS")),
      step("Tekan Simpan. Jurusannya sekarang bisa dipilih saat membuat kelas.", click("Simpan")),
    ),
    guide(
      "majors-teachers",
      "Memilih guru jurusan",
      MAJORS,
      step("Tekan titik tiga di ujung baris jurusannya.", click(css(".list-row .row-menu"))),
      step("Pilih Atur guru.", click("Atur guru")),
      step("Centang guru yang mengajar di jurusan ini. Satu guru boleh ada di beberapa jurusan.", click(css("[role=dialog] label", "Ahmad Fauzan"))),
      step("Tekan Simpan.", click("Simpan")),
    ),
    guide(
      "majors-edit",
      "Mengubah atau menghapus jurusan",
      MAJORS,
      step("Tekan titik tiga di ujung baris jurusannya.", click(css(".list-row .row-menu"))),
      step("Pilih Ubah untuk memperbaiki nama atau singkatannya.", click("Ubah")),
      step("Perbaiki tulisannya.", type(css("#major-description"), "Untuk siswa yang menyukai sejarah, ekonomi, dan hubungan antar manusia")),
      step("Tekan Simpan. Untuk menghapus, pilih Hapus di menu titik tiga yang sama.", click("Simpan")),
    ),
  ],
  asks: [
    { q: "Sekolahku SMP. Perlu mengisi jurusan?", a: "Tidak perlu. Lewati saja halaman ini. Saat membuat kelas, bagian jurusannya boleh dikosongkan." },
    { q: "Kenapa jurusannya tidak bisa dihapus?", a: "Karena masih ada kelas di dalamnya. Pindahkan dulu kelasnya ke jurusan lain lewat halaman Kelas." },
  ],
};

const SUBJECTS = { at: "/dashboard/subjects", as: "admin" } as const;
export const subjects: HelpPage = {
  route: "/dashboard/subjects",
  title: "Mata Pelajaran",
  about: "Daftar pelajaran di sekolahmu dan siapa saja gurunya. Guru baru bisa memberi tugas dan nilai kalau namanya ada di pelajaran itu.",
  roles: ["ADMIN"],
  guides: [
    guide(
      "subjects-tour",
      "Mengenal halaman Mata Pelajaran",
      SUBJECTS,
      step("Setiap baris adalah satu pelajaran, lengkap dengan nama gurunya.", look(css("main .list"))),
      step("Tekan salah satu kelompok di sini untuk melihat pelajaran sejenis saja.", look(css("main [role=tablist]"))),
      step("Atau ketik nama pelajarannya.", type(css("main input[type=search], main input"), "Fis"), look(css("main .list"))),
    ),
    guide(
      "subjects-add",
      "Menambah mata pelajaran",
      SUBJECTS,
      step("Tekan Tambah mata pelajaran.", click("Tambah mata pelajaran")),
      step("Tulis nama pelajarannya.", type(css("#name"), "Seni Musik")),
      step("Tulis kode pendeknya, misalnya tiga huruf.", type(css("#code"), "MUS")),
      step("Pilih kategorinya.", pick(css("#category"), "Seni")),
      step("Biarkan tercentang kalau pelajaran ini untuk semua jurusan.", look(css("[role=dialog] label", "Berlaku untuk semua jurusan"))),
      step("Tekan Simpan. Langkah berikutnya: pilih gurunya.", click("Simpan")),
    ),
    guide(
      "subjects-teachers",
      "Memilih guru sebuah pelajaran",
      SUBJECTS,
      step("Tekan titik tiga di ujung baris pelajarannya.", click(dots("Fisika"))),
      step("Pilih Atur guru.", click("Atur guru")),
      step("Cari nama gurunya.", type(css("[aria-label='Cari guru']"), "Hana")),
      step("Centang namanya.", click(css("[role=dialog] label", "Hana Rosyidah"))),
      step("Tekan Simpan. Guru itu sekarang bisa memberi tugas, materi, dan nilai di pelajaran ini.", click(css("[role=dialog] button", "Simpan"))),
    ),
    guide(
      "subjects-edit",
      "Mengubah atau menghapus pelajaran",
      SUBJECTS,
      step("Tekan titik tiga di ujung baris pelajarannya.", click(dots("Fisika"))),
      step("Pilih Ubah untuk memperbaiki datanya.", click("Ubah")),
      step("Perbaiki yang perlu, misalnya keterangannya.", type(css("#description"), "Termasuk praktikum di laboratorium")),
      step("Tekan Simpan. Untuk menghapus, pilih Hapus di menu titik tiga yang sama.", click("Simpan")),
      step("Perubahannya langsung terlihat di daftar.", look(row("Fisika"))),
    ),
  ],
  asks: [
    { q: "Seorang guru tidak bisa membuat tugas. Kenapa?", a: "Kemungkinan namanya belum dicentang di pelajaran itu, atau belum punya jadwal mengajar. Periksa Atur guru di halaman ini, lalu periksa halaman Jadwal." },
    { q: "Boleh lebih dari satu guru untuk satu pelajaran?", a: "Boleh. Centang semua gurunya. Siapa mengajar di kelas mana diatur di halaman Jadwal." },
  ],
};
