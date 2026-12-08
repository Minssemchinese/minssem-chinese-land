/* Presentation hooks for the existing learning journey. */
(() => {
  'use strict';
  const art = window.MinssemPhase2Art;
  const translate = (ko, en) => document.documentElement.lang === 'en' ? en : ko;
  const svgNS = 'http://www.w3.org/2000/svg';
  const levelCounts = {hsk1: 15, hsk2: 15, hsk3: 18};
  const activityIcons = {
    chooseVocabBtn: 'book-open',
    chooseFlashBtn: 'layers',
    chooseQuizBtn: 'zap',
    chooseMatchBtn: 'puzzle',
    chooseListeningBtn: 'headphones',
    chooseBuilderBtn: 'blocks',
    chooseAssessmentBtn: 'clipboard-check'
  };

  function setLessonArt(target, course, lesson) {
    const unit = art.units[course]?.[lesson];
    target.style.setProperty('--unit-ink', unit?.ink || 'var(--vl-primary)');
    target.style.setProperty('--unit-surface', unit?.surface || 'var(--vl-sage)');
    target.innerHTML = unit?.svg || art.icons['book-open'];
  }

  function svgPath(d, lineClass) {
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', d);
    path.setAttribute('class', lineClass);
    path.setAttribute('vector-effect', 'non-scaling-stroke');
    return path;
  }

  // Split the existing cubic path at the nodes, preserving its control points.
  function drawRoute(svg, earned) {
    const original = svg.querySelector('path:not([class])');
    if (!original) return;
    const segments = original.getAttribute('d').match(/[MCS][^MCS]+/g);
    const coords = command => command.slice(1).trim().split(/\s+/).map(Number);
    let [x, y] = coords(segments[0]);
    let controlX = x;
    let controlY = y;
    const paths = segments.slice(1).map((segment, index) => {
      const values = coords(segment);
      const [a, b, c, d, endX, endY] = segment.startsWith('C')
        ? values
        : [2 * x - controlX, 2 * y - controlY, ...values];
      const path = svgPath(
        `M${x} ${y} C${a} ${b} ${c} ${d} ${endX} ${endY}`,
        earned[index] > 0 ? 'phase2-route-complete' : 'phase2-route-incomplete'
      );
      [x, y, controlX, controlY] = [endX, endY, c, d];
      return path;
    });
    svg.setAttribute('aria-hidden', 'true');
    svg.replaceChildren(...paths);
  }

  function starMarkup(count) {
    return [1, 2, 3].map(n =>
      `<svg viewBox="0 0 24 24" class="phase2-star ${n <= count ? 'earned' : ''}" aria-hidden="true"><path d="${art.starPath}"/></svg>`
    ).join('');
  }

  function decorateMap({container, course, start, progress, playable, summary}) {
    const nodes = [...container.querySelectorAll('.lesson-node')];
    const earned = progress.stars.slice(start - 1, start - 1 + nodes.length);
    const currentIndex = progress.stars.findIndex((stars, i) => !stars && playable(i + 1));
    const currentNode = nodes[currentIndex - (start - 1)];
    drawRoute(container.querySelector('.path-svg'), earned);

    nodes.forEach((node, index) => {
      const lesson = start + index;
      const button = node.querySelector('.node-circle');
      const title = node.querySelector('.node-number');
      title.dataset.unitTitle ||= title.textContent.trim();
      const lessonTitle = window.minssemLessonName?.(course, lesson, document.documentElement.lang) || title.dataset.unitTitle;
      title.dataset.i18nIgnore = '';
      title.textContent = String(lesson).padStart(2, '0') + ' · ' + lessonTitle;
      const starRow = node.querySelector('.node-stars');
      const status = node.querySelector('.node-status');
      const locked = button.classList.contains('locked');
      const complete = earned[index] > 0;
      const isCurrent = node === currentNode && !button.disabled;
      const number = translate(course === 'hsk79' ? `제${lesson}단원` : `제${lesson}과`, `Lesson ${lesson}`);
      const label = locked ? translate('잠김', 'Locked')
        : button.disabled && !complete ? translate('준비 중', 'Coming soon')
        : complete ? translate('완료', 'Completed')
        : isCurrent ? translate('현재 단원', 'Current lesson')
        : translate('학습 가능', 'Available');
      node.dataset.lesson = lesson;
      if(!button.disabled) window.MinssemMotion.bindMapNode(button, course, lesson, progress, playable);
      node.style.left = node.style.left.match(/\d+(?:\.\d+)?%/)?.[0] || node.style.left;
      button.classList.toggle('current', isCurrent);
      button.classList.toggle('completed', complete);
      if (isCurrent) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
      button.dataset.i18nIgnore = '';
      button.setAttribute('aria-label', `${number} · ${lessonTitle} · ${label}`);
      if (locked) button.innerHTML = art.icons.lock;
      else setLessonArt(button, course, lesson);
      status.dataset.i18nIgnore = '';
      status.classList.toggle('phase2-complete', complete);
      status.innerHTML = complete ? art.icons.check : '';
      status.append(label);
      starRow.replaceChildren();
      starRow.hidden = !complete;
      if (complete) {
        starRow.setAttribute('role', 'img');
        starRow.setAttribute('aria-label', translate(`별 ${earned[index]} / 3개`, `${earned[index]} of 3 stars`));
        starRow.innerHTML = starMarkup(earned[index]);
      }
    });

    window.MinssemMotion.showUnlock(nodes, course, progress, playable);
    const stats = progress.range(start, start + nodes.length - 1);
    const meter = summary.querySelector('.progress-track');
    meter.setAttribute('role', 'progressbar');
    meter.setAttribute('aria-label', translate('구역 학습 진행률', 'Area learning progress'));
    meter.setAttribute('aria-valuemin', '0');
    meter.setAttribute('aria-valuemax', String(stats.lessonCount));
    meter.setAttribute('aria-valuenow', String(stats.completed));
    summary.querySelector('.phase2-map-summary')?.remove();
    const note = document.createElement('div');
    note.className = 'phase2-map-summary';
    note.dataset.i18nIgnore = '';
    const location = document.createElement('span');
    location.innerHTML = art.icons.target;
    if (currentIndex >= 0) {
      const label = window.minssemLessonName?.(course, currentIndex + 1, document.documentElement.lang) || String(currentIndex + 1);
      location.append(translate(`현재 학습 위치 · ${label}`, `Current lesson · ${label}`));
    } else {
      location.append(translate('현재 열려 있는 미완료 단원이 없습니다.', 'There are no unfinished lessons open.'));
    }
    const stars = document.createElement('span');
    stars.textContent = translate(`획득한 별 ${stats.stars} / ${stats.maxStars}`, `Stars earned ${stats.stars} / ${stats.maxStars}`);
    note.append(location, stars);
    summary.append(note);
  }

  let refreshMap;
  function attachMap(config) {
    if (!refreshMap) {
      let renderedLanguage = document.documentElement.lang;
      const language = new MutationObserver(() => {
        if (document.documentElement.lang === renderedLanguage) return;
        renderedLanguage = document.documentElement.lang;
        refreshMap?.();
      });
      language.observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
    }
    refreshMap = () => decorateMap(config);
    refreshMap();
  }

  function decorateLesson(course, lesson) {
    setLessonArt(document.getElementById('phase2LessonArt'), course, lesson);
    for (const [id, name] of Object.entries(activityIcons)) {
      const slot = document.querySelector(`#${id} .stage-choice-icon`);
      slot.innerHTML = art.icons[name];
      slot.setAttribute('aria-hidden', 'true');
      slot.dataset.semanticIcon = name;
    }
  }

  function showLevelProgress() {
    let lastScope = '';
    let revision = 0;
    const cards = [...document.querySelectorAll('.grid > a.card.active')];
    const draw = async (card, course, userId, currentRevision) => {
      const stats = await window.MinssemProgress.load({userId, course, lessonCount: levelCounts[course]});
      if (revision !== currentRevision || card.hidden) return;
      const node = document.createElement('div');
      node.className = 'phase2-level-progress';
      const label = document.createElement('span');
      label.textContent = translate(`학습 진행 ${stats.completed} / ${stats.lessonCount}`, `Progress ${stats.completed} / ${stats.lessonCount}`);
      const meter = document.createElement('progress');
      meter.max = stats.lessonCount;
      meter.value = stats.completed;
      meter.setAttribute('aria-label', translate('급수별 학습 진행률', 'Level learning progress'));
      node.append(label, meter);
      card.querySelector('.status').before(node);
      if (stats.completed > 0 && stats.completed < stats.lessonCount) {
        card.querySelector('.status').textContent = translate('이어서 학습하기 →', 'Continue learning →');
      }
    };
    async function refresh() {
      const denied = document.documentElement.matches('.course-access-pending,.course-access-denied');
      const available = denied ? [] : cards.filter(card => !card.hidden);
      const scope = [document.documentElement.lang, ...available.map(card => card.href)].join('|');
      if (scope === lastScope) return;
      lastScope = scope;
      const currentRevision = ++revision;
      document.querySelectorAll('.phase2-level-progress').forEach(node => node.remove());
      if (!available.length) return;
      try {
        const {data, error} = await window.MinssemAuth.getUser();
        if (error || !data?.user || revision !== currentRevision) return;
        await Promise.allSettled(available.map(card => {
          const course = card.getAttribute('href').replace('.html', '');
          return draw(card, course, data.user.id, currentRevision);
        }));
      } catch {
        // The existing course links remain available if progress cannot load.
      }
    }
    const observer = new MutationObserver(refresh);
    observer.observe(document.documentElement, {attributes: true, attributeFilter: ['lang', 'class']});
    cards.forEach(card => observer.observe(card, {attributes: true, attributeFilter: ['hidden']}));
    refresh();
  }

  window.MinssemPhase2 = {decorateMap: attachMap, decorateLesson, showLevelProgress, setLessonArt};
})();
