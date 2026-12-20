# KampusTask 3.0

Untuk Android 8+, gunakan WebView yang mendukung JavaScript modern. Instal langsung di atas versi 2 dengan identitas id.kampustask.personal dan sertifikat yang sama. Simpan cadangan JSON sebelum memperbarui. Versi 1 memakai paket lain dan perlu migrasi JSON. Jangan hapus versi sebelumnya sampai data terverifikasi.

## Mulai

- Profil → Tampilan & beranda mengatur empat warna, mode gelap, dan bagian beranda. Tambah widget melalui pemilih widget Android.
- Pengingat → izinkan notifikasi dan alarm tepat waktu. Ringkasan pukul 07.00 mengikuti zona waktu HP. Pengingat bertahap tugas menambahkan H−3, H−1, dua jam sebelum dan saat tenggat jika pengingat utama aktif. Selesai dan Tunda 10 menit tersedia dari notifikasi sesuai jenisnya saat kunci aplikasi tidak aktif. Android dapat menunda alarm. Buka kembali setelah penghentian paksa.
- Absensi menghitung setiap status selain Hadir sebagai absen. Ubah jumlah pertemuan dan batas minimum sesuai aturan kelas. Ketuk entri untuk koreksi.
- Nilai menggunakan skala 0–4 dan SKS, termasuk mata kuliah ulang. Simulasi tidak mengubah rekap. Kalkulator tugas, UTS dan UAS menghasilkan nilai 0–100.
- Sesi Fokus yang tuntas dicatat ketika aplikasi aktif kembali. Fitur ini tidak memblokir aplikasi lain.
- Tugas dan catatan bisa menyimpan tautan file dan rekaman lokal. Hentikan rekaman sebelum menutup formulir. Audio tersimpan di ruang pribadi aplikasi. Berkas tidak disalin ke JSON dan tautan bisa tidak berlaku di perangkat lain. Data JSON maksimal 4 MB.
- Profil → Kunci aplikasi memakai biometrik atau kredensial layar Android. Kunci ini menyembunyikan detail pada widget dan notifikasi, tidak mengenkripsi ekspor.
- Riwayat berisi hingga 8 versi sebelumnya. Sampah menampung 30 item terakhir. Cadangan dan riwayat dapat menyimpan entri yang telah dihapus.
- Pilih lokasi cadangan otomatis di Profil. Google Drive dapat dipakai apabila muncul dan mendukung izin baca/tulis berkelanjutan. Untuk HP lain, hubungkan file JSON yang sama, lalu gunakan Ambil perubahan sebelum mengedit. Perubahan disimpan otomatis ke file saat proses berjalan. Periksa status terakhir di Profil. Hindari mengedit bersamaan. Pemulihan mengganti data lokal, tidak menggabungkannya. Simpan salinan terpisah saat ada konflik.

## Build
Gunakan Linux, JDK 21, Android SDK Platform 35 dan Build Tools 35.0.0, bash dan zip. Dari direktori project jalankan bash build.sh dengan ANDROID_HOME, KEYSTORE (jalur absolut ke keystore satu kunci), dan KT_PASSWORD di lingkungan. Gunakan password kunci yang sama dengan keystore. TOOLS dan PLATFORM opsional untuk memilih direktori Build Tools dan android.jar secara eksplisit. Hasil build berada di direktori induk. Kunci penandatanganan tidak termasuk dalam kode sumber. Instalasi menggunakan kunci lain memerlukan pencadangan dan migrasi data.

## Pengujian
Jalankan python build/test.py dari direktori induk menggunakan Playwright Python dan Chromium (variabel CHROMIUM). Tes memakai pengganti antarmuka Android di browser. Untuk uji penjadwalan, kompilasi src/Agenda.java dan ../build/Check.java dengan pustaka org.json 20240303 lalu jalankan id.kampustask.personal.Check. Uji pada perangkat juga diperlukan untuk izin Android, notifikasi, serta pemilih file sistem.
