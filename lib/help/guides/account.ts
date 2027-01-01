import { click, css, dots, guide, look, step, tab, type } from "../write";
import type { HelpPage } from "../types";

/* Profil dan Pengaturan. */

const PROFILE = { at: "/dashboard/profile", as: "admin" } as const;
export const profile: HelpPage = {
  route: "/dashboard/profile",
  title: "Profil",
  about: {
    ADMIN: "Data dirimu, kata sandi, dan kabar apa saja yang mau kamu terima.",
    TEACHER: "Data dirimu, kata sandi, dan kabar apa saja yang mau kamu terima.",
    STUDENT: "Data dirimu, kata sandi, dan ID siswa yang dibutuhkan orang tuamu untuk mendaftar.",
    PARENT: "Data dirimu, kata sandi, dan daftar anak yang terhubung ke akunmu.",
  },
  guides: [
    guide(
      "profile-child",
      "Menghubungkan anak ke akunmu",
      { at: "/dashboard/profile", as: "parent", roles: ["PARENT"] },
      step("Tekan Anak.", click(tab("Anak"))),
      step("Anak yang sudah terhubung tampil di sini.", look(css("main"))),
      step("Minta anakmu membuka halaman Profil di akunnya, lalu kirim ID siswanya. Tempel di sini.", type(css("#child-id"), "ID-dari-profil-anak")),
      step("Tekan Hubungkan. Setelah itu kabarnya muncul di akunmu.", look(css("main button", "Hubungkan"))),
    ),
    guide(
      "profile-student-id",
      "Memberikan ID siswa ke orang tua",
      { at: "/dashboard/profile", as: "student", roles: ["STUDENT"] },
      step("Orang tuamu perlu ID siswa supaya akunnya terhubung denganmu. ID-nya ada di sini.", look(css("main button", "Salin"))),
      step("Tekan Salin.", click("Salin")),
      step("Kirim ke orang tuamu, misalnya lewat WhatsApp. Jangan berikan ke orang lain.", look(css("main"))),
    ),
    guide(
      "profile-edit",
      "Mengubah data diri",
      { ...PROFILE, perRole: true },
      step("Tekan kolom yang mau diubah, misalnya nomor telepon.", type(css("#phone"), "0812 3456 7890")),
      step("Isi juga alamatmu kalau belum ada.", type(css("#address"), "Jalan Melati 12, Bandung")),
      step("Tekan Simpan.", click("Simpan")),
    ),
    guide(
      "profile-password",
      "Mengganti kata sandi",
      { ...PROFILE, perRole: true },
      step("Tekan Kata sandi.", click(tab("Kata sandi"))),
      step("Tulis kata sandi yang sekarang.", type(css("#currentPassword"), "kata-sandi-lama")),
      step("Tulis kata sandi yang baru, paling sedikit 8 huruf atau angka.", type(css("#newPassword"), "KopiPagi2026")),
      step("Tulis sekali lagi, supaya yakin tidak salah ketik.", type(css("#confirmPassword"), "KopiPagi2026")),
      step("Tekan Ganti kata sandi. Perangkat lain yang memakai akunmu otomatis keluar.", look(css("main button", "Ganti kata sandi"))),
    ),
    guide(
      "profile-notifications",
      "Memilih kabar yang diterima",
      { ...PROFILE, perRole: true },
      step("Tekan Notifikasi.", click(tab("Notifikasi"))),
      step("Geser tombolnya untuk menyalakan atau mematikan sebuah kabar.", look(css("main [role=tabpanel]"))),
      step("Nyalakan yang ini kalau kabarnya juga mau dikirim ke email.", look(css("main [role=tabpanel] label, main [role=tabpanel] div", "Kirim juga ke email"))),
    ),
  ],
  asks: [
    { q: "Kata sandi seperti apa yang aman?", a: "Paling sedikit 8 huruf atau angka dan tidak mudah ditebak. Jangan memakai nama, tanggal lahir, atau kata sandi dari aplikasi lain." },
    { q: "Aku lupa kata sandi yang sekarang. Bagaimana menggantinya?", a: "Hubungi admin sekolah. Admin bisa mengembalikannya ke kata sandi awal, lalu kamu membuat yang baru saat masuk.", only: "self_host" },
    { q: "Aku lupa kata sandi yang sekarang. Bagaimana menggantinya? ", a: "Keluar dulu, lalu tekan Lupa kata sandi di halaman masuk. Petunjuknya dikirim ke emailmu.", only: "saas" },
    { q: "Namaku salah tulis. Bisa kuperbaiki sendiri?", a: "Bisa. Ubah di bagian Data diri, lalu tekan Simpan." },
  ],
};

