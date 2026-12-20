// The press cover uses only screenshots and links from the catalogue.
export function press({ games, genres, asset, esc, icon, brand, controls, switcher, star, nav, search, surprise }) {
  const pickIds = ['reverb-hanging-orchard', 'paper-snow', 'rainwire-the-green-line'];
  const available = games.filter((game) => game.image);
  const selected = pickIds.map((id) => available.find((game) => game.slug === id)).filter(Boolean);
  const picks = [...selected, ...available.filter((game) => !selected.includes(game))].slice(0, 3);
  const covers = picks.map((game, i) => `
    <a class="press-story" href="game/${game.slug}/" data-preview="${esc(game.slug)}" aria-haspopup="dialog" aria-label="Preview ${esc(game.title)}">
      <div class="press-art">
        <img src="${asset(game.image)}" alt="${esc(game.title)} screenshot" width="640" height="400" fetchpriority="high">
      </div>
      <div class="press-caption">
        <span class="press-folio">0${i + 1}</span>
        <h3>${esc(game.title)}</h3>
        ${icon('inspect')}
      </div>
    </a>`).join('');
  const teeth = Array.from({ length: 36 }, (_, i) => {
    const angle = Math.PI * i / 18;
    const radius = i % 2 ? 76 : 99;
    return [Math.round(100 + Math.cos(angle) * radius), Math.round(100 + Math.sin(angle) * radius)].join(',');
  }).join(' ');
  return `
<header class="press-header">
  <div class="wrap bar">
    ${brand}
    ${nav}
    ${search}
    ${surprise}
    ${switcher}
    ${star}
  </div>
</header>
<main>
  <section class="wrap press-cover" aria-labelledby="press-title">
    <h1 id="press-title" aria-label="Awesome Astra Games">
      <svg class="press-type" viewBox="0 0 860 172" aria-hidden="true"><text x="-1" y="169" textLength="862" lengthAdjust="spacingAndGlyphs">AWESOME</text></svg>
      <svg class="press-sun" viewBox="0 0 200 200" aria-hidden="true">
        <polygon points="${teeth}" fill="var(--hot)"/>
        <g transform="rotate(-13 100 100)" fill="var(--ink)">
          <ellipse cx="83" cy="79" rx="7.5" ry="18"/>
          <ellipse cx="116" cy="79" rx="7.5" ry="18"/>
          <path d="M53 108c9 55 85 55 94 0m-101 2 15-6m78 0 15 6" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>
        </g>
      </svg>
      <svg class="press-type" viewBox="0 0 1150 172" aria-hidden="true"><text x="-1" y="169" textLength="1152" lengthAdjust="spacingAndGlyphs">ASTRA GAMES</text></svg>
    </h1>
    <div class="press-strip">
      <h2><span aria-hidden="true">✳</span> Editor’s picks</h2>
      <p>${games.length} games and demos <span>/</span> ${genres.length} genres</p>
    </div>
    <div class="press-picks">${covers}</div>
  </section>
  ${controls}
</main>`;
}
