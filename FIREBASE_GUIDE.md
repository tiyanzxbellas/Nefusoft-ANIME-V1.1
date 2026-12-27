# 📖 Panduan Lengkap Setup Firebase untuk Pemula (Langkah demi Langkah)

Panduan ini ditulis **sedetail mungkin** untuk kamu yang baru pertama kali pakai Firebase: setiap langkah menyebut **tombol mana yang diklik**, **di menu mana letaknya**, **hasilnya seperti apa**, dan **ditaruh di file mana**. Ikuti urutannya dari atas ke bawah — total sekitar **15 menit**.

> **Kenapa Firebase?** Plan gratis (Spark) **tidak pernah di-pause** — tidak ada aturan "project mati karena 7 hari tidak dibuka". Kuota gratis hanya di-reset setiap hari.

**Yang akan kamu dapatkan setelah mengikuti panduan ini:**
- ✅ Login Google berfungsi
- ✅ Profil, Level, Favorit, History tersimpan di cloud & sinkron antar device
- ✅ Live Chat (termasuk kirim gambar & pesan suara) berfungsi realtime

---

## 🗂️ Daftar Isi

| Langkah | Isi | Estimasi |
|---|---|---|
| 1 | Buat Project Firebase | 2 menit |
| — | 🧭 Peta Menu Dashboard (biar gak salah klik) | 1 menit |
| 2 | Daftarkan Aplikasi Web & Ambil 6 Kode Config | 2 menit |
| 3 | Aktifkan Login Google + Daftarkan Domain | 3 menit |
| 4 | Buat File `.env` dan Isi 6 Kode Config | 2 menit |
| 5 | Buat Database Firestore + Tempel Rules | 3 menit |
| 6 | Pilih Storage gambar/voice: Supabase (gratis) atau Firebase Blaze | 2 menit |
| 7 | Uji Coba Semua Fitur | 3 menit |
| 8 | (Untuk Deploy) Pasang Variabel di Vercel | 2 menit |
| — | Peta Kode & Tabel Masalah Umum | referensi |

