/* What the demo school teaches and talks about. Used by seed.ts. */

type Question = {
  topic: string;
  text: string;
  options: [string, string, string, string];
  /** Position of the right option, counted from 0. */
  answer: number;
};

type SubjectContent = {
  /** Eight topics a grade: five for the first semester, three for the second. */
  topics: Record<10 | 11 | 12, readonly string[]>;
  mcq: readonly Question[];
  essay: { topic: string; text: string };
  /** The assignment that is running right now. */
  running: { title: string; text: string; as: "ESSAY" | "MCQ" | "FILE" };
};

export const CONTENT: Record<string, SubjectContent> = {
  BIND: {
    topics: {
      10: ["Teks Laporan Hasil Observasi", "Teks Eksposisi", "Teks Anekdot", "Hikayat", "Teks Negosiasi", "Teks Debat", "Teks Biografi", "Puisi"],
      11: ["Teks Prosedur", "Teks Eksplanasi", "Teks Ceramah", "Cerita Pendek", "Proposal Kegiatan", "Karya Ilmiah", "Resensi Buku", "Naskah Drama"],
      12: ["Surat Lamaran Kerja", "Novel Sejarah", "Teks Editorial", "Novel", "Artikel Opini", "Kritik dan Esai", "Kalimat Efektif", "Pidato Persuasif"],
    },
    mcq: [
      { topic: "Teks Eksposisi", text: "Tujuan utama teks eksposisi adalah...", options: ["Menghibur pembaca", "Memaparkan pendapat disertai alasan", "Menceritakan pengalaman pribadi", "Memberi petunjuk membuat sesuatu"], answer: 1 },
      { topic: "Kata baku", text: "Penulisan kata yang baku terdapat pada pilihan...", options: ["Apotik", "Resiko", "Praktik", "Ijin"], answer: 2 },
    ],
    essay: { topic: "Teks Anekdot", text: "Tulis satu teks anekdot singkat tentang kehidupan sekolah, lalu jelaskan kritik yang ingin disampaikan." },
    running: { title: "Menulis Resensi Buku Pilihan", text: "Pilih satu buku yang sudah selesai dibaca. Tulis resensi 300 sampai 400 kata yang memuat identitas buku, ringkasan, dan penilaian pribadi.", as: "ESSAY" },
  },
  BING: {
    topics: {
      10: ["Introducing Yourself", "Descriptive Text", "Announcements", "Simple Past Tense", "Recount Text", "Narrative Text", "Giving Advice", "Songs"],
      11: ["Suggestions and Offers", "Opinions", "Invitation Letters", "Analytical Exposition", "Passive Voice", "Personal Letters", "Cause and Effect", "Explanation Text"],
      12: ["Offering Help", "Application Letters", "Captions", "News Items", "Conditional Sentences", "Procedure Text", "Discussion Text", "Song Lyrics"],
    },
    mcq: [
      { topic: "Simple Past Tense", text: "She ... to the library yesterday.", options: ["go", "goes", "went", "gone"], answer: 2 },
      { topic: "Passive Voice", text: "Choose the passive form of \"The teacher checks the homework.\"", options: ["The homework is checked by the teacher.", "The homework checked the teacher.", "The homework was checking by the teacher.", "The homework has check by the teacher."], answer: 0 },
    ],
    essay: { topic: "Recount Text", text: "Write a recount text (120 to 150 words) about your most memorable school trip." },
    running: { title: "Writing: My Year in Review", text: "Write 150 to 200 words about what you learned this year. Use the simple past tense and at least five time connectors.", as: "ESSAY" },
  },
  MTKW: {
    topics: {
      10: ["Persamaan Nilai Mutlak", "Sistem Persamaan Linear", "Fungsi Komposisi", "Fungsi Kuadrat", "Trigonometri Dasar", "Aturan Sinus dan Cosinus", "Grafik Trigonometri", "Eksponen"],
      11: ["Induksi Matematika", "Program Linear", "Matriks", "Transformasi Geometri", "Barisan dan Deret", "Limit Fungsi", "Turunan", "Integral Tak Tentu"],
      12: ["Jarak pada Bangun Ruang", "Statistika Data Kelompok", "Aturan Pencacahan", "Permutasi dan Kombinasi", "Peluang Kejadian Majemuk", "Peluang Bersyarat", "Penyajian Data", "Ukuran Penyebaran"],
    },
    mcq: [
      { topic: "Fungsi Kuadrat", text: "Akar-akar persamaan x² − 7x + 12 = 0 adalah...", options: ["2 dan 6", "3 dan 4", "−3 dan −4", "1 dan 12"], answer: 1 },
      { topic: "Barisan dan Deret", text: "Suku ke-10 dari barisan 3, 7, 11, 15, ... adalah...", options: ["36", "38", "39", "43"], answer: 2 },
    ],
    essay: { topic: "Pemodelan", text: "Harga 2 buku dan 3 pensil Rp13.000, sedangkan 1 buku dan 2 pensil Rp7.500. Tentukan harga satuannya dan tuliskan langkahnya." },
    running: { title: "Kuis Persiapan Penilaian Akhir", text: "Kerjakan tanpa kalkulator. Tulis pilihan jawaban beserta alasan singkatnya.", as: "MCQ" },
  },
  INFO: {
    topics: {
      10: ["Berpikir Komputasional", "Algoritma dan Diagram Alir", "Sistem Komputer", "Jaringan Komputer", "Pengolahan Data", "Pemrograman Python", "Dampak Sosial Informatika", "Keamanan Data"],
      11: ["Struktur Data Dasar", "Pencarian dan Pengurutan", "Basis Data", "Pemrograman Web", "Analisis Data", "Kecerdasan Artifisial", "Kriptografi Sederhana", "Aplikasi Bergerak"],
      12: ["Rekursi", "Pemodelan Data", "Rancangan Antarmuka", "Uji Coba Aplikasi", "Internet untuk Segala", "Proyek Akhir", "Etika Digital", "Portofolio Digital"],
    },
    mcq: [
      { topic: "Sistem Bilangan", text: "Bilangan biner 1011 sama dengan bilangan desimal...", options: ["9", "10", "11", "13"], answer: 2 },
      { topic: "Jaringan Komputer", text: "Perangkat yang menghubungkan jaringan rumah ke internet adalah...", options: ["Router", "Monitor", "Pemindai", "Papan ketik"], answer: 0 },
    ],
    essay: { topic: "Algoritma", text: "Tulis langkah-langkah algoritma untuk mencari nilai terbesar dari sepuluh bilangan." },
    running: { title: "Proyek Mini: Rekap Nilai dengan Python", text: "Buat program yang membaca lima nilai, menghitung rata-ratanya, lalu menampilkan keterangan tuntas atau belum. Unggah berkas .py atau PDF.", as: "FILE" },
  },
  PPKN: {
    topics: {
      10: ["Sejarah Lahirnya Pancasila", "Nilai-Nilai Pancasila", "UUD 1945", "Hak dan Kewajiban Warga Negara", "Bhinneka Tunggal Ika", "Wilayah NKRI", "Lembaga Negara", "Musyawarah"],
      11: ["Pancasila sebagai Ideologi", "Demokrasi Pancasila", "Hak Asasi Manusia", "Sistem Hukum", "Peran Indonesia di Dunia", "Ancaman terhadap Negara", "Persatuan Bangsa", "Budaya Antikorupsi"],
      12: ["Penerapan Pancasila", "Pelanggaran Hak Warga Negara", "Perlindungan Hukum", "Pengaruh Kemajuan Iptek", "Dinamika Persatuan", "Kebijakan Publik", "Pemilu", "Warga Negara Global"],
    },
    mcq: [
      { topic: "Lembaga Negara", text: "Lembaga yang berwenang menguji undang-undang terhadap UUD 1945 adalah...", options: ["Mahkamah Agung", "Mahkamah Konstitusi", "Komisi Yudisial", "DPR"], answer: 1 },
      { topic: "Sejarah Lahirnya Pancasila", text: "Hari Lahir Pancasila diperingati setiap tanggal...", options: ["1 Juni", "17 Agustus", "1 Oktober", "28 Oktober"], answer: 0 },
    ],
    essay: { topic: "Musyawarah", text: "Ceritakan satu keputusan kelas yang diambil lewat musyawarah. Apa kesulitannya dan bagaimana mufakat dicapai?" },
    running: { title: "Refleksi: Musyawarah di Lingkungan Sekitar", text: "Wawancarai satu orang di rumah atau lingkungan sekitar tentang musyawarah yang pernah diikuti, lalu tulis refleksinya dalam tiga paragraf.", as: "ESSAY" },
  },
  FIS: {
    topics: {
      10: ["Besaran dan Pengukuran", "Vektor", "Gerak Lurus", "Gerak Parabola", "Hukum Newton", "Usaha dan Energi", "Momentum", "Getaran Harmonis"],
      11: ["Dinamika Rotasi", "Elastisitas", "Fluida Statis", "Fluida Dinamis", "Suhu dan Kalor", "Teori Kinetik Gas", "Gelombang Bunyi", "Alat Optik"],
      12: ["Rangkaian Arus Searah", "Listrik Statis", "Medan Magnet", "Induksi Elektromagnetik", "Arus Bolak-Balik", "Relativitas Khusus", "Fisika Kuantum", "Radioaktivitas"],
    },
    mcq: [
      { topic: "Hukum Newton", text: "Benda bermassa 2 kg dipercepat 3 m/s². Gaya total yang bekerja padanya adalah...", options: ["1,5 N", "5 N", "6 N", "9 N"], answer: 2 },
      { topic: "Gerak Lurus", text: "Mobil bergerak tetap 20 m/s selama 30 sekon. Jarak yang ditempuh adalah...", options: ["50 m", "150 m", "600 m", "900 m"], answer: 2 },
    ],
    essay: { topic: "Gerak", text: "Mengapa penumpang bus terdorong ke depan ketika bus direm mendadak? Hubungkan jawaban dengan hukum Newton." },
    running: { title: "Laporan Praktikum Bandul Sederhana", text: "Susun laporan dari percobaan pekan ini: tujuan, data ayunan, grafik, dan kesimpulan tentang percepatan gravitasi. Unggah dalam bentuk PDF.", as: "FILE" },
  },
  BIO: {
    topics: {
      10: ["Keanekaragaman Hayati", "Klasifikasi Makhluk Hidup", "Virus", "Bakteri", "Protista", "Jamur", "Tumbuhan", "Ekosistem"],
      11: ["Sel", "Transpor Membran", "Jaringan Tumbuhan", "Sistem Gerak", "Sistem Peredaran Darah", "Sistem Pencernaan", "Sistem Pernapasan", "Sistem Saraf"],
      12: ["Pertumbuhan Tumbuhan", "Metabolisme", "Materi Genetik", "Pembelahan Sel", "Hukum Mendel", "Mutasi", "Evolusi", "Bioteknologi"],
    },
    mcq: [
      { topic: "Sel", text: "Organel sel yang menghasilkan energi adalah...", options: ["Ribosom", "Mitokondria", "Lisosom", "Vakuola"], answer: 1 },
      { topic: "Ekosistem", text: "Dalam rantai makanan, tumbuhan hijau berperan sebagai...", options: ["Konsumen pertama", "Pengurai", "Produsen", "Konsumen kedua"], answer: 2 },
    ],
    essay: { topic: "Virus", text: "Jelaskan mengapa virus disebut berada di antara benda hidup dan benda mati." },
    running: { title: "Pengamatan Sel Bawang Merah", text: "Unggah foto hasil pengamatan mikroskop beserta gambar dan keterangan bagian-bagian selnya.", as: "FILE" },
  },
  KIM: {
    topics: {
      10: ["Struktur Atom", "Sistem Periodik Unsur", "Ikatan Kimia", "Bentuk Molekul", "Larutan Elektrolit", "Reaksi Redoks", "Tata Nama Senyawa", "Stoikiometri"],
      11: ["Hidrokarbon", "Minyak Bumi", "Termokimia", "Laju Reaksi", "Kesetimbangan Kimia", "Asam dan Basa", "Larutan Penyangga", "Titrasi"],
      12: ["Sifat Koligatif Larutan", "Sel Volta", "Elektrolisis", "Kimia Unsur", "Senyawa Karbon", "Benzena", "Makromolekul", "Lemak dan Protein"],
    },
    mcq: [
      { topic: "Asam dan Basa", text: "Larutan dengan pH 3 bersifat...", options: ["Asam", "Netral", "Basa", "Garam"], answer: 0 },
      { topic: "Struktur Atom", text: "Atom netral dengan nomor atom 11 memiliki elektron sebanyak...", options: ["10", "11", "12", "23"], answer: 1 },
    ],
    essay: { topic: "Larutan Elektrolit", text: "Mengapa larutan garam dapat menghantarkan listrik, sedangkan larutan gula tidak?" },
    running: { title: "Kuis Unsur dan Ikatan", text: "Tulis pilihan jawaban dan jelaskan alasannya dengan satu kalimat.", as: "MCQ" },
  },
  SEJ: {
    topics: {
      10: ["Cara Berpikir Sejarah", "Manusia Praaksara", "Kerajaan Hindu-Buddha", "Kerajaan Islam", "Jalur Rempah", "Akulturasi Budaya", "Sriwijaya", "Majapahit"],
      11: ["Kedatangan Bangsa Barat", "Perlawanan Daerah", "Pergerakan Nasional", "Sumpah Pemuda", "Pendudukan Jepang", "Proklamasi Kemerdekaan", "Revolusi Kemerdekaan", "Konferensi Meja Bundar"],
      12: ["Ancaman Disintegrasi", "Demokrasi Liberal", "Demokrasi Terpimpin", "Masa Orde Baru", "Reformasi", "Gerakan Non-Blok", "Perang Dingin", "Indonesia dan ASEAN"],
    },
    mcq: [
      { topic: "Sumpah Pemuda", text: "Sumpah Pemuda diikrarkan pada tahun...", options: ["1908", "1928", "1945", "1955"], answer: 1 },
      { topic: "Majapahit", text: "Mahapatih yang mengucapkan Sumpah Palapa adalah...", options: ["Gajah Mada", "Hayam Wuruk", "Ken Arok", "Raden Wijaya"], answer: 0 },
    ],
    essay: { topic: "Proklamasi", text: "Mengapa golongan muda mendesak agar proklamasi segera dilaksanakan? Sertakan sumber yang digunakan." },
    running: { title: "Esai Tokoh Sejarah dari Daerahku", text: "Pilih satu tokoh dari daerah asal keluarga. Jelaskan perannya dan alasan ia layak diingat, minimal 300 kata.", as: "ESSAY" },
  },
  EKO: {
    topics: {
      10: ["Kebutuhan dan Kelangkaan", "Prinsip Ekonomi", "Permintaan dan Penawaran", "Bank dan Lembaga Keuangan", "Sistem Pembayaran", "Koperasi", "Manajemen", "Badan Usaha"],
      11: ["Pendapatan Nasional", "Pertumbuhan Ekonomi", "Ketenagakerjaan", "Inflasi", "APBN", "Perpajakan", "Perdagangan Internasional", "Kerja Sama Ekonomi"],
      12: ["Persamaan Dasar Akuntansi", "Jurnal Umum", "Buku Besar", "Jurnal Penyesuaian", "Laporan Keuangan", "Jurnal Penutup", "Perusahaan Dagang", "Kewirausahaan"],
    },
    mcq: [
      { topic: "Permintaan dan Penawaran", text: "Jika harga naik sedangkan hal lain tetap, jumlah barang yang diminta akan...", options: ["Naik", "Turun", "Tetap", "Tidak terbatas"], answer: 1 },
      { topic: "Bank dan Lembaga Keuangan", text: "Bank sentral Republik Indonesia adalah...", options: ["Bank Mandiri", "Bank BRI", "Bank Indonesia", "Bank BNI"], answer: 2 },
    ],
    essay: { topic: "Kelangkaan", text: "Berikan contoh kelangkaan di sekitar rumah dan cara keluarga mengatasinya." },
    running: { title: "Kuis Pasar dan Harga", text: "Tulis pilihan jawaban beserta contoh nyatanya di sekitar sekolah.", as: "MCQ" },
  },
  GEO: {
    topics: {
      10: ["Konsep Dasar Geografi", "Pemetaan", "Penginderaan Jauh", "Dinamika Litosfer", "Dinamika Atmosfer", "Dinamika Hidrosfer", "Bumi sebagai Ruang Kehidupan", "Langkah Penelitian"],
      11: ["Posisi Strategis Indonesia", "Flora dan Fauna", "Sumber Daya Alam", "Ketahanan Pangan", "Dinamika Penduduk", "Keragaman Budaya", "Mitigasi Bencana", "Industri"],
      12: ["Wilayah dan Tata Ruang", "Interaksi Desa dan Kota", "Pola Keruangan Kota", "Jaringan Transportasi", "Peta dan SIG", "Negara Maju dan Berkembang", "Kerja Sama Antarnegara", "Pusat Pertumbuhan"],
    },
    mcq: [
      { topic: "Pemetaan", text: "Pada peta berskala 1:100.000, jarak 5 cm sama dengan jarak sebenarnya...", options: ["500 m", "5 km", "50 km", "500 km"], answer: 1 },
      { topic: "Dinamika Atmosfer", text: "Lapisan atmosfer tempat terjadinya cuaca adalah...", options: ["Troposfer", "Stratosfer", "Mesosfer", "Termosfer"], answer: 0 },
    ],
    essay: { topic: "Mitigasi Bencana", text: "Sebutkan potensi bencana di daerah tempat tinggal dan langkah mitigasi yang bisa dilakukan warga." },
    running: { title: "Peta Potensi Bencana di Sekitar Rumah", text: "Gambar peta sederhana radius satu kilometer dari rumah. Tandai jalur evakuasi dan titik kumpul, lalu unggah fotonya.", as: "FILE" },
  },
  SOS: {
    topics: {
      10: ["Sosiologi sebagai Ilmu", "Nilai dan Norma", "Interaksi Sosial", "Sosialisasi", "Penyimpangan Sosial", "Lembaga Sosial", "Penelitian Sosial", "Ragam Gejala Sosial"],
      11: ["Kelompok Sosial", "Masalah Sosial", "Perbedaan dan Kesetaraan", "Konflik Sosial", "Kekerasan", "Integrasi Sosial", "Harmoni Sosial", "Resolusi Konflik"],
      12: ["Perubahan Sosial", "Globalisasi", "Ketimpangan Sosial", "Kearifan Lokal", "Pemberdayaan Komunitas", "Evaluasi Program", "Modernisasi", "Aksi Komunitas"],
    },
    mcq: [
      { topic: "Interaksi Sosial", text: "Kerja bakti membersihkan lingkungan termasuk bentuk interaksi...", options: ["Kompetisi", "Kerja sama", "Kontravensi", "Konflik"], answer: 1 },
      { topic: "Sosialisasi", text: "Tempat sosialisasi pertama bagi seorang anak adalah...", options: ["Sekolah", "Media massa", "Keluarga", "Teman sebaya"], answer: 2 },
    ],
    essay: { topic: "Nilai dan Norma", text: "Amati satu kebiasaan di sekolah. Nilai dan norma apa yang ada di baliknya?" },
    running: { title: "Pengamatan Interaksi di Kantin", text: "Amati kantin selama 20 menit saat istirahat. Catat tiga bentuk interaksi sosial yang terlihat dan jelaskan jenisnya.", as: "ESSAY" },
  },
};

