// 손 정답 만들기와 손 정답으로 재기 (2026-12-13, ChatGPT 와 맞춘 기준)
//   node label.mjs sheet <구간> [--tag 엔진판] [--from 0 --to 299 --step 3 --cols 8 --win 44 --zoom 3]
//       프레임마다 퍽 둘레를 크게 잘라 붙인 그림. 하늘 원 = 엔진 자리, 초록 원 = 자동 기준, 자주 십자 = 이미 찍은 정답.
//       흰 점선 격자는 읽은 영역 좌표 10px 마다, 칸 위 글자는 "프레임 x0,y0" (잘라 낸 왼쪽 위).
//   node label.mjs apply <구간> <정답 글 파일> [--tag 엔진판]
//       글 파일 한 줄: "<프레임 또는 a-b 또는 a-b/s> <값>". 값: e = 엔진 자리가 맞음, r = 자동 기준이 맞음, x,y = 그 자리(읽은 영역 좌표),
//       o = 날이나 몸에 가려 안 보임, f = 영역 밖, a = 어느 것이 퍽인지 사람도 모름. 뒤에 쓴 줄이 앞을 덮는다.
//   node label.mjs eval <구간...> [--tag 엔진판]
//       손 정답이 있는 프레임으로 잰다.
//       오류: 보이는(v) 프레임에서 엔진이 자리를 냈는데 정답에서 퍽 반지름 2배 넘게 떨어진 것. 확신 오류는 그 가운데 confident.
//       놓침: 보이는 프레임에서 엔진이 tracked 가 아닌 것.  퍽 튐: 5 프레임 안으로 이어진 두 정답 프레임 사이에서 |엔진 이동 벡터 - 정답 이동 벡터| > 퍽 반지름 3배.
//       hiddenConf: 정답이 가려짐(o, f)인데 엔진이 확신 상태로 자리를 낸 수 (가려진 사이 다른 물체를 확신으로 잡은 것일 수 있다)
import fs from 'node:fs';
import { DIR, readPack, canvas, blit, ring, cross, line, text, px, savePng } from './lib.mjs';

const args = process.argv.slice(2), cmd = args[0];
const flag = (k) => { const i = args.indexOf('--' + k); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : null; };
const LBL = DIR + 'labels/';
if (!fs.existsSync(LBL)) fs.mkdirSync(LBL, { recursive: true });
const tagSfx = () => (flag('tag') ? '.' + flag('tag') : '');
const loadRows = (name) => JSON.parse(fs.readFileSync(DIR + 'out/' + name + tagSfx() + '.rows.json', 'utf8'));
const loadRef = (name) => { const f = DIR + 'out/' + name + '.ref.json'; return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; };
export const loadLabels = (name) => { const f = LBL + name + '.json'; return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { frames: {} }; };
// 엔진 자리(추적기 자리 tp, 처리 좌표)를 읽은 영역 좌표로
function engineXY(row, head) {
  if (!row || !row.tp) return null;
  const ro = head.roiMap; if (!ro) return null;
  return [(row.tp[0] + 0.5 - ro.x0) * ro.sx - 0.5, (row.tp[1] + 0.5 - ro.y0) * ro.sy - 0.5];
}
// rows 에는 roi 가 없으므로 pack 머리와 등록 기록에서 처리 좌표 -> 읽은 좌표 비율을 다시 만든다
function roiMap(name, head) {
  const reg = JSON.parse(fs.readFileSync(DIR + 'clips/' + name + '.reg.json', 'utf8'));
  const sp = reg.spec; // { x0, y0, x1, y1 (처리 좌표), W, H (읽은 크기) }
  return { x0: sp.x0, y0: sp.y0, sx: sp.W / (sp.x1 - sp.x0), sy: sp.H / (sp.y1 - sp.y0) };
}

