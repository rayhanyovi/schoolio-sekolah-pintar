import { OTHER_CHILD, click, css, dots, file, guide, look, pick, step, tab, type } from "../write";
import type { HelpPage } from "../types";

/* Materi dan Bank Soal. */

const MATERIALS = { at: "/dashboard/materials", as: "teacher", roles: ["TEACHER" as const] } as const;
export const materials: HelpPage = {
  route: "/dashboard/materials",
  title: "Materi",
  about: {
    TEACHER: "Tempat membagikan bahan pelajaran: catatan, PDF, atau gambar. Siswa bisa membuka dan mengunduhnya kapan saja.",
    STUDENT: "Bahan pelajaran dari gurumu. Bisa dibaca di sini atau diunduh.",
    PARENT: "Bahan pelajaran yang dibagikan guru ke kelas anakmu. Berguna untuk menemani belajar di rumah.",
  },
  roles: ["TEACHER", "STUDENT", "PARENT"],
  guides: [
    guide(
      "materials-add",
      "Membagikan materi",
      MATERIALS,
      step("Tekan Tambah materi.", click("Tambah materi")),
      step("Pilih kelas dan mata pelajarannya.", pick(css("#material-lesson"), "X MIPA 1")),
      step("Tulis judulnya.", type(css("#material-title"), "Usaha dan Energi")),
      step("Tulis isinya. Boleh singkat, boleh juga dikosongkan.", type(css("#material-description"), "Baca dulu sebelum pertemuan berikutnya. Contoh soalnya ada di lampiran.")),
      step("Tekan Simpan. Siswa di kelas itu langsung bisa membukanya.", click(css("[role=dialog] button[type=submit]"))),
    ),
    guide(
      "materials-attach",
      "Melampirkan PDF atau gambar",
      MATERIALS,
      step("Tekan judul materinya.", click("Hukum Newton")),
      step("Cari bagian Tambah lampiran, lalu pilih berkas dari perangkatmu.", file(css("#material-attachment"), "contoh-soal-newton.pdf")),
      step("Tekan Unggah, lalu tunggu sebentar.", click("Unggah")),
      step("Berkasnya sekarang ada di daftar lampiran dan bisa diunduh siswa.", look(css("[role=dialog]"))),
    ),
    guide(
      "materials-edit",
      "Mengubah atau menghapus materi",
      MATERIALS,
      step("Tekan titik tiga di ujung baris materinya.", click(dots("Hukum Newton"))),
      step("Pilih Ubah.", click("Ubah")),
      step("Perbaiki tulisannya.", type(css("#material-title"), "Hukum Newton 1, 2, dan 3")),
      step("Tekan Simpan. Untuk menghapus, pilih Hapus di menu titik tiga yang sama.", click(css("[role=dialog] button[type=submit]"))),
    ),
    guide(
      "materials-student",
      "Membuka dan mengunduh materi",
      { at: "/dashboard/materials", as: "student", roles: ["STUDENT"] },
      step("Pilih pelajarannya supaya daftarnya lebih pendek.", pick(css("[aria-label='Mata pelajaran']"), "Fisika")),
      step("Tekan judul materi yang mau dibaca.", click("Hukum Newton")),
      step("Isinya tampil di sini.", look(css("[role=dialog]"))),
      step("Kalau ada lampiran, tekan Unduh. Berkasnya tersimpan di perangkatmu dan bisa dibuka tanpa internet.", look(css("[role=dialog] a", "Unduh"))),
    ),
    guide(
      "materials-parent",
      "Membuka materi anak",
      { at: "/dashboard/materials", as: "parent", roles: ["PARENT"] },
      step("Pilih pelajarannya supaya daftarnya lebih pendek.", pick(css("[aria-label='Mata pelajaran']"), "Matematika")),
      step("Atau ketik judul yang dicari.", type(css("[aria-label='Cari materi']"), "Fungsi")),
      step("Tekan judulnya untuk membacanya.", click("Fungsi Kuadrat")),
      step("Kalau ada lampiran, tekan Unduh untuk menyimpannya.", look(css("[role=dialog]"))),
    ),
  ],
  asks: [
    { q: "Berkas apa saja yang bisa dilampirkan?", a: "PDF, gambar, Word, Excel, PowerPoint, dan teks. Ukuran paling besar 4 MB untuk satu berkas.", roles: ["TEACHER"] },
    { q: "Videoku terlalu besar. Bagaimana membagikannya?", a: "Unggah videonya ke YouTube atau Google Drive, lalu tempel tautannya di bagian isi materi.", roles: ["TEACHER"] },
    { q: "Aku salah melampirkan berkas. Bagaimana menghapusnya?", a: "Tekan judul materinya, cari berkasnya di bagian Lampiran, tekan titik tiga di sebelahnya, lalu pilih Hapus.", roles: ["TEACHER"] },
    OTHER_CHILD,
    { q: "Berkas yang kuunduh tersimpan di mana?", a: "Biasanya di folder Unduhan atau Downloads. Di HP, buka aplikasi File atau Files, lalu cari Unduhan.", roles: ["STUDENT", "PARENT"] },
  ],
};

