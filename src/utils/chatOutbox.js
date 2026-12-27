import { auth, db } from './firebase';
import { collection, addDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { uploadChatAttachment } from './chatUpload';
import { pingSupabaseStorage } from './supabase';

// ---------------------------------------------------------------------------
// Chat Outbox: antrian lampiran chat (gambar/voice) yang disimpan DI PERANGKAT
// (IndexedDB) ketika Supabase Storage sedang pause/offline. Begitu Supabase
// pulih (app dibuka lagi / internet nyala / timer), file diupload dan pesan
// otomatis terkirim ke Firestore — tidak ada yang hilang.
// ---------------------------------------------------------------------------

const DB_NAME = 'nefusoft_outbox';
const STORE_NAME = 'chat_pending';
const CHANGED_EVENT = 'nefusoft-chat-pending-changed';

let dbPromise = null;

function getOutboxDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const database = req.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function withStore(mode, fn) {
  return getOutboxDb().then(
    (database) =>
      new Promise((resolve, reject) => {
        const tx = database.transaction(STORE_NAME, mode);
        const store = tx.objectStore(STORE_NAME);
        const result = fn(store);
        tx.oncomplete = () => resolve(result && 'result' in result ? result.result : undefined);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      })
  );
}

function dispatchChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(CHANGED_EVENT));
  }
}

// ---------------------------------------------------------------------------
// Preview lokal (thumbnail / player) untuk lampiran yang masih tertunda
// ---------------------------------------------------------------------------
const previewUrlCache = new Map();

export function getPendingPreviewUrl(item) {
  if (!item || !item.blob) return null;
  if (!previewUrlCache.has(item.id)) {
    previewUrlCache.set(item.id, URL.createObjectURL(item.blob));
  }
  return previewUrlCache.get(item.id);
}

function revokePreview(id) {
  const url = previewUrlCache.get(id);
  if (url) {
    URL.revokeObjectURL(url);
    previewUrlCache.delete(id);
  }
}

// ---------------------------------------------------------------------------
// API antrian
// ---------------------------------------------------------------------------

/**
 * Simpan lampiran + pesan ke antrian lokal perangkat.
 * @param {{kind:'image'|'audio', blob:Blob, uploadedUrl:string|null, chatData:object}} payload
 */
export async function enqueuePendingChat({ kind, blob, uploadedUrl = null, chatData }) {
  const item = {
    id: `pending_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    kind,
    blob: blob || null,
    uploadedUrl, // sudah sempat terupload tapi pesan gagal dikirim -> tidak perlu upload ulang
    chatData,
    createdAt: new Date().toISOString(),
  };
  await withStore('readwrite', (store) => store.put(item));
  dispatchChanged();
  // Coba kirim sekarang juga (kalau Supabase sedang bisa, langsung tembus).
  flushPendingChat();
  return item.id;
}

export async function getPendingChatItems() {
  try {
    const items = await withStore('readonly', (store) => store.getAll());
    return items || [];
  } catch (err) {
    console.warn('Failed to read chat outbox:', err);
    return [];
  }
}

async function removePendingChatItem(id) {
  revokePreview(id);
  await withStore('readwrite', (store) => store.delete(id));
}

// ---------------------------------------------------------------------------
// Flush: kirim ulang seluruh antrian saat Supabase/online sudah tersedia
// ---------------------------------------------------------------------------
let flushing = false;

export async function flushPendingChat() {
  if (flushing || typeof window === 'undefined') return;
  if (!navigator.onLine) return;
  flushing = true;
  try {
    // Ping anti-pause ikut dijalankan (dithrottle di dalamnya sendiri).
    pingSupabaseStorage();

    const user = auth.currentUser;
    if (!user) return; // tunggu sampai login siap

    const items = await getPendingChatItems();
    if (items.length === 0) return;

    items.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

    for (const item of items) {
      // Hanya kirim antrian milik user yang sedang login.
      if (!item.chatData || item.chatData.user_id !== user.uid) continue;
      try {
        let url = item.uploadedUrl;
        if (!url && item.blob) {
          url = await uploadChatAttachment(item.blob, item.kind);
        }
        const chatData = {
          ...item.chatData,
          image_url: item.kind === 'image' ? url : null,
          audio_url: item.kind === 'audio' ? url : null,
        };
        await addDoc(collection(db, 'live_chat'), chatData);
        await removePendingChatItem(item.id);
      } catch (err) {
        // Masih gagal (Supabase masih pause / offline) -> biarkan di antrian,
        // akan dicoba lagi pada trigger berikutnya.
        console.warn('Chat outbox flush retry later:', err.message);
      }
    }
  } finally {
    flushing = false;
    dispatchChanged();
  }
}

// ---------------------------------------------------------------------------
// Auto-flush: saat app dibuka, saat internet pulih, tiap 2 menit, dan saat
// user login.
// ---------------------------------------------------------------------------
if (typeof window !== 'undefined') {
  flushPendingChat();
  window.addEventListener('online', () => flushPendingChat());
  setInterval(() => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    flushPendingChat();
  }, 120_000);
  onAuthStateChanged(auth, (user) => {
    if (user) flushPendingChat();
  });
}
