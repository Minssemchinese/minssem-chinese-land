/* Administrator question bank. Bank records and audio stay in memory. */
(() => {
'use strict';

const $ = id => document.getElementById(id);
const client = window.MinssemBackend.client;
const engine = window.MinssemLessonTest;
const mobile = matchMedia('(max-width: 900px)');
const courseNames = ['hsk1', 'hsk2', 'hsk3', 'hsk4', 'hsk5', 'hsk6', 'hsk79'];
const filters = ['course', 'lesson', 'type', 'slot', 'publication'];
const storageKey = 'minssem-admin-bank-navigation-v1';
const defaults = { view: 'dashboard', query: '', course: '', lesson: '', type: '', slot: '', publication: '',
  sort: '', size: 50, page: 1, scroll: 0, detail: '' };
let state = { ...defaults };
let lang = localStorage.getItem('minssem-language') === 'en' ? 'en' : 'ko';
let catalog = [], rows = null, byKey = new Map(), results = [], pageRows = [];
let selected = new Set(), owner = null, generation = 0, checking = false, lastCheck = 0;
let reauthorize = false;
let loading = false, notice = 'checking', opener = null, pendingScroll = 0;

const tr = (ko, en) => lang === 'en' ? en : ko;
const lessonLabel = n => tr(n + '과', 'Lesson ' + n);
const courseLabel = course => course === 'hsk79expr' ? tr('HSK 7–9 · 표현', 'HSK 7–9 · Expressions')
  : 'HSK ' + (course === 'hsk79' ? '7–9' : course.replace(/^hsk/, ''));
const publication = bank => bank.published ? tr('학생 공개', 'Open to students') : tr('관리자 전용', 'Admin only');
const count = n => tr(n + '문항', n + (n === 1 ? ' question' : ' questions'));
const typeLabel = (type, bank) => bank?.typeLabels?.[type]?.[lang] || engine.types[type]?.[lang] || type;
const lessonTitle = bank => window.minssemLessonName?.(bank.course, bank.lesson, lang) || bank.title;
const localized = (q, key) => q[key + (lang === 'en' ? 'En' : 'Ko')] || '';
const bankKey = (course, lesson) => course + '/' + lesson;
const rowKey = (course, lesson, id) => bankKey(course, lesson) + '/' + id;
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}
function button(text, action, cls) {
  const node = el('button', cls, text);
  node.type = 'button';
  node.onclick = action;
  return node;
}
function options(id, pairs, value) {
  const node = $(id);
  node.replaceChildren(...pairs.map(([key, text]) => new Option(text, key)));
  if (pairs.some(([key]) => String(key) === String(value))) node.value = value;
  return node.value;
}
const markChinese = root => window.MinssemAdminQuestionPreview.markChinese(root);
function saveState() {
  if (!owner) return;
  try {
    // Persist only the administrator's controls, typed search, and selected detail ID.
    sessionStorage.setItem(storageKey, JSON.stringify({ owner, ...state, scroll: window.scrollY }));
  } catch { /* Private browsing can disable storage. */ }
}
function restoreState() {
  state = { ...defaults };
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
    if (saved?.owner === owner) {
      for (const [key, value] of Object.entries(defaults)) {
        if (typeof saved[key] === typeof value) state[key] = saved[key];
      }
      state.size = [25, 50, 100].includes(state.size) ? state.size : 50;
      state.query = state.query.slice(0, 160);
    } else if (saved) sessionStorage.removeItem(storageKey);
  } catch { /* Invalid stored controls fall back to defaults. */ }
  const params = new URLSearchParams(location.search);
  const course = params.get('course'), lesson = params.get('lesson');
  if (catalog.some(bank => bank.course === course && String(bank.lesson) === lesson)) {
    if (state.course !== course || state.lesson !== lesson || state.view !== 'list') {
      state = { ...defaults, view: 'list', course, lesson, size: state.size };
    }
    const url = new URL(location.href);
    url.searchParams.delete('course');
    url.searchParams.delete('lesson');
    history.replaceState(null, '', url);
  }
  pendingScroll = Math.max(0, state.scroll);
}

