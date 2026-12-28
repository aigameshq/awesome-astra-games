import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { displayGame } from '../scripts/facts.mjs';
import { publicContacts } from '../scripts/contacts.mjs';
import { rankGames } from '../scripts/ranking.mjs';
import { INDEXNOW_KEY } from '../scripts/indexnow.mjs';

const file = path => new URL('../' + path, import.meta.url);
const read = path => readFileSync(file(path), 'utf8');
const json = path => JSON.parse(read(path));
const raw = json('data/games.json');
const games = raw.map(displayGame);
const info = json('data/play-info.json');
const sources = json('data/cinema-art.json').games;
const snapshot = json('data/engagement.json');
const ranking = rankGames(games, json('data/curation.json'), snapshot);
const feed = json('docs/games.json');
const published = new Map(feed.map(game => [game.slug, game]));
const slugs = rows => rows.map(game => game.slug);
const labels = { game: 'Game screen', promo: 'Promotional art', preview: 'Video still', gameplay: 'Game screenshot' };
const usesReference = game => info[game.slug]?.useReference;
const cardImage = game => usesReference(game) ? `previews/${game.slug}.webp` : game.image;
const cardLabel = game => usesReference(game) ? labels[sources[game.slug].kind] : 'Game screenshot';
const panorama = game => `panoramas/${game.slug}.webp`;
const textOnly = new Set(['petit-goal', 'wakefire']);
const illustrated = games.filter(game => !textOnly.has(game.slug));

test('the README and Pages build preserve code, content and third-party notices', () => {
  const readme = read('README.md');
  const page = read('docs/licenses.html');
  assert.equal(json('package.json').license, 'MIT');
  for (const path of ['LICENSE', 'LICENSE-CONTENT.md', 'THIRD-PARTY-NOTICES.md']) {
    assert.ok(existsSync(file(path)) && readme.includes(`](${path})`), path);
  }
  const mit = page.match(/<pre>([\s\S]*?)<\/pre>/)?.[1].replaceAll('&quot;', '"');
  assert.equal(mit, read('LICENSE').trim());
  for (const doc of [readme, page, read('LICENSE-CONTENT.md'), read('THIRD-PARTY-NOTICES.md')]) {
    assert.ok(doc.includes('https://creativecommons.org/licenses/by/4.0/'));
  }
  assert.ok(readme.includes('](THIRD-PARTY-NOTICES.md#catalogue-sources)'));
  const credit = read('THIRD-PARTY-NOTICES.md').match(/\[Catalogue material\]\((https:\/\/[^)]+)\) (© \d{4} [^,]+),/);
  assert.ok(credit, 'Missing third-party catalogue credit');
  const [, source, copyright] = credit;
  assert.ok(page.includes(`href="${source}"`) && page.includes(copyright));
  assert.ok(!readme.includes(source.split('#')[0]) && !readme.includes(copyright));
  const notices = [...page.matchAll(/href="([^"]+\.txt)"/g)].map(match => match[1]);
  assert.equal(notices.filter(path => path.endsWith('-OFL.txt')).length, 6);
  assert.ok(notices.includes('icons/octicons-LICENSE.txt'));
  for (const path of notices) assert.ok(existsSync(file('docs/' + path)), path);
  for (const name of ['index', 'cinema', 'pixel', 'press', 'cloud']) {
    const gallery = read(`docs/${name}.html`);
    assert.ok(gallery.includes('href="licenses.html"'), name);
    assert.ok(!gallery.includes(source.split('#')[0]) && !gallery.includes(copyright), name);
  }
  assert.ok(page.includes('id="removal"'));
  assert.ok(page.includes('href="game-art-MIT.txt"'));
  const art = read('docs/game-art-MIT.txt');
  for (const holder of ['Leonxlnx and Strada contributors', 'Peter and Gogh Strike contributors', 'Ezequiel Fdeil and contributors']) {
    assert.ok(art.includes(read('LICENSE').trim().replace('Awesome Astra Games contributors', holder)));
  }
  if (process.env.GITHUB_REPOSITORY) assert.ok(page.includes(`href="https://github.com/${process.env.GITHUB_REPOSITORY}/issues/new?template=image-rights.yml"`));
});

test('contact overrides are independent and accept only plain email addresses', () => {
  const config = publicContacts({ PUBLIC_HELLO_EMAIL: '  ', PUBLIC_SUBMIT_EMAIL: ' team+games@example.org ' });
  assert.equal(config.hello.email, 'hello@awesomeastra.games');
  assert.equal(config.submit.email, 'team+games@example.org');
  assert.equal(config.rights.email, 'rights@awesomeastra.games');
  for (const value of ['name', 'a@example.org?bcc=b@example.org', 'a@example.org\nb@example.org', 'two addresses@example.org']) {
    assert.throws(() => publicContacts({ PUBLIC_BUSINESS_EMAIL: value }), /PUBLIC_BUSINESS_EMAIL/);
  }
});