**Prasyarat:** punya akun Google, terminal/`cmd` terbuka di folder project, dan editor kode (disarankan [VS Code](https://code.visualstudio.com)).

---

## Langkah 1 — Buat Project Firebase

1. Buka browser, kunjungi **https://console.firebase.google.com** → login dengan akun Google kamu.
2. Kamu akan masuk ke halaman **"Your projects"** (halaman utama daftar project). Klik tombol besar **`+ Add project`** (kartu dengan tanda plus).
3. **Project name**: ketik apa saja, contoh: `nefusoft-anime` → klik **`Continue`**.
4. **Google Analytics**: geser toggle ke **Off** (boleh dimatikan, tidak wajib) → klik **`Create project`**.
5. Tunggu beberapa detik sampai muncul **"Your new project is ready"** → klik **`Continue`**.

> ✅ **Hasil:** kamu sekarang berada di Dashboard project Firebase (halaman *Project Overview*).

---

## 🧭 Kenalan Dulu: Peta Menu Dashboard Firebase (Penting!)

Di dashboard Firebase ada **beberapa menu yang mirip namanya** dan sering bikin bingung. Semua menu ada di **sidebar kiri** (kalau sidebar-nya tersembunyi, klik ikon **☰** di pojok kiri atas dulu).

**Grup menu `Build`** — inilah isinya dan mana yang dipakai panduan ini:

| Tulisan menu di sidebar | Dipakai? | Fungsinya |
|---|---|---|
| **`Authentication`** | ✅ Ya — **Langkah 3** | Mengatur login Google |
| **`Firestore Database`** | ✅ Ya — **Langkah 5** | **INILAH "database" yang dipakai.** Semua data (profil, favorit, history, chat) dan **rules database** ada di sini |
| **`Storage`** | ✅ Ya — **Langkah 6** | **INILAH "storage" yang dipakai.** File gambar & pesan suara chat, dan **rules storage** ada di sini |
| `Realtime Database` | ❌ **Jangan** | Produk database lama yang **tidak dipakai** proyek ini — jangan diisi rules di sana |
| `SQL` / `Data Connect` | ❌ **Jangan** | Database SQL/Postgres yang **tidak dipakai** proyek ini — jangan diisi rules di sana |

**Cara mengingatnya:**
- Mencari **"database"** → ketik/cari **`Firestore Database`** (ada kata *Database* di belakangnya — bukan `Realtime Database`)
- Mencari **"storage"** → klik **`Storage`**
- Setiap halaman punya **deretan tab di BAGIAN ATAS halaman** — contoh di Firestore Database: `Data` `Indexes` **`Rules`** `Usage`. **Rules SELALU di tab `Rules`**, bukan di menu lain.

> ⚠️ **Jangan tempel rules ke:** `Realtime Database`, `SQL`, `Data Connect`, atau tab `Indexes`. Yang benar hanya: **Firestore Database → tab `Rules`** dan **Storage → tab `Rules`**.

---

## Langkah 2 — Daftarkan Aplikasi Web & Ambil 6 Kode Config

Kita perlu **6 nilai config** untuk disimpan nanti. Cara mendapatkannya:

1. Di halaman *Project Overview*, lihat bagian tengah bertuliskan **"Get started by adding Firebase to your app"** → klik ikon **`</>`** (ikon Web / HTML).
   - *Jika ikonnya tidak ada:* klik ikon **gear ⚙ `Project settings`** di pojok kiri sidebar (tepat di bawah nama project) → pastikan tab **`Your apps`** terbuka → klik ikon **`</>`**.
2. **App nickname**: ketik `nefusoft-web` → klik tombol **`Register app`**.
3. Langsung muncul blok kode JavaScript seperti ini:

   ```js
   const firebaseConfig = {
     apiKey: "AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
     authDomain: "nefusoft-anime.firebaseapp.com",
     projectId: "nefusoft-anime",
     storageBucket: "nefusoft-anime.appspot.com",
     messagingSenderId: "123456789012",
     appId: "1:123456789012:web:abcdef123456"
   };
   ```

4. **Cocokkan setiap baris ke variabel environment** (tabel ini yang nanti kamu isi di Langkah 4):

   | Baris di blok kode | Nama variabel yang harus kamu catat |
   |---|---|
   | `apiKey:` | `VITE_FIREBASE_API_KEY` |
   | `authDomain:` | `VITE_FIREBASE_AUTH_DOMAIN` |
   | `projectId:` | `VITE_FIREBASE_PROJECT_ID` |
   | `storageBucket:` | `VITE_FIREBASE_STORAGE_BUCKET` |
   | `messagingSenderId:` | `VITE_FIREBASE_MESSAGING_SENDER_ID` |
   | `appId:` | `VITE_FIREBASE_APP_ID` |

5. **Salin nilainya** (bagian di dalam tanda kutip) ke catatan/teks editor dulu — atau ingat lokasinya, karena nanti bisa dibuka lagi kapan saja lewat: **gear ⚙ `Project settings` → tab `Your apps` → bagian `SDK setup and configuration`**.
6. Klik **`Continue to console`**.

> ⚠️ **Catatan:** keenam nilai ini **bukan rahasia** — memang dirancang untuk dibaca dari browser. Keamanan justru diatur di **Security Rules** (Langkah 5 & 6).

---

## Langkah 3 — Aktifkan Login Google + Daftarkan Domain

### A. Aktifkan metode Google

1. Di sidebar kiri, cari grup menu **`Build`** → klik **`Authentication`** → klik tombol **`Get started`** (jika pertama kali).
2. Klik tab **`Sign-in method`** (di bagian atas halaman).
3. Klik baris **`Google`** (ada di daftar *Native providers*) → geser toggle **`Enable`** ke posisi **ON** → klik tombol **`Save`** di pojok kanan atas.

> ✅ **Hasil:** di daftar Sign-in method, baris Google sekarang berstatus **Enabled**. Tidak perlu mengisi Client ID apa pun — Firebase sudah menyediakannya otomatis.

### B. Daftarkan domain web kamu (WAJIB)

Firebase hanya mengizinkan login dari domain yang terdaftar. Kalau dilewati, login akan error `auth/unauthorized-domain`.

1. Masih di menu Authentication, klik tab **`Settings`** (di sebelah *Sign-in method*).
2. Scroll ke bagian **`Authorized domains`** → klik tombol **`Add domain`**.
3. Tambahkan domain kamu satu per satu, contoh:
   - **Domain produksi Vercel**: `nefusoft.vercel.app` (ganti dengan nama project Vercel kamu) atau domain custom kamu (misal `nefusoft.my.id`)
   - **Domain preview** yang dipakai untuk mencoba (lihat alamat di browser saat preview, misal `xxxx-sandbox.e2b.app`) — isikan domain utamanya saja tanpa subdomain angka di depan, atau sesuaikan dengan yang tertulis di Firebase saat error.
   - `localhost` — biasanya **sudah ada** secara bawaan, tidak perlu ditambah lagi.
4. Klik **`Add`** untuk menyimpan.

> ⚠️ Setiap kali site dibuka dari domain baru (mis. ganti domain Vercel), domain baru **harus ditambahkan lagi di sini**.

---

## Langkah 4 — Buat File `.env` dan Isi 6 Kode Config

Sekarang 6 kode dari Langkah 2 dipasang ke project.

1. Buka terminal/`cmd` **di folder root project** (folder yang berisi `package.json`). Salin perintah sesuai sistem kamu:

   | Sistem | Perintah |
   |---|---|
   | Windows (CMD/PowerShell) | `copy .env.example .env` |
   | Mac / Linux | `cp .env.example .env` |

2. Buka file **`.env`** yang baru dibuat pakai VS Code (klik file di panel kiri).
3. Isi isinya seperti ini (sudah ada isinya dari template, tinggal ganti 6 nilai dari Langkah 2):

   ```env
   VITE_API_BASE=https://apisoft.tiyan.my.id/v1

   VITE_FIREBASE_API_KEY=AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
   VITE_FIREBASE_AUTH_DOMAIN=nefusoft-anime.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=nefusoft-anime
   VITE_FIREBASE_STORAGE_BUCKET=nefusoft-anime.appspot.com
   VITE_FIREBASE_MESSAGING_SENDER_ID=123456789012
   VITE_FIREBASE_APP_ID=1:123456789012:web:abcdef123456
   ```

4. **Aturan penulisan yang benar:**
   - Nama file harus persis **`.env`** — bukan `env`, bukan `.env.txt`. (Di Windows kalau pakai Notepad, pilih *Save As* → *All Files* → nama `.env`.)
   - **Jangan** pakai tanda kutip `"` atau `'` di nilai.
   - Jangan ada spasi di akhir baris, jangan menghapus tanda `=`.
5. **Simpan** file (`Ctrl+S`).
6. Jalankan aplikasi:
   ```bash
   npm install   # sekali saja jika belum pernah
   npm run dev
   ```
   Lalu buka `http://localhost:5173`.
   - Kalau server dev sedang jalan saat kamu mengubah `.env`, biasanya Vite restart otomatis. Kalau ragu: tekan `Ctrl+C` lalu `npm run dev` ulang.

> ✅ **Cara memastikan config sudah benar:** buka aplikasi → tekan **F12** → tab **Console**. Jika **tidak** ada warning kuning berbunyi *"Firebase config is missing..."*, berarti sudah benar. Jika masih muncul, nilai di `.env` belum kebaca — cek lagi nama file & nama variabelnya harus persis seperti contoh.

---

## Langkah 5 — Buat Database Firestore + Tempel Rules

### A. Buat database

1. Di sidebar kiri, grup **`Build`** → klik menu **`Firestore Database`** (lihat Peta Menu di atas — **bukan** `Realtime Database`, **bukan** `SQL`).
2. Halaman *Firestore Database* terbuka → klik tombol besar **`Create database`**.
3. Pilih **`Start in production mode`** (mode aman — akses ditolak sampai kita pasang rules sendiri) → klik **`Next`**.
4. **Location**: pilih **`asia-southeast1 (Singapore)`** (paling dekat dengan Indonesia) → klik **`Enable`**.
5. Tunggu beberapa detik sampai database siap.

> ✅ **Hasil:** kamu berada di halaman **Firestore Database** dengan **deretan tab di bagian atas halaman**: **`Data`** (terbuka otomatis, berisi collection kosong) · `Indexes` · **`Rules`** · `Usage`. **Tab `Rules` itulah yang akan dipakai di Langkah B.** Tidak perlu membuat tabel/collection apa pun — Firestore otomatis membuat collection saat pertama kali ada data yang ditulis.

### B. Pasang Security Rules (keamanan data)

> Lokasi lengkapnya: **sidebar `Build` → `Firestore Database` → tab `Rules` (deretan tab di ATAS halaman)**. Pastikan kamu masih di halaman Firestore Database tadi.

1. Klik tab **`Rules`** di deretan tab paling atas (sebelah tab `Data`).
2. Klik tombol **`Edit rules`** (atau langsung klik di dalam kotak kode) → **hapus semua isi bawaan**.

   > 💡 **Tips copy-paste anti error:** copy dari file **`firestore.rules`** di root repository ini (buka di GitHub → klik tombol *Raw* → copy dari sana), karena file `.rules` murni tanpa karakter aneh. Copy dari chat/markdown kadang membawa karakter tak terlihat yang bikin error `Line 1: Parse error`.

3. Tempel kode berikut:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Profil: siapa pun boleh baca (untuk menampilkan nama & level di live chat),
    // hanya pemilik yang boleh membuat/memperbarui.
    match /profiles/{userId} {
      allow read: if true;
      allow create, update: if request.auth != null && request.auth.uid == userId;
      allow delete: if false;
    }

    // Data privat per user: favorites dan watch_history
    // Struktur: users/{uid}/favorites/{animeId} dan users/{uid}/watch_history/{animeId}__{episode}
    match /users/{userId}/{collection}/{docId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }

    // Live chat: publik boleh baca, hanya user login yang boleh menulis pesan miliknya sendiri
    match /live_chat/{msgId} {
      allow read: if true;
      allow create: if request.auth != null
        && request.resource.data.user_id == request.auth.uid
        && request.resource.data.message is string
        && request.resource.data.message.size() <= 300;
      allow update, delete: if false;
    }
  }
}
```

4. Klik tombol **`Publish`**. Tunggu sampai muncul konfirmasi bahwa rules diterbitkan.

**Apa arti rules di atas (biar kamu paham, bukan cuma tempel):**
- **`profiles`** — semua orang boleh *melihat* nama/level (dipakai di live chat), tapi hanya pemilik akunnya yang boleh *mengubah* profilnya.
- **`users/{uid}/...`** — isi hati-hati: data favorit & history **hanya bisa dibaca/ditulis oleh pemiliknya sendiri** (`request.auth.uid == userId`), user lain tidak akan bisa menyentuhnya.
- **`live_chat`** — semua orang boleh *baca* komentar (tamu pun bisa melihat chat), tapi hanya user login yang boleh *menulis*, `user_id` di pesan **wajib sama** dengan pemilik akun (mencegah pesan menyamar jadi orang lain), maksimal 300 karakter, dan pesan **tidak bisa diubah/dihapus**.

> 📌 **Tidak perlu membuat index manual.** Semua query yang dipakai aplikasi ini hanya filter sederhana + pengurutan satu field, jadi Firestore tidak akan meminta composite index.

### C. Struktur data (untuk referensi)

| Path di Firestore | Isi |
|---|---|
| `profiles/{uid}` | Profil user: `username`, `avatar_url`, `level`, `watched_count` |
| `users/{uid}/favorites/{animeId}` | Favorit (doc id = `anime_id`) |
| `users/{uid}/watch_history/{animeId}__{episode}` | Riwayat tontonan (doc id = `anime_id__episode_index`) |
| `live_chat/{msgId}` | Pesan chat + info pengirim turunan |

---

## Langkah 6 — Pilih Penyimpanan File (Gambar & Voice Chat)

> ### ⭐ Opsi B (DISARANKAN — gratis tanpa kartu): [STORAGE_GUIDE.md](./STORAGE_GUIDE.md)
> Pakai **Supabase Storage** khusus untuk file chat. Cuma butuh URL + Publishable key (`sb_publishable_...`, pengganti anon key lama) + 1 blok SQL (sudah disiapkan). Termasuk fitur **fallback simpan-di-HP** kalau Supabase pause.
> **Kalau ikut opsi ini, LEWATI seluruh Langkah 6 di bawah** → langsung ke Langkah 7.
>
> ### Opsi A: Firebase Storage (di bawah ini)
> Sejak **3 Februari 2026**, Firebase Storage **wajib paket Blaze (kartu kredit)** untuk project baru — tapi pemakaian di kuota gratis tetap **$0** (5 GB + 100 GB unduhan/bulan, khusus region US).

### A. Buat Storage

1. Di sidebar kiri, grup **`Build`** → klik menu **`Storage`** (ini juga beda dari `Firestore Database` — Storage khusus untuk **file**).
2. Halaman *Storage* terbuka → klik tombol **`Get started`**.
3. Pilih **`Production mode`** → klik **`Next`**.
4. Jika ditanya **location**, pilih **`asia-southeast1 (Singapore)`** (sama dengan Firestore) → klik **`Done`** / **`Save`**.
5. ⚠️ **Firebase Storage sejak Feb 2026 memang WAJIB paket `Blaze`** (butuh kartu kredit untuk link billing) — ini kebijakan Google, bukan salah kamu. **Blaze tetap punya kuota gratis**, jadi selama pemakaian di dalam kuota (5 GB + 100 GB unduhan/bulan), biayanya **$0**. Pasang **budget alert $5** di Google Cloud Console → Billing → Budgets & alerts sebagai pengaman. *Kalau tidak mau kartu kredit → gunakan **Opsi B** (STORAGE_GUIDE.md) di atas.*

> ✅ **Hasil:** halaman **Storage** dengan **deretan tab di bagian atas**: **`Files`** (berisi folder kosong) · **`Rules`** · `Usage`. **Tab `Rules` itulah yang dipakai di Langkah B.**

### B. Pasang Security Rules Storage

> Lokasi lengkapnya: **sidebar `Build` → `Storage` → tab `Rules` (deretan tab di ATAS halaman)**.

1. Setelah bucket jadi, klik tab **`Rules`** (di antara tab `Files` dan `Usage`) → **`Edit rules`** → hapus isi bawaan.

   > 💡 Sama seperti Firestore: copy dari file **`storage.rules`** di root repository (GitHub → *Raw*) supaya bebas karakter tak terlihat.

2. Tempel:

```javascript
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /{allPaths=**} {
      // Lampiran chat (gambar & pesan suara): baca publik, tulis hanya user login, maks 10 MB
      allow read: if true;
      allow write: if request.auth != null && request.resource.size < 10 * 1024 * 1024;
    }
  }
}
```

3. Klik **`Publish`**.

> ✅ **Hasil:** folder `images/` (gambar) dan `voice/` (rekaman suara) akan **terbentuk otomatis** saat upload pertama kali — tidak perlu dibuat manual.

---

## Langkah 7 — Uji Coba Semua Fitur

Buka aplikasi (`npm run dev` → `http://localhost:5173`) dan ikuti checklist:

