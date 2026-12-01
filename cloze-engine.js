/* Pure selection and grading. Choice identities survive display shuffling. */
window.MinssemClozeEngine=(()=>{
 const cache=new WeakMap();
 function shuffle(items,rng=Math.random){const a=items.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
 function combinations(items,size){const out=[];function visit(start,chosen){if(chosen.length===size){out.push(chosen.slice());return;}for(let i=start;i<=items.length-(size-chosen.length);i++){chosen.push(items[i]);visit(i+1,chosen);chosen.pop();}}visit(0,[]);return out;}
 function valid(questions){const counts=new Map(),groups=new Set();for(const q of questions){if(groups.has(q.similarGroup))return false;groups.add(q.similarGroup);const answer=q.choices.find(c=>c.id===q.answerId)?.text;if(!answer)throw Error('Missing correct choice');const n=(counts.get(answer)||0)+1;if(n>2)return false;counts.set(answer,n);}return true;}
 function candidates(bank){if(cache.has(bank))return cache.get(bank);const ids=new Set();for(const q of bank.questions){if(ids.has(q.id)||!['sentence','dialogue'].includes(q.kind)||q.choices.length!==4||new Set(q.choices.map(c=>c.id)).size!==4||!q.choices.some(c=>c.id===q.answerId))throw Error('Invalid question bank');ids.add(q.id);}const single=combinations(bank.questions.filter(q=>q.kind==='sentence'),5),dialogue=combinations(bank.questions.filter(q=>q.kind==='dialogue'),5),result=[];for(const a of single)for(const b of dialogue){const round=[...a,...b];if(valid(round))result.push(round);}if(!result.length)throw Error('No valid 5+5 combinations');cache.set(bank,result);return result;}
 function createRound(bank,rng=Math.random){const pool=candidates(bank),chosen=pool[Math.floor(rng()*pool.length)];return shuffle(chosen,rng).map(q=>({...q,lines:q.lines.slice(),choices:shuffle(q.choices,rng).map(c=>({...c}))}));}
 function grade(question,choiceId){return choiceId!==null&&choiceId===question.answerId;}
 return Object.freeze({createRound,grade,candidates,valid});
})();
