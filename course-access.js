/* UI gate complements database RLS; assignment is always read from the server. */
(() => {
  const guarded=/\/(hsk[123]|lesson|mypage|wrong-notes|assessment|hsk)\.html$/.test(location.pathname);
  if(!guarded)return;
  document.documentElement.classList.add('course-access-pending');
  let checking=false;
  function notice(title,message,course){
    let box=document.getElementById('course-access-notice');
    if(!box){box=document.createElement('main');box.id='course-access-notice';document.body.append(box);}
    box.replaceChildren();const h=document.createElement('h1');h.textContent=title;
    const p=document.createElement('p');p.textContent=message;
    const a=document.createElement('a');a.textContent=course?`HSK ${course.slice(3)} · ${english()?'Open assigned course':'지정 급수 학습하기'}`:english()?'Home':'메인 화면';a.href=course?course+'.html':'index.html';
    const retry=document.createElement('button');retry.type='button';retry.textContent=english()?'Check again':'다시 확인';retry.onclick=()=>location.reload();
    box.append(h,p,a,retry);document.documentElement.classList.add('course-access-denied');document.documentElement.classList.remove('course-access-pending');
  }
  function english(){return localStorage.getItem('minssem-language')==='en';}
  async function check(){
    if(checking)return;checking=true;
    try{
      const {data,error}=await window.MinssemAuth.getUser();if(error)throw error;
      if(!data?.user){location.replace('login.html');return;}
      const profile=await window.MinssemAuth.getProfile(data.user.id);if(profile.error||!profile.data)throw profile.error||Error('Profile unavailable');
      if(profile.data.role==='admin'){allow();return;}
      const result=await window.MinssemBackend.client.from('student_course_access').select('course').eq('user_id',data.user.id).maybeSingle();
      if(result.error)throw result.error;
      const course=result.data?.course;
      if(!['hsk1','hsk2','hsk3'].includes(course)){
        notice(english()?'Your course is not assigned yet':'학습 급수가 아직 지정되지 않았어요',english()?'Ask your teacher to assign your HSK level.':'관리자에게 학습 급수 지정을 요청해 주세요.');return;
      }
      const path=location.pathname.split('/').pop();
      const params=new URLSearchParams(location.search);
      if(['mypage.html','wrong-notes.html','assessment.html','lesson.html'].includes(path)&&!params.has('course')){
        const u=new URL(location.href);u.searchParams.set('course',course);location.replace(u.href);return;
      }
      const requested=path==='hsk.html'?null:window.MinssemCourse?.id||path.match(/^(hsk[123])\.html$/)?.[1]||params.get('course');
      if(requested&&requested!==course){
        notice(english()?'This course is not assigned to you':'지정되지 않은 급수예요',english()?'You can study only the HSK level assigned by your teacher.':'관리자가 지정한 급수만 학습할 수 있습니다.',course);return;
      }
      document.documentElement.classList.add('assigned-student');
      const picker=document.getElementById('minssemCourse');
      if(picker){for(const o of [...picker.options])if(o.value!==course)o.remove();picker.value=course;picker.disabled=true;}
      if(path==='hsk.html'){
        document.querySelectorAll('.grid>.card').forEach(card=>{card.hidden=card.getAttribute('href')!==course+'.html';});
        document.getElementById('pageIntro').textContent=english()?'Study the HSK level assigned by your teacher.':'관리자가 지정한 급수에서 학습을 시작하세요.';
      }
      allow();
    }catch(error){console.error('Course access check failed',error);notice(english()?'Unable to check course access':'학습 권한을 확인하지 못했어요',english()?'Please check your connection and try again.':'연결 상태를 확인하고 다시 시도해 주세요.');}
    finally{checking=false;}
  }
  function allow(){document.getElementById('course-access-notice')?.remove();document.documentElement.classList.remove('course-access-pending','course-access-denied');}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',check);else check();
  window.addEventListener('pageshow',check);
  window.addEventListener('focus',check);
  document.addEventListener('change',event=>{
    if(event.target.matches('#language,#lang,#minssemLanguage'))check();
  });
})();