test('the contact page, README and rights requests use the public addresses from Actions', () => {
  const contact = read('docs/contact/index.html');
  const readme = read('README.md');
  const licenses = read('docs/licenses.html');
  const workflow = read('.github/workflows/refresh-rankings.yml');
  const emails = ['hello', 'rights', 'submit', 'business'].map(role => {
    const key = `PUBLIC_${role.toUpperCase()}_EMAIL`;
    assert.ok(workflow.includes(key + ': ${{ vars.' + key + ' }}'), key);
    const email = process.env[key]?.trim() || `${role}@awesomeastra.games`;
    if (role === 'rights') {
      const removal = licenses.split('id="removal"')[1]?.split('</section>')[0];
      assert.ok(removal?.includes(`href="mailto:${email}"`), 'Missing private rights contact');
    }
    return email;
  }).sort();
  assert.match(workflow.replaceAll(/\\\n\s*/g, ' '), /git add [^\n]*docs\/contact\b/);
  assert.ok(licenses.includes('href="contact/"'));
  assert.ok(readme.includes('](#contact)'));
  assert.match(readme, /^## Contact$/m);
  assert.deepEqual([...readme.matchAll(/\]\(mailto:([^)]+)\)/g)].map(m => m[1]).sort(), emails);
  const links = [...contact.matchAll(/<a\b[^>]*href="mailto:([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
  assert.deepEqual(links.map(m => m[1]).sort(), emails);
  for (const [, email, label] of links) assert.equal(label.trim(), email);
});

function checkContactFooter(html, prefix, label) {
  const footer = html.match(/<footer\b[^>]*>([\s\S]*?)<\/footer>/)?.[1];
  const href = footer?.match(/<a\b[^>]*href="([^"]+)"[^>]*>\s*Contact\s*<\/a>/)?.[1];
  assert.equal(href, prefix + 'contact/', label);
}

test('screenshots, replacement previews and Cinema panoramas match the full catalogue', () => {
  const previews = games.filter(usesReference);
  const screenshots = illustrated.filter(game => !usesReference(game));
  assert.ok(games.length >= 335, 'Keep the existing catalogue');
  assert.equal(illustrated.length, games.length - textOnly.size);
  assert.equal(screenshots.length, raw.filter(game => game.image).length);
  assert.equal(previews.length + screenshots.length, illustrated.length);
  assert.ok(previews.every(game => !game.image), 'Do not publish stale screenshots alongside replacement previews');
  const files = dir => readdirSync(file('docs/' + dir)).filter(name => name.endsWith('.webp')).map(name => dir + '/' + name).sort();
  assert.deepEqual(files('shots'), screenshots.map(cardImage).sort());
  assert.deepEqual(files('previews'), previews.map(cardImage).sort());
  assert.deepEqual(files('panoramas'), illustrated.map(panorama).sort());
  // Mandato keeps its catalogue screenshot but uses promotional art for Cinema.
  assert.deepEqual(Object.keys(sources).sort(), [...slugs(previews), 'mandato'].sort());
  assert.equal(sources.mandato.kind, 'promo');
  for (const [slug, ref] of Object.entries(sources)) {
    assert.match(ref.source, /^https?:\/\//, slug);
    assert.ok(Object.hasOwn(labels, ref.kind), slug);
  }
});

test('text-only entries keep their listings without publishing game images or stale links', () => {
  for (const slug of textOnly) {
    assert.equal(info[slug]?.textOnly, true, slug);
    assert.ok(published.has(slug), slug);
    assert.equal(published.get(slug).image, undefined, slug);
    assert.equal(raw.find(game => game.slug === slug).image, undefined, slug);
  }
  const excluded = new RegExp(`(${[...textOnly].join('|')})\\.webp`, 'i');
  for (const dir of ['docs', 'data']) {
    for (const path of readdirSync(file(dir), { recursive: true })) {
      assert.doesNotMatch(path, excluded);
      if (/\.(html|json|js|css|xml)$/.test(path)) {
        assert.doesNotMatch(read(`${dir}/${path}`), excluded, path);
      }
    }
  }
  assert.doesNotMatch(read('README.md'), excluded);
});

test('each preview links to its credits, image provenance and a matching removal request', () => {
  const page = read('docs/licenses.html');
  const credits = new Map([...page.matchAll(/<article id="art-([^"]+)">([\s\S]*?)<\/article>/g)].map(([, slug, html]) => [slug, html]));
  assert.equal(credits.size, games.length);
  assert.doesNotMatch(page, /Browser check ·|Original editorial illustrations/);
  const form = read('.github/ISSUE_TEMPLATE/image-rights.yml');
  for (const field of ['game', 'images']) assert.ok(form.includes(`id: ${field}`));
  for (const game of games) {
    const { slug, title, source, maker } = game;
    const block = credits.get(slug)?.replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"');
    assert.ok(block?.includes(title) && block.includes(source), slug);
    assert.ok(block.includes(maker || 'Game creator unlisted'), slug);
    if (game.maker_url) assert.ok(block.includes(`href="${game.maker_url}"`), slug);
    if (textOnly.has(slug)) {
      assert.doesNotMatch(block, /\.webp|Card<\/a>|Cinema<\/a>|Original image<\/a>|class="report"/, slug);
      continue;
    }
    const ref = sources[slug];
    const provenance = usesReference(game) ? `<a href="${ref.source}">Source page</a>` : 'Capture source unrecorded';
    assert.ok(block.includes(`Card</a> · ${cardLabel(game)} · ${provenance}`), slug);
    const basis = slug === 'mandato' ? `<a href="${ref.source}">Promotional art</a>` : 'the card image';
    assert.ok(block.includes(`Cinema</a> · AI extension of ${basis}`), slug);
    if (ref?.asset) assert.ok(block.includes(`href="${ref.asset}"`), slug);
    if (ref?.frame) assert.ok(block.includes(ref.frame), slug);
    if (['strada-passo-sera', 'gogh-strike', 'el-camino-de-brochero'].includes(slug)) {
      assert.ok(block.includes('Original artwork terms</a>') && block.includes('href="game-art-MIT.txt"'), slug);
    }
    const files = [cardImage(game), panorama(game)];
    for (const path of files) assert.ok(block.includes(`href="${path}`), slug);
    const request = block.match(/class="report" href="([^"]+)"/)?.[1];
    if (process.env.GITHUB_REPOSITORY) {
      const url = new URL(request);
      assert.equal(url.origin + url.pathname, `https://github.com/${process.env.GITHUB_REPOSITORY}/issues/new`);
      assert.equal(url.searchParams.get('template'), 'image-rights.yml');
      assert.equal(url.searchParams.get('game'), title);
      assert.equal(url.searchParams.get('images'), files.map(path => 'docs/' + path).join('\n'));
    }
  }
  for (const name of ['index', 'cinema', 'pixel', 'press', 'cloud']) {
    const html = read(`docs/${name}.html`);
    assert.ok(html.includes('href="licenses.html#removal"'));
    assert.equal(html.match(/id="preview-credits"/g)?.length, 1);
  }
});

test('README genre links, counts and play links cover the full catalogue', () => {
  const readme = read('README.md');
  const links = [...readme.matchAll(/<a href="#([^"]+)">[^<]+<\/a> · (\d+)/g)];
  const sections = new Map(readme.split(/^## /m).slice(1).map(section => {
    const title = section.split('\n', 1)[0];
    return [title.toLowerCase().replaceAll('&', '').replaceAll(' ', '-'), section];
  }));
  assert.equal(links.length, new Set(games.map(g => g.genre)).size);
  const urls = [];
  for (const [, anchor, count] of links) {
    const section = sections.get(anchor);
    assert.ok(section?.includes('](#contents)'), anchor);
    const matches = [...section.matchAll(/^- \[.*?\]\((\S+?)\) - /gm)].map(m => m[1]);
    assert.equal(matches.length, Number(count), anchor);
    urls.push(...matches);
    const route = section.match(/\]\(https?:\/\/[^/]+\/(genre\/[^/]+\/)\)/)?.[1];
    assert.ok(route && existsSync(file(`docs/${route}index.html`)), anchor);
  }
  assert.deepEqual(urls.sort(), games.map(g => g.url).sort());
});

