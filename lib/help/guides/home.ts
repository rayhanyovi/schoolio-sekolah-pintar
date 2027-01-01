import { box, click, css, desktop, guide, look, menu, on, phone, pick, step } from "../write";
import type { HelpPage } from "../types";

const HERE = { at: "/dashboard", as: "admin" } as const;

export const home: HelpPage = {
  route: "/dashboard",
  title: "Beranda",
  about: {
    ADMIN: "Halaman pertama setelah masuk. Isinya ringkasan sekolah hari ini, jadi kamu tahu apa yang perlu diurus dulu.",
    TEACHER: "Halaman pertama setelah masuk. Isinya jadwal mengajar hari ini, absensi yang belum diisi, dan jawaban yang menunggu dinilai.",
    STUDENT: "Halaman pertama setelah masuk. Isinya pelajaran hari ini, tugas yang harus dikerjakan, dan nilai terbaru.",
    PARENT: "Halaman pertama setelah masuk. Isinya kabar anakmu hari ini: hadir atau tidak, tugas yang belum selesai, dan nilai terbarunya.",
  },
  guides: [
    guide(
      "home-admin",
      "Mengenal Beranda",
      { ...HERE, roles: ["ADMIN"] },
      step("Kartu paling atas menunjukkan hal yang paling perlu diurus sekarang. Kalau ada tombolnya, tekan untuk langsung ke sana.", look(css(".first"))),
      step("Kelas saat ini: pelajaran apa yang sedang berjalan di tiap kelas, dan siapa gurunya.", look(box("Kelas saat ini"))),
      step("Kehadiran hari ini: berapa siswa yang hadir, sakit, izin, atau alpa. Alpa artinya tidak masuk tanpa kabar.", look(box("Kehadiran hari ini"))),
      step("Acara sekolah yang sudah dekat juga ditulis di sini.", look(css(".dash .box:has(.coming)"))),
    ),
    guide(
      "home-teacher",
      "Mengenal Beranda",
      { at: "/dashboard", as: "teacher", roles: ["TEACHER"] },
      step("Kartu paling atas mengingatkan hal yang belum selesai, misalnya absensi yang belum diisi. Tekan tombolnya untuk langsung mengerjakan.", look(css(".first"))),
      step("Mengajar hari ini: kelas mana saja yang kamu ajar hari ini, lengkap dengan jam dan ruangannya.", look(box("Mengajar hari ini"))),
      step("Menunggu dinilai: jawaban siswa yang sudah masuk. Tekan judulnya untuk mulai menilai.", look(box("Menunggu dinilai"))),
      step("Tugas berjalan: tugas yang sedang dikerjakan siswa dan kapan batas waktunya.", look(box("Tugas berjalan"))),
    ),
    guide(
      "home-student",
      "Mengenal Beranda",
      { at: "/dashboard", as: "student", roles: ["STUDENT"] },
      step("Kartu paling atas adalah tugas yang batas waktunya paling dekat. Tekan Kerjakan untuk langsung membukanya.", look(css(".first"))),
      step("Pelajaran hari ini: urut dari pagi, lengkap dengan guru dan ruangannya.", look(box("Pelajaran hari ini"))),
      step("Kehadiran minggu ini: apakah kamu tercatat hadir di tiap harinya.", look(box("Kehadiran minggu ini"))),
      step("Nilai yang baru keluar muncul di sini.", look(box("Nilai terbaru"))),
    ),
    guide(
      "home-parent",
      "Mengenal Beranda",
      { at: "/dashboard", as: "parent", roles: ["PARENT"] },
      step("Kartu paling atas adalah kabar terpenting hari ini, misalnya anakmu tercatat hadir, sakit, atau alpa. Alpa artinya tidak masuk tanpa kabar.", look(css(".first"))),
      step("Kehadiran minggu ini: catatan kehadirannya dari Senin sampai Sabtu.", look(box("Kehadiran minggu ini"))),
      step("Tugas yang menunggu: tugas sekolah yang belum dikumpulkan dan batas waktunya.", look(box("Tugas yang menunggu"))),
      step("Nilai yang baru keluar muncul di sini.", look(box("Nilai terbaru"))),
    ),
    guide(
      "home-children",
      "Kalau anakmu lebih dari satu",
      { at: "/dashboard", as: "parent", roles: ["PARENT"] },
      step("Beranda menampilkan kabar semua anakmu. Nama anaknya ditulis di setiap judul.", look(box("Kehadiran Alya minggu ini")), look(box("Kehadiran Farrel minggu ini"))),
      step("Di halaman lain yang tampil satu anak dulu. Misalnya, buka Nilai.", menu("Nilai")),
      step("Tekan nama anak di bagian atas, lalu pilih anak yang lain.", pick(css("[aria-label='Pilih anak']"), "Farrel Safitri")),
      step("Sekarang yang tampil nilai anak itu.", look(css("main .list"))),
      step("Pilihanmu diingat. Waktu kamu membuka Tugas, anaknya tetap sama.", menu("Tugas"), look(css("[aria-label='Pilih anak']"))),
    ),
    guide(
      "nav",
      "Pindah ke halaman lain",
      { ...HERE, perRole: true },
      step(
        on(
          "Semua halaman ada di daftar sebelah kiri. Halaman yang sedang dibuka diberi warna.",
          "Halaman yang paling sering dipakai ada di bilah paling bawah. Yang sedang dibuka diberi warna.",
        ),
        look(on(css(".rail nav"), css(".tabbar"))),
      ),
      step(
        on("Tekan salah satu untuk membukanya, misalnya Jadwal.", "Tekan Menu untuk melihat semua halaman, lalu pilih, misalnya Kalender."),
        desktop(menu("Jadwal")),
        phone(menu("Kalender")),
      ),
      step("Tekan Beranda kapan saja untuk kembali ke halaman pertama.", menu("Beranda")),
    ),
    guide(
      "bell",
      "Membaca pemberitahuan",
      { ...HERE, perRole: true },
      step("Titik merah di gambar lonceng artinya ada kabar baru untukmu.", look(css(".topbar .round"))),
      step("Tekan loncengnya. Kabar yang paling baru ada paling atas.", click(css(".topbar .round"))),
      step("Tekan judul sebuah kabar untuk membuka halaman yang dimaksud.", look(css(".inbox li"))),
      step("Kalau semua sudah dibaca, tekan Tandai sudah dibaca. Titik merahnya hilang.", click("Tandai sudah dibaca")),
    ),
    guide(
      "sign-out",
      "Keluar dari akun",
      { ...HERE, perRole: true },
      step(
        on("Tombol Keluar ada di pojok kiri bawah, di bawah namamu.", "Tekan Menu di pojok kanan bawah. Tombol Keluar ada di dalamnya."),
        desktop(look(css(".rail .me"))),
        phone(click(css(".tabbar button", "Menu"))),
      ),
      step("Tekan Keluar. Setelah itu orang lain tidak bisa membuka akunmu dari perangkat ini.", click("Keluar")),
    ),
  ],
  asks: [
    { q: "Apakah Schoolio bisa dibuka di HP?", a: "Bisa. Buka alamat yang sama di browser HP, misalnya Chrome atau Safari, lalu masuk dengan akun yang sama. Isinya selalu sama dengan yang di komputer." },
    { q: "Bagaimana supaya ada ikonnya di layar HP?", a: "Buka Schoolio di browser HP, tekan menu browser (titik tiga di Chrome, tombol bagikan di Safari), lalu pilih Tambahkan ke layar utama." },
    { q: "Tulisannya terlalu kecil. Bagaimana membesarkannya?", a: "Di komputer, tahan tombol Ctrl lalu tekan tanda tambah (+). Di Mac, tahan Command lalu tekan tambah. Di HP, cari pilihan ukuran teks di menu browser." },
    { q: "Di sekolah ada dua anakku. Apakah keduanya kelihatan?", a: "Ya, asal keduanya sudah terhubung ke akunmu. Kabar tiap anak ditulis dengan namanya. Cara menghubungkan anak ada di bantuan halaman Profil.", roles: ["PARENT"] },
    { q: "Aku salah menekan sesuatu. Apakah datanya rusak?", a: "Tidak. Menekan menu atau membuka halaman tidak mengubah apa pun. Data hanya berubah kalau kamu menekan tombol seperti Simpan, dan sebelum menghapus Schoolio selalu bertanya dulu." },
    { q: "Ada tulisan absensi belum diisi, padahal bukan tugasku. Harus bagaimana?", a: "Itu hanya pemberitahuan untuk admin. Yang mengisi tetap gurunya. Kamu bisa mengingatkan gurunya, atau membuka halaman Absensi untuk melihat rinciannya.", roles: ["ADMIN"] },
  ],
};
