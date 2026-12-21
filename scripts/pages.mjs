// The gallery renders the genre list. Keep the copy and structured data tied to that list.

const genres = {
  'Action': {
    heading: 'Action Games',
    intro: 'Try a samurai combat trial, take flight as a dragon or battle haunted vegetables in a midnight kitchen.',
    seoTitle: 'AI Action Browser Games – GPT-6.3 Astra Picks | Awesome Astra Games',
    seoLead: (n) => `Play ${n} AI action browser games online, including 3D combat and arcade projects made with GPT-6.3 Astra.`,
  },
  'Adventure & RPG': {
    heading: 'Adventure Games & RPGs',
    intro: 'Explore islands, face a mechanical giant at a snowy shrine or follow a story through a film set.',
    seoTitle: 'AI Browser RPG & Adventure Games – GPT-6.3 Astra | Awesome Astra Games',
    seoLead: (n) => `Explore ${n} AI browser RPGs and adventure games from the Astra community, including quests and worlds made with GPT-6.3 Astra.`,
  },
  'Racing & Driving': {
    heading: 'Racing & Driving Games',
    intro: 'Drift around a desert kart track, enter a demolition race in Paris or chase a personal best on two wheels.',
    seoTitle: '3D Racing & Car Browser Games – GPT-6.3 Astra | Awesome Astra Games',
    seoLead: (n) => `Play ${n} AI 3D racing and car browser games online, including WebGL drift, kart and driving projects made with GPT-6.3 Astra.`,
  },
  'Arcade & Casual': {
    heading: 'Arcade & Casual Games',
    intro: 'Climb a tower on a hoverboard, guide ducklings to safety or race across a neon city on a delivery run.',
    seoTitle: 'AI Arcade & Casual Browser Games – Play Online | Awesome Astra Games',
    seoLead: (n) => `Play ${n} AI arcade and casual browser games online, including quick vibe-coded games made with GPT-6.3 Astra.`,
  },
  'Simulation': {
    heading: 'Simulation & Sandbox Games',
    intro: 'Explore hands-on simulations that let you assemble a PC, sail out of Shenzhen or design a field for a riding mower.',
    seoTitle: 'AI Simulation & 3D Sandbox Browser Games | Awesome Astra Games',
    seoLead: (n) => `Explore ${n} AI simulation and 3D sandbox browser games, including physics and builder projects made with GPT-6.3 Astra.`,
  },
  'Puzzle & Board': {
    heading: 'Puzzle & Board Games',
    intro: 'Test a bridge under the weight of a school bus, play chess on an egg carton or solve a daily history puzzle.',
    seoTitle: 'AI Puzzle & Board Browser Games – Play Online | Awesome Astra Games',
    seoLead: (n) => `Play ${n} AI puzzle and board browser games online, including logic, chess and word games made with GPT-6.3 Astra.`,
  },
  'Shooter': {
    heading: 'Shooters & FPS Games',
    intro: 'Choose a battlefield, from desert tank combat and floating arenas to the ink-drawn world of FRAGBYTE.',
    seoTitle: '3D FPS & WebGL Shooter Browser Games – Astra | Awesome Astra Games',
    seoLead: (n) => `Play ${n} AI 3D FPS and WebGL shooter browser games online, including arena and tactical shooters made with GPT-6.3 Astra.`,
  },
  'Sports': {
    heading: 'Sports Games',
    intro: 'Find street football, one-tap tennis and a round of golf where your phone doubles as the club.',
    seoTitle: 'AI Sports Browser Games – 3D & Arcade Picks | Awesome Astra Games',
    seoLead: (n) => `Play ${n} AI sports browser games online, including 3D football, tennis, golf and skating games made with GPT-6.3 Astra.`,
  },
  'Exploration': {
    heading: 'Exploration Games & Interactive Worlds',
    intro: 'Wander through historic Lahore, fly over New Delhi or follow a tabby cat along a futuristic riverfront.',
    seoTitle: '3D Exploration & Open-World Browser Games – AI | Awesome Astra Games',
    seoLead: (n) => `Explore ${n} AI 3D exploration browser games and interactive Three.js & WebGL worlds, including scenes made with GPT-6.3 Astra.`,
  },
  'Flight & Space': {
    heading: 'Flight Simulators & Space Games',
    intro: 'Pilot a lunar lander, race twin-engine aircraft or ride an orbital elevator to a space station.',
    seoTitle: 'Browser Flight Simulators & 3D Space Games – AI | Awesome Astra Games',
    seoLead: (n) => `Play ${n} AI browser flight simulators and 3D space games online, including airplane and lunar lander projects made with GPT-6.3 Astra.`,
  },
  'Horror': {
    heading: 'Horror Games',
    intro: 'Follow a submarine cable into the deep, survive a flooded New York subway or venture into the Arctic with headphones on.',
    seoTitle: 'Indie Horror Browser Games – AI & GPT-6.3 Astra | Awesome Astra Games',
    seoLead: (n) => `Play ${n} indie AI horror browser games online, including atmospheric survival and sci-fi horror projects made with GPT-6.3 Astra.`,
  },
  'Strategy': {
    heading: 'Strategy & Tactics Games',
    intro: 'Choose between turn-based empire building, real-time battles and the chance to play as the final boss.',
    seoTitle: 'AI Strategy Browser Games – GPT-6.3 Astra Picks | Awesome Astra Games',
    seoLead: (n) => `Play ${n} AI strategy and tactics browser games online, including turn-based and real-time battles made with GPT-6.3 Astra.`,
  },
};

