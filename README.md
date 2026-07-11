# RAB SPPG — Aplikasi Input Anggaran Bahan Baku

Aplikasi web sederhana untuk input RAB (Rencana Anggaran Biaya) bahan baku harian,
menggantikan pengisian manual di Excel. Tanpa login — langsung masuk ke dashboard.

## Fitur

- Input bahan baku pakai **nama lengkap atau singkatan** (contoh: `baput` → Bawang Putih,
  `bamer` → Bawang Merah). Daftar singkatan ada di `api/_master_data.py`, tinggal tambah
  sendiri jika perlu.
- Satuan otomatis terisi sesuai bahan (Kg, Pcs, Liter, Ikat, Botol, dll — sesuai data di
  file RAB asli), tapi tetap bisa diedit manual.
- Jumlah (Qty × Harga) dan total belanja dihitung otomatis, termasuk **Sisa** dari
  Anggaran Tersedia, dan total per jenis porsi (Porsi Kecil / Porsi Besar).
- Dua bagian per hari: **Peserta Didik** dan **Non Peserta Didik** (Busui/Bumil/Balita),
  persis seperti struktur file RAB asli.
- Simpan banyak hari sekaligus (tersimpan di browser/localStorage — tanpa database).
- **Unduh Excel** per hari, atau **Unduh Rekap Semua Hari** — file dibuat dengan Python
  (openpyxl) meniru format file RAB asli (judul, tabel, JUMLAH/ANGGARAN/SISA, tabel
  porsi, dan sheet REKAP jika lebih dari 1 hari).

## Struktur folder

```
rab-app/
├── api/
│   ├── _master_data.py   # data bahan baku + singkatan (bukan endpoint)
│   ├── items.py          # GET /api/items  -> kirim data master ke frontend
│   └── generate.py       # POST /api/generate -> buat & kirim file .xlsx
├── public/
│   ├── index.html        # halaman dashboard (satu halaman, tanpa login)
│   ├── style.css
│   └── app.js
├── requirements.txt       # dependency Python (openpyxl)
├── vercel.json
└── README.md
```

## Menjalankan di lokal

Butuh [Vercel CLI](https://vercel.com/docs/cli):

```bash
npm i -g vercel
cd rab-app
vercel dev
```

Buka `http://localhost:3000`.

## Deploy ke Vercel

1. Push folder `rab-app` ini ke repo GitHub, **atau**
2. Deploy langsung dari CLI:
   ```bash
   cd rab-app
   vercel        # ikuti prompt untuk link/buat project
   vercel --prod # deploy ke production
   ```

Tidak perlu konfigurasi tambahan — Vercel otomatis mendeteksi `api/*.py` sebagai
Python Serverless Functions dan menyajikan folder `public/` sebagai halaman statis.

## Menambah / mengubah bahan baku & singkatan

Edit `api/_master_data.py`, tambahkan entri baru ke dictionary `MASTER_DATA`, contoh:

```python
"Cabe Rawit": {"unit": "Kg", "harga": 55000, "aliases": ["cabrawit", "cabe rawit"]},
```

Setelah deploy ulang, singkatan langsung bisa dipakai di form input (autocomplete).

## Catatan

- Tidak ada database — data tersimpan di `localStorage` browser masing-masing perangkat.
  Kalau butuh data tersimpan di server/dibagi banyak orang, perlu tambahan database
  (mis. Vercel Postgres/KV) — beri tahu saja kalau mau dikembangkan ke arah itu.
- Format & tata letak file Excel hasil unduhan meniru `RAB_PERIODE_7.xlsx` yang dijadikan
  acuan (judul SPPG, tabel bahan, JUMLAH/ANGGARAN TERSEDIA/SISA, tabel jenis porsi, dan
  sheet REKAP untuk rentang tanggal).