export const FEEDBACK = {
  high: ["Rapi dan lengkap. Pertahankan.", "Penjelasannya runtut, contohnya tepat.", "Sangat baik. Coba soal pengayaan di modul."],
  middle: ["Sudah benar, tapi langkahnya bisa ditulis lebih lengkap.", "Konsepnya tepat. Perhatikan satuan dan istilahnya.", "Cukup baik. Tambahkan contoh sendiri lain kali."],
  low: ["Pelajari lagi bagian awal modul, lalu tanyakan yang belum jelas.", "Ada langkah yang terlewat. Coba kerjakan ulang nomor 2.", "Belum tuntas. Ikut sesi remedial hari Kamis, ya."],
} as const;

/** `by` and each reply's author: "teacher", or a student's place in the class list. */
type Talk = {
  subject: string;
  daysAgo: number;
  by: "teacher" | number;
  title: string;
  text: string;
  status?: "OPEN" | "RESOLVED" | "LOCKED";
  pinned?: boolean;
  upvotes: number;
  replies: readonly { by: "teacher" | number; text: string; accepted?: boolean }[];
};

/** Threads in every class that takes the subject. */
export const TALKS: readonly Talk[] = [
  { subject: "FIS", daysAgo: 3, by: 1, title: "Kenapa simpangan bandul tidak boleh terlalu besar?", text: "Di petunjuk praktikum tertulis sudutnya kecil saja. Kalau 45 derajat, apa yang salah?", upvotes: 7, replies: [{ by: 4, text: "Setahuku rumus periodenya hanya berlaku untuk sudut kecil." }, { by: "teacher", text: "Betul. Di atas sekitar 10 derajat, sin θ tidak lagi mendekati θ, jadi periodenya melenceng dari rumus.", accepted: true }, { by: 1, text: "Oh, jadi datanya nanti tidak cocok. Terima kasih, Pak." }] },
  { subject: "FIS", daysAgo: 52, by: "teacher", title: "Pembagian kelompok praktikum", text: "Kelompok sama dengan bulan lalu. Bawa jas lab dan buku catatan, ya.", pinned: true, upvotes: 9, replies: [{ by: 0, text: "Baik, Pak. Kelompok 1 siap." }, { by: 6, text: "Pak, boleh tukar kelompok kalau dua-duanya setuju?" }, { by: "teacher", text: "Boleh, kabari saya sebelum hari Rabu." }] },
  { subject: "MTKW", daysAgo: 6, by: 2, title: "Cara cepat memfaktorkan kalau angkanya besar", text: "Untuk x² − 31x + 240 = 0, ada cara selain mencoba satu per satu?", upvotes: 11, status: "RESOLVED", replies: [{ by: 0, text: "Pecah 240 jadi pasangan faktor, lalu cari yang jumlahnya 31. Ketemu 15 dan 16." }, { by: "teacher", text: "Caranya sudah tepat. Kalau macet, rumus abc selalu bisa dipakai.", accepted: true }] },
  { subject: "BIND", daysAgo: 9, by: 5, title: "Resensi buku terjemahan boleh?", text: "Aku baru selesai baca novel terjemahan. Boleh dipakai untuk tugas resensi?", upvotes: 4, status: "RESOLVED", replies: [{ by: "teacher", text: "Boleh. Cantumkan nama penerjemahnya di bagian identitas buku.", accepted: true }] },
  { subject: "BING", daysAgo: 16, by: 3, title: "Bedanya \"since\" sama \"for\"?", text: "Masih sering ketukar di latihan kemarin.", upvotes: 8, replies: [{ by: 7, text: "Since untuk titik waktu mulai, for untuk lamanya." }, { by: "teacher", text: "Exactly. Since 2020, for six years.", accepted: true }] },
  { subject: "INFO", daysAgo: 5, by: 8, title: "Program error \"invalid literal for int()\"", text: "Muncul waktu input nilainya pakai koma, misalnya 87,5. Harus bagaimana?", upvotes: 6, replies: [{ by: 2, text: "Pakai float, terus komanya diganti titik dulu pakai replace." }, { by: "teacher", text: "Tepat. Coba juga tangani kalau pengguna mengetik huruf.", accepted: true }] },
  { subject: "EKO", daysAgo: 11, by: 4, title: "Contoh barang yang permintaannya tidak turun walau harganya naik", text: "Selain beras, ada contoh lain?", upvotes: 5, replies: [{ by: 1, text: "Obat rutin. Mau naik juga tetap dibeli." }, { by: "teacher", text: "Contoh yang bagus. Istilahnya permintaan inelastis.", accepted: true }] },
  { subject: "SOS", daysAgo: 20, by: "teacher", title: "Bahan diskusi: gawai saat makan bersama", text: "Menurut kalian, ini perubahan norma atau pelanggaran norma? Tulis alasannya.", pinned: true, upvotes: 12, replies: [{ by: 0, text: "Perubahan. Di rumahku semua sudah menganggap biasa." }, { by: 9, text: "Di rumahku masih ditegur, jadi menurutku tergantung keluarganya." }] },
  { subject: "BIO", daysAgo: 13, by: 6, title: "Pewarna selain metilen biru untuk preparat bawang", text: "Di rumah cuma ada obat merah. Bisa?", upvotes: 6, replies: [{ by: "teacher", text: "Bisa, satu tetes saja lalu serap kelebihannya dengan tisu.", accepted: true }, { by: 6, text: "Berhasil, Bu. Dinding selnya kelihatan jelas." }] },
];

