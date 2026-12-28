// Generate the Markdown directory and crawlable static site from one catalogue.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, unlinkSync, rmdirSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { icon, sprite } from './icons.mjs';
import { gamepad } from './brand.mjs';
import { cinema } from './cinema.mjs';
import { rankGames } from './ranking.mjs';
import { press } from './press.mjs';
import { cloud } from './cloud.mjs';
import { gamePreview } from './preview.mjs';
import { genreMenu } from './genre-menu.mjs';
import { licenses } from './licenses.mjs';
import { displayGame } from './facts.mjs';
import { genreMetadata, renderContactPage, renderGamePage, renderNotFoundPage, renderPlayPage } from './pages.mjs';
import { publicContacts } from './contacts.mjs';
import { INDEXNOW_KEY, INDEXNOW_KEY_FILE, genreSlug } from './indexnow.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const docs = (file) => path.join(root, 'docs', file);
const SITE = `https://${readFileSync(docs('CNAME'), 'utf8').trim()}/`;
// GitHub Actions provides owner/repo. Local builds can opt in once the repo is public.
const repo = process.env.GITHUB_REPOSITORY || '';
if (repo && !/^[\w.-]+\/[\w.-]+$/.test(repo)) throw Error('Expected GITHUB_REPOSITORY=owner/repository');
const REPO = repo && `https://github.com/${repo}`;
const ADD = REPO && `${REPO}/issues/new?template=add-game.yml`;
const contacts = publicContacts();

const sourceLabels = {
  'maker post': 'Creator post',
  'game page': 'Game page',
  'YC Astra Games listing': 'YC listing',
};
const categories = {
  'Action': ['Action', 'action'],
  'Adventure & RPG': ['Adventure', 'adventure'],
  'Racing & Driving': ['Racing', 'racing'],
  'Arcade & Casual': ['Arcade', 'arcade'],
  'Simulation': ['Simulation', 'simulation'],
  'Puzzle & Board': ['Puzzle', 'puzzle'],
  'Shooter': ['Shooter', 'shooter'],
  'Sports': ['Sports', 'sports'],
  'Exploration': ['Exploration', 'exploration'],
  'Flight & Space': ['Flight', 'flight'],
  'Horror': ['Horror', 'horror'],
  'Strategy': ['Strategy', 'strategy'],
};
const dataFile = path.join(root, 'data/games.json');
const games = JSON.parse(readFileSync(dataFile, 'utf8')).map(displayGame);

const slugs = new Set();
const urls = new Set();
for (const g of games) {
  const fail = (why) => { throw Error(`${g.slug}: ${why}`); };
  for (const field of ['title', 'slug', 'description', 'model', 'genre', 'url', 'source', 'checked']) {
    if (!g[field]?.trim()) fail(`Missing ${field}`);
  }
  if (!/^[a-z0-9-]+$/.test(g.slug) || slugs.has(g.slug)) fail('Invalid or duplicate slug');
  slugs.add(g.slug);
  for (const link of [g.url, g.source, g.maker_url].filter(Boolean)) {
    if (!['http:', 'https:'].includes(new URL(link).protocol)) fail(`Invalid link ${link}`);
  }
  const url = new URL(g.url).href.replace(/\/$/, '');
  if (urls.has(url)) fail(`Duplicate play URL ${url}`);
  urls.add(url);
  if (!Object.hasOwn(sourceLabels, g.source_type)) fail('Unknown source type');
  if (new Date(g.checked).toISOString().slice(0, 10) !== g.checked) fail('Invalid check date');
  if (g.image && (!/^shots\/[a-z0-9-]+\.webp$/.test(g.image) || !existsSync(docs(g.image)))) {
    fail(`Invalid or missing screenshot ${g.image}`);
  }
}

