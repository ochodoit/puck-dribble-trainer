// 드릴 영상으로 인식 엔진 시험: 등록 흉내(plan) -> 프레임 받기(cap.mjs) -> 돌려 보기(run)
// 사용: node run.mjs plan <clip...>   등록 프레임으로 퍽과 스틱 등록, 인식 해상도 정하기, 받을 영역을 jobs.json 에
//       node run.mjs run <clip...> [--sheet a-b] [--bad] [--src <엔진 폴더>]   추적 결과 숫자와 그림
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { DIR, CLIPS as CLIPS_FILE, REPO, decodePng, readPack, roiSpec, shrink, canvas, blit, ring, rect, cross, text, px, line, savePng } from './lib.mjs';

const args = process.argv.slice(2), cmd = args[0];
const flag = (n) => { const i = args.indexOf('--' + n); return i < 0 ? null : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
const SRC = (flag('src') || REPO.replace(/\/$/, '')) + '/src/';
const imp = (f) => import(pathToFileURL(SRC + f).href);
const { Vision } = await imp('vision.js');
const { Tracker } = await imp('tracker.js');
const { StickBridge } = await imp('occlusion.js');
const { chooseTolerance, needOrGuess, chooseProcWidth, needFromTest } = await imp('autotune.js');

const CLIPS = JSON.parse(fs.readFileSync(CLIPS_FILE, 'utf8'));
const names = args.slice(1).filter((a, i, all) => !a.startsWith('--') && !(all[i - 1] || '').startsWith('--'));
const picked = names.length && names[0] !== 'all' ? names : Object.keys(CLIPS);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const objectZone = (x, y, area) => ({ x, y, r: Math.max(6, 2.6 * Math.sqrt(Math.max(1, area) / Math.PI)) });
/** 등록할 때는 퍽(또는 테이프)만 바닥에 놓여 있다: 탭 자리 둘레 r 밖에서 바닥과 다른 것은 바닥 가운데 색으로 덮는다 */
function isolate(img, cx, cy, r) {
  const d = img.data, W = img.width, H = img.height, ring = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = Math.hypot(x - cx, y - cy); if (q >= r && q <= r * 1.7) ring.push((y * W + x) * 4); }
  const med = (o) => { const a = ring.map((p) => d[p + o]).sort((x, y) => x - y); return a[a.length >> 1]; };
  const bg = [med(0), med(1), med(2)];
  const out = { width: W, height: H, data: new Uint8ClampedArray(d) }, o = out.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (Math.hypot(x - cx, y - cy) <= r) continue;
    const p = (y * W + x) * 4;
    if (Math.hypot(d[p] - bg[0], d[p + 1] - bg[1], d[p + 2] - bg[2]) > 40) { o[p] = bg[0]; o[p + 1] = bg[1]; o[p + 2] = bg[2]; }
  }
  return out;
}
const fullRec = (img) => ({ x0: 0, y0: 0, x1: img.width, y1: img.height, W: img.width, H: img.height, data: img.data });

