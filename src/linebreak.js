// 안내문장 줄내림: 글자는 하나도 바꾸지 않고, 줄이 갈리는 자리만 정한다 (한국어 화면에서만)
//  1) 붙어 다녀야 할 말 사이의 빈칸을 줄이 안 갈리는 빈칸(U+00A0)으로: '할 수 있어요', '물어볼 것', '시작할 때', '카메라 없이', '입단 전 질문',
//     '이 기기', '첫 팀', '빨간 퍽', 게임과 화면 이름, 짧은 괄호, '1분 × 3'
//  2) 짧은 안내(220자 이하)는 문장마다 <span class="snt"> 로 감싼다 (CSS 에서 inline-block). 다음 문장이 앞 줄 끝에서 시작해
//     잘리지 않고, 안 들어가면 새 줄에서 시작한다. 끝에 붙은 긴 괄호는 통째로 다음 줄로 간다.
//     칼럼 본문처럼 긴 글은 문장이 이어 흐르는 게 자연스러워 1) 만 한다.
// 쓰는 곳: 안내 페이지(src/page.js), 게임 화면(src/main.js). 게임 화면은 다른 언어로 바꾸기 직전에 되돌린다 (undoLineBreaks:
// 번역 사전이 원문 그대로를 열쇠로 찾으므로). 원문에는 U+00A0 을 쓰지 않는다 (되돌릴 때 모두 보통 빈칸으로 바꾼다)

const NB = '\u00a0'; // 줄이 안 갈리는 빈칸 (글자 그대로 넣으면 눈에 안 보여 이스케이프로)
// 손대지 않는 곳: 입력 칸, 그림, 코드, 화면 읽기 전용 글, 그리고 게임이 매 순간 다시 쓰는 글(머리줄, 상태 칩, 고르기 안내)
const SKIP = [
  'script', 'style', 'noscript', 'textarea', 'input', 'select', 'option', 'svg', 'canvas', 'code', 'pre', '[contenteditable]', '[data-ugc]',
  '.h-sr', '.sr-only', '.hud', '.status', '#test-hint', '#sep-live', '#choice-hint', '.choice-track', '.h-try-hud',
].join(', ');
// 문장 단위로 감싸지 않는 곳: 긴 글(칼럼 본문)과 단추 이름
const NO_SENTENCE = 'article.column p, article.column li, article.column blockquote, article.column dd, button, summary, label, .btn';

const DEP = '전|후|중|없이|수|것|것을|것과|것이|것은|것도|것만|때|때는|때도|때만|때마다|줄|듯|만큼|뿐|동안|이상|이하|정도|씩|대로';
const reDep = new RegExp(`(\\S) (?=(?:${DEP})(?:[\\s.,!?)\\]’”:]|$))`, 'g');
const reSu = /수 (?=(?:있|없))/g;
const DET = '전|후|이|그|저|첫|한|두|세|네|새|각|매|약|총|단|더|잘|꼭|안|못|만|또|좀|다른|같은|모든|이번|다음|지난|어느|아무|몇';
const reDet = new RegExp(`(^|[\\s(\\u00a0])(${DET}) (?=[^\\s(])`, 'g');
const NAMES = /(자유 연습|반응 타겟|퀵 핸즈|퍽 피하기|8자 드리블|퍽 대기|바닥 맞추기|퍽 등록|스틱 등록|퍽과 스틱 등록|내 정보|사용 가이드|이번 달 챌린지|나중에 하기|게임 고르기|카메라 없이 체험하기|기록 남기기)/g;
const ADJ = /(^|[\s(])(빨간|파란|노란|하얀|검은|작은|큰|넓은|좁은|짧은|긴|먼|가까운|흰|밝은|어두운|새로운) (?=[^\s(]{1,4}(?:[\s.,!?)]|$))/g;

/** 붙어 다녀야 할 말 사이의 빈칸만 U+00A0 으로 (글자 수와 내용은 그대로) */
export function glue(s) {
  let t = s.replace(reDep, `$1${NB}`).replace(reSu, `수${NB}`).replace(/ × /g, `${NB}×${NB}`);
  t = t.replace(NAMES, (m) => m.replace(/ /g, NB)).replace(ADJ, `$1$2${NB}`);
  t = t.replace(/\(([^()]{1,13})\)/g, (m) => m.replace(/ /g, NB)); // 짧은 괄호는 한 덩어리
  t = t.replace(/‘[^‘’]{1,16}’/g, (m) => m.replace(/ /g, NB)); // 작은따옴표로 부른 단추와 화면 이름도 한 덩어리 ('지금 영상으로 자동 맞추기')
  t = t.replace(/([’”]) (?=[^\s]{1,3}(?:[\s.,!?)]|$))/g, `$1${NB}`).replace(/(가운데|아래|위|옆|왼쪽|오른쪽|화면의|설정의) (?=[‘“])/g, `$1${NB}`);
  t = t.replace(/(,\s)([^,.()\n]{1,9}?)(?=[,.)]|$)/g, (m, a, b) => a + b.replace(/ /g, NB)); // 쉼표로 나열한 짧은 항목
  for (let i = 0; i < 2; i++) t = t.replace(reDet, `$1$2${NB}`);
  return t;
}

