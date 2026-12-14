# Nabung

Aplikasi keuangan pribadi: catat transaksi, atur anggaran, wishlist, dan chat dengan asisten AI.

Dibuat dengan React + TypeScript + Vite + Tailwind CSS. Data disimpan di browser (localStorage), dan bisa disinkronkan antar perangkat lewat Supabase.

## Menjalankan di laptop

```bash
npm install
npm run dev
```

Buka `http://localhost:5175`.

Perintah lain:

```bash
npm run build    # build production
npm run preview  # cek hasil build
npm run lint     # oxlint
```

## Sinkronisasi laptop ↔ HP

Tujuannya: data di laptop dan HP jadi satu. Caranya pakai Supabase (database gratis).

### 1. Buat project Supabase

1. Buka [supabase.com](https://supabase.com) → daftar / login.
2. Klik **New project**, isi nama dan password, tunggu sampai project siap.

### 2. Buat tabel sinkron

1. Di dashboard Supabase, buka **SQL Editor** → **New query**.
2. Tempel seluruh isi file [`supabase/schema.sql`](supabase/schema.sql).
3. Klik **Run**. Pastikan tidak ada error.

### 3. Ambil kredensial

Buka **Project Settings** → **API**, catat:

- **Project URL** → isi ke `VITE_SUPABASE_URL`
- **anon public key** → isi ke `VITE_SUPABASE_ANON_KEY`

### 4. Isi environment variable

Untuk development di laptop, buat file `.env` (salin dari `.env.example`):

```bash
cp .env.example .env
```

Lalu isi:

```env
VITE_SUPABASE_URL=https://xxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
```

Restart `npm run dev` setelah mengubah `.env`.

Kalau aplikasi sudah di-deploy ke Vercel, tambahkan dua variable yang sama di
**Vercel → Project → Settings → Environment Variables**, lalu redeploy.

### 5. Hubungkan laptop dan HP

1. Buka aplikasi → **Pengaturan** → **Sinkronisasi Perangkat**.
2. Di laptop, klik **Buat kode sinkron**. Kode akan muncul (contoh `ABCD EFGH JKLM`).
3. Buka aplikasi yang sama di HP → **Pengaturan** → tempel kode tadi → **Hubungkan**.
4. Selesai. Perubahan di satu perangkat otomatis muncul di perangkat lain
   (langsung saat aplikasi difokuskan, dan maksimal ~60 detik kemudian).

Data lama yang sudah ada di laptop tetap aman: saat kode dibuat, data lokal
diunggah ke cloud. Saat HP bergabung, datanya digabung dengan data cloud.

### Cara kerja singkat

- Setiap transaksi/anggaran/wishlist punya `updatedAt` dan digabung per item
  berdasarkan `id`, jadi perubahan dari dua perangkat tidak saling menimpa.
- Penghapusan dicatat sebagai *tombstone* supaya item yang dihapus tidak
  muncul lagi dari perangkat lain.
- Chat **tidak** ikut disinkronkan (riwayat chat tetap lokal per perangkat).
- Kode sinkron adalah kunci akses. Simpan baik-baik dan jangan dibagikan —
  siapa pun yang punya kode bisa melihat dan mengubah data.

### Catatan keamanan

`anon key` Supabase memang aman dipublikasikan (selama RLS aktif). Yang
menjadi rahasia adalah **kode sinkron**. Jangan gunakan `service_role key`
di aplikasi frontend.

## Chatbot AI (Gemini)

Agar orang lain bisa langsung pakai chatbot tanpa memasukkan API key sendiri,
set environment variable **server-side** di Vercel (bukan `VITE_`):

- `GEMINI_API_KEY` = API key Gemini kamu (dari https://aistudio.google.com/apikey)

Tambahkan di **Vercel → Project → Settings → Environment Variables** (Production
/ Preview sesuai kebutuhan), lalu redeploy. Aplikasi akan memanggil endpoint
`/api/gemini` di sisi server sehingga key tidak terekspos ke browser.

## Deploy ke Vercel

Project ini sudah punya `vercel.json` (SPA rewrite, dengan pengecualian `/api/*`).
Setelah repo terhubung ke Vercel, setiap push ke `main` akan otomatis deploy.

Environment variables yang dipakai:
- `VITE_SUPABASE_URL` (wajib untuk sinkron)
- `VITE_SUPABASE_ANON_KEY` (wajib untuk sinkron)
- `GEMINI_API_KEY` (opsional tapi direkomendasikan; agar AI langsung bisa dipakai semua orang)
