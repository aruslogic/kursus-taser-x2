# Tetapan Kursus | IPD KLIA

PWA pentadbir pada `/kursus-taser-x2/admin/`. Borang mengambil nilai daripada tab `Tetapan` mengikut nama KEY. Simpan menghantar sel VALUE yang berubah dalam satu permintaan. Google Sheets menguatkuasakan kebenaran akaun.

## Persediaan Google sekali sahaja

1. Dalam Google Cloud, aktifkan Google Sheets API dan sediakan OAuth consent screen. Jika aplikasi dalam mod Testing, tambah akaun pentadbir sebagai test user.
2. Cipta OAuth client jenis Web application. Masukkan `https://aruslogic.github.io` di Authorized JavaScript origins. Untuk ujian lokal, tambah origin lokal yang digunakan, termasuk port.
3. Di PWA, isi OAuth Client ID dan pautan spreadsheet asal. Gunakan akaun Google yang mempunyai akses Editor. OAuth client secret tidak diperlukan.
4. Buka PWA dan sambung dengan Google. Untuk menguji simpan, gunakan salinan spreadsheet dengan format tab dan sel tarikh yang sama. Semak nilai baharu dalam tab Tetapan selepas menyimpan.

Aplikasi meminta skop Google Sheets bagi sesi OAuth dan menggunakan token dalam memori. Pautan spreadsheet dan client ID disimpan pada peranti selepas sambungan berjaya. Internet diperlukan untuk menyambung, membaca dan menyimpan.

Portal peserta sedia ada menggunakan API Apps Script. Kesan setiap tetapan pada peserta bergantung pada tetapan yang dibaca portal dan Apps Script. Sebagai contoh, tajuk pada halaman utama portal berada dalam HTML.

## Siri kursus

Nama kursus dipaparkan sebagai tajuk tetap. Borang menyunting siri aktif melalui baris `SIRI_AKTIF` dalam tab `Tetapan`. Pilihan siri dikunci apabila baris itu belum tersedia.

Sebelum menyediakan baris tersebut, kemas kini Apps Script supaya pendaftaran membaca dan menyimpan siri aktif ke lajur `SIRI` dalam tab `Kehadiran`. Isikan nombor 1 pada rekod lama. Semak duplikasi mengikut siri dan No Badan. Jika siri berubah ketika peserta sedang mendaftar, minta peserta muat semula sebelum menghantar kehadiran.

Semakan sijil peserta menerima No Badan sahaja. Apps Script perlu memulangkan semua sijil yang layak dan telah diterbitkan untuk No Badan itu, bersama nombor siri masing-masing. Pautan PDF diisi secara manual dalam `LINK SIJIL`. Uji peserta yang sama dalam dua siri sebelum menambah `SIRI_AKTIF` pada spreadsheet asal.