const checked = games.map((g) => g.checked).sort().pop();
const checkedLong = new Date(checked).toLocaleDateString('en-GB', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
});
const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const id = genreSlug;
const ghAnchor = (s) => s.toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-');
const asset = (file, bytes = readFileSync(docs(file))) => `${file}?v=${createHash('sha256').update(bytes).digest('hex').slice(0, 8)}`;
const playInfo = JSON.parse(readFileSync(path.join(root, 'data/play-info.json'), 'utf8'));
const references = JSON.parse(readFileSync(path.join(root, 'data/cinema-art.json'), 'utf8')).games;
const imageLabels = { game: 'Game screen', promo: 'Promotional art', gameplay: 'Game screenshot', preview: 'Video still' };
const inputTypes = ['Touch', 'Keyboard', 'Mouse', 'Gamepad', 'Mobile'];
const previews = new Map();
for (const [slug, ref] of Object.entries(references)) {
  if (!slugs.has(slug) || !Object.hasOwn(imageLabels, ref.kind) || !ref.source) {
    throw Error(`Invalid image credit for ${slug}`);
  }
  for (const link of [ref.source, ref.asset].filter(Boolean)) {
    if (!['https:', 'http:'].includes(new URL(link).protocol)) throw Error(`Invalid image source for ${slug}`);
  }
}
for (const slug of Object.keys(playInfo)) {
  if (!slugs.has(slug)) throw Error(`Unlisted game in play-info: ${slug}`);
  const { inputs, evidence, useReference } = playInfo[slug];
  if (useReference && !Object.hasOwn(references, slug)) {
    throw Error(`Missing preview source for ${slug}`);
  }
  if (inputs && (!evidence?.trim() || !inputs.length || inputs.some((value) => !inputTypes.includes(value)))) {
    throw Error(`Check control evidence for ${slug}`);
  }
}
// Sharing metadata uses the original WebP dimensions, independent of the CSS crop.
function previewImage(file, label) {
  const bytes = readFileSync(docs(file));
  const chunk = bytes.toString('ascii', 12, 16);
  const src = asset(file, bytes);
  if (chunk === 'VP8X') {
    return { src, label, width: 1 + bytes.readUIntLE(24, 3), height: 1 + bytes.readUIntLE(27, 3) };
  }
  if (chunk === 'VP8 ') {
    return { src, label, width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
  }
  if (chunk === 'VP8L') {
    const size = bytes.readUInt32LE(21);
    return { src, label, width: 1 + (size & 0x3fff), height: 1 + ((size >>> 14) & 0x3fff) };
  }
  throw Error('Unsupported WebP preview: ' + file);
}
// The library and detail view share the same original preview image.
for (const g of games) {
  const ref = references[g.slug];
  if (playInfo[g.slug]?.textOnly) {
    // Files in docs/ are published even when no page links to them.
    const hasFile = ['shots', 'previews', 'panoramas'].some(dir => existsSync(docs(`${dir}/${g.slug}.webp`)));
    if (g.image || ref || hasFile) throw Error(`Remove artwork for text-only listing: ${g.slug}`);
    continue;
  }
  if (playInfo[g.slug]?.useReference) {
    const file = `previews/${g.slug}.webp`;
    previews.set(g.slug, previewImage(file, imageLabels[ref.kind]));
  } else if (g.image) previews.set(g.slug, previewImage(g.image, 'Game screenshot'));
}
// A panorama is optional. Keep the screenshot available for cards and error recovery.
const covers = new Map();
for (const { slug } of games) {
  const file = `panoramas/${slug}.webp`;
  if (existsSync(docs(file))) covers.set(slug, asset(file));
}
const selection = JSON.parse(readFileSync(path.join(root, 'data/curation.json'), 'utf8'));
const snapshot = JSON.parse(readFileSync(path.join(root, 'data/engagement.json'), 'utf8'));
const { featured, leaders, rotations, popular, spotlight, signals, reviewed } = rankGames(games, selection, snapshot);
const popularity = new Map(popular.map((game, i) => [game, i]));
const daily = rotations.map(row => row.map(slug => featured.findIndex(g => g.slug === slug)));
const genres = [...new Set(games.map((g) => g.genre))]
  .map((name) => ({ name, items: featured.filter((g) => g.genre === name) }))
  .sort((a, b) => b.items.length - a.items.length);
const models = [...new Set(games.map(g => g.model))].sort((a, b) =>
  Number(a === 'Version unverified') - Number(b === 'Version unverified') || b.localeCompare(a, 'en'));
const sentence = (s) => s.charAt(0) + s.slice(1).toLowerCase().replace(/\brpg\b/, 'RPG');
const withImage = games.filter((g) => g.image).length;
const mdLine = (g) => {
  const maker = g.maker ? `By ${g.maker_url ? `[${g.maker}](${g.maker_url})` : g.maker}, ` : '';
  const desc = g.description.replace(/\.$/, '');
  return `- [${g.title}](${g.url}) - ${desc}. ${g.accessNote ? g.accessNote + ' ' : ''}${maker}${g.model} ([${g.source_type}](${g.source})).`;
};
const topFeatured = featured.filter(g => previews.has(g.slug)).slice(0, 8);
const featuredCell = (g) => {
  const maker = g.maker ? (g.maker_url ? `<a href="${esc(g.maker_url)}">${esc(g.maker)}</a>` : esc(g.maker)) : 'Community';
  const genreLabel = (categories[g.genre] ?? [g.genre])[0];
  return `<td width="50%" valign="top"><a href="${esc(g.url)}"><img src="docs/${esc(previews.get(g.slug).src.split('?')[0])}" alt="${esc(g.title)}" width="100%"></a><br><strong><a href="${esc(g.url)}">${esc(g.title)}</a></strong><br><sub>${esc(genreLabel)} · ${maker}</sub></td>`;
};
const themeCell = ({ name, label }) =>
  `<td width="50%" align="center"><a href="${SITE}?theme=${name}"><img src=".github/previews/${name}-preview.webp" alt="${label} theme" width="100%"></a><br><strong>${label}</strong></td>`;
function tableRows(items, columns, cell) {
  const rows = [];
  for (let i = 0; i < items.length; i += columns) {
    rows.push(`<tr>\n${items.slice(i, i + columns).map(cell).join('\n')}\n</tr>`);
  }
  return rows.join('\n');
}

// The first checkout already ships a README. The site still uses preview mode without REPO.
const issueUrl = form => `${REPO || 'https://github.com/aigameshq/awesome-astra-games'}/issues/new?template=${form}.yml`;
const genreCell = ({ name, items }) =>
  `<td width="50%"><a href="#${ghAnchor(sentence(name))}">${esc(sentence(name))}</a> · ${items.length}</td>`;
const genreSection = ({ name, items }) => `## ${sentence(name)}

${items.map(mdLine).join('\n')}

[↑ Back to genres](#contents) · [View ${sentence(name)} in the gallery](${SITE}genre/${id(name)}/)`;

const readme = () => `<div align="center">

# <a href="${SITE}"><img src=".github/previews/cinema-banner.jpg" alt="Awesome Astra Games" width="100%"></a>

[![Awesome](https://awesome.re/badge.svg)](https://awesome.re)
![Games and demos](https://img.shields.io/badge/Games%20and%20demos-${games.length}-6366f1?style=flat-square)
![Genres](https://img.shields.io/badge/Genres-${genres.length}-10b981?style=flat-square)
![Game previews](https://img.shields.io/badge/Game%20previews-${previews.size}-f59e0b?style=flat-square)
[![Code license MIT](https://img.shields.io/badge/Code-MIT-2563eb?style=flat-square)](LICENSE)
[![Catalogue license CC BY 4.0](https://img.shields.io/badge/Catalogue-CC%20BY%204.0-047857?style=flat-square)](LICENSE-CONTENT.md)

**Explore ${games.length} AI browser games, 3D WebGL demos and vibe-coded projects across ${genres.length} genres from the Astra community, including games made with OpenAI’s [GPT-6.3 Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra) and [GPT-6 Astra](https://developers.openai.com/api/docs/models/gpt-6-astra).**

Check the game details for platform requirements. Some projects need an account or a download.

[**Open the gallery →**](${SITE}) · [Browse by genre](#contents) · [Gallery themes](#gallery-themes) · [Submit a game](${issueUrl('add-game')}) · [Contact](#contact)

</div>

## Featured games

Select a game to visit the creator’s site. [How we pick games](CURATION.md)

<table>
${tableRows(topFeatured.slice(0, 4), 2, featuredCell)}
</table>

<details>
<summary>More featured games</summary>

<table>
${tableRows(topFeatured.slice(4), 2, featuredCell)}
</table>

</details>

## Gallery themes

Choose a preview to open the gallery in that theme. You can switch themes without losing your search, filters or favorites.

<table>
${tableRows(layouts, 2, themeCell)}
</table>

- **Discover games.** Cinema opens with a rotating selection from [${covers.size} panoramas](ARTWORK.md#cinema-panoramas). Pick a genre or use **Shuffle** to explore your filtered results.
- **Find a match.** Filter by controls for [${Object.values(playInfo).filter(entry => entry.inputs).length} games with documented inputs](data/play-info.json). Sort by **Popular** to compare [public activity on X and YC](CURATION.md).
- **Keep a shortlist.** Select the heart to save a game in **My Favorites** on this browser. Star this repository on GitHub to find the directory again.

## Contents

<table>
${tableRows(genres, 2, genreCell)}
</table>

[Submit a game](#submit-a-game) · [Contact](#contact) · [Licensing](#licensing) · [Sources and maintenance](#sources-and-maintenance)

${genres.map(genreSection).join('\n\n')}

## Submit a game

[Suggest a game](${issueUrl('add-game')}) with a play link and a creator post or YC Astra Games listing. No images are required. You can also [submit by email](#contact).

Found a broken link or an incorrect listing? [Report a problem](${issueUrl('report-problem')}) or see [how to contribute](CONTRIBUTING.md) for code and catalogue changes.

## Contact

${Object.values(contacts).map(({ title, email }) => `- **${title}** · [${email}](mailto:${email})`).join('\n')}

GitHub issues are public. For private requests, [contact us by email](${SITE}contact/). Include the relevant game or page link.

## Licensing

- **Code** · The website code, build scripts, tests and project workflows use the [MIT License](LICENSE).
- **Catalogue** · We license our [original catalogue content](LICENSE-CONTENT.md) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). When sharing or adapting the catalogue, retain the [source credits and modification history](THIRD-PARTY-NOTICES.md#catalogue-sources). See the [suggested attribution](LICENSE-CONTENT.md#suggested-attribution).
- **Separate rights** · Games, screenshots, AI-extended panoramas, illustrations and branding are outside these licenses. Fonts and third-party icons retain their own licenses. See [third-party notices and brand use](THIRD-PARTY-NOTICES.md) for credits and removal requests.
- **Corrections and removal** · Open a game's preview and choose **Image credits & removal** to see its sources. [Request a correction or removal](${issueUrl('image-rights')}) or [contact us privately](#contact).

## Sources and maintenance

The latest link check was on **${checked}**. Each entry links to a creator post, a YC listing or the game's own page. Model versions reflect published claims. Entries without a confirmed version are marked “Version unverified”. See [catalogue checks](CURATION.md#catalogue-checks) for what we verified and [artwork credits](ARTWORK.md) for image sources and font licenses.

### Local preview & build

From the repository root, use Node.js 24 and npm. The build uses the saved ranking snapshot and needs no npm dependencies. The preview server requires Python 3.

\`\`\`sh
npm run build
npm test
npm run preview
\`\`\`

Open [the local gallery](http://127.0.0.1:5176/). The build regenerates this README and the static site in [docs](docs). See [Contributing](CONTRIBUTING.md) before editing a listing or adding artwork.

The [daily workflow](.github/workflows/refresh-rankings.yml) refreshes X and YC activity and publishes to Cloudflare Pages when configured. See [setup and local checks](CURATION.md#daily-updates). The canonical URL comes from [docs/CNAME](docs/CNAME).

GitHub Actions supplies \`GITHUB_REPOSITORY\` for repository links. For a fork, set it to \`owner/repo\` before building and enable Issues. Without it, README forms point to the official repository. The local gallery shows a Star preview and hides unconfigured repository links on public hosts.

Favorites, theme choices and GitHub reminder preferences stay in your browser. Select **Don’t ask again** to turn off reminders.
`;

const external = 'target="_blank" rel="noopener"';
const category = (name) => categories[name] ?? [name, 'grid'];
const card = (g, index, genreEntry = false) => {
  const [genre, symbol] = category(g.genre);
  const title = esc(g.title);
  const cover = covers.has(g.slug) ? ` data-cover="${covers.get(g.slug)}"` : '';
  const preview = previews.get(g.slug);
  const signal = signals.get(g.source);
  const stats = signal ? ` data-network="${signal.network}" data-likes="${signal.likes}" data-observed="${signal.retrievedAt.slice(0, 10)}"` +
    (signal.views === undefined ? '' : ` data-views="${signal.views}"`) : '';
  const devices = playInfo[g.slug]?.inputs || [];
  const inputs = devices.join(', ');
  const controls = devices.map(type => icon(type === 'Gamepad' ? 'controls' : type.toLowerCase())).join('');
  const sourceHost = new URL(g.source).hostname;
  const sourceName = g.source_type === 'maker post' && sourceHost === 'x.com' ? 'X post' : sourceLabels[g.source_type];
  const sourceExternal = sourceHost === 'x.com' ? 'target="_blank" rel="noopener ugc"' : external;
  const shot = preview
    ? `<img src="${esc(preview.src)}" width="${preview.width}" height="${preview.height}" loading="lazy" decoding="async" alt="${title} – ${esc(preview.label)}">`
    : `<span class="cover">${icon(symbol)}${title}</span>`;
  const maker = g.maker_url ? `<a href="${esc(g.maker_url)}" ${external}>${esc(g.maker)}</a>` : esc(g.maker);
  const source = preview ? ` data-preview-label="${preview.label}"` : '';
  return `<article class="game ${symbol}" data-slug="${g.slug}" data-order="${index}" data-destination="${esc(g.url)}"${g.accessNote ? ` data-access="${esc(g.accessNote)}"` : ''}${g.launchLabel !== 'Play now' ? ` data-action="${esc(g.launchLabel)}"` : ''} data-genre="${esc(g.genre)}" data-model="${esc(g.model)}" data-inputs="${inputs}" data-popularity="${popularity.get(g)}"${reviewed.has(g.slug) ? ' data-shortlist' : ''}${stats}${source}${cover}>
<a class="launch" href="game/${g.slug}/" aria-label="Preview ${title}" aria-haspopup="dialog">
<span class="shot">${shot}<span class="play">${icon('inspect')}<span>Preview</span></span></span>
<h3>${title}</h3>
</a>
<button class="save interactive" type="button" aria-label="Favorite ${title}" aria-pressed="false">${icon('heart')}</button>
<div class="details">
<p class="credit">${maker ? `By ${maker}` : 'Creator unlisted'}</p>
<p class="desc">${esc(g.description)}</p>
<div class="meta"><span class="tag">${esc(genre)}</span>${inputs ? `<span class="control-label" title="${inputs}">${controls}<span>${inputs}</span></span>` : ''}<span class="card-model">${esc(g.model)}</span>
<a href="${esc(g.source)}" ${sourceExternal} aria-label="${sourceName} for ${title}" title="${sourceLabels[g.source_type]}">${sourceName} ${icon('arrow')}</a></div>${genreEntry ? `
<noscript><a class="primary" href="play/${g.slug}/" target="_blank" rel="nofollow noopener">${esc(g.launchLabel)}</a></noscript>` : ''}
</div>
</article>`;
};
const cards = new Map(featured.map((game, index) => [game, card(game, index)]));
const genreMeta = new Map(genres.map(genreObj => [genreObj.name, genreMetadata({ genreObj, SITE, id })]));
const chips = [...genres].sort((a, b) => Object.keys(categories).indexOf(a.name) - Object.keys(categories).indexOf(b.name))
  .map(({ name }) => {
    const [label, symbol] = category(name);
    return `<button type="button" class="chip" data-genre="${esc(name)}" data-anchor="${id(name)}" data-title="${esc(genreMeta.get(name).title)}" aria-label="${esc(name)}" aria-pressed="false">${icon(symbol)}${esc(label)}</button>`;
  }).join('\n');

const title = `Awesome Astra Games: ${games.length} AI Browser Games (GPT-6.3 & GPT-6 Astra)`;
const description = `Explore ${games.length} AI browser games, 3D WebGL demos, and vibe-coded projects, including GPT-6.3 and GPT-6 Astra games. Browse screenshots, controls, and X/YC picks.`;
const nav = `<nav aria-label="Main">
<a href="#games" id="explore" aria-current="page">Explore</a>
<a href="#favorites" class="interactive" id="saved">${icon('heart')}Favorites<span id="saved-count"></span></a>
<a href="#about">About</a>
</nav>`;
const search = `<label class="search interactive">${icon('search')}<input type="search" id="q" placeholder="Search games or creators" aria-label="Search games or creators" autocomplete="off" aria-keyshortcuts="/"><kbd>/</kbd></label>`;
const surprise = `<button type="button" class="primary interactive" id="surprise" title="Preview a random game" aria-haspopup="dialog">${icon('dice')}Surprise me</button>`;
const rail = `<div class="rail interactive">
<div class="chips" role="group" aria-label="Filter by genre">
<button type="button" class="chip" data-genre="" aria-pressed="true">${icon('grid')}All games</button>
${chips}
</div>
</div>`;
const githubMark = `<img class="github-mark" src="${asset('icons/mark-github.svg')}" width="19" height="19" alt="">`;
const starContent = `${githubMark}<span class="star-label">Star</span>${icon('star')}
  <span class="star-tip" id="star-tip"><strong>Star this collection on GitHub</strong>
    <span>${repo ? esc(repo) : 'Local preview. The repository link will be available after publishing.'}</span>
  </span>`;
const star = REPO
  ? `<a class="repo-star" href="${REPO}" ${external} aria-label="Star Awesome Astra Games on GitHub (opens in a new tab)" aria-describedby="star-tip">${starContent}</a>`
  : `<button class="repo-star" type="button" data-local-preview hidden aria-label="Star on GitHub (local preview)" aria-describedby="star-tip" aria-controls="star-tip" aria-expanded="false">${starContent}</button>`;
const repositoryLink = REPO
  ? `<a class="repo-link" href="${REPO}" ${external}>${githubMark}<span>${esc(repo)}</span>${icon('arrow')}</a><a href="${ADD}" ${external}>Add a game</a>`
  : `<span class="repo-link" data-local-preview hidden>${githubMark}GitHub · Local preview</span>`;
const inviteLabel = `${githubMark}Star on GitHub ${icon('arrow')}`;
const starInvite = `<section id="star-invite" aria-labelledby="invite-title" hidden>
  <div class="invite-message">
    ${icon('star')}
    <h2 id="invite-title">Welcome to Awesome Astra Games</h2>
  </div>
  <p id="invite-copy" aria-live="polite">Star this collection to revisit all ${games.length} games.</p>
  <div class="invite-actions">
    ${REPO
      ? `<a id="invite-action" href="${REPO}" ${external} aria-label="Star on GitHub (opens in a new tab)">${inviteLabel}</a>`
      : `<button id="invite-action" type="button">${inviteLabel}</button>`}
    <button id="invite-never" type="button">Don’t ask again</button>
  </div>
  <button id="invite-close" type="button" aria-label="Dismiss GitHub invitation">${icon('close')}</button>
</section>`;
const orderedGenres = [...genres].sort((a, b) => Object.keys(categories).indexOf(a.name) - Object.keys(categories).indexOf(b.name));
const footer = `<footer id="about">
<div class="wrap">
<div class="info">
<div><h2>About the collection</h2>
<p>Awesome Astra Games is an independent directory of AI-generated browser games, 3D WebGL and Three.js demos, and vibe-coded projects from the Astra community, including playable online games made with OpenAI’s GPT-6.3 Astra and GPT-6 Astra (ChatGPT). Model labels reflect published claims, and some projects require an account or a download. Cinema uses AI to extend screenshots, video frames and promotional artwork; details may differ from gameplay. Favorites and theme preferences stay in this browser. Latest link check on ${checkedLong}.</p></div>
<div><h3>How games are listed</h3>
<p>Featured blends our selections with public activity and rotates one game per genre daily. Popular compares X post views and likes or YC listing likes within each platform. Open a preview for the figures and date. These counts measure attention to posts and listings.</p></div>
<div><h3>Game credits</h3>
<p>Open a game preview to find its source and creator, when known. Choose <strong>Image credits &amp; removal</strong> to check an image source, correct a credit or request removal.</p></div>
</div>
<nav class="genre-directory" aria-label="Browse games by genre">
<h3>Browse by genre</h3>
<div class="genre-links">${orderedGenres.map((s) => `<a href="genre/${id(s.name)}/">${esc(s.name)} (${s.items.length})</a>`).join('')}</div>
</nav>
<div class="foot">${repositoryLink}<a href="contact/">Contact</a><a href="licenses.html">Licenses &amp; credits</a><a href="licenses.html#removal">Request removal</a><a href="#top">Back to top ${icon('up')}</a></div>
</div>
</footer>`;
// Home slides are rendered at build time. Genre recommendations bind the same controls at runtime.
const playExternal = 'target="_blank" rel="nofollow noopener"';
function spotlightActions(game) {
  const link = game ? `href="play/${esc(game.slug)}/" aria-label="${esc(game.launchLabel)} — ${esc(game.title)} in a new tab"` : '';
  const save = game ? `data-bookmark="${esc(game.slug)}" aria-label="Favorite ${esc(game.title)}"` : '';
  return `<div class="spotlight-actions ${game ? 'feature-links' : 'pick-actions'}">
    <a class="primary ${game ? 'feature-play' : 'pick-play'}" ${link} ${playExternal}>${icon('play')}<span>${esc(game?.launchLabel || 'Play now')}</span></a>
    <button class="${game ? 'feature-save interactive' : 'pick-save'}" type="button" aria-pressed="false" ${save}>${icon('heart')}<span>Favorite</span></button>
    <button class="shuffle interactive" ${game ? '' : 'id="next-pick"'} type="button" aria-label="Shuffle to another game">${icon('shuffle')}Shuffle</button>
  </div>`;
}
// Bing counts markup inside <template>, so ship inert layouts as text/template scripts.
const inertMarkup = (html) => html.replaceAll('<', '\\u003c');
const genrePick = `<script type="text/template" id="genre-template">${inertMarkup(`
<section id="genre-pick" aria-labelledby="genre-title">
  <div class="pick-layout wrap">
    <div class="pick-copy">
      <div class="spotlight-text">
        <div aria-live="polite" aria-atomic="true">
          <p class="pick-label"><span class="pick-genre"></span><span class="pick-kind">Random pick</span></p>
          <h1 id="genre-title"></h1>
        </div>
        <p class="pick-description"></p>
      </div>
      ${spotlightActions()}
    </div>
    <button type="button" class="pick-art" aria-haspopup="dialog"><span class="preview-label">${icon('inspect')}Preview</span></button>
  </div>
</section>
`)}</script>`;
// Keep a genre's full list and direct detail links available without JavaScript.
// The rest of the library stays inert until search, filters and navigation are ready.
const library = (items, sidebar, meta) => `<section id="games" tabindex="-1" class="wrap library" aria-labelledby="heading">
${meta ? `<div class="genre-intro"><h1>${esc(meta.heading)}</h1><p>${esc(meta.intro)}</p></div>` : ''}
<div class="toolbar">
<h2 id="heading"><span id="section-title">Game library</span> <span id="count">${items.length}</span></h2>
<div class="filters interactive">
<label class="select">${icon('layers')}
<select id="model" autocomplete="off" aria-label="Filter by model">
<option value="">All models</option>
${models.map((m) => `<option>${esc(m)}</option>`).join('\n')}
</select>${icon('down')}</label>
<label class="select">${icon('controls')}<select id="inputs" autocomplete="off" aria-label="Filter by controls">
<option value="">Controls</option>
<optgroup label="Documented support">
${inputTypes.filter((type) => Object.values(playInfo).some((entry) => entry.inputs?.includes(type))).map((type) => `<option>${type}</option>`).join('\n')}
</optgroup>
</select>${icon('down')}</label>
<label class="select">${icon('sort')}<select id="sort" autocomplete="off" aria-label="Sort games">
<option value="featured">Featured</option>
<option value="popular">Popular</option>
<option value="random">Random</option>
<option value="az">Title A–Z</option>
<option value="za">Title Z–A</option>
</select>${icon('down')}</label>
<div class="views" role="group" aria-label="View">
<button type="button" aria-label="Grid view" title="Grid view" aria-pressed="true" data-view="grid">${icon('grid')}</button>
<button type="button" aria-label="List view" title="List view" aria-pressed="false" data-view="list">${icon('list')}</button>
</div>
</div>
</div>
${sidebar ? '' : rail}
<div class="feedback" hidden><span id="summary"></span><button class="reset" type="button">Clear filters</button><button id="show-pick" type="button" hidden>${icon('up')}View pick</button></div>
<p id="status" class="sr" role="status"></p>
<div id="catalog" class="catalog" data-title="${esc(title)}" data-leaders="${leaders.length}" data-daily="${JSON.stringify(daily)}">
${items.map(game => meta ? card(game, featured.indexOf(game), true) : cards.get(game)).join('\n')}
</div>
<div class="empty" hidden>
${icon('search')}<h3></h3><p></p>
<button class="primary" type="button" id="search-all" hidden></button>
<button class="reset primary" type="button">Clear filters</button>
</div>
<div class="pagination" hidden><button type="button" id="more">Show more games ${icon('down')}</button> <span id="progress"></span></div>
</section>`;

const pixel = ({ brand, controls, nav, search, surprise, switcher, star }) => `<header class="mast">
<div class="wrap bar">
${brand}
${nav}
${search}
${switcher}
${star}
</div>
</header>
<main>
<section class="hero" aria-labelledby="hero-title">
<picture>
<source media="(max-width: 590px)" srcset="${asset('horizon-mobile.webp')}">
<img class="landscape" src="${asset('horizon.webp')}" fetchpriority="high" width="2172" height="724" alt="">
</picture>
<div class="wrap intro">
<h1 id="hero-title">Awesome <span>Astra Games</span></h1>
<p>Discover <strong>${games.length} games and demos</strong> from the Astra community.</p>
${surprise}
</div>
</section>
${controls}
</main>`;

// Every entry point includes one complete, crawlable catalogue. The other
// layouts only need a header and cover with slots for the live controls.
const layouts = [
  { name: 'cinema', label: 'Cinema', render: cinema, scheme: 'dark', font: 'fonts/barlow-condensed.woff2' },
  { name: 'pixel', label: 'Pixel', render: pixel, scheme: 'dark', font: 'fonts/jersey-10.woff2' },
  { name: 'press', label: 'Press', render: press, scheme: 'light', font: 'styles/press/anton.woff2' },
  { name: 'cloud', label: 'Cloud', render: cloud, scheme: 'light', font: 'fonts/fredoka.woff2' },
];
// The navigation and browser tab share the same cache-versioned SVG.
const logos = Object.fromEntries(layouts.map(({ name }) => {
  const file = name === 'pixel' ? 'favicon.svg' : `icons/gamepad-${name}.svg`;
  writeFileSync(docs(file), gamepad(name));
  return [name, asset(file)];
}));
const brand = (name, home = false) => `<a class="brand" href="${home ? (name === 'cinema' ? './' : `./?theme=${name}`) : `${name}.html`}" aria-label="Awesome Astra Games home">
  <img class="brand-mark" src="${logos[name]}" width="48" height="45" alt="">
  <span class="wordmark"><span>Awesome</span> Astra <b>Games</b></span>
</a>`;
const jsonLd = value => `<script type="application/ld+json">${JSON.stringify(value).replaceAll('<', '\\u003c')}</script>`;
const homeSchema = jsonLd({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      name: 'Awesome Astra Games',
      url: SITE,
      description,
    },
    {
      '@type': 'CollectionPage',
      name: title,
      url: SITE,
      description,
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: games.length,
        itemListElement: leaders.map((g, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: g.title,
          url: `${SITE}game/${g.slug}/`,
        })),
      },
    },
  ],
});
const switcher = (active) => `<div class="theme-switcher interactive">
<button id="theme-toggle" type="button" aria-label="Choose theme" aria-expanded="false" aria-controls="theme-panel" title="Choose theme">${icon('palette')}<span>Theme</span>${icon('down')}</button>
<div id="theme-panel" role="group" aria-labelledby="theme-title" hidden>
<div class="theme-head"><h2 id="theme-title">Choose a theme</h2><button type="button" id="theme-close" aria-label="Close theme picker">${icon('close')}</button></div>
<div class="theme-options">
${layouts.map(({ name, label }) => `<button type="button" data-theme-choice="${name}" aria-pressed="${active === name}">
<img src="${asset('styles/' + name + '-preview.webp')}" width="384" height="216" alt="" loading="lazy">
<span>${label}${icon('check')}</span>
</button>`).join('\n')}
</div>
</div>
</div>`;

