import assert from 'node:assert/strict';
import test from 'node:test';

import {
  MANGA_API_BASE,
  fetchMangaJson,
  isValidMangaJsonText,
  mangaPathFromUrl,
  mangaProxyCandidates,
  parseMangaJson,
} from '../src/utils/manga.js';

test('mangaPathFromUrl extracts path+query only for the KomikIndo origin', () => {
  assert.equal(
    mangaPathFromUrl(`${MANGA_API_BASE}/v2/search?s=nano%20machine&paged=2`),
    '/wp-json/apk/v2/search?s=nano%20machine&paged=2'
  );
  assert.equal(mangaPathFromUrl('https://evil.example/wp-json/apk/v2/latest/1'), null);
  assert.equal(mangaPathFromUrl('bukan url'), null);
  assert.equal(mangaPathFromUrl(''), '');
});

test('candidates put same-origin first, then direct and public proxies', () => {
  const candidates = mangaProxyCandidates(`${MANGA_API_BASE}/v2/rekomendasi/1`);
  assert.equal(candidates[0].label, 'same-origin');
  assert.match(candidates[0].url, /^\/api\/manga\?path=/);
  assert.deepEqual(
    candidates.map((c) => c.label),
    ['same-origin', 'direct', 'allorigins', 'codetabs', 'corsproxy', 'worker']
  );
});

test('parseMangaJson accepts arrays/objects and rejects HTML challenge pages', () => {
  assert.deepEqual(parseMangaJson('[{"title":"Solo Leveling"}]'), [{ title: 'Solo Leveling' }]);
  assert.deepEqual(parseMangaJson('{"title":"x","image":[]}'), { title: 'x', image: [] });
  assert.throws(() => parseMangaJson('<html>Just a moment...</html>'));
  assert.throws(() => parseMangaJson(''));
  assert.throws(() => parseMangaJson('"just a string"'));
  assert.equal(isValidMangaJsonText('[{"title":"x"}]'), true);
  assert.equal(isValidMangaJsonText('<html>blockpage</html>'), false);
});

const fakeResponse = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  text: async () => body,
});

test('fetchMangaJson uses the first valid candidate and skips HTTP errors', async () => {
  const data = await fetchMangaJson(`${MANGA_API_BASE}/v2/rekomendasi/1`, {
    fetchImpl: async (url) => {
      if (String(url).startsWith('/api/manga')) return fakeResponse(502, '{"ok":false}');
      if (String(url).startsWith('https://komikindo.ch/')) return fakeResponse(200, '[{"title":"Solo Leveling"}]');
      return fakeResponse(500, 'err');
    },
  });
  assert.deepEqual(data, [{ title: 'Solo Leveling' }]);
});

test('fetchMangaJson does not treat an HTML 200 (challenge/blockpage) as data', async () => {
  const data = await fetchMangaJson(`${MANGA_API_BASE}/v2/rekomendasi/1`, {
    fetchImpl: async (url) => {
      if (String(url).startsWith('/api/manga')) return fakeResponse(200, '<html>Just a moment...</html>');
      if (String(url).startsWith('https://api.allorigins.win/')) return fakeResponse(200, '[{"title":"From Proxy"}]');
      return fakeResponse(403, 'denied');
    },
  });
  assert.deepEqual(data, [{ title: 'From Proxy' }]);
});

test('fetchMangaJson throws a labelled summary when every candidate fails', async () => {
  await assert.rejects(
    fetchMangaJson(`${MANGA_API_BASE}/v2/rekomendasi/1`, {
      fetchImpl: async (url) => {
        if (String(url).startsWith('/api/manga')) return fakeResponse(502, '{"ok":false}');
        return fakeResponse(403, 'denied');
      },
    }),
    (err) => {
      assert.match(err.message, /Semua jalur KomikIndo gagal/);
      assert.match(err.message, /same-origin: HTTP 502/);
      assert.ok(Array.isArray(err.failures));
      assert.equal(err.failures.length, 6);
      return true;
    }
  );
});
