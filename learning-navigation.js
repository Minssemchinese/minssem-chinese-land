/* Keyboard navigation applies only to vocabulary/cards, never live game answers. */
(() => {
  function init() {
    const en = localStorage.getItem('minssem-language') === 'en';
    for (const id of ['vocabSection','flashSection']) {
      const section = document.getElementById(id);
      if (!section) continue;
      const hint = document.createElement('p'); hint.className = 'keyboard-hint';
      hint.setAttribute('data-i18n-ignore','true');
      hint.textContent = en ? 'Keyboard: ← → to move · Enter to listen' : '키보드: ← → 이동 · Enter 발음 듣기';
      section.append(hint);
    }
    document.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
      if (event.target.closest('input,select,textarea,[contenteditable="true"],[role="dialog"]')) return;
      const prefix = ['vocab','flash'].find(p => {
        const s = document.getElementById(p+'Section');
        return s && !s.hidden && s.getClientRects().length;
      });
      if (!prefix) return;
      let id;
      if (event.key === 'ArrowLeft') id = prefix === 'vocab' ? 'prevBtn' : 'flashPrevBtn';
      if (event.key === 'ArrowRight') id = prefix === 'vocab' ? 'nextBtn' : 'flashNextBtn';
      if (event.key === 'Enter' && !event.repeat && !event.target.closest('button,a')) id = prefix === 'vocab' ? 'soundBtn' : 'flashSoundBtn';
      const button = id && document.getElementById(id);
      if (button && !button.disabled && button.getClientRects().length) {
        event.preventDefault(); button.click();
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
