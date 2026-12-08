/* Admin-only shared lesson draft. No question content is stored in the browser. */
(() => {
'use strict';

const $ = id => document.getElementById(id);
const client = window.MinssemBackend.client;
const preview = window.MinssemAdminQuestionPreview;
const engine = window.MinssemLessonTest;
const query = new URLSearchParams(location.search);
let lang = localStorage.getItem('minssem-language') === 'en' ? 'en' : 'ko';
let catalog = [], bank = null, data = null, cursor = null, question = null, note = '';
let trash = false, draftsOnly = false, selected = new Set(), shown = [];
let busy = false, dirty = false, edited = 0, hold = 0, generation = 0, conflict = false, checkpoint = false;
let dialogAction = null, authorized = null, recheckPending = false, saveMessage = '', removeRecording = false, audioSource = '';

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
    [/REVISION_CONFLICT|BASE_CHANGED/,tr('다른 관리자가 수정했거나 운영본이 변경됐습니다. 입력을 확인한 후 최신본을 불러오세요.','Another administrator changed the draft or the published bank changed. Check your input before loading the latest version.')],
    [/INVALID_SLOT/,tr('이 과에 해당 문제 유형과 맞는 슬롯을 선택하세요.','Select a slot assigned to this question type.')],
    [/INVALID_TYPE/,tr('지원하는 문제 유형을 선택하세요.','Choose a supported question type.')],
    [/INVALID_ANSWER/,tr('보기 범위에 있는 정답을 선택하세요.','Choose a valid correct option.')],
    [/INVALID_OPTIONS|FIXED_OPTION_ORDER/,tr('중복·빈 보기 없이 유형에 맞는 보기와 한영 개수를 확인하세요.','Check the number, order and uniqueness of options in both languages.')],
    [/MISSING_EXPLANATION/,tr('한국어·영어 해설을 입력하세요.','Enter Korean and English explanations.')],
    [/DRAFT_RULE_REFERENCE/,tr('작업 초안의 출제 규칙에서 이 문항을 참조합니다. 규칙을 먼저 정리하세요.','A working-draft rule references this question. Update the rule first.')],
    [/INVALID_RULE_REFERENCE/,tr('기존 출제 규칙의 문항 참조를 확인하세요.','Check the existing selection rule references.')],
    [/INVALID_AUDIO/,tr('대본과 등록 음원이 맞는지 확인하세요. 변경된 대본은 등록 음원을 분리해야 합니다.','Check that the transcript matches the recording. Detach the recording if the transcript changed.')],
    [/MISSING_PROMPT|INVALID_DIALOGUE|INVALID_READING|INVALID_WORD_POSITION/,tr('문제 유형에 필요한 발문·지문·대화·삽입 단어를 확인하세요.','Check the prompt, passage, dialogue or insertion word required by this type.')],
    [/REASON_REQUIRED/,tr('작업 사유를 입력하세요.','Enter a reason for this action.')],
    [/PURGE_REFUSED/,tr('보존 참조가 있는 문항은 영구 삭제할 수 없습니다.','A referenced question cannot be permanently deleted.')],
    [/QUESTION_IN_TRASH|QUESTION_NOT_FOUND|INVALID_SOURCE/,tr('현재 상태에서 사용할 수 없는 문항입니다.','This question is unavailable in its current state.')],
  ];
  return mapping.find(([pattern])=>pattern.test(code))?.[1] || tr('작업을 완료하지 못했습니다. 연결을 확인하고 다시 시도하세요.','Unable to finish. Check your connection and try again.');
};
const denied = e => /ADMIN_REQUIRED|AUTH_REQUIRED|ACCESS_DENIED|JWT expired|PGRST301/i.test(e?.message || '') || [401,403].includes(e?.status);
const editorItem = id => data?.items.find(item => item.id === id);
const original = id => data?.bank.questions.find(item => item.id === id);
const stamp = date => date ? new Intl.DateTimeFormat(lang,{dateStyle:'medium',timeStyle:'short'}).format(new Date(date)) : '—';

