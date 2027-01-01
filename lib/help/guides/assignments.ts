import { OTHER_CHILD, click, css, dots, file, guide, inRow, look, pick, step, tab, type } from "../write";
import type { HelpPage } from "../types";

const TEACHER = { at: "/dashboard/assignments", as: "teacher", roles: ["TEACHER" as const] } as const;
const STUDENT = { at: "/dashboard/assignments", as: "student", roles: ["STUDENT" as const] } as const;
const PARENT = { at: "/dashboard/assignments", as: "parent", roles: ["PARENT" as const] } as const;
const SEARCH = css("[aria-label='Cari tugas']");

const workSteps = {
  essay: guide(
    "work-essay",
    "Mengerjakan tugas esai",
    STUDENT,
    step("Cari tugasnya, lalu tekan Kerjakan.", click(inRow("Refleksi", "Kerjakan"))),
    step("Baca dulu petunjuk dari gurumu.", look(css("main h1"))),
    step("Tulis jawabanmu di kotak ini. Boleh sepanjang yang kamu perlukan.", type(css("main textarea"), "Di RT kami, warga bermusyawarah soal jadwal ronda. Semua boleh bicara, lalu dicari jalan tengahnya bersama.")),
    step("Periksa sekali lagi, lalu tekan Kumpulkan.", click(css("main button[type=submit]"))),
  ),
};