const jsonLd = (data) =>
  `<script type="application/ld+json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>`;

const numFmt = new Intl.NumberFormat('en-US');

function formatEngagement(signal) {
  if (signal?.likes == null || !signal.retrievedAt) return '';
  const isPost = signal.network === 'x';
  const count = (v, unit) => `${numFmt.format(v)} ${unit}${v === 1 ? '' : 's'}`;
  const parts = [isPost ? 'X post' : 'YC listing'];
  if (isPost && signal.views != null) parts.push(count(signal.views, 'view'));
  parts.push(count(signal.likes, 'like'));
  return `${parts.join(' · ')} (as of ${signal.retrievedAt.slice(0, 10)} UTC)`;
}

function sourceAttrs(sourceUrl, external) {
  return new URL(sourceUrl).hostname === 'x.com' ? 'target="_blank" rel="noopener ugc"' : external;
}

function sourceNameOf(game, sourceLabels) {
  return game.source_type === 'maker post' && new URL(game.source).hostname === 'x.com'
    ? 'X post'
    : sourceLabels[game.source_type];
}

function pageShell(options, {
  rootPrefix, title, description, canonical, ogImage, ogImageAlt, ogDims, robots, schema, body,
}) {
  const { cssPath, logos, asset, switcher, pagesJs, sprite, icon, repo, add, totalGames, esc, external } = options;
  const logoPath = rootPrefix + logos.cinema;
  const picker = switcher('cinema').replaceAll('src="styles/', `src="${rootPrefix}styles/`);
  return `<!doctype html>
<html lang="en" data-theme="cinema">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">${robots ? `\n<meta name="robots" content="${esc(robots)}">` : ''}
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">${canonical ? `\n<link rel="canonical" href="${esc(canonical)}">` : ''}
<meta property="og:site_name" content="Awesome Astra Games">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">${canonical ? `\n<meta property="og:url" content="${esc(canonical)}">` : ''}${ogImage ? `\n<meta property="og:image" content="${esc(ogImage)}">${ogDims ? `\n<meta property="og:image:width" content="${ogDims[0]}">\n<meta property="og:image:height" content="${ogDims[1]}">` : ''}\n<meta property="og:image:alt" content="${esc(ogImageAlt || title)}">` : ''}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">${ogImage ? `\n<meta name="twitter:image" content="${esc(ogImage)}">` : ''}
<link rel="icon" href="${esc(logoPath)}" type="image/svg+xml">
<script>
(() => {
  const supported = ${JSON.stringify(Object.keys(logos))};
  let theme = new URLSearchParams(location.search).get('theme');
  try { if (!supported.includes(theme)) theme = localStorage.getItem('astra:theme'); } catch {}
  if (supported.includes(theme)) document.documentElement.dataset.theme = theme;
})();
</script>
<link rel="stylesheet" href="${esc(rootPrefix + asset('styles/themes.css'))}">
<link rel="stylesheet" href="${esc(rootPrefix + cssPath)}">${schema ? `\n${jsonLd(schema)}` : ''}
<script defer src="${esc(rootPrefix + pagesJs)}"></script>
</head>
<body>
${sprite}
<header class="topbar">
  <div class="wrap topbar-inner">
    <a class="brand" href="${esc(rootPrefix)}" aria-label="Awesome Astra Games home">
      <img class="brand-mark" src="${esc(logoPath)}" data-logos="${esc(JSON.stringify(logos))}" width="48" height="45" alt="">
      <span class="wordmark"><span>Awesome</span> Astra <b>Games</b></span>
    </a>
    <nav class="top-links" aria-label="Primary">
      <a class="top-cta" href="${esc(rootPrefix)}">All <span>${totalGames} </span>games</a>
      <a class="favorites interactive" href="${esc(rootPrefix)}#favorites" aria-label="My Favorites">${icon('heart')}<span>My Favorites</span></a>
      ${picker}
    </nav>
  </div>
</header>
<main class="wrap">
${body}
</main>
<footer>
  <div class="wrap foot-inner">
    <span>Awesome Astra Games · Independent game directory</span>
    <span class="foot-spacer"></span>${repo ? `\n    <a href="${esc(repo)}" ${external}>GitHub</a>` : ''}${add ? `\n    <a href="${esc(add)}" ${external}>Submit a game</a>` : ''}
    <a href="${esc(rootPrefix)}contact/">Contact</a>
    <a href="${esc(rootPrefix)}licenses.html">Licenses &amp; credits</a>
    <a href="${esc(rootPrefix)}licenses.html#removal">Request removal</a>
  </div>
</footer>
</body>
</html>
`;
}