| # | Fitur | Cara Menguji | ✅ Jika berhasil |
|---|---|---|---|
| 1 | **Login Google** | Klik ikon orang di Navbar (kanan atas) → klik **Masuk dengan Google** | Jendela Google muncul → pilih akun → jendela tertutup & ikon berubah jadi foto profil |
| 2 | **Profil & Level** | Klik foto profil → *Pengaturan Profil* → ganti username → **Simpan Perubahan** | Alert "Profil berhasil diperbarui!", nama baru muncul |
| 3 | **Favorit** | Buka salah anime → klik ikon hati | Hati menyala merah; buka tab lain (login yang sama) → hati ikut menyala |
| 4 | **History** | Tonton beberapa episode sampai progress jalan → buka menu **History** | Episode muncul dengan progress bar; buka di device lain (login sama) → ikut muncul |
| 5 | **Live Chat** | Buka halaman Watch → scroll ke chat → kirim pesan | Pesan muncul; buka tab lain → pesan muncul realtime tanpa refresh |
| 6 | **Balasan & Lampiran** | Klik **Balas** di sebuah komentar; kirim gambar & rekam pesan suara | Balasan menjorok; gambar tampil (bisa di-zoom); voice bisa diputar |

**Jika ada yang gagal:** tekan **F12 → tab Console** → baca pesan merahnya → cari solusinya di **Tabel Masalah Umum** di bawah.

