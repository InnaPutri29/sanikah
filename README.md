# SANIKAH

Generator formulir nikah otomatis. Isi data sekali, lalu formulir berikut terisi dan bisa diunduh dalam satu PDF:

- Model N1 – Pengantar Nikah (calon suami & calon istri)
- Model N2 – Permohonan Kehendak Perkawinan
- Model N4 – Persetujuan Calon Pengantin
- Model N5 – Surat Izin Orang Tua (calon suami & calon istri)
- Model N6 – Surat Keterangan Kematian (opsional)
- Surat Keterangan Wali Nikah

PDF dibuat di browser (jsPDF), tanpa server dan tanpa database. Data tersimpan otomatis di
`localStorage` browser sebagai **Riwayat**, jadi bisa dibuka dan diperbaiki lagi nanti.
Gunakan **Ekspor cadangan / Impor** untuk memindahkan data ke perangkat lain.

Fitur lain:
- **Cek kelengkapan** sebelum cetak (NIK 16 digit, isian wajib, tanggal akad) dan **peringatan usia**
  (di bawah 21 → N5 dicentang otomatis; di bawah 19 → perlu dispensasi kawin).
- **Dokumen tambahan N2 otomatis** sesuai keadaan (N5, N6, keterangan wali, akta cerai, dispensasi).
- **N1 dari desa lain** untuk calon yang berasal dari luar desa.
- **Unduh per formulir** (tombol PDF di samping tiap formulir).
- **Ekspor/Impor Excel** (.xlsx) untuk rekap data; semua sel disimpan sebagai teks agar NIK tidak berubah.
- **PWA**: bisa dipasang di HP/komputer seperti aplikasi dan tetap jalan tanpa internet.

**Isi otomatis dari foto KK/KTP (beta):** foto dibaca dengan OCR [Tesseract.js](https://tesseract.projectnaptha.com/)
langsung di browser (foto tidak diunggah). Mesin OCR dan data bahasa Indonesia diunduh sekali dari CDN saat fitur
pertama dipakai. Hasil OCR perlu diperiksa sebelum dimasukkan ke formulir.

## Menjalankan di komputer

```bash
npm install
npm run dev      # buka http://localhost:5173
```

## Deploy ke Vercel

**Lewat GitHub (disarankan):**
1. Unggah folder ini ke repository GitHub (folder `node_modules` dan `dist` tidak perlu diunggah).
2. Di https://vercel.com, pilih **Add New → Project**, lalu pilih repository tersebut.
3. Vercel otomatis mendeteksi **Vite** (Build Command `npm run build`, Output `dist`). Klik **Deploy**.

**Lewat Vercel CLI:**
```bash
npm i -g vercel
vercel          # deploy pratinjau
vercel --prod   # deploy produksi
```

## Struktur

- `src/schema.js` – daftar isian formulir, data contoh, pengisian otomatis (bin/binti, wali, pemohon)
- `src/pdf.js` – tata letak setiap formulir PDF
- `src/main.js` – tampilan, riwayat (localStorage), pratinjau, unduh
- `src/checks.js` – cek kelengkapan; `src/excel.js` – ekspor/impor Excel
- `src/scan.js` – fitur foto KK/KTP (OCR); `src/ocrParse.js` – pengurai teks KK/KTP
- `MODEL N1-N6.pdf` – formulir asli sebagai acuan