export function genreMetadata({ genreObj, SITE, id }) {
  const { name, items } = genreObj;
  const entry = genres[name];
  const heading = entry?.heading ?? `${name} Games`;
  const intro = entry?.intro ?? 'Browse game previews, creator credits and links to the original releases.';
  const title = entry?.seoTitle ?? `${heading} | Awesome Astra Games`;
  const description = entry?.seoLead
    ? `${entry.seoLead(items.length)} ${intro}`
    : `Browse ${items.length} ${name.toLowerCase()} titles. ${intro}`;
  const canonical = `${SITE}genre/${id(name)}/`;
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Awesome Astra Games', item: SITE },
          { '@type': 'ListItem', position: 2, name, item: canonical },
        ],
      },
      {
        '@type': 'CollectionPage',
        name: title,
        description,
        url: canonical,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: items.length,
          itemListElement: items.map((g, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: g.title,
            url: `${SITE}game/${g.slug}/`,
          })),
        },
      },
    ],
  };

  return { title, description, canonical, schema, heading, intro };
}

export function renderGamePage(options) {
  const {
    game, related, genreCount, SITE, id, category, previews, covers,
    playInfo, signals, sourceLabels, icon, esc, external,
  } = options;
  const [genreShort] = category(game.genre);
  const genreSlug = id(game.genre);
  const preview = previews.get(game.slug);
  const panorama = covers.get(game.slug);
  const cardImgPath = preview?.src || 'og-cover.jpg?v=2';
  const canonical = `${SITE}game/${game.slug}/`;
  const ogImage = `${SITE}${cardImgPath}`;
  const playHost = new URL(game.url).hostname;
  const devices = playInfo[game.slug]?.inputs || [];
  const signal = signals.get(game.source);
  const engagementText = formatEngagement(signal);
  const srcName = sourceNameOf(game, sourceLabels);
  const srcExt = sourceAttrs(game.source, external);

  const isBrowserPlayable = game.schemaType === 'VideoGame' && game.launchLabel === 'Play now';
  const isDemo = game.schemaType === 'CreativeWork';
  const modelSuffix = game.modelVerified ? ` (${game.model})` : '';
  const pageTitle = isBrowserPlayable
    ? `${game.title} – ${genreShort} Browser Game${modelSuffix} | Awesome Astra Games`
    : isDemo
      ? `${game.title} – Interactive 3D Demo${modelSuffix} | Awesome Astra Games`
      : `${game.title} · ${genreShort}${modelSuffix} | Awesome Astra Games`;
  const makerPart = game.maker ? ` by ${game.maker}` : '';
  const cleanDesc = /[.!?]$/.test(game.description) ? game.description : `${game.description}.`;
  const modelNote = game.modelVerified ? ` Built with ${game.model}.` : '';
  const description = isBrowserPlayable && !game.accessNote
    ? `Play ${game.title}${makerPart} online in your browser. ${cleanDesc}${modelNote}`
    : isBrowserPlayable
      ? `Play ${game.title}${makerPart} in your browser. ${cleanDesc} ${game.accessNote}${modelNote}`
      : isDemo
        ? `Explore ${game.title}${makerPart} in your browser. ${cleanDesc}${game.accessNote ? ' ' + game.accessNote : ''}${modelNote}`
        : `${game.title}${makerPart}. ${cleanDesc}${game.accessNote ? ' ' + game.accessNote : ''}${modelNote}`;

  // Creator credits may refer to a person, a handle or a team. Do not infer
  // the creator's identity, availability, price or supported devices.
  const work = {
    '@type': game.schemaType ?? 'VideoGame',
    name: game.title,
    description: game.description,
    url: canonical,
    sameAs: game.url,
    genre: game.genre,
    image: ogImage,
    ...(game.maker ? { creditText: game.maker } : {}),
  };

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Awesome Astra Games', item: SITE },
          { '@type': 'ListItem', position: 2, name: game.genre, item: `${SITE}genre/${genreSlug}/` },
          { '@type': 'ListItem', position: 3, name: game.title, item: canonical },
        ],
      },
      work,
    ],
  };

  const makerHtml = game.maker
    ? (game.maker_url ? `<a href="${esc(game.maker_url)}" ${external}>${esc(game.maker)}</a>` : esc(game.maker))
    : 'Creator unlisted';

  const mediaBlocks = [];
  if (preview) {
    mediaBlocks.push(`<figure class="media-frame card-shot">
      <img src="../../${esc(preview.src)}" width="${preview.width}" height="${preview.height}" fetchpriority="high" alt="${esc(preview.label)} for ${esc(game.title)}">
      <figcaption class="media-caption">
        <span>${esc(preview.label)}</span>
        <a href="../../licenses.html#art-${game.slug}">Image credits &amp; removal</a>
      </figcaption>
    </figure>`);
  }
  if (panorama) {
    mediaBlocks.push(`<figure class="media-frame">
      <img src="../../${esc(panorama)}" width="2172" height="724" loading="lazy" decoding="async" alt="${esc(game.title)} – Cinema panorama artwork">
      <figcaption class="media-caption">
        <span>Cinema panorama · AI-extended artwork</span>
        <a href="../../licenses.html#art-${game.slug}">Source &amp; credits</a>
      </figcaption>
    </figure>`);
  }

  const genreTile = entry => `<span class="genre-tile" aria-hidden="true">${icon(category(entry.genre)[1])}${esc(entry.title)}</span>`;
  const relatedCards = related.map((other) => {
    const otherPreview = previews.get(other.slug);
    return `<article class="card">
      <a class="card-thumb" href="../${other.slug}/" aria-label="${esc(other.title)}">
        ${otherPreview ? `<img src="../../${esc(otherPreview.src)}" width="${otherPreview.width}" height="${otherPreview.height}" loading="lazy" decoding="async" alt="${esc(otherPreview.label)} for ${esc(other.title)}">` : genreTile(other)}
      </a>
      <div class="card-body">
        <h3><a href="../${other.slug}/">${esc(other.title)}</a></h3>
        <p class="card-desc">${esc(other.description)}</p>
        <div class="card-actions">
          <a class="btn-play" href="../../play/${other.slug}/" target="_blank" rel="nofollow noopener">${icon('play')}${esc(other.launchLabel)}</a>
          <a class="btn-link" href="../${other.slug}/">Details ${icon('right')}</a>
        </div>
      </div>
    </article>`;
  }).join('\n      ');

  const body = `  <nav class="crumbs" aria-label="Breadcrumb">
    <a href="../../">Awesome Astra Games</a>
    <span aria-hidden="true">/</span>
    <a href="../../genre/${genreSlug}/">${esc(game.genre)}</a>
    <span aria-hidden="true">/</span>
    <span aria-current="page">${esc(game.title)}</span>
  </nav>
  <section class="detail-hero">
    <div class="media-stack">
      ${mediaBlocks.join('\n      ') || genreTile(game)}
    </div>
    <div class="detail-panel">
      <div class="detail-badges">
        <a class="badge" href="../../genre/${genreSlug}/">${esc(game.genre)}</a>
        <span class="badge">${esc(game.model)}</span>${devices.length ? `\n        <span class="badge">${esc(devices.join(', '))}</span>` : ''}
      </div>
      <h1>${esc(game.title)}</h1>
      <p class="detail-desc">${esc(game.description)}</p>${game.accessNote ? `\n      <p class="detail-sub">${esc(game.accessNote)}</p>` : ''}
      <div class="cta-row">
        <a class="btn-play-lg" href="../../play/${game.slug}/" target="_blank" rel="nofollow noopener">${icon('play')}${esc(game.launchLabel)}</a>
        <button class="interactive" type="button" data-bookmark="${game.slug}" aria-label="Favorite ${esc(game.title)}" aria-pressed="false">${icon('heart')}<span>Favorite</span></button>${related.length ? `
        <button class="interactive" type="button" id="detail-shuffle" aria-label="Shuffle to another ${esc(genreShort)} game">${icon('shuffle')}<span>Shuffle</span></button>` : ''}
      </div>
      <p id="save-status" role="status"></p>
      <p class="destination-note">Opens <a href="${esc(game.url)}" ${external}><strong>${esc(playHost)}</strong></a> in a new tab.</p>
      <dl class="facts">
        <div class="fact-row"><dt>Creator</dt><dd>${makerHtml}</dd></div>
        <div class="fact-row"><dt>Source</dt><dd><a href="${esc(game.source)}" ${srcExt}>${esc(srcName)}</a></dd></div>${devices.length ? `\n        <div class="fact-row"><dt>Documented controls</dt><dd>${esc(devices.join(', '))}</dd></div>` : ''}${engagementText ? `\n        <div class="fact-row"><dt>Public activity</dt><dd>${esc(engagementText)}</dd></div>` : ''}
        <div class="fact-row"><dt>Link checked</dt><dd>${esc(game.checked)}</dd></div>
        <div class="fact-row"><dt>Credits &amp; rights</dt><dd><a href="../../licenses.html#art-${game.slug}">${mediaBlocks.length ? 'Image credits &amp; removal' : 'Game credits'}</a></dd></div>
      </dl>
    </div>
  </section>
  <section class="related" aria-labelledby="related-heading">
    <div class="related-head">
      <h2 id="related-heading">More ${esc(game.genre)} games</h2>
      <a href="../../genre/${genreSlug}/">Browse all ${genreCount} ${esc(game.genre)} games →</a>
    </div>
    <div class="grid">
      ${relatedCards}
    </div>
  </section>`;

  return pageShell(options, {
    rootPrefix: '../../',
    title: pageTitle,
    description,
    canonical,
    ogImage,
    ogImageAlt: preview ? `${preview.label} for ${game.title}` : 'Awesome Astra Games',
    ogDims: preview ? [preview.width, preview.height] : [1280, 640],
    schema,
    body,
  });
}