export const STUDENT_NOTES = [
  { subject: "FIS", daysAgo: 4, title: "Rumus gerak yang sering ketukar", text: "GLBB: v = v0 + at. Jarak: s = v0t + ½at².\n\nKalau benda jatuh, a = 10 dan v0 = 0. Cek satuannya dulu sebelum menghitung.", tags: ["rumus", "ulangan"], pinned: true },
  { subject: "BIND", daysAgo: 8, title: "Kerangka resensi", text: "1. Identitas buku\n2. Ringkasan, jangan bocorkan akhirnya\n3. Yang bagus dan yang kurang\n4. Cocok untuk siapa", tags: ["tugas"], pinned: false },
  { subject: "MTKW", daysAgo: 15, title: "Sudut istimewa", text: "sin 30° = ½, sin 45° = ½√2, sin 60° = ½√3.\nCos kebalikan urutannya.", tags: ["rumus"], pinned: false },
  { subject: "BING", daysAgo: 24, title: "Kata kerja tak beraturan yang harus dihafal", text: "go, went, gone\nwrite, wrote, written\nchoose, chose, chosen\nteach, taught, taught", tags: ["hafalan"], pinned: false },
  { subject: "BIO", daysAgo: 33, title: "Beda virus dan bakteri", text: "Virus: butuh inang, bukan sel, tidak mempan antibiotik.\nBakteri: sel tunggal, bisa hidup sendiri, ada yang menguntungkan.", tags: ["ringkasan"], pinned: false },
] as const;

