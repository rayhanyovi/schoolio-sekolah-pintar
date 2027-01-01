import { OTHER_CHILD, click, css, guide, look, step, type } from "../write";
import type { HelpPage } from "../types";

/* Penilaian, Rapor, dan Laporan. */

const TEACHER = { at: "/dashboard/grades", as: "teacher", roles: ["TEACHER" as const] } as const;
export const grades: HelpPage = {
  route: "/dashboard/grades",
  title: { TEACHER: "Penilaian", STUDENT: "Nilai", PARENT: "Nilai" },
  about: {
    TEACHER: "Nilai akhir siswamu, dihitung sendiri oleh Schoolio dari tugas yang sudah kamu nilai.",
    STUDENT: "Semua nilaimu di semester ini, per mata pelajaran.",
    PARENT: "Semua nilai anakmu di semester ini, per mata pelajaran.",
  },
  roles: ["TEACHER", "STUDENT", "PARENT"],
  guides: [
    guide(
      "grades-read",
      "Membaca tabel nilai",
      TEACHER,
      step("Pilih kelas dan mata pelajarannya.", look(css("[aria-label='Kelas dan mata pelajaran']"))),
      step("Setiap baris satu siswa. Kolomnya nilai rata-rata PR, kuis, ujian, dan praktik.", look(css("table.marks"))),
      step("Nilai akhir dihitung sendiri. Di bawah 75 diberi tanda Perlu remedial.", look(css("table.marks tbody"))),
      step("Nilainya berubah sendiri setiap kali kamu menilai tugas. Tidak ada yang perlu diketik di sini.", look(css("table.marks"))),
    ),
    guide(
      "grades-weights",
      "Mengatur bobot nilai",
      TEACHER,
      step("Bobot menentukan mana yang paling berpengaruh ke nilai akhir. Tekan Ubah bobot.", click("Ubah bobot")),
      step("Misalnya PR diturunkan menjadi 20 persen.", type(css("#weight-HOMEWORK"), "20")),
      step("Kuis 20 persen.", type(css("#weight-QUIZ"), "20")),
      step("Ujian 40 persen, dan praktik 20 persen.", type(css("#weight-EXAM"), "40"), type(css("#weight-PRACTICAL"), "20")),
      step("Jumlah semuanya harus tepat 100 persen.", look(css("[role=dialog]"))),
      step("Tekan Simpan. Nilai akhir semua siswa langsung dihitung ulang.", click("Simpan")),
    ),
    guide(
      "grades-student",
      "Membaca nilaimu",
      { at: "/dashboard/grades", as: "student", roles: ["STUDENT"] },
      step("Ini nilai rata-ratamu di tiap pelajaran.", look(css("main .list"))),
      step("Nilai yang baru keluar ada di bagian Baru dinilai, lengkap dengan catatan dari gurumu.", look(css("main .noted"))),
    ),
    guide(
      "grades-parent",
      "Membaca nilai anak",
      { at: "/dashboard/grades", as: "parent", roles: ["PARENT"] },
      step("Ini nilai rata-rata anakmu di tiap pelajaran.", look(css("main .list"))),
      step("Nilai yang baru keluar ada di bagian Baru dinilai, lengkap dengan catatan dari gurunya.", look(css("main .noted"))),
    ),
  ],
  asks: [
    { q: "Kenapa kolom ujian masih kosong?", a: "Karena belum ada ujian yang dinilai. Bagian yang masih kosong tidak ikut dihitung, jadi tidak menurunkan nilai siswa.", roles: ["TEACHER"] },
    { q: "Nilai di sini sama dengan nilai rapor?", a: "Ini nilai sementara dan masih bisa berubah. Nilai rapor adalah nilai yang sudah diterbitkan sekolah di akhir semester. Lihat di halaman Rapor.", roles: ["STUDENT", "PARENT"] },
    OTHER_CHILD,
    { q: "Menurutku nilainya keliru. Harus ke mana?", a: "Tanyakan langsung ke guru pelajarannya. Kalau memang salah, gurunya bisa memperbaikinya dan nilainya langsung berubah di sini.", roles: ["STUDENT", "PARENT"] },
  ],
};

