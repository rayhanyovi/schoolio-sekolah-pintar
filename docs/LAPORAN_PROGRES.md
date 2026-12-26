# Laporan progres Schoolio

Ditulis Claude selama kamu pergi. Yang terbaru ada di paling atas.

## Menunggu keputusanmu

- **Situs live belum berubah.** Database produksi harus diperbarui dulu (dua pembaruan: berkas dan suka di forum), baru cabang `feat/data-berkas-penilaian` masuk ke `main`. Aku tidak menyentuh keduanya tanpa izinmu.

## Sudah selesai

### Cetak rapor dan ganti kata sandi
- **Cetak rapor** kucoba jadi PDF ukuran A4, satu siswa dan sekelas. Tiga hal kubetulkan: halaman kosong di belakang rapor satu siswa, warna header yang hilang saat dicetak, dan jarak atas yang tidak sama.
- **Ganti kata sandi** kucoba di database uji terpisah: isian yang salah ditolak dengan alasan yang jelas, kata sandi lama tidak bisa dipakai lagi, dan yang baru bisa.
- Di sekolah demo kata sandi memang tidak bisa diganti. Pesannya sekarang bahasa Indonesia.
- **Ganti kata sandi sekarang mengeluarkan perangkat lain**, juga lewat tautan lupa sandi dan reset oleh admin. Sudah kucoba dengan dua perangkat. Sebelum tayang, database produksi perlu diperbarui dulu.

### Icon aplikasi
- **Icon baru**: huruf "s" dari logo Schoolio yang memakai topi wisuda, di atas kuning. Icon lama ternyata bawaan alat pembuat aplikasi, bukan milik Schoolio.
- Dipakai di tab browser, di layar utama HP kalau situsnya disimpan ke sana, dan di menu samping yang sempit.
- Di tab browser gambarnya sedikit disederhanakan supaya tetap terbaca di ukuran kecil.

### Beranda dan header tabel
- **Beranda** keempat peran sekarang punya gambar di tiap baris, sama seperti halaman dalam: ikon mata pelajaran, tingkat kelas, atau tanggal.
- **Header berwarna** sesuai warna peran: hijau untuk siswa, kuning untuk guru, biru untuk orang tua, merah muda untuk admin. Dipakai di tabel nilai, rapor, jadwal, kalender, daftar absensi, dan kotak-kotak di Beranda.
- **Beranda admin**: kehadiran hari ini punya batang warna, dan titik warna Izin, Sakit, Alpa yang tadinya tidak muncul sudah beres.
- **Rapor per kelas** sekarang menampilkan inisial siswa.

### Halaman dalam dipoles
- **Jadwal**: di layar lebar jadi tabel dengan jam di kiri dan warna per mata pelajaran. Di layar sempit kamu pilih harinya, dan yang terbuka hari ini, lengkap dengan ruang dan tugas terdekat. Tanggal libur berwarna merah.
- **Profil dan Pengaturan sekolah**: isiannya dikelompokkan, dan Profil menampilkan wajah karaktermu.
- **Semua daftar** punya gambar di depannya: ikon per mata pelajaran, tingkat kelas (X, XI, XII), inisial orang, atau tanggal. Materi dikelompokkan per bulan.
- **Bentuk kecil**: pemilih berkas berbahasa Indonesia, kotak centang tidak lagi bulat, ikon kalender di isian tanggal seragam.
- Pilihan "Warna" di form mata pelajaran dihapus, karena tidak pernah berpengaruh ke tampilan mana pun.
- Dites: 135 tampilan (empat peran, tiga ukuran layar) tidak ada yang melebar atau tertindih, semua tes otomatis lolos, dan aplikasinya berhasil dibangun.

### Cek kerapian
- Semua halaman menu kubuka untuk empat peran, di ukuran HP, tablet, dan komputer. Tidak ada yang melebar keluar layar.
- Tabel nilai dan rapor di HP kuubah jadi baris biasa, karena tadinya nilai akhirnya tidak kelihatan tanpa digeser.
- Tulisan diseragamkan: tidak ada lagi campuran "Anda" dan "kamu", dan "Pilihan Ganda" jadi "Pilihan ganda". Kabar nilai di sekolah demo akan menyebut tugas dan angkanya setelah data demonya diisi ulang.
- Semua 669 tes otomatis lolos dan aplikasinya berhasil dibangun untuk produksi.

