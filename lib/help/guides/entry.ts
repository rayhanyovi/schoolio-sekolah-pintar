import { click, css, guide, look, step, type } from "../write";
import type { HelpPage } from "../types";

/* Halaman sebelum masuk ke dasbor. */

const AUTH = { at: "/auth", as: null } as const;
export const auth: HelpPage = {
  route: "/auth",
  title: "Masuk",
  about: "Pintu masuk Schoolio. Kalau sekolah sudah membuatkan akun, langsung masuk. Kalau belum, daftar dulu.",
  guides: [
    guide(
      "auth-login",
      "Masuk ke akunmu",
      AUTH,
      step("Tulis email atau nama pengguna dari sekolahmu.", type(css("#identifier"), "guru.deni@demo.schoolio.id")),
      step("Tulis kata sandinya. Huruf besar dan kecil dibedakan.", type(css("#password"), "kata-sandi-kamu")),
      step("Mau melihat yang kamu ketik? Tekan gambar mata.", click(css(".secret button"))),
      step("Tekan Masuk.", look(css("main button[type=submit]"))),
    ),
    guide(
      "auth-register",
      "Membuat akun baru",
      AUTH,
      step("Kalau belum punya akun, tekan Daftar.", click(css("main .other button", "Daftar"))),
      step("Tulis emailmu. Pastikan email ini masih bisa kamu buka.", type(css("#identifier"), "sari.wulandari@demo.schoolio.id")),
      step("Buat kata sandi, paling sedikit 8 huruf atau angka.", type(css("#password"), "KopiPagi2026")),
      step("Tulis sekali lagi, supaya yakin tidak salah ketik.", type(css("#confirmPassword"), "KopiPagi2026")),
      step("Tekan Daftar. Setelah itu kamu memilih peran: admin, guru, siswa, atau orang tua.", click(css("main button[type=submit]"))),
    ),
    guide(
      "auth-forgot",
      "Kalau lupa kata sandi",
      { ...AUTH, only: "self_host" },
      step("Tekan Lupa kata sandi.", click("Lupa kata sandi?")),
      step("Tulis email akunmu.", type(css("#identifier"), "guru.deni@demo.schoolio.id")),
      step("Tekan tombol di bawahnya.", click(css("main button[type=submit]"))),
      step("Di sekolahmu, kata sandi dikembalikan oleh admin. Hubungi admin, lalu masuk dengan kata sandi awal.", look(css("main .sheet-in"))),
    ),
    guide(
      "auth-forgot-email",
      "Kalau lupa kata sandi",
      { ...AUTH, only: "saas" },
      step("Tekan Lupa kata sandi.", click("Lupa kata sandi?")),
      step("Tulis email akunmu.", type(css("#identifier"), "guru.deni@demo.schoolio.id")),
      step("Tekan Kirim petunjuk.", click(css("main button[type=submit]"))),
      step("Buka emailmu, lalu tekan tautan di dalamnya untuk membuat kata sandi baru.", look(css("main .sheet-in"))),
    ),
  ],
  asks: [
    { q: "Aku siswa atau orang tua. Dapat akunnya dari mana?", a: "Tanyakan dulu ke sekolah. Banyak sekolah sudah membuatkan akunnya. Kalau belum, daftar sendiri di sini: siswa memakai kode sekolah, orang tua memakai kode siswa." },
    { q: "Kata sandiku benar, tapi tidak bisa masuk. Kenapa?", a: "Periksa huruf besar dan kecilnya, dan pastikan Caps Lock mati. Periksa juga emailnya, jangan sampai ada spasi di belakang. Kalau masih gagal, hubungi admin sekolah." },
    { q: "Apakah Schoolio harus dipasang dulu?", a: "Tidak. Schoolio dibuka lewat browser seperti Chrome atau Safari, di komputer maupun HP." },
  ],
};

export const changePassword: HelpPage = {
  route: "/change-password",
  title: "Ganti kata sandi",
  about: "Halaman ini muncul karena akunmu masih memakai kata sandi dari sekolah. Ganti dulu dengan kata sandimu sendiri, supaya hanya kamu yang bisa masuk.",
  guides: [
    guide(
      "change-password",
      "Membuat kata sandi sendiri",
      { at: "/change-password", as: "firstday" },
      step("Tulis kata sandi dari sekolah, yang baru saja kamu pakai untuk masuk.", type(css("#currentPassword"), "SekolahBaru2026!")),
      step("Buat kata sandi baru, paling sedikit 8 huruf atau angka.", type(css("#newPassword"), "KopiPagi2026")),
      step("Tulis sekali lagi, supaya yakin tidak salah ketik.", type(css("#confirmPassword"), "KopiPagi2026")),
      step("Tekan Simpan kata sandi. Mulai sekarang, masuk dengan kata sandi yang baru.", look(css("main button[type=submit]"))),
    ),
  ],
  asks: [
    { q: "Apakah ini harus dilakukan setiap kali masuk?", a: "Tidak, cukup sekali. Halaman ini muncul lagi hanya kalau admin mengembalikan kata sandimu ke kata sandi awal." },
    { q: "Bagaimana supaya tidak lupa?", a: "Simpan kata sandinya di browser saat ditawari, atau tulis di tempat yang aman. Jangan ditempel di layar atau dikirim ke orang lain." },
  ],
};

