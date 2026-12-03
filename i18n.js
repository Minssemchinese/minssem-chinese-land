/* Shared Korean / English interface localization. */
(function () {
  "use strict";
  const KEY = "minssem-language";
  const DICT = {
  "1과 Lesson Test에 응시할 수 있어요. 다른 과의 평가는 준비 중입니다.": "Lesson 1 Test is available. Assessments for other lessons are coming soon.",
  "안녕, 중국어!":"Hello, Chinese!",
  "내 이름을 소개해요":"My Name Is...",
  "어디에서 왔어요?":"Where Are You From?",
  "우리 가족을 소개해요":"Meet My Family",
  "오늘은 무슨 날일까요?":"What Day Is It?",
  "연락하고 약속해요":"Let's Keep in Touch",
  "나의 하루를 말해요":"My Day",
  "우리 가족은 어디서 일할까요?":"Where Does My Family Work?",
  "학교에서 만나요":"See You at School",
  "같이 장 보러 가요":"Let's Go Shopping",
  "대학 생활이 궁금해요":"Life at University",
  "오늘 날씨 어때요?":"How's the Weather?",
  "차 한 잔 주세요":"A Cup of Tea, Please",
  "어제는 뭘 했어요?":"What Did You Do Yesterday?",
  "공항에서 또 만나요":"See You at the Airport",
  "맛있는 식사에 초대해요":"You're Invited to Dinner",
  "택시 타고 가볼까요?":"Shall We Take a Taxi?",
  "우리 함께 여행 가요":"Let's Travel Together",
  "오늘 옷차림 어때요?":"How Do I Look?",
  "친구 집에 놀러 가요":"Visiting a Friend",
  "생일을 함께 축하해요":"Let's Celebrate Your Birthday",
  "같이 운동할까요?":"Let's Play Sports",
  "잊어도 괜찮아, 기억할게":"I'll Remember for You",
  "밀크티 한 잔의 여유":"Time for Milk Tea",
  "시험 준비도 차근차근":"Getting Ready for a Test",
  "좋아하는 음식을 말해요":"Our Favorite Foods",
  "여기는 얼마나 추울까요?":"How Cold Is It Here?",
  "중국어 수업이 즐거워요":"Chinese Class Is Fun",
  "명절은 함께 보내요":"Celebrating Together",
  "중국에 다시 가고 싶어요":"Let's Visit China Again",
  "공항에서 반갑게 만나요":"A Warm Welcome at the Airport",
  "먹고 싶은 걸 골라요":"Choose Something Delicious",
  "살고 싶은 동네를 찾아요":"Finding Our Neighborhood",
  "여행지에서 하룻밤":"A Night Away",
  "사진에 추억을 담아요":"Capturing Our Memories",
  "고속열차 타고 떠나요":"Off We Go by High-Speed Train",
  "나에게 어울리는 옷":"Finding My Style",
  "다시 건강한 일상으로":"Back to a Healthy Life",
  "잘 못해도 괜찮아요":"It's Okay to Be a Beginner",
  "함께 공부하고 도와요":"Learning and Helping Together",
  "문제를 함께 풀어봐요":"Let's Solve It Together",
  "계절이 바뀌는 풍경":"Watching the Seasons Change",
  "새 이웃과 친해져요":"Getting to Know Our Neighbors",
  "책 한 권에 담긴 이야기":"Stories Between the Pages",
  "어느새 익숙해진 우리 동네":"Our Neighborhood Feels Like Home",
  "귀여운 판다를 만나요":"Meet the Pandas",
  "서로에게 배워요":"Learning from Each Other",
  "함께 빚는 만두, 함께하는 명절":"Making Dumplings Together",
  "몸으로 느끼고 움직여요":"Sensing and Moving",
  "아플 때 필요한 말":"Words for Getting Well",
  "마음에도 날씨가 있어요":"The Weather in Our Hearts",
  "우리는 저마다 달라요":"We're All Different",
  "나답게 마음을 다잡아요":"Finding Our Resolve",
  "생각하고 알아가요":"Thinking Things Through",
  "내 마음을 전해요":"Saying What's on Our Minds",
  "내 생각을 풀어 말해요":"Putting Ideas into Words",
  "사람과 사람을 잇는 말":"Words That Connect Us",
  "가족과 함께하는 일상":"Everyday Life with Family",
  "먹고 살림하는 이야기":"Food and Life at Home",
  "나만의 멋을 찾아요":"Finding Our Own Style",
  "우리가 사는 공간":"The Places We Call Home",
  "배우고 일하며 꿈꿔요":"Learning, Working and Dreaming",
  "함께 일하는 방법":"Working Together",
  "기업과 시장을 만나요":"Exploring Business and Markets",
  "돈의 흐름을 알아봐요":"Following the Flow of Money",
  "사회는 어떻게 움직일까요?":"How Does Society Work?",
  "우리의 권리를 지켜요":"Protecting Our Rights",
  "갈등 속에서 안전을 지켜요":"Staying Safe amid Conflict",
  "문화와 예술을 즐겨요":"Enjoying Culture and Art",
  "정보가 오가는 세상":"A World of Information",
  "과학으로 세상을 살펴요":"Exploring through Science",
  "지구 너머 우주까지":"From Earth to Space",
  "자연 속 생명을 만나요":"Meeting Life in Nature",
  "길 위에서 만나는 즐거움":"Finding Joy along the Way",
  "할 수 있다는 마음으로":"Believing We Can",
  "조금씩 달라지는 세상":"A World That Keeps Changing",
  "얼마나 크고 많을까요?":"How Big and How Many?",
  "시간의 흐름을 따라가요":"Following the Flow of Time",
  "어디에, 어디까지 있을까요?":"Where Things Are",
  "만들고 다듬고 정리해요":"Making, Shaping and Organizing",
  "문제를 풀어가는 힘":"Finding Ways Forward",
  "가치를 알아보는 눈":"Recognizing What Matters",
  "생각을 이어 문장을 만들어요":"Connecting Ideas into Sentences",
  "사람마다 다른 매력":"Everyone Has Their Own Charm",
  "마음을 담은 네 글자":"Four Characters Full of Feeling",
  "나를 보여주는 태도":"The Way We Carry Ourselves",
  "믿음으로 이어지는 사이":"Connections Built on Trust",
  "말 한마디, 행동 하나":"Our Words and Actions",
  "꾸준히 한 걸음씩":"One Steady Step at a Time",
  "선택의 순간에 필요한 말":"Words for Making Choices",
  "함께할 때, 부딪힐 때":"Working Together, Working It Out",
  "어려운 날을 넘어서":"Getting through Difficult Days",
  "잘될 때도, 아쉬울 때도":"Through Success and Setbacks",
  "변화는 어느새 찾아와요":"Change Comes Our Way",
  "왜 그랬을까, 어떻게 됐을까?":"Why It Happened, What Came Next",
  "크고 작은 세상 이야기":"Things Great and Small",
  "눈앞의 풍경을 그려요":"Painting a Picture with Words",
  "우리 사는 이야기":"Stories of Everyday Life",

  "민쌤중국어 어휘랜드": "Min's Chinese Vocabulary Land",
  "나가기": "Exit",
  "HSK 급수 선택": "Choose HSK Level",
  "새싹 마을": "Sprout Village",
  "하나씩 레슨을 완료하고 새로운 구역을 열어보세요.": "Complete lessons one by one to unlock new areas.",
  "전체 학습 진행률": "Overall Progress",
  "획득한 별": "Stars Earned",
  "학습 구역": "Learning Areas",
  "구역 학습 진행률": "Area Progress",
  "별 1개 이상을 획득하면 해당 레슨이 완료됩니다.": "Earn at least one star to complete a lesson.",
  "레슨마다 최대 3의 별을 획득할 수 있어요.": "Earn up to three stars per lesson.",
  "단원 학습 성취도 평가": "Assess your understanding of the lesson",
  "레슨마다 최대 3개의 별을 획득할 수 있어요.": "Earn up to three stars per lesson.",
  "새싹의 시작": "The Beginning",
  "표현의 확장": "Expanding Expressions",
  "익숙한 단어에 새로운 표현을 더해 보세요.": "Build on familiar words with new expressions.",
  "대화의 연결": "Connecting Conversations",
  "배운 표현을 연결해 일상 대화를 익혀보세요.": "Connect what you have learned in everyday conversations.",
  "성장의 결실": "Growth in Practice",
  "다양한 상황의 표현을 익히며 실력을 다져보세요.": "Strengthen your skills with expressions for different situations.",
  "생각의 확장": "Expanding Ideas",
  "더 다양한 어휘로 생각을 넓혀보세요.": "Broaden your ideas with a wider range of vocabulary.",
  "이야기의 흐름": "The Flow of Stories",
  "상황과 맥락 속에서 표현의 흐름을 익혀보세요.": "Explore how expressions connect in different contexts.",
  "새로운 도약": "The Next Step",
  "배운 어휘를 다지며 다음 단계로 나아가세요.": "Consolidate your vocabulary and take the next step.",
  "성장의 여정": "Journey of Growth",
  "첫 번째 목표": "First Milestone",
  "중국어 학습의 첫걸음을 시작해 보세요.": "Take your first step in learning Chinese.",
  "새로운 표현을 익히며 실력을 키워보세요.": "Build your skills with new expressions.",
  "마지막 구역에 도전해 보세요.": "Take on the final area.",
  "학습 진행률": "Learning Progress",
  "단어 학습": "Vocabulary Learning",
  "플래시카드": "Flashcards",
  "스피드 퀴즈": "Speed Quiz",
  "발음 듣기": "Listen",
  "다음 단어 →": "Next Word →",
  "← 이전": "← Previous",
  "단어 학습 완료 →": "Finish Vocabulary →",
  "단어 학습 완료!": "Vocabulary Complete!",
  "플래시카드 시작하기 →": "Start Flashcards →",
  "최고 기록": "Personal Best",
  "학습 완료": "Completed",
  "어떤 학습을 시작할까요?": "What would you like to study?",
  "한자와 뜻을 빠르게 복습": "Quickly review characters and meanings",
  "연습 또는 도전 모드 선택": "Choose Practice or Challenge mode",
  "이미 획득한 별은 재학습해도 유지돼요.": "Your earned stars stay even when you study again.",
  "학습 단계 선택으로 돌아가기": "Back to Learning Stages",
  "카드를 눌러 뜻과 병음을 확인하세요.": "Tap the card to reveal the meaning and pinyin.",
  "플래시카드 진행률": "Flashcard Progress",
  "카드를 눌러 정답 확인하기": "Tap to reveal the answer",
  "한자 → 뜻": "Characters → Meaning",
  "뜻 → 한자": "Meaning → Characters",
  "중국어 단어의 올바른 뜻을 선택하세요.": "Choose the correct meaning of the Chinese word.",
  "뜻에 알맞은 중국어 단어를 선택하세요.": "Choose the Chinese word matching the meaning.",
  "모두 정답이에요!": "All Correct!",
  "틀린 단어가 없어요.": "No incorrect answers.",
  "정말 잘했어요!": "Great job!",
  "중국어 발음 듣기": "Listen to Chinese pronunciation",
  "잠금 상태": "Locked",
  "구역 다시 둘러보기 →": "Revisit Area →",
  "구역 입장하기 →": "Enter Area →",
  "학습 기록은 현재 브라우저에 저장됩니다.": "Your progress is saved in this browser.",
  "연습 모드": "Practice Mode",
  "도전 모드": "Challenge Mode",
  "정답": "Correct",
  "오답": "Incorrect",
  "다시 도전하기": "Try Again",
  "틀린 단어 복습": "Review Incorrect Words",
  "도전 모드에서 최고 기록에 도전해 보세요.": "Try to beat your best in Challenge Mode.",
  "부담 없이 반복 연습하세요.": "Practice at your own pace.",
  "개인 최고 기록에 도전하세요!": "Try to beat your personal best!",
  "연습을 마쳤어요! 도전 모드에서 최고 기록에 도전해 보세요.": "Practice complete! Try Challenge Mode to beat your best.",
  "별 보상": "Star Reward",
  "시간 제한": "Time Limit",
  "다음 문제 →": "Next Question →",
  "퀴즈 시작하기": "Start Quiz",
  "이전 단어": "Previous Word",
  "다음 단어": "Next Word"
};
  Object.assign(DICT, {
  "학습한 내용을 원하는 단계부터 복습해 보세요.": "Review what you learned from any stage.",
  "단어 학습 · Vocabulary Learning": "Vocabulary Learning",
  "한자를 보고, 병음을 읽고,": "Look at the characters, read the pinyin,",
  "발음을 따라 해 보세요.": "and repeat the pronunciation.",
  "플래시카드 학습 완료!": "Flashcards Complete!",
  "모든 단어를 복습했어요.": "You reviewed all the words.",
  "이제 스피드 퀴즈에 도전해 보세요!": "Now try the speed quiz!",
  "스피드 퀴즈 시작하기 →": "Start Speed Quiz →",
  "퀴즈 선택으로 돌아가기": "Back to Quiz Selection",
  "단어를 얼마나 잘 기억하고 있는지 확인해 보세요.": "See how well you remember the words.",
  "퀴즈 모드를 선택하세요": "Choose a Quiz Mode",
  "연습 모드로 준비하거나,": "Prepare in Practice Mode,",
  "도전 모드에서 별을 획득할 수 있어요.": "or earn stars in Challenge Mode.",
  "시간제한 없음": "No Time Limit",
  "편안하게 문제를 풀어보세요.": "Answer at your own pace.",
  "별은 지급되지 않아요.": "No stars are awarded.",
  "문제당 15초": "15 Seconds per Question",
  "문제당 10초": "10 Seconds per Question",
  "제한 시간 안에 정답을 선택하세요.": "Choose the correct answer before time runs out.",
  "점수에 따라 최대 별 3개!": "Earn up to 3 stars based on your score!",
  "남은 시간": "Time Remaining",
  "알맞은 정답을 선택하세요.": "Choose the correct answer.",
  "퀴즈 완료!": "Quiz Complete!",
  "이번 학습 결과를 확인해 보세요.": "Check your learning results.",
  "이번 도전에서 획득한 별": "Stars Earned in This Challenge",
  "다른 모드 선택하기": "Choose Another Mode",
  "학습 지도로 돌아가기": "Back to Learning Map",
  "틀린 단어를 다시 확인하고 발음을 들어보세요.": "Review incorrect words and listen to their pronunciation.",
  "틀린 단어 다시 풀기 →": "Retry Incorrect Words →",
  "준비 중인 레슨이에요": "Lesson Coming Soon",
  "아직 이 레슨의 학습 자료가 등록되지 않았어요.": "Learning materials are not available for this lesson yet.",
  "곧 만나요!": "See You Soon!",
  "새로운 단어와 퀴즈가 준비되면": "When new words and quizzes are ready,",
  "이곳에서 학습할 수 있어요.": "you can study them here.",
  "레슨을 찾을 수 없어요": "Lesson Not Found",
  "아직 이 레슨의 단어 자료가 등록되지 않았어요.": "Vocabulary is not available for this lesson yet.",
  "올바른 레슨 번호를 선택해 주세요.": "Please select a valid lesson number.",
  "음성을 지원하지 않는 브라우저예요.": "This browser does not support speech playback.",
  "발음 재생 중...": "Playing pronunciation...",
  "발음을 재생할 수 없어요.": "Unable to play pronunciation.",
  "카드를 눌러 다시 한자만 보기": "Tap to show only the characters again",
  "다음 →": "Next →",
  "학습 기록 저장 중…": "Saving learning record…",
  "학습 기록을 저장했습니다. / Learning record saved.": "Learning record saved.",
  "학습 기록 저장 실패. 로그인 및 연결을 확인하세요. / Record not saved.": "Record not saved. Check your login and connection.",
  "완벽해요! 별 3개를 획득했어요! 🌟": "Perfect! You earned 3 stars! 🌟",
  "정말 잘했어요! 별 2개를 획득했어요!": "Great job! You earned 2 stars!",
  "잘했어요! 별 1개를 획득했어요!": "Well done! You earned 1 star!",
  "조금만 더 연습하면 별을 획득할 수 있어요!": "Keep practicing to earn stars!",
  "도전 모드 완료!": "Challenge Complete!",
  "연습 모드 완료!": "Practice Complete!",
  "이번 도전의 결과를 확인해 보세요.": "Check your challenge results.",
  "연습을 마쳤어요! 도전 모드에서 별을 획득해 보세요.": "Practice complete! Try Challenge Mode to earn stars.",
  "다시 연습하기 →": "Practice Again →",
  "오답 복습 모드": "Incorrect Answer Review",
  "아직 잠겨 있는 레슨이에요 🔒": "This lesson is still locked 🔒",
  "각 구역의 레슨 5개를 완료하면 다음 구역이 열립니다.": "Complete all 5 lessons in an area to unlock the next area.",
  "구역 선택으로 돌아가기": "Back to Area Selection",
  "완료 · 다시 학습 가능": "Completed · Study Again",
  "완료": "Completed",
  "잠금": "Locked",
  "잠김": "Locked",
  "준비 중": "Coming Soon",
  "학습 시작": "Start Learning",
  "구역 완료!": "Area Complete!",
  "HSK 1급의 모든 구역을 완료했어요!": "You completed all HSK Level 1 areas!",
  "축하해요! 다음 구역이 잠금 해제되었어요.": "Congratulations! The next area is unlocked.",
  "다음 구역으로 이동하기 →": "Go to Next Area →",
  "다음 구역 잠금 해제": "Unlock Next Area",
  "HSK 1급 최종 목표": "HSK Level 1 Final Goal",
  "5개 레슨을 모두 완료하면 HSK 1급 학습 여정이 완성됩니다.": "Complete all 5 lessons to finish your HSK Level 1 journey.",
  "HSK 1급": "HSK Level 1",
  "HSK 2급": "HSK Level 2",
  "성장 마을": "Growing Village",
  "15개 레슨에서 단어를 익히고 게임으로 복습하세요.": "Learn vocabulary and practice with games across 15 lessons.",
  "평가는 준비 중이며, 별은 평가가 열린 후 획득할 수 있어요.": "Assessment is coming soon. Stars will be available when assessments open.",
  "모든 구역에서 원하는 레슨을 학습할 수 있어요.": "Choose any lesson in any area.",
  "학습 기록은 로그인한 계정에 급수별로 저장됩니다.": "Learning records are saved to your account separately for each HSK level.",
  "단어 학습과 게임을 자유롭게 이용하세요. 평가는 준비 중입니다.": "Explore vocabulary and games freely. Assessments are coming soon.",
  "다음 구역 학습": "Study the next area",
  "다음 구역도 지금 학습할 수 있어요.": "You can study the next area now.",
  "15개 레슨을 복습하며 HSK 2급 어휘를 익혀보세요.": "Review all 15 lessons to learn HSK Level 2 vocabulary.",
  "HSK 2급의 모든 구역을 완료했어요!": "You completed all HSK Level 2 areas!",
  "HSK 2급 최종 목표": "HSK Level 2 Final Goal",
  "5개 레슨을 모두 완료하면 HSK 2급 학습 여정이 완성됩니다.": "Complete all 5 lessons to finish your HSK Level 2 journey.",
  "학생 초대 수락": "Accept Student Invitation",
  "로그인": "Log In",
  "관리자 페이지": "Admin Dashboard"
});
  DICT["학습 기록을 저장했습니다."] = "Learning record saved.";
  DICT["학습 기록 저장 실패. 로그인 및 연결을 확인하세요."] = "Record not saved. Check your login and connection.";
  Object.assign(DICT, {
    "HSK 3급": "HSK Level 3",
    "도약 마을": "Leap Village",
    "각 구역의 레슨 6개를 완료하면 다음 구역이 열립니다.": "Complete all 6 lessons in an area to unlock the next area.",
    "HSK 3급의 모든 구역을 완료했어요!": "You completed all HSK Level 3 areas!",
    "HSK 3급 최종 목표": "HSK Level 3 Final Goal",
    "6개 레슨을 모두 완료하면 HSK 3급 학습 여정이 완성됩니다.": "Complete all 6 lessons to finish your HSK Level 3 journey."
  });
  let language = localStorage.getItem(KEY) === "en" ? "en" : "ko";
  const original = new WeakMap();
  function translateText(text) {
    if (language !== "en") return text;
    let out = text;
    const exact = text.trim().replace(/\s+/g, " ");
    if (DICT[exact]) return text.replace(text.trim(), DICT[exact]);
    out = out.replace(/제(\d+)과 단어 (\d+)개를 모두 살펴봤어요\./g, 'You studied all $2 words in Lesson $1.')
      .replace(/제(\d+)과에서 별을 1개 이상 획득하면 열려요\./g, 'Earn at least one star in Lesson $1 to unlock.')
      .replace(/이 구역에서 (\d+)개 레슨을 더 완료하면 다음 구역으로 나아갈 수 있어요\./g, 'Complete $1 more lessons in this area to unlock the next area.')
      .replace(/(\d+)구역의 (\d+)개 레슨을 완료하면 열립니다\./g, 'Complete all $2 lessons in Area $1 to unlock.')
      .replace(/(\d+)구역 입장하기/g, 'Enter Area $1')
      .replace(/(\d+)개 단어를 처음부터 다시 학습/g, 'Study $1 words again')
      .replace(/(\d+)\s*\/\s*(\d+)문제 정답/g, '$1 / $2 correct')
      .replace(/(\d+) \/ (\d+) 레슨/g, '$1 / $2 lessons')
      .replace(/제(\d+)과 단어 학습/g, 'Lesson $1 Vocabulary')
      .replace(/제(\d+)과/g, 'Lesson $1')
      .replace(/(\d+)개 단어/g, '$1 words')
      .replace(/(\d+)개/g, '$1');
    const normalized = out.trim().replace(/\s+/g, ' ');
    if (DICT[normalized]) return out.replace(out.trim(), DICT[normalized]);
    Object.keys(DICT).sort((a,b) => b.length-a.length).forEach(k => { out = out.split(k).join(DICT[k]); });
    return out;
  }
  function updateNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (!node.parentElement || node.parentElement.closest('script,style,textarea,option,[data-i18n-ignore]')) return;
      const current = node.nodeValue;
      const prior = original.get(node);
      if (prior !== undefined && current === translateText(prior)) {
        node.nodeValue = translateText(prior); return;
      }
      if (prior !== undefined && current === prior) { node.nodeValue = translateText(prior); return; }
      original.set(node, current); node.nodeValue = translateText(current);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || node.matches('script,style,textarea,[data-i18n-ignore]')) return;
    for (const child of node.childNodes) updateNode(child);
    for (const attr of ['aria-label','title','placeholder']) {
      if (node.hasAttribute(attr)) {
        const base = node.getAttribute('data-i18n-original-' + attr) || node.getAttribute(attr);
        node.setAttribute('data-i18n-original-' + attr, base);
        node.setAttribute(attr, translateText(base));
      }
    }
  }
  let updating = false;
  function apply() {
    if (updating || !document.body) return;
    updating = true;
    updateNode(document.body);
    document.documentElement.lang = language;
    document.title = translateText(document.title);
    const select = document.getElementById('minssemLanguage');
    if (select) select.value = language;
    updating = false;
  }
  function setLanguage(next) {
    const active = ['quiz','wm','lq','cb'].some(p => {const e=document.getElementById(p+'Play');return e&&!e.hidden&&!e.closest('section[hidden]');});
    if(active && !confirm(language==='en'?'Changing language restarts the current game. Continue?':'언어를 변경하면 현재 게임이 초기화됩니다. 계속할까요?')) {const select=document.getElementById('minssemLanguage');if(select)select.value=language;return;}
    language = next === 'en' ? 'en' : 'ko';
    localStorage.setItem(KEY, language);
    // Re-render page to refresh word meanings and quiz options consistently.
    location.reload();
  }
  function init() {
    const bar = document.querySelector('.topbar');
    if (bar && !document.getElementById('minssemLanguage')) {
      const select = document.createElement('select');
      select.id = 'minssemLanguage'; select.setAttribute('aria-label','Language / 언어');
      select.innerHTML = '<option value="ko">한국어</option><option value="en">English</option>';
      select.value = language; select.addEventListener('change', e => setLanguage(e.target.value));
      bar.insertBefore(select,bar.lastElementChild);
    }
    // Keep the language control and navigation together with a real layout gap.
    if (bar && !bar.querySelector('.topbar-actions')) {
      const select = bar.querySelector('#minssemLanguage');
      const navigation = bar.querySelector('.top-link,.exit');
      if (select && navigation) {
        const actions = document.createElement('div'); actions.className = 'topbar-actions';
        bar.append(actions); actions.append(select,navigation);
      }
    }
    apply();
    const observer = new MutationObserver(() => {
      observer.disconnect(); apply(); observer.observe(document.body,{childList:true,subtree:true,characterData:true});
    });
    observer.observe(document.body,{childList:true,subtree:true,characterData:true});
  }
  window.MinssemI18n = {getLanguage:()=>language,setLanguage,translate:translateText,apply};
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
