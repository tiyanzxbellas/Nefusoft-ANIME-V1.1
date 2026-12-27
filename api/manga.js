// Proxy same-origin untuk KomikIndo API (halaman Manga).
//
// Browser pengguna tidak selalu bisa mengambil JSON dari komikindo.ch
// secara langsung: server asal bisa tidak mengirim header CORS untuk
// origin kita, atau Cloudflare menantang request cross-origin dari
// browser. Satu-satunya fallback lama adalah Cloudflare Worker
// *.workers.dev, yang di-DNS-hijack sebagian operator (mis. XL Axiata),
// sehingga di jaringan itu halaman Manga kosong total ("Gagal Memuat
// Komik") walaupun API sumbernya sehat.
//
// Function ini meniru pola api/anichin.js: target dipatok ke origin
// KomikIndo, semua transport dicoba PARALEL di server, dan respons
// pertama yang terbukti JSON valid (array/object) langsung dipakai.
// Browser cukup menghubungi origin sendiri (/api/manga), jadi tidak
// kena CORS maupun blokir DNS workers.dev.
//
// Pemakaian: /api/manga?path=/wp-json/apk/v2/rekomendasi/1
// Tambahkan &diag=1 untuk respons JSON ringkas saat mendiagnosis upstream.

export const config = { maxDuration: 10 };

const ORIGIN = 'https://komikindo.ch';
const API_PREFIX = '/wp-json/apk/v2/';
const BROWSER_UA =
  'Mozilla/5.0 (Linux; Android 13; SM-A035F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';

// Harus cukup pendek agar function selalu menghasilkan respons sebelum
// limit Vercel 10 detik. Dijalankan paralel, bukan dijumlahkan.
const UPSTREAM_TIMEOUT_MS = 6500;

const proxyUrl = {
  direct: (target) => target,
  allorigins: (target) => `https://api.allorigins.win/raw?url=${encodeURIComponent(target)}`,
  codetabs: (target) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(target)}`,
  corsproxy: (target) => `https://corsproxy.io/?url=${encodeURIComponent(target)}`,
  worker: (target) => `https://cf.tiyanstores.workers.dev/?url=${encodeURIComponent(target)}`,
};

const TRANSPORTS = Object.keys(proxyUrl);

