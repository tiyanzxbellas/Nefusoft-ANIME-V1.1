import assert from 'node:assert/strict';
import test from 'node:test';

import handler, { resolveMangaPath } from '../api/manga.js';

const asResponse = (status, body, contentType = 'application/json; charset=utf-8') => ({
  status,
  headers: new Headers({ 'content-type': contentType }),
  arrayBuffer: async () => new TextEncoder().encode(body).buffer,
});

const GOOD_JSON = JSON.stringify([{ title: 'Solo Leveling', url: 'https://kmkindo.click/?page=manga&id=1' }]);

const invoke = async (path = '/api/manga?path=%2Fwp-json%2Fapk%2Fv2%2Frekomendasi%2F1') => {
  const headers = new Map();
  let payload = '';
  const req = { url: path, headers: { 'user-agent': 'Mozilla/5.0 test' } };
  const res = {
    statusCode: 200,
    setHeader(name, value) {
      headers.set(name.toLowerCase(), value);
    },
    end(value = '') {
      payload = String(value);
    },
  };
  await handler(req, res);
  return { status: res.statusCode, headers, payload };
};

test('resolveMangaPath hanya mengizinkan endpoint JSON API KomikIndo', () => {
  assert.equal(resolveMangaPath('/wp-json/apk/v2/rekomendasi/1'), '/wp-json/apk/v2/rekomendasi/1');
  assert.equal(resolveMangaPath('wp-json/apk/v2/latest/1'), '/wp-json/apk/v2/latest/1');
  assert.equal(resolveMangaPath('/wp-json/apk/v2/search?s=nano&paged=1'), '/wp-json/apk/v2/search?s=nano&paged=1');
  assert.equal(resolveMangaPath('/wp-json/wp/v2/posts'), null);
  assert.equal(resolveMangaPath('https://evil.example/phish'), null);
  assert.equal(resolveMangaPath('//evil.example/phish'), null);
  assert.equal(resolveMangaPath('/wp-json/apk/v2/../secret'), null);
  assert.equal(resolveMangaPath(''), null);
});

test('uses the direct upstream response when it returns healthy JSON', async (t) => {
  const originalFetch = global.fetch;
  t.after(() => {
    global.fetch = originalFetch;
  });

  global.fetch = async (url) => {
    if (url === 'https://komikindo.ch/wp-json/apk/v2/rekomendasi/1') {
      return asResponse(200, GOOD_JSON);
    }
    return asResponse(503, 'upstream unavailable', 'text/html');
  };

  const response = await invoke();

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-proxy-transport'), 'direct');
  assert.match(response.payload, /Solo Leveling/);
  assert.match(response.headers.get('cache-control'), /s-maxage=300/);
});

test('falls back to a server-side proxy when direct is blocked (403/HTML challenge)', async (t) => {
  const originalFetch = global.fetch;
  t.after(() => {
    global.fetch = originalFetch;
  });

  global.fetch = async (url) => {
    if (url.startsWith('https://api.allorigins.win/raw?url=')) {
      return asResponse(200, GOOD_JSON);
    }
    return asResponse(403, '<html><head><title>Just a moment...</title></head></html>', 'text/html');
  };

  const response = await invoke();

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-proxy-transport'), 'allorigins');
  assert.match(response.payload, /Solo Leveling/);
});

test('rejects a 200 HTML proxy/challenge page instead of passing it as JSON', async (t) => {
  const originalFetch = global.fetch;
  t.after(() => {
    global.fetch = originalFetch;
  });

  global.fetch = async (url) => {
    if (url.startsWith('https://api.codetabs.com/v1/proxy?quest=')) {
      return asResponse(200, GOOD_JSON);
    }
    return asResponse(200, '<html><body>cf-browser-verification</body></html>', 'text/html');
  };

  const response = await invoke();

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-proxy-transport'), 'codetabs');
  assert.doesNotMatch(response.payload, /cf-browser-verification/);
});

test('returns a structured 502 with per-transport attempts after every transport fails', async (t) => {
  const originalFetch = global.fetch;
  t.after(() => {
    global.fetch = originalFetch;
  });

  global.fetch = async () => asResponse(403, 'Access denied', 'text/plain');

  const response = await invoke('/api/manga?path=%2Fwp-json%2Fapk%2Fv2%2Frekomendasi%2F1&diag=1');

  assert.equal(response.status, 502);
  const payload = JSON.parse(response.payload);
  assert.equal(payload.ok, false);
  assert.ok(Array.isArray(payload.attempts));
  assert.equal(payload.attempts.length, 5);
});

test('rejects paths outside the KomikIndo API allowlist without calling upstream', async (t) => {
  const originalFetch = global.fetch;
  t.after(() => {
    global.fetch = originalFetch;
  });

  let called = false;
  global.fetch = async () => {
    called = true;
    return asResponse(200, GOOD_JSON);
  };

  const response = await invoke('/api/manga?path=%2Fwp-json%2Fwp%2Fv2%2Fposts');

  assert.equal(response.status, 400);
  assert.equal(called, false);
});
