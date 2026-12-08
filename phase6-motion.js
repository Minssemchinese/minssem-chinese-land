/* Approved motion. All callers have already applied their semantic state. */
(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Map();
  const css = name => getComputedStyle(document.documentElement).getPropertyValue('--vl-motion-' + name).trim();
  const duration = name => Number.parseFloat(css(name));
  const canAnimate = () => !reduced.matches && !document.hidden;
  const lessonKey = 'minssem-motion-lesson';
  const unlockKey = 'minssem-motion-unlock';
  const lifetime = 45 * 60 * 1000;
  const isLessonPage = location.pathname.endsWith('/lesson.html');
  let outgoing;
  let nativeStarted = false;
  let incoming = isLessonPage ? readMarker(lessonKey) : null;
  if (incoming && (Date.now() - incoming.created > 12_000 || performance.getEntriesByType('navigation')[0]?.type === 'reload')) incoming = null;

  function readMarker(key) {
    try {
      const marker = JSON.parse(sessionStorage.getItem(key));
      if (marker && Date.now() - marker.created < lifetime) return marker;
      sessionStorage.removeItem(key);
    } catch {
      // Storage is optional for presentation.
    }
    return null;
  }

  function writeMarker(key, marker) {
    try { sessionStorage.setItem(key, JSON.stringify({...marker, created: Date.now()})); } catch {}
  }

  function removeMarker(key) {
    try { sessionStorage.removeItem(key); } catch {}
  }

  function cancel(target) {
    active.get(target)?.cancel();
  }

  function animate(target, frames, token, easing = 'direct', delay = 0) {
    if (!target) return;
    cancel(target);
    if (!canAnimate() || typeof target.animate !== 'function' || target.closest('[hidden]')) return;
    const time = duration(token);
    if (!time) return;
    const animation = target.animate(frames, {duration: time, easing: css(easing), delay});
    active.set(target, animation);
    const cleanup = () => { if (active.get(target) === animation) active.delete(target); };
    animation.finished.then(cleanup, cleanup);
  }

  function fade(target, token = 'word-flash') {
    animate(target, [{opacity: .8}, {opacity: 1}], token);
  }

  function stroke(target, token = 'correct') {
    const path = target?.querySelector('path');
    if (!path) return;
    path.setAttribute('pathLength', '1');
    animate(path, [
      {strokeDasharray: '1', strokeDashoffset: '1'},
      {strokeDasharray: '1', strokeDashoffset: '0'}
    ], token, token === 'unlock' ? 'standard' : 'direct');
  }

  function pronounce(button, playing) {
    const paths = [...button.querySelectorAll('svg path')].slice(1);
    paths.forEach((path, i) => {
      cancel(path);
      if (playing) animate(path, [{opacity: .42}, {opacity: 1}], 'pronounce', 'standard', i * duration('wave-gap'));
    });
  }

  function cancelAll() {
    for (const animation of active.values()) animation.cancel();
    active.clear();
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAll(); });
  reduced.addEventListener?.('change', () => { if (reduced.matches) cancelAll(); });
  window.addEventListener('pagehide', cancelAll);

  function lessonMatches(url, marker) {
    if (!url || !marker) return false;
    const target = new URL(url, location.href);
    return target.origin === location.origin && target.pathname.endsWith('/lesson.html') &&
      (!target.searchParams.has('course') || target.searchParams.get('course') === marker.course) &&
      Number(target.searchParams.get('lesson')) === marker.lesson;
  }

  function readyArt() {
    const art = document.getElementById('phase2LessonArt');
    if (document.documentElement.matches('.course-access-pending,.course-access-denied') ||
        !art?.querySelector('svg') || art.closest('[hidden]')) return null;
    return art;
  }

  function fallback(art) {
    if (!incoming || incoming.faded || !art || !canAnimate()) return;
    incoming.faded = true;
    fade(art, 'fallback');
  }

  function markShared(target, transition) {
    target.dataset.vlShared = '';
    transition.finished.then(cleanup, cleanup);
    function cleanup() { delete target.dataset.vlShared; }
  }

  window.addEventListener('pageswap', event => {
    const transition = event.viewTransition;
    if (!transition) return;
    if (!canAnimate() || !lessonMatches(event.activation?.entry?.url, outgoing) || !outgoing?.button.isConnected) {
      transition.skipTransition();
      return;
    }
    markShared(outgoing.button, transition);
  });

  window.addEventListener('pagereveal', event => {
    const transition = event.viewTransition;
    if (!transition) return;
    const source = window.navigation?.activation?.from?.url || document.referrer || location.href;
    const fromMap = /\/hsk(?:[123]|79)\.html$/.test(new URL(source).pathname);
    if (!canAnimate() || !fromMap || !lessonMatches(location.href, incoming) ||
        incoming.course !== window.MinssemCourse?.id ||
        document.documentElement.classList.contains('course-access-denied')) {
      transition.skipTransition();
      return;
    }
    let art = readyArt();
    let preview;
    if (!art) {
      // Only the public SVG participates while the existing lesson gate resolves.
      preview = document.getElementById('vlLessonPreview');
      if (!preview) { transition.skipTransition(); return; }
      window.MinssemPhase2.setLessonArt(preview, incoming.course, incoming.lesson);
      preview.hidden = false;
      art = preview;
    }
    nativeStarted = true;
    markShared(art, transition);
    function closePreview() { if (preview) preview.hidden = true; }
    transition.finished.then(closePreview, closePreview);
    transition.ready.catch(() => {
      nativeStarted = false;
      closePreview();
      fallback(readyArt());
    });
  });

  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    outgoing = null;
    incoming = null;
    const preview = document.getElementById('vlLessonPreview');
    if (preview) preview.hidden = true;
    document.querySelectorAll('[data-vl-shared]').forEach(node => delete node.dataset.vlShared);
  });

  function lessonReady(course, lesson) {
    if (!lessonMatches(location.href, incoming) || incoming.course !== course || incoming.lesson !== lesson) return;
    removeMarker(lessonKey);
    if (incoming.scheduled) return;
    incoming.scheduled = true;
    const tryFade = () => {
      if (!incoming || nativeStarted || !canAnimate()) return;
      const art = readyArt();
      if (art) {
        fallback(art);
        return;
      }
      if (document.documentElement.classList.contains('course-access-pending')) {
        const observer = new MutationObserver(() => {
          if (document.documentElement.classList.contains('course-access-pending')) return;
          observer.disconnect();
          const visibleArt = readyArt();
          if (!nativeStarted) fallback(visibleArt);
        });
        observer.observe(document.documentElement, {attributes: true, attributeFilter: ['class']});
        window.addEventListener('pagehide', () => observer.disconnect(), {once: true});
      }
    };
    requestAnimationFrame(() => requestAnimationFrame(tryFade));
  }

  function bindMapNode(button, course, lesson, progress, playable) {
    if (button.dataset.motionBound) return;
    button.dataset.motionBound = 'true';
    button.addEventListener('click', () => {
      outgoing = {course, lesson, button};
      writeMarker(lessonKey, {course, lesson});
      const next = lesson + 1;
      if (next <= progress.lessonCount && !playable(next) && !progress.isLessonUnlocked(next)) {
        writeMarker(unlockKey, {course, owner: progress.userId, lesson: next});
      } else removeMarker(unlockKey);
    }, {capture: true});
  }

  function showUnlock(nodes, course, progress, playable) {
    const marker = readMarker(unlockKey);
    if (!marker || marker.course !== course || marker.owner !== progress.userId) return;
    const target = nodes.find(node => Number(node.dataset.lesson) === marker.lesson);
    if (!target || !playable(marker.lesson) || !progress.isLessonUnlocked(marker.lesson)) return;
    removeMarker(unlockKey);
    const status = target.querySelector('.node-status');
    if (status.querySelector('svg')) return;
    const check = document.createElement('span');
    check.className = 'vl-unlock-check';
    check.innerHTML = window.MinssemPhase2Art.icons.check;
    status.prepend(check);
    stroke(check, 'unlock');
  }

  window.MinssemMotion = {fade, stroke, pronounce, lessonReady, bindMapNode, showUnlock,
    scrollBehavior: () => reduced.matches ? 'instant' : 'smooth'};
})();
