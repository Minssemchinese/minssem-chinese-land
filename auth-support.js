(() => {
'use strict';const $=id=>document.getElementById(id),client=window.MinssemBackend.client,mode=document.body.dataset.accountMode;
let lang=localStorage.getItem('minssem-language')==='en'?'en':'ko',ready=false,busy=false,recovery=false,cooldown=0,user=null,timer;
const tr=(k,e)=>lang==='ko'?k:e;
function status(k,e,state=''){const n=$('accountStatus');n.textContent=tr(k,e);n.dataset.state=state;}
function buttonText(){return mode==='forgot'?tr('재설정 메일 보내기','Send reset email'):mode==='change'?tr('비밀번호 변경','Change password'):recovery?tr('새 비밀번호 저장','Save new password'):tr('계정 활성화','Activate account');}
function labels(){document.documentElement.lang=lang;$('accountLanguage').value=lang;const title=mode==='forgot'?tr('비밀번호 찾기','Forgot your password?'):mode==='change'?tr('비밀번호 변경','Change password'):recovery?tr('비밀번호 재설정','Reset your password'):tr('학생 계정 설정','Set up your account');$('accountTitle').textContent=title;document.title=title+' | 민쌤중국어';$('accountIntro').textContent=mode==='forgot'?tr('가입한 이메일로 비밀번호 재설정 링크를 보내드립니다.','Request a password reset link using your account email.'):mode==='change'?tr('현재 비밀번호를 확인한 뒤 새 비밀번호로 변경합니다.','Confirm your current password and choose a new one.'):tr('이 계정에서 사용할 새 비밀번호를 설정해 주세요.','Choose a new password for this account.');for(const[id,k,e]of [['accountEmailLabel','이메일','Email'],['currentLabel','현재 비밀번호','Current password'],['newLabel','새 비밀번호','New password'],['confirmLabel','새 비밀번호 확인','Confirm new password'],['passwordHint','8자 이상 입력해 주세요. 비밀번호 관리자에 저장하면 편리합니다.','Use at least 8 characters. A password manager can help you remember it.']])$(id).textContent=tr(k,e);$('accountBack').textContent=mode==='change'?tr('나의 학습 현황','My learning'):tr('로그인 화면','Log in');$('accountBack').href=mode==='change'?'mypage.html':'login.html';$('accountAlternative').textContent=mode==='forgot'?tr('로그인 화면으로 돌아가기','Back to log in'):tr('새 재설정 메일 요청','Request a new reset email');$('accountAlternative').href=mode==='forgot'?'login.html':'forgot-password.html';$('accountHelp').textContent=mode==='forgot'?tr('메일이 오지 않으면 스팸함을 확인하고 잠시 후 다시 요청해 주세요.','Check your spam folder if the email does not arrive, then try again after a short wait.'):'';if(!busy&&!cooldown)$('accountSubmit').textContent=buttonText();document.querySelectorAll('[data-toggle]').forEach(b=>{const shown=$(b.dataset.toggle).type==='text';b.textContent=shown?tr('숨김','Hide'):tr('표시','Show');b.setAttribute('aria-label',shown?tr('비밀번호 숨기기','Hide password'):tr('비밀번호 표시','Show password'));});}
$('accountLanguage').onchange=e=>{lang=e.target.value;localStorage.setItem('minssem-language',lang);labels();};
for(const b of document.querySelectorAll('[data-toggle]'))b.onclick=()=>{const input=$(b.dataset.toggle),shown=input.type==='password';input.type=shown?'text':'password';b.setAttribute('aria-pressed',String(shown));labels();};
function showForm(){ready=true;$('accountForm').hidden=false;const forgot=mode==='forgot';$('emailField').hidden=!forgot;$('currentField').hidden=mode!=='change';$('newField').hidden=$('confirmField').hidden=forgot;$('accountEmail').required=forgot;$('currentPassword').required=mode==='change';$('newPassword').required=$('confirmPassword').required=!forgot;}
function waitToResend(){cooldown=60;clearInterval(timer);const tick=()=>{$('accountSubmit').disabled=cooldown>0;$('accountSubmit').textContent=cooldown?tr(cooldown+'초 후 다시 요청','Request again in '+cooldown+'s'):buttonText();};tick();timer=setInterval(()=>{cooldown--;tick();if(!cooldown)clearInterval(timer);},1000);}
$('accountForm').onsubmit=async e=>{
 e.preventDefault();if(!ready||busy||cooldown)return;
 const password=$('newPassword').value,confirm=$('confirmPassword').value,current=$('currentPassword').value;
 if(mode!=='forgot'&&password.length<8){status('비밀번호는 8자 이상이어야 합니다.','Use at least 8 characters.','error');return;}
 if(mode!=='forgot'&&password!==confirm){status('새 비밀번호가 일치하지 않습니다.','The new passwords do not match.','error');return;}
 if(mode==='change'&&password===current){status('현재 비밀번호와 다른 비밀번호를 입력해 주세요.','Choose a different password.','error');return;}
 busy=true;$('accountSubmit').disabled=true;$('accountSubmit').textContent=tr('처리 중…','Working…');$('accountStatus').textContent='';
 try{
  if(mode==='forgot'){
   const redirectTo=new URL('invite.html',location.href).href;
   const result=await client.auth.resetPasswordForEmail($('accountEmail').value.trim(),{redirectTo});
   if(result.error)throw result.error;
   status('등록된 계정이라면 재설정 메일이 발송됩니다. 메일의 링크를 열어 새 비밀번호를 설정해 주세요.','If this email has an account, a reset email will be sent. Open the link to choose a new password.','success');waitToResend();
  }else{
   if(mode==='change'){
    const u=await client.auth.getUser();if(u.error||!u.data?.user?.email)throw Error('AUTH_REQUIRED');
    const verified=await client.auth.signInWithPassword({email:u.data.user.email,password:current});
    if(verified.error){status('현재 비밀번호를 확인해 주세요.','Check your current password.','error');return;}
   }
   const result=await client.auth.updateUser({password});if(result.error)throw result.error;
   $('currentPassword').value=$('newPassword').value=$('confirmPassword').value='';$('accountForm').hidden=true;ready=false;
   status('비밀번호가 저장되었습니다. 새 비밀번호로 다시 로그인해 주세요.','Your password has been saved. Log in again with the new password.','success');
   const signout=await client.auth.signOut({scope:'global'});
   if(signout.error)$('accountHelp').textContent=tr('비밀번호는 변경되었습니다. 다른 화면에서도 로그아웃해 주세요.','The password was changed. Please also log out of other open sessions.');
   $('accountAlternative').textContent=tr('로그인하기','Log in');$('accountAlternative').href='login.html';
  }
 }catch(error){const code=error?.code;status(code==='over_email_send_rate_limit'?'메일 요청이 많습니다. 잠시 후 다시 시도해 주세요.':'처리하지 못했습니다. 연결 상태를 확인하고 다시 시도해 주세요.',code==='over_email_send_rate_limit'?'Too many requests. Please wait before trying again.':'Unable to complete this request. Check your connection and try again.','error');}
 finally{busy=false;if(!cooldown){$('accountSubmit').disabled=false;$('accountSubmit').textContent=buttonText();}}
};
async function init(){labels();if(mode==='forgot'){showForm();return;}status('계정을 확인하는 중…','Checking your account…');try{
 if(mode==='link'){
  const captured=window.MinssemAuthLink||{hash:location.hash,search:location.search};delete window.MinssemAuthLink;
  const hash=new URLSearchParams(captured.hash.replace(/^#/,'')),params=new URLSearchParams(captured.search),type=hash.get('type')||params.get('type');recovery=type==='recovery';labels();
  if(hash.get('error')||params.get('error'))throw Error('LINK_INVALID');
  if(hash.get('access_token')&&hash.get('refresh_token')){
   if(!['invite','recovery','signup'].includes(type))throw Error('LINK_INVALID');
   const r=await client.auth.setSession({access_token:hash.get('access_token'),refresh_token:hash.get('refresh_token')});if(r.error)throw r.error;
  }else if(params.get('token_hash')&&['invite','recovery'].includes(type)){
   const r=await client.auth.verifyOtp({token_hash:params.get('token_hash'),type});if(r.error)throw r.error;
  }else if(params.get('code')){
   const r=await client.auth.exchangeCodeForSession(params.get('code'));if(r.error)throw r.error;recovery=true;labels();
  }else throw Error('LINK_REQUIRED');
  history.replaceState(null,'',location.pathname);
 }
 const r=await client.auth.getUser();if(r.error||!r.data?.user)throw Error('AUTH_REQUIRED');user=r.data.user;
 if(mode==='change'){$('accountIdentity').textContent=user.email||'';$('accountIdentity').hidden=false;}
 $('accountStatus').textContent='';showForm();
 }catch(error){
  if(mode==='change'){location.replace('login.html');return;}
  history.replaceState(null,'',location.pathname);status('링크가 유효하지 않거나 만료되었습니다. 새 재설정 메일을 요청해 주세요.','This link is invalid or expired. Request a new reset email.','error');

 }
}
window.addEventListener('pagehide',()=>{clearInterval(timer);$('currentPassword').value=$('newPassword').value=$('confirmPassword').value='';});init();
})();
