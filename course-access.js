/* UI gate complements database RLS; assignment is always read from the server. */
(() => {
  const guarded=/\/(hsk(?:[123]|79)|lesson|mypage|wrong-notes|assessment|hsk)\.html$/.test(location.pathname);
  if(!guarded)return;
  document.documentElement.classList.add('course-access-pending');
  const isLevelPage=location.pathname.endsWith('/hsk.html');
  let generation=0, checking=null, levelUserId;
  function resetLevels(){
    generation++;
    document.documentElement.classList.add('course-access-pending');
    clearLevelProgress();
  }
  function clearLevelProgress(){
    window.dispatchEvent(new Event('minssem-level-reset'));
  }
  function watchLevelAccount(){
    window.MinssemBackend.client.auth.onAuthStateChange((event,session)=>{
      if(event!=='SIGNED_IN'&&event!=='SIGNED_OUT')return;
      const userId=session?.user?.id??null;
      if(userId===levelUserId)return;
      levelUserId=userId;
      resetLevels();
      // The Supabase auth callback must finish before starting another auth call.
      setTimeout(check,0);
    });
  }
  function notice(title,message,course,{login=false,retry=false}={}){
    let box=document.getElementById('course-access-notice');
    if(!box){box=document.createElement('main');box.id='course-access-notice';document.body.append(box);}
    box.replaceChildren();const h=document.createElement('h1');h.textContent=title;
    const p=document.createElement('p');p.textContent=message;
    const a=document.createElement('a');a.textContent=course?`HSK ${(course==='hsk79'?'7–9':course.slice(3))} · ${english()?'Open assigned course':'지정 급수 학습하기'}`:english()?'Home':'메인 화면';a.href=course?course+'.html':'index.html';
    if(login){a.href='login.html';a.textContent=english()?'Log in':'로그인';}
    box.append(h,p,a);
    if(retry){const button=document.createElement('button');button.type='button';button.textContent=english()?'Check again':'다시 확인';button.onclick=()=>location.reload();box.append(button);}document.documentElement.classList.add('course-access-denied');document.documentElement.classList.remove('course-access-pending');
  }
  function english(){return localStorage.getItem('minssem-language')==='en';}
  async function check(){
    const version=generation;
    if(checking===version)return;
    checking=version;
    if(isLevelPage)document.documentElement.classList.add('course-access-pending');
    try{
      const {data,error}=await window.MinssemAuth.getUser();
      if(version!==generation)return;
      if(error && error.name!=='AuthSessionMissingError' && error.code!=='session_not_found')throw error;
      if(isLevelPage){
        const userId=data?.user?.id??null;
        if(levelUserId!==undefined&&levelUserId!==userId)clearLevelProgress();
        levelUserId=userId;
      }
      if(!data?.user || error){
        if(!isLevelPage){location.replace('login.html');return;}
        notice(english()?'Log in to start learning':'로그인하고 학습을 시작하세요',
          english()?'Your assigned courses and progress are saved to your account.':'로그인하면 배정된 급수와 학습 위치를 확인할 수 있어요.',
          null,{login:true});return;
      }
      const profile=await window.MinssemAuth.getProfile(data.user.id);
      if(version!==generation)return;
      if(profile.error||!profile.data)throw profile.error||Error('Profile unavailable');
      if(profile.data.role==='admin'){
        const courses=['hsk1','hsk2','hsk3','hsk79'];
        window.MinssemCourse?.setAllowedCourses?.(courses);allow();showLevels(data.user.id,courses,true);return;
      }
      const result=await window.MinssemBackend.client.from('student_course_access').select('course').eq('user_id',data.user.id);
      if(version!==generation)return;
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
      allow();
      showLevels(data.user.id,courses,false);
    }catch(error){if(version!==generation)return;console.error('Course access check failed',error);notice(english()?'Unable to check course access':'학습 권한을 확인하지 못했어요',english()?'Please check your connection and try again.':'연결 상태를 확인하고 다시 시도해 주세요.',null,{retry:true});}
    finally{if(checking===version)checking=null;}
  }
  function showLevels(userId, courses, admin) {
    if(isLevelPage) {
      window.dispatchEvent(new CustomEvent('minssem-level-access',{detail:{userId,courses,admin}}));
    }
  }
  function allow(){document.getElementById('course-access-notice')?.remove();document.documentElement.classList.remove('course-access-pending','course-access-denied');}
  function initialize(){
    if(isLevelPage)watchLevelAccount();
    check();
  }
  if(isLevelPage)window.addEventListener('pagehide',resetLevels);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initialize);else initialize();
  window.addEventListener('pageshow',check);
  window.addEventListener('focus',check);
  document.addEventListener('change',event=>{
    if(event.target.matches('#language,#lang,#minssemLanguage')&&
      (!isLevelPage||document.documentElement.classList.contains('course-access-denied')))check();
  });
})();
