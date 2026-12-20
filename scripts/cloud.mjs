export function cloud({ games, asset, brand, nav, search, surprise, rail, controls, switcher, star }) {
  return `
<header class="mast">
  <div class="wrap bar">
    ${brand}
    ${search}${nav}${switcher}${star}
  </div>
</header>
<main class="wrap playground">
  <section class="cloud-banner" aria-label="Awesome Astra Games">
    <img class="bunny" src="${asset('styles/cloud.webp')}" alt="" fetchpriority="high" width="2172" height="724">
    <div>
      <h1>Time to play!</h1>
      <p>Discover <strong>${games.length} games and demos</strong> from the Astra community.</p>
      ${surprise}
    </div>
  </section>
  <aside class="genres interactive" aria-label="Game genres">
    <h2>Browse genres</h2>${rail}
  </aside>
  ${controls}
</main>`;
}
