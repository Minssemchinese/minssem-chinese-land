(() => {
  const assignments = new Map(); let ready=false;
  const en=()=>localStorage.getItem('minssem-language')==='en';
  const tr=(k,e)=>en()?e:k;
  async function load(){
    ready=false; assignments.clear();
    const {data,error}=await window.MinssemBackend.client.from('student_course_access').select('user_id,course');
    if(error){console.error('Course assignments unavailable',error);return;}
    for(const row of data||[])assignments.set(row.user_id,row.course);
    ready=true;
  }
  function mount(host,student,detail){
    const wrap=document.createElement('div');wrap.className='assignment-control';host.append(wrap);
    const select=document.createElement('select');select.className='assignment-select';
    select.setAttribute('aria-label',(student.display_name||tr('학생','Student'))+' · '+tr('학습 급수','Assigned course'));
    for(const [value,label] of [['',tr('미지정','Unassigned')],['hsk1','HSK 1'],['hsk2','HSK 2'],['hsk3','HSK 3']]){
      const o=document.createElement('option');o.value=value;o.textContent=label;select.append(o);
    }
    let saved=assignments.get(student.id)||'';select.value=saved;select.disabled=!ready;
    const save=document.createElement('button');save.type='button';save.textContent=tr('저장','Save');save.disabled=true;
    const status=document.createElement('span');status.className='assignment-status';status.setAttribute('role','status');
    if(!ready)status.textContent=tr('권한을 불러오지 못했습니다. 새로고침해 주세요.','Unable to load access. Please refresh.');
    const updateDetail=()=>{if(saved){const u=new URL(detail.href,location.href);u.searchParams.set('course',saved);detail.href=u.href;}};
    updateDetail();select.onchange=()=>{save.disabled=select.value===saved;status.textContent='';};
    save.onclick=async()=>{
      const course=select.value;select.disabled=true;save.disabled=true;status.textContent=tr('저장 중…','Saving…');
      try{
        const q=window.MinssemBackend.client.from('student_course_access');
        const result=course?await q.upsert({user_id:student.id,course},{onConflict:'user_id'}):await q.delete().eq('user_id',student.id);
        if(result.error)throw result.error;
        saved=course;if(course)assignments.set(student.id,course);else assignments.delete(student.id);
        updateDetail();status.textContent=tr('저장 완료','Saved');
      }catch(error){console.error('Course assignment failed',error);status.textContent=tr('저장 실패. 다시 시도해 주세요.','Save failed. Please retry.');}
      finally{select.disabled=false;save.disabled=select.value===saved;}
    };
    wrap.append(select,save,status);
  }
  window.MinssemAdminCourses={load,mount};
})();