const SETTINGS = { at: "/dashboard/settings", as: "admin" } as const;
export const settings: HelpPage = {
  route: "/dashboard/settings",
  title: "Pengaturan",
  about: "Data dasar sekolah: nama dan alamat, tahun ajaran, dan jam pelajaran. Biasanya hanya diubah di awal semester.",
  roles: ["ADMIN"],
  guides: [
    guide(
      "settings-school",
      "Mengubah data sekolah",
      SETTINGS,
      step("Bagian Sekolah berisi nama, alamat, dan kontak sekolahmu. Data ini tercetak di rapor.", look(css("main form"))),
      step("Ubah yang perlu, misalnya alamatnya.", type(css("#school-address"), "Jalan Pendidikan 45, Bandung")),
      step("Tekan Simpan.", click("Simpan")),
    ),
    guide(
      "settings-year-add",
      "Menambah tahun ajaran atau semester",
      SETTINGS,
      step("Tekan Tahun ajaran.", click(tab("Tahun ajaran"))),
      step("Tekan Tambah tahun ajaran.", click("Tambah tahun ajaran")),
      step("Tahun dan semester berikutnya sudah diisikan. Periksa tanggal mulai dan selesainya.", look(css("[role=dialog]"))),
      step("Tekan Simpan. Semester lama masih dipakai sampai kamu menggantinya.", click("Simpan")),
    ),
    guide(
      "settings-year-switch",
      "Berpindah ke semester baru",
      SETTINGS,
      step("Lakukan ini setelah rapor semester lama diterbitkan. Tekan Tahun ajaran.", click(tab("Tahun ajaran"))),
      step("Tekan titik tiga di semester yang mau dipakai.", click(dots("2026/2027 semester genap"))),
      step("Pilih Pakai sekarang.", click("Pakai sekarang")),
      step("Baca dulu penjelasannya. Nilai dan rapor baru dihitung untuk semester itu, dan yang lama tetap tersimpan. Kalau sudah yakin, tekan Pakai.", look(css("[role=dialog], [role=alertdialog]"))),
    ),
    guide(
      "settings-hours",
      "Mengatur jam pelajaran",
      SETTINGS,
      step("Tekan Jam pelajaran.", click(tab("Jam pelajaran"))),
      step("Setiap baris satu jam pelajaran: namanya, jam mulai, dan jam selesai.", look(css("main form"))),
      step("Tekan Tambah jam untuk membuat baris baru.", click("Tambah jam")),
      step("Jam istirahat ditandai dengan centang ini, supaya tidak bisa dipilih untuk pelajaran.", look(css("main form label", "Istirahat"))),
      step("Jangan lupa tekan Simpan. Jadwal yang sudah ada tidak ikut berubah.", click("Simpan")),
    ),
  ],
  asks: [
    { q: "Apa itu kode sekolah?", a: "Kode yang dipakai guru dan siswa untuk bergabung ke sekolahmu saat mendaftar sendiri. Kodenya ada di bagian Sekolah." },
    { q: "Kapan harus berganti tahun ajaran?", a: "Setelah semua nilai masuk dan rapor diterbitkan. Nilai, absensi, dan rapor semester lama tetap tersimpan dan masih bisa dibuka." },
    { q: "Kenapa kelas dan jadwalnya kosong setelah berganti tahun ajaran?", a: "Karena setiap tahun ajaran punya kelas dan jadwal sendiri. Buat kelasnya lagi di halaman Kelas. Kalau tertukar, pakai lagi tahun ajaran yang lama." },
  ],
};
