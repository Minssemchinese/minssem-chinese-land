어휘 데이터

어휘마다 실행용 JavaScript와 검토용 JSON이 있습니다. 두 파일은 같은 어휘를 담으며, 과 또는 단원 번호별로 title과 words를 제공합니다.

자료                            단원 수   항목 수
hsk1-vocabulary                 15        327
hsk2-vocabulary                 15        214
hsk3-vocabulary                 18        491
hsk79-vocabulary                35      5,170
hsk79-expressions               15        430

7–9급 어휘와 성어·표현은 별도 자료입니다. 학습 기록 화면의 단어 수 데이터는 사이트 루트의 mypage-counts-<course>.json에서 읽습니다. course 값은 hsk1, hsk2, hsk3, hsk79, hsk79expr입니다.

주요 필드

- hanzi, pinyin: 중국어 표기와 병음
- ko, en: 화면에 표시하는 한국어·영어 뜻
- koOriginal, enOriginal: 뜻의 이전 검토본이나 원문을 보존한 값
- id: 급수와 단원 내 항목 식별자
- usageNoteEn: 보존된 영어 용법 설명
- partOfSpeech, properNoun, source, provenance: 품사, 고유명사 여부, 출처 및 데이터의 유래

확인되지 않은 출처나 품사는 추정해 채우지 않습니다. 7–9급 어휘의 한국어·영어 뜻은 시험대강에 수록된 어휘를 바탕으로 별도 작성·검토한 풀이입니다. 학습 화면의 여러 뜻과 의미 구별에 필요한 괄호 설명은 보존합니다.