export const assignments: HelpPage = {
  route: "/dashboard/assignments",
  title: "Tugas",
  about: {
    TEACHER: "Tempat membagikan PR, proyek, kuis, dan ujian. Siswa mengerjakannya di sini, lalu kamu menilainya di sini juga.",
    STUDENT: "Semua tugas dari gurumu: yang harus dikerjakan, yang menunggu dinilai, dan yang sudah ada nilainya.",
    PARENT: "Semua tugas anakmu: yang belum dikumpulkan, yang menunggu dinilai, dan yang sudah ada nilainya.",
  },
  roles: ["TEACHER", "STUDENT", "PARENT"],
  guides: [
    guide(
      "assignments-create",
      "Membuat tugas baru",
      TEACHER,
      step("Tekan Buat tugas.", click("Buat tugas")),
      step("Pilih mata pelajarannya.", pick(css("#assignment-subject"), "Fisika")),
      step("Centang kelas yang diberi tugas. Boleh lebih dari satu.", click(css("[role=dialog] label", "X MIPA 1"))),
      step("Tulis judulnya.", type(css("#assignment-title"), "Latihan Gerak Lurus")),
      step("Tulis apa yang harus dikerjakan, sejelas mungkin.", type(css("#assignment-description"), "Kerjakan soal nomor 1 sampai 5 di buku halaman 42.")),
      step("Pilih cara mengumpulkannya. Esai artinya siswa mengetik jawabannya. Unggah berkas artinya siswa mengirim foto atau dokumen.", pick(css("#assignment-type"), "Esai")),
      step("Tentukan batas waktunya.", type(css("#assignment-due"), "2026-11-25")),
      step("Tekan Bagikan ke siswa. Siswa di kelas itu langsung mendapat kabar.", click("Bagikan ke siswa")),
    ),
    guide(
      "assignments-questions",
      "Membuat kuis dari Bank Soal",
      TEACHER,
      step("Tekan Buat tugas.", click("Buat tugas")),
      step("Pilih mata pelajaran dan kelasnya.", pick(css("#assignment-subject"), "Fisika"), click(css("[role=dialog] label", "X MIPA 1"))),
      step("Tulis judul dan petunjuknya.", type(css("#assignment-title"), "Kuis Gerak"), type(css("#assignment-description"), "Pilih satu jawaban yang benar.")),
      step("Tekan Pilih soal.", click("Pilih soal")),
      step("Centang soal yang mau dipakai.", click(css("[role=dialog] label, [role=dialog] [role=checkbox]", "Mobil bergerak")), click(css("[role=dialog] label, [role=dialog] [role=checkbox]", "Benda bermassa"))),
      step("Tekan tombol Pakai di bawah. Soalnya masuk ke tugasmu.", click(css("[role=dialog] button", "Pakai"))),
      step("Tentukan batas waktunya, lalu tekan Bagikan ke siswa. Jawaban pilihan ganda nanti diperiksa otomatis.", type(css("#assignment-due"), "2026-11-25"), click("Bagikan ke siswa")),
    ),
    guide(
      "assignments-rules",
      "Tugas terlambat dan mengumpulkan ulang",
      TEACHER,
      step("Aturan ini ada di formulir tugas. Tekan Buat tugas.", click("Buat tugas")),
      step("Yang ini sudah tercentang. Artinya siswa boleh memperbaiki jawabannya sebelum batas waktu.", look(css("[role=dialog] label", "Boleh dikumpulkan ulang"))),
      step("Centang ini kalau yang terlambat tetap diterima.", click(css("[role=dialog] label", "Terima yang terlambat"))),
      step("Lalu tentukan sampai kapan masih diterima.", look(css("#assignment-late"))),
    ),
    guide(
      "assignments-edit",
      "Mengubah atau menghapus tugas",
      TEACHER,
      step("Cari tugasnya.", type(SEARCH, "Bandul")),
      step("Tekan titik tiga di ujung barisnya.", click(dots("Laporan Praktikum Bandul Sederhana"))),
      step("Pilih Ubah.", click("Ubah")),
      step("Misalnya, batas waktunya dimundurkan sehari.", type(css("#assignment-due"), "2026-11-24")),
      step("Tekan Simpan. Siswa langsung melihat batas waktu yang baru.", click(css("[role=dialog] button[type=submit]"))),
      step("Hati-hati dengan Hapus: jawaban dan nilai siswa di tugas itu ikut hilang.", click(dots("Laporan Praktikum Bandul Sederhana")), look(css("[role=menu]"))),
    ),
    guide(
      "marking",
      "Menilai jawaban siswa",
      TEACHER,
      step("Cari tugasnya, lalu tekan titik tiga.", type(SEARCH, "Bandul"), click(dots("Laporan Praktikum Bandul Sederhana"))),
      step("Pilih Nilai jawaban.", click("Nilai jawaban")),
      step("Tekan nama siswa yang mau dinilai.", click(css(".marking .who button"))),
      step("Ini jawabannya. Kalau berupa berkas, tekan Unduh berkas untuk membukanya.", look(css(".marking .answer"))),
      step("Tulis nilainya, dari 0 sampai 100.", type(css("#marking-grade"), "88")),
      step("Tulis catatan untuk siswa. Boleh juga dikosongkan.", type(css("#marking-note"), "Grafiknya rapi. Tambahkan satuan di setiap tabel.")),
      step("Tekan Simpan, lanjut. Siswa langsung mendapat nilainya, dan jawaban berikutnya terbuka.", click(css(".marking button[type=submit]"))),
    ),
    guide(
      "assignments-student",
      "Mengenal halaman Tugas",
      STUDENT,
      step("Belum dikumpulkan: tugas yang masih harus kamu kerjakan. Yang paling atas batas waktunya paling dekat.", look(css("main .list"))),
      step("Menunggu dinilai: sudah kamu kumpulkan, tinggal menunggu gurumu.", click(tab("Menunggu dinilai"))),
      step("Sudah dinilai: nilainya sudah keluar.", click(tab("Sudah dinilai"))),
      step("Nilai dan catatan dari guru ditulis di sini.", look(css("main .list-row"))),
    ),
    workSteps.essay,
    guide(
      "work-choice",
      "Mengerjakan soal pilihan ganda",
      STUDENT,
      step("Cari kuisnya, lalu tekan Kerjakan.", click(inRow("Kuis Unsur dan Ikatan", "Kerjakan"))),
      step("Baca soalnya, lalu tekan jawaban yang menurutmu benar.", click(css("main [role=radio], main input[type=radio] + *, main label"))),
      step("Kerjakan soal berikutnya dengan cara yang sama.", click(css("main [role=radiogroup]:nth-of-type(1) ~ * [role=radio], main li:nth-child(2) [role=radio], main li:nth-child(2) label"))),
      step("Kalau sudah yakin, tekan Kumpulkan. Nilainya keluar setelah diperiksa gurumu.", click(css("main button[type=submit]"))),
    ),
    guide(
      "work-file",
      "Mengumpulkan foto atau dokumen",
      STUDENT,
      step("Cari tugasnya, lalu tekan Kerjakan.", click(inRow("Laporan Praktikum Bandul", "Kerjakan"))),
      step("Tekan Pilih berkas, lalu cari berkasnya di perangkatmu. Foto juga boleh.", file(css("#assignment-file"), "laporan-bandul.pdf")),
      step("Kalau namanya sudah tampil, berkasnya sudah benar. Ukurannya paling besar 4 MB.", look(css("main form"))),
      step("Tekan Kumpulkan. Gurumu langsung menerimanya.", click(css("main button[type=submit]"))),
    ),
    guide(
      "work-again",
      "Memperbaiki jawaban yang sudah dikumpulkan",
      STUDENT,
      step("Tekan Menunggu dinilai.", click(tab("Menunggu dinilai"))),
      step("Kalau gurumu mengizinkan, ada tombol Kumpulkan ulang. Tekan tombolnya.", click("Kumpulkan ulang")),
      step("Perbaiki jawabanmu, lalu kumpulkan seperti biasa. Yang dipakai jawaban terakhir.", look(css("main form"))),
    ),
    guide(
      "assignments-parent",
      "Memantau tugas anak",
      PARENT,
      step("Belum dikumpulkan: tugas yang masih harus dikerjakan anakmu, lengkap dengan batas waktunya.", look(css("main .list"))),
      step("Menunggu dinilai: sudah dikumpulkan, tinggal menunggu gurunya.", click(tab("Menunggu dinilai"))),
      step("Sudah dinilai: nilainya sudah keluar.", click(tab("Sudah dinilai"))),
      step("Nilai dan catatan dari guru ditulis di sini.", look(css("main .list-row"))),
    ),
  ],
  asks: [
    { q: "Aku sudah mengirim jawaban, tapi salah. Bagaimana?", a: "Kalau ada tombol Kumpulkan ulang, kamu boleh mengirim lagi sebelum batas waktunya. Kalau tidak ada, hubungi gurumu.", roles: ["STUDENT"] },
    { q: "Berkasku terlalu besar. Harus bagaimana?", a: "Ukuran paling besar 4 MB. Kalau berupa foto, ambil ulang dengan kualitas lebih rendah. Kalau dokumen, simpan sebagai PDF, biasanya jadi lebih kecil.", roles: ["STUDENT"] },
    { q: "Batas waktunya sudah lewat. Masih bisa mengumpulkan?", a: "Hanya kalau gurunya menerima yang terlambat. Kalau tombol Kerjakan masih ada, berarti masih bisa.", roles: ["STUDENT"] },
    { q: "Bagaimana melihat berkas yang sudah dikumpulkan?", a: "Buka Menunggu dinilai atau Sudah dinilai, lalu tekan Unduh di baris tugasnya.", roles: ["STUDENT", "PARENT"] },
    OTHER_CHILD,
    { q: "Bisakah aku mengumpulkan tugas untuk anakku?", a: "Tidak. Akun orang tua hanya untuk melihat. Tugas dikumpulkan dari akun anakmu sendiri.", roles: ["PARENT"] },
    { q: "Apa beda PR, proyek, kuis, dan ujian?", a: "Cara membuatnya sama. Bedanya ada di nilai akhir: setiap jenis punya bobot sendiri, yang diatur di halaman Penilaian.", roles: ["TEACHER"] },
    { q: "Kenapa mata pelajaranku tidak ada di pilihan?", a: "Karena belum ada jadwal mengajar atau namamu belum terdaftar sebagai guru pelajaran itu. Minta admin sekolah memeriksanya.", roles: ["TEACHER"] },
  ],
};

