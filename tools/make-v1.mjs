// 새 게임 화면(1차 완성 시안 13개)을 /play/ 안에서 쓰는 꼴로 옮긴다 (2026-12-19).
// 원본: 퍽 드리블 디자인 보관/2026-12-화면-예시안/ (12/20 본 폴더 docs 에서 옮김) <이름>-v1-2026-12-18/ (index.html, app.js, game.js, look.js, intro.js, assets)
// 결과: play/v1/<이름>/ — 게임 화면만 남긴 index.html, 실제 게임이 퍽 자리와 시작, 끝을 넘겨주는 run.js
// three.js 는 CDN 대신 src/vendor/three (사이트 보안 규칙이 바깥 스크립트를 막아서)
// 쓰는 법: node tools/make-v1.mjs ["H:/내 드라이브/퍽 드리블 디자인 보관/2026-12-화면-예시안"]
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { V1_SCALE } from '../src/game.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = process.argv[2] || 'H:/내 드라이브/퍽 드리블 디자인 보관/2026-12-화면-예시안';
// 이름 -> 판 하나(또는 한 단계)의 시간을 담은 변수 (없으면 this.dur 를 바로 바꾼다)
const GAMES = {
  arcade: null, coinrun: null, quickhands: 'SET_SEC', shuttle: 'DUR', widths: 'STAGE', n2w: 'DUR', wide: 'STAGE',
  reaction: 'DUR', signal: 'DUR', choice: 'DUR', fig8: 'DUR', fig8v: 'DUR', shape: 'DUR',
};
const THREE = "'../../../src/vendor/three/three.module.js'";
const fixImports = (s) => s
  .replace(/from 'three'/g, `from ${THREE}`)
  .replace(/from 'three\/addons\/[a-z]+\/([A-Za-z]+\.js)'/g, "from '../../../src/vendor/three/addons/$1'");

/** <div class="stage" ...> 부터 짝이 맞는 </div> 까지 */
function stageHtml(html) {
  const at = html.indexOf('<div class="stage"');
  if (at < 0) throw new Error('stage 없음');
  const re = /<\/?div\b[^>]*>/g; re.lastIndex = at;
  let depth = 0, m;
  while ((m = re.exec(html))) {
    depth += m[0][1] === '/' ? -1 : 1;
    if (!depth) return html.slice(at, m.index + m[0].length);
  }
  throw new Error('stage 끝 없음');
}

