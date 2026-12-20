// One dialog serves both the catalogue and the spotlights. The game data
// comes from the corresponding card so links and credits cannot diverge.
export function gamePreview({ icon, external }) {
  return `<dialog id="game-preview" aria-labelledby="preview-title" aria-describedby="preview-description">
  <div class="preview-top">
    <span id="preview-kind"></span>
    <button type="button" id="reroll" hidden>${icon('dice')}Try another</button>
    <button type="button" id="preview-copy" title="Copy the game's direct link">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2"/></svg>
      <span aria-live="polite">Copy link</span>
    </button>
    <button type="button" id="preview-close" autofocus aria-label="Close preview">${icon('close')}</button>
  </div>
  <label id="preview-manual" hidden>Copy this game link manually
    <input type="url" readonly>
  </label>
  <div class="preview-main">
    <div class="preview-media"><img id="preview-image" alt=""></div>
    <div class="preview-content">
      <p class="preview-meta"><span id="preview-genre"></span><span id="preview-model"></span></p>
      <h2 id="preview-title" aria-live="polite"></h2>
      <div class="preview-attribution"><span id="preview-maker"></span><a id="preview-source" ${external}>Source ${icon('arrow')}</a></div>
      <p id="preview-description"></p>
      <p id="preview-access" hidden></p>
      <p id="preview-controls" hidden>Controls <span></span></p>
      <div class="preview-actions">
        <a id="preview-play" class="primary" ${external}>${icon('play')}<span>Play now</span></a>
        <button type="button" id="preview-save" aria-pressed="false">${icon('heart')}<span>Favorite</span></button>
      </div>
      <p class="preview-destination">Opens <span></span> in a new tab</p>
      <p id="preview-engagement" hidden><span></span><time></time></p>
      <div class="preview-links">
        <a id="preview-page" href="">Game details ${icon('right')}</a>
        <a id="preview-credits" ${external}><span>Image credits &amp; removal</span> ${icon('arrow')}</a>
      </div>
    </div>
  </div>
</dialog>`;
}