/** 앱의 등록 흐름 흉내: 터치로 지정(sampleObject) -> 작은 퍽이면 해상도 400 -> 허용 오차 자동 맞춤 -> 3/3 뒤 해상도 고르기 */
function register(clip) {
  const still = decodePng(fs.readFileSync(DIR + 'frames/' + clip.still + '.png'));
  const vw = still.width, vh = still.height;
  const settings = { whiteV: 150, whiteC: 55, puckTol: 95, stickTol: 70, puckModel: { r: 0, g: 0, b: 0, area: 0 }, stickModel: null, floorMode: 'manual', manualQuad: clip.quad, debug: false, floorWidthM: 1.5 };
  const v = new Vision(240); v.mirror = false; v.setSourceSize(vw, vh);
  const log = [];
  let full = shrink(still, v.PW, v.PH);
  const [px0, py0] = v.toProc(clip.puck[0], clip.puck[1]);
  const isoR = (clip.iso || 0.03) * v.PW;
  v.processRoi(fullRec(isolate(full, px0, py0, isoR)), settings);
  // 퍽
  const s = v.sampleObject(px0, py0, settings.puckTol);
  if (!s) throw new Error('puck sample failed');
  const model = { r: s.r, g: s.g, b: s.b, area: clamp(s.area, 4, 3000), need: s.need || 0, bgDist: Math.round(s.dist || 0) };
  let sx = s.snapped ? s.cx : px0, sy = s.snapped ? s.cy : py0;
  log.push(`puck@240 rgb(${s.r},${s.g},${s.b}) area ${s.area} snapped ${s.snapped} need ${s.need} bgDist ${Math.round(s.dist || 0)} bg ${s.bg ? `rgb(${s.bg.r},${s.bg.g},${s.bg.b})` : '-'}`);
  if (model.area < 20) { const k = 400 / v.PW; v.setProcWidth(400); model.area = Math.round(model.area * k * k); sx *= k; sy *= k; log.push('small puck -> procWidth 400, area ' + model.area); }
  if (!s.snapped) model.need = Math.round(settings.puckTol / 1.2);
  settings.puckModel = model;
  const tune = (target, zones) => {
    full = shrink(still, v.PW, v.PH);
    v.processRoi(fullRec(full), settings);
    const self = target === 'puck' ? settings.puckModel : settings.stickModel, om = target === 'puck' ? settings.stickModel : settings.puckModel;
    const other = om?.area > 0 ? { model: om, tol: target === 'puck' ? settings.stickTol : settings.puckTol } : null;
    const map = v.distanceMap(self, { exclude: zones, other });
    const key = target === 'puck' ? 'puckTol' : 'stickTol';
    const r = chooseTolerance({ need: needOrGuess(self.need, key === 'puckTol' ? 95 : 70), map, area: self.area, bgDist: self.bgDist || 0, kind: target });
    settings[key] = r.tol;
    log.push(`${target} tol ${r.tol} (need ${r.need}, ${r.status}${r.worst ? ', worst ' + r.worst : ''}) floor luma ${map ? Math.round(map.luma) : '-'}`);
    return r;
  };
  tune('puck', [objectZone(sx, sy, model.area)]);
  // 스틱 테이프 (있으면)
  if (clip.stick) {
    const [tx, ty] = v.toProc(clip.stick[0], clip.stick[1]);
    v.processRoi(fullRec(isolate(shrink(still, v.PW, v.PH), tx, ty, (clip.isoStick || 0.045) * v.PW)), settings);
    const t = v.sampleObject(tx, ty, settings.stickTol);
    if (t) {
      const sm = { r: t.r, g: t.g, b: t.b, area: clamp(t.area, 4, 3000), need: t.need || 0, bgDist: Math.round(t.dist || 0) };
      if (!t.snapped) sm.need = Math.round(settings.stickTol / 1.2);
      settings.stickModel = sm;
      log.push(`stick rgb(${t.r},${t.g},${t.b}) area ${t.area} snapped ${t.snapped} need ${t.need} bgDist ${Math.round(t.dist || 0)}`);
      tune('stick', [objectZone(t.snapped ? t.cx : tx, t.snapped ? t.cy : ty, sm.area)]);
    }
  }
  // 3/3 뒤 해상도 고르기 (먼 쪽 퍽 크기 = 등록 크기로 어림)
  const spec0 = roiSpec(clip.quad, v.PW, vw, vh);
  const budget = Math.sqrt((v.PW * v.PH) / ((spec0.x1 - spec0.x0) * (spec0.y1 - spec0.y0)));
  const pw = chooseProcWidth({ far: model.area, pw: v.PW, budget, srcW: vw, fps: 60 });
  if (pw !== v.PW) { const k = pw / v.PW; for (const m of [settings.puckModel, settings.stickModel]) if (m?.area > 0) m.area = Math.max(3, Math.round(m.area * k * k)); log.push(`after test: procWidth ${v.PW} -> ${pw}`); }
  const spec = roiSpec(clip.quad, pw, vw, vh);
  log.push(`procWidth ${pw}, roi ${spec.W}x${spec.H} (x${spec.s}), puck area ${settings.puckModel.area} (r ${Math.sqrt(settings.puckModel.area / Math.PI).toFixed(1)} proc px, ${(Math.sqrt(settings.puckModel.area / Math.PI) * spec.s).toFixed(1)} read px)`);
  return { settings, pw, spec, vw, vh, log };
}

