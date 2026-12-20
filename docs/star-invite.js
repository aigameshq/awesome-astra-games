(() => {
  const $ = selector => document.querySelector(selector);
  const star = $('.repo-star');
  // The theme comparison view and unconfigured public builds have no Star link.
  if (star.hidden || window !== window.top) return;

  const invite = $('#star-invite');
  const action = $('#invite-action');
  const demo = star.hasAttribute('data-local-preview') && new URLSearchParams(location.search).get('preview') === 'star';
  const key = 'astra:star-invite';
  const day = 24 * 60 * 60 * 1000;
  const maxInvites = 3;
  const played = new Set();
  let waiting = false;
  let timer;
  let previousFocus;
  let shown = false;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  // Clear both the viewport inset and the card's shadow.
  const offscreen = 'translateX(calc(100% + var(--invite-right) + 48px))';

  // Return the number already shown, or null while a reminder is suppressed.
  function priorInvites(engaged) {
    if (demo) return 0;
    try {
      const value = localStorage.getItem(key);
      if (!value) return 0;
      if (value === 'never' || value === 'visited') return null;
      if (value === 'shown') {
        // Older versions recorded one impression without its date.
        remember(JSON.stringify({ count: 1, lastShown: Date.now() }));
        return null;
      }
      const { count, lastShown } = JSON.parse(value);
      if (!Number.isInteger(count) || count < 1 || count >= maxInvites || !Number.isFinite(lastShown)) return null;
      return Date.now() - lastShown >= (engaged ? day : 3 * day) ? count : null;
    } catch { return null; }
  }

  function remember(state) {
    if (demo) return true;
    try { localStorage.setItem(key, state); return true; }
    catch { return false; } // Avoid repeated prompts when we cannot save preferences.
  }

  function dismiss() {
    if (invite.hidden || invite.inert) return;
    if (invite.contains(document.activeElement)) {
      const target = previousFocus?.isConnected && previousFocus !== document.body ? previousFocus : $('#explore');
      target.focus({ preventScroll: true });
    }
    invite.inert = true;
    const hide = () => { invite.hidden = true; };
    if (reducedMotion.matches || document.hidden) return hide();
    // Escape may arrive before the entrance animation has settled.
    const exit = invite.animate([
      { transform: getComputedStyle(invite).transform },
      { transform: offscreen },
    ], { duration: 230, easing: 'cubic-bezier(.4, 0, .8, .5)' });
    exit.finished.then(hide, hide);
  }

  function ready() {
    return !document.hidden && (demo || document.hasFocus()) && innerHeight >= 420 &&
      !$('dialog[open], #theme-panel:not([hidden]), .repo-star[aria-expanded=true], input:focus, select:focus');
  }

  // Choose a clear spot before sliding in, then stay put while the visitor scrolls.
  function placeInvite() {
    if (invite.hidden || invite.inert) return;
    invite.style.removeProperty('bottom');
    invite.classList.toggle('compact', innerWidth <= 760 || innerHeight <= 740);
    const controls = document.querySelectorAll(
      'main #surprise, .spotlight-actions, .spotlight-text, .deck, .preview-label, .press-caption, .toolbar, .library .rail'
    );
    const bounds = Array.from(controls, el => el.getBoundingClientRect()).sort((a, b) => b.top - a.top);
    // Try a smaller card first. If needed, lift it just above the controls.
    const clearTop = () => {
      const { offsetLeft: left, offsetHeight: height } = invite;
      let top = invite.offsetTop;
      for (const rect of bounds) {
        if (rect.right > left && rect.bottom > top && rect.top < top + height) {
          top = rect.top - height - 8;
        }
      }
      return top;
    };
    if (clearTop() < invite.offsetTop) {
      invite.classList.add('compact');
      const top = clearTop();
      if (top < invite.offsetTop && top > $('header').offsetHeight) {
        invite.style.bottom = `${innerHeight - top - invite.offsetHeight}px`;
      }
    }
  }

  function show() {
    if (!waiting || !ready()) return;
    waiting = false;
    // A favorite can be undone or another tab can opt out during the delay.
    const count = priorInvites(played.size >= 3 || Number($('#saved-count').textContent) >= 2);
    if (count === null || !remember(JSON.stringify({ count: count + 1, lastShown: Date.now() }))) return;
    if (count > 0) {
      $('#invite-title').textContent = 'Enjoying Awesome Astra Games?';
      $('#invite-copy').textContent = 'A star helps more players find these games.';
    }
    previousFocus = document.activeElement;
    shown = true;
    invite.hidden = false;
    placeInvite();
    if (!reducedMotion.matches) {
      invite.animate([
        { transform: offscreen },
        { transform: 'translateX(0)' },
      ], { duration: 360, easing: 'cubic-bezier(.2, .85, .3, 1)' });
    }
    $('#status').textContent = 'You can star Awesome Astra Games on GitHub. Press Escape to dismiss.';
  }

  // Restart the quiet period after a dialog closes or the player returns from a game.
  function schedule() {
    if (!waiting) return;
    clearTimeout(timer);
    if (ready()) timer = setTimeout(show, demo ? 0 : 1000);
  }

  function requestInvite(engaged) {
    if (shown || priorInvites(engaged) === null) return;
    waiting = true;
    schedule();
  }

  document.addEventListener('favoriteadded', () => {
    if (Number($('#saved-count').textContent) >= 2) requestInvite(true);
  });
  document.addEventListener('click', event => {
    if (event.composedPath().includes(invite)) return;
    const link = event.target.closest('a');
    if (link?.matches('.repo-star, .repo-link')) {
      waiting = false;
      remember('visited');
      dismiss();
    } else if (link?.matches('.feature-play, .pick-play, #preview-play') && !event.defaultPrevented) {
      if (played.add(link.href).size >= 3) requestInvite(true);
    } else schedule();
  });
  document.addEventListener('close', schedule, true);
  document.addEventListener('focusout', schedule);
  document.addEventListener('visibilitychange', schedule);
  window.addEventListener('focus', schedule);
  window.addEventListener('resize', schedule);
  window.addEventListener('resize', placeInvite);
  document.addEventListener('themechange', placeInvite);
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('storage', event => {
    if (event.key === key && event.newValue && !demo) {
      waiting = false;
      dismiss();
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !$('dialog[open], #theme-panel:not([hidden]), .repo-star[aria-expanded=true]')) dismiss();
  }, true);
  $('#invite-close').addEventListener('click', dismiss);
  $('#invite-never').addEventListener('click', () => {
    remember('never');
    dismiss();
  });
  action.addEventListener('click', () => {
    if (action.hasAttribute('href')) {
      remember('visited');
      dismiss();
    } else {
      invite.classList.add('local-info');
      $('#invite-copy').textContent = 'Local preview. The GitHub link will be available after publishing.';
      action.textContent = 'Got it';
      action.addEventListener('click', dismiss, { once: true });
    }
  }, { once: true });

  requestInvite(false);
})();