if (cmd === 'sheet') {
  const name = args[1], pack = readPack(DIR + 'clips/' + name + '.pack'), head = pack.head; head.roiMap = roiMap(name, head);
  const rows = fs.existsSync(DIR + 'out/' + name + tagSfx() + '.rows.json') ? loadRows(name) : [], ref = loadRef(name), lab = loadLabels(name);
  const N = head.frames.length, a = +(flag('from') || 0), b = Math.min(N - 1, +(flag('to') || N - 1)), st = +(flag('step') || 3), cols = +(flag('cols') || 8);
  const win = +(flag('win') || 44), z = +(flag('zoom') || 3), rP = ref ? ref.rP : 3, BL = !!flag('blind'), CL = BL || !!flag('clean'); // --clean: 내가 찍은 자리 둘레만 크게, 엔진과 자동 기준은 숨김 // --blind: 엔진 자리와 자동 기준을 보이지 않고 넓게 (먼저 원본에서 찍기)
  const views = [];
  let lastC = null;
  const only = flag('only') ? String(flag('only')).split(',').map(Number) : null;
  for (let k = a; k <= b; k += st) {
    if (only && !only.includes(k)) continue;
    const img = pack.frame(k), W = img.width, H = img.height, row = rows[k], L = lab.frames[k];
    const eXY = engineXY(row, head), rXY = ref && ref.path[k] ? [ref.path[k].x, ref.path[k].y] : null;
    const c = BL ? [W / 2, H / 2] : (L && L.x !== undefined ? [L.x, L.y] : null) || (CL ? null : rXY || eXY) || lastC || [W / 2, H / 2]; lastC = c;
    const wW = BL ? W : win, wH = BL ? H : win, x0 = Math.max(0, Math.min(W - wW, Math.round(c[0] - wW / 2))), y0 = Math.max(0, Math.min(H - wH, Math.round(c[1] - wH / 2)));
    const out = canvas(wW * z, wH * z + 12, [0, 0, 0]);
    for (let y = 0; y < wH * z; y++) for (let x = 0; x < wW * z; x++) {
      const sx = x0 + Math.floor(x / z), sy = y0 + Math.floor(y / z); if (sx >= W || sy >= H) continue;
      const p = (sy * W + sx) * 4; px(out, x, y + 12, [img.data[p], img.data[p + 1], img.data[p + 2]]);
    }
    const T = (x, y) => [(x - x0 + 0.5) * z, (y - y0 + 0.5) * z + 12];
    for (let g = Math.ceil(x0 / 10) * 10; g < x0 + wW; g += 10) { const [gx] = T(g, 0); for (let y = 12; y < wH * z + 12; y += 4) px(out, gx, y, [255, 255, 255], 0.5); }
    for (let g = Math.ceil(y0 / 10) * 10; g < y0 + wH; g += 10) { const [, gy] = T(0, g); for (let x = 0; x < wW * z; x += 4) px(out, x, gy, [255, 255, 255], 0.5); }
    if (rXY && !CL) { const [x, y] = T(...rXY); ring(out, x, y, rP * z * 1.6, ref.path[k].r >= 0.55 ? [0, 255, 0] : [0, 120, 0], 1); }
    if (eXY && !CL) { const [x, y] = T(...eXY); ring(out, x, y, rP * z * 1.1, row.conf ? [0, 230, 255] : [120, 140, 255], 1); }
    if (L && L.x !== undefined) { const [x, y] = T(L.x, L.y); cross(out, x, y, rP * z * 0.8, [255, 0, 255]); }
    text(out, 1, 1, `${k} ${x0},${y0}${L ? ' ' + L.s : ''}`, [255, 255, 0], 1);
    views.push(out);
  }
  const w = views[0].width, h = views[0].height, rN = Math.ceil(views.length / cols), sh = canvas(cols * (w + 3), rN * (h + 3), [60, 60, 60]);
  views.forEach((v, i) => blit(sh, v, (i % cols) * (w + 3), Math.floor(i / cols) * (h + 3)));
  const file = DIR + 'labels/' + name + '.sheet.' + (only ? 'only' : a + '-' + b) + '.png'; savePng(file, sh);
  console.log(file, views.length, 'frames', sh.width + 'x' + sh.height, 'rP', rP);
}

