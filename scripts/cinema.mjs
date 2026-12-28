// Keep play destinations, credits and the underlying card bookmarks in sync.
export function cinema({ games, covers, asset, spotlight = [], esc, spotlightActions, icon, brand, nav, search, surprise, controls, switcher, star, genre }) {
  const ids = ['strada-passo-sera', 'rooftop-rush', 'reverb-hanging-orchard', 'whisker-bay', 'mecha-cloud-flight', 'solstice-lantern-drift'];
  const features = ids.map((slug) => games.find((g) => g.slug === slug)).filter((g) => g && (g.image || covers.has(g.slug)));
  // Keep the ranked order within each genre. Only send identifiers for the
  // rotation pool, as the library already contains the art, copy and links.
  const rotation = new Map();
  for (const game of spotlight) {
    if (game.slug === features[0]?.slug || !(game.image || covers.has(game.slug))) continue;
    if (!rotation.has(game.genre)) rotation.set(game.genre, []);
    rotation.get(game.genre).push(game.slug);
  }
  if (features.length && rotation.size >= features.length) rotation.delete(features[0].genre);
  const weekly = esc(JSON.stringify([...rotation.values()]));
  const number = (n) => String(n).padStart(2, '0');
  const panels = features.map((g, i) => {
    const cover = covers.get(g.slug);
    const [title, ...sub] = g.title.split(/ (?:· )?/);
    return `<article class="feature" aria-label="${esc(g.title)}" ${i ? 'hidden' : ''}>
      <img class="key-art${cover ? ' poster' : ''}" src="${cover || asset(g.image)}" alt="${esc(g.title)} – featured ${esc(g.genre)} artwork" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}>
      <button type="button" class="feature-preview interactive" aria-haspopup="dialog" aria-label="Preview ${esc(g.title)}" data-preview="${esc(g.slug)}"><span class="preview-label">${icon('inspect')}Preview</span></button>
      <div class="wrap feature-body">
        <div class="spotlight-text">
          <p class="eyebrow">Featured <span>${esc(g.genre)}</span></p>
          <h2>${esc(title)}${sub.length ? `<span>${esc(sub.join(' '))}</span>` : ''}</h2>
          <p class="blurb">${esc(g.description)}</p>
        </div>
        ${spotlightActions(g)}
      </div>
    </article>`;
  }).join('');
  return `
<header class="mast"><div class="wrap bar">
  ${brand}
  ${nav}${search}${surprise}${switcher}${star}
</div>
</header>
<main>
  ${genre ? '' : `<h1 class="sr">Awesome Astra Games – ${games.length} AI Browser Games &amp; 3D Demos (GPT-6.3 &amp; GPT-6 Astra)</h1>`}
  ${panels ? `<section class="showcase" aria-label="Game spotlight" aria-roledescription="carousel" data-weekly="${weekly}">
    <div class="panels" aria-live="off">${panels}</div>
    ${features.length > 1 ? `<div class="wrap deck interactive">
      <div class="position"><span id="current">01</span><span class="track"><i></i></span>${number(features.length)}</div>
      <button type="button" data-autoplay aria-label="Pause slideshow">${icon('pause')}</button>
      <button type="button" aria-label="Previous featured game" data-step="-1">${icon('right')}</button>
      <button type="button" aria-label="Next featured game" data-step="1">${icon('right')}</button>
    </div>` : ''}
  </section>` : ''}
  ${controls}
</main>`;
}