export const OWN_NOTES: { subject: string | null; daysAgo: number; title: string; text: string; pinned: boolean }[] = [
  { subject: "KIM", daysAgo: 1, title: "Belajar buat kuis Kimia", text: "Ikatan ion, kovalen, logam.\nUlangi soal nomor 7 sampai 12, yang kemarin salah.", pinned: true },
  { subject: "BIO", daysAgo: 6, title: "Bawa buat praktikum", text: "Bawang merah 1 siung, silet, tisu. Kelompok sama Bella.", pinned: false },
  { subject: null, daysAgo: 19, title: "Ekskul yang mau dicoba", text: "Jurnalistik hari Rabu, atau paduan suara hari Jumat. Tanya kakak kelas dulu.", pinned: false },
];

export const TEACHER_NOTES = [
  { daysAgo: 2, title: "Siswa yang perlu didampingi", text: "Cek lagi nilai kuis terakhir. Ajak bicara sebelum pekan penilaian, jangan di depan kelas.", tags: ["wali-kelas"], pinned: true },
  { daysAgo: 10, title: "Alat lab yang harus dipesan", text: "Tali bandul 10 m, stopwatch 3 buah, beban 50 g.", tags: ["lab"], pinned: false },
  { daysAgo: 31, title: "Hasil rapat MGMP", text: "Kisi-kisi disamakan antarkelas. Bobot praktik tetap 25 persen.", tags: ["rapat"], pinned: false },
] as const;

