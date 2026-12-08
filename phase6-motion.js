/* Approved motion. All callers have already applied their semantic state. */
(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Map();
  const css = name => getComputedStyle(document.documentElement).getPropertyValue('--vl-motion-' + name).trim();
  const duration = name => Number.parseFloat(css(name));
  const canAnimate = () => !reduced.matches && !document.hidden;
  const lessonKey = 'minssem-motion-lesson';
  const mapKey = 'minssem-motion-map';
  const unlockKey = 'minssem-motion-unlock';
  const lifetime = 45 * 60 * 1000;
  const isLessonPage = location.pathname.endsWith('/lesson.html');
  let outgoing;
  let returning;
  let restored = false;
  let nativeReturn = false;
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
    return animation;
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

  function destinationMatches(url, marker) {
    return Boolean(url && marker && new URL(url, location.href).href === marker.map);
  }

  function returnJourney(source, historyTraversal = false) {
    if (!returning) {
      const marker = readMarker(mapKey);
      if (destinationMatches(location.href, marker) && (historyTraversal || lessonMatches(source, marker))) {
        returning = marker;
      }
    }
    return returning;
  }

  function navigationSource() {
    return window.navigation?.activation?.from?.url || document.referrer;
  }

  function returnArea(progress) {
    const historyTraversal = performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
    const marker = returnJourney(navigationSource(), historyTraversal);
    if (!restored && marker?.course === progress.course && marker.owner === progress.userId) {
      return marker.start;
    }
  }

  function restoreMap(nodes, start, progress) {
    if (returnArea(progress) !== start) return false;
    const target = nodes.find(node => Number(node.dataset.lesson) === returning.lesson);
    const button = target?.querySelector('.node-circle:not(:disabled)');
    restored = true;
    removeMarker(mapKey);
    if (!button) return false;
    // Anchor to the same node if fonts, orientation or viewport changed.
    window.scrollTo({top: window.scrollY + button.getBoundingClientRect().top - returning.top, behavior: 'instant'});
    button.focus({preventScroll: true});
    requestAnimationFrame(() => {
      if (!nativeReturn && button.isConnected) fade(button, 'fallback');
    });
    return true;
  }

  document.addEventListener('click', event => {
    if (!isLessonPage || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    const marker = readMarker(mapKey);
    const map = window.MinssemCourse?.map;
    if (!link || !map || !lessonMatches(location.href, marker) ||
        new URL(link.href).href !== new URL(map, location.href).href) return;
    const previousMap = new URL(marker.map, location.href);
    const expectedMap = new URL(map, location.href);
    if (previousMap.origin === expectedMap.origin && previousMap.pathname === expectedMap.pathname &&
        previousMap.searchParams.get('section') === expectedMap.searchParams.get('section')) {
      link.href = previousMap.href;
    }
  });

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
    const destination = event.activation?.entry?.url;
    const marker = isLessonPage && readMarker(mapKey);
    if (canAnimate() && lessonMatches(location.href, marker) && destinationMatches(destination, marker)) {
      const art = readyArt();
      if (art && art.getBoundingClientRect().bottom > 0 && art.getBoundingClientRect().top < innerHeight) {
        markShared(art, transition);
      } else transition.skipTransition();
      return;
    }
    if (!canAnimate() || !lessonMatches(destination, outgoing) || !outgoing?.button.isConnected) {
      transition.skipTransition();
      return;
    }
    markShared(outgoing.button, transition);
  });

  window.addEventListener('pagereveal', event => {
    const transition = event.viewTransition;
    if (!transition) return;
    const source = navigationSource() || location.href;
    if (!isLessonPage) {
      const marker = returnJourney(source);
      if (!canAnimate() || !marker || marker.width !== innerWidth || marker.height !== innerHeight ||
          marker.top < 0 || marker.top + marker.size > innerHeight) {
        transition.skipTransition();
        return;
      }
      // The real path is still gated by its usual progress check. Only public art
      // participates in the snapshot while the map is loading.
      const preview = document.createElement('div');
      preview.className = 'node-circle vl-return-preview';
      preview.setAttribute('aria-hidden', 'true');
      preview.style.inset = marker.top + 'px auto auto ' + marker.left + 'px';
      window.MinssemPhase2.setLessonArt(preview, marker.course, marker.lesson);
      document.body.append(preview);
      nativeReturn = true;
      markShared(preview, transition);
      transition.finished.then(() => preview.remove(), () => preview.remove());
      transition.ready.catch(() => { nativeReturn = false; preview.remove(); });
      return;
    }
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
    if (!isLessonPage) returnJourney(navigationSource(), true);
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

  function bindMapNode(button, course, lesson, start, progress, playable) {
    if (button.dataset.motionBound) return;
    button.dataset.motionBound = 'true';
    button.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      returning = null;
      restored = false;
      nativeReturn = false;
      const rect = button.getBoundingClientRect();
      writeMarker(mapKey, {map: location.href, course, lesson, start, owner: progress.userId,
        width: innerWidth, height: innerHeight, top: rect.top, left: rect.left, size: rect.height});
      outgoing = {course, lesson, button};
      writeMarker(lessonKey, {course, lesson});
      const next = lesson + 1;
      if (next <= progress.lessonCount && !playable(next) && !progress.isLessonUnlocked(next)) {
        writeMarker(unlockKey, {course, owner: progress.userId, lesson: next});
      } else removeMarker(unlockKey);
    }, {capture: true});
  }

  function showUnlock(nodes, svg, course, progress, playable) {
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
    const segment = svg.querySelectorAll('[data-vl-route]')[nodes.indexOf(target) - 1];
    if (!segment || !canAnimate()) return;
    // The confirmed path is already solid. Cover it briefly with a matching
    // surface stroke, then uncover only this segment from the completed node.
    const cover = segment.cloneNode(false);
    cover.removeAttribute('data-vl-route');
    cover.setAttribute('class', 'vl-unlock-cover');
    cover.setAttribute('pathLength', '1');
    segment.after(cover);
    const drawing = animate(cover, [
      {strokeDasharray: '1 1', strokeDashoffset: '0'},
      {strokeDasharray: '1 1', strokeDashoffset: '-1'}
    ], 'unlock', 'standard');
    if (drawing) drawing.finished.then(() => cover.remove(), () => cover.remove());
    else cover.remove();
  }

  function step(target, direction) {
    animate(target, [{transform: 'translateX(' + (direction * 8) + 'px)'}, {transform: 'none'}], 'word-flash');
  }

  window.MinssemMotion = {fade, stroke, pronounce, lessonReady, bindMapNode, showUnlock, returnArea, restoreMap, step, cancel,
    scrollBehavior: () => reduced.matches ? 'instant' : 'smooth'};
})();
