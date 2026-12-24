# 📦 Panduan Storage Chat (Supabase) — Gambar & Pesan Suara

Panduan ini khusus untuk **penyimpanan file lampiran chat** (gambar & rekaman suara) pakai **Supabase Storage** — supaya **gratis tanpa kartu kredit** (Firebase Storage sejak Feb 2026 wajib paket Blaze/kartu).

**Yang pakai Supabase di aplikasi ini cuma Storage doang.** Login Google, profil, favorit, history, dan pesan chat tetap di **Firebase** — jadi kamu **tidak perlu** Client ID/Secret Google, tidak perlu SQL tabel, tidak perlu setup auth di Supabase.

> Yang kamu butuhkan cuma: **Project URL + Anon Key** (Langkah 1) dan **tempel 1 blok SQL** (Langkah 2). Selesai, ±5 menit.

---

## 🗂️ Daftar Isi

| Langkah | Isi |
|---|---|
| 1 | Ambil Project URL + Anon Key dari Supabase |
| 2 | SQL Injector: buat bucket + aturan (copy-paste) |
| 3 | Isi file `.env` (2 variabel) |
| 4 | Uji kirim gambar/voice |
| — | Cara kerja simpan-di-HP (fallback saat pause) |
| — | Tabel Masalah Umum |

---

## Langkah 1 — Ambil Project URL + Publishable Key

1. Buka **https://supabase.com/dashboard** → login → pilih project kamu (atau buat baru: **New project**, isi nama + password database, tunggu ±2 menit jadi).
2. Ambil dua nilai ini — **cara termudah**: klik tombol **`Connect`** di halaman project → langsung terlihat **Project URL** dan **Publishable key** (siap copy).
   - *Cara alternatif:* sidebar → **`Settings` → `API Keys`** → tab **`Publishable and secret API keys`**.

   | Yang dicari | Variabel `.env` | Contoh tampilan |
   |---|---|---|
   | **Project URL** | `VITE_SUPABASE_URL` | `https://abcdefgh.supabase.co` |
   | **Publishable key** | `VITE_SUPABASE_ANON_KEY` | `sb_publishable_D40iBx...` (pendek) |

> 💡 **Soal nama "anon key":** Supabase sudah mengganti *anon key* lama (string panjang `eyJ...`) dengan **Publishable key** (`sb_publishable_...`) sejak 2025 — **fungsinya sama persis** dengan anon key lama. Project baru bahkan tidak lagi punya anon key lama, jadi kalau kamu tidak menemukan tulisan "anon public", itu normal. Yang kamu butuhkan ya **Publishable key** tadi, disimpan ke variabel `VITE_SUPABASE_ANON_KEY`.
>
> ⚠️ **JANGAN pakai `sb_secret_...` / `service_role`** — itu kunci super-user untuk server/backend, bukan untuk aplikasi web.

---

## Langkah 2 — SQL Injector (Buat Bucket + Aturan)

Ini bagian yang biasanya bikin bingung — **ikuti persis**:

1. Di dashboard Supabase, klik menu **`SQL Editor`** (ikon terminal `>_` di sidebar).
2. Klik tombol **`New query`** (atau `+`).
3. **Hapus semua isi** kotak, lalu **tempel** kode ini:

```sql
-- ============================================================
-- STORAGE UNTUK LAMPIRAN CHAT NEFUSOFT (gambar & pesan suara)
-- Aman dijalankan berkali-kali (idempoten)
-- ============================================================

-- 1. Buat bucket 'chat_attachments' dengan akses publik (boleh dilihat semua orang lewat URL)
insert into storage.buckets (id, name, public)
values ('chat_attachments', 'chat_attachments', true)
on conflict (id) do nothing;

-- 2. Hapus policy lama jika ada (mencegah duplikat/error saat dijalankan ulang)
drop policy if exists "Public read chat attachments" on storage.objects;
drop policy if exists "Upload chat attachments with limits" on storage.objects;

-- 3. ATURAN BACA: siapa saja boleh melihat file (gambar/voice di chat)
create policy "Public read chat attachments"
on storage.objects for select
using (bucket_id = 'chat_attachments');

-- 4. ATURAN UPLOAD: boleh tanpa login (login urusan Firebase),
--    TAPI dibatasi: maksimal 10 MB dan hanya tipe gambar/audiocreate policy "Upload chat attachments with limits"
on storage.objects for insert
with check (
  bucket_id = 'chat_attachments'
  and request.size <= 10 * 1024 * 1024
  and request.resource.content_type ~ '^(image|audio)/'
);
```

4. Klik **`Run`** (tombol hijau, atau `Ctrl+Enter`).
5. **Hasil yang benar:** panel bawah menampilkan **`Success. No rows returned`** (atau `CREATE POLICY` / `INSERT0`). Kalau merah, baca Tabel Masalah Umum di bawah.