test('the checked-in README opens existing issue forms and contributor resources', () => {
  const readme = read('README.md');
  const repo = process.env.GITHUB_REPOSITORY || 'aigameshq/awesome-astra-games';
  for (const form of ['add-game.yml', 'report-problem.yml', 'image-rights.yml']) {
    assert.ok(existsSync(file('.github/ISSUE_TEMPLATE/' + form)), form);
    assert.ok(readme.includes(`](https://github.com/${repo}/issues/new?template=${form})`), form);
  }
  assert.ok(readme.includes('](CONTRIBUTING.md)'));
  for (const path of ['CONTRIBUTING.md', '.github/PULL_REQUEST_TEMPLATE.md', '.github/workflows/check-pull-request.yml']) {
    assert.ok(existsSync(file(path)), path);
  }
  for (const [, src] of readme.matchAll(/<img src="([^"]+)"/g)) assert.ok(existsSync(file(src)), src);
});

test('README previews form a two-by-two grid in theme picker order', () => {
  const picker = [...read('docs/index.html').matchAll(/data-theme-choice="(\w+)"/g)].map(m => m[1]);
  const rows = [...read('README.md').matchAll(/<tr>([\s\S]*?)<\/tr>/g)]
    .filter(([, row]) => row.includes('?theme='));
  const grid = rows.map(([, row]) => [...row.matchAll(/\?theme=(\w+)"><img src="([^"]+)"/g)].map(([, theme, src]) => {
    assert.ok(src.endsWith(`/${theme}-preview.webp`) && existsSync(file(src)), src);
    return theme;
  }));
  assert.deepEqual(grid.map(row => row.length), [2, 2]);
  assert.deepEqual(grid.flat(), picker);
});

test('each theme uses the rounded Cloud gamepad in the header and tab', () => {
  const colors = new Set();
  const geometry = svg => svg.replace(/#[0-9a-f]{6}/gi, '');
  const original = geometry(read('docs/icons/gamepad-cloud.svg'));
  assert.match(original, /viewBox="0 0 48 45"/);
  assert.match(original, /stroke-linecap="round"/);
  assert.equal(original.match(/<circle /g)?.length, 2);
  for (const theme of ['cinema', 'pixel', 'press', 'cloud']) {
    const html = read(`docs/${theme}.html`);
    const [, icon] = html.match(/<link rel="icon" href="([^"]+)"/);
    assert.ok(html.includes(`<img class="brand-mark" src="${icon}"`));
    const svg = read('docs/' + icon.split('?')[0]);
    assert.equal(geometry(svg), original, theme);
    colors.add(svg.match(/fill="([^"]+)"/)[1]);
  }
  assert.equal(colors.size, 4);
});

test('Star and footer use the same GitHub repository in every layout', () => {
  for (const page of ['index', 'cinema', 'pixel', 'press', 'cloud']) {
    const html = read(`docs/${page}.html`);
    checkContactFooter(html, '', page);
    assert.equal(html.match(/id="star-invite"/g)?.length, 1);
    assert.match(html, /<section id="star-invite"[^>]* hidden>/);
    const links = [...html.matchAll(/<a class="repo-(star|link)" href="([^"]+)" ([^>]+)>/g)];
    if (!process.env.GITHUB_REPOSITORY && !links.length) {
      assert.match(html, /<button class="repo-star"[^>]+data-local-preview hidden/);
      assert.match(html, /<span class="repo-link" data-local-preview hidden/);
      assert.match(html, /<button id="invite-action" type="button">/);
      continue;
    }
    assert.deepEqual(links.map(match => match[1]), ['star', 'link']);
    const url = links[0][2];
    assert.ok(html.includes(`<a id="invite-action" href="${url}" target="_blank" rel="noopener"`));
    assert.match(url, /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/);
    if (process.env.GITHUB_REPOSITORY) assert.equal(url, 'https://github.com/' + process.env.GITHUB_REPOSITORY);
    for (const [, , href, attrs] of links) {
      assert.equal(href, url);
      assert.match(attrs, /target="_blank" rel="noopener"/);
    }
  }
});

test('the public feed includes each game once and attributes only observed counters', () => {
  assert.equal(feed.length, games.length);
  assert.equal(published.size, games.length);
  for (const game of games) {
    assert.ok(!('review' in game), game.slug);
    const row = snapshot[game.source];
    const network = game.source.startsWith('https://x.com/') ? 'x' : 'yc';
    assert.deepEqual(published.get(game.slug), {
      ...game, ...(cardImage(game) ? { image: cardImage(game) } : {}),
      likes: row?.likes ?? null, views: row?.views ?? null,
      metrics_source: row ? network : null, metrics_retrieved: row?.retrievedAt ?? null,
    }, game.slug);
  }
});

const popular = new Map(ranking.popular.map((game, index) => [game.slug, index]));

function covers(html, theme) {
  const pattern = theme === 'cinema'
    ? /<article class="feature"[\s\S]*?<\/article>/g
    : /<a class="press-story"[\s\S]*?<\/a>/g;
  return [...html.matchAll(pattern)].map(([block]) => ({
    slug: block.match(/data-preview="([^"]+)"/)[1],
    src: block.match(/<img [^>]*src="([^"]+)"/)[1],
  }));
}

