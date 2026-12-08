(()=>{
const icons={
'📖':['M12 7v14M3 4h4a5 5 0 0 1 5 3 5 5 0 0 1 5-3h4v15h-4a5 5 0 0 0-5 2 5 5 0 0 0-5-2H3z','#e5f3ec','#417c69'],
'🗂️':['m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5','#e6eef9','#5279b5'],
'⚡':['m13 2-9 12h7l-1 8 10-12h-7z','#fff2d9','#a36b13'],
'📋':['M9 4H5v18h14V4h-4M9 2h6v5H9zM8 14l3 3 5-6','#e5ece9','#4b6b60'],
'🔒':['M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4','#e9eeeb','#687b72'],
'🌱':['M12 22v-9M12 16C3 16 2 8 3 5c7 0 9 4 9 8M12 13c0-7 4-10 9-10 0 7-3 10-9 10','#e5f3ec','#417c69'],
'🌿':['M4 20 19 5M7 17C1 8 9 3 21 3c0 12-5 20-14 14z','#e5f0df','#65904e'],
'🌳':['M12 22v-7M8 17H6a4 4 0 0 1-1-8 7 7 0 0 1 14 0 4 4 0 0 1-1 8h-2','#e0f2f4','#388a96'],
'⛰️':['m2 20 8-15 5 9 3-5 4 11z','#efe8f8','#8b6bb5'],
'🏔️':['m2 20 9-17 11 17zM7 10l4 3 4-3','#e6eef9','#5279b5'],
'🏆':['M7 3h10v7a5 5 0 0 1-10 0zM7 5H3v3a4 4 0 0 0 4 4M17 5h4v3a4 4 0 0 1-4 4M12 15v5M7 21h10','#faeed2','#a67b24'],
'📗':['M5 3h15v18H5a3 3 0 0 1 0-6h15M5 3a3 3 0 0 0-3 3v12','#e5f3ec','#417c69'],
'🎓':['m2 9 10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 9v7','#e6eef9','#5279b5'],
'🌏':['M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20','#e0f2f4','#388a96'],
'🎉':['m3 21 5-14 9 9zM14 3l1 4M20 4l-3 5M21 11l-4 1','#faeed2','#a67b24'],
'🌟':['m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z','#faeed2','#a67b24'],
'🔊':['M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14','#e5f3ec','#417c69'],
'›':['m9 5 7 7-7 7','#e5f3ec','#687b72']};
function run(){for(const el of document.querySelectorAll('.stage-choice-icon,.stage-choice-arrow,.course-icon,.icon,.mode-icon')){const key=el.textContent.trim(),v=icons[key];if(!v||el.children.length)continue;const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','ui-icon');svg.setAttribute('aria-hidden','true');const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',v[0]);svg.append(p);el.replaceChildren(svg);if(!el.matches('.stage-choice-arrow')){el.classList.add('ui-tone');el.style.setProperty('--icon-bg',v[1]);el.style.setProperty('--icon-fg',v[2]);}}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();})();
/* Reusable semantic SVGs for navigation and actions; text labels remain accessible. */
(()=>{'use strict';const paths={
 library:'M4 3h5v18H4zM11 3h4v18h-4zM17 4l3-1 4 17-3 1z',
 assess:'M8 4H5v17h14V4h-3M8 2h8v5H8zM8 13l3 3 5-6',
 users:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M20 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
 userPlus:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M20 8v6M17 11h6',
 settings:'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M10 2h4l1 3 3 1 3 2-1 4 1 4-3 2-3 1-1 3h-4l-1-3-3-1-3-2 1-4-1-4 3-2 3-1z',
 chart:'M4 3v18h17M8 16v-5M13 16V7M18 16v-8',
 search:'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
 headset:'M3 14v-3a9 9 0 0 1 18 0v3M3 13h4v8H3zM17 13h4v8h-4z',
 speech:'M21 11a8 8 0 0 1-8 8H7l-5 3 1-6a8 8 0 1 1 18-5M7 10h10M7 14h6',
 compass:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M16 8l-3 5-5 3 3-5z',
 flash:'M8 2h12v16H8zM4 6v16h12M11 7h6M11 11h4',
 puzzle:'M4 4h6v3a2 2 0 0 0 4 0V4h6v6h-3a2 2 0 0 0 0 4h3v6h-6v-3a2 2 0 0 0-4 0v3H4v-6h3a2 2 0 0 0 0-4H4z',
 medal:'M8 14 6 22l6-3 6 3-2-8M12 16a7 7 0 1 0 0-14 7 7 0 0 0 0 14M12 5l1 3 3 1-2 2v3l-2-2-2 2v-3L8 9l3-1z',
 globe:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M2 12h20M12 2c-5 5-5 15 0 20 5-5 5-15 0-20',
 book:'M12 6v16M2 3h5a5 5 0 0 1 5 3 5 5 0 0 1 5-3h5v16h-5a5 5 0 0 0-5 3 5 5 0 0 0-5-3H2z',
 route:'M6 6a3 3 0 1 0 0-6 3 3 0 0 0 0 6M18 24a3 3 0 1 0 0-6 3 3 0 0 0 0 6M6 6v5a4 4 0 0 0 4 4h4a4 4 0 0 1 4 4',
 bolt:'m13 2-9 12h7l-1 8 10-12h-7z'};
// Lucide Outline, approved shared controls. See licenses/Lucide.txt.
const sharedIcons = Object.freeze({
  "library": "<path d=\"M12 7v14\" /> <path d=\"M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z\" />",
  "assess": "<rect width=\"8\" height=\"4\" x=\"8\" y=\"2\" rx=\"1\" ry=\"1\" /> <path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\" /> <path d=\"m9 14 2 2 4-4\" />",
  "settings": "<path d=\"M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z\" /> <circle cx=\"12\" cy=\"12\" r=\"3\" />",
  "search": "<circle cx=\"11\" cy=\"11\" r=\"8\" /> <path d=\"m21 21-4.3-4.3\" />"
});
function svg(name, shared = false) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  e.setAttribute('viewBox', '0 0 24 24');
  e.setAttribute('class', 'action-svg');
  e.setAttribute('aria-hidden', 'true');
  e.setAttribute('focusable', 'false');
  if (shared && sharedIcons[name]) {
    e.innerHTML = sharedIcons[name];
  } else {
    const p = document.createElementNS(e.namespaceURI, 'path');
    p.setAttribute('d', paths[name] || paths.book);
    e.append(p);
  }
  return e;
}
const controls={viewBank:'library',tryExam:'assess',testPreviewLink:'assess',openInvite:'userPlus',accountLink:'settings',resetFilters:'search'};
function decorate(){for(const[id,name]of Object.entries(controls)){const e=document.getElementById(id);if(e&&!e.querySelector('.action-svg'))e.prepend(svg(name, true));}
 const tiles={'#chooseVocabBtn .stage-choice-icon':'book','#chooseFlashBtn .stage-choice-icon':'flash','#chooseQuizBtn .stage-choice-icon':'bolt','#chooseMatchBtn .stage-choice-icon':'puzzle','#chooseListeningBtn .stage-choice-icon':'headset','#chooseBuilderBtn .stage-choice-icon':'library','#chooseAssessmentBtn .stage-choice-icon':'assess'};
 for(const[selector,name]of Object.entries(tiles)){const e=document.querySelector(selector);if(e&&!e.dataset.semanticIcon){const s=svg(name);s.setAttribute('class','ui-icon');e.replaceChildren(s);e.dataset.semanticIcon=name;}}
 for(const [selector,name]of [['#hsk79Link','compass'],['#startLink','book']]){const tile=document.querySelector(selector)?.closest('.course')?.querySelector('.course-icon');if(tile&&!tile.dataset.semanticIcon){const s=svg(name);s.setAttribute('class','ui-icon');tile.replaceChildren(s);tile.dataset.semanticIcon=name;}}
}
function init(){decorate();for(const id of Object.keys(controls)){const e=document.getElementById(id);if(e)new MutationObserver(()=>{if(!e.querySelector('.action-svg'))e.prepend(svg(controls[id], true));}).observe(e,{childList:true});}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