const BANK = { at: "/dashboard/question-bank", as: "teacher", roles: ["TEACHER" as const] } as const;
export const questionBank: HelpPage = {
  route: "/dashboard/question-bank",
  title: "Bank Soal",
  about: "Tempat menyimpan soal. Cukup ditulis sekali, lalu bisa dipakai berkali-kali saat membuat tugas.",
  roles: ["TEACHER"],
  guides: [
    guide(
      "bank-choice",
      "Membuat soal pilihan ganda",
      BANK,
      step("Tekan Buat soal.", click("Buat soal")),
      step("Pilih mata pelajarannya.", pick(css("#question-subject"), "Fisika")),
      step("Tulis bab atau topiknya, supaya mudah dicari.", type(css("#question-topic"), "Gerak Lurus")),
      step("Tulis pertanyaannya.", type(css("#question-text"), "Sepeda menempuh 100 meter dalam 20 detik. Berapa kecepatannya?")),
      step("Tulis pilihan jawabannya.", type(css("[aria-label='Pilihan A']"), "5 m/s"), type(css("[aria-label='Pilihan B']"), "20 m/s")),
      step("Centang jawaban yang benar. Dengan begitu, jawaban siswa diperiksa otomatis.", click(css("[aria-label='Pilihan A benar']"))),
      step("Isi pilihan lainnya, lalu tekan Simpan.", type(css("[aria-label='Pilihan C']"), "100 m/s"), type(css("[aria-label='Pilihan D']"), "2.000 m/s"), click(css("[role=dialog] button[type=submit]"))),
    ),
    guide(
      "bank-essay",
      "Membuat soal esai",
      BANK,
      step("Tekan Buat soal.", click("Buat soal")),
      step("Ganti tipenya menjadi Esai.", pick(css("#question-type"), "Esai")),
      step("Pilih mata pelajaran dan tulis topiknya.", pick(css("#question-subject"), "Fisika"), type(css("#question-topic"), "Gerak")),
      step("Tulis pertanyaannya.", type(css("#question-text"), "Kenapa benda yang lebih berat tidak selalu jatuh lebih cepat?")),
      step("Rubrik adalah catatan cara menilai. Boleh dikosongkan.", type(css("#question-rubric"), "Menyebut percepatan gravitasi dan hambatan udara.")),
      step("Tekan Simpan.", click(css("[role=dialog] button[type=submit]"))),
    ),
    guide(
      "bank-package",
      "Mengumpulkan soal jadi satu paket",
      BANK,
      step("Paket adalah kumpulan soal yang sering dipakai bersama. Tekan Buat paket.", click("Buat paket")),
      step("Beri nama paketnya.", type(css("#package-name"), "Ulangan Gerak Kelas X")),
      step("Pilih mata pelajarannya.", pick(css("#package-subject"), "Fisika")),
      step("Centang soal yang masuk ke paket ini.", click(css("[role=dialog] label, [role=dialog] [role=checkbox]", "Mobil bergerak"))),
      step("Tekan Simpan. Saat membuat tugas, pilih Pakai paket soal untuk memakainya.", click(css("[role=dialog] button[type=submit]"))),
    ),
    guide(
      "bank-find",
      "Mencari, mengubah, dan menyalin soal",
      BANK,
      step("Pilih pelajarannya.", pick(css("[aria-label='Filter mata pelajaran']"), "Fisika")),
      step("Hanya soal pelajaran itu yang tampil.", look(css("main .list"))),
      step("Tekan titik tiga di ujung soalnya.", click(css(".list-row .row-menu"))),
      step("Ubah untuk memperbaiki. Duplikat untuk membuat salinannya, misalnya mau angka yang berbeda. Hapus untuk membuangnya.", look(css("[role=menu]"))),
    ),
    guide(
      "bank-packages",
      "Melihat paket soal",
      BANK,
      step("Tekan Paket soal.", click(tab("Paket soal"))),
      step("Ini semua paket yang sudah dibuat.", look(css("main .list"))),
      step("Tekan titik tiga untuk mengubah isinya atau menghapusnya.", click(css(".list-row .row-menu"))),
    ),
  ],
  asks: [
    { q: "Kalau soalnya kuubah, apakah tugas yang sudah dibagikan ikut berubah?", a: "Sebaiknya jangan mengubah soal yang sedang dikerjakan siswa. Buat salinannya dengan Duplikat, lalu ubah salinannya." },
    { q: "Apakah siswa bisa membuka Bank Soal?", a: "Tidak. Siswa hanya melihat soal yang sudah kamu masukkan ke tugas." },
    { q: "Apa itu poin?", a: "Besarnya nilai untuk satu soal. Soal yang sulit biasanya diberi poin lebih besar." },
  ],
};
