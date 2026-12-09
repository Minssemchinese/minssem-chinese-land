(() => {
'use strict';
const $=id=>document.getElementById(id);
const client=window.MinssemBackend.client;
const preview=window.MinssemAdminQuestionPreview;
const texts=[...document.querySelectorAll('[data-en]')].map(node=>[node,node.textContent]);
const ruleKinds=['similarityRules','answerExposureRules'];
const navigation=new URLSearchParams(location.search);
let language=localStorage.getItem('minssem-language')==='en'?'en':'ko';
let catalog=[],bank=null,owner=null,referral=null,bankQuestions=new Map();
let generation=0,busy=false,checking=false,tab='candidates',findings=[],nextOffset=null,scanSettings=null,processed=0;
let paper=null,exactResult=null,stats=null,stopping=false,editing=null;
const tr=(ko,en)=>language==='en'?en:ko;
const labels={
 possible:['출제 가능','Feasible'],impossible:['출제 불가능','Impossible'],incomplete:['검사 미완료','Incomplete'],
 error:['검사 오류','Check error'],needed:['검사 필요','Check needed'],complete:['검사 완료','Complete'],failed:['생성 실패','Generation failed'],
 high:['높음','High'],medium:['중간','Medium'],low:['낮음','Low'],allow:['동시 출제 허용','Allow together'],
 block:['동시 출제 금지','Block together'],hold:['검수 보류','Hold for review'],stale:['재검수 필요','Needs re-review'],unreviewed:['검수 전','Unreviewed'],
 duplicate:['실질적 중복','Duplicate'],structure:['문장 구조 유사','Structural resemblance'],reverse:['역방향 평가','Reverse direction'],
 exposure:['직접 정답 노출 단서','Direct answer clue'],complement:['상보적 빈칸','Complementary blanks'],target:['평가 요소 반복','Repeated assessment target'],
 material:['공통 지문·음원','Shared passage or audio'],questionCount:['문항 수','Total questions'],duplicateId:['중복 ID','Duplicate IDs'],
 slot:['슬롯','Slot'],distribution:['유형 배정','Type quotas'],similarity:['유사 문항 제한','Similarity limits'],answerExposure:['정답 노출','Answer exposure'],
 optionOrder:['보기 순서','Option order'],answerRemap:['정답 재매핑','Answer remapping'],
 EMPTY_SLOT:['후보가 없는 슬롯','Empty slot'],NO_VALID_EXAM:['유효한 시험지 없음','No valid form'],
 ACTIVE_QUESTION_IMPOSSIBLE:['출제 불가능한 활성 문항','Unreachable active question'],EXACT_INCOMPLETE:['필수 정밀 검사 미완료','Exact check incomplete'],
 REVIEW_SCAN_INCOMPLETE:['필수 검수 검사 미완료','Review scan incomplete'],EDUCATIONAL_REVIEW_REQUIRED:['교육적 검수 필요','Educational review required'],
 INVALID_RULE_REFERENCE_OR_SHAPE:['규칙 참조 또는 구조 오류','Invalid rule reference or structure'],
 INVALID_DISTRIBUTION:['유형 배정 오류','Invalid distribution'],LEGACY_EXPOSURE_UNSUPPORTED:['기존 유형별 엔진의 정답 노출 제한 미지원','Legacy type-quota engine does not apply exposure rules'],
 NO_VALID_EXAM_WITH_ITEM:['이 문항이 포함된 시험지가 없습니다.','No valid form includes this question.'],
 SEARCH_LIMIT:['탐색 한도 도달','Search limit reached'],
 BANK_BUSY:['다른 관리자가 은행을 처리 중입니다.','Another administrator is changing this bank.'],
 QUALITY_BUSY:['다른 품질 검사가 실행 중입니다.','A quality check is already running.'],
 REVISION_CONFLICT:['초안이 바뀌었습니다. 최신본으로 다시 검사하세요.','The draft changed. Reload and check again.'],
 BASE_CHANGED:['운영 원본이 바뀌었습니다. 초안 기준을 확인하세요.','The published baseline changed. Check the draft baseline.'],
 ADMIN_REQUIRED:['관리자만 이용할 수 있습니다.','Administrator access is required.'],
 AUTH_REQUIRED:['관리자 계정으로 로그인하세요.','Sign in as an administrator.'],
 INVALID_SCAN_OFFSET:['전체 검사를 처음부터 시작하세요.','Restart the full scan from the beginning.'],
 INVALID_SELECTION:['이 과의 문항을 선택하세요.','Select questions from this lesson.'],
 INVALID_RULE_REFERENCE:['규칙이 존재하지 않는 문항을 참조합니다.','A rule references a missing question.'],
 INVALID_RULE_MAX:['최대치는 1 이상이면서 그룹 문항 수보다 작아야 합니다.','The limit must be at least one and smaller than the group.'],
 INVALID_RULE_PATTERN:['학생에게 보이는 정규화된 문자열을 입력하세요.','Enter normalized, visible text patterns.'],
 DUPLICATE_RULE:['동일한 문항 집합 또는 노출 규칙이 있습니다.','This group or exposure rule already exists.'],
 REASON_REQUIRED:['검수 또는 변경 사유를 입력하세요.','Enter a reason for the decision or change.'],
};
const t=key=>labels[key]?tr(...labels[key]):key;
const el=(tag,text,className)=>{
 const node=document.createElement(tag);
 if(text!==undefined)node.textContent=text;
 if(className)node.className=className;
 return node;
};
function notice(message){$('notice').textContent=message;}
function selectValues(control){return [...control.selectedOptions].map(item=>item.value);}
function setValues(control,values){
 const keep=new Set(values);
 for(const option of control.options)option.selected=keep.has(option.value);
}
function action(text,fn){const button=el('button',text);button.type='button';button.onclick=fn;return button;}
function linkQuestion(id){
 const link=el('a',tr('문항 상태·이력','Question status and history'));
 link.href='admin-question-editor.html?'+new URLSearchParams({course:bank.course,lesson:bank.lesson,id});
 return link;
}
function titleOf(q){return q.id+' · '+tr('슬롯 ','Slot ')+q.slot+' · '+(window.MinssemLessonTest.types[q.type]?.[language]||q.type);}
function line(text,target){target.append(el('p',text,'quality-line'));}
async function rpc(name,args){
 const r=await client.rpc(name,args);
 if(r.error)throw Error(r.error.message);
 return r.data;
}
function quality(operation,payload={},snapshot=bank){
 const [course,lesson]=$('bank').value.split('/');
 return rpc('admin_lesson_test_quality',{p_action:operation,p_course:course,p_lesson:Number(lesson),
  p_revision:operation==='load'?null:snapshot.revision,p_payload:operation==='load'?payload:{source:snapshot.source,stamp:snapshot.stamp,...payload}});
}
function errors(error){
 if(/ADMIN_REQUIRED|AUTH_REQUIRED|ACCESS_DENIED|JWT expired|permission denied/i.test(error.message)){
  clearPrivate();notice(t(/AUTH_REQUIRED|JWT/i.test(error.message)?'AUTH_REQUIRED':'ADMIN_REQUIRED'));
 }else if(error.message==='REVISION_CONFLICT'||error.message==='BASE_CHANGED'){
  resetBank();notice(t(error.message));
 }else notice(t(error.message));
}
function resetBank(){
 generation++;bank=null;bankQuestions.clear();findings=[];paper=null;exactResult=null;stats=null;scanSettings=null;processed=0;nextOffset=null;
 $('bankArea').hidden=true;$('revision').textContent='';stopping=true;
 for(const id of ['scanIds','ruleIds','findings','ruleList','history','paper','statistics','exactResults'])$(id).replaceChildren();
 for(const id of ['scanStatus','simStatus'])$(id).textContent='';
 resetRule();
}
function clearPrivate(){
 resetBank();owner=null;catalog=[];referral=null;$('workspace').hidden=true;$('bank').replaceChildren();
 try{sessionStorage.removeItem('minssem-quality-selection');}catch{}
}
async function authorize(){
 if(checking)return;
 checking=true;
 const ticket=generation;
 try{
  const auth=await window.MinssemAuth.getUser();
  if(ticket!==generation)return;
  if(!auth.data?.user)throw Error('AUTH_REQUIRED');
  const uid=auth.data.user.id;
  if(owner&&uid!==owner){clearPrivate();setTimeout(authorize,0);return;}
  const data=await rpc('admin_lesson_test_bank',{});
  if(ticket!==generation)return;
  if(!owner){
   owner=uid;catalog=data.banks;
   try{
    const saved=JSON.parse(sessionStorage.getItem('minssem-quality-selection')||'null');
    sessionStorage.removeItem('minssem-quality-selection');
    if(saved?.owner===uid)referral=saved;
   }catch{}
   $('bank').replaceChildren(...catalog.map(item=>new Option(item.course.toUpperCase()+' · '+item.lesson,item.course+'/'+item.lesson)));
   const direct=navigation.get('bank')||referral?.bank;
   if(catalog.some(item=>item.course+'/'+item.lesson===direct))$('bank').value=direct;
   $('workspace').hidden=false;
   if(catalog.length)await load();
  }else if(bank&&!busy){
   const snapshot=bank;
   const head=await quality('head',{source:snapshot.source});
   if(ticket===generation&&snapshot.stamp!==head.stamp){resetBank();notice(t('REVISION_CONFLICT'));}
  }
 }catch(error){if(ticket===generation)errors(error);}
 finally{checking=false;}
}
function enable(){
 const unavailable=!bank||busy, draft=bank?.source==='draft';
 for(const id of ['scan','scanMore','generate','simulate','exact','saveRule'])$(id).disabled=unavailable;
 $('cancelSim').disabled=!stats?.running||stopping;
 for(const id of ['bank','source','reload','scanScope','scanIds','ruleIds','ruleMax','rulePatterns','ruleReason'])$(id).disabled=busy;
 $('ruleKind').disabled=busy||Boolean(editing);
 $('ruleForm').hidden=!draft;
 for(const button of $('bankArea').querySelectorAll('button[data-write]'))button.disabled=unavailable||!draft;
}
async function load({keepFindings=false}={}){
 if(!$('bank').value)return;
 if(!keepFindings)resetBank();
 const ticket=generation;
 notice(tr('문제은행 확인 중…','Loading bank…'));
 try{
  const data=await quality('load',{source:$('source').value});
  if(ticket!==generation)return;
  bank=data;bankQuestions=new Map(data.questions.map(q=>[q.id,q]));
  for(const id of ['scanIds','ruleIds']){
   const matching=referral?.byBank?.[$('bank').value]||[];
   $(id).replaceChildren(...data.questions.map(q=>new Option(titleOf(q),q.id)));
   if(id==='scanIds'&&matching.length){setValues($(id),matching);$('scanScope').value='selected';}
  }
  const batchScope=$('scanScope').querySelector('[value=batch]');
  batchScope.hidden=!(navigation.has('batch')&&$('bank').value===navigation.get('bank')&&data.source==='draft');
  if(!batchScope.hidden)$('scanScope').value='batch';
  else if($('scanScope').value==='batch')$('scanScope').value='all';
  if(navigation.get('changed')==='1'&&data.source==='draft')$('scanScope').value='changed';
  const focusId=navigation.get('id');
  if(focusId&&bankQuestions.has(focusId)){setValues($('scanIds'),[focusId]);$('scanScope').value='selected';}
  $('releaseLink').href='admin-question-release.html?bank='+encodeURIComponent($('bank').value);
  $('exchangeLink').href='admin-question-exchange.html?draft='+encodeURIComponent($('bank').value);
  $('revision').textContent=tr('리비전 ','Revision ')+data.revision+' · '+(data.bankVersion||'—');
  exactResult=data.latestCheck;$('bankArea').hidden=false;notice('');drawRules();drawExact();enable();
 }catch(error){if(ticket===generation)errors(error);}
}
async function execute(operation,payload,success){
 if(!bank||busy)return;
 const ticket=generation;
 busy=true;notice(tr('처리 중…','Working…'));enable();
 try{
  const result=await quality(operation,payload);
  if(ticket!==generation)return;
  notice('');
  await success(result);
 }catch(error){if(ticket===generation)errors(error);}
 finally{busy=false;enable();}
}
function questionCard(q,show=true,order=null,correct=null){
 if(!q)return el('p',tr('문항을 찾을 수 없습니다.','Question unavailable.'));
 const wrapper=el('article');wrapper.append(el('h4',titleOf(q)));
 let card=q;
 if(order)card={...q,
  options:q.options&&order.map(i=>q.options[i]),optionsKo:q.optionsKo&&order.map(i=>q.optionsKo[i]),
  optionsEn:q.optionsEn&&order.map(i=>q.optionsEn[i]),answerIndex:correct};
 if(!show)card={...card,answerIndex:-1,explanationKo:'',explanationEn:''};
 const rendered=preview.render(card,language);
 if(!show)rendered.querySelector('.answer-content')?.remove();
 wrapper.append(rendered);
 return wrapper;
}
function drawFindings(){
 const filter=$('riskFilter').value;
 const list=findings.filter(pair=>!filter||pair.riskOverride===filter||!pair.riskOverride&&pair.signals.some(signal=>signal.risk===filter));
 const tree=list.map(pair=>{
  const group=el('details',undefined,'quality-pair');
  const risk=pair.riskOverride||['high','medium','low'].find(level=>pair.signals.some(signal=>signal.risk===level));
  const hints=[pair.ids.join(' ↔ '),risk?t(risk):tr('신규 탐지 근거 없음','No new detection evidence'),t(pair.review)];
  if(pair.sameSlot)hints.push(tr('같은 슬롯','Same slot'));
  if(pair.existingRule)hints.push(tr('기존 제한','Existing restriction'));
  if(!pair.signals.length)hints.push(tr('이전 검수 판단','Previous review'));
  if(!pair.active)hints.push(tr('비활성 포함','Includes inactive item'));
  group.append(el('summary',hints.join(' · ')));
  group.addEventListener('toggle',()=>{
   if(!group.open||group.children.length>1)return;
   for(const signal of pair.signals)line(t(signal.kind)+' · '+t(signal.risk)+(signal.score?' ('+signal.score+')':'')+(signal.text?' · '+signal.text:''),group);
   if(pair.reason)line(tr('기존 판단 사유','Previous reason')+' · '+pair.reason,group);
   const compare=el('div',undefined,'quality-compare');
   for(const id of pair.ids){
    const q=bankQuestions.get(id), article=questionCard(q);
    if(q?.lessonTarget)article.append(el('p',q.lessonTarget));
    article.append(linkQuestion(id));compare.append(article);
   }
   group.append(compare);
   if(bank.source!=='draft')return;
   const config=el('div',undefined,'controls'), tag=el('label',tr('검수 사유','Review reason'));
   const input=el('textarea',pair.reason||'');input.rows=2;input.maxLength=2000;tag.append(input);
   const riskLabel=el('label',tr('위험도 조정','Risk override')), riskSelect=el('select');
   riskSelect.append(new Option(tr('자동 판정','Automatic'),''),
    ...['high','medium','low'].map(key=>new Option(t(key),key)));riskSelect.value=pair.riskOverride||'';
   riskLabel.append(riskSelect);config.append(tag,riskLabel);group.append(config);
   const buttons=el('div',undefined,'actions');
   for(const decision of ['allow','block','hold']){
    const decisionLabel=decision==='block'&&(pair.sameSlot||pair.existingRule)?t(decision)+tr(' · 규칙 유지',' · No added rule'):t(decision);
    const save=action(decisionLabel,()=>{
     const reason=input.value.trim();
     if(!reason){notice(t('REASON_REQUIRED'));input.focus();return;}
     void execute('review',{decision,ids:pair.ids,fingerprint:pair.fingerprint,reason,risk:riskSelect.value},async()=>{
      const snapshot=scanSettings;
      await load();
      if(bank&&snapshot)setTimeout(()=>void scan(snapshot),0);
     });
    });
    save.dataset.write='1';
    save.disabled=busy;
    buttons.append(save);
   }
   group.append(buttons);
  });
  return group;
 });
 $('findings').replaceChildren(...tree);
 if(processed&&!tree.length)line(tr('이 조건의 후보가 없습니다.','No candidates match this filter.'),$('findings'));
 $('scanMore').hidden=nextOffset===null;
}
async function scan(saved=null,more=false){
 const scope=$('scanScope').value;
 const chosen=selectValues($('scanIds'));
 const config=saved||{...(scope==='selected'?{ids:chosen}:{}),
  ...(scope==='batch'?{batchId:navigation.get('batch')}:{}),changesOnly:scope==='changed'};
 if(config.ids&&!config.ids.length){notice(t('INVALID_SELECTION'));return;}
 if(!more){findings=[];processed=0;nextOffset=null;scanSettings=config;}
 await execute('scan',{...config,offset:more?nextOffset:0},result=>{
  for(const candidate of result.candidates)findings.push(candidate);
  processed+=result.processed;nextOffset=result.nextOffset;
  $('scanStatus').textContent=tr('비교 ','Compared ')+processed+tr('쌍 · 후보 ',' pairs · Candidates ')+findings.length;
  drawFindings();
 });
}
function resetRule(){
 editing=null;$('ruleForm').reset();setValues($('ruleIds'),[]);$('cancelRule').hidden=true;$('ruleKind').disabled=busy;ruleFields();
}
function ruleFields(){
 const group=$('ruleKind').value==='similarityRules';
 $('maxField').hidden=!group;$('patternsField').hidden=group;
}
function drawRules(){
 const box=$('ruleList'),filter=$('ruleSearch').value.trim().toLowerCase();
 box.replaceChildren();
 for(const kind of ruleKinds)bank[kind].forEach((rule,index)=>{
  const ids=rule.questionIds||rule.targetIds;
  const body=[ids.join(', '),rule.max===undefined?rule.patterns.join(' / '):tr('최대 ','Max ')+rule.max,rule.reason].filter(Boolean).join(' · ');
  if(!body.toLowerCase().includes(filter))return;
  const details=el('details',undefined,'quality-line');
  const summary=el('summary',body);
  details.append(summary);
  const tools=el('div',undefined,'actions');
  for(const id of ids){
   const item=bankQuestions.get(id);
   tools.append(el('span',item?titleOf(item):tr('삭제 또는 누락 ','Missing or deleted ')+id));
   if(item)tools.append(linkQuestion(id));
  }
  if(bank.source==='draft'){
   const edit=action(tr('수정','Edit'),()=>{
    editing={kind,index};$('ruleKind').value=kind;setValues($('ruleIds'),ids);
    $('ruleMax').value=rule.max||1;$('rulePatterns').value=rule.patterns?.join('\n')||'';
    $('ruleReason').value=rule.reason||'';$('ruleKind').disabled=true;$('cancelRule').hidden=false;
    ruleFields();$('ruleReason').focus();
   });
   const remove=action(tr('해제…','Remove…'),()=>{
    const reason=window.prompt(tr('규칙 해제 사유를 입력하세요.','Enter a reason for removing this rule.'));
    if(reason?.trim())void execute('rule',{kind,operation:'remove',index,reason},()=>load());
   });
   edit.dataset.write=remove.dataset.write='1';tools.append(edit,remove);
  }
  details.append(tools);box.append(details);
 });
 if(!box.children.length)line(tr('표시할 규칙이 없습니다.','No rules to show.'),box);
 $('history').replaceChildren(...bank.history.map(event=>el('p',
  [new Date(event.created_at).toLocaleString(language==='ko'?'ko-KR':'en'),event.actor,
   tr('리비전 ','Revision ')+event.bank_revision,event.after_data?.decision?t(event.after_data.decision):event.after_data?.operation,
   event.after_data?.ids?.join(' ↔ ')||event.after_data?.kind,event.reason].filter(Boolean).join(' · '),'quality-line')));
 enable();
}
function drawPaper(){
 const target=$('paper');target.replaceChildren();
 if(!paper)return;
 if(!paper.exam){
  line(t(paper.status)+' · '+Object.keys(paper.failures||{}).concat(paper.blockers||[]).map(t).join(', '),target);return;
 }
 line(tr('리비전 ','Revision ')+paper.revision+' · '+paper.exam.length+tr('문항',' questions'),target);
 for(const warning of paper.violations||[])line(t(warning),target);
 const rules=el('details',undefined,'quality-line');
 rules.append(el('summary',tr('적용 출제 규칙','Applied rules')));
 for(const rule of [...paper.similarityRules,...paper.answerExposureRules])line(
  (rule.questionIds||rule.targetIds).join(', ')+' · '+(rule.max??rule.patterns.join(' / ')),rules);
 target.append(rules);
 const cards=el('div',undefined,'quality-paper');
 for(const item of paper.exam)cards.append(questionCard(item.question,$('answers').checked,item.optionOrder,item.correctIndex));
 target.append(cards);
}
function table(headers,rows){
 const wrapper=el('div',undefined,'quality-scroll'), table=el('table',undefined,'quality-table'), head=el('thead'), body=el('tbody');
 const header=el('tr');head.append(header);
 for(const text of headers){const cell=el('th',text);cell.scope='col';header.append(cell);}
 for(const values of rows){
  const row=el('tr');for(const value of values)row.append(el('td',value));body.append(row);
 }
 table.append(head,body);wrapper.append(table);return wrapper;
}
function drawStatistics(){
 const box=$('statistics');box.replaceChildren();if(!stats)return;
 const {result}=stats;
 const rate=result.completed?(100*result.success/result.completed).toFixed(1)+'%':'—';
 $('simStatus').textContent=[tr('요청 ','Requested ')+stats.requested,tr('완료 ','Completed ')+result.completed,
  tr('성공 ','Succeeded ')+result.success,tr('실패 ','Failed ')+result.failed,tr('성공률 ','Rate ')+rate,
  tr('출제 문항 ','Questions drawn ')+result.questions,tr('리비전 ','Revision ')+stats.revision,stats.state].filter(Boolean).join(' · ');
 const frequencies=bank.questions.filter(q=>q.active).map(q=>[
  q.slot,q.id,result.items[q.id]||0,result.items[q.id]?tr('출제됨','Drawn'):tr('이 실행에서 미출제','Not observed'),
 ]);
 box.append(table([tr('슬롯','Slot'),tr('문항','Question'),tr('출제 횟수','Draws'),tr('관측 상태','Observed status')],frequencies));
 for(const [field,label] of [['slots',t('slot')],['types',tr('유형','Type')],['violations',tr('규칙 위반','Violations')],['failures',tr('실패 원인','Failure reason')]]){
  const values=Object.entries(result[field]);
  line(label+' · '+(values.length?values.map(([key,n])=>t(key)+': '+n).join(', '):'—'),box);
 }
}
async function simulate(){
 if(busy||!bank)return;
 const ticket=generation;
 const requested=Number($('runs').value);
 busy=true;stopping=false;notice('');
 const result={completed:0,success:0,failed:0,questions:0,items:{},slots:{},types:{},violations:{},failures:{}};
 stats={requested,revision:bank.revision,result,running:true,state:tr('실행 중','Running')};enable();drawStatistics();
 try{
  while(result.completed<requested&&!stopping&&ticket===generation){
   const next=await quality('simulation',{count:Math.min(10,requested-result.completed)});
   if(ticket!==generation)return;
   if(next.status==='error')throw Error((next.blockers||[]).map(t).join(', '));
   for(const key of ['completed','success','failed','questions'])result[key]+=next[key];
   for(const key of ['items','slots','types','violations','failures']){
    for(const [id,n] of Object.entries(next[key]))result[key][id]=(result[key][id]||0)+n;
   }
   drawStatistics();
   if(next.status==='incomplete'){stats.state=t('incomplete');break;}
  }
  if(ticket!==generation)return;
  if(stopping)stats.state=tr('남은 묶음 중단','Remaining batches stopped');
  else if(result.completed===requested)stats.state=t('complete');
 }catch(error){if(ticket===generation){stats.state=t('error');errors(error);}}
 finally{
  busy=false;
  if(ticket===generation){stats.running=false;drawStatistics();}
  enable();
 }
}
function drawExact(){
 const box=$('exactResults');box.replaceChildren();if(!exactResult)return;
 const report=exactResult;
 line(t(report.status)+' · '+tr('검사 리비전 ','Checked revision ')+report.revision,box);
 if(report.gate)line(report.gate==='passed'?tr('필수 검사 통과','Required checks passed'):tr('게시 전 해결 필요','Resolve before publishing'),box);
 for(const flag of report.blockers||[])line(t(flag),box);
 if(report.requiredReviews)line(tr('검수 필요 ','Required reviews ')+report.requiredReviews,box);
 if(report.scopes?.some(scope=>Object.hasOwn(scope,'available'))){
  box.append(table([tr('슬롯','Slot'),tr('활성 후보','Active candidates'),tr('검증된 후보','Feasible candidates')],
   report.scopes.map(scope=>[scope.slot,scope.available,report.items?
    report.items.filter(item=>item.slot===scope.slot&&item.status==='possible').length:'—'])));
 }
 if(report.items)box.append(table([tr('문항','Question'),tr('결과','Outcome'),tr('유효 조합 예시 또는 확인 사유','Example form or confirmed reason')],
  report.items.map(item=>[item.id,t(item.status),item.witness?.join(', ')||(item.reason?t(item.reason):'—')])));
}
function chooseTab(key){
 tab=key;
 for(const button of document.querySelectorAll('[data-tab]'))button.setAttribute('aria-pressed',String(button.dataset.tab===tab));
 for(const section of document.querySelectorAll('[data-panel]'))section.hidden=section.dataset.panel!==tab;
}
function localize(){
 document.documentElement.lang=language;$('language').value=language;
 for(const [node,ko] of texts)node.textContent=tr(ko,node.dataset.en);
 if(bank){drawFindings();drawRules();drawPaper();drawStatistics();drawExact();}
}
for(const button of document.querySelectorAll('[data-tab]'))button.onclick=()=>chooseTab(button.dataset.tab);
$('language').onchange=()=>{language=$('language').value;localStorage.setItem('minssem-language',language);localize();};
for(const id of ['bank','source'])$(id).onchange=()=>void load();
$('reload').onclick=()=>void load();
$('scan').onclick=()=>void scan();
$('scanMore').onclick=()=>void scan(scanSettings,true);
$('riskFilter').onchange=drawFindings;
$('ruleKind').onchange=ruleFields;
$('ruleSearch').oninput=()=>{if(bank)drawRules();};
$('cancelRule').onclick=resetRule;
$('ruleForm').onsubmit=event=>{
 event.preventDefault();const kind=$('ruleKind').value;const ids=selectValues($('ruleIds'));
 const rule=kind==='similarityRules'?{questionIds:ids,max:Number($('ruleMax').value)}:
  {targetIds:ids,patterns:$('rulePatterns').value.split('\n').map(text=>text.trim()).filter(Boolean)};
 void execute('rule',{kind,operation:editing?'edit':'add',...(editing?{index:editing.index}:{}),rule,reason:$('ruleReason').value},()=>load());
};
$('generate').onclick=()=>void execute('preview',{},result=>{paper=result;drawPaper();});
$('answers').onchange=drawPaper;
$('simulate').onclick=()=>void simulate();
$('cancelSim').onclick=()=>{stopping=true;enable();};
$('exact').onclick=()=>void execute('exact',{},result=>{exactResult=result;drawExact();});
window.addEventListener('focus',()=>{if(!document.hidden)void authorize();});
window.addEventListener('pagehide',()=>{preview.stop();clearPrivate();});
window.addEventListener('pageshow',event=>{if(event.persisted)void authorize();});
client.auth.onAuthStateChange((event,session)=>{
 if(event==='SIGNED_OUT'||(event==='SIGNED_IN'&&owner&&session?.user?.id!==owner)){
  clearPrivate();notice(t('AUTH_REQUIRED'));if(event==='SIGNED_IN')setTimeout(authorize,0);
 }
});
setInterval(()=>{if(owner&&!document.hidden)void authorize();},30000);
if(navigation.get('tab')&&document.querySelector('[data-tab="'+CSS.escape(navigation.get('tab'))+'"]'))chooseTab(navigation.get('tab'));
localize();enable();void authorize();
})();