export const marking: HelpPage = {
  route: "/dashboard/assignments/[id]",
  title: "Menilai jawaban",
  about: "Jawaban siswa untuk satu tugas. Pilih siswanya, baca jawabannya, lalu beri nilai.",
  roles: ["TEACHER"],
  guides: [
    guide(
      "marking-page",
      "Memberi nilai satu per satu",
      TEACHER,
      step("Buka tugasnya lewat titik tiga di halaman Tugas, lalu pilih Nilai jawaban.", type(SEARCH, "Bandul"), click(dots("Laporan Praktikum Bandul Sederhana")), click("Nilai jawaban")),
      step("Ini siswa yang sudah mengumpulkan. Yang belum dinilai ada di atas.", look(css(".marking .who"))),
      step("Tekan namanya untuk membuka jawabannya.", click(css(".marking .who button"))),
      step("Tulis nilai dari 0 sampai 100.", type(css("#marking-grade"), "90")),
      step("Tekan Simpan, lanjut. Nilainya tersimpan dan jawaban berikutnya langsung terbuka.", click(css(".marking button[type=submit]"))),
    ),
  ],
  asks: [
    { q: "Nilainya salah ketik. Bisa diperbaiki?", a: "Bisa. Tekan nama siswanya lagi, ganti nilainya, lalu simpan. Siswa melihat nilai yang baru." },
    { q: "Apakah soal pilihan ganda harus dinilai sendiri?", a: "Schoolio sudah menandai mana yang benar dan salah, lalu menuliskan setara nilai berapa. Kamu tinggal mengetik nilainya, lalu menyimpan." },
    { q: "Di mana siswa yang belum mengumpulkan?", a: "Namanya ditulis di bawah daftar siswa yang sudah mengumpulkan." },
  ],
};

export const working: HelpPage = {
  route: "/dashboard/assignments/[id]/work",
  title: "Mengerjakan tugas",
  about: "Tempat menjawab satu tugas. Jawabanmu baru terkirim setelah tombol Kumpulkan ditekan.",
  roles: ["STUDENT"],
  guides: [
    guide(
      "work-page",
      "Dari membaca soal sampai mengumpulkan",
      STUDENT,
      step("Di halaman Tugas, tekan Kerjakan.", click(inRow("Refleksi", "Kerjakan"))),
      step("Judul, mata pelajaran, dan batas waktunya ada di atas.", look(css("main h1"))),
      step("Tulis jawabannya di sini.", type(css("main textarea"), "Menurutku musyawarah membuat semua orang merasa didengar.")),
      step("Tekan Kumpulkan untuk mengirimnya ke gurumu.", click(css("main button[type=submit]"))),
    ),
  ],
  asks: [
    { q: "Apakah jawabanku tersimpan kalau halamannya kututup?", a: "Belum. Jawaban baru tersimpan setelah dikumpulkan. Untuk jawaban yang panjang, tulis dulu di catatan HP atau Word, lalu tempel di sini." },
    { q: "Internetku mati waktu mengumpulkan. Terkirim atau tidak?", a: "Buka halaman Tugas lagi. Kalau tugasnya ada di Menunggu dinilai, berarti sudah terkirim. Kalau masih di Belum dikumpulkan, kirim ulang." },
  ],
};

export const assignmentPages = [assignments, marking, working];
