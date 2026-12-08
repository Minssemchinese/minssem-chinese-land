/* Read-only presentation, shared by question review and draft editing. */
(() => {
'use strict';
const engine = window.MinssemLessonTest;
let audio;
function stopAudio(){audio?.cancel();audio=null;}
function el(tag, cls, text){
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!=null)node.textContent=text;
  return node;
}
function button(text,action){
  const node=el('button','',text);
  node.type='button';
  node.onclick=action;
  return node;
}
function markChinese(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (/[\u3400-\u9fff]/.test(node.data) && !node.parentElement.closest('[lang="zh-CN"]')) nodes.push(node);
  }
  for (const node of nodes) {
    const parts = node.data.split(/([\u3400-\u9fff]+)/g).filter(Boolean).map(part => {
      if (!/^[\u3400-\u9fff]+$/.test(part)) return document.createTextNode(part);
      const span = el('span', 'test-hanzi', part);
      span.lang = 'zh-CN';
      return span;
    });
    node.replaceWith(...parts);
  }
}
function renderAudio(q, card,lang) {
  const tr = (ko,en) => lang === 'en' ? en : ko;
  const lines = engine.audioLines(q);
  if (!engine.types[q.type]?.audio || !lines.length) return;
  const audioRow = el('div','question-audio');
  const note = el('span','audio-note');
  note.setAttribute('role','status');
  const play = button(tr('듣기 확인','Play audio'),() => {
    stopAudio();
    audio = window.MinssemTestAudio.create({
      speak: window.speakChinese, stop: window.stopSpeech, maxPlays: Infinity,
      onChange: () => play.setAttribute('aria-busy',String(audio?.isBusy() || false)),
      onSpeaker: speaker => {
        if (speaker) note.textContent = tr('현재 화자 ','Speaker ')+engine.speakerName(speaker,lang);
      },
    });
    audio.play(q.id,lines,note,() => { note.textContent = tr('음성을 재생하지 못했습니다.','Audio could not play.'); });
  });
  const source = lines.some(line => line.recording)
    ? tr('등록 음원 있음','Recording available') : tr('브라우저 음성','Browser voice');
  audioRow.append(play,el('small','audio-note',source),note);
  const details = el('details');
  const transcript = el('p','transcript',lines.map(line =>
    (line.speaker ? engine.speakerName(line.speaker,lang)+'：' : '')+line.text).join('\n'));
  details.append(el('summary','',tr('듣기 대본 보기','View audio transcript')),transcript);
  card.append(audioRow,details);
}
function render(raw,lang) {
  const q = engine.recordedQuestion(raw), tr = (ko,en) => lang === 'en' ? en : ko;
  const localized = (q,key) => q[key+(lang === 'en' ? 'En' : 'Ko')] || '';
  const card = el('article','bank-question');
  const reading = q.type === 'reading_comprehension';
  const context = localized(q,'context');
  if (context && !reading && q.contextStyle === 'hint') card.append(el('div','question-cue',context));
  const stem = reading ? q.passage : q.type === 'word_position'
    ? tr('넣을 단어: ','Word to insert: ')+q.targetWord+'\n'+q.prompt : q.prompt || q.dialogue?.join('\n');
  if (stem) {
    const prompt = el('div','question-stem test-hanzi',stem);
    prompt.lang = 'zh-CN';
    card.append(prompt);
  }
  const ask = localized(q,'prompt');
  if (ask && (!stem || reading || !q.prompt)) card.append(el('p','question-ask',ask));
  if (context && !reading && q.contextStyle !== 'hint') {
    card.append(el('small','',tr('저장된 문맥 · ','Stored context · ')+context));
  }
  const ox = q.type === 'listening_judgment';
  const choices = ox ? ['O','X'] : (engine.optionsFor(q,lang) || []);
  const list = el('ol','bank-options');
  choices.forEach((text,i) => {
    const li = el('li',i === q.answerIndex ? 'is-answer' : '');
    if (!ox) li.append(el('span','option-letter',String.fromCharCode(65+i)));
    const value = el('span','option-text'+(ox ? ' '+(i === 0 ? 'ox-o' : 'ox-x') : ''),text);
    if (q.options && !ox) value.lang = 'zh-CN';
    li.append(value);
    list.append(li);
  });
  card.append(list);
  const answer = el('div','answer-content');
  const correct = choices[q.answerIndex];
  answer.append(el('strong','',tr('정답  ','Answer  ')+(correct ? (ox ? '' : String.fromCharCode(65+q.answerIndex)+'. ')+correct : '—')));
  const explanation = localized(q,'explanation');
  if (explanation) answer.append(el('p','',explanation));
  card.append(answer);
  renderAudio(q,card,lang);
  markChinese(card);
  return card;
}
window.MinssemAdminQuestionPreview=Object.freeze({render,stop:stopAudio,markChinese});
})();