**Apa yang barusan terjadi:**
- Bucket **`chat_attachments`** jadi, dan file di dalamnya bisa dilihat publik lewat URL (semua user chat bisa lihat gambar kamu).
- Upload **boleh tanpa login Supabase** (karena login di Firebase), tapi **dibatasi**: maks **10 MB** dan hanya tipe **image/*** atau **audio/*** — jadi orang iseng gak bisa unggah file sembarangan.
- Tidak ada aturan hapus/ubah → file yang terkirim tidak bisa dihapus orang lain.

---

## Langkah 3 — Isi File `.env` (2 Variabel)

Di folder **root project** (sejajar `package.json`):

| Sistem | Perintah |
|---|---|
| Windows (CMD/PowerShell) | `copy .env.example .env` (kalau `.env` belum ada) |
| Mac / Linux | `cp .env.example .env` (kalau `.env` belum ada) |

Buka `.env` dengan VS Code, lalu **tambahkan** 2 baris ini (isi dengan nilai dari Langkah 1):

```env
VITE_SUPABASE_URL=https://project-anda.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_GantiDenganKeyPublishableKamu
```

- Tanpa tanda kutip, tanpa spasi di akhir baris.
- Simpan (`Ctrl+S`), lalu **restart dev server**: `Ctrl+C` → `npm run dev`.
- Untuk **Vercel**: tambahkan kedua variabel ini di **Settings → Environment Variables** lalu **Redeploy** (sama seperti langkah Firebase di FIREBASE_GUIDE.md Langkah 8).

---

## Langkah 4 — Uji Coba

1. Buka aplikasi → login → buka chat (halaman Watch atau floating chat).
2. Kirim **1 gambar** → harusnya langsung terkirim dan tampil.
3. Kirim **1 pesan suara** → harusnya bisa diputar.
4. Kalau gagal: **F12 → Console** → baca pesan error → cocokkan di Tabel Masalah Umum.

---

## 🔄 Cara Kerja "Simpan di HP" (Fallback Anti-Pause)

Kode: `src/utils/chatOutbox.js` + `src/utils/supabase.js`

```
Kirim gambar/voice
      │
      ▼
Upload ke Supabase Storage ── sukses ──▶ pesan terkirim (normal)
      │
     gagal (project pause / offline / error)
      │
      ▼
FILE + PESAN DISIMPAN DI HP (IndexedDB)  ◀── badge "⧗ menunggu" muncul di chat
      │
      ▼  otomatis dicoba lagi: saat app dibuka, internet pulih, tiap 2 menit,
      │  dan saat user login
      │
Supabase pulih? ── ya ──▶ file diupload → pesan terkirim ke semua orang → badge hilang
      │
     belum → tetap tersimpan di HP, tidak hilang walau app ditutup
```

**Anti-pause otomatis:** setiap kali aplikasi dibuka, ada *ping* ringan ke Supabase Storage (maks 1x sehari) supaya project **tidak pernah dianggap idle 7 hari** → jarang sekali kena pause. Kalau pun kena, ping berikutnya + request user akan menyalakan lagi (±2 menit pemanasan).

**Catatan jujur:**
- Pesan **teks biasa** (tanpa lampiran) tetap langsung terkirim — tidak lewat antrian ini.
- Selama Supabase **pause**, file lama juga gak bisa dilihat siapa pun (itu sifat pause Supabase) — begitu pulih, semua normal lagi.
- Kuota gratis Supabase Storage: **1 GB penyimpanan, 5 GB unduhan/bulan, maks 50 MB/file** (kebijakan kita lebih ketat: 10 MB). Kalau penuh, upload gagal → masuk antrian lokal dulu, dan kamu perlu naik paket atau bersihkan file lama.

---

## 🩺 Tabel Masalah Umum

| Gejala / Error | Penyebab | Solusi |
|---|---|---|
| Console: *"Supabase Storage config is missing"* | `.env` belum diisi / salah nama / belum restart | Ulangi **Langkah 3** → restart `npm run dev` |
| Gak ketemu "anon public" / key `eyJ...` | Supabase sudah ganti sistem key — project baru (Nov 2025+) tidak punya anon key lama | Pakai **Publishable key** (`sb_publishable_...`) dari tombol **Connect** atau **Settings → API Keys** — fungsinya sama persis, isi ke `VITE_SUPABASE_ANON_KEY` |
| Error `Bucket not found` | SQL Langkah 2 belum dijalankan / gagal | Jalankan ulang SQL di **SQL Editor**, pastikan **Run** sukses |
| Error `new row violates row-level security policy` / `unauthorized` saat upload | Policy (SQL langkah 2) belum ada atau gagal | Jalankan ulang SQL Langkah 2 (aman dijalankan berkali-kali) |
| Upload error `Payload too large` / 413 | File > 10 MB | Kompres file dulu — batas kita 10 MB (Supabase sendiri 50 MB) |
| Gambar tidak muncul (404) | Bucket belum `public` atau file belum ke-upload | Cek hasil SQL langkah 2; cek juga antrian "⧗ menunggu" apakah masih tertunda |
| Pesan dapat badge **"⧗ menunggu"** terus | Supabase masih pause/offline | **Normal** — file aman di HP. Buka app lagi saat internet/Supabase pulih, otomatis terkirim |
| Login error di Supabase? | — | **Gak akan terjadi** — login tidak pakai Supabase, urusan Firebase |
| Project ke-pause (dashboard kuning "Paused") | Idle 7 hari | **Buka aplikasi** (ping jalan) atau klik **Resume** di dashboard; ±2 menit pulih. Setelah pernah ping, pause makin jarang |

---

## ✅ Selesai!

Ceklis cepat:
- [ ] SQL Langkah 2 sukses (`Success. No rows returned`)
- [ ] `.env` punya `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`, server di-restart
- [ ] Kirim gambar & voice di chat berhasil
- [ ] (Opsional) Matikan koneksi internet → kirim gambar → muncul badge "⧗ menunggu" → nyalakan lagi → terkirim otomatis ✓

Setup backend yang lain (login Google, Firestore, rules) ada di [FIREBASE_GUIDE.md](./FIREBASE_GUIDE.md).
