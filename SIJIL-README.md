# Sijil Digital � pautan Google Drive

Peserta memasukkan No Badan. Sistem menyemak satu rekod sepadan dalam Kehadiran, TARIKH/MASA terisi, LAYAK SIJIL=YA dan LINK SIJIL. Sijil yang belum dipautkan memaparkan mesej belum tersedia. Tiada log masuk Google, penjanaan PDF, pemetaan akaun atau salinan PDF ke pelayan.

Pemilik menyediakan setiap PDF sendiri dan meletakkan pautan fail Drive dalam lajur LINK SIJIL pada baris peserta. Pautan biasa atau hyperlink sel disokong. Hanya pautan fail drive.google.com diterima. Pastikan fail peserta boleh dilihat oleh sesiapa yang mempunyai pautan serta muat turun/cetak dibenarkan; modul tidak mengubah perkongsian. Jangan masukkan pautan templat kosong bertandatangan. Templat asal kekal persendirian. SIJIL_TEMPLATE_ID dikekalkan dalam Tetapan hanya untuk menyekat pautan templat asal jika tersalah isi.

Pemilik telah menerima risiko bahawa sesiapa yang tahu atau meneka No Badan boleh mendapatkan sijil berkaitan. Tiada senarai peserta atau nama dikembalikan oleh modul; hanya pautan sijil yang sepadan. Pautan yang sudah diterima boleh dikongsi atau disimpan, dan STATUS_SIJIL=TUTUP tidak membatalkan pautan Drive tersebut.

## Pemasangan

Pasang Sijil.gs dan SijilAdmin.gs dalam projek terikat sedia ada. Kekalkan tiga laluan API-integration.patch. Jalankan sijilPrepareLinks sekali untuk menambah lajur kosong tanpa mengubah rekod peserta, menyembunyikan tab pentadbiran lama yang kosong dan membersihkan tetapan/properti sijil lama. Buang PdfRuntime.gs kerana tiada pemprosesan PDF diperlukan. Fail asal Code.gs/API.gs kekal kecuali laluan sijil.

Kekalkan STATUS_SIJIL=TUTUP sepanjang ujian. Frontend enabled=true hanya mengaktifkan semakan status; status Sheet menentukan pembukaan borang. Selepas ujian dan persediaan sijil selesai, pentadbir boleh menukar STATUS_SIJIL kepada BUKA. Butang Lihat/Cetak membuka paparan Drive; Cetak dilakukan melalui ikon pencetak dalam paparan itu. Muat Turun membuka laluan muat turun Drive.

## Ujian

`node --test tests/sijil.test.cjs` menguji data dummy sahaja: status tutup, padanan tunggal, kelayakan, pautan kosong/tidak sah, format G/ dan nombor bersifar di hadapan, hyperlink dan pautan keluar yang dibenarkan. Pengujian langsung Apps Script dan satu PDF dummy Drive masih diperlukan sebelum dibuka. Tiada font atau pustaka PDF diperlukan.