**Uji anti-boncos (opsional):** di kolom chat, ketik `'; DROP TABLE chat; --` lalu kirim — pesan akan tampil sebagai teks biasa, tidak terjadi apa-apa. Itu normal, karena Firestore bukan SQL.

---

## Langkah 8 — (Saat Deploy ke Vercel) Pasang Variabel Environment

Variabel `.env` **tidak ikut ter-push ke GitHub** (sengaja, supaya bersih) — jadi di Vercel harus dipasang manual sekali:

1. Buka project kamu di **Vercel** → klik tab **`Settings`** → menu **`Environment Variables`** (di sidebar kiri).
2. Tambahkan variabel ini satu per satu (Key di kiri, Value di kanan, lalu klik **`Add`**) — **7 variabel wajib**:
   - `VITE_API_BASE` = `https://apisoft.tiyan.my.id/v1`
   - `VITE_FIREBASE_API_KEY` = (dari Langkah 2)
   - `VITE_FIREBASE_AUTH_DOMAIN` = (dari Langkah 2)
   - `VITE_FIREBASE_PROJECT_ID` = (dari Langkah 2)
   - `VITE_FIREBASE_STORAGE_BUCKET` = (dari Langkah 2)
   - `VITE_FIREBASE_MESSAGING_SENDER_ID` = (dari Langkah 2)
   - `VITE_FIREBASE_APP_ID` = (dari Langkah 2)

   **+ 2 variabel lagi jika ikut STORAGE_GUIDE.md (Opsi B storage)** — total jadi **9**:
   - `VITE_SUPABASE_URL` = (dari STORAGE_GUIDE.md Langkah 1)
   - `VITE_SUPABASE_ANON_KEY` = (dari STORAGE_GUIDE.md Langkah 1)
