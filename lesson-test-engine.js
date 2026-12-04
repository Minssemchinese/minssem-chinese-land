/* Shared Lesson/Unit Test mechanics. No authentication or persistence side effects. */
(function(root){
'use strict';
const types=Object.freeze({
 sentence_fill:{id:'01',zh:'单句选词填空',ko:'단일 문장 빈칸',en:'Sentence gap fill',implemented:true},
 dialogue_fill:{id:'02',zh:'对话选词填空',ko:'대화형 빈칸',en:'Dialogue gap fill',implemented:true},
 correct_sentence:{id:'03',zh:'正确句子选择',ko:'올바른 문장 선택',en:'Choose a correct sentence',implemented:false,retired:true},
 word_position:{id:'04',zh:'词语位置选择',ko:'단어 삽입 위치 선택',en:'Word position',implemented:true},
 dialogue_completion:{id:'05',zh:'对话补全',ko:'대화 완성',en:'Complete the dialogue',implemented:true},
 situational_choice:{id:'06',zh:'情景选择',ko:'상황에 맞는 표현 선택',en:'Choose an expression',implemented:true},
 reading_comprehension:{id:'07',zh:'短文理解',ko:'짧은 글 독해',en:'Reading Comprehension',implemented:true},
 main_idea:{id:'08',zh:'主旨选择',ko:'중심 내용 선택',en:'Main idea'},
 inference:{id:'09',zh:'推断理解',ko:'추론 이해',en:'Inference'},
 listening_judgment:{id:'10',zh:'听力判断',ko:'듣기 내용 일치 판단',en:'Listening judgment',implemented:true,audio:true},
 listening_comprehension:{id:'11',zh:'听对话理解',ko:'대화 듣기 이해',en:'Listening comprehension',implemented:true,audio:true},
 picture_sentence:{id:'12',zh:'看图造句',ko:'그림 보고 문장 만들기',en:'Picture sentence',deferred:true}
});
function shuffled(items,random=Math.random){const out=[...items];for(let i=out.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
function optionsFor(q,lang='ko'){return q.options||q[lang==='en'?'optionsEn':'optionsKo'];}
function validate(bank){
 if(!bank||bank.schemaVersion!==1||!Array.isArray(bank.questions)||!bank.distribution)throw Error('INVALID_BANK');
 if(!Number.isInteger(bank.questionCount)||bank.questionCount<1||bank.questionCount>100||bank.pointsPerQuestion*bank.questionCount!==bank.totalScore)throw Error('INVALID_SCORING');
 if(bank.speechRate!==0.82||bank.maxAudioPlays!==2)throw Error('INVALID_AUDIO_CONFIG');
 const ids=new Set();for(const q of bank.questions){
  if(!q.id||ids.has(q.id)||!types[q.type]?.implemented)throw Error('UNSUPPORTED_OR_DUPLICATE_QUESTION');ids.add(q.id);
  const ko=optionsFor(q),en=optionsFor(q,'en');
  if(!ko||!en||ko.length<2||ko.length!==en.length||new Set(ko).size!==ko.length||new Set(en).size!==en.length||!Number.isInteger(q.answerIndex)||q.answerIndex<0||q.answerIndex>=ko.length)throw Error('INVALID_OPTIONS');
  if(ko.some(x=>typeof x!=='string'||!x.trim())||en.some(x=>typeof x!=='string'||!x.trim()))throw Error('EMPTY_OPTIONS');
  if(!q.explanationKo||!q.explanationEn)throw Error('MISSING_REVIEW');
  if(q.type==='reading_comprehension'&&(!q.passage?.trim()||!q.promptKo?.trim()||!q.promptEn?.trim()||!q.optionsKo||!q.optionsEn))throw Error('INVALID_READING');
  if(q.type==='word_position'&&(!q.targetWord||!q.options||q.options.length<2||q.options.length>4||JSON.stringify(q.options)!==JSON.stringify(['①','②','③','④'].slice(0,q.options.length))))throw Error('INVALID_WORD_POSITION');
  if(q.type==='listening_judgment'&&JSON.stringify(q.options)!==JSON.stringify(['正确','错误']))throw Error('JUDGMENT_ORDER');
  if(types[q.type].audio&&!audioLines(q).length)throw Error('MISSING_AUDIO');
  if(!types[q.type].audio&&!q.prompt&&!q.promptKo&&!q.dialogue?.length)throw Error('MISSING_PROMPT');
 }
 let total=0;for(const [type,n]of Object.entries(bank.distribution)){if(!types[type]?.implemented||!Number.isInteger(n)||n<1||bank.questions.filter(q=>q.type===type).length<n)throw Error('INVALID_DISTRIBUTION');total+=n;}
 if(total!==bank.questionCount)throw Error('INVALID_TOTAL');
 if(bank.selectionMode==='one_per_slot'){
  const slots=new Map();for(const q of bank.questions){if(!Number.isInteger(q.slot)||q.slot<1||q.slot>bank.questionCount)throw Error('INVALID_SLOT');if(slots.has(q.slot)&&slots.get(q.slot)!==q.type)throw Error('MIXED_SLOT_TYPE');slots.set(q.slot,q.type);}
  if(slots.size!==bank.questionCount)throw Error('MISSING_SLOT');
  for(const [type,n] of Object.entries(bank.distribution))if([...slots.values()].filter(x=>x===type).length!==n)throw Error('SLOT_DISTRIBUTION');
 }
 for(const rule of bank.answerExposureRules||[])if(!rule.targetIds?.length||!rule.patterns?.length||rule.targetIds.some(id=>!ids.has(id))||rule.patterns.some(x=>typeof x!=='string'||!x.trim()))throw Error('INVALID_EXPOSURE_RULE');
 for(const rule of bank.similarityRules||[])if(!rule.questionIds?.length||rule.questionIds.some(id=>!ids.has(id))||!Number.isInteger(rule.max)||rule.max<1)throw Error('INVALID_SIMILARITY_RULE');
 return true;
}
function audioLines(q) {
 const lines = q.audioDialogue?.map(({speaker,text})=>({speaker,text})) ||
   (q.audioText ? [{speaker:'',text:q.audioText}] : []);
 const matched=lines.map((line,index)=>{
  const asset=q.audioAssets?.[index];
  return asset?.text===line.text && asset.speaker===(line.speaker||'')
    ? {...line,recording:asset.recording} : line;
 });
 if (q.audioSpeakerStyle==='gender' && q.audioDialogue && matched.every(line=>line.recording)) {
  return matched.map(line=>({...line,speaker:line.speaker==='A'?'woman':'man'}));
 }
 return matched;
}
function recordedQuestion(q) {
 if (q.audioSpeakerStyle!=='gender' || !audioLines(q).some(line=>line.speaker==='woman'||line.speaker==='man')) return q;
 const copy={...q};
 for (const key of ['promptKo','promptEn','optionsKo','optionsEn','explanationKo','explanationEn']) {
  if (!copy[key]) continue;
  const convert=text=>key.endsWith('Ko')
    ? text.replace(/([AB])([은는이가의을를와과])/g,(_,speaker,particle)=>({A:'여자',B:'남자'}[speaker]+({은:'는',이:'가',을:'를',과:'와'}[particle]||particle)))
      .replace(/\b[AB]\b/g,speaker=>speaker==='A'?'여자':'남자')
      .replaceAll('王老师가라고','王老师라고').replaceAll('王老师가고','王老师이고')
    : text.replaceAll('identifies as 王老师','says that their name is 王老师')
      .replaceAll('B introduces themselves','B introduces himself')
      .replaceAll('A gave the wrong name for themselves','A gave the wrong name for herself')
      .replaceAll('A did not introduce their own role','A did not say what her role was')
      .replaceAll('B wants to introduce their name again','B wants to give his name again')
      .replaceAll('B says they dislike','B says he dislikes')
      .replaceAll('B says they know','B says he knows')
      .replace(/\b(?:A(?!\s+teacher\b)|B)\b/g,
      (speaker,offset)=>{
       const name=speaker==='A'?'woman':'man';
       return offset===0?`The ${name}`:`the ${name}`;
      });
  copy[key]=Array.isArray(copy[key])?copy[key].map(convert):convert(copy[key]);
 }
 return copy;
}
function speakerName(speaker, locale) {
 if (speaker==='woman') return locale==='en'?'Woman':'여자';
 if (speaker==='man') return locale==='en'?'Man':'남자';
 return speaker;
}
function visibleQuestionText(q){return [q.passage||'',q.prompt||'',...(q.dialogue||[]),q.targetWord||'',q.contextKo||'',q.contextEn||'',q.promptKo||'',q.promptEn||'',...(q.options||q.optionsKo||[]),...(q.optionsEn||[])].join('|').normalize('NFKC').replace(/[\s\p{Punctuation}]/gu,'');}
function exposureConflicts(selected,bank){const conflicts=[];for(const rule of bank.answerExposureRules||[])for(const target of selected.filter(q=>rule.targetIds.includes(q.id)))for(const source of selected){if(source.id===target.id)continue;const text=visibleQuestionText(source);for(const pattern of rule.patterns)if(text.includes(pattern.normalize('NFKC').replace(/[\s\p{Punctuation}]/gu,'')))conflicts.push({source:source.id,target:target.id,pattern,reason:rule.reason});}return conflicts;}
function compatible(selected,bank){
 const ids=new Set(selected.map(q=>q.id));
 if(ids.size!==selected.length)return false;
 const signatures=selected.map(q=>[q.passage||'',q.prompt||'',...(q.dialogue||[]),q.promptKo||'',...audioLines(q).map(x=>x.text)].join('|').normalize('NFKC').replace(/[\s\p{Punctuation}]/gu,''));
 if(new Set(signatures).size!==signatures.length)return false;
 return (bank.similarityRules||[]).every(r=>r.questionIds.filter(id=>ids.has(id)).length<=r.max)&&exposureConflicts(selected,bank).length===0;
}
function* combinations(items,count,start=0,pick=[]){if(pick.length===count){yield [...pick];return;}for(let i=start;i<=items.length-(count-pick.length);i++){pick.push(items[i]);yield* combinations(items,count,i+1,pick);pick.pop();}}
function duplicateCost(questions){const counts=new Map();let cost=0;for(const q of questions)if(q.duplicateGroup){const n=counts.get(q.duplicateGroup)||0;if(n)cost++;counts.set(q.duplicateGroup,n+1);}return cost;}
function createExam(bank,random=Math.random){
 validate(bank);
 const anchor=bank.duplicatePolicy==='minimize_with_anchor'?shuffled(bank.questions,random)[0]:null;
 const budget=anchor?bank.duplicateBudgetByAnchor?.[anchor.id]:0;
 if(anchor&&(!Number.isInteger(budget)||budget<0||budget>=bank.questionCount))throw Error('INVALID_DUPLICATE_BUDGET');
 const slotted=bank.selectionMode==='one_per_slot';
 const groups=slotted?Array.from({length:bank.questionCount},(_,i)=>({items:bank.questions.filter(q=>q.slot===i+1),count:1})):Object.entries(bank.distribution).map(([type,count])=>({items:bank.questions.filter(q=>q.type===type),count}));
 let nodes=0;
 function choose(i,selected){if(++nodes>200000)throw Error('SEARCH_LIMIT');if(i===groups.length)return selected;for(const group of combinations(shuffled(groups[i].items,random),groups[i].count)){if(anchor&&group[0].type===anchor.type&&!group.some(q=>q.id===anchor.id))continue;const next=selected.concat(group);if(compatible(next,bank)&&(!anchor||duplicateCost(next)<=budget)){const found=choose(i+1,next);if(found)return found;}}return null;}
 const picked=choose(0,[]);if(!picked)throw Error('NO_VALID_EXAM');
 const ordered=slotted?picked:Object.keys(bank.distribution).flatMap(type=>{const qs=picked.filter(q=>q.type===type);return bank.shuffleQuestionsWithinType?shuffled(qs,random):qs;});
 return ordered.map(q=>{const indices=Array.from({length:optionsFor(q).length},(_,i)=>i);const fixed=q.shuffleOptions===false||['word_position','listening_judgment',...(bank.fixedOptionOrderTypes||[])].includes(q.type);const order=bank.shuffleOptions&&!fixed?shuffled(indices,random):indices;return {question:q,optionOrder:order,correctIndex:order.indexOf(q.answerIndex)};});
}
function grade(exam,answers,points){const rows=exam.map((item,i)=>({id:item.question.id,type:item.question.type,selectedIndex:Number.isInteger(answers[i])?answers[i]:null,correctIndex:item.correctIndex,correct:answers[i]===item.correctIndex}));return {score:rows.filter(r=>r.correct).length*points,correctCount:rows.filter(r=>r.correct).length,total:rows.length,rows};}
root.MinssemLessonTest=Object.freeze({types,shuffled,validate,compatible,visibleQuestionText,exposureConflicts,duplicateCost,createExam,grade,optionsFor,audioLines,recordedQuestion,speakerName});
})(window);
