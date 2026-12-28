// Hash routes remain the source of truth. The shell, dialog and bottom bar stay in place.
(() => {
  'use strict';
  const view = document.getElementById('v');
  if (!view) return;
  const tabs = ['', 'find', 'chats', 'me'];
  const indexOf = route => tabs.indexOf(route === 's' ? 'find' : route);
  const key = () => location.hash.split('?')[0] || '#/';
  const dirty = new WeakSet();
  let current, gesture, timer, lastSearch = '#/find';

  function direction(next) {
    if (current.tab >= 0 && next.tab >= 0 && current.tab !== next.tab)
      return next.tab > current.tab ? 'next' : 'back';
    if (next.index < current.index) return 'back';
    if (next.index > current.index) return 'next';
    // Older WebViews don't expose the navigation index.
    return next.tab >= 0 && (current.tab < 0 || next.route === 'find') ||
      current.path.startsWith(next.path + '/') ? 'back' : 'next';
  }

  window.hbScene = (route, keep, signedIn = false) => {
    const next = { route, tab: indexOf(route), path: key(), index: window.navigation?.currentEntry?.index, signedIn };
    gesture = null;
    clearTimeout(timer);
    delete view.dataset.enter;
    if (next.tab === 1) lastSearch = location.hash;
    if (current?.signedIn && !signedIn) lastSearch = '#/find';
    if (current && !keep && next.path !== current.path &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      view.dataset.enter = direction(next);
      timer = setTimeout(() => { delete view.dataset.enter; }, 340);
    }
    current = next;
  };

  const controls = 'input, textarea, select, [contenteditable], [role="slider"]';
  const reserved = controls + ', button, label, video, audio, dialog, .featured, .gs, .chips, .gal, .ths, [data-no-swipe]';
  function interactive(el) {
    if (el.closest(reserved)) return true;
    for (let node = el; node && node !== view; node = node.parentElement) {
      if (node.scrollWidth > node.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(node).overflowX)) return true;
    }
    return false;
  }
  function markDirty(event) {
    const form = event.target.closest('form');
    if (form && form.dataset.f !== 'wiz') dirty.add(form);
  }
  view.addEventListener('input', markDirty);
  view.addEventListener('change', markDirty);
  view.addEventListener('click', e => { if (e.target.closest('[data-a="noPic"]')) markDirty(e); });

  // Observe completed swipes only. Native scrolling, pinch zoom and edge-back remain available.
  const passive = { passive: true };
  view.addEventListener('touchstart', e => {
    gesture = null;
    if (!current || current.tab < 0 || current.path !== key() || e.touches.length !== 1 ||
        document.querySelector('dialog[open]') || document.activeElement?.matches(controls) ||
        interactive(e.target) || [...view.querySelectorAll('form')].some(f => dirty.has(f))) return;
    const { clientX: x, clientY: y } = e.touches[0];
    if (x < 32 || x > innerWidth - 32) return;
    gesture = { x, y, at: e.timeStamp, hash: location.hash };
  }, passive);
  view.addEventListener('touchmove', e => {
    if (!gesture) return;
    if (e.touches.length !== 1) { gesture = null; return; }
    const point = e.touches[0], dy = Math.abs(point.clientY - gesture.y);
    if (dy > 12 && dy > Math.abs(point.clientX - gesture.x)) gesture = null;
  }, passive);
  view.addEventListener('touchcancel', () => { gesture = null; }, passive);
  view.addEventListener('touchend', e => {
    const from = gesture;
    gesture = null;
    if (!from || e.touches.length || e.changedTouches.length !== 1 || e.timeStamp - from.at > 650 ||
        from.hash !== location.hash || document.querySelector('dialog[open]') || window.getSelection()?.toString()) return;
    const dx = e.changedTouches[0].clientX - from.x, dy = e.changedTouches[0].clientY - from.y;
    if (Math.abs(dx) < Math.min(110, Math.max(64, innerWidth * 0.2)) || Math.abs(dx) < 1.8 * Math.abs(dy)) return;
    const step = dx < 0 ? 1 : -1;
    let i = current.tab + step;
    if (!current.signedIn && tabs[i] === 'chats') i += step;
    if (i < 0 || i >= tabs.length) return;
    const target = i === 1 ? lastSearch : '#/' + tabs[i];
    // A reverse swipe can return to the actual previous entry, retaining query and scroll history.
    const nav = window.navigation;
    if (nav?.currentEntry && nav.entries) {
      const href = new URL(target, location.href).href;
      const previous = nav.entries().find(entry => entry.index === nav.currentEntry.index - 1);
      if (previous?.sameDocument && previous.url === href) return history.back();
    }
    location.hash = target;
  }, passive);
})();