if (cmd === 'plan') {
  const jobs = [];
  for (const name of picked) {
    const clip = CLIPS[name], reg = register(clip);
    console.log('== ' + name + '\n  ' + reg.log.join('\n  '));
    fs.writeFileSync(DIR + 'clips/' + name + '.reg.json', JSON.stringify({ settings: reg.settings, pw: reg.pw, spec: reg.spec, vw: reg.vw, vh: reg.vh, log: reg.log }, null, 1));
    if (!fs.existsSync(DIR + 'clips/' + name + '.pack') || flag('force')) jobs.push({ kind: 'clip', name, id: clip.id, t0: clip.t0, t1: clip.t1, src: reg.spec.src, W: reg.spec.W, H: reg.spec.H, smooth: reg.spec.smooth, roi: { x0: reg.spec.x0, y0: reg.spec.y0, x1: reg.spec.x1, y1: reg.spec.y1 }, pw: reg.pw });
  }
  fs.writeFileSync(DIR + 'jobs.json', JSON.stringify(jobs, null, 1));
  console.log('jobs: ' + jobs.map((j) => j.name).join(', '));
}

/** 한 클립을 앱의 메인 루프와 같은 순서로: process -> 바닥 좌표 -> 블레이드로 잇기 -> 추적기 */
// 받은 영상 머리의 읽은 영역 (v.roi 는 3/3 시험이 남긴 정지 화면 영역일 수 있어 시작 자리 좌표 바꾸기에 쓰면 안 된다)
const headRo = (h) => ({ x0: h.roi.x0, y0: h.roi.y0, sx: h.W / (h.roi.x1 - h.roi.x0), sy: h.H / (h.roi.y1 - h.roi.y0) });