const EMBED_CSS = `
/* 안내 카드는 늘 위쪽, 얼음판 안에 (2026-12-19 운영자: 판 테두리에 걸쳐 있어 자리가 애매했다) */
html #stage .intro,html #stage .intro.top{top:19.5%;bottom:auto}
@container (max-width:640px){html #stage .intro,html #stage .intro.top{top:17%;font-size:13.5px;flex-direction:column;gap:.5em;padding:.8em .9em;width:90%}html #stage .intro .dm{width:9em}html #stage .intro .dm~.ix .ic{display:flex}html #stage .intro .ix{flex:none}}
/* 카드가 가운데 원을 덮지 않게: 글자를 조금 줄이고 글 칸을 넓혀 줄 수를 줄인다 (노트북 크기에서 카드 아래가 원에 닿았다) */
@container (min-width:641px){html #stage .intro{font-size:clamp(11px,1.42cqw,22px)}html #stage .intro .ix{flex-basis:39em}}
/* 불꽃 때 연속 칸의 x2 는 숫자 옆에 나란히 (칸 오른쪽에 떠 있어 숫자와 겹치던 것, 2026-12-19) */
#stage .sb.cast .combo .x2{position:static;transform:none;flex:none}
/* 점수, 시간 칸: 글자만큼 늘어난다 (4:49, 1230 이 칸 밖으로 넘치지 않게) */
#stage .sb.cast>.sc,#stage .sb.cast>.tm{width:auto!important;min-width:6.8em;white-space:nowrap}
#stage .sb.cast>.combo,#stage .sb.cast>.lap{width:auto!important;min-width:4.4em;white-space:nowrap} /* 연속 100 넘어도 칸 안에 */
/* /play/ 안에 들어갈 때 (make-v1.mjs): 화면 가득, 시안 설명과 시안 결과 카드는 숨김 (결과는 실제 게임 결과 창) */
/* 경기장 조명과 가장자리 어둠은 화면 전체에 (2026-12-19): 판(16:9) 안에만 깔려 있어 더 넓은 화면에서 양옆에 이음매가 보였다 */
html,body{height:100%;margin:0;overflow:hidden;background:#040a17}
body{background:radial-gradient(ellipse 70% 75% at 50% 52%,#1a3358 0%,#0e2140 42%,#07122a 75%,#040a17 100%) #040a17}
body::before{content:"";position:fixed;inset:0;pointer-events:none;background:radial-gradient(ellipse 80% 85% at 50% 55%,rgba(4,10,23,0) 60%,rgba(4,10,23,.45) 100%)}
html #stage{background:none;overflow:visible}
html #stage .fog{left:-50vw;right:-50vw} /* 위쪽 어둠도 화면 끝까지 */
html #stage .vig{display:none}
.wrap{position:relative}
.wrap{max-width:none;padding:0;height:100%;display:flex;align-items:center;justify-content:center}
.stage{width:min(100vw,calc(100vh * 16 / 9));max-height:100vh;border-radius:0;box-shadow:none;cursor:none}
html:not(.demo) #end{display:none!important}
html[data-orient=portrait] .stage{width:100vw;height:100vh;max-height:none;aspect-ratio:auto} /* 세로 판 (2026-12-20): 16:9 상자 대신 화면 전체, 판 맞춤은 look.js place 가 가로 폭에 */
/* 세로 위쪽 (예시 3 '별까지 얼마나', 2026-12-23): --hz 는 판 먼 끝의 높이(%). 그 위 빈 곳에 이름과 시간, 큰 점수, 별 막대 */
.goal,.sb.cast .pu{display:none}
html[data-orient=portrait] #stage canvas{-webkit-mask-image:linear-gradient(transparent var(--rt),#000 calc(var(--rt) + 56px));mask-image:linear-gradient(transparent var(--rt),#000 calc(var(--rt) + 56px))}
html[data-orient=portrait] #stage .fog,html[data-orient=portrait] #stage .hzl{display:none}
html[data-orient=portrait] #stage .sb.cast{top:14px;left:3%;right:3%;font-size:clamp(10.5px,calc(var(--rt) * .036),17px)}
html[data-orient=portrait] #stage .sb.cast>.nm{position:static;transform:none;order:-1;width:auto;min-width:0;max-width:none;height:3.4em;padding:0 1em!important;border-bottom:1px solid rgba(255,255,255,.14)}
html[data-orient=portrait] #stage .sb.cast>.nm span{font-size:1.5em}
html[data-orient=portrait] #stage .sb.cast .dots{display:none}
html[data-orient=portrait] #stage .sb.cast>.tm{height:3.4em}
html[data-orient=portrait] #stage .sb.cast>.sc{position:absolute;left:0;right:0;justify-self:stretch;top:calc(var(--rt) * .24 - 14px);width:auto!important;min-width:0!important;height:auto;padding:0!important;justify-content:center;align-items:baseline;gap:.12em;background:none;border:0;box-shadow:none;overflow:visible;font-size:min(26cqw,calc(var(--rt) * .4))}
html[data-orient=portrait] #stage .sb.cast>.sc small{display:none}
html[data-orient=portrait] #stage .sb.cast>.sc b{font-size:1em;line-height:1}
html[data-orient=portrait] #stage .sb.cast .pu{display:inline;font:800 .18em/1 "Noto Sans KR",sans-serif;color:#fff}
html[data-orient=portrait] .goal{display:block;position:absolute;left:9%;right:9%;top:calc(var(--rt) * .75);pointer-events:none;text-align:center;color:#fff;font:800 clamp(15px,calc(var(--rt) * .055),26px)/1.2 "Noto Sans KR",sans-serif}
.goal .gb{position:relative;height:clamp(12px,calc(var(--rt) * .05),24px);border-radius:99px;background:#0a1830;border:2px solid #3a5f94}
.goal .gb i{position:absolute;left:0;top:0;bottom:0;border-radius:99px;background:#1666c5;transition:width .25s ease-out}
.goal svg{position:absolute;top:50%;width:clamp(28px,calc(var(--rt) * .105),50px);transform:translate(-50%,-54%);fill:#0a1830;stroke:#8fa6c4;stroke-width:1.8;stroke-linejoin:round}
.goal svg.on{fill:var(--yellow);stroke:var(--yellow)}
.goal p{margin:clamp(9px,calc(var(--rt) * .045),20px) 0 0}
.goal b{color:var(--yellow)}
/* 시작 전에는 그 자리에 할 일 안내 카드만 */
html[data-orient=portrait] #stage[data-phase=ready] .goal,html[data-orient=portrait] #stage[data-phase=ready] .sb.cast>.sc{visibility:hidden}
html[data-orient=portrait] #stage .intro,html[data-orient=portrait] #stage .intro.top{top:calc(14px + clamp(10.5px,calc(var(--rt) * .036),17px) * 3.4 + 12px)}
html[data-orient=portrait] #stage .intro{font-size:clamp(13.5px,calc(var(--rt) * .042),20px)}
@container (min-width:641px){html[data-orient=portrait] #stage .intro .ix{flex-basis:26em}}
html[data-orient=portrait] #stage .count{top:calc(var(--rt) + (100% - var(--rt)) * .42)}
html[data-orient=portrait] #stage .up{top:calc(var(--rt) + (100% - var(--rt)) * .4)}
@media(prefers-reduced-motion:reduce){.goal .gb i{transition:none}}

html.demo .stage{cursor:crosshair}
/* 홈 체험 상자(?demo=1): 누르기 전에는 멈춘 첫 화면 위에 막과 가운데 '체험하기' 단추 (2026-12-21 운영자: 카드를 골라도 저절로 시작하지 않게) */
.dgate{position:absolute;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;background:rgba(7,18,42,.42);cursor:pointer}
.dplay{display:inline-flex;align-items:center;gap:12px;min-height:56px;padding:0 28px 0 11px;border:0;border-radius:999px;background:#fff;color:#0B1B33;font:800 19px/1 "Noto Sans KR",system-ui,sans-serif;box-shadow:0 12px 32px rgba(0,0,0,.45);cursor:pointer}
.dplay i{position:relative;flex:none;width:36px;height:36px;border-radius:50%;background:#1666C5}
.dplay i::after{content:"";position:absolute;left:14px;top:11px;border-style:solid;border-width:7px 0 7px 11px;border-color:transparent transparent transparent #fff}
.dplay:hover{background:#EAF2FC}
.dplay:focus-visible{outline:3px solid #fff;outline-offset:3px}
.dgate{flex-direction:column;gap:12px;touch-action:pan-y}
/* 단추와 안내는 아래쪽에: 가운데면 작은 상자(휴대폰)와 큰 화면에서 게임 설명 카드를 덮었다 (2026-12-22 사이트 시험) */
.dgate{justify-content:flex-end;padding-bottom:max(10px,7vh)}
.dgate p{margin:0;font:600 14px/1.3 "Noto Sans KR",system-ui,sans-serif;color:#fff;text-shadow:0 1px 6px rgba(0,0,0,.6)}
/* 체험 상자는 작아서 규칙 상자를 작게 (크게 키운 것은 진짜 게임 화면만, 2026-12-22) */
@container (min-width:641px){html.demo #stage .intro{font-size:clamp(9.5px,1.14cqw,15px)!important}}
@container (max-width:640px){html.demo #stage .intro,html.demo #stage .intro.top{top:21%!important;font-size:9.5px!important;flex-direction:row!important;gap:.6em!important;width:94%!important;padding:.55em .7em .6em!important}html.demo #stage .intro .dm{width:6.6em!important}html.demo #stage .intro .dm~.ix .ic{display:none!important}html.demo #stage .intro .ix{flex:1 1 0!important}}
html[data-auto] #stage .intro .is{display:none}
html.demo #stage .intro .is{display:none} /* 체험에서는 시작 원에 두는 단계를 건너뛴다 */
/* 좁은 화면(체험 상자, 휴대폰)에서도 게임 이름은 점수, 남은 시간과 같은 줄 가운데에 (2026-12-21 운영자: 점수 줄 아래로 내려가 얼음판 위끝에 걸쳐 애매했다) */
/* 영어, 일본어 게임 이름이 길면 이름 칸이 글자만큼 늘어난다 (2026-12-22: リアクションターゲット 가 칸 밖으로 잘렸다) */
@container (min-width:641px){html:not([lang=ko]) #stage .sb.cast>.nm{width:auto;min-width:13em}}
@container (max-width:640px){html #stage .sb.cast>.nm{top:0;height:3em;width:auto;max-width:44%;padding:0 .8em!important}}@container (max-width:480px){html.demo #stage .sb.cast>.nm{display:none}}
`;