const ADMIN = { at: "/dashboard/report-cards", as: "admin", roles: ["ADMIN" as const] } as const;
export const reportCards: HelpPage = {
  route: "/dashboard/report-cards",
  title: "Rapor",
  about: {
    ADMIN: "Rapor semua kelas, per semester. Nilainya sudah dihitung dari halaman Penilaian. Tugasmu memeriksa, lalu menerbitkannya.",
    TEACHER: "Rapor kelas yang kamu walikan. Kamu bisa memeriksa dan mencetaknya. Yang menerbitkan admin sekolah.",
    STUDENT: "Rapormu setiap semester. Muncul setelah diterbitkan sekolah.",
    PARENT: "Rapor anakmu setiap semester. Muncul setelah diterbitkan sekolah.",
  },
  guides: [
    guide(
      "report-publish",
      "Menerbitkan rapor satu kelas",
      ADMIN,
      step("Pilih semesternya di sini.", look(css("[aria-label=Semester]"))),
      step("Tekan Buka di baris kelasnya.", click(css("[aria-label='Buka rapor X MIPA 1']"))),
      step("Periksa dulu. Ini masih hitungan sementara, siswa dan orang tua belum bisa melihatnya.", look(css("main .list"))),
      step("Kalau sudah benar, tekan Terbitkan.", click(css("main button", "Terbitkan"))),
      step("Tekan sekali lagi untuk yakin. Siswa dan orang tuanya langsung mendapat kabar.", click(css("[role=alertdialog] button:last-child, [role=dialog] button", "Terbitkan"))),
    ),
    guide(
      "report-print",
      "Mencetak rapor",
      ADMIN,
      step("Tekan Buka di baris kelasnya.", click(css("[aria-label='Buka rapor X MIPA 1']"))),
      step("Tekan Cetak semua untuk mencetak satu kelas sekaligus.", look(css("main button", "Cetak"))),
      step("Untuk satu siswa saja, tekan namanya dulu.", click(css("main .list-row button, main .list-row a", "Alya Safitri"))),
      step("Lalu tekan Cetak. Pilih Simpan sebagai PDF kalau tidak mau memakai kertas.", look(css("main button", "Cetak"))),
    ),
    guide(
      "report-homeroom",
      "Melihat rapor kelasmu",
      { at: "/dashboard/grades", as: "teacher", roles: ["TEACHER"] },
      step("Kalau kamu wali kelas, di halaman Penilaian ada tombol Rapor kelasku. Tekan.", click("Rapor kelasku")),
      step("Tekan Buka di baris kelasmu.", click("Buka rapor XI MIPA 1")),
      step("Ini nilai semua siswa di kelasmu.", look(css("main .list"))),
      step("Tekan nama siswa untuk melihat rapornya.", click(css("main .list-row button, main .list-row a", "Anindya Larasati"))),
      step("Dari sini rapornya bisa dicetak.", look(css(".report-card"))),
    ),
    guide(
      "report-student",
      "Membaca rapor",
      { at: "/dashboard/report-cards", as: "student", roles: ["STUDENT"] },
      step("Ini rapormu: nilai akhir setiap pelajaran, lalu rata-ratanya.", look(css(".report-card"))),
      step("Jumlah hari tidak masuk ditulis di bagian bawah.", look(css(".report-card > :last-child"))),
      step("Tekan Cetak untuk mencetaknya atau menyimpannya sebagai PDF.", look(css("main button", "Cetak"))),
    ),
    guide(
      "report-parent",
      "Membaca rapor anak",
      { at: "/dashboard/report-cards", as: "parent", roles: ["PARENT"] },
      step("Ini rapor anakmu: nilai akhir setiap pelajaran, lalu rata-ratanya.", look(css(".report-card"))),
      step("Jumlah hari tidak masuk ditulis di bagian bawah.", look(css(".report-card > :last-child"))),
      step("Tekan Cetak untuk mencetaknya atau menyimpannya sebagai PDF.", look(css("main button", "Cetak"))),
    ),
  ],
  asks: [
    { q: "Ada nilai yang berubah setelah rapor diterbitkan. Bagaimana?", a: "Buka lagi rapor kelasnya, lalu tekan Perbarui rapor. Selama belum ditekan, siswa masih melihat nilai yang lama.", roles: ["ADMIN"] },
    { q: "Kenapa rapor semester ini belum ada?", a: "Karena sekolah belum menerbitkannya. Kalau sudah terbit, kamu mendapat kabar di lonceng pemberitahuan.", roles: ["STUDENT", "PARENT"] },
    { q: "Bagaimana melihat rapor semester lalu?", a: "Tekan nama semester di atas rapornya, lalu pilih semester yang lain. Pilihan ini ada kalau rapor yang terbit sudah lebih dari satu.", roles: ["STUDENT", "PARENT"] },
    OTHER_CHILD,
    { q: "Bagaimana menyimpan rapor ke HP?", a: "Tekan Cetak. Di pilihan printer, pilih Simpan sebagai PDF, lalu tekan Simpan.", roles: ["STUDENT", "PARENT"] },
  ],
};