function weeklyIds(html) {
  return JSON.parse(html.match(/data-weekly="([^"]+)"/)[1].replaceAll('&quot;', '"'));
}

function checkArtwork(html) {
  html = html.replaceAll('\\u003c', '<');
  const slides = covers(html, 'cinema');
  const stories = covers(html, 'press');
  assert.deepEqual(slugs(slides), [
    'strada-passo-sera', 'rooftop-rush', 'reverb-hanging-orchard',
    'whisker-bay', 'mecha-cloud-flight', 'solstice-lantern-drift',
  ]);
  assert.deepEqual(slugs(stories), ['reverb-hanging-orchard', 'paper-snow', 'rainwire-the-green-line']);
  for (const slide of slides) assert.equal(slide.src.split('?')[0], panorama(slide), slide.slug);
  for (const story of stories) assert.equal(story.src.split('?')[0], published.get(story.slug).image, story.slug);
  const groups = Map.groupBy(ranking.spotlight.filter(game => !textOnly.has(game.slug)), game => game.genre);
  assert.ok(!groups.has(published.get(slides[0].slug).genre));
  assert.deepEqual(weeklyIds(html), [...groups.values()].map(slugs));
}

// Read the same data attributes as the browser, independent of the theme's layout.
function dataset([block, tag]) {
  const attrs = {};
  for (const [, key, value] of tag.matchAll(/\bdata-([\w-]+)="([^"]*)"/g)) attrs[key] = value;
  attrs.shortlist = tag.includes(' data-shortlist');
  attrs.image = block.match(/<img [^>]*src="([^"]+)"/)?.[1];
  attrs.placeholder = block.includes('<span class="cover">');
  return attrs;
}