// 세로 화면 (2026-12-23 운영자가 예시 3 '별까지 얼마나'를 고름): 레일은 가로와 같은 길이로 두고, 위 빈 곳에 큰 점수와 다음 별까지 막대.
// 자리는 판의 먼 끝 높이(--hz, look.js place)에 맞춰 커지고 작아진다. 전에는 레일을 화면 위까지 늘렸다 (farTall, fillRail)
const GOAL_RUN = {
  arcade: [
    ["  view.jumbo(game.score * SHOW_K, tm, game.level);", "  view.jumbo(game.score * SHOW_K, tm, game.level);\n  goalBar();"],
    ["const introTick = ", `// 세로 화면 위쪽: 큰 점수 아래 별 막대. 별 자리는 판 길이에 맞춘 점수 (끝 = 별 3개)
const goalEl = document.createElement('div');
goalEl.className = 'goal';
goalEl.innerHTML = '<div class="gb"><i></i>' + STARS.map((x) => '<svg viewBox="0 0 24 24" aria-hidden="true" style="left:' + (x / STARS[2]) * 100 + '%"><path d="M12 2l3 6.6 7.2.8-5.4 4.8 1.6 7L12 17.6l-6.4 3.6 1.6-7L1.8 9.4l7.2-.8z"/></svg>').join('') + '</div><p><span></span> <b></b></p>';
$('stage').appendChild(goalEl);
{ const u = document.createElement('i'); u.className = 'pu'; u.textContent = '점'; $('sc').after(u); }
let goalSig = '';
function goalBar() {
  $('stage').dataset.phase = game.phase;
  const s = game.score * SHOW_K, at = STARS.map((x) => Math.ceil((x * game.dur) / 60 - 1e-6)), n = at.filter((x) => s >= x).length;
  const sig = s + ':' + game.dur;
  if (sig === goalSig) return;
  goalSig = sig;
  goalEl.querySelector('.gb i').style.width = Math.max(0, Math.min(100, (s / at[2]) * 100)) + '%';
  goalEl.querySelectorAll('svg').forEach((e, i) => e.classList.toggle('on', i < n));
  goalEl.querySelector('span').textContent = n >= 3 ? '별 3개 달성!' : '다음 별까지';
  goalEl.querySelector('b').textContent = n >= 3 ? '' : at[n] - s + '점';
}

const introTick = `],
  ],
};