export function renderContactPage(options) {
  const { SITE, contacts, esc, add, external } = options;
  const topics = Object.entries(contacts).map(([key, { title, description, email }]) =>
    `<section id="${key}" aria-labelledby="topic-${key}">
      <div>
        <h2 id="topic-${key}">${esc(title)}</h2>
        <p>${esc(description)}</p>
      </div>
      <a href="mailto:${esc(email)}">${esc(email)}</a>
    </section>`
  ).join('\n    ');
  return pageShell(options, {
    rootPrefix: '../',
    title: 'Contact the team · Awesome Astra Games',
    description: 'Contact Awesome Astra Games to submit a browser game, report a broken link, correct a credit, request removal or discuss a partnership.',
    canonical: `${SITE}contact/`,
    ogImage: `${SITE}og-cover.jpg?v=2`,
    ogImageAlt: 'Awesome Astra Games',
    ogDims: [1280, 640],
    body: `  <div class="contact">
    <h1>Contact us</h1>
    <p>Choose a topic to email the Awesome Astra Games team.</p>
    ${topics}
    <p class="contact-note"><a href="../licenses.html#removal">Image credits &amp; removal</a>${add ? ` · <a href="${esc(add)}" ${external}>Submit on GitHub</a>` : ''}</p>
  </div>`,
  });
}