function page(layout, primary = false, genre = null) {
  const meta = genre && genreMeta.get(genre.name);
  const pageTitle = meta?.title ?? title;
  const pageDescription = meta?.description ?? description;
  const canonical = meta?.canonical ?? SITE;
  const { name, scheme, font } = layout;
  const parts = { nav, search, surprise, switcher: switcher(name), star, controls: library(genre?.items ?? featured, name === 'cloud', meta) };
  const slots = Object.fromEntries(Object.keys(parts).map((key) => [key, `<template data-slot="${key}"></template>`]));
  const shell = ({ name, render }, active) => render({
    games, genres, covers, spotlight, esc, icon, asset, external, spotlightActions, brand: brand(name, primary), rail: active ? rail : '', genre, ...(active ? parts : slots),
  });
  const templates = layouts.map((option) =>
    `<script type="text/template" id="layout-${option.name}" data-scheme="${option.scheme}">${inertMarkup(option === layout ? '' : shell(option, false))}</script>`
  ).join('\n');
  const html = `<!doctype html>
<html lang="en" data-theme="${name}"${primary ? ` data-home data-root="${genre ? '../../' : './'}"${genre ? ' class="in-genre"' : ''}` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="${scheme}">${primary ? '' : '\n<meta name="robots" content="noindex">'}
<title>${esc(pageTitle)}</title>
<meta name="description" content="${esc(pageDescription)}">
<link rel="canonical" href="${canonical}">
<meta property="og:site_name" content="Awesome Astra Games">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(pageTitle)}">
<meta property="og:description" content="${esc(pageDescription)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${SITE}og-cover.jpg?v=2">
<meta property="og:image:width" content="1280">
<meta property="og:image:height" content="640">
<meta property="og:image:alt" content="Awesome Astra Games – ${games.length} AI browser games and 3D demos">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(pageTitle)}">
<meta name="twitter:description" content="${esc(pageDescription)}">
<meta name="twitter:image" content="${SITE}og-cover.jpg?v=2">
<link rel="icon" href="${logos[name]}" type="image/svg+xml">${primary ? `\n<script>(()=>{try{const t=new URLSearchParams(location.search).get('theme')||localStorage.getItem('astra:theme');if(t&&t!=='cinema'&&['pixel','press','cloud'].includes(t)){const root=document.documentElement;root.dataset.pendingTheme=t;setTimeout(()=>delete root.dataset.pendingTheme,600)}}catch{}})();</script>` : ''}
<link rel="preload" as="font" href="${font}" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${asset('style.css')}">
${layouts.filter((layout) => layout.name !== 'pixel').map(({ name: key }) =>
  `<link rel="stylesheet" data-style="${key}" href="${asset('styles/' + key + '.css')}" media="${key === name ? 'all' : 'not all'}">`
).join('\n')}
<link rel="stylesheet" href="${asset('styles/themes.css')}">
<link rel="stylesheet" href="${asset('styles/genre-pick.css')}">
<link rel="stylesheet" href="${asset('styles/library.css')}">
<link rel="stylesheet" href="${asset('styles/genre-menu.css')}">
<link rel="stylesheet" href="${asset('styles/preview.css')}">
<link rel="stylesheet" href="${asset('styles/star-invite.css')}">
<script src="${asset('themes.js')}" defer></script>
<script src="${asset('styles/cinema.js')}" defer></script>
<script src="${asset('preview.js')}" defer></script>
<script src="${asset('app.js')}" defer></script>
<script src="${asset('genre-menu.js')}" defer></script>
<script src="${asset('star-invite.js')}" defer></script>${primary ? `\n${meta ? jsonLd(meta.schema) : homeSchema}` : ''}
</head>
<body id="top">
${sprite}
<a class="skip" href="#games">Skip to games</a>
${templates}
${starInvite}
${shell(layout, true)}
${footer}
${genrePick}
${genreMenu({ icon, esc, genres })}
${gamePreview({ icon, external, esc })}
</body>
</html>
`;
  // Relative assets also work on subdirectory hosts. Keep SVG fragment references local.
  return genre ? html.replace(/ (href|src|srcset|data-cover)="(?![a-z]+:|[/#"])(?:\.\/)?/gi, ' $1="../../') : html;
}
writeFileSync(path.join(root, 'README.md'), readme());
// Pages serves docs/ alone. Ship the same MIT notice with the browser code.
writeFileSync(docs('licenses.html'), licenses({
  mit: esc(readFileSync(path.join(root, 'LICENSE'), 'utf8').trim()),
  repo: REPO,
  logo: logos.cinema,
  games, previews, covers, references, imageLabels, rightsEmail: contacts.rights.email, esc,
}));
// Only publish counters from dated observations.
const published = games.map(game => {
  const signal = signals.get(game.source);
  const image = previews.get(game.slug)?.src.split('?')[0];
  return { ...game, image, likes: signal?.likes ?? null, views: signal?.views ?? null,
    metrics_source: signal?.network ?? null, metrics_retrieved: signal?.retrievedAt ?? null };
});
writeFileSync(docs('games.json'), JSON.stringify(published, null, 1) + '\n');
for (const layout of layouts) writeFileSync(docs(layout.name + '.html'), page(layout));
writeFileSync(docs('index.html'), page(layouts.find((layout) => layout.name === 'cinema'), true));

