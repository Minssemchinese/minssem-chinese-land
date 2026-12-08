/* Presentation destinations from the same scoped records used by the learning map. */
(() => {
  'use strict';
  const levels = {hsk1: 15, hsk2: 15, hsk3: 18, hsk79: 35, hsk79expr: 15};
  const all = ['hsk1', 'hsk2', 'hsk3', 'hsk79'];
  const tr = (ko, en) => document.documentElement.lang === 'en' ? en : ko;
  function levelName(course) {
    if (course === 'hsk79expr') return tr('HSK 7–9급 · 사자성어·표현', 'HSK 7–9 · Expressions');
    const number = course === 'hsk79' ? '7–9' : course.slice(3);
    return tr('HSK ' + number + '급', 'HSK ' + number);
  }
  function mapLink(course) {
    if (course === 'hsk79expr') return 'hsk79.html?section=expressions';
    if (course === 'hsk79') return 'hsk79.html?section=vocabulary';
    return course + '.html';
  }
  function missingSession(error) {
    return error?.name === 'AuthSessionMissingError' || error?.code === 'session_not_found';
  }
  async function assignments(userId) {
    const result = await window.MinssemBackend.client.from('student_course_access')
      .select('course').eq('user_id', userId);
    if (result.error) throw result.error;
    return all.filter(course => result.data?.some(row => row.course === course));
  }
  async function latestCourse(userId, allowed) {
    const courses = allowed.includes('hsk79') ? [...allowed, 'hsk79expr'] : allowed;
    const client = window.MinssemBackend.client;
    const latest = async (table, timestamp) => {
      try {
        const response = await client.from(table).select('course,' + timestamp)
          .eq('user_id', userId).in('course', courses).not(timestamp, 'is', null)
          .order(timestamp, {ascending: false}).limit(1);
        const row = !response.error && response.data?.[0];
        const date = Date.parse(row?.[timestamp]);
        if (courses.includes(row?.course) && Number.isFinite(date)) return {course: row.course, date};
      } catch {
        // A record lookup is optional. It cannot grant access or imply progress.
      }
      return null;
    };
    const entries = await Promise.all([
      latest('learning_sessions', 'completed_at'),
      latest('assessment_attempts', 'created_at')
    ]);
    return entries.filter(Boolean).sort((a, b) => b.date - a.date)[0]?.course ?? null;
  }
  function progress(userId, course) {
    return window.MinssemProgress.load({userId, course, lessonCount: levels[course]});
  }
  function destination(stats) {
    const index = stats.stars.findIndex((stars, i) => !stars && stats.isLessonUnlocked(i + 1));
    if (index === -1) return {href: mapLink(stats.course), lesson: null};
    return {href: 'lesson.html?' + new URLSearchParams({course: stats.course, lesson: index + 1}), lesson: index + 1};
  }
  window.MinssemLearnerNavigation = {all, tr, levelName, missingSession, assignments, latestCourse, progress, destination};
})();

(() => {
  const rows = [...document.querySelectorAll('.phase2-levels .grid a[data-level]')];
  if (!rows.length) return;
  const nav = window.MinssemLearnerNavigation;
  let revision = 0;
  let scope = '';
  let model;

  function render() {
    if (!model) return;
    const {courses, admin, recent, stats} = model;
    for (const row of rows) {
      const course = row.dataset.level;
      const allowed = courses.includes(course);
      const current = allowed && (course === recent || (course === 'hsk79' && recent === 'hsk79expr'));
      const progress = stats.get(course);
      row.classList.toggle('active', allowed);
      row.classList.toggle('locked', !allowed);
      row.classList.toggle('level-current', current);
      if (allowed) row.setAttribute('href', row.dataset.map);
      else row.removeAttribute('href');
      if (allowed) row.removeAttribute('aria-disabled');
      else row.setAttribute('aria-disabled', 'true');
      if (current) row.setAttribute('aria-current', 'true');
      else row.removeAttribute('aria-current');
      row.querySelector('.status').textContent = current ? nav.tr('현재 학습 급수', 'Current level')
        : allowed ? (admin ? nav.tr('학습 지도', 'Learning map') : nav.tr('배정된 급수', 'Assigned'))
        : nav.tr('미배정', 'Not assigned');
      const meter = row.querySelector('progress');
      const label = row.querySelector('.level-progress-label');
      meter.hidden = !progress;
      label.hidden = !progress;
      if (progress) {
        meter.max = progress.lessonCount;
        meter.value = progress.completed;
        meter.setAttribute('aria-label', nav.tr('급수별 학습 진행률', 'Level progress'));
        label.textContent = progress.completed + ' / ' + progress.lessonCount;
      }
    }
  }

  window.addEventListener('minssem-level-reset', () => {
    revision++;
    scope = '';
    model = {courses:[], admin:false, recent:null, stats:new Map()};
    render();
  });
  window.addEventListener('minssem-level-access', async ({detail}) => {
    const key = [detail.userId, detail.admin, ...detail.courses].join('|');
    if (scope === key) return;
    scope = key;
    const version = ++revision;
    model = {...detail, recent:null, stats:new Map()};
    render();
    if (detail.admin) return;
    const recent = nav.latestCourse(detail.userId, detail.courses).then(course => {
      if (revision === version) {model.recent = course; render();}
    });
    await Promise.allSettled([recent, ...detail.courses.map(async course => {
      const stats = await nav.progress(detail.userId, course);
      if (revision === version) {model.stats.set(course, stats); render();}
    })]);
  });
  document.getElementById('minssemLanguage').addEventListener('change', render);
})();