function clearAccess(message) {
  generation++;
  clearTimeout(hold);
  preview.stop();
  authorized=null;catalog=[];bank=null;data=null;cursor=null;question=null;note='';dirty=false;checkpoint=false;busy=false;
  selected.clear();
  if ($('actionDialog').open) $('actionDialog').close();
  dialogAction=null;
  for (const id of ['bankSelect','itemList','fields','questionPreview','historyList','differences','itemMeta','bankStatus','impact','purgeHint','actionFields']) {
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
function guard() {
  if (busy) return false;
  if (!dirty || window.confirm(tr('저장하지 않은 문항 변경을 취소할까요?','Discard unsaved question changes?'))) {
    clearTimeout(hold);
    return true;
  }
  return false;
}
function labels() {
  document.documentElement.lang=lang;
  $('language').value=lang;
  for (const [id,ko,en] of [
    ['back','← 문제은행','← Question bank'],['title','문항 편집','Question editor'],
    ['intro','작업 초안에서만 수정합니다. 운영 문항과 학생 시험은 그대로 유지됩니다.','Changes go to a working draft. Published questions and student exams stay intact.'],
    ['bankLabel','급수·과','Level and lesson'],['newQuestion','신규 문항','New question'],['showTrash','휴지통','Trash'],
    ['draftQuality','출제 품질 검사','Check assessment quality'],
    ['draftExchange','일괄 등록·내보내기','Import and export'],['showDrafts','작업 초안만','Drafts only'],['findLabel','문항 ID 검색','Find question ID'],['allLabel','목록 선택','Select visible items'],
    ['saveQuestion','임시 저장','Save draft'],['reloadQuestion','서버 최신본 불러오기','Load latest version'],
    ['reasonLabel','작업 사유','Reason'],['previewTitle','문항 미리보기','Question preview'],['comparisonLabel','운영본과 초안 비교','Published vs. draft'],
    ['historyLabel','문항 변경 이력','Question history'],['confirmAction','확인','Confirm'],['cancelAction','취소','Cancel'],
    ['retryWork','다시 불러오기','Reload'],['cloneQuestion','문항 복제','Duplicate'],['deleteQuestion','휴지통으로','Move to trash'],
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
    const open=action(item.id,()=>{if(guard()) openItem(item.id,true);});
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
function slotTypes(type) {
  return [...new Set(data.bank.questions.filter(q=>q.type===type).map(q=>q.slot))].sort((a,b)=>a-b);
}
function createField(name,label,value,{wide=false,select=null,single=false}={}) {
  const line=el('label'), control=el(select ? 'select' : single ? 'input' : 'textarea');
  line.className='qd-field'+(wide?' qd-wide':'');
  control.name=name;
  if (select) selectEntries(control,select,value);
  else {
    control.value=value ?? '';
    control.maxLength= name==='note' ? 4000 : 8000;
    control.autocomplete='off';
  }
  line.append(el('span',label),control);
  $('fields').append(line);
}
const lines = value => value.split('\n').map(text=>text.trim()).filter(Boolean);
const commonFields = [
  ['prompt','중국어 발문','Chinese prompt'],['promptKo','한국어 발문','Korean prompt'],['promptEn','영어 발문','English prompt'],
  ['contextKo','한국어 문맥','Korean context'],['contextEn','영어 문맥','English context'],['pinyin','병음','Pinyin'],
  ['explanationKo','한국어 해설','Korean explanation'],['explanationEn','영어 해설','English explanation'],
  ['skillTag','평가 요소','Skill tag'],['lessonTarget','평가 대상 어휘','Lesson target'],
];
function renderFields() {
  const q=question;
  $('fields').replaceChildren();
  const types=[...new Set(data.bank.questions.map(x=>x.type))].map(type=>[type,engine.types[type]?.[lang] || type]);
  createField('type',tr('문제 유형','Question type'),q.type,{select:types});
  createField('slot',tr('슬롯','Slot'),q.slot,{select:slotTypes(q.type).map(slot=>[slot,slot])});
  for(const [key,ko,en] of commonFields) createField(key,tr(ko,en),q[key],{wide:key==='prompt',single:['pinyin','skillTag','lessonTarget'].includes(key)});
  if(q.type==='reading_comprehension')createField('passage',tr('독해 지문','Reading passage'),q.passage,{wide:true});
  if(q.type.startsWith('dialogue_'))createField('dialogue',tr('대화문 · 한 줄씩','Dialogue · one line per turn'),q.dialogue?.join('\n'),{wide:true});
  if(q.type==='word_position')createField('targetWord',tr('넣을 단어','Word to insert'),q.targetWord,{single:true,wide:true});
  if(q.type!=='listening_judgment') {
    if (q.type!=='reading_comprehension')createField('options',tr('공통 보기 · 한 줄씩','Shared options · one per line'),q.options?.join('\n'),{wide:true});
    createField('optionsKo',tr('한국어 보기 · 한 줄씩','Korean options · one per line'),q.optionsKo?.join('\n'));
    createField('optionsEn',tr('영어 보기 · 한 줄씩','English options · one per line'),q.optionsEn?.join('\n'));
  }
  createField('answerIndex',tr('정답 위치 · 1부터','Correct option · starts at 1'),Number.isInteger(q.answerIndex)?q.answerIndex+1:'',{single:true});
  if(engine.types[q.type]?.audio) {
    createField('audioText',tr('단일 듣기 대본','Single-speaker transcript'),q.audioText,{wide:true});
    createField('audioDialogue',tr('듣기 대화 · A: … / B: … 각 줄','Listening dialogue · A: … / B: … per line'),
      q.audioDialogue?.map(line=>line.speaker+': '+line.text).join('\n'),{wide:true});
    const recorded=data.bank.questions.filter(item=>item.audioAssets?.length && engine.types[item.type]?.audio);
    if(recorded.length)createField('audioSource',tr('이 과의 등록 음원 참조','Use a recording from this bank'),audioSource,{select:[
      ['',tr('현재 참조 또는 브라우저 음성','Current reference or browser voice')],...recorded.map(item=>[item.id,item.id]),
    ],wide:true});
    if(q.audioAssets?.length){
      createField('detachAudio',tr('등록 음원','Recorded audio'),removeRecording?'remove':'keep',{select:[
        ['keep',tr('기존 참조 유지','Keep trusted recording')],['remove',tr('녹음 참조 분리','Detach recording')],
      ],wide:true});
    }
  }
  createField('note',tr('내부 검수 메모','Internal review note'),note,{wide:true});
}
function readForm() {
  const values=new FormData($('questionForm'));
  const patch={};
  for(const [key] of commonFields)patch[key]=String(values.get(key)||'').trim() || null;
  patch.type=String(values.get('type'));
  patch.slot=Number(values.get('slot'));
  patch.answerIndex=values.get('answerIndex') ? Number(values.get('answerIndex'))-1 : null;
  for(const key of ['passage','targetWord','audioText'])patch[key]=String(values.get(key)||'').trim() || null;
  const dialogue=lines(String(values.get('dialogue')||''));
  patch.dialogue=dialogue.length?dialogue:null;
  const audioDialogue=lines(String(values.get('audioDialogue')||''));
  patch.audioDialogue=audioDialogue.length?audioDialogue.map(line=>{
    const match=line.match(/^([AB])[:：]\s*(.+)$/);
    return match?{speaker:match[1],text:match[2]}:{speaker:'?',text:line};
  }):null;
  for(const key of ['options','optionsKo','optionsEn']){
    const options=lines(String(values.get(key)||''));
    patch[key]=options.length?options:null;
  }
  if(patch.type==='listening_judgment')patch.options=['正确','错误'];
  if(patch.options)patch.optionsKo=patch.optionsEn=null;
  audioSource=String(values.get('audioSource') || '');
  const detach=values.get('detachAudio')==='remove' || (!!question?.audioAssets?.length && !engine.types[patch.type]?.audio);
  note=String(values.get('note') || '').trim();
  removeRecording=detach;
  return patch;
}
function withPatch(patch) {
  const merged={...(question || {}),...patch};
  for(const key of Object.keys(merged))if(merged[key]===null)delete merged[key];
  if(removeRecording){
    delete merged.audioAssets;
    delete merged.audioSpeakerStyle;
    delete merged.audioSourceId;
  }
  const recorded=audioSource && original(audioSource);
  if(recorded?.audioAssets){
    merged.audioAssets=recorded.audioAssets;
    merged.audioSpeakerStyle=recorded.audioSpeakerStyle;
    merged.audioSourceId=recorded.id;
  }
  return merged;
}
function renderPreview(current) {
  preview.stop();
  $('questionPreview').replaceChildren(preview.render({...current,id:cursor || 'draft-preview'},lang));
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
function setSaveMessage(value) {
  saveMessage=value;
  $('saveStatus').textContent=value;
  $('reloadQuestion').hidden=!conflict;
}
function renderEditor() {
  if(bank)$('draftQuality').href='admin-question-quality.html?bank='+encodeURIComponent(keyOf(bank))+(cursor?'&id='+encodeURIComponent(cursor):'&changed=1');
  const item=editorItem(cursor), has=question!==null;
  const inTrash=Boolean(item?.deleted_at);
  $('editorTitle').textContent=cursor || (has?tr('신규 문항','New question'):tr('문항 선택','Select a question'));
  $('itemMeta').textContent=!has?'':[
    stateLabels()[item?.status || (cursor?'published':'draft')],
    !cursor || item ? (item?.active?tr('초안 활성','Draft active'):tr('초안 비활성','Draft inactive')) : '',
    item?.updated_at && tr('마지막 저장 ','Last saved ')+stamp(item.updated_at),
    item?.reviewed_by && tr('검수자 ','Reviewer ')+item.reviewed_by,
    item?.deleted_at && tr('삭제 ','Deleted ')+stamp(item.deleted_at)+' · '+item.deleted_by+' · '+item.delete_reason,
  ].filter(Boolean).join(' · ');
  $('questionForm').hidden=!has || inTrash || trash;
  $('previewSection').hidden=!has;
  $('itemActions').hidden=!cursor;
  $('comparison').hidden=!cursor;
  $('historyPanel').hidden=!cursor;
  for(const id of ['reviewQuestion','toggleActive','cloneQuestion','deleteQuestion'])$(id).hidden=!cursor||inTrash;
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
    if (!inTrash) renderFields();
    renderPreview(question);drawDiff(question);drawImpact(item,question);
  } else {
    $('fields').replaceChildren();$('questionPreview').replaceChildren();$('differences').replaceChildren();
  }
  setSaveMessage(saveMessage);
}
function openItem(id, focus=false) {
  preview.stop();clearTimeout(hold);
  const item=editorItem(id), base=original(id);
  cursor=id || null;question=item?.question || base || null;note=item?.note || '';
  if(!question)cursor=null;
  conflict=false;dirty=false;checkpoint=false;removeRecording=false;audioSource='';saveMessage='';
  $('reason').value='';$('historyPanel').open=false;$('historyList').replaceChildren();
  renderList();renderEditor();
  if(focus)$('editorTitle').focus();
}
function newDraft() {
  if(!guard())return;
  trash=false;openItem(null);
  const first=data.bank.questions[0];
  if(!first)return;
  question={type:first.type,slot:first.slot};
  if(first.type==='listening_judgment')question.options=['正确','错误'];
  renderEditor();$('editorTitle').focus();
}

async function loadBank(target,id,preserve=false) {
  const ticket=++generation;
  bank=target;
  if(!preserve){
    preview.stop();$('questionForm').hidden=true;$('previewSection').hidden=true;
    $('itemList').replaceChildren();$('fields').replaceChildren();$('questionPreview').replaceChildren();
  }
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
    if(!preserve){
      selected.clear();
      openItem(id);
    }else renderList();
    return true;
  } catch(error){
    if(ticket!==generation)return false;
    if(denied(error))clearAccess(tr('관리자 권한이 필요합니다.','Administrator access is required.'));
    else{
      $('workStatus').textContent=readableError(error);
      $('retryWork').hidden=false;
      if(!preserve){
        $('workbench').hidden=true;data=null;cursor=null;question=null;dirty=false;note='';
        for(const id of ['fields','questionPreview','historyList','differences','itemMeta','itemList','actionFields'])$(id).replaceChildren();
        $('reason').value='';
      }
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
      const loaded=await loadBank(target,query.get('id'));
      if(loaded&&initial&&query.get('new')==='1')newDraft();
    }
  }catch(error){
    if(ticket!==generation)return;
    clearAccess(denied(error)?tr('관리자 권한이 필요합니다.','Administrator access is required.'):readableError(error));
    $('retryWork').hidden=denied(error);
  }finally{recheckPending=false;}
}
function schedule() {
  clearTimeout(hold);
  if(!conflict && dirty)hold=setTimeout(()=>void save(true),1300);
}
function plausible(q) {
  const opts=q.options||q.optionsKo;
  return !!(opts?.length>=2&&Number.isInteger(q.answerIndex)&&q.answerIndex>=0&&q.answerIndex<opts.length&&
    q.explanationKo&&q.explanationEn&&(q.options||opts.length===q.optionsEn?.length)&&
    (q.prompt||q.promptKo||q.passage||q.dialogue||q.audioText||q.audioDialogue));
}
async function save(auto) {
  clearTimeout(hold);
  if (busy || conflict || (!dirty && (auto || !checkpoint)) || !question) return;
  const patch=readForm();
  if(auto&&!plausible(patch)){
    setSaveMessage(tr('필수값 입력 후 자동 저장합니다.','Auto-save waits for the required fields.'));
    return;
  }
  const sequence=edited, ticket=generation, target=bank, id=cursor;
  const proposed=withPatch(patch);
  busy=true;$('saveQuestion').disabled=true;
  setSaveMessage(tr('저장 중…','Saving…'));
  try {
    const result=await rpc(id?'save':'create',{id,question:patch,note,auto,removeRecording,audioSource},target);
    if(ticket!==generation)return;
    cursor=result.ids[0];data.revision=result.revision;
    dirty=sequence!==edited;
    checkpoint=auto&&Boolean(id);
    if(!dirty){question=proposed;removeRecording=false;audioSource='';}
    if(await loadBank(target,cursor,true)){
      if(!dirty){
        setSaveMessage(tr('저장됨 ','Saved ')+stamp(result.updatedAt));
        const current=editorItem(cursor);
        question=current.question;
        note=current.note;
        renderEditor();
      }else{
        setSaveMessage(tr('저장되지 않은 변경','Unsaved changes'));
        schedule();
      }
    }
  }catch(error){
    if(ticket!==generation)return;
    if(denied(error))clearAccess(tr('관리자 권한이 필요합니다.','Administrator access is required.'));
    else {
      conflict=/REVISION_CONFLICT|BASE_CHANGED/.test(error.message);
      setSaveMessage(readableError(error));
    }
  }finally{
    busy=false;$('saveQuestion').disabled=false;
  }
}

function openAction(kind,ids) {
  if(!guard())return;
  dialogAction={kind,ids};
  $('actionTitle').textContent=actionLabels()[kind];
  $('actionStatus').textContent='';
  const output=$('actionFields');output.replaceChildren();
  function add(name,caption,control) {
    const label=el('label');label.className='qd-field';
    control.name=name;label.append(el('span',caption),control);output.append(label);
    return control;
  }
  if(kind==='clone'){
    const dest=add('bank',tr('대상 급수·과','Destination bank'),el('select'));
    selectEntries(dest,catalog.map(b=>[keyOf(b),displayBank(b)]),keyOf(bank));
    const slot=add('slot',tr('대상 슬롯','Destination slot'),el('input'));
    slot.type='number';slot.min=1;slot.required=true;slot.value=question.slot || 1;
    output.append(el('p',tr('대상 과의 같은 문제 유형 슬롯을 선택하세요. 원본 충돌 규칙은 복사되지 않습니다.','Choose a destination slot with the same question type. Conflict rules are not copied.')));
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
  const target=kind==='clone'?catalog.find(b=>keyOf(b)===values.get('bank')):bank;
  let revision=data.revision;
  if(kind==='active')payload.active=!(editorItem(cursor)?.active ?? Boolean(original(cursor)));
  if(kind==='review'){
    payload.status=values.get('status');
    if(payload.status==='reviewed'&&values.getAll('reviewCheck').length!==6){
      $('actionStatus').textContent=tr('검수 완료 전에 여섯 항목을 확인하세요.','Confirm all six review checks before marking reviewed.');
      return;
    }
    if(payload.status==='reviewed')payload.checksConfirmed=true;
  }
  if(kind==='clone'){
    payload.source={course:bank.course,lesson:bank.lesson,id:cursor};
    payload.slot=Number(values.get('slot'));
  }
  const ticket=generation;
  busy=true;$('confirmAction').disabled=true;
  try{
    if(keyOf(target)!==keyOf(bank))revision=(await rpc('read',{},target,null)).revision;
    if(ticket!==generation)return;
    const result=await rpc(kind,payload,target,revision);
    if(ticket!==generation)return;
    $('actionDialog').close();
    if(kind==='restore'||kind==='clone')trash=false;
    const targetId=['delete','purge'].includes(kind)?null:result.ids[0];
    await loadBank(target,targetId);
  }catch(error){
    if(ticket!==generation)return;
    if(denied(error))clearAccess(tr('관리자 권한이 필요합니다.','Administrator access is required.'));
    else $('actionStatus').textContent=readableError(error);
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
  if(!guard()){renderBanks();return;}
  trash=false;void loadBank(target,null);
};
$('newQuestion').onclick=newDraft;
$('showTrash').onclick=()=>{if(guard()){trash=!trash;selected.clear();openItem(null);}};
$('showDrafts').onclick=()=>{if(guard()){draftsOnly=!draftsOnly;selected.clear();openItem(null);}};
$('findItem').oninput=renderList;
$('selectAll').onchange=event=>{
  for(const item of shown)if(event.currentTarget.checked)selected.add(item.id);else selected.delete(item.id);
  renderList();
};
$('bulkAction').onclick=()=>openAction(trash?'restore':'delete',shown.filter(item=>selected.has(item.id)).map(item=>item.id));
$('questionForm').oninput=event=>{
  if(!question)return;
  const patch=readForm();
  if(event.target.name==='audioSource' && audioSource){
    const recorded=original(audioSource);
    patch.audioText=recorded?.audioText || null;
    patch.audioDialogue=recorded?.audioDialogue || null;
    question=withPatch(patch);
    renderFields();
  }
  if(event.target.name==='type'){
    patch.slot=slotTypes(patch.type)[0];
    question=withPatch(patch);
    renderFields();
  }
  dirty=true;edited++;
  const current=withPatch(patch);
  renderPreview(current);drawDiff(current);
  setSaveMessage(tr('저장되지 않은 변경','Unsaved changes'));
  schedule();
};
$('questionForm').onsubmit=event=>{event.preventDefault();void save(false);};
$('reloadQuestion').onclick=()=>{if(guard())void loadBank(bank,cursor);};
$('retryWork').onclick=()=>{if(!guard())return;if(authorized&&bank)void loadBank(bank,cursor);else void access(true);};
for(const [id,kind] of [['reviewQuestion','review'],['toggleActive','active'],['cloneQuestion','clone'],
 ['deleteQuestion','delete'],['restoreQuestion','restore'],['purgeQuestion','purge']])$(id).onclick=()=>openAction(kind,[cursor]);
$('actionForm').onsubmit=event=>{event.preventDefault();void applyAction();};
$('cancelAction').onclick=()=>{if(!busy)$('actionDialog').close();};
$('actionDialog').addEventListener('cancel',event=>{if(busy)event.preventDefault();});
$('historyPanel').ontoggle=()=>void history();
$('language').onchange=()=>{
  const patch=dirty&&question?readForm():null;
  if(patch)question=withPatch(patch);
  lang=$('language').value;
  localStorage.setItem('minssem-language',lang);
  labels();
  if(data){renderBanks();renderList();renderEditor();void history();}
};
window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue=true;}});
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