export const onboarding: HelpPage = {
  route: "/onboarding",
  title: "Pengaturan awal",
  about: "Dilakukan sekali saja, setelah mendaftar. Pilih peranmu, lalu sambungkan akunmu ke sekolah.",
  guides: [
    guide(
      "onboarding-join",
      "Bergabung sebagai guru atau siswa",
      { at: "/onboarding", as: "newcomer" },
      step("Pilih peranmu. Setelah disimpan, peran tidak bisa diganti sendiri.", click(css(".role", "Siswa"))),
      step("Tulis kode sekolahmu. Kodenya diberikan oleh admin sekolah.", type(css("#schoolCode"), "SCH-ALHIKMAH")),
      step("Tekan Gabung.", click("Gabung")),
      step("Tulis nama lengkapmu.", type(css("#profileName"), "Raka Pratama")),
      step("Isi tanggal lahirmu.", type(css("#profileBirthDate"), "2010-04-12")),
      step("Tekan Selesai. Kamu langsung masuk ke Beranda.", click("Selesai")),
    ),
    guide(
      "onboarding-parent",
      "Bergabung sebagai orang tua",
      { at: "/onboarding", as: "newcomer" },
      step("Pilih Orang Tua.", click(css(".role", "Orang Tua"))),
      step("Tulis kode siswa. Kodenya ada di halaman Profil di akun anakmu, dengan nama ID siswa.", type(css("#studentCode"), "kode-dari-anakmu")),
      step("Tekan Hubungkan. Akunmu tersambung ke anakmu, lalu kamu mengisi nama dan tanggal lahir.", look(css("main button[type=submit]"))),
    ),
    guide(
      "onboarding-admin",
      "Menyiapkan sekolah baru sebagai admin",
      { at: "/onboarding", as: "newcomer" },
      step("Pilih Admin kalau kamu yang mengurus data sekolah.", click(css(".role", "Admin"))),
      step("Tekan Buat sekolah.", click("Buat sekolah")),
      step("Isi nama dan tanggal lahirmu, lalu tekan Lanjut.", type(css("#profileName"), "Dewi Anggraini"), type(css("#profileBirthDate"), "1986-09-20"), click("Lanjut")),
      step("Isi nama, email, dan alamat sekolahmu.", type(css("#schoolName"), "SMA Harapan Bangsa"), type(css("#schoolEmail"), "info@sekolah-contoh.sch.id"), type(css("#schoolAddress"), "Jalan Merdeka 10, Bandung"), click("Lanjut")),
      step("Isi tahun ajaran yang sedang berjalan.", type(css("#academicYear"), "2026/2027"), type(css("#yearStart"), "2026-07-13"), type(css("#yearEnd"), "2026-12-19"), click("Lanjut")),
      step("Pilih mata pelajarannya. Yang sudah gelap berarti sudah terpilih.", look(css("main fieldset")), click("Lanjut")),
      step("Jurusan boleh dilewati dulu.", click("Lewati dulu")),
      step("Kelas juga bisa dibuat nanti. Setelah ini sekolahmu siap dipakai.", click("Lewati dulu")),
    ),
  ],
  asks: [
    { q: "Dari mana aku mendapat kode sekolah?", a: "Dari admin sekolah. Admin bisa melihatnya di halaman Pengaturan, bagian Sekolah." },
    { q: "Di mana kode siswa untuk orang tua?", a: "Di akun anakmu: buka halaman Profil, lalu salin ID siswa. Kalau anakmu belum punya akun, minta kode undangan ke admin sekolah." },
    { q: "Aku salah memilih peran. Bagaimana?", a: "Sebelum menekan Gabung, tekan Ganti peran. Kalau sudah terlanjur, hubungi admin sekolah." },
  ],
};

export const demo: HelpPage = {
  route: "/demo",
  title: "Coba demo",
  about: "Sekolah contoh untuk mencoba Schoolio tanpa mendaftar. Datanya bukan data sungguhan, jadi bebas dicoba.",
  guides: [
    guide(
      "demo-start",
      "Mulai mencoba",
      { at: "/demo", as: null, only: "demo" },
      step("Pilih mau melihat Schoolio sebagai siapa. Tampilan tiap peran berbeda.", look(css(".roles"))),
      step("Tekan salah satunya, misalnya Guru.", click(css(".role", "Guru"))),
      step("Kamu langsung masuk. Bebas menekan dan mengisi apa saja, tidak ada yang rusak.", look(css("main"))),
    ),
  ],
  asks: [
    { q: "Apakah orang lain melihat yang kuubah?", a: "Tidak. Setiap browser punya sekolah contohnya sendiri." },
    { q: "Bagaimana mencoba peran lain?", a: "Tekan Keluar, lalu pilih peran yang lain." },
  ],
};