const pageAssets = { cssPath: asset('styles/pages.css'), logoPath: logos.cinema,
  pagesJs: asset('pages.js'), logos, asset, switcher };
mkdirSync(docs('contact'), { recursive: true });
writeFileSync(docs('contact/index.html'), renderContactPage({
  ...pageAssets, sprite, icon, repo: REPO, add: ADD, esc, external,
  SITE, contacts, totalGames: games.length,
}));
for (const genre of orderedGenres) {
  const dir = docs(path.join('genre', id(genre.name)));
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'index.html'), page(layouts[0], true, genre));
}
const genreMap = new Map(orderedGenres.map((g) => [g.name, g.items]));
for (const game of featured) {
  const sameGenre = genreMap.get(game.genre) || [];
  // Walk the genre in a ring. Each entry receives the same number of inbound links.
  const pos = sameGenre.indexOf(game);
  const related = sameGenre.slice(pos + 1).concat(sameGenre.slice(0, pos)).slice(0, 6);
  const dir = docs(path.join('game', game.slug));
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'index.html'), renderGamePage({
    game, related, genreCount: sameGenre.length, totalGames: games.length, SITE, id, category,
    previews, covers, playInfo, signals, sourceLabels, ...pageAssets,
    sprite, icon, repo: REPO, add: ADD, esc, external,
  }));
  const playDir = docs(path.join('play', game.slug));
  mkdirSync(playDir, { recursive: true });
  writeFileSync(path.join(playDir, 'index.html'), renderPlayPage({
    game, logoPath: logos.cinema, esc,
  }));
}
// Prune obsolete generated pages only after successful generation. Never wipe a tree.
for (const [section, live] of [['genre', new Set(genres.map(g => id(g.name)))], ['game', slugs], ['play', slugs]]) {
  for (const dir of readdirSync(docs(section), { withFileTypes: true })) {
    if (!dir.isDirectory() || live.has(dir.name)) continue;
    const folder = docs(path.join(section, dir.name));
    const file = path.join(folder, 'index.html');
    if (!existsSync(file)) continue;
    const old = readFileSync(file, 'utf8');
    if (old.includes('Awesome Astra Games') && (section === 'play'
      ? old.includes('id="direct-launch"') : old.includes(`href="${SITE}${section}/${dir.name}/"`))) {
      unlinkSync(file);
      if (!readdirSync(folder).length) rmdirSync(folder);
    }
  }
}
writeFileSync(docs('404.html'), renderNotFoundPage({
  genres: orderedGenres, totalGames: games.length, SITE, id, category,
  ...pageAssets, sprite, icon, repo: REPO, add: ADD, esc, external,
}));
writeFileSync(docs('_headers'), [
  '/*',
  '  X-Content-Type-Options: nosniff',
  '  Referrer-Policy: strict-origin-when-cross-origin',
  '',
  '/fonts/*',
  '  Cache-Control: public, max-age=31536000, immutable',
  '',
  '/styles/*',
  '  Cache-Control: public, max-age=2592000',
  '',
  '/icons/*',
  '  Cache-Control: public, max-age=2592000',
  '',
  '/panoramas/*',
  '  Cache-Control: public, max-age=2592000',
  '',
  '/previews/*',
  '  Cache-Control: public, max-age=2592000',
  '',
  '/shots/*',
  '  Cache-Control: public, max-age=2592000',
  '',
].join('\n'));
// A link check is not a page edit. Omit optional lastmod until revision dates are recorded.
const sitemapEntries = [
  `<url><loc>${SITE}</loc></url>`,
  `<url><loc>${SITE}contact/</loc></url>`,
  ...orderedGenres.map((g) => `<url><loc>${SITE}genre/${id(g.name)}/</loc></url>`),
  ...featured.map((g) => `<url><loc>${SITE}game/${g.slug}/</loc></url>`),
];
writeFileSync(docs('sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapEntries.join('\n')}\n</urlset>\n`);
writeFileSync(docs('robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
writeFileSync(docs(INDEXNOW_KEY_FILE), INDEXNOW_KEY);
console.log(`${games.length} games · ${genres.length} genres · ${withImage} catalogue screenshots · ${previews.size} previews · ${covers.size} Cinema panoramas · ${sitemapEntries.length} sitemap URLs · latest check ${checked}`);