export function runClip(name, { keep = null } = {}) {
  const clip = CLIPS[name], reg = JSON.parse(fs.readFileSync(DIR + 'clips/' + name + '.reg.json', 'utf8'));
  const pack = readPack(DIR + 'clips/' + name + '.pack'), head = pack.head;
  const settings = reg.settings;
  if (flag('nostick')) settings.stickModel = null;
  if (flag('ptol')) settings.puckTol = Number(flag('ptol'));
  const v = new Vision(reg.pw); v.mirror = false; v.setSourceSize(reg.vw, reg.vh);
  const refF = DIR + 'out/' + name + '.ref.json', ref = fs.existsSync(refF) ? JSON.parse(fs.readFileSync(refF, 'utf8')) : null;
  const rows = [], N = head.frames.length;
  // 3/3 움직여 보기 흉내: 처음 TESTN 프레임에서 퍽 한가운데 색 거리를 모아 허용 오차를 다시 맞춘다 (앱의 autoTuneAfterTest)
  const note = [];
  if (!flag('notest') && !flag('ptol')) {
    const hist = new Uint32Array(257), TESTN = Math.min(N, 90); let seen = 0;
    for (let k = 0; k < TESTN; k++) {
      const img = pack.frame(k), r = v.processRoi({ ...head.roi, W: head.W, H: head.H, data: img.data }, settings);
      if (r.puck && !r.puck.doubtful) { seen++; v.sampleCore(settings.puckModel, r.puck.x, r.puck.y, 0.6 * Math.sqrt(r.puck.area / Math.PI), hist); }
    }
    const need0 = settings.puckModel.need, need1 = needFromTest(hist, need0);
    settings.puckModel.need = need1;
    const still = decodePng(fs.readFileSync(DIR + 'frames/' + clip.still + '.png')), full = shrink(still, v.PW, v.PH);
    v.processRoi(fullRec(full), settings);
    const [sx, sy] = v.toProc(clip.puck[0], clip.puck[1]);
    const other = settings.stickModel?.area > 0 ? { model: settings.stickModel, tol: settings.stickTol } : null;
    const map = v.distanceMap(settings.puckModel, { exclude: [objectZone(sx, sy, settings.puckModel.area)], other });
    const t0 = settings.puckTol, tr = chooseTolerance({ need: needOrGuess(need1, 95), map, area: settings.puckModel.area, bgDist: settings.puckModel.bgDist || 0, kind: 'puck' });
    settings.puckTol = tr.tol;
    note.push(`test: seen ${seen}/${TESTN}, need ${need0}->${need1}, tol ${t0}->${tr.tol} (${tr.status})`);
    v.lastPuck = null; if (v.resetTracking) v.resetTracking();
  }
  let tracker = new Tracker(); const bridge = new StickBridge(); let seeded = false;
  // seedLabel: 손 정답의 첫 '보임' 프레임에서 시작 (앱에서 등록한 퍽을 이미 따라가고 있는 상태). 그 전 프레임은 채점에서 뺀다 (row.pre)
  let seedL = null, seedNow = null;
  if (clip.seedLabel) { const lf = DIR + 'labels/' + name + '.json'; if (fs.existsSync(lf)) { const L = JSON.parse(fs.readFileSync(lf, 'utf8')); const k0 = Object.keys(L.frames).map(Number).sort((a, b) => a - b).find((q) => L.frames[q].s === 'v'); if (k0 !== undefined) seedL = { k: k0, ...L.frames[k0] }; } }
  for (let k = 0; k < N; k++) {
    const img = pack.frame(k), now = head.frames[k].t * 1000;
    const rec = { ...head.roi, W: head.W, H: head.H, data: img.data };
    // 앱에서는 가운데 원에 둔 퍽으로 시작한다: 같은 퍽이 여러 개인 구간(clip.seed)은 기준이 처음 뚜렷이 본 자리에서 시작시킨다
    if (clip.seed && ref && !seeded && v.roi && ref.path[k] && (clip.seedK !== undefined ? k === clip.seedK : ref.path[k].r >= 0.7)) { const ro = headRo(head), p = ref.path[k]; v.seedPuck(p.x / ro.sx + ro.x0 - 0.5, p.y / ro.sy + ro.y0 - 0.5, settings.puckModel.area); seeded = k; note.push('seed@' + k); }
    if (seedL && !seeded && v.roi && k === seedL.k) { const ro = headRo(head), sx = (seedL.x + 0.5) / ro.sx + ro.x0 - 0.5, sy = (seedL.y + 0.5) / ro.sy + ro.y0 - 0.5; v.seedPuck(sx, sy, settings.puckModel.area); seeded = k; seedNow = [sx, sy]; note.push('seed@' + k + ' (label)'); }
    const r = v.processRoi(rec, settings), m = r.floor.mapping;
    const toUV = (o) => { if (!m || !o) return null; const [u, w] = m.toUV(o.x, o.y); return u > -0.05 && u < 1.05 && w > -0.05 && w < 1.05 ? { u: clamp(u, 0, 1), v: clamp(w, 0, 1) } : null; };
    let meas;
    if (settings.stickModel) {
      const pu = toUV(r.puck); if (pu && r.puck.doubtful) pu.doubtful = true;
      meas = bridge.step(pu, toUV(r.stick), now);
      if (meas?.bridged && m) { const [bx, by] = m.toPx(meas.u, meas.v); v.holdPuckAt(bx, by); }
    } else { meas = toUV(r.puck); if (meas && r.puck.doubtful) meas.doubtful = true; }
    if (meas && r.puck && r.puck.switched) meas.switched = true; // 앱(main.js)과 같게
    // 시작 자리를 알려 준 프레임: 앱에서 등록한 퍽으로 추적이 새로 시작하듯 추적기도 새로 시작한다
    if (seedNow) { tracker = new Tracker(); const sm = toUV({ x: seedNow[0], y: seedNow[1] }); if (sm) meas = sm; seedNow = null; }
    const jumps0 = tracker.jumps;
    tracker.update(meas, now);
    const tp = tracker.pos && m ? m.toPx(tracker.pos.x, tracker.pos.y) : null;
    const row = { k, t: head.frames[k].t, puck: r.puck ? { x: +r.puck.x.toFixed(2), y: +r.puck.y.toFixed(2), area: +r.puck.area.toFixed(1), score: +r.puck.score.toFixed(2), doubtful: r.puck.doubtful, split: r.puck.split, switched: !!r.puck.switched, elong: +r.puck.elong.toFixed(2), hosel: r.puck.hosel, edgeThin: r.puck.edgeThin } : null,
      stick: r.stick ? { x: +r.stick.x.toFixed(1), y: +r.stick.y.toFixed(1), area: +r.stick.area.toFixed(0), bbox: r.stick.bbox.map((n) => +n.toFixed(1)) } : null,
      nc: r.puckCandidates.length, cands: r.puckCandidates.map((c) => [+c.cx.toFixed(1), +c.cy.toFixed(1), +c.area.toFixed(0), +(c.score || 0).toFixed(2), (c.part ? "p" : "") + (c.edge ? "e" : "") + (c.decoy ? "d" : "") + (c.ct ? "c" + c.ct : "")]),
      thin: v.thinRemoved, meas: meas ? { u: +meas.u.toFixed(3), v: +meas.v.toFixed(3), b: !!meas.bridged, d: !!meas.doubtful } : null,
      state: tracker.state, conf: tracker.confident, est: tracker.estimate, jump: tracker.jumps > jumps0, tp: tp ? [+tp[0].toFixed(2), +tp[1].toFixed(2)] : null, uv: tracker.pos ? [+tracker.pos.x.toFixed(3), +tracker.pos.y.toFixed(3)] : null, speed: +tracker.speed.toFixed(2), mix: r.mix };
    if (ref) { const p = ref.path[k]; row.ref = p ? [p.x, p.y, p.r] : null; if (p && tp) { const ro = v.roi; row.err = +(Math.hypot((tp[0] + 0.5 - ro.x0) * ro.sx - 0.5 - p.x, (tp[1] + 0.5 - ro.y0) * ro.sy - 0.5 - p.y) / ref.rP).toFixed(2); } }
    if ((clip.seedLabel && seedL) || (clip.seed && clip.seedK !== undefined)) row.pre = seeded === false;
    rows.push(row);
    if (keep && keep(k)) { row.view = renderFrame(v, img, head, reg, settings, row, r); if (flag('crop')) row.view = zoomPair(img, row.view, row); }
  }
  return { name, clip, reg, head, rows, tracker, note, settings };
}

