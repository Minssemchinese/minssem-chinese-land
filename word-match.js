(()=>{
const $=id=>document.getElementById(id), en=localStorage.getItem('minssem-language')==='en', t=(ko,eng)=>en?eng:ko;
const root=$('wordMatchSection'); let run; let mode, rounds=[], round=0, selected=null, matched=new Set(), wrong=0, done=0, started=0, finished=false, timer=null, feedbackTimer=null, bestKey='';
const labels={wmBack:t('← 학습 단계 선택으로 돌아가기','← Back to learning menu'),wmEyebrow:t(`HSK ${window.MinssemCourse.level}급 · 제${lessonNumber}과`,`HSK Level ${window.MinssemCourse.level} · Lesson ${lessonNumber}`),wmTitle:t('단어 매칭','Word Match'),wmIntro:t('중국어 단어와 알맞은 뜻을 연결해 보세요.','Match Chinese words with their meanings.'),wmModeTitle:t('게임 모드를 선택하세요','Choose a game mode'),wmModeDescription:t('연습 모드로 준비하거나, 도전 모드에서 최고 기록에 도전해 보세요.','Warm up in practice mode or try for a personal best in challenge mode.'),wmPracticeTitle:t('연습 모드','Practice Mode'),wmPracticeTime:t('시간제한 없음','No time limit'),wmPracticeDetail:t('병음을 보며 단어를 연결하세요.','Match words with pinyin shown.'),wmPracticeDetail2:t('편안하게 연습할 수 있어요.','Practice at your own pace.'),wmChallengeTitle:t('도전 모드','Challenge Mode'),wmChallengeTime:t('전체 시간 측정','Total time measured'),wmChallengeDetail:t('병음 없이 단어를 연결하세요.','Match words without pinyin.'),wmChallengeDetail2:t('최고 기록에 도전해 보세요.','Try to beat your personal best.'),wmRetry:t('다시 시작','Play again'),wmMenu:t('모드 선택','Choose mode')};
Object.entries(labels).forEach(([id,v])=>$(id).textContent=v);
function stop(){clearTimeout(feedbackTimer);feedbackTimer=null;clearInterval(timer);timer=null;stopSpeech();}
function elapsed(){return Math.max(0,Math.round((performance.now()-started)/1000));}
function clock(){ $('wmClock').textContent=elapsed()+'s'; }
function menu(){stop();finished=true; $('wmModes').hidden=false;$('wmPlay').hidden=true;$('wmResult').hidden=true;showStage('wordMatchSection');}
let missed=new Map(), reviewing=false, totalWords=0, originalMode;
function start(m, subset=null){stop();reviewing=!!subset;if(!reviewing)originalMode=m;missed=new Map();$('wmResult').querySelector('.game-save-status')?.remove();mode=m;GameUI.mode('wm',m,reviewing);rounds=[];const pool=shuffle((subset||words).map((w,i)=>({...w,uid:i})));totalWords=pool.length;if(!totalWords)return;const roundCount=Math.ceil(pool.length/4), base=Math.floor(pool.length/roundCount), extra=pool.length%roundCount;let offset=0;for(let r=0;r<roundCount;r++){const size=base+(r<extra?1:0);rounds.push(pool.slice(offset,offset+size));offset+=size;}round=0;wrong=0;done=0;finished=false;started=performance.now();run=reviewing?null:GameRecords.begin("word_match",mode,totalWords);bestKey='minssem-word-match-best-'+lessonNumber; $('wmModes').hidden=true;$('wmResult').hidden=true;$('wmPlay').hidden=false;$('wmClock').hidden=m!=='challenge';clock();if(m==='challenge')timer=setInterval(clock,250);render();}
function render(){clearTimeout(feedbackTimer);selected=null;$('wmFeedback').dataset.state='idle';matched=new Set();$('wmFeedback').textContent=t('한자를 먼저 선택하세요.','Choose a Chinese word first.');$('wmNext').hidden=true;const group=rounds[round];$('wmLeft').replaceChildren();$('wmRight').replaceChildren();const left=new Map(),right=new Map();
function clearMismatch(){clearTimeout(feedbackTimer);feedbackTimer=null;for(const tile of [...left.values(),...right.values()]){tile.classList.remove('wm-wrong');if(!tile.classList.contains('wm-correct'))tile.dataset.status=tile.classList.contains('wm-selected')?t('선택됨','Selected'):'';}}
function feedback(text,state){$('wmFeedback').textContent=text;$('wmFeedback').dataset.state=state;}
function button(w,side){
 const b=document.createElement('button');b.type='button';b.className='wm-tile';b.dataset.status='';
 if(side==='left'){b.setAttribute('aria-pressed','false');const h=document.createElement('span');h.lang='zh-CN';h.className='wm-hanzi';h.textContent=w.hanzi;b.append(h);if(mode==='practice'){const p=document.createElement('small');p.className='pinyin';p.textContent=String(w.pinyin||'').normalize('NFC');b.append(p);}}
 else window.MinssemMeaning.set(b,currentMeaning(w));
 b.onclick=()=>{
  if(finished||b.disabled||(side==='left'&&matched.has(w.uid)))return;
  clearMismatch();
  if(side==='left'){
   selected=selected?.uid===w.uid?null:w;
   left.forEach((v,k)=>{const active=k===selected?.uid;v.classList.toggle('wm-selected',active);v.setAttribute('aria-pressed',String(active));if(!v.classList.contains('wm-correct'))v.dataset.status=active?t('선택됨','Selected'):'';});
   feedback(selected?t('오른쪽에서 알맞은 뜻을 선택하세요.','Choose the matching meaning on the right.'):t('한자를 먼저 선택하세요.','Choose a Chinese word first.'),'idle');return;
  }
  if(!selected){feedback(t('왼쪽 한자를 먼저 선택하세요.','Choose a Chinese word on the left first.'),'idle');return;}
  const a=selected,tile=left.get(a.uid),ok=currentMeaning(a)===currentMeaning(w);
  GameRecords.attempt(run,a,currentMeaning(w),currentMeaning(a),ok,a.hanzi,null);
  if(ok){
   matched.add(a.uid);tile.disabled=b.disabled=true;tile.classList.remove('wm-selected');tile.setAttribute('aria-pressed','false');tile.classList.add('wm-correct');b.classList.add('wm-correct');tile.dataset.status=b.dataset.status=t('✓ 연결 완료','✓ Matched');done++;speakChinese(a.hanzi, undefined, undefined, {pinyin:a.pinyin});feedback(t('정확하게 연결했어요!','Correct match!'),'correct');selected=null;
   if(matched.size===group.length){$('wmNext').hidden=false;$('wmNext').textContent=round===rounds.length-1?t('결과 보기','See results'):t('다음 라운드','Next round');}
  }else{
   missed.set(a.hanzi,a);wrong++;tile.classList.add('wm-wrong');b.classList.add('wm-wrong');tile.dataset.status=b.dataset.status=t('× 다시 선택','× Try again');feedback(t('연결이 맞지 않아요. 다른 뜻을 선택해 주세요.','These do not match. Choose another meaning.'),'wrong');feedbackTimer=setTimeout(clearMismatch,900);
  }
  progress();
 };return b;
}
group.forEach(w=>{const b=button(w,'left');left.set(w.uid,b);$('wmLeft').append(b);});shuffle(group.slice()).forEach(w=>{const b=button(w,'right');right.set(w.uid,b);$('wmRight').append(b);});progress();}
function progress(){$('wmRound').textContent=t('라운드 ','Round ')+(round+1)+' / '+rounds.length;$('wmCount').textContent=done+' / '+totalWords;$('wmBar').style.width=(done/totalWords*100)+'%';}
function result(){if(!reviewing)GameRecords.finish(run,$("wmSummary"));const seconds=elapsed();stop();finished=true;$('wmPlay').hidden=true;$('wmResult').hidden=false;$('wmSummary').textContent=t('완료한 단어: ','Words matched: ')+done+' / '+totalWords+' · '+t('오답: ','Mistakes: ')+wrong;$('wmBest').textContent='';;GameReview.render($('wmResult'),[...missed.values()],reviewing,items=>start('practice',items));window.scrollTo(0,0);}
$('chooseMatchBtn').onclick=menu;$('wmBack').onclick=()=>{stop();finished=true;showStageSelection();};$('wmPractice').onclick=()=>start('practice');$('wmChallenge').onclick=()=>start('challenge');$('wmNext').onclick=()=>{if(matched.size!==rounds[round].length)return;if(round+1===rounds.length)result();else{round++;render();}};$('wmRetry').onclick=()=>start(originalMode||mode);$('wmMenu').onclick=menu;window.addEventListener('pagehide',stop);
})();