// Path yang diizinkan hanya endpoint JSON API KomikIndo itu sendiri.
// Ini proxy same-origin publik, jadi tanpa allowlist ketat function ini
// bisa disalahgunakan sebagai open proxy ke mana saja.
export const resolveMangaPath = (raw) => {
  if (!raw || typeof raw !== 'string') return null;
  let path = raw.trim();
  if (!path.startsWith('/')) path = `/${path}`;
  if (path.includes('://') || path.startsWith('//') || /[\r\n\\]/.test(path)) return null;
  if (path.split(/[?#]/)[0].split('/').includes('..')) return null;
  if (!path.startsWith(API_PREFIX)) return null;
  return path;
};

const fetchWithTimeout = async (url, ua, timeoutMs, signal) => {
  const ctrl = new AbortController();
  const onAbort = () => ctrl.abort();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const resp = await fetch(url, {
      redirect: 'follow',
      signal: ctrl.signal,
      headers: {
        'User-Agent': ua,
        Accept: 'application/json,text/plain,*/*;q=0.8',
        'Accept-Language': 'id-ID,id;q=0.9,en;q=0.8',
        Referer: `${ORIGIN}/`,
      },
    });
    const ab = await resp.arrayBuffer();
    return {
      status: resp.status,
      ctype: resp.headers.get('content-type') || 'application/json; charset=utf-8',
      body: Buffer.from(ab),
      err: '',
    };
  } catch (e) {
    return {
      status: 0,
      ctype: 'application/json; charset=utf-8',
      body: Buffer.alloc(0),
      err: String((e && e.message) || e).slice(0, 200),
    };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
};

// API KomikIndo hanya mengembalikan JSON array/object. Halaman challenge
// Cloudflare, blockpage operator, dan halaman limit proxy berbentuk HTML
// (atau JSON error proxy) — semuanya harus ditolak, bukan diteruskan ke
// browser seolah-olah data komik.
export const parseMangaJsonBody = (body) => {
  if (!body || body.length === 0) return null;
  const text = Buffer.isBuffer(body) ? body.toString('utf8') : String(body);
  const trimmed = text.trimStart();
  if (!trimmed || trimmed.startsWith('<')) return null;
  if (/just a moment|access denied|attention required|cf-browser-verification|challenge-running|captcha/i.test(trimmed.slice(0, 2000))) {
    return null;
  }
  try {
    const parsed = JSON.parse(trimmed);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
};

const looksUsable = (result) => {
  if (!result || !result.body || result.body.length === 0) return false;
  if (result.status === 0 || result.status < 200 || result.status >= 300) return false;
  return parseMangaJsonBody(result.body) !== null;
};

const toDiagnostic = ({ transport, result }) => ({
  transport,
  status: result.status,
  bytes: result.body.length,
  err: result.err,
});

const fetchVia = async (transport, target, ua, signal) => {
  const result = await fetchWithTimeout(proxyUrl[transport](target), ua, UPSTREAM_TIMEOUT_MS, signal);
  if (!looksUsable(result)) {
    const error = new Error(`${transport} tidak memberi JSON KomikIndo yang dapat dipakai`);
    error.result = result;
    error.transport = transport;
    throw error;
  }
  return { transport, result };
};

// Promise.any membuat respons JSON sehat pertama langsung dipakai.
// AbortController menghentikan request sisanya setelah pemenang ditemukan.
const fetchFirstHealthy = async (target, ua) => {
  const controller = new AbortController();
  const diagnostics = [];
  const attempts = TRANSPORTS.map((transport) =>
    fetchVia(transport, target, ua, controller.signal)
      .then((value) => {
        diagnostics.push(toDiagnostic(value));
        return value;
      })
      .catch((error) => {
        diagnostics.push(
          toDiagnostic({
            transport,
            result: error.result || {
              status: 0,
              body: Buffer.alloc(0),
              err: String(error.message || error).slice(0, 200),
            },
          })
        );
        throw error;
      })
  );

  try {
    const picked = await Promise.any(attempts);
    controller.abort();
    return { picked, diagnostics };
  } catch (error) {
    controller.abort();
    const failures = error?.errors || [];
    const fallback = failures
      .map((failure) => ({ transport: failure.transport || 'unknown', result: failure.result }))
      .filter((entry) => entry.result)
      .sort((a, b) => b.result.body.length - a.result.body.length)[0];

    return {
      picked: fallback || {
        transport: 'none',
        result: {
          status: 0,
          ctype: 'application/json; charset=utf-8',
          body: Buffer.alloc(0),
          err: 'semua transport upstream gagal',
        },
      },
      diagnostics,
    };
  }
};

export default async function handler(req, res) {
  try {
    const url = new URL(req.url, 'https://local');
    const path = resolveMangaPath(url.searchParams.get('path') || '');

    if (!path) {
      res.statusCode = 400;
      res.setHeader('content-type', 'application/json; charset=utf-8');
      res.setHeader('access-control-allow-origin', '*');
      return res.end(JSON.stringify({ ok: false, error: 'path tidak diizinkan' }));
    }

    const target = ORIGIN + path;
    const clientUa = (req.headers && req.headers['user-agent']) || '';
    const ua = /Mozilla\/5\.0|Chrome\/|Safari\//i.test(clientUa) ? clientUa : BROWSER_UA;
    const { picked, diagnostics } = await fetchFirstHealthy(target, ua);
    const { transport, result } = picked;

    if (url.searchParams.get('diag') === '1') {
      res.statusCode = looksUsable(result) ? 200 : 502;
      res.setHeader('content-type', 'application/json; charset=utf-8');
      res.setHeader('cache-control', 'no-store');
      res.setHeader('access-control-allow-origin', '*');
      return res.end(
        JSON.stringify(
          {
            ok: looksUsable(result),
            target,
            transport,
            picked: toDiagnostic({ transport, result }),
            attempts: diagnostics,
            node: process.version,
          },
          null,
          1
        )
      );
    }

    if (!looksUsable(result)) {
      res.statusCode = 502;
      res.setHeader('content-type', 'application/json; charset=utf-8');
      res.setHeader('cache-control', 'no-store');
      res.setHeader('access-control-allow-origin', '*');
      return res.end(
        JSON.stringify({
          ok: false,
          target,
          transport,
          upstream_status: result.status,
          err: result.err || 'semua transport upstream gagal',
          attempts: diagnostics.map((d) => `${d.transport}: HTTP ${d.status}${d.err ? ` (${d.err})` : ''}`),
        })
      );
    }

    res.statusCode = 200;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.setHeader('x-proxy-via', 'vercel-manga');
    res.setHeader('x-proxy-transport', transport);
    res.setHeader('access-control-allow-origin', '*');
    // s-maxage mengaktifkan cache di CDN Vercel: satu permintaan sukses
    // melayani pengunjung berikutnya dari cache, sehingga burst 10
    // endpoint di halaman Manga tidak menghantam KomikIndo berulang kali
    // (dan tidak memicu rate-limit upstream).
    res.setHeader(
      'cache-control',
      'public, max-age=60, s-maxage=300, stale-while-revalidate=3600'
    );
    return res.end(result.body);
  } catch (e) {
    try {
      res.statusCode = 502;
      res.setHeader('content-type', 'application/json; charset=utf-8');
      res.setHeader('cache-control', 'no-store');
      res.setHeader('access-control-allow-origin', '*');
      res.end(JSON.stringify({ ok: false, error: String((e && e.message) || e).slice(0, 200) }));
    } catch {}
  }
}