export const reportCardClass: HelpPage = {
  route: "/dashboard/report-cards/[classId]",
  title: "Rapor satu kelas",
  about: {
    ADMIN: "Rapor semua siswa di satu kelas. Dari sini rapor diperiksa, dicetak, dan diterbitkan.",
    TEACHER: "Rapor semua siswa di kelas yang kamu walikan. Dari sini rapor diperiksa dan dicetak.",
  },
  roles: ["ADMIN", "TEACHER"],
  guides: [
    guide(
      "report-class",
      "Memeriksa rapor tiap siswa",
      { at: "/dashboard/report-cards", as: "admin", roles: ["ADMIN"] },
      step("Buka kelasnya dari halaman Rapor.", click(css("[aria-label='Buka rapor X MIPA 1']"))),
      step("Setiap baris satu siswa, dengan nilai rata-ratanya.", look(css("main .list"))),
      step("Tekan namanya untuk melihat rapor lengkapnya.", click(css("main .list-row button, main .list-row a", "Alya Safitri"))),
      step("Periksa nilai setiap pelajarannya.", look(css(".report-card"))),
      step("Tekan ini untuk kembali ke daftar kelas.", click(css(".back-link"))),
    ),
    guide(
      "report-class-teacher",
      "Memeriksa rapor siswa di kelasmu",
      { at: "/dashboard/report-cards", as: "teacher", roles: ["TEACHER"] },
      step("Tekan Buka di baris kelasmu.", click(css("[aria-label='Buka rapor XI MIPA 1']"))),
      step("Setiap baris satu siswa, dengan nilai rata-ratanya.", look(css("main .list"))),
      step("Tekan namanya untuk melihat rapor lengkapnya.", click(css("main .list-row button, main .list-row a", "Anindya Larasati"))),
      step("Periksa nilai setiap pelajarannya. Kalau ada yang kosong, ingatkan guru pelajaran itu.", look(css(".report-card"))),
      step("Tekan Cetak kalau perlu salinan kertasnya. Yang menerbitkan rapor ke siswa adalah admin sekolah.", look(css("main button", "Cetak"))),
    ),
  ],
  asks: [
    { q: "Kenapa ada pelajaran tanpa nilai?", a: "Karena belum ada tugas yang dinilai di pelajaran itu. Ingatkan gurunya untuk menilai di halaman Tugas." },
    { q: "Siapa yang boleh menerbitkan rapor?", a: "Hanya admin sekolah. Wali kelas bisa memeriksa dan mencetak." },
  ],
};

export const analytics: HelpPage = {
  route: "/dashboard/analytics",
  title: "Laporan",
  about: "Ringkasan seluruh sekolah dalam angka: nilai, kehadiran, dan jumlah orangnya. Halaman ini hanya untuk dibaca.",
  roles: ["ADMIN"],
  guides: [
    guide(
      "analytics-read",
      "Membaca laporan sekolah",
      { at: "/dashboard/analytics", as: "admin" },
      step("Rata-rata nilai tiap pelajaran. Semakin panjang garisnya, semakin tinggi nilainya.", look(css("main section:has(.bar), main .list"))),
      step("Kehadiran: berapa persen siswa yang hadir, sakit, izin, dan alpa.", look(css("main section, main div:has(> .list-title)", "Kehadiran"))),
      step("Warga sekolah: jumlah siswa, guru, orang tua, dan kelas saat ini.", look(css("main section, main div:has(> .list-title)", "Warga sekolah"))),
    ),
  ],
  asks: [
    { q: "Seberapa sering angkanya diperbarui?", a: "Setiap kali halamannya dibuka. Angkanya mengikuti nilai dan absensi yang sudah masuk." },
    { q: "Kenapa sebuah pelajaran tidak muncul?", a: "Karena belum ada tugas yang dinilai di pelajaran itu." },
  ],
};