export function renderNotFoundPage(options) {
  const { genres, totalGames, SITE, id, category, icon, esc } = options;
  const genrePills = genres.map((g) => {
    const [label, symbol] = category(g.name);
    return `<a class="pill" href="/genre/${id(g.name)}/">${icon(symbol)}${esc(label)} (${g.items.length})</a>`;
  }).join('\n      ');

  const body = `  <section class="not-found">
    <h1>Page not found</h1>
    <p>That game or link may have moved. Try the main directory or choose a genre below.</p>
    <a class="btn-play-lg" href="/">Explore all ${totalGames} games</a>
    <nav class="genre-nav" aria-label="Browse games by genre">
      ${genrePills}
    </nav>
  </section>`;

  return pageShell(options, {
    rootPrefix: '/',
    title: 'Page not found · Awesome Astra Games',
    description: `Browse all ${totalGames} games and demos in the Awesome Astra Games directory.`,
    ogImage: `${SITE}og-cover.jpg?v=2`,
    ogImageAlt: 'Awesome Astra Games',
    ogDims: [1280, 640],
    robots: 'noindex',
    body,
  });
}

export function renderPlayPage({ game, logoPath, esc }) {
  const playHost = new URL(game.url).hostname;
  const targetJson = JSON.stringify(game.url).replaceAll('<', '\\u003c');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="robots" content="noindex, nofollow">
<title>Launching ${esc(game.title)} · Awesome Astra Games</title>
<link rel="canonical" href="${esc(game.url)}">
<link rel="icon" href="../../${esc(logoPath)}" type="image/svg+xml">
<noscript><meta http-equiv="refresh" content="0;url=${esc(game.url)}"></noscript>
<style>
  :root { color-scheme: dark; background: #0b0d0e; color: #f3f5f5; font: 100%/1.6 system-ui, sans-serif; }
  body { margin: 0; min-height: 100dvh; display: grid; place-items: center; padding: 24px; text-align: center; }
  main { max-width: min(100%, 460px); min-width: 0; overflow-wrap: anywhere; }
  h1 { margin: 0 0 8px; font-size: 1.4rem; }
  p { margin: 0 0 18px; color: #9fa7ab; font-size: .95rem; }
  a { display: inline-block; padding: 10px 18px; border-radius: 9px; background: #cefb45; color: #0b0d0e; font-weight: 700; text-decoration: none; }
</style>
</head>
<body>
<main>
  <h1>Opening ${esc(game.title)}…</h1>
  <p>Redirecting you to <strong>${esc(playHost)}</strong>.</p>
  <a id="direct-launch" href="${esc(game.url)}" rel="noopener">Continue to ${esc(playHost)}</a>
</main>
<script>
(() => {
  const target = ${targetJson};
  let done = false;
  const go = () => { if (!done) { done = true; location.replace(target); } };
  // Give deferred scripts a chance to run. Navigation never depends on a beacon.
  window.addEventListener('load', () => setTimeout(go, 40), { once: true });
  setTimeout(go, 350);
})();
</script>
</body>
</html>
`;
}
