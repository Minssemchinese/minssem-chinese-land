/* Course identity is explicit in URLs; no shared storage can switch another tab's course. */
(() => {
  'use strict';
  const value = new URLSearchParams(location.search).get('course');
  const pathnameCourse = location.pathname.match(/\/(hsk(?:[123]|79))\.html$/)?.[1];
  const id = ['hsk1','hsk2','hsk3','hsk79','hsk79expr'].includes(value) ? value : pathnameCourse || 'hsk1';
  const level = id.startsWith("hsk79") ? "7–9" : Number(id.slice(3));
  const lessonCount = id === "hsk79" ? 35 : level === 3 ? 18 : 15;
  function url(path) {
    const u = new URL(path, location.href);
    u.searchParams.set('course', id);
    return u.pathname.split('/').pop() + u.search + u.hash;
  }
  let allowedCourses=[];
  function mountSelector() {
    if (!/\/(mypage|wrong-notes)\.html$/.test(location.pathname)) return;
    const heading=document.querySelector('main #title');
    if(!heading||!allowedCourses.length)return;
    let titleRow=document.getElementById('course-title-row');
    if(!titleRow){titleRow=document.createElement('div');titleRow.id='course-title-row';titleRow.className='course-title-row';heading.before(titleRow);titleRow.append(heading);}
    document.getElementById('course-level-badge')?.remove();
    let navigation=document.getElementById('course-level-navigation');
    if(allowedCourses.length===1){
      navigation?.remove();const badge=document.createElement('span');badge.id='course-level-badge';badge.className='course-level-badge';badge.textContent=id==='hsk79expr'?'HSK 7–9 · '+(localStorage.getItem('minssem-language')==='en'?'Expressions':'사자성어·표현'):'HSK '+level;badge.setAttribute('aria-label',(localStorage.getItem('minssem-language')==='en'?'Current level: ':'현재 급수: ')+badge.textContent);titleRow.append(badge);return;
    }
    if(!navigation){navigation=document.createElement('nav');navigation.id='course-level-navigation';navigation.className='course-level-navigation';const intro=document.getElementById('intro');(intro||titleRow).after(navigation);}
    navigation.setAttribute('aria-label',localStorage.getItem('minssem-language')==='en'?'Learning record level':'학습 기록 급수');navigation.replaceChildren();
    allowedCourses.forEach(course=>{const link=document.createElement('a');link.textContent='HSK '+(course==='hsk79expr'?'7–9 · '+(localStorage.getItem('minssem-language')==='en'?'Expressions':'사자성어·표현'):course==='hsk79'?'7–9':course.slice(3));link.className='course-level-tab';const target=new URL(location.href);target.searchParams.set('course',course);if(course!==id)target.searchParams.delete('lesson');link.href=target.href;if(course===id){link.classList.add('is-current');link.setAttribute('aria-current','page');}navigation.append(link);});
  }
  function setAllowedCourses(courses){allowedCourses=['hsk1','hsk2','hsk3','hsk79','hsk79expr'].filter(c=>courses.includes(c==='hsk79expr'?'hsk79':c));mountSelector();}
  window.MinssemCourse = Object.freeze({id,level,lessonCount,url,setAllowedCourses,countsFile:`mypage-counts-${id}.json`,map:id==='hsk79expr'?'hsk79.html?section=expressions':id==='hsk79'?'hsk79.html?section=vocabulary':`${id}.html`,reviewTable:level===1?'vocabulary_reviews':`${id}_vocabulary_reviews`});
  document.addEventListener('DOMContentLoaded', mountSelector);
})();
