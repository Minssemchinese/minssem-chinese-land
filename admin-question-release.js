(() => {
'use strict';
const $ = id => document.getElementById(id);
const client = window.MinssemBackend.client;
const texts = [...document.querySelectorAll('[data-en]')].map(node => [node,node.textContent]);
let language = localStorage.getItem('minssem-language') === 'en' ? 'en' : 'ko';
let owner = null, generation = 0, bank = null, compared = null, pending = null;
let busy = false, checking = false;
const tr = (ko,en) => language === 'en' ? en : ko;
const labels = {
 AUTH_REQUIRED:['관리자 계정으로 로그인하세요.','Sign in as an administrator.'],
 ADMIN_REQUIRED:['관리자만 이용할 수 있습니다.','Administrator access is required.'],
 ACCESS_DENIED:['계정으로 접근할 수 없습니다.','This account cannot access the page.'],
 STALE_RELEASE:['다른 관리자가 변경했습니다. 최신본을 다시 불러오세요.','Another administrator made a change. Refresh the bank.'],
 BASE_CHANGED:['현재 운영본과 초안의 기준이 다릅니다.','The draft baseline differs from the current bank.'],
 LIVE_VERSION_CHANGED:['버전 이력과 현재 운영본이 다릅니다.','The current bank differs from release history.'],
 NO_DRAFT_CHANGE:['게시할 변경 사항이 없습니다.','The draft contains no release changes.'],
 EXACT_REQUIRED:['현재 리비전의 정밀 검사가 필요합니다.','Run an exact check for this draft revision.'],
 EXACT_BLOCKED:['정밀 검사 차단 조건을 먼저 해결하세요.','Resolve exact-check blockers first.'],
 ITEM_REVIEW_REQUIRED:['교육적 검수가 필요한 문항이 있습니다.','Some questions still need educational review.'],
 DRAFT_CONFLICT:['기존 초안의 변경 사항이 있어 복원을 시작할 수 없습니다.','A working draft contains changes. Resolve them before restoring.'],
 VERSION_ALREADY_CURRENT:['현재 운영 버전입니다.','This version is already current.'],
 UNSUPPORTED_ASSESSMENT:['현재 지원하는 정식 시험 규격이 아닙니다.','Unsupported assessment configuration.'],
 EMPTY_SLOT:['후보가 없는 슬롯이 있습니다.','At least one slot has no active candidate.'],
 ACTIVE_QUESTION_IMPOSSIBLE:['출제될 수 없는 활성 문항이 있습니다.','Some active questions cannot appear in a valid test.'],
 EDUCATIONAL_REVIEW_REQUIRED:['검수가 필요한 문항 쌍이 있습니다.','Some question pairs need review.'],
 EXACT_INCOMPLETE:['정밀 검사가 완료되지 않았습니다.','The exact check is incomplete.'],
 LEGACY_EXPOSURE_UNSUPPORTED:['이 유형별 방식에 노출 규칙을 적용할 수 없습니다.','This type-quota mode cannot enforce exposure rules.'],
 INVALID_RULE_REFERENCE:['비활성·삭제·누락 문항을 참조하는 규칙이 있습니다.','A rule references an inactive, deleted or missing question.'],
 NO_VALID_EXAM:['규칙을 만족하는 시험지가 없습니다.','No form satisfies the current rules.'],
 QUALITY_BUSY:['다른 품질 검사가 진행 중입니다.','Another quality check is running.'],
};
const t = key => labels[key] ? tr(...labels[key]) : key;
function element(tag,text,className){
 const node=document.createElement(tag);
 if(text!==undefined)node.textContent=text;
 if(className)node.className=className;
 return node;
}
function status(text){$('notice').textContent=text;}
function clearBank(){
 generation++;bank=compared=pending=null;
 $('bankContent').hidden=true;
 for(const id of ['blockers','changedItems','versionHistory','events','comparison','archive'])$(id).replaceChildren();
 if($('confirmDialog').open)$('confirmDialog').close();
}
function clearAccess(){clearBank();owner=null;$('workspace').hidden=true;$('bank').replaceChildren();}
function displayError(error){
 const message=t(error.message);
 if(['AUTH_REQUIRED','ADMIN_REQUIRED','ACCESS_DENIED'].includes(error.message))clearAccess();
 if(error.message==='STALE_RELEASE')clearBank();
 status(labels[error.message]?message:tr('요청을 완료하지 못했습니다. 잠시 후 다시 시도하세요.','Request failed. Try again shortly.'));
}
async function rpc(name,args){
 const r=await client.rpc(name,args);
 if(r.error)throw Error(r.error.message);
 return r.data;
}
function release(action,options={},snapshot=bank){
 const [course,lesson]=$('bank').value.split('/');
 return rpc('admin_lesson_test_release',{p_action:action,p_course:course,p_lesson:Number(lesson),
  p_revision:snapshot?.revision??null,p_payload:options});
}
function blockers(items){
 return items.map(item=>element('li',typeof item==='string'?t(item):item.id+' · '+t(item.reason)));
}
function counts(summary){
 return [
  tr('신규 ','Added ')+summary.added,tr('수정 ','Updated ')+summary.updated,tr('출제 목록에서 제외 ','Removed from pool ')+summary.removed,
  summary.activated===undefined?null:tr('활성화 ','Activated ')+summary.activated,
  summary.deactivated===undefined?null:tr('비활성화 ','Deactivated ')+summary.deactivated,
  summary.rulesChanged?tr('출제 규칙 변경','Rules changed'):null,
  summary.distributionChanged?tr('유형별 배정 변경','Type quotas changed'):null,
 ].filter(Boolean).join(' · ');
}
function questionChanges(rows){
 return rows.map(item=>element('li',item.id+' · '+({added:tr('신규','Added'),removed:tr('제외','Removed'),updated:tr('수정','Updated')})[item.change]));
}
function draw(){
 if(!bank)return;
 const checked=bank.exact;
 $('versionLine').textContent=tr('운영 버전 ','Live version ')+bank.currentVersion+' → '+tr('게시 예정 ','Next version ')+bank.nextVersion+' · '+tr('초안 리비전 ','Draft revision ')+bank.revision;
 $('details').textContent=counts(bank.summary)+' · '+tr('활성 ','Active ')+bank.summary.activeCount+' / '+tr('비활성 ','Inactive ')+bank.summary.inactiveCount;
 $('ready').textContent=bank.ready?tr('필수 검증 완료','Required checks passed'):
  tr('게시 전 검증 필요','Resolve required checks before publishing');
 $('blockers').replaceChildren(...blockers(bank.blockers));
 if(checked)$('blockers').append(element('li',tr('정밀 검사 리비전 ','Exact-check revision ')+checked.revision+' · '+checked.status));
 for(const id of bank.reviewRequired||[])$('blockers').append(element('li',tr('검수 필요 ','Review required ')+id));
 $('changedItems').replaceChildren(...questionChanges(bank.summary.items));
 $('itemDiff').hidden=!bank.summary.items.length;
 $('visibilityStatus').textContent=(bank.enabled?tr('학생 공개','Open to students'):tr('학생 비공개','Closed to students'))+
  ' · '+(bank.adminPreview?tr('관리자 미리보기 가능','Administrator preview available'):tr('관리자 미리보기 제한','Administrator preview unavailable'));
 $('visibility').textContent=bank.enabled?tr('학생 비공개로 전환…','Close to students…'):tr('학생에게 공개…','Open to students…');
 const selected=$('archive').value;
 $('archive').replaceChildren(...bank.versions.map(v=>new Option(v.label,v.version_no)));
 if(selected&&bank.versions.some(v=>String(v.version_no)===selected))$('archive').value=selected;
 $('versionHistory').replaceChildren(...bank.versions.map(v=>element('p',[
  v.label,v.previous_label,new Date(v.created_at).toLocaleString(language),v.changed_by,v.reason, v.summary?.items?counts(v.summary):null,
  v.report?.gate?tr('게시 검증 ','Release verification ')+v.report.gate:null,
 ].filter(Boolean).join(' · '),'quality-line')));
 $('events').replaceChildren(...bank.events.map(e=>element('p',[
  new Date(e.created_at).toLocaleString(language),e.actor,e.action,e.result.version||e.result.fromVersion,
  e.result.enabled===undefined?null:e.result.enabled?tr('공개','Open'):tr('비공개','Closed'),e.reason,
 ].filter(Boolean).join(' · '),'quality-line')));
 enable();
}
function enable(){
 for(const id of ['bank','reload','archive'])$(id).disabled=busy;
 $('publish').disabled=busy||!bank?.ready;
 $('visibility').disabled=busy||!bank;
 $('compare').disabled=busy||!bank?.versions.length;
 $('restore').disabled=busy||!compared?.ready;
 $('restore').hidden=!compared;
 $('accept').disabled=busy;
 $('cancel').disabled=busy;
}
async function load(message){
 clearBank();
 const token=generation;
 status(tr('문제은행 확인 중…','Loading bank…'));
 try{
  const data=await release('load',{});
  if(token!==generation)return;
  bank=data;$('bankContent').hidden=false;
  $('quality').href='admin-question-quality.html?tab=exact&bank='+encodeURIComponent($('bank').value);
  $('editor').href='admin-question-editor.html?'+new URLSearchParams({course:bank.course,lesson:bank.lesson});
  draw();status(message||'');
 }catch(error){if(token===generation)displayError(error);}
}
async function authorize(){
 if(checking)return;
 checking=true;
 const token=generation;
 try{
  const auth=await window.MinssemAuth.getUser();
  if(token!==generation)return;
  if(!auth.data?.user)throw Error('AUTH_REQUIRED');
  if(owner&&owner!==auth.data.user.id){clearAccess();setTimeout(authorize,0);return;}
  const data=await rpc('admin_lesson_test_bank',{});
  if(token!==generation)return;
  if(!owner){
   owner=auth.data.user.id;
   $('bank').replaceChildren(...data.banks.map(b=>new Option(b.course.toUpperCase()+' · '+b.lesson,b.course+'/'+b.lesson)));
   const preferred=new URLSearchParams(location.search).get('bank');
   if([...$('bank').options].some(o=>o.value===preferred))$('bank').value=preferred;
   $('workspace').hidden=false;
   if(data.banks.length)await load();
  }
 }catch(error){if(token===generation)displayError(error);}
 finally{checking=false;}
}
function drawComparison(){
 $('comparison').replaceChildren();
 if(!compared){enable();return;}
 $('comparison').append(element('h3',compared.targetVersion+' ↔ '+bank.currentVersion),element('p',counts(compared.target)));
 const list=element('ul');list.append(...blockers(compared.blockers));
 for(const item of compared.target.items){
  const row=element('li'), button=element('button',item.id+' · '+item.change);
  button.type='button';
  button.onclick=async()=>{
   const token=generation, version=compared.targetNumber;
   try{
    const value=await release('compare',{version,itemId:item.id});
    if(token!==generation||compared?.targetNumber!==version)return;
    const columns=element('div',undefined,'release-compare');
    for(const [title,question] of [[tr('현재 운영본','Current bank'),value.before],[tr('복원 대상','Archive'),value.after]]){
     const column=element('div');
     column.append(element('h4',title),element('pre',question?JSON.stringify(question,null,2):'—'));columns.append(column);
    }
    row.replaceChildren(button,columns);
   }catch(error){if(token===generation)displayError(error);}
  };
  row.append(button);list.append(row);
 }
 $('comparison').append(list);enable();
}
function open(action){
 if(busy||!bank)return;
 pending={action,id:crypto.randomUUID(),extra:action==='restore'?{version:compared.targetNumber}:action==='visibility'?{enabled:!bank.enabled}:{}};
 $('reason').value='';$('confirmed').checked=false;$('dialogStatus').textContent='';
 $('confirmTitle').textContent=action==='publish'?tr('게시 최종 확인','Confirm publication'):
  action==='restore'?tr('복원 초안 만들기','Confirm restore draft'):
  bank.enabled?tr('학생 시험 비공개','Close student access'):tr('학생 시험 공개','Open student access');
 $('confirmContext').textContent=(action==='publish'?bank.currentVersion+' → '+bank.nextVersion:
  action==='restore'?compared.targetVersion+' → '+tr('새 작업 초안','New working draft'):bank.currentVersion)
  +' · '+tr('초안 리비전 ','Draft revision ')+bank.revision;
 $('confirmDialog').showModal();$('reason').focus();
}
$('confirmForm').onsubmit=async event=>{
 event.preventDefault();if(busy||!pending||!bank)return;
 const selected=pending,token=generation;
 const payload={...selected.extra,requestId:selected.id,confirmed:$('confirmed').checked,reason:$('reason').value.trim(),
  enabledBefore:bank.enabled,stamp:bank.stamp};
 busy=true;enable();$('dialogStatus').textContent=tr('처리 중…','Working…');
 try{
  const result=await release(selected.action,payload);
  if(token!==generation)return;
  if(result.ready===false){$('dialogStatus').textContent=result.blockers.map(it=>t(it.reason||it)).join(' · ');return;}
  $('confirmDialog').close();pending=null;
  await load(result.published?tr('새 버전 게시 완료 ','Published version ')+result.version:
   result.restored?tr('복원 초안을 만들었습니다. 검수와 정밀 검사가 필요합니다.','Restore draft created. Review and exact checks are required.'):
   tr('학생 공개 상태를 변경했습니다.','Student visibility updated.'));
 }catch(error){
  if(token===generation){
   if(labels[error.message]&&error.message!=='QUALITY_BUSY')displayError(error);
   if($('confirmDialog').open)$('dialogStatus').textContent=labels[error.message]?t(error.message):
    tr('응답을 확인하지 못했습니다. 같은 사유로 다시 제출하면 동일 요청으로 재시도합니다.','Response unavailable. Retrying with the same reason reuses this request.');
  }
 }finally{busy=false;enable();}
};
$('compare').onclick=async()=>{
 if(busy||!bank)return;
 const token=generation;busy=true;enable();
 try{const value=await release('compare',{version:$('archive').value});if(token===generation){compared=value;drawComparison();}}
 catch(error){if(token===generation)displayError(error);}
 finally{busy=false;enable();}
};
$('archive').onchange=()=>{compared=null;drawComparison();};
$('publish').onclick=()=>open('publish');
$('visibility').onclick=()=>open('visibility');
$('restore').onclick=()=>open('restore');
$('cancel').onclick=()=>$('confirmDialog').close();
$('confirmDialog').addEventListener('cancel',event=>{if(busy)event.preventDefault();});
$('bank').onchange=$('reload').onclick=()=>void load();
function localize(){document.documentElement.lang=language;$('language').value=language;for(const [node,ko] of texts)node.textContent=tr(ko,node.dataset.en);draw();drawComparison();}
$('language').onchange=()=>{language=$('language').value;localStorage.setItem('minssem-language',language);localize();};
client.auth.onAuthStateChange((event,session)=>{
 if(event==='SIGNED_OUT'||(event==='SIGNED_IN'&&owner&&session?.user?.id!==owner)){
  clearAccess();status(t('AUTH_REQUIRED'));if(event==='SIGNED_IN')setTimeout(authorize,0);
 }
});
window.addEventListener('pagehide',clearAccess);
window.addEventListener('pageshow',event=>{if(event.persisted)void authorize();});
window.addEventListener('focus',()=>{if(!document.hidden)void authorize();});
setInterval(()=>{if(owner&&!document.hidden)void authorize();},30000);
localize();void authorize();
})();
