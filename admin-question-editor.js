/* Admin-only shared lesson draft. No question content is stored in the browser. */
(() => {
'use strict';

const $ = id => document.getElementById(id);
const client = window.MinssemBackend.client;
const preview = window.MinssemAdminQuestionPreview;
const query = new URLSearchParams(location.search);
let lang = localStorage.getItem('minssem-language') === 'en' ? 'en' : 'ko';
let catalog = [], bank = null, data = null, cursor = null, question = null;
let trash = false, draftsOnly = false, selected = new Set(), shown = [];
let busy = false, generation = 0;
let dialogAction = null, authorized = null, recheckPending = false;

const tr = (ko,en) => lang === 'en' ? en : ko;
const el = (tag,text) => {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  return node;
};
const action = (label, handler) => {
  const node = el('button',label);
  node.type = 'button';
  node.onclick = handler;
  return node;
};
const keyOf = b => b.course+'/'+b.lesson;
const displayBank = b => 'HSK '+b.course.slice(3)+' · '+tr(b.lesson+'과','Lesson '+b.lesson);
const stateLabels = () => ({
  draft:tr('임시 저장','Draft'), pending:tr('검수 대기','Review pending'),
  needs_changes:tr('수정 필요','Needs changes'), reviewed:tr('검수 완료','Reviewed'),
  published:tr('운영본','Published'),
});
const actionLabels = () => ({
  create:tr('신규 등록','Created'),save:tr('문항 수정','Edited'),clone:tr('복제','Cloned'),
  active:tr('출제 상태 변경','Availability changed'),review:tr('검수 상태 변경','Review changed'),
  delete:tr('휴지통으로 이동','Moved to trash'),restore:tr('복원','Restored'),purge:tr('영구 삭제','Purged'),
});
const readableError = error => {
  const code=error?.message || '';
  const mapping = [
    [/CONNECTION_UNAVAILABLE/,tr('저장 서버에 연결할 수 없습니다. 연결을 확인한 뒤 다시 불러오세요.','The draft server is unavailable. Check the connection and reload.')],
    [/REVISION_CONFLICT|BASE_CHANGED/,tr('다른 관리자가 수정했거나 운영본이 변경됐습니다. 최신 초안을 불러온 뒤 다시 시도하세요.','Another administrator changed the draft or the published bank changed. Reload the latest draft and try again.')],
    [/DRAFT_RULE_REFERENCE/,tr('작업 초안의 출제 규칙에서 이 문항을 참조합니다. 규칙을 먼저 정리하세요.','A working-draft rule references this question. Update the rule first.')],
    [/INVALID_RULE_REFERENCE/,tr('기존 출제 규칙의 문항 참조를 확인하세요.','Check the existing selection rule references.')],
    [/REASON_REQUIRED/,tr('작업 사유를 입력하세요.','Enter a reason for this action.')],
    [/PURGE_REFUSED/,tr('보존 참조가 있는 문항은 영구 삭제할 수 없습니다.','A referenced question cannot be permanently deleted.')],
    [/QUESTION_IN_TRASH|QUESTION_NOT_FOUND/,tr('현재 상태에서 사용할 수 없는 문항입니다.','This question is unavailable in its current state.')],
  ];
  return mapping.find(([pattern])=>pattern.test(code))?.[1] || tr('작업을 완료하지 못했습니다. 연결을 확인하고 다시 시도하세요.','Unable to finish. Check your connection and try again.');
};
const denied = e => /ADMIN_REQUIRED|AUTH_REQUIRED|ACCESS_DENIED|JWT expired|PGRST301/i.test(e?.message || '') || [401,403].includes(e?.status);
const editorItem = id => data?.items.find(item => item.id === id);
const original = id => data?.bank.questions.find(item => item.id === id);
const stamp = date => date ? new Intl.DateTimeFormat(lang,{dateStyle:'medium',timeStyle:'short'}).format(new Date(date)) : '—';

function clearAccess(message) {
  generation++;
  preview.stop();
  authorized=null;catalog=[];bank=null;data=null;cursor=null;question=null;busy=false;
  selected.clear();
  if ($('actionDialog').open) $('actionDialog').close();
  dialogAction=null;
  for (const id of ['bankSelect','itemList','questionPreview','historyList','differences','itemMeta','bankStatus','impact','purgeHint','actionFields']) {
    $(id).replaceChildren();
  }
  $('reason').value='';
  $('workbench').hidden=true;
  $('workStatus').textContent=message;
}
async function call(name,args={}) {
  const result=await client.rpc(name,args);
  if (result.error) throw Object.assign(new Error(result.error.message),{status:result.status || result.error.status});
  return result.data;
}
function rpc(method,payload={},target=bank,revision=data?.revision) {
  return call('admin_lesson_test_draft',{
    p_action:method,p_course:target.course,p_lesson:target.lesson,p_revision:revision ?? null,p_payload:payload,
  });
}
function labels() {
  document.documentElement.lang=lang;
  $('language').value=lang;
  for (const [id,ko,en] of [
    ['back','← 문제은행','← Question bank'],['title','작업 초안·휴지통','Working drafts and trash'],
    ['intro','문항 내용을 바꾸려면 파일을 내보내고, 문항 ID를 유지한 채 ‘기존 문항 업데이트’로 등록하세요.','To change question content, export the file, keep the question ID, and choose Update by ID when importing.'],
    ['bankLabel','급수·과','Level and lesson'],['showTrash','휴지통','Trash'],
    ['draftQuality','출제 품질 검사','Check assessment quality'],
    ['draftExchange','일괄 등록·내보내기','Import and export'],['showDrafts','작업 초안만','Drafts only'],['findLabel','문항 ID 검색','Find question ID'],['allLabel','목록 선택','Select visible items'],
    ['reasonLabel','작업 사유','Reason'],['previewTitle','문항 미리보기','Question preview'],['comparisonLabel','운영본과 초안 비교','Published vs. draft'],
    ['historyLabel','문항 변경 이력','Question history'],['confirmAction','확인','Confirm'],['cancelAction','취소','Cancel'],
    ['retryWork','다시 불러오기','Reload'],['deleteQuestion','휴지통으로','Move to trash'],
    ['restoreQuestion','복원','Restore'],['purgeQuestion','영구 삭제','Delete permanently'],['reviewQuestion','검수 상태 변경','Change review status'],
  ]) $(id).textContent=tr(ko,en);
}
function selectEntries(control, values, value) {
  control.replaceChildren(...values.map(([key,text])=>new Option(text,key)));
  if (values.some(([key])=>String(key)===String(value))) control.value=value;
}
function renderBanks() {
  selectEntries($('bankSelect'),catalog.map(b=>[keyOf(b),displayBank(b)]),bank && keyOf(bank));
  $('draftExchange').href='admin-question-exchange.html'+(bank?'?draft='+encodeURIComponent(keyOf(bank)):'');
  $('draftQuality').href='admin-question-quality.html'+(bank?'?bank='+encodeURIComponent(keyOf(bank))+'&changed=1':'');
}
function effectiveItems(onlyDrafts=false) {
  const drafts=data?.items || [];
  const changed=new Set(drafts.map(item=>item.id));
  const originals=onlyDrafts ? [] : data?.bank.questions.filter(q=>!changed.has(q.id))
    .map(q=>({id:q.id,question:q,status:'published',active:true,from_published:true})) || [];
  return [...drafts.filter(item=>!item.deleted_at),...originals]
    .sort((a,b)=>a.question.slot-b.question.slot || a.id.localeCompare(b.id,undefined,{numeric:true}));
}
function itemPool() {
  return trash ? (data?.items || []).filter(item=>item.deleted_at) : effectiveItems(draftsOnly);
}
function renderList() {
  $('showTrash').setAttribute('aria-pressed',String(trash));
  $('showDrafts').setAttribute('aria-pressed',String(draftsOnly));
  $('showDrafts').disabled=trash;
  const search=$('findItem').value.trim().toLowerCase();
  shown=itemPool().filter(item=>item.id.toLowerCase().includes(search));
  $('listTitle').textContent=(trash ? tr('휴지통','Trash') : tr('문항 목록','Questions'))+' · '+shown.length;
  $('itemList').replaceChildren(...shown.map(item=>{
    const row=el('div');row.className='qd-item';
    const label=el('label'),check=el('input');
    check.type='checkbox';check.checked=selected.has(item.id);
    check.setAttribute('aria-label',tr('선택 ','Select ')+item.id);
    check.onchange=()=>{
      if(check.checked)selected.add(item.id);else selected.delete(item.id);
      renderSelection();
    };
    label.append(check);
    const open=action(item.id,()=>{if(!busy) openItem(item.id,true);});
    if (cursor===item.id) open.setAttribute('aria-current','true');
    const hint=el('small',stateLabels()[item.status]+' · '+tr('슬롯 ','Slot ')+item.question.slot+
      (item.deleted_at ? ' · '+stamp(item.deleted_at) : ''));
    hint.className='qd-muted';open.append(hint);
    row.append(label,open);return row;
  }));
  if (!shown.length) $('itemList').append(el('p',tr('표시할 문항이 없습니다.','No questions to show.')));
  renderSelection();
}
function renderSelection() {
  const displayed=shown.filter(item=>selected.has(item.id)).length;
  $('selectAll').disabled=!shown.length;
  $('selectAll').checked=displayed>0&&displayed===shown.length;
  $('selectAll').indeterminate=displayed>0&&displayed<shown.length;
  $('bulkAction').disabled=!displayed;
  $('bulkAction').textContent=trash ? tr(displayed+'개 복원','Restore '+displayed) : tr(displayed+'개 삭제','Delete '+displayed);
}
function renderPreview(current) {
  preview.stop();
  $('questionPreview').replaceChildren(preview.render(current,lang));
}
function drawDiff(current) {
  const base=original(cursor);
  const output=$('differences');
  output.replaceChildren();
  if(!base){
    output.append(el('p',tr('운영본이 없는 신규 초안입니다.','This draft has no published version.')));
    return;
  }
  const fields=['type','slot','prompt','promptKo','promptEn','passage','dialogue','options','optionsKo','optionsEn','answerIndex',
    'explanationKo','explanationEn','skillTag','lessonTarget','audioText','audioDialogue','audioAssets'];
  const readable=(key,value)=>key==='audioAssets'?tr((value?.length||0)+'건',(value?.length||0)+' recordings')
    : key==='answerIndex'&&Number.isInteger(value)?String(value+1)
    : value==null?'—':typeof value==='string'?value:JSON.stringify(value);
  for(const key of fields){
    if(JSON.stringify(base[key])===JSON.stringify(current[key]))continue;
    output.append(el('dt',key),el('dd',tr('운영  ','Published  ')+readable(key,base[key])+'\n'+tr('초안  ','Draft  ')+readable(key,current[key])));
  }
  const item=editorItem(cursor);
  if(item && !item.active)output.append(el('dt',tr('초안 출제 상태','Draft availability')),el('dd',tr('운영 중 → 초안 비활성','Published → draft inactive')));
  if(!output.childElementCount)output.append(el('p',tr('내용 차이가 없습니다.','No content differences.')));
}
function drawImpact(item,current) {
  if(!item && !current){$('impact').textContent='';return;}
  const references=(data.bank.similarityRules||[]).filter(rule=>rule.questionIds.includes(cursor)).length+
    (data.bank.answerExposureRules||[]).filter(rule=>rule.targetIds.includes(cursor)).length;
  const candidates=effectiveItems().filter(m=>m.id!==cursor&&m.active&&m.question.type===current.type);
  const matching=candidates.filter(m=>m.question.slot===current.slot).length;
  const quota=data.bank.distribution?.[current.type] ?? '—';
  $('impact').textContent=tr(
    '영향 검토 · 슬롯 '+current.slot+' 다른 활성 후보 '+matching+'개 · 유형 활성 후보 '+candidates.length+'개 / 배정 '+quota+'개 · 기존 규칙 참조 '+references+'건. 규칙과 운영 시험은 변경되지 않습니다.',
    'Impact · slot '+current.slot+' has '+matching+' other active candidates · '+candidates.length+' active candidates for type quota '+quota+' · '+references+' rule references. Published rules and exams are unchanged.'
  );
}
function renderEditor() {
  if(bank)$('draftQuality').href='admin-question-quality.html?bank='+encodeURIComponent(keyOf(bank))+(cursor?'&id='+encodeURIComponent(cursor):'&changed=1');
  const item=editorItem(cursor), has=question!==null;
  const inTrash=Boolean(item?.deleted_at);
  $('editorTitle').textContent=cursor || tr('문항 선택','Select a question');
  $('itemMeta').textContent=!has?'':[
    stateLabels()[item?.status || 'published'],
    !cursor || item ? (item?.active?tr('초안 활성','Draft active'):tr('초안 비활성','Draft inactive')) : '',
    item?.updated_at && tr('마지막 저장 ','Last saved ')+stamp(item.updated_at),
    item?.reviewed_by && tr('검수자 ','Reviewer ')+item.reviewed_by,
    item?.deleted_at && tr('삭제 ','Deleted ')+stamp(item.deleted_at)+' · '+item.deleted_by+' · '+item.delete_reason,
  ].filter(Boolean).join(' · ');
  $('previewSection').hidden=!has;
  $('itemActions').hidden=!cursor;
  $('comparison').hidden=!cursor;
  $('historyPanel').hidden=!cursor;
  for(const id of ['reviewQuestion','toggleActive','deleteQuestion'])$(id).hidden=!cursor||inTrash;
  $('toggleActive').textContent=item?.active || (!item&&cursor) ? tr('출제 비활성화','Deactivate in draft') : tr('출제 활성화','Activate in draft');
  $('restoreQuestion').hidden=$('purgeQuestion').hidden=!inTrash;
  $('purgeQuestion').disabled=Boolean(item?.purgeReason);
  const limitations={
    PUBLISHED_REFERENCE:tr('운영본 또는 출제 규칙이 참조합니다.','Referenced by a published bank or rule.'),
    EXAM_REFERENCE:tr('시험 스냅샷이 참조합니다.','Referenced by an exam snapshot.'),
    AUDIO_REFERENCE:tr('등록 음원 참조가 있습니다.','A recording is attached.'),
    COPY_REFERENCE:tr('이 문항의 복제 초안이 있습니다.','Another draft references this original.'),
  };
  $('purgeHint').textContent=inTrash?(limitations[item.purgeReason]||tr('보존 참조 없음 · 사유 확인 후 영구 삭제 가능','No protected references. Permanent deletion requires a reason.')):'';
  if(has){
    renderPreview(question);drawDiff(question);drawImpact(item,question);
  } else {
    $('questionPreview').replaceChildren();$('differences').replaceChildren();
  }
}
function openItem(id, focus=false) {
  preview.stop();
  const item=editorItem(id), base=original(id);
  cursor=id || null;question=item?.question || base || null;
  if(!question)cursor=null;
  $('reason').value='';$('historyPanel').open=false;$('historyList').replaceChildren();
  renderList();renderEditor();
  if(focus)$('editorTitle').focus();
}
async function loadBank(target,id) {
  const ticket=++generation;
  bank=target;
  preview.stop();
  $('workbench').hidden=true;
  $('questionPreview').replaceChildren();
  $('workStatus').textContent=tr('작업 초안을 불러오는 중…','Loading working draft…');
  try {
    const current=await rpc('read',{},target,null);
    if(ticket!==generation)return false;
    data=current;
    $('workStatus').textContent=current.baseChanged?tr('운영본 버전이 변경되었습니다. 초안은 확인할 수 있으나 저장은 차단됩니다.','The published version changed. Drafts can be viewed, but saving is blocked.'):'';
    $('bankStatus').textContent=tr('운영 기준 ','Published baseline ')+current.baseRevision+' · '+tr('공유 초안 리비전 ','Shared draft revision ')+current.revision;
    $('retryWork').hidden=true;
    $('workbench').hidden=false;
    renderBanks();
    selected.clear();
    openItem(id);
    return true;
  } catch(error){
    if(ticket!==generation)return false;
    if(denied(error))clearAccess(tr('관리자 권한이 필요합니다.','Administrator access is required.'));
    else{
      $('workStatus').textContent=readableError(error);
      $('retryWork').hidden=false;
      $('workbench').hidden=true;data=null;cursor=null;question=null;
      for(const id of ['questionPreview','historyList','differences','itemMeta','itemList','actionFields'])$(id).replaceChildren();
      $('reason').value='';
    }
    return false;
  }
}
async function access(initial) {
  if(recheckPending)return;
  recheckPending=true;
  const ticket=generation;
  if(initial)$('workStatus').textContent=tr('관리자 권한을 확인하는 중…','Checking administrator access…');
  try {
    const auth=await window.MinssemAuth.getUser();
    if(ticket!==generation)return;
    if(auth.error?.name==='AuthRetryableFetchError'||auth.error?.status>=500)throw Error('CONNECTION_UNAVAILABLE');
    if(!auth.data?.user)throw Error('AUTH_REQUIRED');
    if(authorized && auth.data.user.id!==authorized)clearAccess('');
    const checkTicket=generation;
    const result=await call('admin_lesson_test_bank');
    if(checkTicket!==generation)return;
    authorized=auth.data.user.id;
    catalog=result.banks;
    if(!catalog.length){
      clearAccess(tr('등록된 문제은행이 없습니다.','No question banks are registered.'));
      return;
    }
    if(initial||!data){
      const target=catalog.find(b=>b.course===query.get('course')&&String(b.lesson)===query.get('lesson'))||catalog[0];
      if(query.get('new')==='1'){
        location.replace('admin-question-exchange.html?draft='+encodeURIComponent(keyOf(target)));
        return;
      }
      await loadBank(target,query.get('id'));
    }
  }catch(error){
    if(ticket!==generation)return;
    clearAccess(denied(error)?tr('관리자 권한이 필요합니다.','Administrator access is required.'):readableError(error));
    $('retryWork').hidden=denied(error);
  }finally{recheckPending=false;}
}
function openAction(kind,ids) {
  if(busy)return;
  dialogAction={kind,ids};
  $('actionTitle').textContent=actionLabels()[kind];
  $('actionStatus').textContent='';
  const output=$('actionFields');output.replaceChildren();
  function add(name,caption,control) {
    const label=el('label');label.className='qd-field';
    control.name=name;label.append(el('span',caption),control);output.append(label);
    return control;
  }
  if(kind==='review'){
    const status=add('status',tr('검수 상태','Review status'),el('select'));
    selectEntries(status,Object.entries(stateLabels()).filter(([k])=>k!=='published'),editorItem(cursor)?.status || 'pending');
    const checks=[
      ['중국어 표현 정확성','Chinese is accurate'],['급수별 난이도 적절','Level and difficulty are appropriate'],
      ['복수 정답 확인','Checked for multiple correct answers'],['정답 노출 확인','Checked for exposed answers'],
      ['유사 문항 확인','Checked for similar questions'],['평가 요소 적절','Assessment target is appropriate'],
    ];
    for(const [ko,en] of checks){
      const label=el('label'),input=el('input');input.type='checkbox';input.name='reviewCheck';
      label.append(input,document.createTextNode(' '+tr(ko,en)));output.append(label);
    }
  }
  if(['delete','purge','review'].includes(kind)){
    const reason=add('reason',tr('작업 사유','Reason'),el('textarea'));
    reason.maxLength=2000;reason.value=$('reason').value;
    if(kind!=='review')reason.required=true;
  }
  if(kind==='delete'||kind==='restore'){
    const chosen=shown.filter(item=>ids.includes(item.id));
    const slots=[...new Set(chosen.map(item=>item.question.slot))].join(', ');
    const rules=[...(data.bank.similarityRules||[]).map(r=>r.questionIds),...(data.bank.answerExposureRules||[]).map(r=>r.targetIds)];
    const retained=rules.filter(references=>ids.some(id=>references.includes(id))).length;
    output.append(el('p',tr(ids.length+'개 문항 · 슬롯 '+slots+' · 보존되는 기존 규칙 '+retained+'건.',
      ids.length+' questions · slots '+slots+' · '+retained+' existing rules retained.')));
  }
  if(kind==='purge')output.append(el('p',tr('초안 내용을 복구할 수 없습니다. 이력에는 작업 기록만 남습니다.','Draft content cannot be recovered. The audit log retains the action.')));
  $('actionDialog').showModal();
}
async function applyAction() {
  if(!dialogAction || busy)return;
  const {kind,ids}=dialogAction;
  const values=new FormData($('actionForm'));
  const payload={id:ids[0],ids,reason:String(values.get('reason')||$('reason').value||'').trim()};
  const target=bank, revision=data.revision;
  if(kind==='active')payload.active=!(editorItem(cursor)?.active ?? Boolean(original(cursor)));
  if(kind==='review'){
    payload.status=values.get('status');
    if(payload.status==='reviewed'&&values.getAll('reviewCheck').length!==6){
      $('actionStatus').textContent=tr('검수 완료 전에 여섯 항목을 확인하세요.','Confirm all six review checks before marking reviewed.');
      return;
    }
    if(payload.status==='reviewed')payload.checksConfirmed=true;
  }
  const ticket=generation;
  busy=true;$('confirmAction').disabled=true;
  try{
    const result=await rpc(kind,payload,target,revision);
    if(ticket!==generation)return;
    $('actionDialog').close();
    if(kind==='restore')trash=false;
    const targetId=['delete','purge'].includes(kind)?null:result.ids[0];
    await loadBank(target,targetId);
  }catch(error){
    if(ticket!==generation)return;
    if(denied(error))clearAccess(tr('관리자 권한이 필요합니다.','Administrator access is required.'));
    else{
      $('actionStatus').textContent=readableError(error);
      if(/REVISION_CONFLICT|BASE_CHANGED/.test(error.message)){
        $('workStatus').textContent=readableError(error);
        $('retryWork').hidden=false;
      }
    }
  }finally{
    busy=false;$('confirmAction').disabled=false;
  }
}
async function history() {
  if(!cursor || !$('historyPanel').open)return;
  const id=cursor,ticket=generation;
  try{
    const list=await rpc('history',{id});
    if(ticket!==generation||id!==cursor)return;
    $('historyList').replaceChildren(...list.map(event=>{
      const row=el('article'), title=el('strong',actionLabels()[event.action]||event.action);
      row.append(title,el('p',stamp(event.created_at)+' · '+event.actor+' · r'+event.bank_revision));
      if(event.reason)row.append(el('p',event.reason));
      const before=event.before_data?.question, after=event.after_data?.question;
      const comparable={'type':tr('유형','Type'),'slot':tr('슬롯','Slot'),'prompt':tr('중국어 발문','Chinese prompt'),
        'promptKo':tr('한국어 발문','Korean prompt'),'promptEn':tr('영어 발문','English prompt'),'passage':tr('지문','Passage'),
        'dialogue':tr('대화','Dialogue'),'options':tr('공통 보기','Shared options'),'optionsKo':tr('한국어 보기','Korean options'),
        'optionsEn':tr('영어 보기','English options'),'answerIndex':tr('정답 인덱스','Answer index'),
        'explanationKo':tr('한국어 해설','Korean explanation'),'explanationEn':tr('영어 해설','English explanation'),
        'skillTag':'skillTag','lessonTarget':'lessonTarget','audioText':tr('듣기 대본','Audio text'),'audioDialogue':tr('듣기 대화','Audio dialogue')};
      for(const [key,label] of Object.entries(comparable)){
        if(JSON.stringify(before?.[key])===JSON.stringify(after?.[key]))continue;
        row.append(el('p',label+'\n'+JSON.stringify(before?.[key]??null)+' → '+JSON.stringify(after?.[key]??null)));
      }
      for(const key of ['active','status','audioFingerprint'])if(event.before_data?.[key]!==event.after_data?.[key])
        row.append(el('p',key+' · '+String(event.before_data?.[key]??'—')+' → '+String(event.after_data?.[key]??'—')));
      return row;
    }));
    if(!list.length)$('historyList').append(el('p',tr('아직 변경 이력이 없습니다.','No changes recorded.')));
  }catch(error){
    if(ticket===generation){
      if(denied(error))clearAccess(tr('관리자 권한이 필요합니다.','Administrator access is required.'));
      else $('historyList').textContent=readableError(error);
    }
  }
}

$('bankSelect').onchange=event=>{
  const target=catalog.find(b=>keyOf(b)===event.currentTarget.value);
  if(busy){renderBanks();return;}
  trash=false;void loadBank(target,null);
};
$('showTrash').onclick=()=>{if(!busy){trash=!trash;selected.clear();openItem(null);}};
$('showDrafts').onclick=()=>{if(!busy){draftsOnly=!draftsOnly;selected.clear();openItem(null);}};
$('findItem').oninput=renderList;
$('selectAll').onchange=event=>{
  for(const item of shown)if(event.currentTarget.checked)selected.add(item.id);else selected.delete(item.id);
  renderList();
};
$('bulkAction').onclick=()=>openAction(trash?'restore':'delete',shown.filter(item=>selected.has(item.id)).map(item=>item.id));
$('retryWork').onclick=()=>{if(busy)return;if(authorized&&bank)void loadBank(bank,cursor);else void access(true);};
for(const [id,kind] of [['reviewQuestion','review'],['toggleActive','active'],
 ['deleteQuestion','delete'],['restoreQuestion','restore'],['purgeQuestion','purge']])$(id).onclick=()=>openAction(kind,[cursor]);
$('actionForm').onsubmit=event=>{event.preventDefault();void applyAction();};
$('cancelAction').onclick=()=>{if(!busy)$('actionDialog').close();};
$('actionDialog').addEventListener('cancel',event=>{if(busy)event.preventDefault();});
$('historyPanel').ontoggle=()=>void history();
$('language').onchange=()=>{
  lang=$('language').value;
  localStorage.setItem('minssem-language',lang);
  labels();
  if(data){renderBanks();renderList();renderEditor();void history();}
};
window.addEventListener('pagehide',()=>clearAccess(''));
window.addEventListener('pageshow',event=>{if(event.persisted)void access(true);});
client.auth.onAuthStateChange((event,session)=>{
  if(event==='SIGNED_OUT'||(session?.user?.id&&authorized&&session.user.id!==authorized)){
    clearAccess(tr('관리자 권한이 필요합니다.','Administrator access is required.'));
  }
});
setInterval(()=>{if(authorized&&!document.hidden)void access(false);},30000);
window.addEventListener('focus',()=>{if(authorized)void access(false);});
labels();
void access(true);
})();
