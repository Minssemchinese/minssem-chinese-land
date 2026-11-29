/* Course identity is explicit in URLs; no shared storage can switch another tab's course. */
(() => {
  'use strict';
  const value = new URLSearchParams(location.search).get('course');
  const pathnameCourse = location.pathname.match(/\/(hsk[123])\.html$/)?.[1];
  const id = ['hsk1','hsk2','hsk3'].includes(value) ? value : pathnameCourse || 'hsk1';
  const level = Number(id.slice(3));
  const lessonCount = level === 3 ? 18 : 15;
  function url(path) {
    const u = new URL(path, location.href);
    u.searchParams.set('course', id);
    return u.pathname.split('/').pop() + u.search + u.hash;
  }
  function mountSelector() {
    if (!/\/(mypage|wrong-notes|student-detail|admin)\.html$/.test(location.pathname)) return;
    const host = document.querySelector('main');
    if (!host) return;
    const row = document.createElement('div'); row.className = 'course-picker';
    const label = document.createElement('label'); label.htmlFor = 'minssemCourse';
    const select = document.createElement('select'); select.id = 'minssemCourse';
    function setLabel(language) { label.textContent = language === 'en' ? 'Course' : '코스'; }
    setLabel(localStorage.getItem('minssem-language'));
    document.addEventListener('change', event => {
      if (event.target.matches('#lang,#language,#languageSelect,#minssemLanguage')) setLabel(event.target.value);
    });
    ['hsk1','hsk2','hsk3'].forEach((v,i) => { const o = document.createElement('option'); o.value=v; o.textContent=`HSK ${i+1}`; select.append(o); });
    select.value=id;
    select.onchange=()=>{const u=new URL(location.href);u.searchParams.set('course',select.value);location.href=u.href;};
    row.append(label,select);
    const back = host.querySelector('#back');
    const tools = document.createElement('div'); tools.className = 'page-tools';
    if (back) tools.append(back);
    tools.append(row); host.prepend(tools);
  }
  window.MinssemCourse = Object.freeze({id,level,lessonCount,url,countsFile:`mypage-counts-hsk${level}.json`,map:`hsk${level}.html`,reviewTable:level===1?'vocabulary_reviews':`hsk${level}_vocabulary_reviews`});
  document.addEventListener('DOMContentLoaded', mountSelector);
})();
