ADENA ABSENSI — paket awal, 11 Desember 2026

ISI
absen/ = isi document root https://absen.adena.co.id
patch/ = overlay file ke document root https://bo.adena.co.id (bukan folder patch di web).
Tidak menyertakan database credentials/config/app.php. File asli tidak berubah.

PERSIAPAN
Backup file BO dan database. Uji staging sebelum produksi. PHP 8.1+ dengan PDO MySQL, GD JPEG; MySQL/MariaDB InnoDB. HTTPS valid kedua subdomain. Endpoint BO harus menerima header Authorization dan OPTIONS tanpa login redirect; CORS sudah dibatasi ke https://absen.adena.co.id. Apache mod_headers untuk .htaccess portal; Nginx harus menerapkan header setara. Jangan expose folder config, core, db, storage BO melalui web (sesuai konfigurasi hosting BO). Jangan cache API/foto. Batas body minimal 1 MB. Gunakan hanya jaringan HTTPS. Backup foto bersama database, tetapkan retensi sesuai kebijakan perusahaan.

INSTALASI
1. Backup index.php dan partials/sidebar.php BO. Overlay seluruh isi patch/ ke root BO. Patch disusun dari backoffice(1).zip; jika BO sudah lebih baru, merge perubahan router dan sidebar, jangan timpa membabi buta.
2. Buat subdomain absen.adena.co.id dengan SSL, upload seluruh isi absen/ termasuk .htaccess ke document root. URL API sudah tetap, tidak perlu pairing/API key atau DB kedua.
3. Login BO sebagai owner/admin > Pegawai > Rekapitulasi Absen. Tabel bo_live_* dibentuk otomatis; akun DB BO memerlukan CREATE TABLE.
4. Lokasi Absensi: pilih unit dari master aktif, masukkan koordinat pusat sebenarnya dan radius (default 50 m, akurasi maksimum 30 m). Koordinat tidak ditebak.
5. Aktivasi akun: pilih pegawai, masukkan password unik min 10 karakter, berikan ID assignment:... atau admin:... dan password secara privat. Reset akun juga melepaskan device binding dan sesi. ID ini terkait penempatan, sehingga perpindahan unit mungkin perlu aktivasi akun baru; riwayat lama tidak dihapus.
6. Pegawai buka Safari iPhone atau Chrome Android, login, izinkan kamera dan lokasi akurat, tunggu 3 sampel, tekan Foto & absen masuk/pulang. Tidak ada input galeri. Jika izin ditolak, aktifkan kembali dari pengaturan situs/HP. Browser hanya memberi indikasi anomali, bukan bukti Fake GPS. Session 12 jam, binding browser lokal (bukan IMEI). Home screen bisa ditambahkan manual; tidak ada mode offline.
7. BO: pilih bulan dan unit, lihat ringkasan, foto privat, koordinat, status; review dengan alasan. Export CSV kompatibel Excel. Final & Lock mengunci satu bulan seluruh unit, hanya bulan lampau setelah review selesai.

BATASAN VERSI INI
- Bukan deployment produksi yang sudah diuji. Sintaks PHP dan JS diperiksa; database riil, server, Safari/Chrome perangkat fisik belum diuji.
- Rekap berdasarkan event yang benar-benar tercatat; tidak otomatis menetapkan alpa, cuti, keterlambatan, lembur, jadwal lintas tengah malam atau potongan gaji. Engine payroll lama tidak disentuh. Sinkronisasi payroll/jadwal/cuti, koreksi manual lengkap, roster historis, lock per cabang, QR dinamis, retensi otomatis dan ekspor XLSX belum diterapkan. Satu masuk dan pulang per hari WIB. Ringkasan belum memasukkan pegawai tanpa event.
- Foto JPEG disimpan sebagai BLOB di DB baru agar tidak membutuhkan folder privat lintas hosting dan tidak membuka URL publik. Watermark ID dan waktu server. Perlu perencanaan ukuran backup dan retensi.
- Fake GPS/virtual camera/replay canggih tidak dapat dipastikan melalui browser; risiko berbasis lonjakan, perpindahan dan hash foto identik. Tidak menggunakan IP geolocation atau face recognition. Token sekali pakai pada pengiriman berhasil. Perangkat dapat menyalin data browser; binding bukan attestation.
- Jangan menghapus tabel payroll atau absensi lama. Jika perlu rollback, pulihkan index.php dan sidebar dan hapus file baru setelah backup. Tabel bo_live_* tetap dapat dipertahankan.

UJI PENERIMAAN (manual, sebelum produksi)
A. Login pegawai aktif dan gagal login pegawai nonaktif, password salah, perangkat lain; reset perangkat.
B. Safari iPhone dan Chrome Android: izin ditolak/diterima, lokasi akurat, kamera depan, tidak ada galeri, kamera berhenti saat batal.
C. Dalam radius, luar radius, GPS buruk, duplikat masuk, pulang sebelum masuk, challenge kedaluwarsa.
D. Rekap pilih bulan berbeda, unit berbeda, foto hanya owner/admin, CSV, review dan lock.
E. CORS origin asing ditolak, token salah ditolak, tidak ada perubahan payroll lama. Uji backup dan restore.