export const FIRST_NAMES = {
  FEMALE: ["Aisyah", "Bella", "Clarissa", "Desi", "Elsa", "Fauzia", "Gita", "Hanifah", "Indah", "Jihan", "Kirana", "Laila", "Meisya", "Naura", "Olivia", "Puspita", "Qonita", "Rahma", "Sekar", "Tiara", "Ulfa", "Vania", "Wulan", "Yasmin", "Zahwa", "Amanda", "Bunga", "Cahya", "Devina", "Erika", "Febi", "Hasna", "Kania", "Larasati", "Maudy", "Nindya"],
  MALE: ["Aditya", "Bayu", "Cakra", "Dimas", "Evan", "Fadlan", "Galih", "Haikal", "Ilham", "Jordan", "Krisna", "Lukman", "Marcel", "Naufal", "Omar", "Pandu", "Rangga", "Satria", "Taufik", "Umar", "Vito", "Wahyu", "Yusuf", "Zaki", "Arkan", "Bagus", "Candra", "Dani", "Fajar", "Gibran", "Hafiz", "Irfan", "Kenzo", "Leon", "Rizky", "Surya"],
} as const;
export const LAST_NAMES = ["Nugroho", "Wijaya", "Santoso", "Hartono", "Setiawan", "Kusuma", "Siregar", "Halim", "Utama", "Wibowo", "Gunawan", "Simanjuntak", "Hakim", "Suryadi", "Mahendra", "Purnama", "Rahardjo", "Basuki", "Irawan", "Susanto", "Lubis", "Darmawan", "Pradana", "Yulianto", "Saputro", "Anggara", "Prasetya", "Handoko", "Wicaksono", "Maulida", "Budiman", "Fadillah", "Kurnia", "Nasution", "Rosadi", "Permadi"] as const;
export const PARENT_NAMES = ["Agung", "Sri", "Bambang", "Endang", "Eko", "Yuni", "Hendro", "Wati", "Iwan", "Ratna", "Joko", "Lestari", "Teguh", "Dewi", "Slamet", "Ningsih", "Yanto", "Siti", "Suryo", "Tuti", "Rudi", "Mega", "Hadi", "Erna"] as const;
