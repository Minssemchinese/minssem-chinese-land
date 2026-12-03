/* UI gate complements database RLS; assignment is always read from the server. */
(() => {
  const guarded=/\/(hsk(?:[123]|79)|lesson|mypage|wrong-notes|assessment|hsk)\.html$/.test(location.pathname);
  if(!guarded)return;
  document.documentElement.classList.add('course-access-pending');
  let checking=false;
  function notice(title,message,course){
    let box=document.getElementById('course-access-notice');
    if(!box){box=document.createElement('main');box.id='course-access-notice';document.body.append(box);}
    box.replaceChildren();const h=document.createElement('h1');h.textContent=title;
    const p=document.createElement('p');p.textContent=message;
    const a=document.createElement('a');a.textContent=course?`HSK ${(course==='hsk79'?'7–9':course.slice(3))} · ${english()?'Open assigned course':'지정 급수 학습하기'}`:english()?'Home':'메인 화면';a.href=course?course+'.html':'index.html';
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
      if(profile.data.role==='admin'){window.MinssemCourse?.setAllowedCourses?.(['hsk1','hsk2','hsk3','hsk79']);allow();return;}
      const result=await window.MinssemBackend.client.from('student_course_access').select('course').eq('user_id',data.user.id);
      if(result.error)throw result.error;
      const courses=[...new Set((result.data||[]).map(r=>r.course).filter(c=>['hsk1','hsk2','hsk3','hsk79'].includes(c)))].sort();
      const course=courses[0];
      if(!courses.length){
        notice(english()?'Your course is not assigned yet':'학습 급수가 아직 지정되지 않았어요',english()?'Ask your teacher to assign your HSK level.':'관리자에게 학습 급수 지정을 요청해 주세요.');return;
      }
      const path=location.pathname.split('/').pop();
      const params=new URLSearchParams(location.search);
      if(['mypage.html','wrong-notes.html','assessment.html','lesson.html'].includes(path)&&!params.has('course')){
        const u=new URL(location.href);u.searchParams.set('course',course);location.replace(u.href);return;
      }
      const requested=path==='hsk79.html'?'hsk79':path==='hsk.html'?null:window.MinssemCourse?.id||path.match(/^(hsk(?:[123]|79))\.html$/)?.[1]||params.get('course');
      if(requested&&!courses.includes(requested==='hsk79expr'?'hsk79':requested)){
        notice(english()?'This course is not assigned to you':'지정되지 않은 급수예요',english()?'Choose one of the HSK levels assigned by your teacher.':'관리자가 부여한 급수 중에서 선택해 학습해 주세요.',course);return;
      }
      document.documentElement.classList.add('assigned-student');
      window.MinssemCourse?.setAllowedCourses?.(courses);
      if(path==='hsk.html'){
        document.querySelectorAll('.grid>.card').forEach(card=>{card.hidden=!courses.some(c=>card.getAttribute('href')===c+'.html');});
        document.getElementById('pageIntro').textContent=english()?'Choose a course from your assigned HSK levels.':'관리자가 지정한 급수에서 학습을 시작하세요.';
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