const isKo = () => document.documentElement.lang === 'ko';
const INLINE = new Set(['inline', 'inline-block', 'inline-flex', 'contents']);
const BLOCKISH = new Set(['block', 'list-item', 'inline-block', 'table-cell', 'flow-root', '-webkit-box', 'none']);
const END = /[.!?。！？]["’”)」]?$/;

/** root 안의 글에 1) 을 하고, 글을 품은 블록 요소들을 돌려준다 */
function textBlocks(root, display) {
  const set = new Set();
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const p = n.parentElement;
    if (!p || p.closest(SKIP)) continue;
    const g = glue(n.nodeValue);
    if (g !== n.nodeValue) n.nodeValue = g;
    let e = p;
    while (e && e !== document.body && display(e) === 'inline') e = e.parentElement;
    if (e && e !== document.body) set.add(e);
  }
  return set;
}

/** 2) 짧은 안내를 문장마다 .snt 로 감싼다 */
function sentences(el, display) {
  if (el.querySelector(':scope > button, :scope > .go, :scope > .btn')) return; // 단추가 나란히 있는 줄은 글이 아니다
  if (el.closest(SKIP) || el.matches(NO_SENTENCE) || el.closest('.snt')) return;
  if (!BLOCKISH.has(display(el)) || el.querySelector(':scope > .snt')) return;
  const a = el.closest('a');
  if (a && getComputedStyle(a).textDecorationLine.includes('underline')) return; // 밑줄 링크 글은 그대로 (밑줄이 끊겨 보이지 않게)
  const text = el.textContent.trim();
  if (text.length < 8 || text.length > 220) return;
  for (const c of el.children) if (!INLINE.has(display(c)) && c.tagName !== 'BR') return;
  const groups = [];
  let cur = [];
  const close = (sep) => { if (cur.length) groups.push(cur); cur = []; if (sep) groups.push(sep); };
  for (const node of [...el.childNodes]) {
    if (node.nodeType === 3) {
      const s = node.nodeValue;
      let last = 0;
      const re = /[.!?]["’”)]?(?=\s)|[。！？]["’”)」]?/g;
      for (let m = re.exec(s); m; m = re.exec(s)) {
        const end = m.index + m[0].length;
        cur.push(document.createTextNode(s.slice(last, end)));
        const ws = /^\s*/.exec(s.slice(end))[0];
        close(ws);
        last = end + ws.length;
      }
      let rest = s.slice(last);
      const pm = /\s(\([^()]{14,90}\)[.!?]?)\s*$/.exec(rest); // 끝에 붙은 긴 괄호는 따로 (통째로 다음 줄로)
      if (pm && node === el.lastChild) {
        cur.push(document.createTextNode(rest.slice(0, pm.index)));
        close(' ');
        cur.push(document.createTextNode(pm[1]));
        rest = '';
      }
      if (rest) cur.push(document.createTextNode(rest));
    } else {
      cur.push(node);
      if (node.nodeType === 1 && END.test(node.textContent.trim())) close(' ');
    }
  }
  close();
  // 끝에 혼자 남는 짧은 링크(자세히 등)는 앞 문장에 붙여 함께 다닌다
  const filled = (g) => Array.isArray(g) && g.some((n) => n.textContent.trim());
  const idx = groups.map((g, i) => (filled(g) ? i : -1)).filter((i) => i >= 0);
  if (idx.length >= 2) {
    const li = idx[idx.length - 1], pi = idx[idx.length - 2], lg = groups[li];
    if (lg.length === 1 && lg[0].nodeType === 1 && lg[0].textContent.trim().length <= 6) {
      groups[pi].push(document.createTextNode(' '), lg[0]);
      groups.splice(pi + 1, li - pi);
    }
  }
  if (groups.filter(filled).length < 2) return;
  const frag = document.createDocumentFragment();
  for (const g of groups) {
    if (typeof g === 'string') { if (g) frag.append(document.createTextNode(g)); continue; }
    if (!filled(g)) { frag.append(...g); continue; }
    const sp = document.createElement('span');
    sp.className = 'snt';
    sp.append(...g);
    frag.append(sp);
  }
  el.replaceChildren(frag);
}