3. **Redeploy supaya berlaku:** buka tab **`Deployments`** → klik titik tiga **`⋯`** di deployment teratas → **`Redeploy`** → **`Yes, Redeploy`**.
   - *Catatan:* mengubah Environment Variables **tidak otomatis** me-deploy ulang — wajib redeploy.
4. Jangan lupa: **domain Vercel kamu sudah didaftarkan di Authorized domains** (Langkah 3B). Kalau belum, login Google akan error.

---

## 🗺️ Peta Kode (Kalau Mau Tahu "Ini Fitur di File Mana?")

| File | Peran |
|---|---|
| `src/utils/firebase.js` | **Jantung backend** — inisialisasi Firebase dari `.env` + helper tombol login Google |
| `src/utils/supabase.js` | Koneksi **Supabase Storage** (file chat) + ping anti-pause harian |
| `src/utils/chatOutbox.js` | **Antrian simpan-di-HP** (IndexedDB): file chat yang gagal upload disimpan lokal & auto-kirim ulang saat Supabase pulih |
| `src/utils/profileManager.js` | Ambil/simpan profil, hitung & sinkron **level**, langganan realtime profil |
| `src/utils/favoritesManager.js` | Simpan **favorit** lokal + sinkron ke cloud + realtime |
| `src/utils/historyManager.js` | Simpan **history nonton** lokal + sinkron ke cloud + realtime |
| `src/utils/chatUpload.js` | **Upload gambar & rekaman suara** ke Supabase Storage (lihat [STORAGE_GUIDE.md](./STORAGE_GUIDE.md)) |
| `src/components/Navbar.jsx` | Tombol **login/logout**, modal **profil**, ikon favorit di navbar |
| `src/components/LiveChat.jsx` | **Live chat di halaman Watch** (per anime/episode) |
| `src/components/FloatingLiveChat.jsx` | **Chat mengambang** (tab Global / Anime / Episode) |
| `index.html` | Preconnect ke server Firebase (kecepatan koneksi awal) |
| Security Rules | **Bukan di kode** — ada di Firebase Console (Langkah 5B & 6B) |

