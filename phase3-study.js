/* Presentation for the existing word study and flashcard stages. */
(() => {
  'use strict';

  const element = id => document.getElementById(id);
  const english = () => localStorage.getItem('minssem-language') === 'en';
  const translate = (ko, en) => english() ? en : ko;
  const layouts = {
    word: {
      section: 'vocabSection', word: 'hanzi', meaning: 'meaningEn',
      progress: 'progressFill', previous: 'prevBtn', next: 'nextBtn', note: 'soundNote'
    },
    flash: {
      section: 'flashSection', word: 'flashHanzi', meaning: 'flashEn',
      progress: 'flashProgress', previous: 'flashPrevBtn', next: 'flashNextBtn', note: 'flashSoundNote'
    }
  };
  const ready = () => translate('발음 듣기', 'Listen');

  function render(mode, index, total, direction = 0) {
    const ui = layouts[mode];
    const section = element(ui.section);
    const hanzi = element(ui.word);
    // Count visible characters, excluding word spacing.
    hanzi.classList.toggle('study-long-expression', [...hanzi.textContent.replace(/\s/g, '')].length >= 7);
    const language = english() ? 'en' : 'ko';
    element(ui.meaning).lang = language;
    section.querySelector('[data-study-meaning-label]').textContent = translate('한국어 뜻', 'English meaning');
    const progress = element(ui.progress).parentElement;
    progress.setAttribute('aria-valuemax', String(total));
    progress.setAttribute('aria-valuenow', String(index + 1));
    const previous = element(ui.previous).querySelector('[data-study-label]');
    const next = element(ui.next).querySelector('[data-study-label]');
    previous.dataset.i18nIgnore = '';
    next.dataset.i18nIgnore = '';
    previous.textContent = translate('이전', 'Previous');
    next.textContent =
      index === total - 1 ? translate('학습 완료', 'Finish') : translate('다음', 'Next');
    element(ui.note).dataset.studyAudio = 'ready';
    element(ui.note).textContent = ready();
    element(ui.progress).style.setProperty("--vl-study-progress", (index + 1) / total);
    const content = mode === 'word' ? hanzi.closest('.word-card') : element('flashCard');
    window.MinssemMotion.cancel(content);
    if (direction) window.MinssemMotion.step(content, direction);
  }

  function showFace(revealed, animate = false) {
    const card = element('flashCard');
    element('flashFaceLabel').textContent = revealed ? translate('뒷면', 'Back') : translate('앞면', 'Front');
    window.MinssemAssessmentUI.setIcon(element('flashFaceIcon'), revealed ? 'flip-horizontal-2' : 'layers');
    card.querySelector('.study-flash-definition').setAttribute('aria-hidden', String(!revealed));
    const pinyin = element('flashPinyin');
    const definition = card.querySelector('.study-flash-definition');
    pinyin.setAttribute('aria-hidden', String(!revealed));
    for (const part of [pinyin, definition]) {
      window.MinssemMotion.cancel(part);
      if (revealed && animate) window.MinssemMotion.fade(part);
    }
  }

  function showAudioState(button, note) {
    const label = button.querySelector('[data-study-audio-label]');
    function sync() {
      const state = note.dataset.studyAudio || 'ready';
      if (state !== button.dataset.audioState) window.MinssemMotion.pronounce(button, state === 'playing');
      button.dataset.audioState = state;
      label.textContent = state === 'playing' ? translate('재생 중', 'Playing')
        : state === 'loading' ? translate('준비 중', 'Loading')
        : state === 'error' ? translate('다시 시도', 'Try again') : ready();
      button.setAttribute('aria-busy', String(state === 'loading'));
      button.setAttribute('aria-label', label.textContent);
    }
    const observer = new MutationObserver(sync);
    observer.observe(note, {attributes: true, attributeFilter: ['data-study-audio']});
    sync();
  }

  function enableFlashSwipe(move) {
    if (new URLSearchParams(location.search).get('motionSwipe') !== '1') return;
    const card = element('flashCard');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let gesture;
    let suppressClick = false;
    card.classList.add('study-swipe-enabled');

    card.addEventListener('pointerdown', event => {
      suppressClick = false;
      if (!event.isPrimary || event.pointerType !== 'touch' ||
          event.clientX < 24 || event.clientX > innerWidth - 24) return;
      gesture = {id: event.pointerId, x: event.clientX, y: event.clientY, horizontal: false};
    });
    card.addEventListener('pointermove', event => {
      if (gesture?.id !== event.pointerId) return;
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;
      if (!gesture.horizontal && Math.max(Math.abs(dx), Math.abs(dy)) >= 10) {
        if (Math.abs(dx) < Math.abs(dy) * 1.3) { gesture = null; return; }
        gesture.horizontal = true;
        window.MinssemMotion.cancel(card);
        card.setPointerCapture(event.pointerId);
      }
      if (gesture.horizontal && !reduced.matches) {
        card.style.transform = 'translateX(' + Math.max(-72, Math.min(72, dx)) + 'px)';
      }
    });
    function end(event) {
      if (gesture?.id !== event.pointerId) return;
      const dx = event.clientX - gesture.x;
      const offset = Math.max(-72, Math.min(72, dx));
      const dragged = gesture.horizontal;
      gesture = null;
      card.style.removeProperty('transform');
      if (!dragged || event.type !== 'pointerup') return;
      suppressClick = true;
      const threshold = Math.max(44, card.clientWidth * .18);
      if (Math.abs(dx) < threshold || !move(dx < 0 ? 1 : -1)) {
        window.MinssemMotion.step(card, offset / 8);
      }
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      card.addEventListener(type, end);
    }
    card.addEventListener('click', event => {
      if (!suppressClick || !event.detail) return;
      suppressClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
  }

  const flashSoundNote = element('flashSoundNote');
  showAudioState(element('soundBtn'), element('soundNote'));
  showAudioState(element('flashSoundBtn'), flashSoundNote);
  window.MinssemStudyUI = {render, showFace, enableFlashSwipe};
})();