// 보이는 점수 배수와 별 기준 (2026-12-22, src/game.js V1_SCALE 과 같은 값): 1분에 보이는 점수 40, 70, 100 이 별 1, 2, 3개. 모든 게임이 같다
const MODE_OF = { arcade: 'arcade', coinrun: 'collect', quickhands: 'quick', shuttle: 'shuttle', widths: 'widths', n2w: 'n2w', wide: 'wide', reaction: 'reaction', signal: 'signal', choice: 'choice', fig8: 'figure8', fig8v: 'figure8v', shape: 'shape' };
const STAR_AT = [40, 70, 100];
const kOf = (name) => { const k = V1_SCALE[MODE_OF[name]]; if (!k) throw new Error(`${name}: V1_SCALE 없음`); return k; };
/** 점수판, 안내 카드, 결과 카드의 숫자를 보이는 점수로. 떠오르는 +1 은 API 의 emit 에서 */
const showScore = (run, name) => {
  const k = kOf(name), must = (a, b) => { if (!run.includes(a)) throw new Error(`${name}: 점수 자리 없음: ${a}`); run = run.split(a).join(b); };
  must("$('sc').textContent = game.score;", "$('sc').textContent = game.score * SHOW_K;");
  must('view.jumbo(game.score,', 'view.jumbo(game.score * SHOW_K,');
  must("$('es').textContent = game.score;", "$('es').textContent = game.score * SHOW_K;");
  // 결과 카드의 '내 최고'와 '별까지 N점 더' (홈 체험 상자에 보인다)
  run = run.replace(/^.*\$\('best'\)\.textContent = game\.score.*$/m, (l) => l.replaceAll('game.score', '(game.score * SHOW_K)')).replace('best = Math.max(best, game.score);', 'best = Math.max(best, game.score * SHOW_K);');
  must('개까지 ${need}${unit} 더!', "개까지 ${need * (k === 'score' ? SHOW_K : 1)}${unit} 더!");
  if (k > 1) run = run.replace(/(\["[a-z0-9]+", ")([+-]?)(\d+)(~(\d+))?(점)?(")/g, (_, a, s, n, r, m, u, z) => a + s + n * k + (r ? '~' + m * k : '') + (u || '') + z);
  return `const SHOW_K = ${k}; // 보이는 점수 = 원점수 x SHOW_K\n` + run;
};

const API = (unit, name) => `
// ---------- /play/ 와 이어 주기 (make-v1.mjs 가 붙임) ----------
import * as G from './game.js';
// 손을 떼도 저절로 움직이지 않는다. 홈 체험 상자(2026-12-21부터)는 준비 화면에서 퍽을 시작 원에 놓아 두는 것만
{ const ap0 = game.autopilot.bind(game); game.autopilot = DEMO ? (dt) => { if (game.phase === 'ready' || game.phase === 'count') ap0(dt); } : () => {}; } // dt 를 빼먹어 퍽 자리가 NaN 이 되고 퍽이 사라졌다 (2026-12-23)
${unit ? `const UNIT0 = G.__unit.get();` : ''}
const D0 = game.dur;
let want = 0;
{
  const reset0 = game.reset.bind(game);
  game.reset = (again) => { reset0(again); ${unit ? '' : 'if (want) game.dur = want;'} };
  // 별: 보이는 점수를 1분으로 바꿔 어느 게임이나 같은 기준 (2026-12-22). 실제 기록이 게임마다 30명쯤 모이면 다시 맞춘다
  game.stars = () => { const s = (game.score * SHOW_K * 60) / game.dur; return ${JSON.stringify(STAR_AT)}.filter((x) => s >= x - 1e-6).length; };
  if (SHOW_K > 1) { const emit0 = game.emit.bind(game); game.emit = (type, x, z, text) => emit0(type, x, z, /^[+-]\\d+$/.test(text) ? text[0] + text.slice(1) * SHOW_K : text); }
}
window.v1 = {
  name: '${name}', game, view, paused: false,
  /** 실제 게임의 바닥 좌표 (u 왼쪽 0 오른쪽 1, v 먼 쪽 0 내 쪽 1) -> 이 판의 좌표 */
  map(u, v) { return [u - 0.5, G.ZONE_TOP + v * (G.HALF - G.ZONE_TOP)]; },
  aim(u, v) { const [x, z] = this.map(u, v); game.aim(x, z, true); game.idle = 0; },
  /** 새 판 준비. sec: ${unit ? '한 단계 길이(초)' : '판 길이(초)'}, 0 이면 시안 길이 */
  ready(sec = 0) {
    want = sec || 0;
    ${unit ? 'G.__unit.set(sec || UNIT0);' : ''}
    game.round = 0; game.reset(); shownEnd = false; delete $('stage').dataset.stage; tagText = '';
    $('hud').querySelectorAll('.pop').forEach((e) => e.remove());
    // 안내 카드의 시간 (시안 글은 45초, 60초): 이번 판 길이로
    // 2026-12-20 점검: 첫 숫자를 바꾸던 탓에 '15초마다 넓어져요'가 '1분마다'가 되었다. 끝의 시간은 판 전체, 단계가 있는 화면(퀵 핸즈, 와이드, 네 가지 폭)은 앞의 시간을 한 단계 길이로
    const fmt = (s) => (s >= 60 && s % 60 === 0 ? (s / 60) + '분' : s + '초');
    const ig = document.querySelector('.ig');
    if (ig) {
      let t = __ko(ig); // 화면 글자가 영어, 일본어로 바뀌어 있어도 원래 한국어로 (src/v1-i18n.js)
      const n = (t.match(/[0-9]+(초|분)/g) || []).length, tail = /[0-9]+(초|분)$/.test(t), u = ${unit ? 'Math.round(G.__unit.get())' : '0'};
      if (tail) t = t.replace(/[0-9]+(초|분)$/, fmt(Math.round(game.dur)));
      if (u && (n > 1 || !tail)) t = t.replace(/[0-9]+(초|분)/, fmt(u));
      ig.textContent = t;
    }
  },
  /** 체험(마우스) 모드: 화면 좌표를 판 좌표로 바로 */
  point(cx, cy) {
    const p = view.pointer(cx, cy); if (!p) return;
    game.aim(p.x, p.z, true);
    // 퍽이 못 가는 먼 쪽을 가리키면 앞뒤는 멈춘 자리, 좌우는 그 자리의 원근으로 다시: 퍽이 손가락 바로 아래에 (2026-12-22 아케이드가 옆으로 최대 61px 벌어졌다)
    if (typeof game.tz === 'number' && game.tz !== p.z) game.aim(p.xAt(game.tz), p.z, true);
    game.idle = 0;
  },
  /** 결과: 점수, 별, 결과 카드의 줄들 */
  result() {
    hud();
    const items = [...document.querySelectorAll('#end li')].map((li) => [__ko(li.firstChild).trim(), __ko(li.querySelector('b')).trim()]); // 결과 줄 이름은 한국어로 넘긴다: 실제 게임 결과 창이 한국어 이름으로 알아보고 자기 사전으로 바꾼다
    // 별 기준: 점수(또는 터치 수)를 0부터 올려 보며 별이 바뀌는 곳 (실제 게임 결과 창의 '다음 별까지'에 씀)
    let targets = null, unit = '점';
    for (const f of ['score', 'touches']) {
      if (typeof game[f] !== 'number') continue;
      const keep = game[f], tg = [];
      for (let lv = 1; lv <= 3; lv++) {
        let found = 0;
        for (let x = 0; x <= 30000; x += x < 300 ? 1 : x < 3000 ? 5 : 25) { game[f] = x; if (game.stars() >= lv) { found = x; break; } }
        tg.push(found);
      }
      game[f] = keep;
      if (tg.every((x) => x > 0)) { targets = tg; unit = f === 'touches' ? '번' : '점'; break; }
    }
    return { score: game.score, stars: game.stars(), items, dur: game.dur, targets, unit };
  },
  /** 화면 방향 (2026-12-20 기반): 'portrait' 이면 <html data-orient="portrait">. 판 맞춤은 view.resize (화면 크기를 보고 place). 세로 전용 모양은 각 화면 CSS 에서 [data-orient=portrait] 로 */
  orient(o) {
    document.documentElement.dataset.orient = o === 'portrait' ? 'portrait' : 'landscape';
    try { view.resize(); } catch { /* 크기 0 이면 다음 resize 에 */ }
  },
  /** 내 퍽 표시 농도 (1 또렷이, 0 안 보임): 실제 게임의 퍽 투명도 설정 (2026-12-20). 재질은 내 퍽 것만 따로 복사해 바꾼다 */
  alpha(a) {
    a = Math.max(0, Math.min(1, Number(a)));
    if (!(a >= 0)) a = 1;
    if (view.meAlpha === a || !view.me) return;
    view.meAlpha = a;
    view.me.traverse((o) => {
      if (!o.material) return;
      const list = () => (Array.isArray(o.material) ? o.material : [o.material]);
      if (!o.userData.ownMat) {
        o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
        o.userData.ownMat = true;
        o.userData.base = list().map((m) => ({ op: m.opacity, tr: m.transparent, dw: m.depthWrite }));
      }
      list().forEach((m, i) => {
        const b = o.userData.base[i] || { op: 1, tr: false, dw: true };
        m.opacity = b.op * a; m.transparent = b.tr || a < 1; m.depthWrite = a < 1 ? false : b.dw; m.needsUpdate = true;
      });
    });
  },
  /** 준비를 마치고 저절로 시작하는 첫 판: '원에 두면 시작' 줄을 감춘다 (2026-12-23) */
  auto(on) { document.documentElement.toggleAttribute('data-auto', !!on); },
  async sound(on) {
    try { if (on && !ac) { ac = new AudioContext(); loadWav(); } if (ac) await ac.resume(); soundOn = !!on && !!ac; } catch { soundOn = false; }
  },
};
// 홈 체험 상자: '체험하기'를 누르기 전에는 준비 화면에 머물고(시작 원에 있어도 넘어가지 않음), 누르면 바로 3, 2, 1.
// 시작 원에 2초 두는 단계는 건너뛴다. '한 번 더'도 바로 3, 2, 1부터. 글자는 홈 언어(?hl=)로 (2026-12-21 운영자, ChatGPT 협의)
if (DEMO) {
  const LABEL = { ko: ['체험하기', '마우스나 손가락으로 움직여요.'], en: ['Try it', 'Move it with your mouse or finger.'], ja: ['体験する', 'マウスや指で動かします。'] };
  const L = LABEL[new URLSearchParams(location.search).get('hl')] || LABEL.ko;
  let gated = true;
  const gate = document.createElement('div');
  gate.className = 'dgate';
  gate.innerHTML = '<button type="button" class="dplay"><i aria-hidden="true"></i>' + L[0] + '</button><p>' + L[1] + '</p>';
  $('stage').appendChild(gate);
  for (const ev of ['pointermove', 'pointerdown']) gate.addEventListener(ev, (e) => e.stopPropagation()); // 막 위에서는 퍽이 따라오지 않게
  const go = () => { if (game.phase === 'ready') { game.phase = 'count'; game.t = 0; game.readyT = 0; game.hold = 0; } };
  const step0 = game.step.bind(game);
  game.step = (dt) => { if (gated) game.hold = 0; step0(dt); };
  const reset1 = game.reset;
  game.reset = (again) => { reset1(again); if (!gated) go(); };
  gate.addEventListener('click', () => {
    gated = false; gate.remove(); go();
    window.parent?.postMessage?.({ v1: 'play' }, location.origin);
  });
}
window.parent?.postMessage?.({ v1: 'ready' }, location.origin);
`;

// 난이도: 쉬움은 목표(박스, 구역, 타겟)가 1.2배 크고 퍽이 0.85배 느리다. 어려움은 0.85배 작고 1.15배 빠르다. 점수 배율은 실제 게임(src/game.js SCORE_LEVEL)
const LEVEL_HEAD = `const LV_NAME = (() => { try { return ['easy', 'normal', 'hard'].find((k) => k === new URLSearchParams(location.search).get('lv')) || 'normal'; } catch { return 'normal'; } })();
export const LV_SIZE = { easy: 1.2, normal: 1, hard: 0.85 }[LV_NAME], LV_SPEED = { easy: 0.85, normal: 1, hard: 1.15 }[LV_NAME];
`;
const T = ['export const TARGET_R = 0.032', 'export const TARGET_R = 0.032 * LV_SIZE'];
const TG = ['export const TARGET_R = 0.032, GATE_R = 0.028,', 'export const TARGET_R = 0.032 * LV_SIZE, GATE_R = 0.028 * LV_SIZE,'];
const LEVEL_EDITS = {
  arcade: [['this.v = 0.26; this.vWant = 0.26;', 'this.v = 0.26 * LV_SPEED; this.vWant = 0.26 * LV_SPEED;']],
  coinrun: [['this.v = 1; this.vWant = 1;', 'this.v = LV_SPEED; this.vWant = LV_SPEED;']],
  quickhands: [['export const BOX = { w: 0.272 * (2 / 3) * 1.3, h: 0.4 * (2 / 3) * 1.3 };', 'export const BOX = { w: 0.272 * (2 / 3) * 1.3 * LV_SIZE, h: 0.4 * (2 / 3) * 1.3 * LV_SIZE };']],
  shuttle: [['export const ZONE = { x: 0.5 - 0.33, w: 0.065, h: 0.6 };', 'export const ZONE = { x: 0.5 - 0.33, w: 0.065 * LV_SIZE, h: 0.6 };']],
  widths: [['export const ZONE = { x: 0.5 - ENDX[0], w: 0.065, h: 0.6 };', 'export const ZONE = { x: 0.5 - ENDX[0], w: 0.065 * LV_SIZE, h: 0.6 };']],
  n2w: [['export const ZONE = { x: 0.2, w: 1 / LANES - GAP, h: BAND };', 'export const ZONE = { x: 0.2, w: (1 / LANES - GAP) * LV_SIZE, h: BAND };']],
  wide: [['export const ZONE = { x: 0.2, w: 1 / LANES - GAP, h: BAND };', 'export const ZONE = { x: 0.2, w: (1 / LANES - GAP) * LV_SIZE, h: BAND };'], ['const END = { x: 0.5 - 0.1375, w: 0.065 };', 'const END = { x: 0.5 - 0.1375, w: 0.065 * LV_SIZE };']],
  reaction: [T], signal: [T],
  choice: [T, [': LOOKSET.normal; }', ': LOOKSET[LV_NAME] || LOOKSET.normal; }']],
  fig8: [TG], fig8v: [TG], shape: [TG],
};

for (const [name, unit] of Object.entries(GAMES)) {
  const from = join(SRC, `${name}-v1-2026-12-18`);
  const to = join(ROOT, 'play', 'v1', name);
  mkdirSync(to, { recursive: true });
  // assets: 한 단계 폴더 (구글 드라이브 경로에서 cpSync 가 node 를 죽여서 파일마다 복사)
  if (existsSync(join(from, 'assets'))) { mkdirSync(join(to, 'assets'), { recursive: true }); for (const f of readdirSync(join(from, 'assets'))) copyFileSync(join(from, 'assets', f), join(to, 'assets', f)); }
  // game.js: 시간 변수를 바꿀 수 있게
  let game = fixImports(readFileSync(join(from, 'game.js'), 'utf8'));
  // 난이도 (2026-12-19): 주소의 ?lv=easy|normal|hard 로 목표 크기와 퍽 속도를 정한다 (바꾸면 화면을 다시 불러온다)
  game = LEVEL_HEAD + game;
  for (const [from_, to_] of LEVEL_EDITS[name] || []) {
    if (!game.includes(from_)) throw new Error(`${name}: 난이도 자리 없음: ${from_}`);
    game = game.split(from_).join(to_);
  }
  if (unit) {
    const re = new RegExp(`(^|\\n)const (${unit} = )`);
    if (!re.test(game)) throw new Error(`${name}: ${unit} 없음`);
    game = game.replace(re, '$1let $2') + `\nexport const __unit = { get: () => ${unit}, set: (s) => { ${unit} = s; } };\n`;
  }
  writeFileSync(join(to, 'game.js'), game);
  let look = fixImports(readFileSync(join(from, 'look.js'), 'utf8'));
  if (GOAL_RUN[name]) { // 판 먼 끝의 높이(px)를 CSS 에 (--rt: 세로 화면 위쪽 자리)
    const hz = "this.canvas.parentElement.style.setProperty('--hz',";
    if (look.split(hz).length !== 2) throw new Error(`${name}: --hz 자리 없음`);
    look = look.replace(hz, () => "this.canvas.parentElement.style.setProperty('--rt', ((1 - q.y) / 2 * this.canvas.clientHeight).toFixed(1) + 'px'); " + hz);
  }
  // 화면의 한 점이 앞뒤 자리 z 에서 판의 어디인지 (run.js point)
  if (look.split('p.x /= sAt(p.z); return p;').length !== 2) throw new Error(`${name}: look.js pointer 를 못 찾음`);
  look = look.replace('p.x /= sAt(p.z); return p;', 'const wx = p.x; p.xAt = (z) => wx / sAt(z); p.x = p.xAt(p.z); return p;');
  writeFileSync(join(to, 'look.js'), look);
  writeFileSync(join(to, 'intro.js'), fixImports(readFileSync(join(from, 'intro.js'), 'utf8')));
  // run.js: 시안 app.js 에서 마우스 조종을 빼고, 빠진 단추는 빈 요소로, 멈춤 지원, 이어 주는 API
  let run = readFileSync(join(from, 'app.js'), 'utf8')
    .replace("const $ = (id) => document.getElementById(id);", "const $ = (id) => document.getElementById(id) || document.createElement('div'); // 시안 페이지의 단추, 설명 칸은 없음")
    .replace(/^st\.addEventListener\(/gm, 'if (DEMO) st.addEventListener(') // 마우스 조종은 홈 체험(?demo=1)에서만. 게임에서는 실제 퍽 자리로
    .replace(/function loop\(now\) \{\n  const dt = Math\.min\(0\.05, \(now - last\) \/ 1000\); last = now;\n  game\.step\(dt\);/,
      'function loop(now) {\n  const dt = Math.min(0.05, (now - last) / 1000); last = now;\n  if (!window.v1?.paused) game.step(dt);');
  if (!run.includes('window.v1?.paused')) throw new Error(`${name}: loop 못 바꿈`);
  run = "// 게임 화면 글자 언어 (?hl=en|ja, 2026-12-22): 화면에 뜨는 한국어를 바꿔 보여 준다\nimport { startV1I18n } from '../../../src/v1-i18n.js';\nstartV1I18n(new URLSearchParams(location.search).get('hl'));\n// 홈 체험 상자(?demo=1): 손을 떼면 저절로 움직이고 마우스, 손가락으로 해 본다. 결과 카드도 이 화면에\nconst DEMO = new URLSearchParams(location.search).has('demo');\nif (DEMO) document.documentElement.classList.add('demo');\n"
    + run.replace(/^\s*\$\('(fps|ms|dc)'\)\.textContent = [^;]*;/gm, '')
      // 남은 시간: 늘 분:초 (289 -> 4:49, 50 -> 0:50. 칸이 넘치지 않고 표기가 하나로)
      .replace("$('tm').textContent = tm;", "$('tm').textContent = Math.floor(tm / 60) + ':' + String(tm % 60).padStart(2, '0');")
    + API(unit, name);
  run = showScore(run, name);
  for (const [from_, to_] of GOAL_RUN[name] || []) {
    if (run.split(from_).length !== 2) throw new Error(`${name}: 별 막대 자리 없음: ${from_}`);
    run = run.replace(from_, () => to_);
  }
  if (GOAL_RUN[name]) run = `const STARS = ${JSON.stringify(STAR_AT)}; // 1분에 별 1, 2, 3개가 되는 점수\n` + run;
  writeFileSync(join(to, 'run.js'), run);
  // index.html: 게임 화면만
  const html = readFileSync(join(from, 'index.html'), 'utf8');
  const head = html.slice(0, html.indexOf('</head>')).replace('</style>', EMBED_CSS + '</style>').replace(/<title>[^<]*<\/title>/, `<title>${name}</title>`);
  writeFileSync(join(to, 'index.html'), `${head}<meta name="robots" content="noindex">\n</head>\n<body>\n<div class="wrap">\n${stageHtml(html)}\n</div>\n<script type="module" src="./run.js"></script>\n</body>\n</html>\n`);
  console.log('ok', name);
}