---

## 🩺 Tabel Masalah Umum (Troubleshooting)

Buka **F12 → tab Console** untuk melihat pesan error, lalu cocokkan:

| Gejala / Pesan Error | Penyebab | Solusi |
|---|---|---|
| Warning kuning: *"Firebase config is missing..."* | File `.env` belum ada / salah nama / nilai belum diisi | Ulangi **Langkah 4** — cek nama file persis `.env` dan 6 variabelnya |
| Login: muncul error `auth/unauthorized-domain` | Domain yang dibuka belum terdaftar | Tambahkan domain di **Authentication → Settings → Authorized domains** (Langkah 3B) |
| Login: `auth/operation-not-allowed` | Metode Google belum diaktifkan | Aktifkan di **Authentication → Sign-in method → Google → Enable → Save** (Langkah 3A) |
| Klik login: popup diblokir peramban | Pemblokir popup browser | Izinkan popup untuk situs ini — otomatis aplikasi juga punya fallback redirect |
| Login tidak masuk-masuk, error `auth/api-key-not-valid` | Salah salin `apiKey` / ada spuri di `.env` | Cek ulang nilai `VITE_FIREBASE_API_KEY` di Langkah 2 & 4 |
| Chat/Favorit/History error `permission-denied` | Rules Firestore belum dipasang / salah tempel | Ulangi **Langkah 5B**, pastikan klik **Publish** |
| **`Error saving rules - Line 1: Parse error`** | (1) Salah tab — tempelnya di tab **Indexes**, bukan **Rules**; atau (2) copy-paste membawa karakter tak terlihat / smart quote `'…'` di baris 1 | Pastikan di tab **Rules**. Lalu: hapus **semua** isi editor → buka file **`firestore.rules`** dari GitHub (tombol *Raw*) → copy dari sana → tempel. Cara cepat uji: ketik manual baris pertama `rules_version = '2';` — kalau tersimpan, berarti masalahnya karakter copy-paste |
| **Gak ketemu menu "Database" di sidebar** | Di Firebase namanya bukan "Database" mentah — ada beberapa kandidat mirip | Cari tulisan **`Firestore Database`** (grup menu `Build`). **Bukan** `Realtime Database`, **bukan** `SQL`/`Data Connect` — lihat bagian *Peta Menu* di atas |
| **Gak ketemu tab `Rules`** | Kamu membuka halaman/menu yang salah (mis. Realtime Database, Data Connect, atau tab `Indexes`) | Kembali ke **`Build` → `Firestore Database`** (atau `Storage`) → lihat **deretan tab di ATAS halaman** → klik **`Rules`** |
| **Bingung: rules-nya ditaruh di SQL / Realtime Database / yang mana?** | Console punya beberapa produk database | Hanya **2 tempat** yang dipakai: **Firestore Database → tab `Rules`** dan **Storage → tab `Rules`**. Produk lain (SQL, Data Connect, Realtime Database) **tidak dipakai** proyek ini |
| Kirim gambar/voice error `storage/unauthorized` | Rules Storage belum dipasang | Ulangi **Langkah 6B**, pastikan klik **Publish** |
| Data tidak muncul di device lain | Belum login di device itu, atau beda akun Google | Login dengan akun yang sama; cek juga koneksi internet |
| Setelah ganti `.env`, masih pakai nilai lama | Server dev belum restart | `Ctrl+C` lalu `npm run dev` lagi |
| Di Vercel: semua error Firebase seperti di atas | Variabel belum dipasang / belum redeploy | Ulangi **Langkah 8** (termasuk Redeploy) |

---

## 💰 Kuota Plan Gratis (Spark)

| Layanan | Kuota gratis |
|---|---|
| Authentication (Login Google) | Gratis — limit proteksi abuse yang wajar |
| Firestore | ±50.000 baca, ±20.000 tulis/hari; 1 GiB penyimpanan |
| Storage | 5 GiB penyimpanan; 1 GiB unduhan/hari |
| Realtime (`onSnapshot`) | Mengikuti kuota baca Firestore |

Project **tidak akan pernah di-pause** karena tidak ada aktivitas — kuota hanya direset setiap hari. Untuk aplikasi skala menengah, kuota ini sangat jarang terlampaui.

---

## ✅ Selesai!

Kalau seluruh checklist Langkah 7 lulus, backend kamu sudah **100% berjalan di Firebase**. Fitur chat lebih detail (thread, isolasi episode) dibahas di [CHAT_GUIDE.md](./CHAT_GUIDE.md).
