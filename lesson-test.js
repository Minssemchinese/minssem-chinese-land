/* Server-managed Lesson Test with explicit administrator preview navigation. */
(function(){'use strict';
const $=id=>document.getElementById(id),E=window.MinssemLessonTest;
const client=window.MinssemBackend.client;
async function rpc(name,args){const r=await client.rpc('minssem_lesson_test_'+name,args);if(r.error)throw r.error;return r.data;}
const params=new URLSearchParams(location.search),course=params.get('course')||'hsk1',lesson=Number(params.get('lesson')||1);
const previewRequested=params.get('preview')==='1';
const showPreview=()=>isTest&&previewRequested;
let sessionId=null,isTest=true,submitting=false,viewerId=null;const resultId=new URLSearchParams(location.search).get('result');
let lang=localStorage.getItem('minssem-language')==='en'?'en':'ko',bank=null,exam=[],answers=[],current=0,result=null,phase='loading',audio=null,starting=false;
const tr=(ko,en)=>lang==='en'?en:ko;
function node(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;}
function say(id,ko,en){$(id).textContent=tr(ko,en);}
function countAnswered(){return answers.filter(Number.isInteger).length;}
function stopAudio(){audio?.cancel();}
function labels(){document.documentElement.lang=lang;document.title=(showPreview()?tr('Lesson Test 미리보기','Lesson Test Preview'):'Lesson Test')+' | 민쌤중국어';$('testLanguage').value=lang;
 if(phase==='denied')say('testStatus','로그인 후 학습 권한이 있는 급수에서 이용해 주세요.','Please sign in and use an assigned course.');
 if(phase==='error')say('testStatus','시험 자료를 불러오지 못했습니다. 현재는 HSK 1급 1과만 이용할 수 있습니다. 1급 권한과 연결 상태를 확인해 주세요.','Unable to load the test. Only HSK 1, Lesson 1 is available. Check your HSK 1 access and connection.');
 $('back').href=showPreview()?'admin.html':'lesson.html?course='+course+'&lesson='+lesson;say('back',showPreview()?'← 학생 관리':'← 레슨으로',showPreview()?'← Student management':'← Back to lesson');say('testTitle',showPreview()?'Lesson Test 미리보기':'Lesson Test',showPreview()?'Lesson Test Preview':'Lesson Test');document.querySelector('.test-eyebrow').textContent=showPreview()?'LESSON TEST · ADMIN PREVIEW':'LESSON TEST · HSK 1';
 $('testSubtitle').textContent=bank?`HSK 1 · ${tr('제1과','Lesson 1')} · ${window.minssemLessonName(course,lesson,lang)||bank.title}`:'';
 say('testNotice',isTest?'관리자 계정으로 응시합니다. 학생 성적과 별에는 반영되지 않습니다.':'정식 레슨 테스트입니다. 제출한 답과 점수는 저장되며 최고 별에 따라 진도에 반영됩니다.',isTest?'Administrator test · Official student scores and stars are not affected.':'Your answers and score will be saved. Your best stars count toward learning progress.');
}
function intro(){document.body.classList.remove('is-testing');$('testHistory').hidden=false;phase='intro';$('testIntro').hidden=false;$('testPlay').hidden=true;$('testResult').hidden=true;
 say('introTitle','인사말을 얼마나 익혔는지 확인해 볼까요?','Ready to check your greetings?');
 say('introCopy','32문제 중 유형별로 20문제를 골라 출제합니다. 문항당 5점, 총 100점입니다.','20 questions are drawn by type from a bank of 32. Each question is worth 5 points, for a total of 100.');
 $('testRules').replaceChildren();for(const pair of [
 ['보기 하나를 선택하세요. 제출 전에는 이전 문제로 돌아가 답을 바꿀 수 있습니다.','Choose one answer. You may revisit questions and change answers before submitting.'],
 ['시험 중에는 정답과 병음을 표시하지 않습니다. 제출 후 점수와 오답 복습을 확인하세요.','Answers and pinyin stay hidden during the test. View your score and review after submitting.'],
 ['듣기는 문항마다 최대 2회입니다. 재생 중 다음 문항으로 이동해도 사용한 횟수는 유지됩니다.','Each listening question allows up to two plays. Leaving a question does not reset its play count.'],
 ['60점부터 별 1개, 80점부터 2개, 90점부터 3개를 받아요. 최고 별은 유지됩니다.','Earn 1 star at 60, 2 at 80, and 3 at 90 points. Your best stars are preserved.'],
 ['중국어 음성을 지원하는 브라우저에서 소리를 확인한 뒤 시작하세요.','Use a browser with a Chinese speech voice and check your device volume.'],
 ['시험은 시작 후 60분 안에 제출하세요. 새로고침하면 진행 중인 답안은 사라집니다.','Submit within 60 minutes of starting. Refreshing clears your unfinished answers.']])$('testRules').append(node('li','',tr(...pair)));
 $('distribution').replaceChildren();for(const [type,n]of Object.entries(bank.distribution)){const cell=node('div');cell.append(node('strong','',E.types[type][lang]),node('span','',`${n}${tr('문제',' questions')}`));$('distribution').append(cell);}
 say('startTest',showPreview()?'시험 미리보기 시작':'레슨 테스트 시작',showPreview()?'Start test preview':'Start Lesson Test');$('startTest').disabled=starting;
}
function renderAudio(){if(!exam.length)return;const q=exam[current].question,used=audio?.count(q.id)||0;
 $('speakerHelp').hidden=!q.audioDialogue;$('speakerHelp').textContent=tr('A는 첫 번째, B는 두 번째 화자입니다. 음성에서 A·B를 먼저 읽습니다.','A is the first speaker; B is the second. Each turn begins with its speaker letter.');
 $('audioArea').hidden=!E.types[q.type].audio;$('playAudio').disabled=!!audio?.isBusy()||used>=bank.maxAudioPlays;
 say('audioLabel','대화·발음 듣기','Play audio');$('audioCount').textContent=`${used} / ${bank.maxAudioPlays}${tr('회 사용',' plays used')}`;
}
function questionText(q,parent){parent.replaceChildren();if(q.prompt){parent.lang='zh-CN';parent.textContent=q.prompt;}else if(q.dialogue){parent.lang='zh-CN';parent.textContent=q.dialogue.join('\n');}else{parent.lang=lang;parent.textContent=q[lang==='en'?'promptEn':'promptKo']||'';}}
function speakerStatus(speaker){$('speakerStatus').hidden=!speaker;$('speakerStatus').textContent=speaker?tr('현재 화자 '+speaker, 'Speaker '+speaker):'';}
function question(focus=false){
 document.body.classList.add('is-testing');$('testHistory').hidden=true;say('testNotice',isTest?'관리자 테스트 · 학생 성적에 반영되지 않습니다.':'정식 테스트 · 제출 후 점수와 별이 저장됩니다.',isTest?'Administrator test · Student records are not affected.':'Official test · Scores and stars are saved on submission.');
 const q=exam[current].question,item=exam[current];$('testIntro').hidden=true;$('testPlay').hidden=false;$('testResult').hidden=true;
 $('questionType').textContent=E.types[q.type].zh+' · '+E.types[q.type][lang];
 $('questionHeading').textContent=tr(`문제 ${current+1} / ${exam.length}`,`Question ${current+1} of ${exam.length}`);
 const context=q[lang==='en'?'contextEn':'contextKo'];$('questionContext').hidden=!context;$('questionContext').textContent=context||'';
 questionText(q,$('questionPrompt'));say('choiceInstruction',q.type==='listening_judgment'?'내용이 맞으면 正确, 다르면 错误를 선택하세요.':'가장 알맞은 보기 하나를 선택하세요.',q.type==='listening_judgment'?'Choose 正确 if the statement matches the audio; otherwise choose 错误.':'Choose the best answer.');
 const opts=E.optionsFor(q,lang);$('testOptions').replaceChildren();
 item.optionOrder.forEach((sourceIndex,index)=>{const b=node('button',answers[current]===index?'selected':'');b.type='button';b.lang=q.options?'zh-CN':lang;b.setAttribute('role','radio');b.setAttribute('aria-checked',String(answers[current]===index));b.append(node('span','test-option-letter',String.fromCharCode(65+index)),node('span','',opts[sourceIndex]));b.onclick=()=>{answers[current]=index;question();$('testOptions').children[index].focus();};b.onkeydown=e=>{if(['ArrowDown','ArrowRight','ArrowUp','ArrowLeft'].includes(e.key)){e.preventDefault();const next=(index+(['ArrowUp','ArrowLeft'].includes(e.key)?-1:1)+item.optionOrder.length)%item.optionOrder.length;answers[current]=next;question();$('testOptions').children[next].focus();}};$('testOptions').append(b);});
 $('selectionStatus').textContent=Number.isInteger(answers[current])?tr('답을 선택했습니다. 제출 전까지 변경할 수 있어요.','Answer selected. You can change it before submitting.'):tr('아직 답을 선택하지 않았습니다.','No answer selected yet.');
 say('previousQuestion','← 이전','← Previous');$('previousQuestion').disabled=current===0;say('nextQuestion',current===exam.length-1?'제출 확인':'다음 →',current===exam.length-1?'Review submission':'Next →');say('openSubmit','시험 제출','Submit test');
 $('answeredCount').textContent=tr(`${countAnswered()} / ${exam.length}문항 응답`,`${countAnswered()} of ${exam.length} answered`);$('testProgress').max=exam.length;$('testProgress').value=countAnswered();
 $('questionNumbers').replaceChildren();exam.forEach((_,i)=>{const b=node('button',Number.isInteger(answers[i])?'answered':'',String(i+1));b.type='button';b.setAttribute('aria-label',tr(`${i+1}번 문제 · ${Number.isInteger(answers[i])?'응답함':'미응답'}`,`Question ${i+1} · ${Number.isInteger(answers[i])?'answered':'unanswered'}`));if(i===current)b.setAttribute('aria-current','true');b.onclick=()=>move(i);$('questionNumbers').append(b);});renderAudio();if(focus){$('questionHeading').focus();window.scrollTo(0,0);}
}
function move(n){stopAudio();$('audioNote').textContent='';current=n;question(true);}
function submitDialog(){stopAudio();say('submitTitle','시험을 제출할까요?','Submit this test?');const missing=exam.length-countAnswered();$('submitCopy').textContent=missing?tr(`아직 ${missing}문항에 답하지 않았습니다. 지금 제출하면 미응답은 0점으로 채점합니다. 제출 후에는 답을 바꿀 수 없습니다.`,`${missing} questions are unanswered and will receive zero points. Answers cannot be changed after submitting.`):tr('20문항에 모두 답했습니다. 제출하면 점수와 정답을 확인할 수 있으며 답을 바꿀 수 없습니다.','All 20 questions are answered. Submit to see your score and answers. Answers cannot be changed afterwards.');say('cancelSubmit','돌아가서 확인','Go back');say('confirmSubmit','제출하고 결과 보기','Submit and view results');$('submitDialog').showModal();}
function review(){
 $('testReview').replaceChildren();const rows=result.rows.filter(r=>!$('wrongOnly').checked||!r.correct);
 if(!rows.length){$('testReview').append(node('p','test-card',tr('모두 정답이에요! 전체 문항을 보려면 오답만 보기 선택을 해제하세요.','All answers are correct! Clear the filter to review all questions.')));return;}
 for(const row of rows){const i=exam.findIndex(x=>x.question.id===row.id),item=exam[i],q=item.question,opts=E.optionsFor(q,lang),card=node('article','test-review-card');card.append(node('h3','',tr(`문제 ${i+1} · ${E.types[q.type].ko}`,`Question ${i+1} · ${E.types[q.type].en}`)),node('span','test-review-status '+(row.correct?'correct':'wrong'),row.correct?tr('정답 · 5점','Correct · 5 points'):tr('오답 · 0점','Incorrect · 0 points')));
 const context=q[lang==='en'?'contextEn':'contextKo'];if(context)card.append(node('p','muted',context));const prompt=node('div','test-prompt');questionText(q,prompt);card.append(prompt);
 const chosen=row.selectedIndex==null?tr('미응답','Unanswered'):opts[item.optionOrder[row.selectedIndex]],correct=opts[item.optionOrder[row.correctIndex]];
 card.append(node('p','test-review-answer',tr('내 답: ','Your answer: ')+chosen+'\n'+tr('정답: ','Correct answer: ')+correct),node('p','',q[lang==='en'?'explanationEn':'explanationKo']));
 if(E.types[q.type].audio){const transcript=node('div','test-transcript');transcript.append(node('strong','',tr('듣기 대본','Audio transcript')));const text=node('p','',E.audioLines(q).map(x=>(x.speaker?x.speaker+'：':'')+x.text).join('\n'));text.lang='zh-CN';transcript.append(text);card.append(transcript);}
 $('testReview').append(card);}
}
function results(){document.body.classList.remove('is-testing');$('testHistory').hidden=true;labels();$('testIntro').hidden=true;$('testPlay').hidden=true;$('testResult').hidden=false;say('resultTitle','시험 결과','Test results');$('resultScore').textContent=`${result.score} / ${bank.totalScore}`;$('resultSummary').textContent=tr(`${result.correctCount} / ${result.total}문제 정답 · 문항당 5점`,`${result.correctCount} of ${result.total} correct · 5 points each`);say('resultNotice',result.saved?'점수와 응답을 저장했습니다. 최고 별은 유지되며 별 1개 이상이면 다음 레슨이 열립니다.':'관리자 테스트 결과입니다. 학생 성적·별·진도에 반영되지 않습니다.',result.saved?'Your score and answers are saved. Your best stars are preserved. One or more stars unlock the next lesson.':'Administrator test result. Student scores, stars and progress are not affected.');$('resultStars').textContent=isTest?'':tr('이번 시험 별 ','Stars earned: ')+result.stars+' / 3 · '+tr('최고 별 ','Best stars: ')+result.bestStars+' / 3';$('restartTest').hidden=!!resultId;say('restartTest',showPreview()?'새 시험 미리보기':'다시 도전하기',showPreview()?'Preview a new test':'Take another test');$('resultBack').href=showPreview()?'admin.html':'lesson.html?course='+course+'&lesson='+lesson;say('resultBack',showPreview()?'학생 관리로 돌아가기':'레슨으로 돌아가기',showPreview()?'Back to student management':'Back to lesson');say('reviewTitle','정답과 오답 복습','Answer review');say('wrongOnlyLabel','오답만 보기','Incorrect answers only');review();}
async function start(){if(starting)return;starting=true;$('startTest').disabled=true;$('restartTest').disabled=true;try{
 const started=await rpc('start',{p_course:course,p_lesson:lesson});sessionId=started.sessionId;isTest=started.isTest;exam=started.exam;answers=new Array(exam.length).fill(null);current=0;result=null;$('testReview').replaceChildren();$('resultScore').textContent='';stopAudio();audio=window.MinssemTestAudio.create({speak:window.speakChinese,stop:window.stopSpeech,maxPlays:bank.maxAudioPlays,onChange:renderAudio,onSpeaker:speakerStatus});phase='playing';$('testStatus').textContent='';$('audioNote').textContent='';question(true);
 }catch(error){$('testStatus').textContent=tr('시험을 시작하지 못했습니다. 로그인·급수 권한을 확인해 주세요. 너무 자주 시작했다면 잠시 후 다시 시도하세요.','Unable to start. Check your sign-in and course access. If you started too often, please wait and try again.');}finally{starting=false;$('startTest').disabled=false;$('restartTest').disabled=false;}}
 $('startTest').onclick=start;$('restartTest').onclick=start;$('previousQuestion').onclick=()=>move(current-1);$('nextQuestion').onclick=()=>current===exam.length-1?submitDialog():move(current+1);$('openSubmit').onclick=submitDialog;
 $('confirmSubmit').onclick=async()=>{if(phase!=='playing'||submitting)return;submitting=true;$('confirmSubmit').disabled=true;$('cancelSubmit').disabled=true;stopAudio();$('submitCopy').textContent=tr('채점하고 기록을 저장하는 중…','Grading and saving your result…');
 try{const data=await rpc('submit',{p_session:sessionId,p_answers:answers});result=data;exam=data.exam;isTest=data.isTest;phase='results';$('submitDialog').close();$('wrongOnly').checked=true;results();$('resultTitle').focus();window.scrollTo(0,0);}
 catch(error){$('submitCopy').textContent=tr('제출하지 못했습니다. 연결 상태를 확인하고 다시 제출해 주세요. 만료되었거나 권한이 회수된 시험은 제출할 수 없습니다.','Unable to submit. Check your connection and retry. Expired tests or tests without course access cannot be submitted.');}
 finally{submitting=false;$('confirmSubmit').disabled=false;$('cancelSubmit').disabled=false;}};$('wrongOnly').onchange=review;$('submitDialog').addEventListener('cancel',e=>{if(submitting)e.preventDefault();});
 $('playAudio').onclick=()=>{const q=exam[current].question;audio.play(q.id,E.audioLines(q),$('audioNote'),()=>{$('audioNote').textContent=tr('음성을 재생하지 못했습니다. 중국어 음성과 기기 소리를 확인해 주세요. 시도한 재생 횟수는 유지됩니다.','Audio could not play. Check the Chinese voice and device volume. The attempted play still counts.');});};
 $('testLanguage').onchange=()=>{stopAudio();lang=$('testLanguage').value;localStorage.setItem('minssem-language',lang);labels();$('audioNote').textContent='';if(phase==='intro'){intro();history().catch(()=>{});}else if(phase==='playing')question();else if(phase==='results')results();};
 window.addEventListener('pagehide',stopAudio);window.addEventListener('beforeunload',e=>{if(phase==='playing'){e.preventDefault();e.returnValue='';}});
 async function history(){const list=$('testHistory');list.replaceChildren();if(!viewerId||isTest)return;const items=await rpc('history',{p_student:viewerId});if(!items.length)return;list.append(node('h2','',tr('지난 레슨 테스트','Previous Lesson Tests')));for(const item of items){const a=node('a','test-history-link',new Date(item.created_at).toLocaleString(lang==='ko'?'ko-KR':'en-US')+' · '+item.score+' / 100 · '+tr('별 ','Stars ')+item.stars);a.href='lesson-test.html?result='+encodeURIComponent(item.session_id);list.append(a);}}
 (async()=>{labels();try{const u=await window.MinssemAuth.getUser();if(u.error||!u.data?.user){phase='denied';$('testStatus').textContent=tr('로그인 후 이용해 주세요.','Please sign in to take a test.');return;}viewerId=u.data.user.id;
 if(resultId){const data=await rpc('result',{p_session:resultId});result=data;exam=data.exam;isTest=data.isTest;bank={title:'AI小语，你好！',totalScore:100,pointsPerQuestion:5};phase='results';results();return;}
 bank=await rpc('info',{p_course:course,p_lesson:lesson});isTest=bank.isTest;labels();$('testStatus').textContent='';intro();await history();
 }catch(error){phase='error';labels();}})();
})();