/** 한 프레임 그림: 읽은 영역 위에 퍽 색(빨강), 지운 가는 줄(회색), 스틱 테이프(초록), 고른 퍽(노랑 십자), 추적 자리(원: 하늘=보임, 주황=짐작) */
function renderFrame(v, img, head, reg, settings, row, r) {
  const W = head.W, H = head.H, out = { width: W, height: H, data: new Uint8ClampedArray(img.data) };
  const ro = v.roi, d = out.data; follow.ro = ro;
  for (let i = 0; i < W * H; i++) {
    let c = null;
    if (v.puckMask[i]) c = [255, 40, 40]; else if (v.cutMask[i]) c = [150, 150, 160]; else if (settings.stickModel && v.stickMask[i]) c = [30, 220, 80];
    if (c) { d[i * 4] += (c[0] - d[i * 4]) * 0.55; d[i * 4 + 1] += (c[1] - d[i * 4 + 1]) * 0.55; d[i * 4 + 2] += (c[2] - d[i * 4 + 2]) * 0.55; }
  }
  const H2 = (x, y) => [(x + 0.5 - ro.x0) * ro.sx, (y + 0.5 - ro.y0) * ro.sy];
  const q = r.floor.quad.map(([x, y]) => H2(x, y));
  for (let k = 0; k < 4; k++) line(out, q[k][0], q[k][1], q[(k + 1) % 4][0], q[(k + 1) % 4][1], [255, 255, 0]);
  if (row.stick) { const [a, b] = H2(row.stick.bbox[0], row.stick.bbox[1]), [c, e] = H2(row.stick.bbox[2], row.stick.bbox[3]); rect(out, a, b, c, e, [0, 255, 120]); }
  const rr = Math.sqrt(settings.puckModel.area / Math.PI) * ro.sx;
  if (row.puck) { const [x, y] = H2(row.puck.x, row.puck.y); cross(out, x, y, rr * 1.2, row.puck.doubtful ? [255, 160, 0] : [255, 255, 0]); }
  if (row.tp) { const [x, y] = H2(row.tp[0], row.tp[1]); ring(out, x, y, rr * 1.8, row.state === 'tracked' ? (row.conf ? [0, 255, 255] : [120, 160, 255]) : [255, 120, 0], 2); }
  if (row.ref) ring(out, row.ref[0], row.ref[1], rr * 2.6, row.ref[2] >= 0.55 ? [0, 255, 0] : [0, 130, 0], 1);
  text(out, 2, 2, `${row.k} ${row.state === 'tracked' ? (row.conf ? 'T' : 'TP') : row.state === 'predicted' ? 'P' : 'L'}${row.meas?.b ? ' B' : ''}${row.puck?.doubtful ? ' D' : ''}${row.jump ? ' J' : ''}`, [255, 255, 255], 2);
  return out;
}