if (cmd === 'apply') {
  const name = args[1], txt = fs.readFileSync(args[2], 'utf8'), pack = readPack(DIR + 'clips/' + name + '.pack'), head = pack.head; head.roiMap = roiMap(name, head);
  const rows = fs.existsSync(DIR + 'out/' + name + tagSfx() + '.rows.json') ? loadRows(name) : [], ref = loadRef(name), lab = loadLabels(name);
  let n = 0;
  for (const raw of txt.split(/\r?\n/)) {
    const line0 = raw.replace(/#.*/, '').trim(); if (!line0) continue;
    const [rk, val] = line0.split(/\s+/);
    const m = rk.match(/^(\d+)(?:-(\d+))?(?:\/(\d+))?$/); if (!m) { console.log('skip', raw); continue; }
    const a = +m[1], b = m[2] ? +m[2] : a, s = m[3] ? +m[3] : 1;
    for (let k = a; k <= b; k += s) {
      let L;
      if (val === 'e') { const e = engineXY(rows[k], head); if (!e) { console.log('no engine at', k); continue; } L = { s: 'v', x: +e[0].toFixed(1), y: +e[1].toFixed(1), by: 'e' }; }
      else if (val === 'r') { const p = ref && ref.path[k]; if (!p) { console.log('no ref at', k); continue; } L = { s: 'v', x: p.x, y: p.y, by: 'r' }; }
      else if (/^-?[\d.]+,-?[\d.]+$/.test(val)) { const [x, y] = val.split(',').map(Number); L = { s: 'v', x, y, by: 'h' }; }
      else if (val === 'o' || val === 'f' || val === 'a') L = { s: val };
      else if (val === 'x') { delete lab.frames[k]; continue; }
      else { console.log('bad value', raw); break; }
      lab.frames[k] = L; n++;
    }
  }
  lab.rP = ref ? ref.rP : lab.rP; lab.N = head.frames.length; lab.updated = new Date().toISOString();
  fs.writeFileSync(LBL + name + '.json', JSON.stringify(lab));
  const c = { v: 0, o: 0, f: 0, a: 0 }; for (const L of Object.values(lab.frames)) c[L.s]++;
  console.log(name, 'set', n, 'now', JSON.stringify(c));
}

export function evalLabels(name, tag) {
  const pack = readPack(DIR + 'clips/' + name + '.pack'), head = pack.head; head.roiMap = roiMap(name, head);
  const rows = JSON.parse(fs.readFileSync(DIR + 'out/' + name + (tag ? '.' + tag : '') + '.rows.json', 'utf8')), lab = loadLabels(name), rP = lab.rP || 3;
  const ks = Object.keys(lab.frames).map(Number).sort((x, y) => x - y);
  let vis = 0, err = 0, errConf = 0, miss = 0, pos = 0, jump = 0, pairs = 0, hidOut = 0, hidN = 0, j1 = 0, p1 = 0, j3 = 0, p3 = 0, j4 = 0, p4 = 0, ji = 0, pi = 0, reN = 0, reBad = 0; const bad = [];
  let gapBefore = false; // 바로 앞 정답이 가려짐이었거나 엔진이 놓쳤으면 이번 보임 프레임은 다시 잡기
  let prev = null;
  for (const k of ks) {
    const L = lab.frames[k], row = rows[k], e = engineXY(row, head), tracked = row && row.state === 'tracked';
    if (row && row.pre) continue; // 시작 자리를 알려 주기(seed) 전 프레임은 앱의 등록 전과 같아 채점에서 뺀다
    if (L.s === 'v') {
      vis++;
      if (!tracked) miss++;
      if (e && tracked) { pos++; const d = Math.hypot(e[0] - L.x, e[1] - L.y) / rP; if (d > 2) { err++; if (row.conf) errConf++; bad.push(k + (row.conf ? 'C' : '') + ':' + d.toFixed(1)); } }
      if (prev && prev.k >= k - 5 && prev.e && e && tracked && prev.tracked) {
        pairs++;
        // 이동 벡터의 차이 (ChatGPT 제안: 거리 차이만 보면 반대쪽으로 튄 것을 놓친다)
        const jx = (e[0] - prev.e[0]) - (L.x - prev.L.x), jy = (e[1] - prev.e[1]) - (L.y - prev.L.y);
        const J = Math.hypot(jx, jy) > 3 * rP; if (J) jump++;
        const g = k - prev.k; if (g === 1) { p1++; if (J) j1++; } else if (g === 3) { p3++; if (J) j3++; } else if (g === 4) { p4++; if (J) j4++; }
        // 사이 프레임마다: 정답을 직선으로 이어 엔진 한 걸음씩 비교 (사이에 다른 물체로 갔다 돌아온 튐)
        let okAll = true; for (let q = prev.k + 1; q <= k; q++) { const rq = rows[q]; if (!rq || rq.state !== 'tracked' || !engineXY(rq, head)) { okAll = false; break; } }
        if (okAll) for (let q = prev.k + 1; q <= k; q++) { const a = engineXY(rows[q - 1], head), b = engineXY(rows[q], head), t0 = (q - 1 - prev.k) / (k - prev.k), t1 = (q - prev.k) / (k - prev.k);
          const lx = (L.x - prev.L.x) * (t1 - t0), ly = (L.y - prev.L.y) * (t1 - t0); pi++; if (Math.hypot(b[0] - a[0] - lx, b[1] - a[1] - ly) > 3 * rP) ji++; }
      }
      if (gapBefore && e && tracked) { reN++; if (Math.hypot(e[0] - L.x, e[1] - L.y) / rP > 2) reBad++; }
      gapBefore = !tracked;
      prev = { k, L, e, tracked };
    } else {
      if (L.s === 'o' || L.s === 'f') { hidN++; if (row && row.conf && tracked) hidOut++; }
      prev = null; if (L.s === 'o' || L.s === 'f') gapBefore = true;
    }
  }
  const pc = (a, b) => (b ? +(100 * a / b).toFixed(2) : null);
  return { name, labeled: ks.length, visible: vis, errPct: pc(err, vis), errConfPct: pc(errConf, vis), missPct: pc(miss, vis), jumpPct: pc(jump, pairs), hiddenButConf: hidOut + '/' + hidN, err, errConf, miss, jump, pairs, j1, p1, j3, p3, j4, p4, ji, pi, reN, reBad, bad: bad.slice(0, 40).join(' ') };
}

if (cmd === 'eval') {
  const names = args.slice(1).filter((a, i, all) => !a.startsWith('--') && !(all[i - 1] === '--tag'));
  const tot = { visible: 0, err: 0, errConf: 0, miss: 0, jump: 0, pairs: 0, j1: 0, p1: 0, j3: 0, p3: 0, j4: 0, p4: 0, ji: 0, pi: 0, reN: 0, reBad: 0 };
  for (const name of names) {
    if (!fs.existsSync(LBL + name + '.json')) { console.log(name, 'no labels'); continue; }
    const r = evalLabels(name, flag('tag'));
    for (const k of Object.keys(tot)) tot[k] += r[k];
    console.log(name.padEnd(6), `vis ${r.visible} err ${r.errPct}% (conf ${r.errConfPct}%) miss ${r.missPct}% jump ${r.jumpPct}% hiddenConf ${r.hiddenButConf}`, r.bad ? ' bad ' + r.bad : '');
  }
  const pc = (a, b) => (b ? (100 * a / b).toFixed(2) : '-');
  console.log(`TOTAL ${flag('tag') || 'new'} vis ${tot.visible} err ${pc(tot.err, tot.visible)}% (${tot.err}) conf ${pc(tot.errConf, tot.visible)}% (${tot.errConf}) miss ${pc(tot.miss, tot.visible)}% (${tot.miss}) jump ${pc(tot.jump, tot.pairs)}% (${tot.jump}/${tot.pairs})`);
  console.log(`  jump@1 ${tot.j1}/${tot.p1}  jump@3 ${tot.j3}/${tot.p3}  jump@4 ${tot.j4}/${tot.p4}  매 프레임(정답 이음) ${pc(tot.ji, tot.pi)}% (${tot.ji}/${tot.pi})  다시 잡기 틀림 ${tot.reBad}/${tot.reN}`);
}