for (const page of ['index', 'cinema', 'pixel', 'press', 'cloud']) {
  test(`${page}.html publishes Featured, Popular, rotations and dated preview counts`, () => {
    const html = read(`docs/${page}.html`);
    assert.doesNotMatch(html, /data-stage=|data-observation=|id="preview-observation"/);
    const cards = Array.from(html.matchAll(/(<article [^>]*\bdata-slug="[^"]+"[^>]*>)[\s\S]*?<\/article>/g), dataset);
    assert.deepEqual(slugs(cards), slugs(ranking.featured));
    assert.equal(html.match(/data-leaders="(\d+)"/)?.[1], String(ranking.leaders.length));
    const daily = JSON.parse(html.match(/data-daily="([^"]+)"/)[1]);
    assert.deepEqual(daily.map(day => day.map(i => cards[i].slug)), ranking.rotations);
    checkArtwork(html);
    for (const card of cards) {
      const game = published.get(card.slug);
      assert.equal(card.image?.split('?')[0], game.image, card.slug);
      assert.equal(card.placeholder, textOnly.has(card.slug), card.slug);
      if (card.placeholder) {
        assert.equal(card['preview-label'], undefined, card.slug);
        assert.equal(card.cover, undefined, card.slug);
      } else {
        assert.ok(card.image.startsWith(game.image + '?v='), card.slug);
        assert.equal(card['preview-label'], cardLabel(game), card.slug);
        assert.equal(card.cover?.split('?')[0], panorama(game), card.slug);
      }
      assert.equal(card.model, game.model, card.slug);
      assert.equal(card.inputs, info[card.slug]?.inputs?.join(', ') ?? '', card.slug);
      assert.equal(card.shortlist, ranking.reviewed.has(card.slug), card.slug);
      assert.equal(card.popularity, String(popular.get(card.slug)), card.slug);
      assert.equal(card.network, game.metrics_source ?? undefined, card.slug);
      assert.equal(card.likes, game.likes?.toString(), card.slug);
      assert.equal(card.views, game.views?.toString(), card.slug);
      assert.equal(card.observed, game.metrics_retrieved?.slice(0, 10), card.slug);
    }
  });
}

test('SEO assets, JSON-LD, descriptive alts, 404, _headers and the complete sitemap are generated', () => {
  const site = `https://${read('docs/CNAME').trim()}/`;
  const id = (s) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const genres = [...new Set(games.map(g => g.genre))];

  assert.ok(existsSync(file('docs/og-cover.jpg')), 'docs/og-cover.jpg missing');
  assert.ok(existsSync(file('docs/404.html')), 'docs/404.html missing');
  assert.ok(existsSync(file('docs/_headers')), 'docs/_headers missing');

  const headers = read('docs/_headers');
  assert.ok(headers.includes('X-Content-Type-Options: nosniff'));
  assert.ok(headers.includes('/fonts/*') && headers.includes('immutable'));
  assert.ok(headers.includes('/styles/*') && headers.includes('/icons/*'));

  const notFound = read('docs/404.html');
  checkContactFooter(notFound, '/', '404');
  assert.ok(notFound.includes('<meta name="robots" content="noindex">'));
  assert.ok(notFound.includes('href="/"') && notFound.includes('href="/styles/pages.css'));

  const home = read('docs/index.html');
  const extractMeta = (html, label) => {
    const pageTitle = html.match(/<title>([^<]+)<\/title>/)?.[1];
    const pageDesc = html.match(/<meta name="description" content="([^"]+)">/)?.[1];
    assert.ok(pageTitle && pageDesc, `Missing title/description on ${label}`);
    assert.doesNotMatch(`${pageTitle}\n${pageDesc}`, /Version unverified/i, `Unverified model leaked in meta on ${label}`);
    return { pageTitle, pageDesc };
  };
  const canonicalTitles = new Set();
  const canonicalDescs = new Set();
  const contact = read('docs/contact/index.html');
  const contactMeta = extractMeta(contact, 'contact/');
  canonicalTitles.add(contactMeta.pageTitle);
  canonicalDescs.add(contactMeta.pageDesc);
  assert.ok(contact.includes(`<link rel="canonical" href="${site}contact/">`));
  assert.ok(contact.includes('id="theme-toggle"'));
  const homeMeta = extractMeta(home, 'index.html');
  canonicalTitles.add(homeMeta.pageTitle);
  canonicalDescs.add(homeMeta.pageDesc);
  assert.ok(homeMeta.pageTitle.includes(`${games.length} AI Browser Games (GPT-6.3 &amp; GPT-6 Astra)`));
  assert.ok(homeMeta.pageDesc.includes('vibe-coded') && homeMeta.pageDesc.includes('GPT-6.3 and GPT-6 Astra'));
  assert.ok(home.includes('3D WebGL and Three.js demos') && home.includes('some projects require an account or a download'));
  assert.ok(home.includes(`content="${site}og-cover.jpg?v=2"`));
  assert.ok(home.includes('<meta property="og:image:width" content="1280">'));
  assert.ok(home.includes('<meta property="og:image:height" content="640">'));
  assert.ok(home.includes(`<meta name="twitter:image" content="${site}og-cover.jpg?v=2"`));
  assert.ok(home.includes('<a class="brand" href="./"'));
  assert.ok(home.includes('data-home data-root="./"'));
  assert.ok(!home.includes('blocking="render"'), 'themes.js must not use blocking="render"');
  assert.ok(home.includes('pendingTheme'), 'index.html should include inline pendingTheme FOUC guard');
  assert.ok(home.includes('id="preview-page"'), 'preview dialog should link to /game/<slug>/');
  assert.doesNotMatch(home, /Free AI Browser Games|instant online play|no download required|built with Version unverified/i);
  assert.match(home, /<h1 class="sr">Awesome Astra Games/);
  assert.match(home, /setTimeout\(\(\)=>delete root.dataset.pendingTheme/);
  const homeLd = JSON.parse(home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1]);
  assert.deepEqual(homeLd['@graph'].map(n => n['@type']), ['WebSite', 'CollectionPage']);
  assert.equal(homeLd['@graph'][1].mainEntity.numberOfItems, games.length);

  assert.deepEqual(homeLd['@graph'][1].mainEntity.itemListElement.map(item => item.url),
    ranking.leaders.map(game => `${site}game/${game.slug}/`));
  // Every card screenshot and spotlight cover must have a non-empty descriptive alt.
  const cardImgs = [...home.matchAll(/<span class="shot"><img [^>]*alt="([^"]*)"/g)].map(m => m[1]);
  assert.equal(cardImgs.length, illustrated.length);
  assert.ok(cardImgs.every(alt => alt.length > 5));
  const slideImgs = [...home.matchAll(/<img class="key-art[^>]*alt="([^"]*)"/g)].map(m => m[1]);
  assert.equal(slideImgs.length, 6);
  assert.ok(slideImgs.every(alt => alt.length > 5));
  assert.ok(home.includes('rel="noopener ugc"'));

  for (const genreName of genres) {
    const gSlug = id(genreName);
    assert.ok(home.includes(`href="genre/${gSlug}/"`), `Footer missing genre link ${gSlug}`);
    const genreHtml = read(`docs/genre/${gSlug}/index.html`);
    checkContactFooter(genreHtml, '../../', gSlug);
    const genreMetaTags = extractMeta(genreHtml, `genre/${gSlug}`);
    canonicalTitles.add(genreMetaTags.pageTitle);
    canonicalDescs.add(genreMetaTags.pageDesc);
    assert.ok(genreHtml.includes(`<link rel="canonical" href="${site}genre/${gSlug}/">`));
    const gLd = JSON.parse(genreHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1]);
    assert.deepEqual(gLd['@graph'].map(n => n['@type']), ['BreadcrumbList', 'CollectionPage']);
    const inGenre = games.filter(g => g.genre === genreName);
    assert.equal(gLd['@graph'][1].mainEntity.numberOfItems, inGenre.length);
    assert.ok(genreHtml.includes('data-home data-root="../../"'));
    assert.ok(genreHtml.includes('id="theme-toggle"') && genreHtml.includes('id="genre-template"'));
    assert.doesNotMatch(genreHtml, /id="other-genres"/);
    assert.equal([...genreHtml.matchAll(/<article class="game /g)].length, inGenre.length);
    assert.ok(statSync(file(`docs/genre/${gSlug}/index.html`)).size < 180_000);
    const catalog = genreHtml.split('<div id="catalog"')[1].split('<div class="empty"')[0];
    const visible = [...catalog.matchAll(/<article class="game [^"]+" data-slug="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(visible.slice().sort(), slugs(inGenre).sort());
    assert.deepEqual(gLd['@graph'][1].mainEntity.itemListElement.map(g => g.url), visible.map(slug => `${site}game/${slug}/`));
    assert.doesNotMatch(catalog, /<article [^>]* hidden/);
    for (const game of inGenre) {
      assert.ok(catalog.includes(`href="../../game/${game.slug}/"`), game.slug);
      assert.ok(catalog.includes(`href="../../play/${game.slug}/"`), game.slug);
    }
  }

  const incoming = new Map(games.map(game => [game.slug, 0]));
  for (const game of games) {
    const gameHtml = read(`docs/game/${game.slug}/index.html`);
    checkContactFooter(gameHtml, '../../', game.slug);
    const gameMetaTags = extractMeta(gameHtml, `game/${game.slug}`);
    canonicalTitles.add(gameMetaTags.pageTitle);
    canonicalDescs.add(gameMetaTags.pageDesc);
    if (game.slug === 'strada-passo-sera') {
      assert.ok(gameMetaTags.pageTitle.includes('Browser Game (GPT-6.3 Astra)'), game.slug);
      assert.ok(gameMetaTags.pageDesc.includes('Play Strada') && gameMetaTags.pageDesc.includes('Built with GPT-6.3 Astra.'), game.slug);
    }
    if (game.slug === 'still' || game.slug === 'rink-life') {
      assert.doesNotMatch(gameMetaTags.pageTitle, /Browser Game/i, game.slug);
      assert.doesNotMatch(gameMetaTags.pageDesc, /online in your browser/i, game.slug);
    }
    if (game.slug === 'astra63-3d-worlds' || game.slug === 'vesper-the-saffron-line') {
      assert.match(gameMetaTags.pageTitle, /Interactive 3D Demo \(GPT-6\.3 Astra\)/, game.slug);
    }
    assert.ok(gameHtml.includes(`<link rel="canonical" href="${site}game/${game.slug}/">`), game.slug);
    assert.ok(gameHtml.includes(`href="../../licenses.html#art-${game.slug}"`), game.slug);
    assert.ok(gameHtml.includes(`href="../../play/${game.slug}/"`), game.slug);
    assert.ok(gameHtml.includes(`href="${game.url.replaceAll('&', '&amp;')}"`), game.slug);
    const ld = JSON.parse(gameHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1]);
    assert.deepEqual(ld['@graph'].map(n => n['@type']), ['BreadcrumbList', game.schemaType]);
    assert.equal(ld['@graph'][1].name, game.title);
    assert.equal(ld['@graph'][1].sameAs, game.url);
    if (textOnly.has(game.slug)) {
      assert.ok(gameHtml.includes(`<meta property="og:image" content="${site}og-cover.jpg?v=2">`), game.slug);
      assert.ok(gameHtml.includes(`<meta name="twitter:image" content="${site}og-cover.jpg?v=2">`), game.slug);
      assert.equal(ld['@graph'][1].image, `${site}og-cover.jpg?v=2`, game.slug);
      assert.doesNotMatch(gameHtml, /<figure class="media-frame/, game.slug);
      assert.ok(gameHtml.includes('<span class="genre-tile"'), game.slug);
    }
    for (const attr of ['isAccessibleForFree', 'offers', 'gamePlatform', 'operatingSystem']) {
      assert.ok(!Object.hasOwn(ld['@graph'][1], attr), `${game.slug} unsupported ${attr}`);
    }
    assert.ok(gameHtml.includes(`data-bookmark="${game.slug}"`) && gameHtml.includes('id="theme-toggle"'));
    assert.ok(gameHtml.includes(`>${game.launchLabel}</a>`));
    assert.equal(gameHtml.includes('<dt>Public activity</dt>'), Boolean(snapshot[game.source]), game.slug);
    if (snapshot[game.source]?.likes === 0) assert.match(gameHtml, /· 0 likes/);
    const others = [...gameHtml.matchAll(/class="card-thumb" href="\.\.\/([^/]+)\/"/g)].map(m => m[1]);
    assert.equal(others.length, Math.min(6, games.filter(g => g.genre === game.genre).length - 1));
    assert.equal(new Set(others).size, others.length);
    for (const slug of others) {
      assert.notEqual(slug, game.slug);
      assert.equal(published.get(slug).genre, game.genre);
      incoming.set(slug, incoming.get(slug) + 1);
    }

    const playHtml = read(`docs/play/${game.slug}/index.html`);
    assert.ok(playHtml.includes('<meta name="robots" content="noindex, nofollow">'), game.slug);
    assert.ok(playHtml.includes(`href="${game.url.replaceAll('&', '&amp;')}"`), game.slug);
    assert.ok(playHtml.includes('location.replace('), game.slug);
    assert.equal(JSON.parse(playHtml.match(/const target = (.+);/)[1]), game.url);
    const launchUrl = game.url.replaceAll('&', '&amp;');
    assert.ok(playHtml.includes(`id="direct-launch" href="${launchUrl}"`));
    assert.ok(playHtml.includes(`content="0;url=${launchUrl}"`));
  }

  for (const game of games) {
    assert.equal(incoming.get(game.slug), Math.min(6, games.filter(g => g.genre === game.genre).length - 1), game.slug);
  }
  assert.doesNotMatch(read('docs/sitemap.xml'), /<lastmod>/);
  const locs = [...read('docs/sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.equal(locs.length, 2 + genres.length + games.length);
  assert.equal(canonicalTitles.size, locs.length, 'Every canonical page must have a unique <title>');
  assert.equal(canonicalDescs.size, locs.length, 'Every canonical page must have a unique <meta name="description">');
  assert.equal(new Set(locs).size, locs.length);
  assert.equal(locs[0], site);
  assert.equal(locs[1], site + 'contact/');
  assert.ok(locs.every(u => !u.includes('/play/')), 'sitemap.xml must exclude noindex /play/ pages');
});

test('canonical pages keep one h1, bounded titles and descriptions, and empty decorative alts', () => {
  const decode = (value) => value
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"');
  const h1Count = (html) => [...html.matchAll(/<h1\b/g)].length;
  const meta = (html, label) => {
    const title = decode(html.match(/<title>([^<]+)<\/title>/)?.[1] || '');
    const description = decode(html.match(/<meta name="description" content="([^"]+)">/)?.[1] || '');
    assert.ok(title && description, `Missing title/description on ${label}`);
    return { title, description };
  };
  const decorative = [
    /horizon(?:-mobile)?\.webp/,
    /styles\/cloud\.webp/,
    /styles\/(?:cinema|pixel|press|cloud)-preview\.webp/,
  ];
  const assertDecorativeAlts = (html, label) => {
    const images = [...html.matchAll(/(?:\\u003c|<)img\b[^>]*>/g)].map(match => match[0]);
    for (const image of images) {
      if (!decorative.some(pattern => pattern.test(image))) continue;
      assert.match(image, /\balt=""/, `${label} decorative image lost empty alt: ${image}`);
    }
  };
  const forbidden = /Version unverified|Free AI Browser Games|no download/i;
  const pages = [
    ['docs/index.html', read('docs/index.html')],
    ['docs/contact/index.html', read('docs/contact/index.html')],
    ...readdirSync(file('docs/genre')).map(slug => [`docs/genre/${slug}/index.html`, read(`docs/genre/${slug}/index.html`)]),
    ...games.map(game => [`docs/game/${game.slug}/index.html`, read(`docs/game/${game.slug}/index.html`)]),
  ];
  for (const [label, html] of pages) {
    assert.equal(h1Count(html), 1, `${label} must contain exactly one <h1>`);
  }

  const home = read('docs/index.html');
  const homeMeta = meta(home, 'index.html');
  assert.ok(homeMeta.title.length < 70, `Homepage title is ${homeMeta.title.length} characters`);
  assert.ok(homeMeta.description.length >= 100 && homeMeta.description.length <= 160,
    `Homepage description is ${homeMeta.description.length} characters`);
  assert.match(home, /including/);
  assert.doesNotMatch(`${homeMeta.title}\n${homeMeta.description}`, forbidden);
  assert.match(home, /<h1 class="sr">Awesome Astra Games/);
  assertDecorativeAlts(home, 'index.html');

  const genres = [...new Set(games.map(game => game.genre))];
  const id = (s) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  for (const genreName of genres) {
    const slug = id(genreName);
    const html = read(`docs/genre/${slug}/index.html`);
    const genreMeta = meta(html, `genre/${slug}`);
    assert.ok(genreMeta.title.length < 70, `${slug} title is ${genreMeta.title.length} characters`);
    assert.ok(genreMeta.description.length >= 100 && genreMeta.description.length <= 160,
      `${slug} description is ${genreMeta.description.length} characters`);
    assert.match(genreMeta.description, /including/);
    assert.doesNotMatch(`${genreMeta.title}\n${genreMeta.description}`, forbidden);
    assert.doesNotMatch(html, /<h1 class="sr">/);
    assert.match(html, /<div class="genre-intro"><h1>/);
    assertDecorativeAlts(html, slug);
  }
});

test('the IndexNow key file is published and kept by the bot commit', () => {
  const keyFiles = readdirSync(file('docs')).filter(name => /^[0-9a-f]{32}\.txt$/.test(name));
  assert.deepEqual(keyFiles, [`${INDEXNOW_KEY}.txt`]);
  assert.match(INDEXNOW_KEY, /^[0-9a-f]{32}$/);
  assert.equal(read(`docs/${INDEXNOW_KEY}.txt`), INDEXNOW_KEY);
  const workflow = read('.github/workflows/refresh-rankings.yml').replaceAll(/\\\n\s*/g, ' ');
  assert.match(workflow, new RegExp(`git add [^\\n]*docs/${INDEXNOW_KEY}\\.txt\\b`));
  assert.ok(!read('docs/_headers').includes(INDEXNOW_KEY));
  assert.ok(!read('docs/sitemap.xml').includes(INDEXNOW_KEY));
});

test('public labels require evidence for this release, with the original URLs and rankings intact', () => {
  const evidence = json('data/claims.json');
  for (const entry of raw) {
    const game = published.get(entry.slug);
    const source = evidence.modelSources[entry.model]?.[entry.slug];
    assert.equal(game.modelVerified, source === entry.source || source === entry.url, entry.slug);
    assert.equal(game.model, game.modelVerified ? entry.model : 'Version unverified');
    assert.equal(game.url, entry.url);
    assert.equal(game.title, entry.title);
    assert.equal(game.schemaType, evidence.listings[entry.slug]?.schemaType || 'VideoGame');
    assert.equal(displayGame({ ...entry, source: 'https://example.org', url: 'https://example.com' }).modelVerified, false);
  }
  const speedboard = published.get('speedboard');
  assert.equal(speedboard.url, 'https://ashishgogna.itch.io/speedboard');
  assert.equal(speedboard.model, 'GPT-6.3 Astra');
  assert.deepEqual(info.speedboard.inputs, ['Keyboard']);
  assert.equal(speedboard.image, 'previews/speedboard.webp');
  assert.equal(sources.speedboard.kind, 'gameplay');
  assert.equal(sources.speedboard.source, speedboard.url);
  assert.equal(new URL(sources.speedboard.asset).hostname, 'img.itch.zone');
  assert.equal(published.get('still').launchLabel, 'View download');
  assert.match(published.get('still').accessNote, /Windows/);
  assert.match(published.get('rink-life').accessNote, /account/);
  assert.doesNotMatch(read('README.md'), /Zero%20Install|\d+ (?:free|playable browser games)/i);
  const initial = rankGames(raw, json('data/curation.json'), snapshot);
  for (const key of ['featured', 'popular', 'leaders', 'spotlight']) {
    assert.deepEqual(slugs(ranking[key]), slugs(initial[key]));
  }
  assert.deepEqual(ranking.rotations, initial.rotations);
});
