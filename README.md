<div align="center">
  <img src="project/assets/app-192.png" width="88" alt="Logo KampusTask">

  <h1>KampusTask</h1>
  <p>Asisten kuliah pribadi · Satu aplikasi untuk mengatur kehidupan akademik.</p>

  ![Version](https://img.shields.io/badge/version-3.0.0-3849ec?style=flat-square)
  ![Android](https://img.shields.io/badge/Android-8.0%2B-3DDC84?style=flat-square&logo=android&logoColor=white)
  ![Java](https://img.shields.io/badge/Java-native-E76F00?style=flat-square)
  ![Offline](https://img.shields.io/badge/offline-first-087965?style=flat-square)
</div>

## Tentang KampusTask

KampusTask adalah aplikasi Android untuk mahasiswa yang ingin mengelola jadwal, tugas, ujian, catatan, kehadiran, nilai, dan waktu belajar dari satu tempat. Aplikasi dirancang untuk penggunaan pribadi, menyimpan data secara lokal, dan dapat digunakan tanpa akun, server, maupun koneksi internet untuk fitur utamanya.

## Tampilan aplikasi

<div align="center">
  <img src="docs/screenshots/beranda.png" width="23%" alt="Beranda">
  <img src="docs/screenshots/kalender.png" width="23%" alt="Kalender bulanan">
  <img src="docs/screenshots/nilai.png" width="23%" alt="Rekap nilai dan IPK">
  <img src="docs/screenshots/mode-gelap.png" width="23%" alt="Mode gelap">
</div>

<sub>Pratinjau antarmuka dengan data contoh. Tampilan komponen Android dapat berbeda menurut perangkat.</sub>

## Fitur utama

| Modul | Fitur |
| --- | --- |
| Beranda | Ringkasan jadwal, tugas terdekat, progres mingguan, hitung mundur kelas dan ujian |
| Jadwal | Jadwal kuliah berulang, kalender mingguan dan bulanan, deteksi jadwal bentrok |
| Tugas | Deadline, status selesai, checklist subtugas, lampiran dan pencarian |
| Pengingat | Notifikasi bertahap H-3, H-1, 2 jam sebelum dan saat tenggat, ringkasan pagi, aksi Selesai dan Tunda 10 menit |
| Kehadiran | Status hadir, izin, sakit, alpa, serta perhitungan sisa batas absen berdasarkan pengaturan kelas |
| Nilai | IPS dan IPK berbobot SKS, grafik semester, simulasi target IPK, kalkulator nilai tugas, UTS dan UAS |
| Ujian | Jadwal ujian, pengingat dan hitung mundur |
| Catatan | Catatan per mata kuliah, pencarian, sematan, lampiran dokumen dan rekaman suara lokal |
| Fokus | Timer Pomodoro, durasi yang dapat diatur, statistik sesi belajar |
| Personalisasi | Mode gelap, empat tema warna, pengaturan beranda dan widget layar utama Android |
| Data & privasi | Kunci biometrik/kredensial perangkat, backup JSON manual dan otomatis, pemulihan data, riwayat 8 versi dan sampah 30 item |

## Instalasi

1. Unduh APK versi 3.0.0 dari bagian **Releases** repositori jika sudah dipublikasikan, atau build dari kode sumber dengan petunjuk di bawah.
2. Buka APK di perangkat Android dan izinkan instalasi dari sumber tersebut apabila diminta.
3. Jalankan KampusTask. Buka menu **Pengingat** untuk memberi izin notifikasi dan alarm tepat waktu.
4. Tambahkan jadwal dan tugas pertama melalui tombol **+**.

Untuk pengguna KampusTask 2.0, APK resmi versi 3 memakai identitas paket dan sertifikat penandatanganan yang sama sehingga bisa diinstal sebagai pembaruan. Simpan cadangan terlebih dahulu. APK hasil build sendiri dengan kunci lain tidak dapat digunakan untuk menimpa instalasi resmi.

## Teknologi dan arsitektur

- **Java** — aktivitas Android, notifikasi, alarm, widget, biometrik, akses file dan perekaman audio.
- **HTML, CSS, JavaScript** — antarmuka lokal di Android WebView dengan font Plus Jakarta Sans dan ikon Feather.
- **SharedPreferences + JSON** — penyimpanan data lokal, dengan riwayat cadangan dalam penyimpanan aplikasi.
- **Android SDK 35** — target API 35, minimum API 26 (Android 8.0).
- **AAPT2, D8, ZIPALIGN, APKSIGNER** — alur kompilasi dan penandatanganan APK tanpa Gradle.

Aplikasi tidak membutuhkan API key atau backend. Integrasi lokasi cadangan menggunakan pemilih dokumen Android.

## Struktur repositori

```text
KampusTask/
├── README.md
├── .gitignore
├── docs/screenshots/        # Pratinjau antarmuka
├── project/
│   ├── AndroidManifest.xml  # Konfigurasi aplikasi dan izin
│   ├── build.sh             # Script build APK
│   ├── assets/              # HTML, CSS, JavaScript, font dan ilustrasi
│   ├── res/                 # Resource native Android, termasuk widget
│   └── src/
│       ├── MainActivity.java
│       ├── Agenda.java
│       ├── Alarm.java
│       ├── Archive.java
│       └── TodayWidget.java
└── build/
    ├── Check.java           # Uji logika penjadwalan
    └── test.py              # Uji antarmuka dengan Playwright
```

## Build dari source code

Persyaratan:

- Linux atau lingkungan shell Linux dengan Bash dan ZIP.
- JDK 21.
- Android SDK Platform 35 dan Build Tools 35.0.0.
- Keystore berisi satu kunci penandatanganan APK.

Dari direktori utama repositori, atur lokasi SDK. Contoh membuat kunci sendiri untuk pengembangan:

```bash
export ANDROID_HOME="$HOME/Android/Sdk"
mkdir -p "$HOME/.local/share/kampustask"

keytool -genkeypair \
  -keystore "$HOME/.local/share/kampustask/release.p12" \
  -storetype PKCS12 -alias kampustask \
  -keyalg RSA -keysize 3072 -validity 10000
```

Gunakan keystore yang sudah ada apabila membangun pembaruan untuk instalasi dengan kunci yang sama. Kemudian jalankan:

```bash
export KEYSTORE="$HOME/.local/share/kampustask/release.p12"
read -r -s -p "Password keystore: " KT_PASSWORD
echo
export KT_PASSWORD

bash project/build.sh
unset KT_PASSWORD
```

Hasil build adalah `KampusTask-3.apk` di direktori utama. Simpan keystore dan kata sandi di luar repositori. Gunakan kunci penandatanganan yang sama untuk rilis berikutnya.

## Pengujian

Uji antarmuka dari direktori utama menggunakan Python, Playwright dan Chromium:

```bash
python -m pip install playwright
CHROMIUM=/usr/bin/chromium python build/test.py
```

Sesuaikan variabel `CHROMIUM` dengan lokasi executable browser yang terpasang. Uji ini memakai antarmuka Android tiruan di browser.

Uji logika jadwal menggunakan Java dan pustaka `org.json:json:20240303`. Jika JAR pustaka tersebut sudah tersedia, jalankan:

```bash
mkdir -p /tmp/kampustask-tests
javac -cp /path/to/json-20240303.jar -d /tmp/kampustask-tests \
  project/src/Agenda.java build/Check.java
java -cp /tmp/kampustask-tests:/path/to/json-20240303.jar \
  id.kampustask.personal.Check
```

**Status versi 3.0.0:** kompilasi, verifikasi tanda tangan APK, uji antarmuka, migrasi data contoh dari v2, dan uji logika penjadwalan telah berhasil. Pengujian pada perangkat Android untuk widget, biometrik, mikrofon, pemilih file, aksi notifikasi dan cadangan otomatis masih diperlukan.

## Penyimpanan, backup dan privasi

Data utama tersimpan di perangkat. Gunakan **Profil → Simpan cadangan** atau **Cadangan otomatis** untuk menyimpan file JSON. Penyedia seperti Google Drive dapat dipilih jika tersedia di pemilih dokumen Android dan mendukung izin baca/tulis. Pemulihan mengganti data lokal, bukan menggabungkan perubahan. File JSON tidak memuat isi lampiran maupun rekaman audio, dan ekspor tidak dienkripsi. Simpan file cadangan di lokasi yang aman.

Izin alarm dan notifikasi memengaruhi ketepatan pengingat. Sistem Android dapat menunda notifikasi dalam mode hemat baterai. Fitur biometrik menggunakan keamanan perangkat yang sudah dikonfigurasi. Penghitungan kehadiran dan nilai adalah alat bantu pribadi; sesuaikan dengan aturan kampus.

## Lisensi dan kredit

Ketentuan lisensi untuk kode aplikasi belum ditetapkan oleh pemilik proyek. Lisensi font dan ikon pihak ketiga tersedia di [project/assets/assets/](project/assets/assets/).

---

<div align="center">
  <sub>Dibuat untuk membantu mahasiswa tetap terorganisir selama perkuliahan.</sub>
</div>
