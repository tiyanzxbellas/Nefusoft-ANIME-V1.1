# Panduan Fitur Chat Premium, Upload Gambar & Pesan Suara (Firebase)

Dokumen ini menjelaskan rancangan arsitektur fitur chat NefuSoft Anime: balasan chat (thread), isolasi komentar per episode, pengunggahan gambar, pengiriman pesan suara (voice message), serta sistem keamanannya di atas **Firebase Firestore & Storage**. Setup backend lengkap (project, login, rules) ada di [FIREBASE_GUIDE.md](./FIREBASE_GUIDE.md).

---

## 1. Kenapa Firebase untuk Fitur Ini?

Firebase menyediakan semua komponen backend yang kita butuhkan secara instan:

1. **Cloud Firestore**: Dokumen JSON fleksibel untuk pesan chat dengan filter `anime_id` + `episode_id` (pemisahan ruang per episode), field `parent_id` untuk relasi balasan (thread), serta field `image_url` / `audio_url` untuk lampiran.
2. **Supabase Storage**: Penyimpanan objek untuk berkas gambar (`.jpg`, `.png`, dll.) dan rekaman suara (`.webm`, `.mp3`) — gratis tanpa kartu. Setup-nya ada di [STORAGE_GUIDE.md](./STORAGE_GUIDE.md). Kalau Supabase sedang pause/offline, file otomatis disimpan dulu di perangkat pengirim (chat outbox) dan dikirim ulang saat pulih.
3. **Realtime (`onSnapshot`)**: Mengalirkan pesan baru, gambar baru, dan pesan suara baru secara instan kepada pengguna lain yang sedang berada di ruangan chat yang sama — tanpa perlu komponen realtime terpisah.

---

## 2. Sistem Keamanan (Anti Injeksi & Akses Sembarangan)

### Tidak Ada SQL — Serangan SQL Injection Tidak Berlaku

Firestore **bukan database SQL**. Semua interaksi lewat SDK berbasis dokumen (JSON) dan RPC terstruktur, bukan string query yang dirangkai. Input seperti `'; DROP TABLE live_chat; --` diperlakukan murni sebagai **nilai teks biasa** dan dirender apa adanya di layar — mustahil mengeksekusi perintah apa pun.

### Lapisan Keamanan yang Aktif

1. **Security Rules (server-side)**: Setiap baca/tulis dinilai oleh rules di server Firebase. Untuk live chat (lihat [FIREBASE_GUIDE.md — Langkah 5B](./FIREBASE_GUIDE.md)):
   - *Read* publik boleh (tamu bisa membaca komentar).
   - *Create* hanya boleh untuk user login, dan `user_id` pada pesan **wajib sama** dengan `request.auth.uid` — manipulasi `user_id` lewat request manual akan ditolak server.
   - Pesan dibatasi maksimal **300 karakter**, bertipe string.
   - *Update/Delete* chat **dilarang total** (pesan bersifat permanen).
2. **Validasi tipe field**: Rules memaksa `message` bertipe `string` — payload aneh (objek/array) langsung ditolak sebelum tersimpan.
3. **Storage bucket policy**: Upload dibatasi maksimal **10 MB** per berkas dan hanya tipe `image/*` atau `audio/*` (lihat SQL di STORAGE_GUIDE.md Langkah 2).

---

## 3. Struktur Data Chat di Firestore

Collection `live_chat` — satu dokumen per pesan:

| Field | Tipe | Keterangan |
|---|---|---|
| `user_id` | string | UID pengirim (dicek rules terhadap `auth.uid`) |
| `anime_id` | string | ID anime, atau `'global'` untuk ruang global |
| `episode_id` | string \| null | Nomor episode, atau `null` untuk komentar global |
| `parent_id` | string \| null | ID dokumen pesan induk (fitur balasan/thread) |
| `user_name` | string | Nama pengirim (snapshots, tampil tanpa join) |
| `user_avatar` | string | Foto profil pengirim saat mengirim |
| `user_level` | number | Level pengirim saat mengirim |
| `message` | string | Isi teks pesan (maks 300 karakter) |
| `image_url` | string \| null | URL lampiran gambar di Storage |
| `audio_url` | string \| null | URL pesan suara di Storage |
| `created_at` | string | Waktu kirim (ISO 8601) |

