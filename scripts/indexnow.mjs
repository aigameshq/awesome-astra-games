// Notify IndexNow about catalogue pages that changed between two commits.
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Public verification value served at /<key>.txt. It is not a credential.
export const INDEXNOW_KEY = '9aeee1aa98ed7e404d6f5a8e695922a9';
export const INDEXNOW_KEY_FILE = `${INDEXNOW_KEY}.txt`;
export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';

export const genreSlug = (s) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const stable = (value) => JSON.stringify(value, (_, v) =>
  v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v);

// Games whose catalogue record is new or differs from the previous commit.
export function changedGames(before, after) {
  const previous = new Map(before.map(game => [game.slug, game]));
  return after
    .filter(game => !previous.has(game.slug) || stable(previous.get(game.slug)) !== stable(game))
    .map(game => ({ game, previous: previous.get(game.slug) }));
}

export const sitemapUrls = (xml) => new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1].trim()));

const robotsNoindex = /<meta\s+name="robots"\s+content="[^"]*noindex/i;

// Map a canonical URL to its generated page and reject anything marked noindex.
export function docsIndexable(docsDir, site) {
  return (url) => {
    if (!url.startsWith(site)) return false;
    const rel = url.slice(site.length);
    if (rel && !/^(genre|game)\/[a-z0-9-]+\/$/.test(rel)) return false;
    const file = path.join(docsDir, rel, 'index.html');
    return existsSync(file) && !robotsNoindex.test(readFileSync(file, 'utf8'));
  };
}

// Only the homepage, changed game pages and their genre pages. Every URL must
// also be listed in the sitemap and be indexable, so /play/, theme pages,
// licenses.html and 404.html can never be submitted.
export function selectUrls({ before, after, site, sitemap, indexable = () => true }) {
  const changes = changedGames(before, after);
  if (!changes.length) return [];
  const genres = new Set();
  for (const { game, previous } of changes) {
    genres.add(game.genre);
    if (previous && previous.genre !== game.genre) genres.add(previous.genre);
  }
  const urls = [
    site,
    ...[...genres].map(name => `${site}genre/${genreSlug(name)}/`),
    ...changes.map(({ game }) => `${site}game/${game.slug}/`),
  ];
  return [...new Set(urls)].filter(url => sitemap.has(url) && indexable(url));
}

const warn = (message) => {
  console.log(`::warning::IndexNow: ${message}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    try { appendFileSync(process.env.GITHUB_STEP_SUMMARY, `IndexNow warning: ${message}\n`); } catch {}
  }
};

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Wait until production serves this build's feed entries for the changed games and the key file.
export async function waitForDeployment({ site, feed, slugs, timeoutMs, intervalMs = 15000, fetchImpl = fetch }) {
  const expected = new Map(feed.filter(game => slugs.includes(game.slug)).map(game => [game.slug, stable(game)]));
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      const signal = AbortSignal.timeout(15000);
      const [feedRes, keyRes] = await Promise.all([
        fetchImpl(`${site}games.json?indexnow=${Date.now()}`, { cache: 'no-store', signal }),
        fetchImpl(`${site}${INDEXNOW_KEY_FILE}?indexnow=${Date.now()}`, { cache: 'no-store', signal }),
      ]);
      if (feedRes.ok && keyRes.ok && (await keyRes.text()).trim() === INDEXNOW_KEY) {
        const live = new Map((await feedRes.json()).map(game => [game.slug, stable(game)]));
        if ([...expected].every(([slug, entry]) => live.get(slug) === entry)) return true;
      }
    } catch {}
    if (Date.now() + intervalMs > deadline) return false;
    await sleep(intervalMs);
  }
}

// Never throws. A failed notification must not fail a deployment.
export async function submitUrls({ site, urls, fetchImpl = fetch, timeoutMs = 20000, warn: report = warn }) {
  const body = {
    host: new URL(site).host,
    key: INDEXNOW_KEY,
    keyLocation: `${site}${INDEXNOW_KEY_FILE}`,
    urlList: urls,
  };
  try {
    const res = await fetchImpl(INDEXNOW_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.status === 200 || res.status === 202) {
      console.log(`IndexNow accepted ${urls.length} URLs (HTTP ${res.status}).`);
      return { ok: true, status: res.status };
    }
    report(`the endpoint returned HTTP ${res.status} for ${urls.length} URLs.`);
    return { ok: false, status: res.status };
  } catch (error) {
    report(`the request failed (${error?.name === 'TimeoutError' ? 'timeout' : error?.message || error}).`);
    return { ok: false, status: null };
  }
}

function parseArgs(argv) {
  const args = { base: '', dryRun: false, wait: 0 };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--base') args.base = argv[++i] ?? '';
    else if (argv[i] === '--dry-run') args.dryRun = true;
    else if (argv[i] === '--wait') args.wait = Number(argv[++i]);
    else throw Error(`Unknown argument: ${argv[i]}`);
  }
  if (!args.base || !Number.isFinite(args.wait) || args.wait < 0) {
    throw Error('Usage: node scripts/indexnow.mjs --base <git-revision> [--wait <seconds>] [--dry-run]');
  }
  return args;
}

async function main() {
  const { base, dryRun, wait } = parseArgs(process.argv.slice(2));
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const docs = path.join(root, 'docs');
  const site = `https://${readFileSync(path.join(docs, 'CNAME'), 'utf8').trim()}/`;
  let before;
  try {
    const previous = execFileSync('git', ['show', `${base}:data/games.json`], { cwd: root, maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'pipe'] });
    before = JSON.parse(previous.toString('utf8'));
  } catch {
    warn(`could not read data/games.json at ${base}.`);
    return;
  }
  const after = JSON.parse(readFileSync(path.join(root, 'data/games.json'), 'utf8'));
  const urls = selectUrls({
    before, after, site,
    sitemap: sitemapUrls(readFileSync(path.join(docs, 'sitemap.xml'), 'utf8')),
    indexable: docsIndexable(docs, site),
  });
  if (!urls.length) {
    console.log('No added or changed games in data/games.json. Nothing to submit.');
    return;
  }
  console.log(`${urls.length} URLs selected:\n${urls.join('\n')}`);
  if (dryRun) {
    console.log('Dry run. Nothing was sent.');
    return;
  }
  const slugs = changedGames(before, after).map(({ game }) => game.slug);
  const feed = JSON.parse(readFileSync(path.join(docs, 'games.json'), 'utf8'));
  if (!await waitForDeployment({ site, feed, slugs, timeoutMs: wait * 1000 })) {
    warn(`production did not serve this build and the key file within ${wait} seconds.`);
    return;
  }
  await submitUrls({ site, urls });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => warn(error?.message || String(error)));
}
