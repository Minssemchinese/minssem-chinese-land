/* Approved Flat Filled star, displayed from the existing course progress. */
(() => {
  'use strict';
  const starPath = "M12 2.7l2.81 5.69 6.28.91-4.55 4.44 1.07 6.25L12 17.04l-5.61 2.95 1.07-6.25L2.91 9.3l6.28-.91L12 2.7Z";
  function showStars(target, count, label) {
    target.setAttribute('role', 'img');
    target.setAttribute('aria-label', label);
    target.innerHTML = [1, 2, 3].map(n =>
      `<svg viewBox="0 0 24 24" aria-hidden="true" class="${n <= count ? 'earned' : ''}"><path d="${starPath}"/></svg>`
    ).join('');
  }
  window.MinssemRecordsUI = {showStars};
})();
