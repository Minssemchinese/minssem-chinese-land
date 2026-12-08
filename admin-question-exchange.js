(() => {
'use strict';
const $ = id => document.getElementById(id);
const formats = window.MinssemBankFormats;
const client = window.MinssemBackend.client;
const navigationKey = 'minssem-admin-exchange-selection';
const fields = ['settings','similarityRules','answerExposureRules'];
let language = localStorage.getItem('minssem-language') === 'en' ? 'en' : 'ko';
let owner, catalog = [], referral, parsed, file, plan, requestId, exportUrl;
let generation = 0, importBusy = false, exportBusy = false, authorityBusy = false, needsAuthorization = false;
let initialRows = [], chosen = null;
const tr = (ko,en) => language === 'en' ? en : ko;
const findBank = key => catalog.find(bank => bank.course+'/'+bank.lesson === key);
const buttonTypes = {new:['신규','New'],update:['변경','Update'],unchanged:['동일','Unchanged'],
  duplicate:['중복','Duplicate'],error:['오류','Error'],exclude:['제외','Exclude']};
const bilingual = [...document.querySelectorAll('[data-en]')].map(node => [node,node.textContent]);
const fieldEnabled = name => document.querySelector('fieldset input[value="'+name+'"]').checked;
const bankKey = bank => bank.course+'/'+bank.lesson;
const reportable = () => [...(parsed?.errors||[]),...(plan?.issues||[]),...(plan?.rows||[]).filter(row=>row.code)];
const currentBank = () => parsed?.banks.find(bank => bankKey(bank) === $('target').value);
function announce(id, text) { $(id).textContent = text; }
function errorMessage(error) {
  const code=error.code||error.message||'ERROR';
  const labels={REVISION_CONFLICT:['다른 관리자가 초안을 변경했습니다. 다시 검증하세요.','The draft changed. Validate again.'],
    ADMIN_REQUIRED:['관리자 권한이 필요합니다.','Administrator access is required.'],
    AUTH_REQUIRED:['관리자 계정으로 로그인하세요.','Sign in as an administrator.'],
    REPORT_NOT_IMPORTABLE:['조회용 파일은 등록할 수 없습니다.','Report files cannot be imported.'],
    BANK_NOT_FOUND:['파일의 과가 문제은행에 없습니다.','This lesson is not in the question bank.']};
  return labels[code]?tr(...labels[code]):tr('처리할 수 없습니다. ','Unable to complete. ')+code;
}
function options(select, items, label) {
  select.replaceChildren(...items.map(item=>new Option(label(item),bankKey(item))));
}
const badge = bank => bank.course.toUpperCase()+' · '+tr(bank.lesson+'과','Lesson '+bank.lesson);
function revokeExport() {
  if(exportUrl)URL.revokeObjectURL(exportUrl);
  exportUrl=null;$('exportLink').hidden=true;$('exportLink').removeAttribute('href');
}
function resetPlan() {
  $('checkImported').hidden=true;$('checkImported').removeAttribute('href');
  plan=null;requestId=null;chosen=null;initialRows=[];$('confirmReplace').checked=false;
  $('plan').hidden=true;$('rows').replaceChildren();$('summary').replaceChildren();drawIssues();
}
function clearPrivate() {
  generation++;owner=null;catalog=[];parsed=null;file=null;referral=null;
  $('file').value='';$('target').replaceChildren();$('exportBank').replaceChildren();
  $('exchange').hidden=true;announce('importStatus','');announce('exportStatus','');
  resetPlan();revokeExport();
}
async function call(name,args) {
  const response=await client.rpc(name,args);
  if(response.error)throw Error(response.error.message);
  return response.data;
}
function handleFailure(error) {
  if(/ADMIN_REQUIRED|AUTH_REQUIRED|permission denied/i.test(error.message)) {
    clearPrivate();announce('notice',errorMessage(error));return true;
  }
  return false;
}
async function authorize() {
  if(authorityBusy){needsAuthorization=true;return;}
  const ticket=generation;authorityBusy=true;
  try {
    const auth=await window.MinssemAuth.getUser();
    if(ticket!==generation)return;
    const id=auth.data?.user?.id;
    if(!id)throw Error('AUTH_REQUIRED');
    if(owner&&owner!==id){clearPrivate();needsAuthorization=true;return;}
    const data=await call('admin_lesson_test_bank',{});
    if(ticket!==generation)return;
    if(!owner){
      owner=id;catalog=data.banks;
      try {
        const sent=JSON.parse(sessionStorage.getItem(navigationKey)||'null');
        sessionStorage.removeItem(navigationKey);
        if(sent?.owner===id)referral=sent;
      }catch{ /* Storage unavailable. */ }
      options($('exportBank'),catalog,badge);
      if(referral?.scope)$('scope').value=referral.scope;
      const draft=new URLSearchParams(location.search).get('draft');
      if(draft && findBank(draft)){$('exportBank').value=draft;$('source').value='draft';}
      $('exchange').hidden=false;refreshExport();
    }
    announce('notice','');
  }catch(error){
    if(ticket===generation){clearPrivate();announce('notice',errorMessage(error));}
  }finally{
    authorityBusy=false;
    if(needsAuthorization){needsAuthorization=false;void authorize();}
  }
}
function issueDetails(issue) {
  const code=issue.code||'ERROR';
  if(code.includes('RULE'))return tr('규칙의 문항 ID, 그룹 최대치, 노출 문자열과 선택 범위를 확인하세요.',
    'Check the rule’s question IDs, group limit, exposed text and selected scope.');
  if(code.includes('OPTION')||code.includes('ANSWER'))return tr('보기 목록과 정답 위치를 확인하세요.','Check answer choices and the correct answer position.');
  if(code.includes('SLOT')||code.includes('TYPE'))return tr('대상 과의 기존 슬롯과 문제 유형을 확인하세요.','Use a valid slot/type combination from the target lesson.');
  if(code.includes('AUDIO'))return tr('등록 음원 ID와 발화 원고를 확인하세요.','Check the registered audio ID and transcript.');
  if(code.includes('DUPLICATE')||code.includes('ID'))return tr('문항 ID와 문항 내용을 대조하세요.','Compare the question ID and content.');
  if(code.includes('SETTINGS'))return tr('기존 은행의 설정과 고정 채점 규칙을 확인하세요.','Compare the existing bank settings and fixed scoring rules.');
  return tr('작성 가이드의 필드 형식과 필수 값을 확인하세요.','Check the expected field type and required values in the authoring guide.');
}
function drawIssues() {
  const bank=currentBank();
  const issues=reportable();
  $('errorReport').hidden=!issues.length;
  $('issues').replaceChildren(...issues.map(issue=>{
    const li=document.createElement('li');
    li.textContent=[issue.location||bank?.locations?.[issue.row],issue.id,issue.field,issue.code,issueDetails(issue)].filter(Boolean).join(' · ');
    return li;
  }));
}
function refreshImport() {
  $('preview').disabled=importBusy||!currentBank()?.questions.length;
  $('commit').disabled=importBusy||!plan?.canCommit||Boolean(parsed?.errors.some(issue=>issue.blocking))||
    ($('mode').value==='replace'&&(!$('confirmReplace').checked||Boolean(parsed?.errors.length)));
  for(const id of ['file','target','mode','selectValid','selectNone','confirmReplace'])
    $(id).disabled=importBusy;
  for(const checkbox of $('rows').querySelectorAll('input'))checkbox.disabled=importBusy;
}
function renderPlan() {
  const active=new Map(plan.rows.map(row=>[row.row??'exclude:'+row.id,row]));
  const bank=currentBank();
  const total=plan.counts;
  $('plan').hidden=false;
  announce('summary',(file?.name||'')+' · '+(parsed?.format.toUpperCase()||'')+' · '+badge(bank)+' · '+$('mode').selectedOptions[0].textContent+' · '+tr('총 '+total.total+' · 신규 '+total.new+' · 수정 '+total.update+' · 동일 '+total.unchanged+' · 중복 '+total.duplicate+
    ' · 오류 '+(total.error+(parsed?.errors.length||0))+' · 제외 '+total.excluded+' · 규칙/설정 변경 '+total.ruleChanges+' · 검수 필요 '+total.review+' · 예시 '+total.examples,
    'Rows '+total.total+' · New '+total.new+' · Updates '+total.update+' · Unchanged '+total.unchanged+' · Duplicates '+total.duplicate+
    ' · Errors '+(total.error+(parsed?.errors.length||0))+' · Excluded '+total.excluded+' · Rule/settings changes '+total.ruleChanges+' · Review '+total.review+' · Examples '+total.examples));
  $('rows').replaceChildren(...initialRows.map(entry=>{
    const row=active.get(entry.row??'exclude:'+entry.id)||entry;
    const section=document.createElement('div');section.className='review-row';
    const label=document.createElement('label');
    if($('mode').value!=='replace'&&Number.isInteger(row.row)){
      const toggle=document.createElement('input');toggle.type='checkbox';
      toggle.checked=chosen===null||chosen.includes(row.row);
      toggle.onchange=()=>{
        if(chosen===null)chosen=initialRows.filter(item=>Number.isInteger(item.row)).map(item=>item.row);
        chosen=toggle.checked?[...chosen,row.row]:chosen.filter(index=>index!==row.row);
        plan.canCommit=false;requestId=null;refreshImport();
        announce('importStatus',tr('선택이 변경되었습니다. 서버에서 다시 검증하세요.','Selection changed. Validate again.'));
      };
      label.append(toggle);
    }
    label.append([bank.locations?.[row.row],row.id,tr(...buttonTypes[row.classification]),row.code].filter(Boolean).join(' · '));
    section.append(label);
    if(row.before||row.after){
      const details=document.createElement('details'), title=document.createElement('summary'), diff=document.createElement('pre');
      title.textContent=tr('문항 내용과 변경 비교','Question details and changes');details.append(title,diff);
      const keys=new Set([...Object.keys(row.before||{}),...Object.keys(row.after||{})]);
      const changes=[...keys].filter(key=>JSON.stringify(row.before?.[key])!==JSON.stringify(row.after?.[key]));
      diff.textContent=changes.map(key=>key+'\n'+(row.before?'− '+JSON.stringify(row.before[key]??null)+'\n':'')+
        (row.after?'+ '+JSON.stringify(row.after[key]??null):'')).join('\n\n');
      section.append(details);
    }
    return section;
  }));
  const replace=$('mode').value==='replace';
  $('replaceWarning').hidden=replace===false;$('selectValid').hidden=replace;$('selectNone').hidden=replace;
  drawIssues();
}
async function exchange(action,bank,payload,revision=null) {
  return call('admin_lesson_test_exchange',{p_action:action,p_course:bank.course,p_lesson:bank.lesson,p_revision:revision,p_payload:payload});
}
function importPayload() {
  const bank=currentBank();
  const payload={mode:$('mode').value,version:1,questions:bank.questions,
    meta:{format:parsed.format,file:file.name}};
  if(chosen!==null)payload.selected=[...chosen].sort((a,b)=>a-b);
  for(const field of fields)if(Object.hasOwn(bank,field))payload[field]=bank[field];
  if(new TextEncoder().encode(JSON.stringify(payload)).length>2096000)throw Error('FILE_LIMIT');
  return payload;
}
async function runImport(action) {
  const ticket=generation;
  importBusy=true;refreshImport();
  announce('importStatus',action==='commit'?tr('등록 중…','Applying…'):tr('서버 검증 중…','Validating on server…'));
  try {
    const bank=currentBank();
    if(!findBank(bankKey(bank)))throw Error('BANK_NOT_FOUND');
    const payload=importPayload();
    if(action==='commit'){
      payload.requestId=requestId;payload.confirmReplace=$('confirmReplace').checked;
    }
    const result=await exchange(action,bank,payload,action==='commit'?plan.revision:null);
    if(ticket!==generation)return;
    if(result.committed){
      resetPlan();
      if(!result.noChange){$('checkImported').href='admin-question-quality.html?bank='+encodeURIComponent(bankKey(bank))+'&batch='+encodeURIComponent(result.requestId);$('checkImported').hidden=false;}
      announce('importStatus',result.noChange?tr('반영할 변경이 없습니다.','No changes to apply.'):
        tr('등록 완료 · 초안 리비전 '+result.revision+' · 신규 '+result.counts.new+' · 수정 '+result.counts.update+' · 제외 '+result.counts.excluded,
           'Applied · Draft revision '+result.revision+' · New '+result.counts.new+' · Updates '+result.counts.update+' · Excluded '+result.counts.excluded));
    }else {
      plan=result;
      if(chosen===null||!initialRows.length)initialRows=result.rows;
      requestId=crypto.randomUUID();
      renderPlan();
      announce('importStatus',plan.canCommit?tr('검증 완료. 반영 전 내용을 확인하세요.','Validated. Review before applying.'):
        tr('오류와 출제 규칙 참조를 확인하세요.','Check errors and rule references.'));
    }
  }catch(error){
    if(ticket!==generation||handleFailure(error))return;
    if(error.message==='REVISION_CONFLICT'){resetPlan();}
    announce('importStatus',errorMessage(error));
  }finally{importBusy=false;refreshImport();}
}
function prepareDownload(content,name) {
  const kind=name.split('.').at(-1);
  const mime={json:'application/json',csv:'text/csv;charset=utf-8',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};
  return URL.createObjectURL(new Blob([content],{type:mime[kind]}));
}
function downloadNow(content,name) {
  const link=document.createElement('a');link.href=prepareDownload(content,name);link.download=name;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),3000);
}
function template(format) {
  const bank=catalog[0];
  if(!bank)return;
  const doc=formats.makeDocument([{course:bank.course,lesson:bank.lesson,questions:[{
    example:true,tempId:'tmp-example',question:{slot:1,type:'sentence_fill',prompt:'我___学生。',
    options:['是','吃','看','喝'],answerIndex:0,explanationKo:'예시 행입니다.',explanationEn:'This is an example row.'}
  }]}]);
  downloadNow(formats.build(format,doc),'question-bank-template.'+format);
}
function refreshExport() {
  const scope=$('scope').value;
  const ids=referral?.[scope];
  for(const key of ['selected','filtered'])$('scope').querySelector('[value="'+key+'"]').disabled=!referral?.[key]?.length;
  $('exportBank').disabled=exportBusy||!['lesson','course'].includes(scope);
  const csv=$('format').value==='csv';
  for(const input of document.querySelectorAll('fieldset input'))input.disabled=exportBusy||(csv&&['rules','history'].includes(input.value));
  $('download').disabled=exportBusy||!catalog.length||(['selected','filtered'].includes(scope)&&!ids?.length);
  for(const id of ['scope','format','source'])$(id).disabled=exportBusy;
}
async function runExport() {
  const ticket=generation;
  const scope=$('scope').value, source=$('source').value, format=$('format').value;
  const selected=$('exportBank').value;
  const ids=referral?.[scope], subset=Array.isArray(ids);
  const csv=format==='csv', history=!csv&&fieldEnabled('history'), rules=!csv&&fieldEnabled('rules');
  const flags=Object.fromEntries(['questions','answers','explanations','audio'].map(name=>[name,fieldEnabled(name)]));
  const report=subset||history||Object.values(flags).some(value=>!value)||(!csv&&!rules);
  const banks=catalog.filter(bank=>scope==='all'||(scope==='lesson'&&bankKey(bank)===selected)||
    (scope==='course'&&bank.course===selected.split('/')[0])||(subset&&ids.some(id=>id.startsWith(bankKey(bank)+'/'))));
  const data=[];
  let missingRefs=0;
  revokeExport();exportBusy=true;refreshExport();announce('exportStatus',tr('파일 준비 중…','Preparing file…'));
  try{
    for(const bank of banks){
      const exported=await exchange('export',bank,{source,includeHistory:history});
      if(ticket!==generation)return;
      if(subset)exported.questions=exported.questions.filter(row=>ids.includes(bankKey(bank)+'/'+row.id));
      if(!exported.questions.length)continue;
      const present=new Set(exported.questions.map(row=>row.id));
      if(subset){
        exported.similarityRules=(exported.similarityRules||[]).filter(rule=>rule.questionIds.some(id=>present.has(id)));
        exported.answerExposureRules=(exported.answerExposureRules||[]).filter(rule=>rule.targetIds.some(id=>present.has(id)));
      }
      missingRefs+=[...(exported.similarityRules||[]).flatMap(rule=>rule.questionIds),
        ...(exported.answerExposureRules||[]).flatMap(rule=>rule.targetIds)].filter(id=>!present.has(id)).length;
      for(const row of exported.questions){
        if(!flags.questions)for(const key of Object.keys(row.question))
          if(!['answerIndex','explanationKo','explanationEn'].includes(key))delete row.question[key];
        if(!flags.answers)delete row.question.answerIndex;
        if(!flags.explanations){delete row.question.explanationKo;delete row.question.explanationEn;}
        if(!flags.audio)delete row.audioRef;
      }
      if(!rules)for(const field of fields)delete exported[field];
      if(!history){delete exported.history;delete exported.historyLimit;delete exported.publishedVersion;delete exported.draftRevision;}
      data.push(exported);
    }
    if(!data.length)throw Error('NO_EXPORT_ROWS');
    const doc=formats.makeDocument(data,report||missingRefs?'report':'exchange');
    const content=formats.build(format,doc), size=new Blob([content]).size;
    const count=data.reduce((sum,bank)=>sum+bank.questions.length,0);
    const withinLimits=size<=formats.MAX_FILE&&count<=1500&&data.length<=70&&data.every(bank=>bank.questions.length<=500);
    if(doc.kind==='exchange'&&!withinLimits){doc.kind='report';}
    const name='question-bank-'+source+'-'+doc.kind+'.'+format;
    exportUrl=prepareDownload(withinLimits?content:formats.build(format,doc),name);
    $('exportLink').href=exportUrl;$('exportLink').download=name;$('exportLink').hidden=false;
    announce('exportStatus',(doc.kind==='report'?tr('조회용 파일','Report only'):tr('교환용 파일','Exchange file'))+
      (csv?tr(' · CSV는 문항 데이터만 포함합니다.',' · CSV carries question rows only.'):'')+
      (missingRefs?tr(' · 범위 밖 문항을 참조하는 규칙 '+missingRefs+'건',' · '+missingRefs+' rule references fall outside this scope'):'')+
      (!withinLimits?tr(' · 가져오기 한도를 초과했습니다.',' · Exceeds import limits.'):''));
  }catch(error){
    if(ticket===generation&&!handleFailure(error))announce('exportStatus',errorMessage(error));
  }finally{exportBusy=false;refreshExport();}
}
$('file').onchange=async()=>{
  const ticket=generation;
  parsed=null;file=$('file').files[0];$('target').replaceChildren();resetPlan();refreshImport();
  if(!file)return;
  const selectedFile=file;
  announce('importStatus',tr('파일 읽는 중…','Reading file…'));
  try{
    const output=await formats.parse(file);
    if(ticket!==generation||selectedFile!==file)return;
    parsed=output;options($('target'),parsed.banks,badge);drawIssues();
    announce('importStatus',selectedFile.name+' · '+parsed.format.toUpperCase()+' · '+tr('대상 과와 모드를 선택하세요.','Choose a lesson and mode.'));
  }catch(error){if(ticket===generation)announce('importStatus',errorMessage(error));}
  finally{refreshImport();}
};
for(const id of ['target','mode'])$(id).onchange=()=>{resetPlan();refreshImport();};
for(const id of ['scope','source','exportBank','format'])$(id).onchange=()=>{revokeExport();announce('exportStatus','');refreshExport();};
document.querySelector('fieldset').onchange=()=>{revokeExport();announce('exportStatus','');};
$('confirmReplace').onchange=refreshImport;
$('preview').onclick=()=>void runImport('preview');
$('commit').onclick=()=>void runImport('commit');
$('download').onclick=()=>void runExport();
for(const ext of ['xlsx','csv','json'])$(ext+'Template').onclick=()=>template(ext);
$('errorReport').onclick=()=>{
  const bank=currentBank();

  const entries=reportable().map(item=>[file?.name,item.location||bank?.locations?.[item.row],item.id,bank?.course,bank?.lesson,
    bank?.questions[item.row]?.question?.type,bank?.questions[item.row]?.question?.slot,item.field,item.code,
    issueDetails(item),tr('수정 후 다시 검증','Correct and revalidate')]);
  downloadNow(formats.csvFile([['file','row_or_path','id','course','lesson','type','slot','field','reason','resolution','import_status'],...entries]),'question-bank-errors.csv');
};
function changeSelection(indices) {
  chosen=indices;requestId=null;plan.canCommit=false;renderPlan();refreshImport();
  announce('importStatus',tr('선택이 변경되었습니다. 서버에서 다시 검증하세요.','Selection changed. Validate again.'));
}
$('selectValid').onclick=()=>changeSelection(initialRows.filter(r=>Number.isInteger(r.row)&&!r.code).map(r=>r.row));
$('selectNone').onclick=()=>changeSelection([]);
function localize(){
  document.documentElement.lang=language;$('language').value=language;
  for(const [node,ko] of bilingual)node.textContent=tr(ko,node.dataset.en);
  const key=$('target').value, exportKey=$('exportBank').value;
  options($('target'),parsed?.banks||[],badge);if(key)$('target').value=key;
  options($('exportBank'),catalog,badge);if(exportKey)$('exportBank').value=exportKey;
  if(plan)renderPlan();
}
$('language').onchange=()=>{language=$('language').value;localStorage.setItem('minssem-language',language);localize();};
client.auth.onAuthStateChange((event,session)=>{
  if(event==='SIGNED_OUT'||(event==='SIGNED_IN'&&owner&&session?.user?.id!==owner)){
    clearPrivate();announce('notice',errorMessage(Error('AUTH_REQUIRED')));
    if(event==='SIGNED_IN')setTimeout(authorize,0);
  }
});
window.addEventListener('pagehide',clearPrivate);
window.addEventListener('pageshow',event=>{if(event.persisted)void authorize();});
window.addEventListener('focus',()=>{if(!document.hidden)void authorize();});
setInterval(()=>{if(owner&&!document.hidden)void authorize();},30000);
localize();refreshImport();void authorize();
})();