### Profil, notifikasi, dan halaman galat
- **Profil** kutulis ulang jadi tiga tab: Data diri, Kata sandi, Notifikasi. Tombol foto yang tidak bisa dipakai sudah hilang.
- **Pilihan notifikasi** sekarang punya halamannya. Sebelumnya pengaturannya ada tapi tidak bisa dibuka.
- **Orang tua** bisa menambah anak lagi dari Profil, tidak hanya saat mendaftar.
- **Lonceng**: tiap kabar bisa diklik dan langsung membuka halamannya.
- **Email notifikasi** dikirim setelah tombolnya selesai, jadi guru tidak menunggu puluhan email terkirim.
- **Halaman tidak ditemukan** tadinya masih bahasa Inggris. Sekarang bahasa Indonesia dan pakai gambar guru. Halaman yang rusak juga punya layarnya sendiri dengan tombol Coba lagi.
- Pindah pelajaran saat absensi belum disimpan sekarang ditanya lewat kotak yang serasi, bukan kotak bawaan browser.

### Bobot nilai dan rapor
- **Guru** mengatur bobot PR, kuis, ujian, dan praktik per kelas dan mata pelajaran. Jumlahnya harus 100%.
- **Penilaian** menampilkan nilai per jenis dan nilai akhirnya. Jenis yang belum ada nilainya tidak dihitung nol.
- **Rapor** punya menu sendiri. Admin menerbitkan per kelas, wali kelas bisa melihat kelasnya, siswa dan orang tua melihatnya setelah terbit dan dapat kabar.
- Rapor yang sudah terbit tidak berubah diam-diam. Kalau nilainya berubah, admin memilih memperbaruinya.
- Bisa dicetak, satu siswa atau sekelas.
- Dites: tes otomatis baru lolos, dan sudah kucoba sebagai admin, guru, siswa, dan orang tua. Cetaknya sudah kucoba jadi PDF, belum ke printer sungguhan.

### Mengubah tugas, jadwal, jurusan, tahun ajaran, dan akun
- **Tugas** bisa diubah setelah dibagikan, bisa untuk beberapa kelas sekaligus, dan tidak wajib pakai soal. Guru juga bisa menerima yang terlambat sampai tanggal tertentu.
- **Jadwal** bisa diubah dan dihapus dari panel hari. Kalau bentrok, disebut siapa dan di kelas mana.
- **Jurusan, tahun ajaran, jam pelajaran** bisa ditambah, diubah, dihapus. Halaman Jurusan, Pengaturan, dan Pengguna kutulis ulang supaya setenang halaman lain.
- **Siswa** punya status: aktif, lulus, pindah, tidak aktif. Siswa yang belum punya kelas sekarang kelihatan di daftar; dulu hilang.
- Bug yang ketemu dan sudah beres:
  - Setelah ganti semester, jadwal baru selalu dianggap bentrok dengan jadwal semester lalu.
  - Menghubungkan siswa ke orang tua diam-diam memutus hubungan yang sudah ada.
  - Mengubah data siswa menghapus jenis kelaminnya.
  - Ganti email tidak ikut mengganti email untuk masuk.
- Dites: tes otomatis lolos, dan alur utamanya sudah kucoba di browser.

### Forum
- Bisa mengubah dan menghapus diskusi atau balasan sendiri. Guru bisa menghapus punya siapa saja.
- Tombol Suka: satu orang satu suka, tekan lagi untuk batal.
- Yang bertanya atau guru bisa memilih jawaban terbaik.
- Guru bisa membuat diskusi khusus satu kelas. Penanya dapat notifikasi kalau dibalas.
- Dites: tes otomatis lolos, dan sudah kucoba bertanya sebagai siswa lalu membalas sebagai guru.

### Tombol Hapus
- Sebelumnya hampir semua gagal: kelas, mata pelajaran, jurusan, soal, paket soal, diskusi, akun. Sekarang jalan.
- Kalau datanya masih dipakai, muncul alasannya, misalnya "Jurusan ini masih dipakai 6 kelas, jadi belum bisa dihapus."
- Semua tombol Hapus sekarang bertanya dulu.
- Dites: tes otomatis lolos, dan sudah dicoba di sekolah demo.

### Soal dari Bank Soal
- Siswa melihat soalnya dan menjawab per nomor. Kunci jawaban tidak pernah dikirim ke siswa.
- Guru melihat jawaban, benar atau salahnya, kuncinya, dan hitungan nilai pilihan gandanya.
- Dites: tes otomatis lolos, dan sudah kucoba sebagai siswa dan sebagai admin.

## Tidak termasuk

Ini modul besar untuk tahap berikutnya di `docs/PRODUCT.md`, jadi tidak kukerjakan: ujian online, perpustakaan, transkrip, sertifikat, dan ekspor e-Rapor.