function zoomPair(raw, ann, row) {
  let [cx, cy, cw, ch] = String(flag('crop')).split(',').map(Number); const z = Number(flag('zoom') || 4);
  if (flag("followref") && row.ref) { cx = Math.round(row.ref[0] - cw / 2); cy = Math.round(row.ref[1] - ch / 2); } else if (flag("follow") && row.tp) { const ro = follow.ro; cx = Math.round((row.tp[0] + 0.5 - ro.x0) * ro.sx - cw / 2); cy = Math.round((row.tp[1] + 0.5 - ro.y0) * ro.sy - ch / 2); follow.last = [cx, cy]; } else if (flag('follow') && follow.last) [cx, cy] = follow.last;
  const out = canvas(cw * z * 2 + 4, ch * z), W = raw.width, H = raw.height;
  for (let y = 0; y < ch * z; y++) for (let x = 0; x < cw * z; x++) {
    const sx = cx + Math.floor(x / z), sy = cy + Math.floor(y / z); if (sx < 0 || sy < 0 || sx >= W || sy >= H) continue;
    const p = (sy * W + sx) * 4;
    px(out, x, y, [raw.data[p], raw.data[p + 1], raw.data[p + 2]]); px(out, x + cw * z + 4, y, [ann.data[p], ann.data[p + 1], ann.data[p + 2]]);
  }
  text(out, 2, 2, `${row.k} ${row.state === 'tracked' ? (row.conf ? 'T' : 'TP') : row.state === 'predicted' ? 'P' : 'L'}${row.meas?.b ? ' B' : ''}${row.puck?.doubtful ? ' D' : ''}${row.puck?.split ? ' S' : ''}${row.jump ? ' J' : ''}`, [255, 255, 0], 1);
  return out;
}
const follow = { ro: null, last: null };
export function summarize(res) {
  const { rows } = res, n = rows.length;
  let tracked = 0, conf = 0, pred = 0, lost = 0, nopuck = 0, doubtful = 0, bridged = 0, jumps = 0, big = 0;
  const gaps = []; let run = 0, start = 0;
  let prev = null;
  for (const r of rows) {
    if (r.state === 'tracked') tracked++; else if (r.state === 'predicted') pred++; else lost++;
    if (r.conf) conf++;
    if (!r.puck) nopuck++; else if (r.puck.doubtful) doubtful++;
    if (r.meas?.b) bridged++;
    if (r.jump) jumps++;
    if (r.uv && prev && Math.hypot(r.uv[0] - prev[0], r.uv[1] - prev[1]) > 0.2) big++;
    prev = r.uv;
    const bad = r.state !== 'tracked';
    if (bad) { if (!run) start = r.k; run++; } else if (run) { gaps.push([start, run]); run = 0; }
  }
  if (run) gaps.push([start, run]);
  let rv = 0, ok = 0, wrong = 0, wrongConf = 0, miss = 0;
  for (const r of rows) {
    if (!r.ref || r.ref[2] < 0.55) continue;
    rv++;
    const near = r.err !== undefined && r.err <= 3;
    if (r.state === 'tracked') { if (near) ok++; else { wrong++; if (r.conf) wrongConf++; } } else miss++;
  }
  const pc = (x) => +(100 * x / n).toFixed(1);
  const ev = rv ? { refClear: rv, ok: +(100 * ok / rv).toFixed(1), wrong: +(100 * wrong / rv).toFixed(1), wrongConf, miss: +(100 * miss / rv).toFixed(1) } : null;
  return { n, tracked: pc(tracked), confident: pc(conf), predicted: pc(pred), lost: pc(lost), noPuck: pc(nopuck), doubtful: pc(doubtful), bridged: pc(bridged), jumps, bigMoves: big, gaps: gaps.length, longestGap: gaps.reduce((m, g) => Math.max(m, g[1]), 0), gapList: gaps.filter((g) => g[1] >= 3).map((g) => g.join('+')).join(' '), ev };
}

