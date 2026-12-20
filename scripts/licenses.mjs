// Keep the credit page usable from a standalone copy of docs/ without JavaScript.
const originalArt = new Map([
  ['strada-passo-sera', 'https://github.com/Leonxlnx/Strada#license'],
  ['gogh-strike', 'https://github.com/petergpt/gogh-strike#license-and-source'],
  ['el-camino-de-brochero', 'https://github.com/ezefdeil/el-camino-de-brochero/blob/main/CREDITOS.md#licencias'],
]);

export function licenses({ mit, repo, logo, games, previews, covers, references, imageLabels, rightsEmail, esc }) {
  const cc = 'https://creativecommons.org/licenses/by/4.0/';
  function reportLink(game, files) {
    if (!repo) return '';
    const fields = new URLSearchParams({ template: 'image-rights.yml' });
    if (game) {
      fields.set('title', `Image request — ${game.title}`);
      fields.set('game', game.title);
      fields.set('images', files.map(file => `docs/${file}`).join('\n'));
    }
    return `\n    <a class="report" href="${repo}/issues/new?${esc(fields.toString())}">Open a public GitHub request</a>`;
  }
  const link = (href, label) => `<a href="${esc(href)}">${esc(label)}</a>`;
  function credit(game) {
    const { slug, title, maker, maker_url } = game;
    const card = previews.get(slug);
    const panorama = covers.get(slug);
    const ref = references[slug];
    const creator = maker_url && maker ? link(maker_url, maker) : esc(maker);
    const files = [card?.src, panorama].filter(Boolean).map(src => src.split('?')[0]);
    const lines = [];
    const alternate = card?.src.startsWith('previews/');
    if (card) {
      const source = alternate ? link(ref.source, 'Source page') : 'Capture source unrecorded';
      lines.push(`${link(card.src, 'Card')} · ${esc(card.label)} · ${source}`);
    }
    if (panorama) {
      const input = ref && !alternate ? link(ref.source, imageLabels[ref.kind]) : 'the card image';
      lines.push(`${link(panorama, 'Cinema')} · AI extension of ${input}`);
    }
    if (ref?.asset) lines.push(link(ref.asset, 'Original image'));
    if (ref?.frame) lines.push(esc(ref.frame));
    if (originalArt.has(slug)) {
      lines.push(`${link(originalArt.get(slug), 'Original artwork terms')} · ${link('game-art-MIT.txt', 'MIT notices')}`);
    }
    return `<article id="art-${slug}">
    <h3>${esc(title)}</h3>
    <p>${creator ? 'Game by ' + creator : 'Game creator unlisted'} · ${link(game.source, 'Listing source')}</p>
    <p>${lines.join('<br>') || 'This listing uses a genre icon. No game images are included.'}</p>${files.length ? reportLink(game, files) : ''}
  </article>`;
  }
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Licenses &amp; credits · Awesome Astra Games</title>
<link rel="icon" href="${logo}" type="image/svg+xml">
<style>
  @font-face { font-family: Inter; src: url("fonts/inter.woff2") format("woff2"); font-display: swap; }
  :root { color-scheme: dark; background: #0b0d0e; color: #c4caca; font: 100%/1.65 Inter, system-ui, sans-serif; }
  body { max-width: 45rem; margin: auto; padding: 0 1.25rem 3rem; }
  header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1.5rem 0; }
  .brand { display: flex; align-items: center; gap: .6rem; color: white; font-weight: 750; text-decoration: none; line-height: 1.2; }
  h1, h2 { color: white; letter-spacing: -.035em; line-height: 1.15; }
  h1 { font-size: clamp(2rem, 7vw, 3.25rem); margin: 1em 0 .4em; }
  h2 { margin: 0; font-size: 1.35rem; }
  section { border-top: 1px solid #303434; margin-top: 1.8rem; padding-top: 1.8rem; }
  article:not(:target), article:target ~ .general { display: none; }
  article { margin-top: 1rem; padding: 1.2rem; background: #171a1a; border-left: 3px solid #cefb45; scroll-margin-top: 4rem; overflow-wrap: anywhere; }
  h3 { margin: 0; color: white; font-size: 1.35rem; line-height: 1.25; }
  article p { margin: .6rem 0 0; }
  .report { display: inline-block; margin-top: 1rem; font-weight: 650; }
  .email { overflow-wrap: anywhere; }
  a, summary { color: #cefb45; text-underline-offset: .2em; }
  a:hover, summary:hover { color: white; }
  a:focus-visible, summary:focus-visible { outline: 2px solid #cefb45; outline-offset: 4px; }
  summary { cursor: pointer; }
  pre { white-space: pre-wrap; overflow-wrap: anywhere; padding: 1.25rem; font-size: .875rem; background: #171a1a; }
</style>
</head>
<body>
<header>
  <a class="brand" href="index.html"><img src="${logo}" width="36" height="34" alt="">Awesome Astra Games</a>
  <a href="index.html">Gallery</a>
</header>
<main>
  <h1>Licenses &amp; credits</h1>
  <p>© 2026 Awesome Astra Games contributors. This independent directory links to games hosted by their creators and other platforms.</p>
  <section id="removal">
    <h2>Image credits &amp; removal</h2>
    ${games.map(credit).join('\n    ')}
    <div class="general">
      <p>Choose <strong>Image credits &amp; removal</strong> in a game preview to see its sources and identify the files.</p>${reportLink()}
    </div>
    <p>To correct a credit or request removal, include the game title, affected image, requested change and a public link to the original if available.</p>
    <p>For private requests, email <a class="email" href="mailto:${esc(rightsEmail)}">${esc(rightsEmail)}</a>.</p>${repo ? `
    <p>GitHub issues are public. Keep personal details and confidential documents out of the report.</p>` : ''}
    <p>For submissions, feedback or partnerships, visit <a href="contact/">Contact</a>.</p>
  </section>
  <section>
    <h2>Code</h2>
    <p>The gallery software, build scripts, tests and project workflows use the MIT License. Keep the copyright and permission notices with copies or substantial portions of the software.</p>
    <details><summary>Read the MIT License</summary><pre>${mit}</pre></details>
  </section>
  <section>
    <h2>Catalogue</h2>
    <p>Our original game descriptions, editorial selections and catalogue arrangement are licensed under <a href="${cc}">CC BY 4.0</a>. When sharing, credit Awesome Astra Games and any relevant sources, retain notices, link to the material and license, and indicate changes. See the <a href="${cc}legalcode.en">full terms and warranty disclaimer</a>.</p>
    <p><a href="https://github.com/momozi1996/awesome-gpt-6.3-astra-games#license">Catalogue material</a> © 2026 moyan, <a href="${cc}">CC BY 4.0</a>. We combined entries from multiple sources, revised summaries, regrouped genres, merged duplicates and updated links and credits.</p>
    <p>Each game links to its source. External posts and platform statistics remain outside our license grants.</p>
  </section>
  <section>
    <h2>Images and brands</h2>
    <p>The project licenses exclude the games, screenshots, promotional art, video stills and illustrations. Cinema uses AI to extend game images. Rights in the underlying material remain with the respective owners.</p>
    <p>See the <a href="game-art-MIT.txt">original artwork notices</a> for Strada, Gogh Strike and El Camino de Brochero. Separate third-party elements retain their own terms.</p>
    <p>We reserve rights in the Awesome Astra Games name and gamepad logo. The project licenses grant no trademark rights. Listing a game does not imply endorsement.</p>
  </section>
  <section>
    <h2>Fonts and icons</h2>
    <p>The fonts use the SIL Open Font License 1.1. Read the notices for <a href="styles/press/anton-OFL.txt">Anton</a>, <a href="fonts/barlow-condensed-OFL.txt">Barlow Condensed</a>, <a href="fonts/fredoka-OFL.txt">Fredoka</a>, <a href="fonts/inter-OFL.txt">Inter</a>, <a href="fonts/jersey-10-OFL.txt">Jersey 10</a> and <a href="fonts/space-grotesk-OFL.txt">Space Grotesk</a>.</p>
    <p>The GitHub mark comes from <a href="https://github.com/primer/octicons">Primer Octicons</a>, © 2026 GitHub Inc. See its <a href="icons/octicons-LICENSE.txt">MIT notice</a>.</p>
  </section>
</main>
</body>
</html>
`;
}