function labels() {
  document.documentElement.lang = lang;
  document.title = tr('문제은행', 'Question bank') + ' | 민쌤중국어';
  $('language').value = lang;
  for (const [id, ko, en] of [
    ['title','문제은행','Question bank'], ['back','← 학생 관리','← Student management'],
    ['intro','급수별 시험 현황과 전체 문항을 검토합니다.','Review assessment coverage and browse all questions.'],
    ['publishBank','게시 및 버전 관리','Publishing and versions'],
    ['newBankQuestion','신규 문항 등록','Add a question'], ['qualityRules','출제 규칙 관리','Selection rules'],
    ['qualitySimulation','시험지 시뮬레이션','Test simulation'], ['bankQuality','문항 검수','Question review'], ['reviewList','선택 문항 검수','Review selected questions'],
    ['bankExchange','일괄 등록·내보내기','Import and export'], ['exportList','목록 내보내기','Export this list'],
    ['draftWorkspace','문항 편집·휴지통','Drafts and trash'], ['dashboardTab','대시보드','Dashboard'], ['questionsTab','전체 문제 관리','All questions'],
    ['dashboardTitle','문제은행 현황','Bank overview'], ['bankTitle','전체 문제 관리','All questions'],
    ['searchLabel','문항 검색','Find a question'], ['courseLabel','급수','HSK level'], ['lessonLabel','과','Lesson'],
    ['typeLabel','문제 유형','Question type'], ['slotLabel','슬롯','Slot'], ['publicationLabel','은행 공개 상태','Bank visibility'],
    ['operationLabel','문항 출제 상태','Item availability'], ['reviewLabel','검수 상태','Review status'],
    ['sortLabel','정렬','Sort by'], ['resetFilters','필터 초기화','Reset filters'],
    ['selectPageLabel','이 페이지 선택','Select this page'], ['clearSelection','전체 선택 해제','Clear selection'],
    ['pageSizeLabel','페이지당','Per page'], ['previousPage','이전','Previous'], ['nextPage','다음','Next'],
    ['closeDetail','닫기','Close'], ['empty','조건에 맞는 문항이 없습니다.','No questions match these filters.'],
    ['retry','다시 시도','Retry'],
    ['previewNote','별도 관리자 응시 · 시작하면 시험 세션이 생성됩니다.','Separate administrator test. Starting it creates a session.'],
  ]) $(id).textContent = tr(ko, en);
  $('search').placeholder = tr('ID, 한자, 병음, 한영 문구', 'ID, Chinese, pinyin, Korean or English');
  $('bankNav').setAttribute('aria-label', tr('문제은행 메뉴', 'Question bank sections'));
  $('pagination').setAttribute('aria-label', tr('문항 페이지', 'Question pages'));
  $('pageJump').setAttribute('aria-label', tr('페이지 이동', 'Jump to page'));
}
function renderNotice() {
  const messages = {
    checking: tr('관리자 권한을 확인하는 중…', 'Checking administrator access…'),
    denied: tr('이 화면은 관리자 계정으로 이용할 수 있습니다.', 'This page requires an administrator account.'),
    error: tr('연결을 확인한 후 다시 시도해 주세요.', 'Check your connection and try again.'),
  };
  $('status').textContent = messages[notice] || '';
  $('retry').hidden = notice !== 'error';
}
function statusError(error) {
  return /ADMIN_REQUIRED|AUTH_REQUIRED|ACCESS_DENIED|JWT expired|PGRST301/i.test(error?.message || '') ||
    [401, 403].includes(error?.status);
}
function stopAudio() {
  window.MinssemAdminQuestionPreview.stop();
}
function closeDetail(restoreFocus = true, forget = true) {
  stopAudio();
  if (forget) state.detail = '';
  if ($('detail').open) $('detail').close();
  $('detailBody').replaceChildren();
  $('detailTitle').textContent = '';
  document.querySelector('.qb-layout').classList.remove('has-detail');
  $('questions').querySelectorAll('[aria-expanded="true"]').forEach(node => {
    node.setAttribute('aria-expanded', 'false');
    node.closest('.qb-row').classList.remove('is-open');
  });
  if (restoreFocus) {
    const target = opener?.isConnected ? opener : $('bankTitle');
    target.focus({ preventScroll: true });
  }
  opener = null;
}
function clearPrivate(dropState) {
  generation++;
  closeDetail(false, false);
  catalog = [];
  rows = null;
  byKey.clear();
  selected.clear();
  results = pageRows = [];
  loading = false;
  $('library').hidden = true;
  for (const id of ['questions', 'levels', 'metrics', 'lesson', 'type', 'slot', 'course', 'pageJump']) {
    $(id).replaceChildren();
  }
  $('search').value = '';
  for (const id of ['listStatus', 'selectionCount', 'tryExam']) $(id).textContent = '';
  $('tryExam').removeAttribute('href');
  if (dropState) {
    owner = null;
    state = { ...defaults };
    pendingScroll = 0;
    try { sessionStorage.removeItem(storageKey); } catch { /* Storage unavailable. */ }
  }
}
async function readBank(args) {
  const response = await client.rpc('admin_lesson_test_bank', args);
  if (response.error) {
    throw Object.assign(new Error(response.error.message), { status: response.status || response.error.status });
  }
  return response.data;
}
async function authorize() {
  if (checking) {
    reauthorize = true;
    return;
  }
  checking = true;
  let ticket = generation;
  try {
    const user = await window.MinssemAuth.getUser();
    if (ticket !== generation) return;
    if (!user.data?.user) {
      if (user.error && !statusError(user.error) && !/session/i.test(user.error.name || '')) throw user.error;
      throw Error('AUTH_REQUIRED');
    }
    const id = user.data.user.id;
    if (owner && owner !== id) {
      clearPrivate(true);
      ticket = generation;
    }
    const data = await readBank({});
    if (ticket !== generation) return;
    const prior = owner;
    const changed = JSON.stringify(catalog) !== JSON.stringify(data.banks);
    if (prior && changed) saveState();
    owner = id;
    catalog = data.banks;
    lastCheck = Date.now();
    notice = '';
    renderNotice();
    $('library').hidden = false;
    if (!prior || changed) {
      generation++;
      loading = false;
      rows = null;
      byKey.clear();
      restoreState();
      renderDashboard();
      setView(state.view, false);
    }
  } catch (error) {
    if (ticket !== generation) return;
    const denied = statusError(error);
    if (!denied) saveState();
    clearPrivate(denied);
    // The account may remain signed in, but a retry must restore the authorized view.
    owner = null;
    notice = denied ? 'denied' : 'error';
    renderNotice();
  } finally {
    checking = false;
    if (reauthorize) {
      reauthorize = false;
      if (!document.hidden) void authorize();
    }
  }
}

