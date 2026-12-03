어휘 데이터 공통 구조

HSK1·HSK2·HSK3는 동일한 파일 구성과 같은 데이터 구조를 사용합니다.

실행용: hsk1-vocabulary.js / hsk2-vocabulary.js / hsk3-vocabulary.js
검토용: hsk1-vocabulary.json / hsk2-vocabulary.json / hsk3-vocabulary.json
단어 수: 사이트 최상위의 mypage-counts-hsk1.json / mypage-counts-hsk2.json / mypage-counts-hsk3.json

각 급수의 JS와 JSON에 들어 있는 데이터는 같습니다.
JS는 window.MinssemHSK1Vocabulary / window.MinssemHSK2Vocabulary / window.MinssemHSK3Vocabulary로 제공됩니다.
과 번호 → title, words 순서이며, 모든 words 항목은 아래 필드를 같은 순서로 갖습니다.

hanzi: 중국어
pinyin: 병음
en: 학습 화면에 표시하는 영어 뜻. enOriginal의 문구를 생략 없이 유지합니다.
ko: 영어 뜻에 대응하는 한국어 뜻. 원문의 괄호 설명을 표시할 때 한국어도 대응합니다.
id: 급수·과·수록 순서에 따른 고유 식별자
enOriginal: 교재 또는 기존 데이터의 영어 원문
koOriginal: 최초 작성 또는 구조 통일 전의 한국어 뜻
usageNoteEn: 도감용으로 별도 보존한 영어 용법 설명. 없으면 빈 문자열.
usageNoteKo: 해당 한국어 설명. 없으면 빈 문자열.
partOfSpeech: 확인한 품사. 확인하지 않은 경우 null.
properNoun: 고유명사 여부. 확인하지 않은 경우 null.
source: file / pdfPage / section. 확인하지 않은 각 값은 null.
provenance: existing-site-data 또는 supplied-textbook

내용의 의미와 개수를 동일하게 만드는 것은 아닙니다.
HSK1 기존 15과 327개 / HSK2 교재 15과 214개 / HSK3 교재 18과 491개를 각각 유지합니다.
HSK1 출처 페이지·품사·고유명사 표시는 기존 데이터에 없었으므로 임의로 채우지 않았습니다.
HSK2·HSK3에서 확인된 교재 출처와 품사 정보는 유지합니다.
HSK3는 일반 어휘 483개와 고유명사 8개입니다.
HSK3 과별 개수: 27,28,26,27,27,27,27,28,28,28,28,27,28,27,26,26,27,29.

뜻 표시 원칙
- 교재의 여러 뜻을 임의로 합치거나 일부만 표시하지 않습니다.
- 의미 구별에 필요한 괄호와 문법 어휘 설명도 표시합니다.
- 이번 수정에서는 영문을 요약하지 않고 보존된 영어 원문 전체를 표시합니다.
- 괄호 설명은 보조 줄로, 핵심 뜻은 별도 강조로 구분하되 모두 보이게 합니다.
- 긴 문장은 글자 크기·줄 간격·행 배치를 조절합니다. 말줄임·더보기로 숨기지 않습니다.
- 의미 표시만 바뀌며 게임 정답 비교에는 동일한 원문 문자열을 사용합니다.

HSK 7–9급 추가 (2026-12-03)
실행용 hsk79-vocabulary.js / 검토용 hsk79-vocabulary.json
전역 이름 window.MinssemHSK79Vocabulary, 같은 과번호 → title/words 및 words 필드 구조 사용.
35개 주제 단원, 총5170개. 430개 성어·4글자 표현은 제외한 별도 자료입니다.
단어 수: 최상위 mypage-counts-hsk79.json. 현재 나의학습현황 연결은 아직 하지 않았습니다.
중국어·병음·품사·페이지는 제공된 시험대강 자료를 기준으로 하며 영한 뜻은 별도 작성·검토한 풀이입니다. enOriginal/koOriginal은 이번 변환 전 검토본의 뜻을 보존하며 공식 교재 번역을 뜻하지 않습니다.
provenance=supplied-syllabus-reviewed-glosses. properNoun은 개별 확인하지 않아 null. 품사는 원문 중국어 표기 유지.
원문 번호와 사전 근거 등 상세 검수 이력은 별도 원본 35단원 JSON에 보존합니다. 화면은 단원 제목과 어휘수를 실행용 데이터에서 읽습니다. 단어학습·퀴즈·기록저장은 연결했고 정식 평가는 준비 중입니다.

성어·표현 영역: hsk79-expressions.js / hsk79-expressions.json, window.MinssemHSK79ExpressionsVocabulary. 동일 words 구조/15단원430개/기본어휘5170과 중복없음. 내부기록코스 hsk79expr, 권한은 hsk79에 포함. mypage-counts-hsk79expr.json 참조.