let observer = null, waiting = false;
/** 이 사이트의 CSS 를 다 읽었나 (다 읽히기 전에는 link.sheet 가 없다) */
const styled = () => document.readyState === 'complete' || [...document.querySelectorAll('link[rel="stylesheet"]')].every((l) => l.sheet);
const pending = new Set();
let timer = 0;

function run(root) {
  if (!isKo()) return;
  const cache = new Map();
  const display = (e) => { let d = cache.get(e); if (d === undefined) { d = getComputedStyle(e).display; cache.set(e, d); } return d; };
  for (const el of textBlocks(root, display)) sentences(el, display);
  observer?.takeRecords(); // 방금 우리가 바꾼 것은 다시 보지 않는다
}

/** 지금 페이지에 줄내림을 하고, 이후 바뀌는 글도 따라간다 (한국어 화면에서만 움직인다) */
export function initLineBreaks() {
  if (typeof document === 'undefined' || observer) return;
  if (window.__puckNoLineBreak) return; // 앱 테스트(test/run.mjs)는 글자를 그대로 비교하므로 끈다. 줄내림 자체는 그 안의 따로 된 시험에서
  // 아이폰은 모듈 코드가 CSS 보다 먼저 돌 때가 있다: 그때는 단추 줄(.act)도 보통 글로 보여 단추 둘을 문장처럼 묶어 버렸다 (2026-12-23)
  if (!styled()) { if (!waiting) { waiting = true; addEventListener('load', () => { waiting = false; initLineBreaks(); }, { once: true }); } return; }
  run(document.body);
  observer = new MutationObserver((recs) => {
    if (!isKo()) return;
    for (const r of recs) {
      const n = r.type === 'characterData' ? r.target.parentElement : r.target;
      if (n?.isConnected && !n.closest(SKIP)) pending.add(n);
    }
    if (!pending.size || timer) return; // 바뀐 뒤 120ms 안에 한 번 (계속 바뀌는 글이 있어도 미뤄지기만 하지 않게)
    timer = setTimeout(() => {
      timer = 0;
      const list = [...pending];
      pending.clear();
      for (const el of list) if (el.isConnected) run(el);
    }, 120);
  });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true });
}

/** 원래 글로 되돌린다: .snt 를 풀고 U+00A0 을 보통 빈칸으로 (다른 언어로 바꾸기 직전에) */
export function undoLineBreaks(root = document.body) {
  clearTimeout(timer);
  timer = 0;
  pending.clear();
  const parents = new Set();
  for (const sp of [...root.querySelectorAll('.snt')]) { parents.add(sp.parentNode); sp.replaceWith(...sp.childNodes); }
  for (const p of parents) p.normalize();
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) if (n.nodeValue.includes(NB)) n.nodeValue = n.nodeValue.replaceAll(NB, ' ');
  observer?.takeRecords();
}