**Folder Storage (Supabase)**: `images/` (gambar) dan `voice/` (rekaman suara), bucket `chat_attachments`.

**Antrian lokal (chat outbox)**: bila upload gagal (Supabase pause/offline), file + pesan disimpan di perangkat (IndexedDB) dengan badge **"⧗ menunggu"**, lalu otomatis diupload & dikirim ulang saat Supabase pulih — tidak ada lampiran yang hilang.

> Profil pengirim disimpan turunan (*denormalized*) di tiap pesan agar tampilan chat tidak perlu membaca collection profil untuk setiap pesan. Nama/level terbaru tetap ditampilkan lewat batch-fetch + cache 60 detik (`fetchProfilesByUserIds` di `src/utils/profileManager.js`).

---

## 4. Panduan Pengujian Keamanan

Untuk membuktikan ketangguhan sistem, coba input uji berikut di kolom komentar:

### Tes 1: Payload injeksi klasik di kolom pesan
Ketik pesan berikut, lalu kirim:
```text
'; DROP TABLE live_chat; --
```
* **Hasil yang diharapkan**: Pesan terkirim dan dirender apa adanya sebagai teks biasa. Tidak ada yang terhapus — Firestore tidak punya "tabel" yang bisa dipanggil dari isi pesan.

### Tes 2: Manipulasi `user_id` via request manual
Kirim dokumen dengan `user_id` milik orang lain (mis. lewat console/REST dengan token milikmu):
```json
{
  "user_id": "uid-orang-lain",
  "message": "palsu"
}
```
* **Hasil yang diharapkan**: Request **ditolak** Security Rules dengan error `permission-denied`, karena `user_id` tidak sama dengan `request.auth.uid`.

### Tes 3: Pesan terlalu panjang
Kirim pesan > 300 karakter:
* **Hasil yang diharapkan**: Ditolak rules (`message.size() <= 300`).

---

## 5. Cara Kerja Fitur Chat di NefuSoft

1. **Pemisahan Ruang Komentar per Episode**:
   - Live Chat utama (global) memanggil `<LiveChat animeId={id} />` (tanpa `episodeId`). Field `episode_id` bernilai `null`.
   - Komentar Episode (halaman Watch) memanggil `<LiveChat animeId={id} episodeId={currentEpNum} />`. Query Firestore menyaring `anime_id` + `episode_id`, sehingga episode 3 dan episode 4 tidak pernah bercampur.
   - Floating chat punya tab per ruangan: **Global** (`anime_id='global'`), **Anime**, dan **Eps** — masing-masing dengan filter yang sama.
2. **Fitur Balasan (Replies)**:
   - Pengguna mengklik tombol **Balas** pada komentar manapun. Banner "Membalas @username" muncul di atas input teks.
   - Saat dikirim, `parent_id` pesan induk ikut tersimpan, dan balasan dirender menjorok di bawah komentar induk.
3. **Pesan Suara (Voice Message)**:
   - Tombol Mikrofon meminta akses mic, merekam suara real-time dengan penghitung waktu visual.
   - **Kirim** mengunggah rekaman `.webm` ke folder `voice/` di Supabase Storage, lalu pesan `🎤 Pesan Suara` dikirim dengan `audio_url`-nya dan diputar lewat Audio Player kustom. Jika Supabase tidak tersedia, rekaman masuk antrian lokal dan terkirim otomatis nanti.
4. **Kirim Gambar**:
   - Tombol Gambar membuka galeri perangkat; pratinjau mini muncul sebelum kirim.
   - Saat dikirim, gambar diunggah ke folder `images/` (Supabase) dan ditampilkan sebagai kartu visual yang bisa diperbesar (Lightbox modal). Gagal upload? Gambar tampil dulu dari penyimpanan lokal dengan badge "⧗ menunggu", terkirim otomatis saat Supabase pulih.
5. **Realtime**:
   - Kedua komponen chat (`LiveChat` & `FloatingLiveChat`) berlangganan `onSnapshot` pada query ruangannya. Pesan baru dari user lain langsung muncul tanpa refresh, termasuk lampiran gambar/suara.
