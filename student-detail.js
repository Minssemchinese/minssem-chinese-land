(() => {
'use strict';const $=id=>document.getElementById(id),client=window.MinssemBackend.client;let lang=localStorage.getItem('minssem-language')==='en'?'en':'ko',model=null,assessmentHistory=[];
const tr=(k,e)=>lang==='ko'?k:e,el=(tag,text,parent,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;if(parent)parent.append(n);return n;},sum=(xs,k)=>xs.reduce((n,x)=>n+(Number(x[k])||0),0),date=d=>d?new Date(d).toLocaleString(lang==='ko'?'ko-KR':'en-US',{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'—',pct=(c,n)=>n?Math.round(c/n*100)+'%':'—';
async function all(table,id){let rows=[];for(let i=0;;i+=500){const r=await client.from(table).select('*').eq('user_id',id).order(table==='lesson_progress'?'lesson_number':['student_course_access','ib_sl_access'].includes(table)?'course':'id').range(i,i+499);if(r.error)throw r.error;rows.push(...r.data);if(r.data.length<500)return rows;}}
const game=t=>({vocabulary:tr('단어 학습','Vocabulary Study'),flashcards:tr('플래시카드','Flashcards'),word_match:tr('단어 매칭','Word Match'),speed_quiz:tr('스피드 퀴즈','Speed Quiz'),challenge:tr('스피드 퀴즈','Speed Quiz'),practice:tr('스피드 퀴즈','Speed Quiz'),listening_quiz:tr('듣기 퀴즈','Listening Quiz'),character_builder:tr('한자 조합','Character Builder')})[t]||t;
function duration(seconds){const n=Math.max(0,Math.round(Number(seconds)||0));return n<60?n+tr('초','s'):Math.floor(n/60)+tr('분','m')+(n%60?' '+n%60+tr('초','s'):'');}
function table(parent,title,head,rows,empty=tr('아직 학습 기록이 없습니다.','No learning activity yet.')){
 const box=el('section',null,parent,'detail-section');
 el('h2',title,box);
 if(!rows.length){el('p',empty,box,'panel-copy records-empty');return;}
 const wrap=el('div',null,box,'detail-table-wrap');
 wrap.tabIndex=0;
 wrap.setAttribute('role','region');
 wrap.setAttribute('aria-label',title);
 const table=el('table',null,wrap);
 table.setAttribute('role','table');
 el('caption',title,table,'records-sr-only');
 const header=el('thead',null,table);
 header.setAttribute('role','rowgroup');
 const h=el('tr',null,header);
 h.setAttribute('role','row');
 head.forEach(x=>{
  const heading=el('th',x,h);
  heading.setAttribute('scope','col');
  heading.setAttribute('role','columnheader');
 });
 const body=el('tbody',null,table);
 body.setAttribute('role','rowgroup');
 for(const values of rows){
  const row=el('tr',null,body);
  row.setAttribute('role','row');
  values.forEach((value,i)=>{
   const cell=el('td',null,row);
   cell.setAttribute('role','cell');
   el('span',head[i],cell,'records-cell-label').setAttribute('aria-hidden','true');
   const content=el('span',null,cell,'records-cell-value');
   if(value instanceof HTMLElement)content.append(value);
   else content.textContent=value ?? '';
  });
 }
}
function disclosure(parent,key,title,description){const panel=el('section',null,parent,'detail-view');panel.dataset.view=key;const h=el('div',null,panel,'detail-view-heading');const heading=el('h2',title,h);heading.tabIndex=-1;el('p',description,h,'panel-copy');return panel;}
function route(){const key=location.hash.slice(1)||'overview',valid=['overview','words','games','lessons','answers','assessments'].includes(key)?key:'overview';document.querySelectorAll('[data-view]').forEach(n=>n.hidden=n.dataset.view!==valid);document.querySelectorAll('[data-detail-tab]').forEach(n=>{const active=n.dataset.detailTab===valid;n.classList.toggle('active',active);if(active)n.setAttribute('aria-current','page');else n.removeAttribute('aria-current');});}
window.addEventListener('hashchange',()=>{route();window.scrollTo(0,0);document.querySelector('[data-view]:not([hidden]) h2')?.focus({preventScroll:true});});
function render(){document.documentElement.lang=lang;$('lang').value=lang;$('back').textContent=tr('학생 목록','Students');$('accountLink').textContent=tr('계정 설정','Account settings');if(!model)return;$('name').textContent=model.profile.display_name||tr('학생','Student');$('intro').textContent=tr('모든 급수의 학습 현황과 최근 활동을 확인하세요.','Learning progress and recent activity across all levels.');const root=$('content');root.replaceChildren();const sessions=model.sessions.filter(s=>s.completed_at),ids=new Map(sessions.map(s=>[s.id,s])),attempts=model.attempts.filter(a=>ids.has(a.session_id));
 const nav=el('nav',null,root,'detail-tabs');nav.setAttribute('aria-label',tr('학생 상세 메뉴','Student detail navigation'));for(const[key,title]of [['overview',tr('학습 현황','Overview')],['lessons',tr('단원별 기록','Lesson records')],['games',tr('게임별 기록','Game records')],['words',tr('오답 단어','Incorrect words')],['answers',tr('상세 응답','Answer history')],['assessments',tr('평가 기록','Assessment records')]]){const a=el('a',title,nav,'detail-tab');a.href='#'+key;a.dataset.detailTab=key;}
 const overview=el('div',null,root,'detail-view');overview.dataset.view='overview';
 const metrics=el('div',null,overview,'detail-metrics');for(const[label,value]of [[tr('완료한 학습','Completed activities'),sessions.length],[tr('전체 정답률','Overall accuracy'),pct(sum(sessions,'correct_count'),sum(sessions,'total_questions'))],[tr('학습 시간','Study time'),duration(sum(sessions,'duration_seconds'))]]){const m=el('div',null,metrics);el('span',label,m);el('strong',value,m);}
 const grid=el('div',null,overview,'detail-summary-grid');for(const course of ['hsk1','hsk2','hsk3','hsk79','hsk79expr']){const count=course==='hsk79'?35:course==='hsk3'?18:15,stats=window.MinssemProgress.summarize(model.progress,{userId:model.id,course,lessonCount:count}),ss=sessions.filter(s=>s.course===course),assigned=model.access.some(a=>a.course===(course==='hsk79expr'?'hsk79':course)),c=el('section',null,grid,'detail-course');el('h2','HSK '+(course==='hsk79expr'?'7–9 · '+tr('사자성어·표현','Expressions'):course==='hsk79'?'7–9':course.slice(3)),c);el('span',assigned?tr('학습 권한 있음','Access granted'):tr('현재 권한 없음','No current access'),c,'course-badge'+(assigned?'':' unassigned'));el('p',tr('완료 단원','Completed lessons'),c);el('strong',stats.completed+' / '+count,c);el('p',tr('별 ','Stars ')+stats.totalStars+' / '+count*3+' · '+ss.length+tr('회 학습',ss.length===1?' activity':' activities'),c);}
 for(const [id,title] of [['ib-sl-sharing-the-planet','共享地球'],['ib-sl-identities','身份']]){
  const assigned=model.access.some(a=>a.course===id),section=el('section',null,grid,'detail-course');
  el('h2','IB SL · '+title,section);
  el('span',assigned?tr('학습 권한 있음','Access granted'):tr('현재 권한 없음','No current access'),section,'course-badge'+(assigned?'':' unassigned'));
  el('p',tr('단어 학습 · 플래시카드','Vocabulary · Flashcards'),section);
 }
 table(overview,tr('최근 학습 활동 · 최대 50건','Recent learning activity · up to 50'),[tr('날짜','Date'),tr('급수','Level'),tr('과','Lesson'),tr('게임','Game'),tr('정답률','Accuracy')],[...sessions].sort((a,b)=>Date.parse(b.completed_at)-Date.parse(a.completed_at)).slice(0,50).map(s=>[date(s.completed_at),'HSK '+(s.course==='hsk79expr'?'7–9 · '+tr('사자성어·표현','Expressions'):s.course==='hsk79'?'7–9':s.course.slice(3)),s.lesson_number,game(s.game_type),pct(s.correct_count,s.total_questions)]));
 const weak=new Map();for(const a of attempts){if(a.is_correct!==false||!a.word)continue;const s=ids.get(a.session_id),key=JSON.stringify([s.course,s.lesson_number,a.word]);let w=weak.get(key);if(!w){w={...a,course:s.course,lesson:s.lesson_number,n:0};weak.set(key,w);}w.n++;}
 const weakPanel=disclosure(root,'words',tr('오답 단어 분석','Incorrect word analysis'),tr('급수·단원별 취약 단어와 오답 횟수','Weak words and mistakes by level and lesson'));
 table(weakPanel,tr('자주 틀리는 단어','Words needing attention'),[tr('급수','Level'),tr('과','Lesson'),tr('단어','Word'),tr('병음','Pinyin'),tr('뜻','Meaning'),tr('오답','Mistakes')],[...weak.values()].sort((a,b)=>b.n-a.n).slice(0,30).map(w=>['HSK '+(w.course==='hsk79'?'7–9':w.course.slice(3)),w.lesson,w.word,w.pinyin||'',w['meaning_'+lang]||'',w.n]));
 const breakdown=['speed_quiz','word_match','listening_quiz','character_builder'].map(type=>{const ss=sessions.filter(s=>s.game_type===type||type==='speed_quiz'&&['challenge','practice'].includes(s.game_type));return[game(type),ss.length,pct(sum(ss,'correct_count'),sum(ss,'total_questions')),duration(sum(ss,'duration_seconds'))];});const gamePanel=disclosure(root,'games',tr('게임별 기록','Game records'),tr('게임별 학습 통계와 도전 최고 기록','Game statistics and personal bests'));table(gamePanel,tr('게임별 학습','Activity by game'),[tr('게임','Game'),tr('완료 횟수','Completed'),tr('정답률','Accuracy'),tr('시간','Time')],breakdown);

 const best=new Map();for(const x of sessions){if(x.game_mode!=='challenge'||x.duration_ms==null)continue;const match=x.game_type==='word_match';if(match&&x.mistake_count==null)continue;const key=JSON.stringify([x.course,x.lesson_number,x.game_type,match?x.correct_count:x.total_questions]),old=best.get(key);if(!old||(match?x.mistake_count-old.mistake_count:old.correct_count-x.correct_count)<0||((match?x.mistake_count===old.mistake_count:x.correct_count===old.correct_count)&&x.duration_ms<old.duration_ms))best.set(key,x);}
 table(gamePanel,tr('도전 최고 기록','Challenge personal bests'),[tr('급수','Level'),tr('과','Lesson'),tr('게임','Game'),tr('기록','Score'),tr('시간','Time')],[...best.values()].map(x=>['HSK '+(x.course==='hsk79expr'?'7–9 · '+tr('사자성어·표현','Expressions'):x.course==='hsk79'?'7–9':x.course.slice(3)),x.lesson_number,game(x.game_type),x.game_type==='word_match'?tr('실수 ','Mistakes ')+x.mistake_count:x.correct_count+' / '+x.total_questions,(x.duration_ms/1000).toFixed(2)+tr('초','s')]));
 const lessonPanel=disclosure(root,'lessons',tr('단원별 기록','Lesson records'),tr('모든 급수의 단원별 진도와 학습 횟수','Progress and activities across all levels'));
 const lessonRows=[];for(const course of ['hsk1','hsk2','hsk3','hsk79','hsk79expr'])for(let n=1;n<=(course==='hsk79'?35:course==='hsk3'?18:15);n++){const ss=sessions.filter(x=>x.course===course&&x.lesson_number===n),progress=model.progress.find(x=>x.course===course&&x.lesson_number===n);lessonRows.push(['HSK '+(course==='hsk79expr'?'7–9 · '+tr('사자성어·표현','Expressions'):course==='hsk79'?'7–9':course.slice(3)),n,'★'.repeat(Number(progress?.stars)||0)||'—',ss.length,pct(sum(ss,'correct_count'),sum(ss,'total_questions'))]);}
 table(lessonPanel,tr('단원별 학습 현황','Progress by lesson'),[tr('급수','Level'),tr('과','Lesson'),tr('별','Stars'),tr('학습 횟수','Activities'),tr('정답률','Accuracy')],lessonRows);
 const answerPanel=disclosure(root,'answers',tr('퀴즈별 상세 응답','Quiz answer history'),tr('학습을 선택해 문제별 답변과 응답 시간 확인','Choose an activity to see answers and response times'));
 if(sessions.length){const label=el('label',tr('학습 선택','Choose an activity'),answerPanel);const select=el('select',null,label,'detail-session-select');for(const x of [...sessions].sort((a,b)=>Date.parse(b.completed_at)-Date.parse(a.completed_at))){const option=el('option',date(x.completed_at)+' · HSK '+(x.course==='hsk79expr'?'7–9 · '+tr('사자성어·표현','Expressions'):x.course==='hsk79'?'7–9':x.course.slice(3))+' · '+tr('제'+x.lesson_number+'과','Lesson '+x.lesson_number)+' · '+game(x.game_type),select);option.value=x.id;}const answers=el('div',null,answerPanel);function showAnswers(){answers.replaceChildren();table(answers,tr('문제별 응답','Question responses'),[tr('단어','Word'),tr('문제','Question'),tr('선택한 답','Selected answer'),tr('정답','Correct answer'),tr('결과','Result'),tr('응답 시간','Response time')],attempts.filter(x=>x.session_id===select.value).sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at)).map(x=>[x.word||'—',x.question_text||x.question_type||'—',x.selected_answer??tr('미응답','No answer'),x.correct_answer??'—',x.is_correct?tr('정답','Correct'):tr('오답','Incorrect'),x.response_time_ms==null?'—':(x.response_time_ms/1000).toFixed(1)+tr('초','s')]));}select.onchange=showAnswers;showAnswers();}else el('p',tr('아직 학습 기록이 없습니다.','No learning activity yet.'),answerPanel);
 const assessmentPanel=disclosure(root,'assessments',tr('평가 기록','Assessment records'),tr('레슨 테스트 점수와 별, 문항별 응답을 확인하세요.','Review Lesson Test scores, stars and question responses.'));const assessmentRows=assessmentHistory.map(item=>{
   const responseLink=el('a',tr('응시 상세 보기','View attempt'),null,'attempt-response-link');
   responseLink.href='lesson-test.html?result='+encodeURIComponent(item.session_id);
   responseLink.setAttribute('aria-label', [responseLink.textContent,date(item.created_at),item.course.toUpperCase(),
     tr(item.lesson_number+'과','Lesson '+item.lesson_number)].join(' · '));
   return [date(item.created_at),item.course.toUpperCase(),item.lesson_number,item.score+' / 100',item.stars+' / 3',responseLink];
 });
 table(assessmentPanel,tr('레슨 테스트 기록','Lesson Test records'),
   [tr('응시일','Date'),tr('급수','Course'),tr('과','Lesson'),tr('점수','Score'),tr('별','Stars'),tr('응시 상세','Attempt details')],
   assessmentRows,tr('아직 시험 기록이 없습니다.','No test records yet.'));

 route();$('content').hidden=false;$('status').textContent='';}
$('lang').onchange=e=>{lang=e.target.value;localStorage.setItem('minssem-language',lang);render();};
(async()=>{try{const u=await window.MinssemAuth.getUser();if(u.error||!u.data?.user){location.replace('login.html');return;}const p=await window.MinssemAuth.getProfile(u.data.user.id);if(p.error||p.data?.role!=='admin')throw Error('ADMIN_REQUIRED');const id=new URLSearchParams(location.search).get('id');if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id||''))throw Error('STUDENT_NOT_FOUND');const profile=await client.from('profiles').select('display_name').eq('id',id).eq('role','student').single();if(profile.error||!profile.data)throw Error('STUDENT_NOT_FOUND');const[progress,sessions,attempts,access,ib]=await Promise.all(['lesson_progress','learning_sessions','question_attempts','student_course_access','ib_sl_access'].map(t=>all(t,id)));const history=await client.rpc('minssem_lesson_test_history',{p_student:id});if(history.error)throw history.error;assessmentHistory=history.data||[];model={id,profile:profile.data,progress,sessions,attempts,access:access.concat(ib)};render();try{await window.MinssemAdminNotifications.markSeen(u.data.user.id,id);}catch(error){$('status').textContent=tr('현황은 불러왔지만 확인 표시를 저장하지 못했습니다. 다시 열어 주세요.','The overview loaded, but acknowledgement was not saved. Please reopen this page.');}}catch(error){$('status').dataset.state='error';$('status').textContent=tr('학생 정보를 확인할 수 없습니다. 관리자 계정과 연결 상태를 확인해 주세요.','Unable to load this student. Check administrator access and your connection.');}})();
})();