function renderDashboard() {
  const total = catalog.reduce((sum, bank) => sum + bank.bankSize, 0);
  const open = catalog.filter(bank => bank.published);
  const openTotal = open.reduce((sum, bank) => sum + bank.bankSize, 0);
  const levels = new Set(catalog.map(bank => bank.course));
  $('metrics').replaceChildren(...[
    [tr('전체 문항','Total questions'),total], [tr('등록 급수','Registered levels'),levels.size],
    [tr('등록 은행','Banks'),catalog.length], [tr('학생 공개 은행','Student-accessible banks'),open.length,count(openTotal)],
    [tr('관리자 전용 은행','Admin-only banks'),catalog.length-open.length,count(total-openTotal)],
  ].map(([title, number, sub]) => {
    const item = el('div');
    item.append(el('dt','',title), el('dd','',number));
    if (sub) item.append(el('small','',sub));
    return item;
  }));
  $('levels').replaceChildren();
  const listed = [...new Set([...courseNames, ...levels])];
  for (const course of listed) {
    const banks = catalog.filter(bank => bank.course === course);
    const section = el('section','qb-level'), top = el('div','qb-level-top'), heading = el('h3','',courseLabel(course));
    top.append(heading);
    if (!banks.length) {
      top.append(el('small','',tr('미등록','No bank registered')));
    } else {
      const n = banks.reduce((sum, bank) => sum + bank.bankSize, 0);
      const jump = button(count(n) + ' →', () => openBank(course));
      jump.setAttribute('aria-label', courseLabel(course) + ' · ' + count(n));
      top.append(jump);
    }
    section.append(top);
    if (banks.length) {
      const list = el('ul');
      for (const bank of banks) {
        const row = el('li','qb-lesson');
        row.append(button(lessonLabel(bank.lesson) + ' · ' + lessonTitle(bank), () => openBank(course, bank.lesson)),
          el('small','',count(bank.bankSize) + ' · ' + publication(bank)));
        list.append(row);
      }
      section.append(list);
    }
    $('levels').append(section);
  }
  markChinese($('levels'));
}
function openBank(course, lesson) {
  state = { ...defaults, view: 'list', size: state.size, course, lesson: lesson ? String(lesson) : '' };
  pendingScroll = 0;
  setView('list', true);
}
function setView(view, focus) {
  const list = view === 'list';
  if (!list) closeDetail(false);
  state.view = list ? 'list' : 'dashboard';
  $('dashboard').hidden = list;
  $('bankView').hidden = !list;
  for (const [id, current] of [['dashboardTab', !list], ['questionsTab', list]]) {
    if (current) $(id).setAttribute('aria-current', 'page');
    else $(id).removeAttribute('aria-current');
  }
  if (list) {
    drawList();
    if (rows === null && !loading) void loadQuestions();
  }
  if (focus) $(list ? 'bankTitle' : 'dashboardTitle').focus({ preventScroll: true });
  saveState();
}
function normalized(value) {
  return value.normalize('NFKC').toLocaleLowerCase().normalize('NFD').replace(/u\u0308/g, 'v')
    .replace(/\p{M}/gu, '').replace(/u:/g, 'v').replace(/\s+/g, ' ').trim();
}
function searchText(q) {
  const keys = ['id','prompt','passage','dialogue','promptKo','promptEn','contextKo','contextEn','pinyin',
    'promptPinyin','optionPinyin','optionsPinyin','targetWord','targetPinyin','lessonTarget','options','optionsKo',
    'optionsEn','audioText','audioDialogue'];
  return normalized(keys.flatMap(key => {
    const value = q[key];
    if (typeof value === 'string') return [value];
    if (Array.isArray(value)) return value.map(item => typeof item === 'string' ? item : item?.text || '');
    return [];
  }).join(' '));
}
function bankRows(item, bank) {
  const linked = new Map(bank.questions.map(question => [question.id, []]));
  for (const rule of bank.similarityRules || []) {
    const ids = (rule.questionIds || []).filter(id => linked.has(id));
    for (const id of ids) linked.get(id).push({ kind: 'group', ids: ids.filter(other => other !== id), max: rule.max, reason: rule.reason });
  }
  for (const match of engine.exposureConflicts(bank.questions, bank)) {
    linked.get(match.target)?.push({ kind: 'source', ids: [match.source], reason: match.reason, pattern: match.pattern });
    linked.get(match.source)?.push({ kind: 'target', ids: [match.target], reason: match.reason, pattern: match.pattern });
  }
  for (const rule of bank.answerExposureRules || []) {
    for (const id of rule.targetIds || []) {
      const target = linked.get(id);
      if (!target) continue;
      for (const pattern of rule.patterns || []) {
        if (!target.some(match => match.kind === 'source' && match.pattern === pattern)) {
          target.push({ kind: 'source', ids: [], reason: rule.reason, pattern });
        }
      }
    }
  }
  return bank.questions.map(q => {
    const rules = linked.get(q.id) || [];
    return { key: rowKey(item.course,item.lesson,q.id), item, bank, q, rules, search: searchText(q),
      relatedCount: new Set(rules.flatMap(rule => rule.ids)).size };
  });
}
async function loadQuestions() {
  loading = true;
  const ticket = generation;
  const all = [];
  try {
    // The existing read RPC includes audio; use a small parallel batch and keep it in memory.
    for (let i = 0; i < catalog.length; i += 3) {
      const group = await Promise.all(catalog.slice(i,i+3).map(async item => {
        const data = await readBank({ p_course: item.course, p_lesson: item.lesson });
        if (ticket !== generation) return [];
        if (data.published !== item.published || data.bank.questions.length !== item.bankSize) throw Error('BANK_CHANGED');
        return bankRows(item, data.bank);
      }));
      if (ticket !== generation) return;
      all.push(...group.flat());
    }
    rows = all;
    byKey = new Map(rows.map(row => [row.key,row]));
  } catch (error) {
    if (ticket !== generation) return;
    const denied = statusError(error);
    if (!denied) saveState();
    clearPrivate(denied);
    owner = null;
    notice = denied ? 'denied' : 'error';
    renderNotice();
    return;
  }
  if (ticket !== generation) return;
  loading = false;
  if (state.view !== 'list') return;
  drawList();
  const savedDetail = byKey.get(state.detail);
  if (savedDetail) showDetail(savedDetail, false);
  if (pendingScroll) {
    window.scrollTo(0, pendingScroll);
    pendingScroll = 0;
  }
}
function fillFilters() {
  const all = tr('전체','All');
  state.course = options('course', [['',all],...Array.from(new Set(catalog.map(x=>x.course))).map(x=>[x,courseLabel(x)])], state.course);
  const banks = catalog.filter(x => !state.course || x.course === state.course);
  state.lesson = options('lesson', [['',all],...Array.from(new Set(banks.map(x=>x.lesson))).sort((a,b)=>a-b).map(n=>[n,lessonLabel(n)])], state.lesson);
  const scoped = (rows || []).filter(x => !state.course || x.item.course === state.course);
  const types = Array.from(new Set(scoped.map(x=>x.q.type))).map(x=>[x,typeLabel(x)]);
  state.type = rows ? options('type',[['',all],...types],state.type) : state.type;
  const slots = Array.from(new Set(scoped.map(x=>x.q.slot).filter(Number.isInteger))).sort((a,b)=>a-b);
  state.slot = rows ? options('slot',[['',all],...slots.map(n=>[n,n])],state.slot) : state.slot;
  $('type').disabled = $('slot').disabled = rows === null;
  state.publication = options('publication', [['',all],['open',publication({published:true})],['admin',publication({published:false})]],state.publication);
  options('operation',[['',tr('문항별 상태 미지원','No item-level status')]],'');
  options('review',[['',tr('미설정','Not set')]],'');
  state.sort = options('sort',[['',tr('급수 → 과 → 슬롯 → ID','Level → lesson → slot → ID')],
    ['course',tr('급수','Level')],['lesson',tr('과','Lesson')],['slot',tr('슬롯','Slot')],['id',tr('문항 ID','Question ID')],
    ['type',tr('문제 유형','Question type')]],state.sort);
  $('search').value = state.query;
  $('pageSize').value = state.size;
  const bank = catalog.find(x => state.course === x.course && Number(state.lesson) === x.lesson);
  $('tryExam').hidden = $('previewNote').hidden = !bank;
  if (bank) {
    $('tryExam').href = 'lesson-test.html?' + new URLSearchParams({course:bank.course,lesson:bank.lesson,preview:'1'});
    $('tryExam').textContent = tr('관리자 시험 응시 ↗','Take administrator test ↗');
  }
}
function compare(a, b) {
  const by = {
    course: () => collator.compare(a.item.course,b.item.course),
    lesson: () => a.item.lesson-b.item.lesson,
    slot: () => (a.q.slot ?? Infinity)-(b.q.slot ?? Infinity),
    id: () => collator.compare(a.q.id,b.q.id),
    type: () => collator.compare(typeLabel(a.q.type,a.bank),typeLabel(b.q.type,b.bank)),
  };
  return (by[state.sort]?.() || 0) || by.course() || by.lesson() || by.slot() || by.id();
}
function drawList() {
  fillFilters();
  const query = normalized(state.query);
  results = (rows || []).filter(({item,q,search}) => (!state.course || item.course === state.course)
    && (!state.lesson || item.lesson === Number(state.lesson)) && (!state.type || q.type === state.type)
    && (!state.slot || q.slot === Number(state.slot)) && (!state.publication || item.published === (state.publication === 'open'))
    && (!query || search.includes(query) || (query.includes('u') && search.includes(query.replace(/u/g,'v'))))).sort(compare);
  const pages = Math.max(1, Math.ceil(results.length/state.size));
  if (rows !== null) state.page = Math.min(pages,Math.max(1,Math.floor(state.page)));
  pageRows = results.slice((state.page-1)*state.size,state.page*state.size);
  $('listStatus').textContent = rows === null
    ? tr('전체 문제은행을 불러오는 중…','Loading all question banks…')
    : tr('검색 결과 '+count(results.length)+' / 전체 '+count(rows.length), count(results.length)+' found · '+count(rows.length)+' total');
  $('empty').hidden = rows === null || results.length > 0;
  $('previousPage').disabled = state.page <= 1;
  $('nextPage').disabled = state.page >= pages;
  $('pageJump').disabled = rows === null;
  options('pageJump',Array.from({length:pages},(_,i)=>[i+1,(i+1)+' / '+pages]),state.page);
  $('questions').replaceChildren(...pageRows.map(row => {
    const q = row.q, card = el('article','qb-row');
    const identity = el('label'), check = el('input');
    check.type = 'checkbox';
    check.checked = selected.has(row.key);
    check.setAttribute('aria-label',tr('문항 선택 ','Select question ')+q.id);
    check.onchange = () => {
      if (check.checked) selected.add(row.key);
      else selected.delete(row.key);
      selectionStatus();
    };
    identity.append(check);
    const show = button('', () => showDetail(row,true,show),'qb-row-open');
    show.dataset.key = row.key;
    show.setAttribute('aria-controls','detail');
    show.setAttribute('aria-expanded',String(row.key === state.detail));
    if (row.key === state.detail) card.classList.add('is-open');
    show.append(el('strong','',q.id),el('small','',[courseLabel(row.item.course),lessonLabel(row.item.lesson),typeLabel(q.type,row.bank),
      tr('슬롯 ','Slot ')+(q.slot ?? '—')].join(' · ')),
      el('span','qb-row-copy',localized(q,'prompt') || q.prompt || q.passage || q.dialogue?.join(' ') || '—'));
    const meta = el('div','qb-row-state');
    meta.append(el('small','',publication(row.item)),el('small','',tr('출제 상태 없음 · 검수 미설정','No item status · Review unset')),
      el('small','',tr('충돌 관계 ','Related conflicts ')+row.relatedCount+' · '+tr('수정일 —','Modified —')));
    card.append(identity,show,meta);
    return card;
  }));
  markChinese($('questions'));
  selectionStatus();
}
function selectionStatus() {
  const pageCount = pageRows.filter(row => selected.has(row.key)).length;
  const hidden = selected.size - results.filter(row => selected.has(row.key)).length;
  $('selectPage').checked = pageCount > 0 && pageCount === pageRows.length;
  $('selectPage').indeterminate = pageCount > 0 && pageCount < pageRows.length;
  $('selectPage').disabled = !pageRows.length;
  $('selectionCount').textContent = tr(selected.size+'개 선택',selected.size+' selected') +
    (hidden ? tr(' · 필터 밖 '+hidden+'개',' · '+hidden+' outside filters') : '');
  $('clearSelection').disabled = !selected.size;
  $('exportList').disabled = !results.length && !selected.size;
  $('reviewList').disabled = !selected.size;
}

