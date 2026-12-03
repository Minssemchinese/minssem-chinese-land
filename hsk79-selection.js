/* Both branches share the existing hsk79 course authorization. */
(() => {
 'use strict';
 const section=new URLSearchParams(location.search).get('section');
 const expressions=section==='expressions',vocabulary=section==='vocabulary'||expressions;
 const el=id=>document.getElementById(id);
 el('vocabularyMain').hidden=!vocabulary;el('branchMain').hidden=vocabulary;
 if(vocabulary)return;
 el('branchChoices').hidden=expressions;el('expressionPanel').hidden=!expressions;
 el('branchBack').href=expressions?'hsk79.html':'index.html#courses';
 const text={ko:{branchBack:expressions?'학습 영역 선택으로 돌아가기':'홈으로 돌아가기',branchTitle:expressions?'사자성어·표현':'HSK 7–9급',branchIntro:expressions?'고급 어휘와 함께 익히는 성어와 네 글자 표현입니다.':'학습할 영역을 선택하세요.',branchVocabulary:'어휘 차곡차곡',branchVocabularyDescription:'7개 구역 · 35단원 · 기본 어휘 5,170개',branchVocabularyAction:'학습 시작하기 →',branchExpressions:'네 글자 이야기',branchExpressionsDescription:'사자성어·표현 430개 · 3개 구역 · 15단원',branchExpressionsAction:'영역 들어가기 →',expressionPanelTitle:'성어·4글자 표현 430개',expressionPanelDescription:'기본 어휘 35단원과 별도로 학습할 표현을 모았습니다.',expressionPanelStatus:'단원별 학습과 퀴즈는 준비 중입니다.'},en:{branchBack:expressions?'Back to Learning Areas':'Back to Home',branchTitle:expressions?'Idioms & Expressions':'HSK Levels 7–9',branchIntro:expressions?'Explore idioms and four-character expressions alongside advanced vocabulary.':'Choose a learning area.',branchVocabulary:'Build Your Vocabulary',branchVocabularyDescription:'7 areas · 35 units · 5,170 vocabulary entries',branchVocabularyAction:'Start Learning →',branchExpressions:'Stories in Four Characters',branchExpressionsDescription:'3 areas · 15 units · 430 idioms and expressions',branchExpressionsAction:'Explore This Area →',expressionPanelTitle:'430 Idioms & Four-Character Expressions',expressionPanelDescription:'A separate collection from the 35 vocabulary units.',expressionPanelStatus:'Unit lessons and quizzes are coming soon.'}};
 function render(lang){lang=lang==='en'?'en':'ko';document.documentElement.lang=lang;el('minssemLanguage').value=lang;for(const[id,value]of Object.entries(text[lang]))el(id).textContent=value;document.title=text[lang].branchTitle+' | '+(lang==='en'?'Min’s Chinese Vocabulary Land':'민쌤중국어 어휘랜드');try{localStorage.setItem('minssem-language',lang);}catch(_){} }
 let lang='ko';try{lang=localStorage.getItem('minssem-language');}catch(_){}render(lang);
 el('minssemLanguage').addEventListener('change',e=>render(e.target.value));
})();
