// Helper proxy + fetch JSON untuk halaman Manga (KomikIndo API).
//
// Kenapa file ini ada:
// KomikIndo API (komikindo.ch/wp-json/apk/v2/*) adalah JSON API WordPress.
// Dulu Manga.jsx hanya punya DUA jalur dari browser:
//   (1) fetch langsung ke komikindo.ch, dan
//   (2) fallback satu Cloudflare Worker (cf.tiyanstores.workers.dev).
// Kedua jalur itu rapuh dari browser pengguna:
//   - Jalur (1) gagal total kalau server asal tidak mengirim header CORS
//     untuk origin kita, atau Cloudflare menantang request cross-origin
//     dari browser (403/challenge HTML).
//   - Jalur (2) gagal total di jaringan yang DNS-nya memblokir
//     *.workers.dev (mis. XL Axiata -> blockpage.xlaxiata.id, lihat
//     catatan di src/utils/anichin.js).
// Kalau dua-duanya gagal, Manga.jsx menangkapnya dengan .catch(() => [])
// untuk SEMUA endpoint, sehingga UI tidak bisa membedakan "server mati"
// dari "gagal ambil data" — hasilnya halaman kosong dan yang tampil
// hanya pesan generik "Gagal Memuat Komik" tanpa penyebab asli.
//
// Sekarang polanya disamakan dengan halaman Donghua (Anichin):
//   - Kandidat pertama adalah proxy same-origin /api/manga (Vercel
//     serverless function, lihat api/manga.js). Same-origin tidak kena
//     CORS dan tidak melewati DNS workers.dev.
//   - Semua kandidat dicoba PARALEL dengan timeout; respons JSON valid
//     pertama yang dipakai, request lain dibatalkan.
//   - Respons WAJIB lolos validasi JSON (array/object): status HTTP
//     error, halaman challenge Cloudflare (HTML), dan halaman limit
//     proxy tidak akan pernah lolos sebagai "data".
//   - Kalau semua kandidat gagal, error ringkas per jalur dilempar ke
//     caller agar UI bisa menampilkan penyebab aslinya (mis. "HTTP 502"),
//     bukan pesan generik tanpa detail.

export const MANGA_API_ORIGIN = 'https://komikindo.ch';
export const MANGA_API_BASE = `${MANGA_API_ORIGIN}/wp-json/apk`;

const WORKER = 'https://cf.tiyanstores.workers.dev/?url=';

// Ambil path+query upstream dari URL absolut KomikIndo, atau null kalau
// bukan host KomikIndo (kandidat same-origin hanya dibuat untuk URL API ini).
export const mangaPathFromUrl = (url) => {
  if (!url) return '';
  try {
    const u = new URL(url);
    if (u.origin !== MANGA_API_ORIGIN) return null;
    return `${u.pathname}${u.search}`;
  } catch {
    return null;
  }
};

// Daftar kandidat transport dari yang paling diandalkan ke terakhir.
// Urutan terutama untuk label diagnostik; eksekusinya paralel.
export const mangaProxyCandidates = (url) => {
  if (!url) return [];
  const abs = /^https?:\/\//i.test(url) ? url : `${MANGA_API_BASE}/${String(url).replace(/^\//, '')}`;
  const list = [];
  const path = mangaPathFromUrl(abs);
  if (path) list.push({ label: 'same-origin', url: `/api/manga?path=${encodeURIComponent(path)}` });
  list.push({ label: 'direct', url: abs });
  list.push({ label: 'allorigins', url: `https://api.allorigins.win/raw?url=${encodeURIComponent(abs)}` });
  list.push({ label: 'codetabs', url: `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(abs)}` });
  list.push({ label: 'corsproxy', url: `https://corsproxy.io/?url=${encodeURIComponent(abs)}` });
  list.push({ label: 'worker', url: `${WORKER}${encodeURIComponent(abs)}` });
  return list;
};

// Respons API KomikIndo selalu berupa JSON array (list/detail) atau object
// (chapter). Halaman challenge Cloudflare / blockpage operator berbentuk
// HTML, dan body proxy yang gagal parse juga harus ditolak di sini —
// bukan dianggap data kosong oleh caller.
export const parseMangaJson = (text) => {
  const trimmed = String(text || '').trimStart();
  if (!trimmed) throw new Error('respons kosong');
  if (trimmed.startsWith('<')) throw new Error('respons bukan JSON (HTML/challenge)');
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error('respons bukan JSON valid');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('respons JSON bukan array/object');
  }
  return parsed;
};

export const isValidMangaJsonText = (text) => {
  try {
    parseMangaJson(text);
    return true;
  } catch {
    return false;
  }
};

const fetchCandidate = async (candidate, timeoutMs, signal, fetchImpl) => {
  const ctrl = new AbortController();
  const onAbort = () => ctrl.abort();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  signal?.addEventListener('abort', onAbort, { once: true });
  try {
    const res = await fetchImpl(candidate.url, { signal: ctrl.signal });
    if (!res.ok) {
      const err = new Error(`HTTP ${res.status}`);
      err.label = candidate.label;
      throw err;
    }
    const text = await res.text();
    try {
      const data = parseMangaJson(text);
      return { label: candidate.label, data };
    } catch (e) {
      const err = new Error(e.message || 'JSON tidak valid');
      err.label = candidate.label;
      throw err;
    }
  } catch (e) {
    // Abort karena kandidat lain sudah menang / timeout: tetap lempar
    // error berlabel agar ringkasan kegagalan bisa dibaca manusia.
    const err = e instanceof Error ? e : new Error(String(e));
    if (!err.label) err.label = candidate.label;
    if (signal?.aborted && !err.message) err.message = 'dibatalkan';
    throw err;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
};

// Ambil JSON KomikIndo lewat semua kandidat sekaligus. Respons valid
// pertama langsung dipakai dan request sisanya dibatalkan, sama seperti
// fetchAnichinHtml di src/utils/anichin.js.
export const fetchMangaJson = async (url, { timeoutMs = 10000, fetchImpl } = {}) => {
  const doFetch = fetchImpl || ((u, opts) => fetch(u, opts));
  const candidates = mangaProxyCandidates(url);
  if (candidates.length === 0) throw new Error('URL manga kosong');

  const controller = new AbortController();
  const attempts = candidates.map((candidate) =>
    fetchCandidate(candidate, timeoutMs, controller.signal, doFetch)
  );

  try {
    const { data } = await Promise.any(attempts);
    controller.abort();
    return data;
  } catch (aggregate) {
    controller.abort();
    const failures = (aggregate?.errors || []).map((e) => ({
      label: e?.label || 'unknown',
      message: String(e?.message || e).slice(0, 120),
    }));
    const summary = failures.map((f) => `${f.label}: ${f.message}`).join('; ');
    const err = new Error(`Semua jalur KomikIndo gagal (${summary || 'tidak ada respons'})`);
    err.failures = failures;
    throw err;
  }
};

export default fetchMangaJson;
