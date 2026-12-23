import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  INDEXNOW_ENDPOINT, INDEXNOW_KEY, docsIndexable, genreSlug, selectUrls, sitemapUrls, submitUrls, waitForDeployment,
} from '../scripts/indexnow.mjs';

const file = path => new URL('../' + path, import.meta.url);
const read = path => readFileSync(file(path), 'utf8');
const site = `https://${read('docs/CNAME').trim()}/`;
const catalogue = JSON.parse(read('data/games.json'));
const sitemap = sitemapUrls(read('docs/sitemap.xml'));
const indexable = docsIndexable(fileURLToPath(file('docs')), site);
const select = (before, after) => selectUrls({ before, after, site, sitemap, indexable });
const clone = value => JSON.parse(JSON.stringify(value));

// Three games from different genres: one added, one edited and one moved to another genre.
const [added, edited, moved] = catalogue.filter((game, i, all) =>
  all.findIndex(other => other.genre === game.genre) === i).slice(0, 3);
const removed = catalogue.find(game => ![added, edited, moved].includes(game) && game.genre !== added.genre);
const otherGenre = catalogue.find(game => ![added.genre, edited.genre, moved.genre].includes(game.genre)).genre;

function sampleChange() {
  const before = clone(catalogue).filter(game => game.slug !== added.slug);
  before.find(game => game.slug === edited.slug).description += ' Previously shorter.';
  before.find(game => game.slug === moved.slug).genre = otherGenre;
  // The removed game existed before the change and is no longer listed.
  const after = clone(catalogue).filter(game => game.slug !== removed.slug);
  return { before, after };
}

test('a catalogue change submits the homepage, changed game pages and their genre pages', () => {
  const { before, after } = sampleChange();
  const urls = select(before, after);
  const genres = [added.genre, edited.genre, moved.genre, otherGenre].map(genre => `${site}genre/${genreSlug(genre)}/`);
  const pages = [added, edited, moved].map(game => `${site}game/${game.slug}/`);
  assert.equal(urls[0], site);
  assert.deepEqual(new Set(urls.slice(1, 5)), new Set(genres));
  assert.deepEqual(new Set(urls.slice(5)), new Set(pages));
  assert.equal(urls.length, 1 + 4 + 3);
  assert.ok(!urls.includes(`${site}game/${removed.slug}/`));
  for (const url of urls) {
    assert.ok(sitemap.has(url), url);
    assert.doesNotMatch(url, /\/play\/|\.html$|\/contact\//, url);
  }
});

test('unchanged and removal-only catalogues submit nothing', () => {
  assert.deepEqual(select(catalogue, clone(catalogue)), []);
  assert.deepEqual(select(catalogue, catalogue.slice(1)), []);
  const reordered = clone(catalogue).map(game => Object.fromEntries(Object.entries(game).reverse()));
  assert.deepEqual(select(catalogue, reordered.reverse()), []);
});

test('noindex pages and pages missing from the sitemap are never submitted', () => {
  const slug = catalogue[0].slug;
  for (const path of [`play/${slug}/`, 'licenses.html', '404.html', 'cinema.html', 'pixel.html', 'press.html', 'cloud.html', 'contact/']) {
    assert.equal(indexable(site + path), false, path);
  }
  for (const path of ['', `game/${slug}/`, `genre/${genreSlug(catalogue[0].genre)}/`]) {
    assert.equal(indexable(site + path), true, path);
  }
  assert.equal(indexable('https://example.com/'), false);
  const unpublished = { ...catalogue[0], slug: 'not-built-yet', genre: 'Not A Genre' };
  assert.deepEqual(select(catalogue, [...catalogue, unpublished]), [site]);
  const leaky = new Set([...sitemap, `${site}play/${slug}/`]);
  const changed = clone(catalogue);
  changed[0].description += ' Updated.';
  const urls = selectUrls({ before: catalogue, after: changed, site, sitemap: leaky, indexable });
  assert.ok(!urls.some(url => url.includes('/play/')));
});

test('a successful submission posts one JSON body with the public key location', async () => {
  const calls = [];
  const result = await submitUrls({
    site, urls: [site, `${site}game/${catalogue[0].slug}/`],
    fetchImpl: async (url, init) => { calls.push({ url, init }); return { status: 202 }; },
    warn: assert.fail,
  });
  assert.deepEqual(result, { ok: true, status: 202 });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, INDEXNOW_ENDPOINT);
  assert.equal(calls[0].init.method, 'POST');
  assert.deepEqual(JSON.parse(calls[0].init.body), {
    host: new URL(site).host,
    key: INDEXNOW_KEY,
    keyLocation: `${site}${INDEXNOW_KEY}.txt`,
    urlList: [site, `${site}game/${catalogue[0].slug}/`],
  });
});

test('timeouts, network errors and server errors only produce a warning', async () => {
  const failures = [
    async () => { throw Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' }); },
    async () => { throw new TypeError('fetch failed'); },
    async () => ({ status: 503 }),
    async () => ({ status: 429 }),
  ];
  for (const fetchImpl of failures) {
    const warnings = [];
    const result = await submitUrls({ site, urls: [site], fetchImpl, warn: message => warnings.push(message) });
    assert.equal(result.ok, false);
    assert.equal(warnings.length, 1);
  }
});

test('submission waits for production to serve the new feed entries and key file', async () => {
  const feed = [{ slug: 'a', title: 'A' }, { slug: 'b', title: 'B' }];
  const serve = (live, key = INDEXNOW_KEY) => async url => url.includes(INDEXNOW_KEY)
    ? { ok: true, text: async () => key }
    : { ok: true, json: async () => live };
  const wait = fetchImpl => waitForDeployment({ site, feed, slugs: ['b'], timeoutMs: 0, fetchImpl });
  assert.equal(await wait(serve([{ slug: 'a', title: 'old' }, { title: 'B', slug: 'b' }])), true);
  assert.equal(await wait(serve([{ slug: 'a', title: 'A' }])), false);
  assert.equal(await wait(serve([{ slug: 'b', title: 'stale' }])), false);
  assert.equal(await wait(serve(feed, 'wrong')), false);
  assert.equal(await wait(async () => { throw new TypeError('fetch failed'); }), false);
});