/** 그림 여러 장을 격자로 */
export function sheet(file, views, cols) {
  if (!views.length) return;
  const w = views[0].width, h = views[0].height, rowsN = Math.ceil(views.length / cols);
  const out = canvas(cols * (w + 2), rowsN * (h + 2));
  views.forEach((vw, i) => blit(out, vw, (i % cols) * (w + 2), Math.floor(i / cols) * (h + 2)));
  savePng(file, out);
}

if (cmd === 'run') {
  const range = flag('sheet'), step = Number(flag('step') || 1), cols = Number(flag('cols') || 2);
  for (const name of picked) {
    if (!fs.existsSync(DIR + 'clips/' + name + '.pack')) { console.log(name + ': no pack'); continue; }
    let keep = null;
    if (range) { const [a, b] = String(range).split('-').map(Number); keep = (k) => k >= a && k <= b && (k - a) % step === 0; }
    const res = runClip(name, { keep });
    const s = summarize(res);
    const { ev, gapList, ...rest } = s;
    console.log(name.padEnd(6), flag('tag') || 'new', 'tol ' + res.settings.puckTol, res.note.join(' '), '\n   ', JSON.stringify(rest).replace(/"/g, ''), '\n    EVAL', JSON.stringify(ev).replace(/"/g, ''), flag('gaps') ? 'gaps ' + gapList : '');
    fs.writeFileSync(DIR + 'out/' + name + (flag('tag') ? '.' + flag('tag') : '') + '.sum.json', JSON.stringify({ ...s, tol: res.settings.puckTol, note: res.note }));
    fs.writeFileSync(DIR + 'out/' + name + (flag('tag') ? '.' + flag('tag') : '') + '.rows.json', JSON.stringify(res.rows.map((r) => ({ ...r, view: undefined }))));
    if (range) { const views = res.rows.filter((r) => r.view).map((r) => r.view); sheet(DIR + 'out/' + name + '.' + range + '.png', views, cols); console.log('  sheet: ' + views.length + ' frames, ' + views[0].width + 'x' + views[0].height); }
  }
}
