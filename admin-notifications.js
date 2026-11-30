/* Per-admin acknowledgement. Viewing the list never marks a student as seen. */
window.MinssemAdminNotifications=(()=>{
 'use strict';const client=window.MinssemBackend.client;
 async function rows(table,columns,filter){let out=[];for(let i=0;;i+=500){let q=client.from(table).select(columns);if(filter)q=q.eq(...filter);const r=await q.order(table==='profiles'?'id':'student_id').range(i,i+499);if(r.error)throw r.error;out.push(...r.data);if(r.data.length<500)return out;}}
 async function loadSeen(adminId){return new Set((await rows('admin_student_views','student_id',['admin_id',adminId])).map(x=>x.student_id));}
 async function markSeen(adminId,studentId){const r=await client.from('admin_student_views').upsert({admin_id:adminId,student_id:studentId},{onConflict:'admin_id,student_id',ignoreDuplicates:true});if(r.error)throw r.error;}
 let link=null,checking=false;
 async function refresh(){if(!link?.isConnected||document.hidden||checking)return;checking=true;try{const u=await window.MinssemAuth.getUser();if(u.error||!u.data?.user)return;const [students,seen]=await Promise.all([rows('profiles','id',['role','student']),loadSeen(u.data.user.id)]);const count=students.filter(s=>!seen.has(s.id)).length;let badge=link.querySelector('.admin-unread-count');if(!count){badge?.remove();return;}if(!badge){badge=document.createElement('span');badge.className='admin-unread-count';link.append(badge);}badge.textContent=count>99?'99+':String(count);badge.setAttribute('aria-label',localStorage.getItem('minssem-language')==='en'?count+' new students': '미확인 학생 '+count+'명');}catch(error){link?.querySelector('.admin-unread-count')?.remove();console.warn('New student count unavailable');}finally{checking=false;}}
 function attach(element){link=element;refresh();}
 window.addEventListener('pageshow',refresh);window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);setInterval(refresh,60000);
 return Object.freeze({loadSeen,markSeen,attach});
})();
