# Jejak Cerita Kita (Versi Database Supabase)

Album kenangan perjalanan yang dimulai dalam keadaan kosong. Kamu dan pasanganmu bisa langsung upload foto, tulis cerita, edit, hapus, dan atur nama/tanggal jadian langsung dari web tanpa mengedit kode lagi.

## Isi Folder
- `index.html` — Struktur halaman web
- `style.css` — Tema warna & animasi
- `script.js` — Logika web & koneksi ke Supabase
- `supabase_setup.sql` — Script 1-klik untuk membuat tabel database & bucket foto di Supabase

## Cara Setup Supabase (5 Menit)
1. Buka https://supabase.com -> Login -> **New Project** (pilih region Singapore).
2. Buka menu **SQL Editor** -> **New Query** -> salin seluruh isi file `supabase_setup.sql` -> klik **Run**.
3. Buka **Project Settings -> API**, salin **Project URL** dan **anon / public key**.
4. Buka `script.js` di VS Code, lalu tempelkan keduanya di baris paling atas:
   ```js
   const SUPABASE_URL = 'https://xxxx.supabase.co';
   const SUPABASE_ANON_KEY = 'eyJhbGciOi...';
   ```
5. Push folder ini ke repositori GitHub baru lalu deploy di Vercel (Framework Preset: **Other**).
