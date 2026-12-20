// Enhance detail, contact and recovery pages. Links work without JS.
(() => {
  const $ = (selector) => document.querySelector(selector);
  const root = document.documentElement;
  const site = $('.brand').href;
  const mark = $('.brand-mark');
  const logos = JSON.parse(mark.dataset.logos);
  const themeKey = 'astra:theme';
  const picker = $('.theme-switcher');
  const toggle = $('#theme-toggle');
  const panel = $('#theme-panel');
  const choices = [...picker.querySelectorAll('[data-theme-choice]')];
  const themeLinks = [...document.links].filter(link =>
    link.href.startsWith(site) && link.pathname.endsWith('/') && !link.target);

  function applyTheme(name) {
    root.dataset.theme = name;
    mark.src = new URL(logos[name], site);
    $('link[rel="icon"]').href = mark.src;
    $('meta[name="color-scheme"]').content = getComputedStyle(root).colorScheme;
    for (const choice of choices) {
      const active = choice.dataset.themeChoice === name;
      choice.setAttribute('aria-pressed', active);
      if (active) toggle.setAttribute('aria-label', 'Choose theme, current theme ' + choice.textContent.trim());
    }
    // Preserve an explicit shared theme without changing the recipient's saved default.
    if (new URLSearchParams(location.search).has('theme')) {
      for (const link of themeLinks) {
        const url = new URL(link.href);
        url.searchParams.set('theme', name);
        link.href = url;
      }
    }
  }
  function openPanel(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', open);
    if (open) panel.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
  }
  function closePanel() {
    openPanel(false);
    toggle.focus({ preventScroll: true });
  }
  toggle.addEventListener('click', () => openPanel(panel.hidden));
  $('#theme-close').addEventListener('click', closePanel);
  for (const choice of choices) {
    choice.addEventListener('click', () => {
      const name = choice.dataset.themeChoice;
      closePanel();
      try { localStorage.setItem(themeKey, name); } catch { /* Keep using the URL. */ }
      const url = new URL(location.href);
      url.searchParams.set('theme', name);
      try { history.replaceState(history.state, '', url); } catch { /* Local file preview. */ }
      applyTheme(name);
    });
  }
  picker.addEventListener('keydown', (event) => {
    if (panel.hidden) return;
    if (event.key === 'Escape') return closePanel();
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 2, ArrowUp: -2 }[event.key];
    const index = choices.indexOf(event.target);
    if (step && index >= 0) {
      event.preventDefault();
      choices[(index + step + choices.length) % choices.length].focus();
    }
  });
  for (const type of ['click', 'focusin']) {
    document.addEventListener(type, ({ target }) => {
      if (!panel.hidden && !picker.contains(target)) openPanel(false);
    });
  }
  applyTheme(root.dataset.theme);
  window.addEventListener('storage', (event) => {
    if (event.key !== themeKey && event.key !== null) return;
    if (new URLSearchParams(location.search).has('theme')) return;
    applyTheme(Object.hasOwn(logos, event.newValue) ? event.newValue : 'cinema');
  });
  root.classList.add('js');

  const bookmark = $('[data-bookmark]');
  if (!bookmark) return;
  const related = [...document.querySelectorAll('.related .card-thumb')];
  $('#detail-shuffle')?.addEventListener('click', () => {
    location.assign(related[Math.floor(Math.random() * related.length)].href);
  });

  const key = 'astra:saved';
  const slug = bookmark.dataset.bookmark;
  const status = $('#save-status');
  let saved = new Set();
  let pending = false;
  function refresh() {
    const active = saved.has(slug);
    bookmark.setAttribute('aria-pressed', active);
    bookmark.querySelector('span').textContent = active ? 'Favorited' : 'Favorite';
  }
  function sync() {
    try {
      const stored = JSON.parse(localStorage.getItem(key) || '[]');
      const latest = new Set(Array.isArray(stored) ? stored : []);
      // Merge other tabs' edits without losing this page's unsaved toggle.
      if (pending) {
        if (saved.has(slug)) latest.add(slug);
        else latest.delete(slug);
      }
      saved = latest;
    } catch { return false; }
    refresh();
    return true;
  }
  function save(active) {
    const readable = sync();
    if (active) saved.add(slug);
    else saved.delete(slug);
    // Never replace the user's saved list when a privacy rule prevents reading it.
    pending = true;
    if (readable) {
      try {
        localStorage.setItem(key, JSON.stringify([...saved]));
        pending = false;
      } catch { /* Storage is full. Keep this page's in-memory selection. */ }
    }
    refresh();
    status.textContent = pending ? 'Storage unavailable. This change lasts only on this page.' : '';
  }
  bookmark.addEventListener('click', () => {
    const active = !saved.has(slug);
    if (navigator.locks) navigator.locks.request(key, () => save(active));
    else save(active);
  });
  window.addEventListener('storage', (event) => {
    if (event.key === key || event.key === null) sync();
  });
  window.addEventListener('pageshow', (event) => { if (event.persisted) sync(); });
  sync();
})();