function field(list, label, value) {
  const row = el('div');
  row.append(el('dt','',label),el('dd','',value || '—'));
  list.append(row);
}
function renderDetail(row) {
  stopAudio();
  $('detailTitle').textContent = row.q.id;
  const meta = el('dl','qb-detail-meta');
  field(meta,tr('급수·과','Level and lesson'),courseLabel(row.item.course)+' · '+lessonLabel(row.item.lesson));
  field(meta,tr('유형·슬롯','Type and slot'),typeLabel(row.q.type,row.bank)+' · '+(row.q.slot ?? '—'));
  field(meta,tr('은행 공개 상태','Bank visibility'),publication(row.item));
  field(meta,tr('문항 출제·검수 상태','Item availability and review'),tr('미제공 · 미설정','Unavailable · Not set'));
  if (row.q.skillTag) field(meta,'skillTag',row.q.skillTag);
  if (row.q.lessonTarget) field(meta,'lessonTarget',row.q.lessonTarget);
  if (row.q.pinyin) field(meta,tr('병음','Pinyin'),row.q.pinyin);
  field(meta,tr('문항 버전','Item version'),tr('미제공','Unavailable'));
  const revision = row.bank.revision || row.bank.version;
  if (revision) field(meta,tr('은행 버전','Bank revision'),String(revision));
  const body = $('detailBody');
  const edit = el('a','qb-edit-link',tr('작업 초안 편집','Edit working draft'));
  edit.href = 'admin-question-editor.html?' + new URLSearchParams({course:row.item.course,lesson:row.item.lesson,id:row.q.id});
  body.replaceChildren(edit,meta,window.MinssemAdminQuestionPreview.render(row.q,lang),el('h4','',tr('출제 규칙·충돌 관계','Selection rules and related conflicts')));
  const list = el('ul','qb-rule-list');
  for (const rule of row.rules) {
    const line = el('li');
    const label = rule.kind === 'group' ? tr('유사 묶음 · 최대 '+rule.max,'Similarity group · Max '+rule.max)
      : rule.kind === 'source' ? tr('정답 단서를 제공하는 문항','Source of an answer clue') : tr('정답 단서가 노출되는 문항','Question whose answer is exposed');
    line.append(el('strong','',label));
    if (rule.reason || rule.pattern) line.append(el('p','',[rule.reason,rule.pattern].filter(Boolean).join(' · ')));
    for (const id of rule.ids) {
      const related = byKey.get(rowKey(row.item.course,row.item.lesson,id));
      if (related) line.append(button(id,() => showDetail(related,true),'qb-rule-link'));
    }
    list.append(line);
  }
  body.append(row.rules.length ? list : el('p','',tr('등록된 관련 규칙이 없습니다.','No related rules are registered.')));
  markChinese(body);
}
function showDetail(row, focus, trigger) {
  if (!owner || state.view !== 'list') return;
  if (trigger) opener = trigger;
  state.detail = row.key;
  for (const element of $('questions').querySelectorAll('.qb-row-open')) {
    const current = element.dataset.key === row.key;
    element.setAttribute('aria-expanded',String(current));
    element.closest('.qb-row').classList.toggle('is-open',current);
  }
  const panel = $('detail');
  document.querySelector('.qb-layout').classList.add('has-detail');
  renderDetail(row);
  if (!panel.open) {
    if (mobile.matches) panel.showModal();
    else panel.show();
  }
  panel.scrollTop = 0;
  if (focus || mobile.matches) $('detailTitle').focus({preventScroll:true});
  saveState();
}

