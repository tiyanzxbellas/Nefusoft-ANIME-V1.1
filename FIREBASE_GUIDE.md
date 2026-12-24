# Panduan Integrasi Firebase, Google Login & Real-time (History, Level, Favorit, Live Chat)

Dokumen ini menjelaskan langkah-langkah lengkap untuk menyiapkan backend **Firebase** untuk aplikasi streaming NefuSoft Anime: autentikasi **Google Login**, database **Firestore** (History, Level, Favorit, Live Chat), **Realtime**, dan **Storage** untuk lampiran chat.

> **Kenapa Firebase?** **Firebase plan Spark (gratis) tidak memiliki aturan pause** — project tetap hidup terus tanpa perlu diapa-apakan, kuota harian hanya di-reset setiap hari.

---

## 1. Setup Firebase Project

1. Buka [Firebase Console](https://console.firebase.google.com) dan buat project baru (contoh: `nefusoft-anime`). Google Analytics boleh dilewati.
2. Setelah project jadi, klik ikon **Web** (`</>`) untuk mendaftarkan aplikasi web. Beri nama (contoh: `nefusoft-web`).
3. Firebase akan menampilkan konfigurasi SDK. **Catat keenam nilai ini** — akan dipakai di langkah 3:

   | Nilai Firebase | Variabel Environment |
   |---|---|
   | `apiKey` | `VITE_FIREBASE_API_KEY` |
   | `authDomain` | `VITE_FIREBASE_AUTH_DOMAIN` |
   | `projectId` | `VITE_FIREBASE_PROJECT_ID` |
   | `storageBucket` | `VITE_FIREBASE_STORAGE_BUCKET` |
   | `messagingSenderId` | `VITE_FIREBASE_MESSAGING_SENDER_ID` |
   | `appId` | `VITE_FIREBASE_APP_ID` |

> Nilai config ini **bukan rahasia** — memang dirancang untuk dibaca publik dari sisi client. Keamanan justru diatur lewat *Security Rules* (langkah 5 & 6).

---

## 2. Aktifkan Login Google

1. Di Firebase Console buka **Authentication → Get started → Sign-in method**.
2. Klik **Google** → **Enable** → **Save**.
   - Firebase otomatis menyediakan *Web client ID* bawaan, jadi **tidak perlu** lagi mendaftarkan OAuth client terpisah di Google Cloud Console.
   - (Opsional) Jika punya OAuth client sendiri, Anda bisa mengisikan Client ID/Client Secret di pengaturan provider.

### Authorized Domains (WAJIB)

Buka **Authentication → Settings → Authorized domains** dan tambahkan:

- `localhost` (sudah ada bawaan, untuk development)
- Domain produksi Anda, misal `nefusoft.vercel.app` atau domain custom
- Domain *preview* bila dipakai (contoh: `*.e2b.app`)

Jika domain tidak terdaftar, login Google akan error `auth/unauthorized-domain`.

---

## 3. Konfigurasi Environment Variables

Buat file `.env` di root project (bisa salin dari `.env.example`):

```bash
cp .env.example .env
```

Lalu isi dengan nilai dari langkah 1:

```env
VITE_API_BASE=https://apisoft.tiyan.my.id/v1

VITE_FIREBASE_API_KEY=AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
VITE_FIREBASE_AUTH_DOMAIN=project-anda.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=project-anda
VITE_FIREBASE_STORAGE_BUCKET=project-anda.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789012
VITE_FIREBASE_APP_ID=1:123456789012:web:abcdef123456
```

Untuk deployment di **Vercel**: tambahkan keenam variabel `VITE_FIREBASE_*` di **Project Settings → Environment Variables**, lalu *redeploy*.

---

## 4. Buat Database Firestore

1. Di Firebase Console buka **Firestore Database → Create database**.
2. Pilih **Production mode** (keamanan rules aktif) dan region terdekat (mis. `asia-southeast1` / Singapore).
3. Setelah database jadi, buka tab **Rules** dan tempel seluruh perintah berikut, lalu **Publish**:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Profil: siapa pun boleh baca (dipakai untuk menampilkan nama/level di live chat),
    // hanya pemilik yang boleh membuat/memperbarui.
    match /profiles/{userId} {
      allow read: if true;
      allow create, update: if request.auth != null && request.auth.uid == userId;
      allow delete: if false;
    }

    // Data privat per user: favorites dan watch_history
    // Struktur: users/{uid}/favorites/{animeId} dan users/{uid}/watch_history/{animeId__episode}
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

**Tidak perlu membuat collection/table secara manual** — Firestore bersifat *schema-less*, collection dibuat otomatis saat pertama kali ada data yang ditulis.

### Struktur Data di Firestore

| Collection / Path | Isi |
|---|---|
| `profiles/{uid}` | Profil user: username, avatar, level, watched_count |
| `users/{uid}/favorites/{animeId}` | Favorit per user (doc id = `anime_id`) |
| `users/{uid}/watch_history/{animeId}__{episode}` | Riwayat per user+anime+episode (doc id = `anime_id__episode_index`) |
| `live_chat/{msgId}` | Pesan chat (profil pengirim disimpan turunan di tiap pesan) |

> Semua query yang dipakai aplikasi hanya memakai filter *equality* + *orderBy* satu field, jadi **tidak perlu membuat composite index** secara manual.

---

## 5. Aktifkan Storage (Lampiran Chat)

1. Buka **Storage → Get started → Production mode → Next → Done**.
   - Jika diminta memilih paket: plan **Spark (free)** sudah cukup; jika form memaksa upgrade Blaze, Blaze tetap memiliki kuota gratis (usage-based) dan aman dipakai.
2. Buka tab **Rules** dan tempel:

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

Struktur folder mengikuti kode (`images/` dan `voice/`). URL hasil `getDownloadURL()` mengandung token akses sehingga bisa dibagikan ke semua user di pesan chat.

---

## 6. Jalankan & Uji Coba

```bash
npm install
npm run dev
```

Checklist pengujian:

- [ ] **Login Google** dari ikon profil di Navbar → berhasil dan popup tertutup.
- [ ] **Profil** → edit username/avatar → tersimpan, level menyesuaikan jumlah riwayat.
- [ ] **Favorit** → tandai anime, buka tab lain (login sama) → sinkron realtime.
- [ ] **History** → tonton episode → muncul di halaman History di device lain.
- [ ] **Live Chat** → kirim pesan, balas (reply), kirim gambar & pesan suara → muncul realtime untuk user lain.
- [ ] Buka aplikasi lagi setelah beberapa hari → **tidak ada pause/inactive project**. 🎉

---

## 7. Catatan Penting

- Data pengguna yang belum login tetap tersimpan lokal di browser dan otomatis di-*upload* ke Firebase saat mereka login berikutnya (mekanisme *pending/snapshot sync*).
- Detail desain fitur live chat — thread balasan, isolasi komentar per episode, upload gambar & pesan suara — dibahas di [CHAT_GUIDE.md](./CHAT_GUIDE.md).

---

## 8. Kuota Plan Gratis (Spark)

| Layanan | Kuota gratis (per hari, kecuali disebut lain) |
|---|---|
| Authentication | Login Google gratis (limit proteksi abuse wajar) |
| Firestore | ±50.000 baca, ±20.000 tulis/hari; 1 GiB penyimpanan |
| Storage | 5 GiB penyimpanan; 1 GiB unduhan/hari |
| Realtime (`onSnapshot`) | Mengikuti kuota baca Firestore |

Project **tidak pernah di-pause** karena tidak ada aktivitas — kuota hanya direset setiap hari.
