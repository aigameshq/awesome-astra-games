export function genreMenu({ icon }) {
  return `<template id="genre-triggers">
  <button type="button" id="browse-genres" aria-haspopup="dialog" aria-controls="genre-menu">Genres${icon('down')}</button>
  <button type="button" id="expand-genres" aria-label="Show all genres" aria-haspopup="dialog" aria-controls="genre-menu"><span>More</span>${icon('down')}</button>
</template>
<dialog id="genre-menu" aria-labelledby="genre-menu-title">
  <div class="genre-menu-head">
    <h2 id="genre-menu-title">Browse genres</h2>
    <button type="button" aria-label="Close genre menu">${icon('close')}</button>
  </div>
  <div class="genre-options"></div>
</dialog>`;
}