$('dashboardTab').onclick = () => setView('dashboard',true);
$('questionsTab').onclick = () => setView('list',true);
$('retry').onclick = () => { notice = 'checking'; renderNotice(); void authorize(); };
$('search').oninput = event => {
  const input = event.currentTarget;
  const start = input.selectionStart, end = input.selectionEnd;
  state.query = input.value;
  state.page = 1;
  drawList();
  if (start !== null) input.setSelectionRange(start,end);
  saveState();
};
for (const key of [...filters,'sort']) {
  $(key).onchange = event => {
    state[key] = event.currentTarget.value;
    if (key === 'course') state.lesson = state.type = state.slot = '';
    state.page = 1;
    drawList();
    saveState();
  };
}
$('resetFilters').onclick = () => {
  for (const key of [...filters,'query','sort']) state[key] = '';
  state.page = 1;
  drawList();
  saveState();
};
function movePage(page) {
  state.page = page;
  drawList();
  saveState();
}
$('previousPage').onclick = () => movePage(state.page-1);
$('nextPage').onclick = () => movePage(state.page+1);
$('pageJump').onchange = event => movePage(Number(event.currentTarget.value));
$('pageSize').onchange = event => {
  state.size = Number(event.currentTarget.value);
  movePage(1);
};
$('selectPage').onchange = event => {
  const checked = event.currentTarget.checked;
  for (const row of pageRows) {
    if (checked) selected.add(row.key);
    else selected.delete(row.key);
  }
  $('questions').querySelectorAll('input[type=checkbox]').forEach(el => { el.checked = checked; });
  selectionStatus();
};
$('clearSelection').onclick = () => {
  selected.clear();
  $('questions').querySelectorAll('input[type=checkbox]').forEach(el => { el.checked = false; });
  selectionStatus();
};
$('closeDetail').onclick = () => { closeDetail(); saveState(); };
$('detail').addEventListener('cancel', event => {
  event.preventDefault();
  closeDetail();
  saveState();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && $('detail').open && !mobile.matches) {
    closeDetail();
    saveState();
  }
});
mobile.addEventListener('change', () => {
  const row = byKey.get(state.detail);
  if (!row || !$('detail').open) return;
  $('detail').close();
  showDetail(row,true);
});
$('language').onchange = () => {
  lang = $('language').value;
  localStorage.setItem('minssem-language',lang);
  labels();
  renderNotice();
  if (!owner) return;
  renderDashboard();
  if (state.view === 'list') drawList();
  const row = byKey.get(state.detail);
  if (row && $('detail').open) renderDetail(row);
};
$('exportList').onclick = () => {
  if (!owner) return;
  const referral = { owner, selected: [...selected], filtered: results.map(row => row.key), scope: selected.size ? 'selected' : 'filtered' };
  try { sessionStorage.setItem('minssem-admin-exchange-selection', JSON.stringify(referral)); } catch { /* Storage unavailable. */ }
  location.href = 'admin-question-exchange.html';
};
$('reviewList').onclick = () => {
  if (!owner || !selected.size) return;
  const byBank = Object.create(null);
  for (const key of selected) {
    const row = byKey.get(key);
    if (!row) continue;
    const bank = bankKey(row.item.course,row.item.lesson);
    (byBank[bank] ||= []).push(row.q.id);
  }
  const first = Object.keys(byBank)[0];
  if (!first) return;
  try { sessionStorage.setItem('minssem-quality-selection',JSON.stringify({owner,bank:first,byBank})); } catch { /* Storage unavailable. */ }
  location.href = 'admin-question-quality.html?bank='+encodeURIComponent(first);
};
let scrollSave;
window.addEventListener('scroll', () => {
  clearTimeout(scrollSave);
  scrollSave = setTimeout(saveState,120);
},{passive:true});
window.addEventListener('pagehide', () => {
  clearTimeout(scrollSave);
  saveState();
  clearPrivate(false);
  owner = null;
});
window.addEventListener('pageshow', event => {
  if (event.persisted) void authorize();
});
function recheck() {
  if (!document.hidden && owner && Date.now()-lastCheck > 5000) void authorize();
}
window.addEventListener('focus',recheck);
document.addEventListener('visibilitychange',recheck);
setInterval(recheck,30000);
client.auth.onAuthStateChange((event,session) => {
  if (event === 'SIGNED_OUT') reauthorize = false;
  if (event === 'SIGNED_OUT' || (event === 'SIGNED_IN' && owner && session?.user?.id && owner !== session.user.id)) {
    clearPrivate(true);
    notice = 'denied';
    renderNotice();
    if (event === 'SIGNED_IN') setTimeout(() => void authorize(),0);
  }
});
labels();
renderNotice();
void authorize();
})();
