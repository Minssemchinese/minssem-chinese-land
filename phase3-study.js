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
  const unavailableVoice = new Set([
    '중국어 음성이 준비되지 않았어요. 다시 눌러 주세요.',
    'Chinese voice is not ready. Please try again.'
  ]);

  function render(mode, index, total) {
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
    element(ui.note).textContent = ready();
    element(ui.progress).style.setProperty("--vl-study-progress", (index + 1) / total);
    window.MinssemMotion.fade(mode === "word" ? hanzi.closest(".word-card") : element("flashCard"));
  }

  function showFace(revealed) {
    const card = element('flashCard');
    element('flashFaceLabel').textContent = revealed ? translate('뒷면', 'Back') : translate('앞면', 'Front');
    window.MinssemAssessmentUI.setIcon(element('flashFaceIcon'), revealed ? 'flip-horizontal-2' : 'layers');
    card.querySelector('.study-flash-definition').setAttribute('aria-hidden', String(!revealed));
    element('flashPinyin').setAttribute('aria-hidden', String(!revealed));
  }

  function showAudioState(button, note) {
    const label = button.querySelector('[data-study-audio-label]');
    function sync() {
      const text = note.textContent;
      const state = text === '발음 재생 중...' || text === 'Playing...' ? 'playing'
        : text === '음성 준비 중...' || text === 'Loading voice...' ? 'loading' : 'ready';
      const previous = button.dataset.audioState;
      button.dataset.audioState = state;
      if (state !== previous) window.MinssemMotion.pronounce(button, state === 'playing');
      note.dataset.audioReady = String(text === ready() || text === '발음 듣기' || text === 'Listen');
      label.textContent = state === 'playing' ? translate('재생 중', 'Playing') : ready();
      button.setAttribute('aria-label', label.textContent);
    }
    const observer = new MutationObserver(sync);
    observer.observe(note, {childList: true, characterData: true, subtree: true});
    sync();
  }

  const flashSoundNote = element('flashSoundNote');
  // Keep the pre-existing flashcard alert when no browser Chinese voice is available.
  const flashAudioNote = {
    set textContent(message) {
      flashSoundNote.textContent = message;
      if (unavailableVoice.has(message)) window.alert(message);
    }
  };

  showAudioState(element('soundBtn'), element('soundNote'));
  showAudioState(element('flashSoundBtn'), flashSoundNote);
  window.MinssemStudyUI = {render, showFace, flashAudioNote};
})();
