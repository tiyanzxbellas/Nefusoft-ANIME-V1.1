import { createClient } from '@supabase/supabase-js';

// Koneksi Supabase HANYA untuk Storage lampiran chat (gambar & pesan suara).
// Login, database, dan realtime tetap di Firebase.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

if (!isSupabaseConfigured) {
  console.warn(
    'Supabase Storage config is missing. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY ' +
      'to your .env file. See STORAGE_GUIDE.md.'
  );
}

// Dummy values if empty to avoid crash — semua operasi storage akan gagal dengan jelas.
export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-anon-key'
);

export const CHAT_BUCKET = 'chat_attachments';

// ---------------------------------------------------------------------------
// Keep-alive anti-pause:
// Project Supabase free tier pause bila 7 hari tidak ada request sama sekali.
// Ping ringan (list 1 file) dijalankan maksimal 1x sehari selama app dibuka,
// sehingga project tidak pernah dianggap "idle".
// ---------------------------------------------------------------------------
const PING_KEY = 'nefusoft_supabase_last_ping';
const PING_INTERVAL_MS = 20 * 60 * 60 * 1000; // ~20 jam -> efektif maks 1x/hari

export async function pingSupabaseStorage() {
  if (!isSupabaseConfigured || typeof localStorage === 'undefined') return;
  try {
    const last = Number(localStorage.getItem(PING_KEY) || 0);
    if (Date.now() - last < PING_INTERVAL_MS) return;

    const { error } = await supabase.storage.from(CHAT_BUCKET).list('images', { limit: 1 });
    if (!error) {
      localStorage.setItem(PING_KEY, String(Date.now()));
    }
    // Jika error (project pause misalnya), timestamp tidak dicatat -> coba lagi nanti.
  } catch (err) {
    // Abaikan — ping hanya usaha menjaga project tetap aktif.
  }
}

// Ping otomatis saat aplikasi dibuka dan setiap kali koneksi internet pulih.
if (typeof window !== 'undefined') {
  pingSupabaseStorage();
  window.addEventListener('online', () => pingSupabaseStorage());
}
