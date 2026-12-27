// 오버레이 캔버스 렌더링 — 영상 위에 얇은 잉크 선(종이색 헤일로)과 알약 라벨, 포인트 레드
import { PUCK_R, FLYER_R, WIDE_DRILLS, WIDE_BAND, WIDE_END, WIDE_HOLD_R, F8_HOLD_R, F8_HOLD_SEC } from './game.js';
import { C, F, rgba, inkStroke, text, caption, sparks, alphaLayer } from './theme.js';
import { drawCoin } from './arcade.js';
import { fillIce, drawBoards, boardLine, boardRadius, drawPuck, ME_LOOK } from './rink.js';

const CONE = '#F47B20'; // 연습용 콘 색 (갈 곳도 피할 퍽도 아닌 장애물)

/** 퍽 피하기의 평면 경기장 사각형 (캔버스 px). topInset: 상단 HUD가 가리는 높이 비율 */
export function dodgeField(W, H, topInset = 0) {
  const m = W * 0.05;
  const top = Math.max(m, topInset * H + m * 0.5);
  return { x: m, y: top, w: W - 2 * m, h: Math.max(10, H - top - m) };
}

/** 평면 판(화면 전체) 대신 카메라 영상 위 실제 바닥(영역 안)에 원근대로 그리는 모드 — 배경(카메라)이 보이는 게임 */
export const FLOOR_MODES = new Set(['wide', 'quick', 'shuttle', 'tempo', 'widths', 'n2w']); // 코스 전용 와이드 엔진 게임도 바닥 위에
/**
 * 바닥 위 게임 중 내 퍽의 위아래 움직임을 영상 속 진짜 퍽과 반대로 하는 모드: 퀵 핸즈.
 * 화면(카메라 영상·영역)은 그대로 두고, 평면 경기장(판정 좌표)을 영역 안에 그대로 그린다 — 평면이 뒤집혀 있으면(plane.flip)
 * 카메라 쪽으로 밀 때 내 퍽이 영역 안에서 위로 간다. 와이드 드리블은 영상 속 진짜 퍽 자리 그대로.
 * (자유 연습·반응 타겟은 퍽 피하기처럼 흰 평면 판 — 반응 타겟은 배경이 비치면 헷갈려서 흰 화면으로)
 */
export const FLOOR_FLIP_MODES = new Set(['quick']);

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.topInset = 0;
    this.drillLabel = true; // 와이드 드리블 훈련 번호 (첫 화면 체험 상자는 끔: 작은 캔버스라 읽히지 않고 위 칩에 가린다)
    this.wash = 0.88;   // 평면 경기장 종이 배경의 불투명도
    this.puckAlpha = 1; // 플레이 중 내 퍽 표시 농도 (1 = 또렷이, 0 = 안 보임)
  }

  resize(cssW, cssH) {
    const w = Math.round(cssW * this.dpr), h = Math.round(cssH * this.dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w; this.canvas.height = h;
    }
  }

  /**
   * vision: Vision 결과, puck: Tracker, game: Game, procSize: {PW,PH}, now: ms
   */
  draw({ vision, puck, game, procSize, now, showCandidates, idleHold = 0, calib = null, areaEditing = false, areaDragging = false, cover = null, setupTest = null, peek = false, pick = null, areaTint = false }) {
    const { ctx, canvas } = this;
    this.peek = peek; // 설정의 투명도 슬라이더를 끄는 동안: 게임 전이어도 플레이 중처럼 (내 퍽 투명도 적용)
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    const sx = W / procSize.PW, sy = H / procSize.PH;
    const toC = (px, py) => [px * sx, py * sy];
    // 퍽 투명도: 카메라 영상 속 진짜 퍽을 둘레 바닥색으로 덮는다 (맨 아래 층 — 목표·영역 그림은 그 위에)
    if (cover && cover.alpha > 0.001) {
      const [cx, cy] = toC(cover.x, cover.y), rr = cover.r * sx * 2.4;
      const col = `${Math.round(cover.rgb.r)},${Math.round(cover.rgb.g)},${Math.round(cover.rgb.b)}`;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
      g.addColorStop(0, `rgba(${col},${cover.alpha})`); g.addColorStop(0.62, `rgba(${col},${cover.alpha})`); g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.fill();
    }
    const floor = vision?.floor;
    // 시작 준비: 잡은 게임 판(영역)을 옅은 파랑으로 (퍽을 어디까지 움직이면 되는지)
    if (areaTint && floor?.quad) {
      ctx.beginPath();
      floor.quad.forEach(([x, y], i) => { const [cx, cy] = toC(x, y); i ? ctx.lineTo(cx, cy) : ctx.moveTo(cx, cy); });
      ctx.closePath(); ctx.fillStyle = rgba(C.blue, areaEditing ? 0.34 : 0.2); ctx.fill(); // 바닥 맞추기: 글에서 '파란 네모'라 부르니 갈색 바닥에서도 파랗게
    }
    const mapping = floor?.mapping;
    const uvToC = (u, v) => { const [px, py] = mapping.toPx(u, v); return toC(px, py); };
    const unit = Math.min(W, H);                 // 크기 기준
    const fs = Math.max(14 * this.dpr, unit * 0.03);        // 본문 글자 (CSS 11px 이상)
    const hair = Math.max(this.dpr, unit * 0.0014);   // 헤어라인 (화면상 약 1px)
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const pa = game.running || peek ? this.puckAlpha : 1; // 내 퍽 표시 농도: 대기·등록 화면에서는 항상 또렷이
    // 지금 그리는 화면: 'setup'(영역·등록·움직여 보기) · 'arcade' · 'floor'(바닥 위에 원근대로) · 'flat'(평면 판)
    // pick: 보정 '터치로 지정' 중 ('puck'|'stick') — 게임 화면 대신 카메라 영상을 보여 줘야 화면에서 물체를 누를 수 있다
    const playing = mapping && !areaEditing && !(calib?.active && calib.circle && !calib.plane) && !setupTest && !pick; // calib.plane: 8자 대기 원은 흰 훈련 화면 위에
    const view = !playing ? 'setup' : game.mode.id === 'arcade' ? 'arcade' : FLOOR_MODES.has(game.mode.id) ? 'floor' : 'flat';
    this.view = view; // 체험(마우스) 모드가 커서 자리에 퍽이 오도록 좌표를 맞출 때 쓴다 (setup = 영상 속 진짜 자리)

    // ---- 게임 영역 (평면 판 모드에서는 그리지 않음: 평면 판이 곧 영역이라 뒤에 비치는 사다리꼴은 헷갈리기만 한다) ----
    if (floor?.quad && view !== 'flat') {
      const full = floor.mode === 'full' || floor.fallback;
      ctx.beginPath();
      floor.quad.forEach(([x, y], i) => { const [cx, cy] = toC(x, y); i ? ctx.lineTo(cx, cy) : ctx.moveTo(cx, cy); });
      ctx.closePath();
      if (full) { ctx.lineWidth = hair; ctx.strokeStyle = rgba(C.ink, 0.25); ctx.stroke(); }
      else {
        ctx.setLineDash(floor.locked || floor.mode !== 'auto' ? [] : [unit * 0.018, unit * 0.012]);
        if (areaEditing && areaTint) inkStroke(ctx, hair * 2.6, C.blue, 1.4); else inkStroke(ctx, hair * 1.3, floor.detected ? C.ink : C.red);
        ctx.setLineDash([]);
      }
    }
    // 원근 격자: 영역 편집 중에는 또렷하게, 평소에는 은은하게
    if (mapping && (view === 'setup' || view === 'arcade') && (areaEditing || floor.mode === 'manual' || (floor.mode === 'auto' && !floor.fallback))) {
      const strong = areaEditing;
      const N = strong ? 6 : 4;
      ctx.lineWidth = strong ? hair : hair * 0.6; ctx.strokeStyle = rgba(C.ink, strong ? 0.55 : 0.16);
      for (let i = 1; i < N; i++) {
        const t = i / N;
        ctx.beginPath(); let [ax, ay] = uvToC(t, 0); ctx.moveTo(ax, ay); [ax, ay] = uvToC(t, 1); ctx.lineTo(ax, ay); ctx.stroke();
        ctx.beginPath(); [ax, ay] = uvToC(0, t); ctx.moveTo(ax, ay); [ax, ay] = uvToC(1, t); ctx.lineTo(ax, ay); ctx.stroke();
      }
      // 영역 편집 중 화면 글자는 두지 않는다 (휴대폰에서 바닥을 가림). 안내는 맨 위 한 줄 막대가 맡는다
    }

    // ---- 가운데 원: 물체 등록 / 핸즈프리 시작 ----
    if (calib?.active && calib.circle && !calib.plane) {
      this._drawCalib(ctx, calib, toC, sx, unit, fs, hair, idleHold);
      if (mapping && !calib.manual) { this._drawStick(ctx, vision.blade || vision.stick, toC, unit, hair); this._drawPuck(ctx, puck, uvToC, unit, hair, now, PUCK_R * this._floorPx(uvToC)); }
      return;
    }

    if (!mapping) return;
    // 영역 편집 중·터치로 지정 중에는 게임 화면을 그리지 않는다 (바닥 영상과 격자만 보이게).
    // 아케이드·퍽 피하기·8자처럼 배경이 흰 화면(배경 투명도 0 고정)인 게임에서도 카메라 속 퍽·스틱이 보여야 누를 수 있다
    if (areaEditing || pick) return;
    // 시작 준비 3/3 움직여 보기: 네 모서리 표적 + 내 퍽만
    if (setupTest) {
      this._drawSetupTest(ctx, setupTest, uvToC, unit, hair, fs);
      this._drawPuck(ctx, puck, uvToC, unit, hair, now, PUCK_R * this._floorPx(uvToC));
      return;
    }

    // ---- 아케이드: 화면 공간 렌더 ----
    if (game.mode.id === 'arcade') {
      game.arcade.draw(ctx, W, H, now, puck);
      this._cameraPuck(ctx, vision, toC, unit, hair, pa);
      return;
    }

    // ---- 와이드 드리블·퀵 핸즈: 카메라 영상 위 실제 바닥(영역 안)에 원근대로 (와이드의 내 퍽 = 영상 속 진짜 퍽 자리) ----
    if (view === 'floor') {
      const drawFloor = { wide: this._drawWide, quick: this._drawQuick }[game.kind];
      drawFloor.call(this, ctx, W, H, game, puck, now, uvToC);
    } else {
      // ---- 퍽 피하기·8자 드리블·자유 연습·반응 타겟은 평면 경기장에서 (위에서 내려다본 흰 판 = 영역 전체. 판정도 같은 평면 좌표) ----
      const drawField = { obstacle: this._drawDodge, figure8: this._drawFigure8, free: this._drawCourse, reaction: this._drawReaction }[game.kind] || this._drawDodge;
      drawField.call(this, ctx, W, H, game, puck, now, { calib, idleHold });
    }

    // ---- 디버그: 퍽 후보 (카메라 좌표) ----
    if (showCandidates && vision.puckCandidates) {
      for (const c of vision.puckCandidates) {
        const [x0, y0] = toC(c.minx, c.miny), [x1, y1] = toC(c.maxx + 1, c.maxy + 1);
        ctx.strokeStyle = C.red; ctx.lineWidth = 1; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
        text(ctx, `${c.area}, ${c.score.toFixed(2)}`, x0, y0 - 3, fs * 0.6, { weight: 500, color: C.ink, align: 'left', baseline: 'bottom' });
      }
    }
  }

  /** 카메라 영상 속 실제 퍽 자리: 작은 레드 고리 (평면 경기장과 영상의 관계를 보여 준다) */
  _cameraPuck(ctx, vision, toC, unit, hair, pa) {
    // 배경이 흰 화면으로 다 덮이면(배경 투명도 0) 카메라 속 자리를 알려 줄 필요가 없다 (빨간 고리가 피할 퍽처럼 보이지 않게)
    if (!vision.puck || pa <= 0.001 || this.wash >= 0.999) return;
    const [cx, cy] = toC(vision.puck.x, vision.puck.y);
    ctx.beginPath(); ctx.arc(cx, cy, unit * 0.012, 0, Math.PI * 2); ctx.lineWidth = hair; ctx.strokeStyle = rgba(C.ink, 0.7 * pa); ctx.stroke();
  }

  _floorPx(uvToC) { const a = uvToC(1, 0.5), b = uvToC(0, 0.5); return Math.hypot(a[0] - b[0], a[1] - b[1]); }

  /** 평면 경기장 바탕 (모든 평면 모드 공통): 안쪽은 영상이 은은하게 비치는 종이 워시, 바깥은 종이, 네 변 헤어라인, 앞뒤 방향 안내 */
  _field(ctx, W, H, game, { label = '', topHint = true } = {}) {
    const dpr = this.dpr, hair = Math.max(1, dpr), fs = Math.max(11 * dpr, W * 0.017);
    const f = dodgeField(W, H, this.topInset), S = f.w, A = game.plane.A;
    const P = (x, y) => [f.x + x * S, f.y + y * S];
    const board = (c) => c.roundRect(f.x, f.y, f.w, f.h, boardRadius(f.w));
    fillIce(ctx, board, f, this.wash);
    drawBoards(ctx, W, H, board, boardLine(f.w));
    if (label) text(ctx, label, f.x + W * 0.012, f.y + fs * 0.95, fs * 0.66, { weight: 600, color: C.mute, align: 'left', halo: false });
    const flip = game.plane.flip;
    // 앞뒤 방향 글자는 _fieldEffects 에서 맨 위에 그린다 (2026-12-14: 가운데에 두면 문, 목표 원에 묻혔다)
    const hints = this.noHints ? { up: '', down: '' } : { up: topHint ? (flip ? '↑ 카메라쪽으로 밀기' : '↑ 몸쪽으로 당기기') : '', down: flip ? '↓ 몸쪽으로 당기기' : '↓ 카메라쪽으로 밀기' };
    return { f, S, A, P, hair, fs, dpr, hints, board };
  }

  /**
   * 나: 잉크 정원(반지름 PUCK_R = 목표 판정에 쓰는 크기 그대로. 바깥 고리 없음), 궤적은 헤어라인.
   * 플레이 중에는 설정한 농도로 (퍽 투명도). before(ctx, me): 같은 농도로 먼저 그릴 것 (자유 연습의 목표까지 선)
   */
  _drawMe(ctx, game, puck, now, { P, S, hair }, before = null) {
    const me = puck.pos ? game.toPlane(puck.pos.x, puck.pos.y) : null;
    alphaLayer(ctx, game.running || this.peek ? this.puckAlpha : 1, (ctx) => {
      if (before) before(ctx, me);
      if (puck.trail.length > 1) {
        ctx.lineWidth = hair;
        for (let i = 1; i < puck.trail.length; i++) {
          const alpha = Math.max(0, 1 - (now - puck.trail[i].t) / 700) * 0.45;
          if (alpha <= 0) continue;
          const a = game.toPlane(puck.trail[i - 1].x, puck.trail[i - 1].y), b = game.toPlane(puck.trail[i].x, puck.trail[i].y);
          const [ax, ay] = P(a.x, a.y), [bx, by] = P(b.x, b.y);
          ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.strokeStyle = rgba(C.ink, alpha); ctx.stroke();
        }
      }
      if (!me) return;
      const [cx, cy] = P(me.x, me.y), r = PUCK_R * S;
      const predicted = puck.state === 'predicted' || !!puck.bridged; // 안 보이는 퍽(예측·블레이드로 이은 자리)은 흐리게
      // 충돌 직후 무적 시간(퍽 피하기·8자 콘)에는 깜빡임
      if (game.running && now < game.invulnUntil && Math.floor(now / 100) % 2 === 0) ctx.globalAlpha = 0.3;
      drawPuck(ctx, cx, cy, r * ME_LOOK, 'black', predicted ? 0.45 : 1);
      ctx.globalAlpha = 1;
    });
    return me;
  }

  /** 평면 경기장 이펙트: 글자(pop) · 테두리 번쩍(flash) · 지나간 목표 자리에 퍼지는 고리(ring). script: 필기체 글자 크기(가로 대비) */
  _fieldEffects(ctx, game, K, W, script = 0.05) {
    const { f, S, A, P, hair } = K;
    // 앞뒤 방향 글자 (평면 판): 오른쪽 위아래 구석, 종이색 테두리로 맨 위에 (문, 콘, 목표 원에 묻히지 않게)
    // 플레이 중에만: 위는 오른쪽 구석, 아래는 왼쪽 구석 (오른쪽 아래는 휴대폰에서 설정, 중지 단추가 덮는다. 대기 중 왼쪽 아래는 인식 상태 칩 자리)
    if (K.hints && game.running) { const fs = K.fs, pad = W * 0.012; if (K.hints.up) text(ctx, K.hints.up, f.x + f.w - pad, f.y + fs * 0.95, fs * 0.7, { weight: 600, color: C.inkSoft, align: 'right' }); text(ctx, K.hints.down, f.x + pad, f.y + f.h - fs * 0.95, fs * 0.7, { weight: 600, color: C.inkSoft, align: 'left' }); }
    for (const e of game.effects) {
      if (e.type === 'pop') {
        const [cx, cy] = P(Math.min(0.88, Math.max(0.12, e.x)), Math.min(A, Math.max(0.07, e.y)));
        ctx.globalAlpha = Math.min(1, (1 - e.age) * 1.6);
        const sc = e.style === 'script';
        text(ctx, e.text, cx, cy - e.age * W * 0.04, sc ? W * script : W * 0.026, { family: sc ? F.script : F.display, weight: sc ? 700 : 800, color: e.color });
        ctx.globalAlpha = 1;
      } else if (e.type === 'flash') {
        if (K.rect) K.rect({ x: 0.5, y: A / 2, w: 1, h: A }); else { ctx.beginPath(); K.board(ctx); }
        ctx.fillStyle = rgba(C.red, 0.1 * (1 - e.age)); ctx.fill();
        ctx.lineWidth = hair * 3; ctx.strokeStyle = rgba(C.red, 1 - e.age); ctx.stroke();
      } else if (e.type === 'ring') {
        const [cx, cy] = P(e.x, e.y), k = (1 + e.age * 1.4) * (K.pxPerX ? K.pxPerX(e.x, e.y) : S);
        ctx.beginPath(); ctx.arc(cx, cy, e.r * k, 0, Math.PI * 2);
        ctx.lineWidth = hair * 1.5; ctx.strokeStyle = rgba(C.ink, 0.7 * (1 - e.age)); ctx.stroke();
      }
    }
  }

  /**
   * 가야 할 곳 하나의 모양 (2026-12-16, 모든 게임 공통): 얼음이 비치는 반투명 파랑 + 또렷한 파란 테두리. 안쪽은 가운데가 맑고 가장자리로 갈수록 진하다.
   * 부르기 전에 ctx 에 길(원이나 바닥 위 사각형)을 만들어 둔다. cx, cy, R = 가운데와 바깥 반지름(화면 px).
   * level: 'now' 지금 갈 곳 (맥박), 'call' 밖에 있으니 들어오라 (굵은 테두리, 큰 맥박), 'later' 그다음 자리 (옅게). mid = 가운데 진하기 (0..1)
   */
  _goal(ctx, cx, cy, R, hair, { level = 'now', pulse = 0, line = 0, mid = 0.14 } = {}) {
    const later = level === 'later', call = level === 'call', k = later ? 0.4 : call ? 0.8 + 0.5 * pulse : 1;
    const g = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, Math.max(1, R));
    g.addColorStop(0, rgba(C.blue, (mid + 0.06 * pulse) * k));
    g.addColorStop(1, rgba(C.blue, (Math.max(0.42, mid) + 0.08 * pulse) * k));
    ctx.fillStyle = g; ctx.fill();
    const w = Math.max(hair * 2.4, line) * (call ? 1.6 + 0.5 * pulse : 1);
    ctx.lineWidth = later ? Math.max(hair * 1.2, w * 0.45) : w; ctx.strokeStyle = rgba(C.blue, later ? 0.55 : 1); ctx.stroke();
  }

  /** 지금 가야 할 둥근 목표: 반투명 원 + 맥박 고리 (크기 r = 판정 범위 그대로) */
  _nextDot(ctx, cx, cy, r, pulse, hair, mid = 0.14) {
    ctx.beginPath(); ctx.arc(cx, cy, r * (1.35 + 0.15 * pulse), 0, Math.PI * 2); ctx.lineWidth = hair; ctx.strokeStyle = rgba(C.blue, 0.3 + 0.3 * pulse); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    this._goal(ctx, cx, cy, r, hair, { pulse, line: r * 0.09, mid });
  }

  /** 자유 연습 코스 평면 (흰 판 — 퍽 피하기와 같은 평면 경기장): 번호 포인트(DOM)가 놓인 경기장에 경로선·다음 목표·내 퍽을 그린다 */
  _drawCourse(ctx, W, H, game, puck, now) {
    ctx.save();
    // 위쪽 방향 안내는 대기 중 번호 띠가 덮으므로 플레이 중에만
    const K = this._field(ctx, W, H, game, { topHint: game.running });
    const { f, S, A, P, hair, fs } = K;
    const pts = game.course.points;
    // 경로: 번호 순서대로 잇는 헤어라인 (마지막에서 처음으로 돌아가는 선은 더 옅게)
    if (pts.length > 1) {
      ctx.lineWidth = hair; ctx.strokeStyle = rgba(C.ink, 0.4);
      ctx.beginPath(); pts.forEach((p, i) => { const [x, y] = P(p.x, p.y * A); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
      if (pts.length > 2) { ctx.strokeStyle = rgba(C.ink, 0.15); ctx.beginPath(); let [x, y] = P(pts[pts.length - 1].x, pts[pts.length - 1].y * A); ctx.moveTo(x, y); [x, y] = P(pts[0].x, pts[0].y * A); ctx.lineTo(x, y); ctx.stroke(); }
    }
    // 다음 목표: 반투명 파란 원 (도착 범위)
    if (game.running && pts.length) {
      const tg = pts[game.courseIdx % pts.length];
      const [tx, ty] = P(tg.x, tg.y * A);
      const rr = game.courseReach * S * (1.05 + 0.12 * Math.sin(now / 160)); // 도착 원 (난이도 크기)
      ctx.beginPath(); ctx.arc(tx, ty, rr, 0, Math.PI * 2); this._goal(ctx, tx, ty, rr, hair, { pulse: 0.5 + 0.5 * Math.sin(now / 160), line: rr * 0.07 });
    }
    // 내 퍽에서 목표까지의 선 + 궤적 + 내 퍽
    this._drawMe(ctx, game, puck, now, K, (ctx, me) => {
      if (!me || !game.running || !pts.length) return;
      const tg = pts[game.courseIdx % pts.length];
      const [tx, ty] = P(tg.x, tg.y * A), [mx, my] = P(me.x, me.y);
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(tx, ty); ctx.lineWidth = hair; ctx.strokeStyle = rgba(C.blue, 0.45); ctx.stroke();
    });
    // 안내
    if (!game.running) {
      const msg = pts.length ? `${pts[0].n}번에 퍽을 2초 두거나 시작을 누르세요 (목표 ${game.course.cycles} 사이클)` : '위의 번호를 끌어다 놓아 코스를 만드세요';
      text(ctx, msg, f.x + f.w / 2, f.y + f.h * 0.55, fs, { weight: 600, color: C.inkSoft, halo: true });
    }
    this._fieldEffects(ctx, game, K, W, 0.05);
    ctx.restore();
  }

  /**
   * 바닥 위 경기장 (와이드 드리블·퀵 핸즈·반응 타겟): 카메라 영상은 그대로 두고, 구역·목표를 실제 바닥(영역 안)에 원근대로 그린다.
   * 평면 좌표(가로 1 × 세로 A) → 바닥 uv → 화면. 판정과 같은 좌표라 그린 사각 구역이 곧 판정 범위.
   *  - 와이드 드리블: 평면의 뒤집기를 되돌려 그린다 = 구역·내 퍽이 영상 속 실제 바닥 자리 그대로
   *  - 퀵 핸즈·반응 타겟(FLOOR_FLIP_MODES): 평면을 영역에 그대로 그린다 = 평면이 뒤집혀 있으면(plane.flip)
   *    화면은 그대로인 채 내 퍽만 영상 속 진짜 퍽과 위아래 반대로 움직인다 (카메라 쪽으로 밀면 위로)
   * 동그라미(대기 원·내 퍽)는 세로 비율 A가 실제 바닥 비율과 달라 찌그러지므로, 그 자리의 가로 축척(pxPerX)으로 둥글게 그린다.
   * f: 바닥 영역을 감싸는 화면 사각형 (안내 글자 자리)
   */
  _floorField(ctx, W, H, game, uvToC) {
    const dpr = this.dpr, hair = Math.max(1, dpr), fs = Math.max(11 * dpr, W * 0.017);
    const A = game.plane.A, flip = game.plane.flip;
    const undo = flip && !FLOOR_FLIP_MODES.has(game.mode.id);
    const P = (x, y) => uvToC(x, undo ? 1 - y / A : y / A);
    const path = (pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => { const [cx, cy] = P(x, y); if (i) ctx.lineTo(cx, cy); else ctx.moveTo(cx, cy); }); ctx.closePath(); };
    const rect = (z) => path([[z.x - z.w / 2, z.y - z.h / 2], [z.x + z.w / 2, z.y - z.h / 2], [z.x + z.w / 2, z.y + z.h / 2], [z.x - z.w / 2, z.y + z.h / 2]]);
    const pxPerX = (x, y) => { const a = P(x - 0.01, y), b = P(x + 0.01, y); return Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.02; };
    const cs = [P(0, 0), P(1, 0), P(1, A), P(0, A)], xs = cs.map((c) => c[0]), ys = cs.map((c) => c[1]);
    const f = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    // 배경 투명도 (설정대로 0 = 얼음만 ~ 100 = 카메라 그대로): 바닥 틀 안은 얼음, 밖은 어두운 남색, 틀은 진한 테두리 하나
    const board = (c) => { [[0, 0], [1, 0], [1, A], [0, A]].forEach(([x, y], i) => { const [cx, cy] = P(x, y); if (i) c.lineTo(cx, cy); else c.moveTo(cx, cy); }); c.closePath(); };
    if (this.wash > 0.001) { fillIce(ctx, board, f, this.wash); drawBoards(ctx, W, H, board, boardLine(f.w), this.wash); }
    const zone = (z) => { const [cx, cy] = P(z.x, z.y), [ax, ay] = P(z.x - z.w / 2, z.y - z.h / 2), [bx, by] = P(z.x + z.w / 2, z.y + z.h / 2); return [cx, cy, Math.max(Math.hypot(ax - cx, ay - cy), Math.hypot(bx - cx, by - cy))]; }; // 구역의 가운데와 바깥 반지름(화면)
    return { f, S: this._floorPx(uvToC), A, P, hair, fs, dpr, path, rect, pxPerX, zone };
  }

  /**
   * 바닥 위 경기장의 내 퍽: 잉크 정원 (그 자리의 바닥 축척대로 — 먼 쪽은 작게). 궤적은 헤어라인.
   * 자리는 판정과 같은 평면 좌표를 바닥에 그린 곳 (K.P): 와이드 드리블은 영상 속 진짜 퍽 자리, 퀵 핸즈·반응 타겟은 위아래 반대.
   */
  _drawMeFloor(ctx, game, puck, now, { hair, P, pxPerX }) {
    if (!puck.pos) return;
    const at = (u, v) => { const p = game.toPlane(u, v); return P(p.x, p.y); };
    alphaLayer(ctx, game.running || this.peek ? this.puckAlpha : 1, (ctx) => {
      const me = game.toPlane(puck.pos.x, puck.pos.y);
      const [cx, cy] = P(me.x, me.y);
      if (puck.trail.length > 1) {
        ctx.lineWidth = hair;
        for (let i = 1; i < puck.trail.length; i++) {
          const alpha = Math.max(0, 1 - (now - puck.trail[i].t) / 700) * 0.45;
          if (alpha <= 0) continue;
          const [ax, ay] = at(puck.trail[i - 1].x, puck.trail[i - 1].y), [bx, by] = at(puck.trail[i].x, puck.trail[i].y);
          ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.strokeStyle = rgba(C.ink, alpha); ctx.stroke();
        }
      }
      const r = Math.max(3 * this.dpr, PUCK_R * pxPerX(me.x, me.y)); // 그 자리의 바닥 가로 축척 (u = 평면 x)
      drawPuck(ctx, cx, cy, r * ME_LOOK, 'black', puck.state === 'predicted' || puck.bridged ? 0.45 : 1);
    });
  }

  /**
   * 가운데 시작 원 (와이드 드리블 훈련 시작·8자 드리블 시작): 퍽을 둔 채로 3초.
   * k = 0..1 채운 정도. 채우는 동안 가운데에 3·2·1, 비어 있으면 점선 + 안내
   */
  _drawHoldCircle(ctx, [cx, cy], r, k, hair, fs, live) {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = rgba(C.paper, 0.5); ctx.fill();
    if (k > 0) {
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, k)); ctx.closePath();
      ctx.fillStyle = rgba(C.blue, 0.42); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.lineWidth = Math.max(hair * 2.4, r * 0.07);
    if (k > 0) ctx.strokeStyle = C.blue; else { ctx.setLineDash([r * 0.2, r * 0.14]); ctx.strokeStyle = rgba(C.blue, 0.7); }
    ctx.stroke(); ctx.setLineDash([]);
    if (!live) return;
    if (k > 0) text(ctx, String(Math.max(1, Math.ceil(3 - k * 3))), cx, cy + r * 0.04, r * 1.1, { family: F.display, weight: 900, color: C.ink, halo: true });
    else caption(ctx, '퍽을 가운데 원에 3초 두세요', cx, cy - r - fs * 1.3, fs * 0.8);
  }

  /**
   * 와이드 드리블 평면: 숫자·칸 없이 구역만. 지금 가야 할 구역과 그다음 구역은 _goal 의 'now', 'later' (모든 게임이 같은 모양).
   * 훈련 1은 좌우 끝 구역, 훈련 2·3은 판을 10칸으로 나눈 자리 순서 (칸은 그리지 않는다)
   */
  _drawWide(ctx, W, H, game, puck, now, uvToC) {
    ctx.save();
    const running = game.running && game.wide;
    const stage = running ? game.wide.stage : 0;
    const K = this._floorField(ctx, W, H, game, uvToC);
    const { f, A, hair, fs } = K;
    const yc = A / 2, bh = WIDE_BAND * A;
    // 훈련 번호: 바닥 영역 왼쪽 위 (위쪽 점수판에 가리지 않게). 화면 언어로 (영어 Drill, 일본어 ドリル)
    const drills = game.drills || WIDE_DRILLS;
    if (false && this.drillLabel && drills.length > 1) text(ctx, `훈련 ${stage + 1}/${drills.length}`, f.x, Math.max(f.y - fs * 0.9, this.topInset * H + fs * 0.9), fs * 0.7, { weight: 700, color: C.ink, align: 'left', halo: true });

    // 구역만 그린다: 지금 가야 할 곳 = 진한 빨강(맥박), 그다음 = 옅은 빨강.
    // 훈련 시작 전 = 가운데 대기 동그라미(3초 동안 차오름). 게임 전에는 훈련 1의 시작 화면 미리보기
    const zones = running ? game.zones : [
      { x: 0.5, y: yc, r: WIDE_HOLD_R, hold: true, progress: 0 },
      { x: WIDE_END.x, y: yc, w: WIDE_END.w, h: bh, active: false },
    ];
    const pulse = 0.5 + 0.5 * Math.sin(now / 200);
    for (const z of [...zones].sort((a, b) => a.active - b.active)) { // 그다음 구역을 먼저, 지금 구역을 위에
      if (z.hold) {
        // 가운데 대기 동그라미: 퍽을 둔 채로 3·2·1 (시계 방향으로 차오름). 시작 원처럼 둥글게, 크기는 그 자리의 바닥 축척대로
        this._drawHoldCircle(ctx, K.P(z.x, z.y), z.r * K.pxPerX(z.x, z.y), z.progress || 0, hair, fs, running);
        continue;
      }
      K.rect(z); // 실제 바닥 위의 구역 (원근대로: 먼 쪽은 좁게)
      if (z.active && z.done) { // 박자 드리블: 이번 박자에 이미 찍음 (다음 박자를 기다림)
        ctx.fillStyle = rgba(C.ink, 0.12); ctx.fill(); ctx.lineWidth = hair * 2; ctx.strokeStyle = C.ink; ctx.stroke();
      } else if (z.active) {
        this._goal(ctx, ...K.zone(z), hair, { pulse, line: hair * 3 });
      } else this._goal(ctx, ...K.zone(z), hair, { level: 'later', line: hair * 3 });
    }

    this._drawMeFloor(ctx, game, puck, now, K);
    if (!game.running && game.mode.course) {
      text(ctx, game.mode.desc, f.x + f.w / 2, f.y + f.h * 0.42, fs, { weight: 600, color: C.inkSoft, halo: true });
      text(ctx, '퍽을 가운데에 3초 두면 시작', f.x + f.w / 2, f.y + f.h * 0.42 + fs * 1.9, fs * 0.85, { weight: 600, color: C.blue, halo: true });
    } else if (!game.running) {
      const min = Math.round(game.playSeconds / 60);
      text(ctx, `시작하면 훈련 3가지를 ${min}분씩 이어서 합니다`, f.x + f.w / 2, f.y + f.h * 0.42, fs, { weight: 600, color: C.inkSoft, halo: true });
      WIDE_DRILLS.forEach((d, i) => text(ctx, d.label, f.x + f.w / 2, f.y + f.h * 0.42 + fs * (1.9 + i * 1.45), fs * 0.85, { weight: 500, color: C.mute, halo: true }));
      text(ctx, '훈련마다 퍽을 가운데에 3초 두면 시작', f.x + f.w / 2, f.y + f.h * 0.42 + fs * (1.9 + WIDE_DRILLS.length * 1.45 + 0.4), fs * 0.85, { weight: 600, color: C.blue, halo: true });
    }
    this._fieldEffects(ctx, game, K, W, 0.045);
    ctx.restore();
  }

  /** 퍽 피하기 평면: 빨강 퍽 = 피할 퍽, 검정 퍽 = 나 */
  _drawDodge(ctx, W, H, game, puck, now) {
    ctx.save();
    const K = this._field(ctx, W, H, game, {});
    const { f, S, A, P, hair, fs, dpr } = K;

    // 날아오는 퍽 (경기장 안에서만 보이게 클립)
    ctx.save(); ctx.beginPath(); ctx.rect(f.x, f.y, f.w, f.h); ctx.clip();
    for (const fl of game.flyers || []) {
      if (now < fl.launchAt) continue;
      const [cx, cy] = P(fl.x, fl.y);
      ctx.globalAlpha = fl.hit ? 0.3 : 1;
      drawPuck(ctx, cx, cy, FLYER_R * S, 'red');
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    // 출발 경고: 테두리 위의 작은 레드 삼각형 (진행 방향)
    for (const fl of game.flyers || []) {
      if (now >= fl.launchAt) continue;
      const [cx, cy] = P(Math.min(1, Math.max(0, fl.x)), Math.min(A, Math.max(0, fl.y)));
      const sz = Math.max(7 * dpr, W * 0.011);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.atan2(fl.vy, fl.vx));
      ctx.globalAlpha = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(now / 60));
      ctx.beginPath(); ctx.moveTo(sz * 1.3, 0); ctx.lineTo(-sz * 0.2, -sz * 0.8); ctx.lineTo(-sz * 0.2, sz * 0.8); ctx.closePath(); ctx.fillStyle = C.red; ctx.fill();
      ctx.restore();
    }

    for (const t of game.targets || []) { // 코인 모으기의 노란 코인
      if (!t.coin) continue;
      const [cx, cy] = P(t.x, t.y);
      drawCoin(ctx, cx, cy, t.r * S, hair); // 아케이드와 같은 코인
    }
    const me = this._drawMe(ctx, game, puck, now, K);
    if (!me) {
      text(ctx, '퍽이 인식되면 여기에 표시됩니다', f.x + f.w / 2, f.y + f.h / 2, fs * 0.9, { weight: 500, color: C.mute, halo: false });
    }
    if (!game.running) {
      // 범례
      const y = f.y + f.h * 0.3, r = fs * 0.55;
      drawPuck(ctx, f.x + f.w / 2 - fs * 5.2, y, r, 'red');
      text(ctx, game.mode.id === 'collect' ? '빨간 퍽 피하며 노란 코인 모으기' : '사방에서 오는 빨간 퍽 피하기', f.x + f.w / 2 - fs * 5.2 + r * 1.8, y, fs * 0.9, { weight: 600, align: 'left', halo: false });
    }
    this._fieldEffects(ctx, game, K, W, 0.055);
    ctx.restore();
  }

  /**
   * 8자 드리블 평면: 두 콘(위에서 본 충돌 범위 + 콘 모양), 게이트 = 다음 진한 파랑 · 그다음 옅은 파랑 · 나머지 옅은 잉크 고리(코스 모양).
   * 게이트는 평면 좌표 그대로 — 화면의 위·아래 = 8자 방향의 위로·아래로
   */
  _drawFigure8(ctx, W, H, game, puck, now, { calib = null, idleHold = 0 } = {}) {
    ctx.save();
    const K = this._field(ctx, W, H, game);
    const { S, P, hair, fs } = K;
    // 콘: 둘레 원 없이 고깔만 (2026-12-14). 판정 범위(반지름 r)를 거의 채우게 크게, 바닥에 짧은 받침, 부딪히면 빨강
    for (const c of game.cones) {
      const [cx, cy] = P(c.x, c.y), r = c.r * S, hit = now < c.hitUntil;
      ctx.beginPath(); ctx.moveTo(cx - r * 0.78, cy + r * 0.78); ctx.lineTo(cx + r * 0.78, cy + r * 0.78); ctx.lineTo(cx + r * 0.13, cy - r * 0.95); ctx.lineTo(cx - r * 0.13, cy - r * 0.95); ctx.closePath();
      ctx.fillStyle = hit ? C.red : CONE; ctx.fill();
      ctx.fillStyle = C.paper; ctx.fillRect(cx - r * 0.42, cy - r * 0.12, r * 0.84, r * 0.2);
      ctx.fillStyle = hit ? C.red : CONE; ctx.fillRect(cx - r * 0.98, cy + r * 0.78, r * 1.96, Math.max(hair * 2, r * 0.12));
    }
    const wps = game.waypoints;
    if (wps.length && !(game.mode.id === 'gauntlet' && !game.running)) { // 장애물 숲 대기 화면에는 문도 그리지 않는다
      const pulse = 0.5 + 0.5 * Math.sin(now / 180);
      const i1 = game.wpIndex % wps.length, i2 = (game.wpIndex + 1) % wps.length;
      const rg = game.gateR * S; // 난이도 크기 (그린 원 = 판정 범위)
      wps.forEach((wp, i) => {
        if (i === i1 || i === i2) return;
        const [cx, cy] = P(wp.x, wp.y);
        ctx.beginPath(); ctx.arc(cx, cy, rg, 0, Math.PI * 2); ctx.lineWidth = hair; ctx.strokeStyle = rgba(C.ink, 0.3); ctx.stroke();
      });
      const [ax, ay] = P(wps[i1].x, wps[i1].y), [bx, by] = P(wps[i2].x, wps[i2].y);
      // 다음 -> 그다음: 옅은 파랑 점선으로 방향만 (가운데에서 어느 쪽 고리로 도는지 알 수 있게)
      const d = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / d, uy = (by - ay) / d;
      if (d > rg * 3) {
        ctx.beginPath(); ctx.moveTo(ax + ux * rg * 1.6, ay + uy * rg * 1.6); ctx.lineTo(bx - ux * rg * 1.3, by - uy * rg * 1.3);
        ctx.setLineDash([rg * 0.3, rg * 0.3]); ctx.lineWidth = hair; ctx.strokeStyle = rgba(C.blue, 0.45); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.beginPath(); ctx.arc(bx, by, rg, 0, Math.PI * 2); this._goal(ctx, bx, by, rg, hair, { level: 'later', line: rg * 0.09 });
      this._nextDot(ctx, ax, ay, rg, pulse, hair);
    }
    // 시작 대기: 가운데 원에 퍽을 둔 채로 3·2·1 (원이 시계 방향으로 차오름) -> 다 세면 시작
    if (game.running && game.f8Hold) this._drawHoldCircle(ctx, P(game.center.x, game.center.y), F8_HOLD_R * S, game.f8Hold.t / F8_HOLD_SEC, hair, fs, true);
    // 대기 중 핸즈프리 시작도 같은 흰 훈련 화면의 가운데 원에서 (카메라 화면으로 바꾸지 않는다)
    else if (!game.running && calib?.active && calib.plane) this._drawHoldCircle(ctx, P(game.center.x, game.center.y), F8_HOLD_R * S, Math.min(1, idleHold / 3), hair, fs, true);
    this._drawMe(ctx, game, puck, now, K);
    this._fieldEffects(ctx, game, K, W, 0.05);
    ctx.restore();
  }

  /** 퀵 핸즈 (바닥 위): 지금 세트의 박스(플레이어 기준 3시 → 12시 → 9시). 박스 안 = 파란 실선, 밖에 있으면 '여기로 오라'는 더 굵은 테두리와 큰 맥박 (빨강은 피할 것에만), 시작 전은 잉크 점선(첫 세트 자리) */
  _drawQuick(ctx, W, H, game, puck, now, uvToC) {
    ctx.save();
    const K = this._floorField(ctx, W, H, game, uvToC);
    const { f, hair, fs } = K;
    const unit = Math.min(W, H);
    const pulse = 0.5 + 0.5 * Math.sin(now / 250);
    // 세트 번호(SET 1/3)는 그리지 않는다 (2026-11-29: 플레이 화면을 단순하게 — 지금 세트는 박스 자리로 보인다)
    for (const z of game.zones) {
      K.rect(z); // 실제 바닥 위의 박스 (원근대로)
      if (game.running) this._goal(ctx, ...K.zone(z), hair, { level: z.warn ? 'call' : 'now', pulse, line: hair * 3 });
      else { ctx.fillStyle = rgba(C.paper, 0.3); ctx.fill(); ctx.setLineDash([unit * 0.012, unit * 0.01]); inkStroke(ctx, hair * 1.4, C.ink); ctx.setLineDash([]); }
    }
    this._drawMeFloor(ctx, game, puck, now, K);
    if (!game.running) text(ctx, game.mode.desc, f.x + f.w / 2, f.y + f.h / 2, fs, { weight: 600, color: C.inkSoft, halo: true });
    this._fieldEffects(ctx, game, K, W, 0.05);
    ctx.restore();
  }

  /**
   * 반응 타겟 평면 (흰 판 — 퍽 피하기와 같은 평면 경기장. 배경이 비치면 헷갈려서 배경 투명도 0 고정): 반투명 파란 원 하나 (_goal)
   * (피할 것이 아니라 갈 곳이라 파랑). 나타날 때 큰 고리가 0.3초 동안 줄어들며 자리를 잡는다
   */
  _drawReaction(ctx, W, H, game, puck, now) {
    ctx.save();
    const K = this._field(ctx, W, H, game);
    const { f, S, P, hair, fs } = K;
    const pulse = 0.5 + 0.5 * Math.sin(now / 180);
    for (const t of game.targets) {
      const [cx, cy] = P(t.x, t.y), r = t.r * S;
      if (t.home) { this._drawHoldCircle(ctx, [cx, cy], r, 0, hair, fs, true); continue; } // 신호 출발: 가운데 대기 원 (언제 신호가 올지 모르게 차오르지 않는다)
      const age = (now - t.born) / 1000;
      if (age >= 0 && age < 0.3) {
        const k = 1 - age / 0.3;
        ctx.beginPath(); ctx.arc(cx, cy, r * (1 + 2.2 * k), 0, Math.PI * 2); ctx.lineWidth = hair * 1.5; ctx.strokeStyle = rgba(C.blue, 0.15 + 0.7 * k); ctx.stroke();
      }
      this._nextDot(ctx, cx, cy, r, pulse, hair, game.mode.id === 'choice' ? 0.5 : 0.14); // 진짜 타겟은 가운데 점이 보이게 안쪽을 조금 진하게
      // 진짜 타겟 (2026-12-14): 진짜는 가운데 흰 점, 가짜는 한 가지만 다르다 (game.js DECOY_LOOKS). 가짜도 같은 고리와 등장 효과라 모양으로만 골라낸다
      if (game.mode.id === 'choice') {
        const dot = (rr, col) => { ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = Math.max(hair * 1.5, r * 0.06); ctx.strokeStyle = C.blue; ctx.stroke(); };
        const look = t.decoy ? t.look : 'real';
        if (look === 'ring') dot(r * 0.62, C.paper);
        else if (look === 'inkdot') dot(r * 0.34, C.ink);
        else if (look === 'bigdot') dot(r * 0.6, '#FFFFFF');
        else if (look !== 'nodot') dot(r * 0.34, '#FFFFFF');
        if (look === 'edge') { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.lineWidth = Math.max(hair * 2.5, r * 0.16); ctx.strokeStyle = C.ink; ctx.stroke(); }
      }
    }
    this._drawMe(ctx, game, puck, now, K);
    if (!game.running) text(ctx, game.mode.desc, f.x + f.w / 2, f.y + f.h / 2, fs, { weight: 600, color: C.inkSoft, halo: true });
    this._fieldEffects(ctx, game, K, W, 0.05);
    ctx.restore();
  }

  /** 퍽 마커: 흰 테두리 + 남색 고리 + 파란 중심점 */
  _drawPuck(ctx, puck, uvToC, unit, hair, now, rFloor) {
    if (!puck.pos) return;
    const [cx, cy] = uvToC(puck.pos.x, puck.pos.y);
    const r = Math.max(unit * 0.02, rFloor * 1.5);
    const predicted = puck.state === 'predicted' || !!puck.bridged;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    if (predicted) ctx.setLineDash([hair * 3, hair * 3]);
    inkStroke(ctx, hair * 1.2, C.ink);
    ctx.setLineDash([]);
    // 파란 중심점: 예전(반지름 화면의 0.6%)보다 두 배 크게 — 대기 화면에서도 퍽 자리가 잘 보이게
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(4 * this.dpr, unit * 0.013), 0, Math.PI * 2); ctx.fillStyle = C.blue; ctx.fill();
    if (puck.speed > 1.2) sparks(ctx, cx, cy, r * 1.25, r * 1.6, 8, rgba(C.ink, 0.7), hair, now / 300);
  }

  /** 스틱 블레이드: 날을 따라 그은 테두리와 가운데 점 (두 끝을 알 때), 아니면 잉크 마름모 */
  _drawStick(ctx, stick, toC, unit, hair) {
    if (!stick) return;
    if (stick.tip) {
      const [hx, hy] = toC(stick.heel[0], stick.heel[1]), [tx, ty] = toC(stick.tip[0], stick.tip[1]), [mx, my] = toC(stick.x, stick.y);
      const [w0] = toC(0, 0), [w1] = toC(stick.wid, 0), wid = Math.max(unit * 0.022, Math.abs(w1 - w0) * 1.3);
      const a = Math.atan2(ty - hy, tx - hx), r = wid / 2;
      ctx.beginPath(); ctx.arc(hx, hy, r, a + Math.PI / 2, a + Math.PI * 1.5); ctx.arc(tx, ty, r, a - Math.PI / 2, a + Math.PI / 2); ctx.closePath();
      ctx.fillStyle = rgba(C.paper, 0.15); ctx.fill(); inkStroke(ctx, hair * 1.6, C.ink);
      ctx.beginPath(); ctx.arc(mx, my, unit * 0.007, 0, Math.PI * 2); ctx.fillStyle = C.ink; ctx.fill();
      return;
    }
    const [cx, cy] = toC(stick.x, stick.y);
    const s = unit * 0.02;
    ctx.beginPath(); ctx.moveTo(cx, cy - s); ctx.lineTo(cx + s, cy); ctx.lineTo(cx, cy + s); ctx.lineTo(cx - s, cy); ctx.closePath();
    ctx.fillStyle = rgba(C.paper, 0.55); ctx.fill();
    inkStroke(ctx, hair * 1.3, C.ink);
    const [bx0, by0] = toC(stick.bbox[0], stick.bbox[1]);
    const [bx1, by1] = toC(stick.bbox[2] + 1, stick.bbox[3] + 1);
    ctx.setLineDash([unit * 0.008, unit * 0.008]); ctx.lineWidth = hair * 0.7; ctx.strokeStyle = rgba(C.ink, 0.5);
    ctx.strokeRect(bx0, by0, bx1 - bx0, by1 - by0); ctx.setLineDash([]);
  }

  /** 시작 준비 3/3: 바닥 네 모서리 근처 표적 (원근대로 찌그러진 원 = 실제 판정 범위). 닿으면 파랑 + 체크 */
  _drawSetupTest(ctx, t, uvToC, unit, hair, fs) {
    // 네 모서리를 다 돈 뒤에는 표적을 지운다 (가운데 시작 원만 남게. 다 돈 것은 위 막대의 4 / 4 로)
    const next = t.targets.find((g) => !g.hit); // 할 일은 하나: 다음 표적만 노랗게, 나머지는 옅은 선 (2026-12-22)
    if (!t.done) for (const g of t.targets) {
      ctx.beginPath();
      for (let k = 0; k <= 36; k++) {
        const a = (k / 36) * Math.PI * 2;
        const [x, y] = uvToC(g.x + Math.cos(a) * t.r, g.y + Math.sin(a) * t.r);
        if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = g.hit ? rgba(C.blue, 0.75) : g === next ? 'rgba(255, 199, 44, 0.85)' : rgba(C.paper, 0.18); ctx.fill();
      ctx.setLineDash(g.hit || g === next ? [] : [unit * 0.012, unit * 0.009]);
      if (g.hit || g === next) inkStroke(ctx, hair * (g === next ? 2.4 : 1.6), g.hit ? C.blue : C.ink); else { ctx.lineWidth = hair; ctx.strokeStyle = rgba(C.ink, 0.35); ctx.stroke(); }
      ctx.setLineDash([]);
      const [cx, cy] = uvToC(g.x, g.y);
      if (g.hit) text(ctx, '✓', cx, cy, fs * 1.5, { weight: 900, color: C.paper, halo: false });
      else if (g === next) text(ctx, '여기로', cx, cy, fs * 1.15, { weight: 900, color: C.ink, halo: false });
    }
    // 네 모서리를 다 돌았고 색이 잘 나뉘면: 가운데 시작 원 (퍽을 3초 두면 시작하기와 같다. 손에 스틱을 쥔 채로)
    if (t.done && t.ready) {
      const [cx, cy] = uvToC(0.5, 0.5), [ex, ey] = uvToC(0.5 + t.r * 0.8, 0.5);
      this._drawHoldCircle(ctx, [cx, cy], Math.hypot(ex - cx, ey - cy), Math.min(1, (t.hold || 0) / 3), hair, fs, true);
    }
  }

  /** 가운데 원 UI */
  _drawCalib(ctx, calib, toC, sx, unit, fs, hair, idleHold) {
    if (calib.reg) fs *= ctx.canvas.width > ctx.canvas.height ? 1.7 : 1.25; // 저절로 등록할 때는 바닥에 서서 읽는다: 크게 (2026-12-23)
    const c = calib.circle;
    const [cx, cy] = toC(c.x, c.y); const r = c.r * sx;
    const starting = calib.status === 'puck';
    const mismatch = calib.status === 'mismatch';
    const learning = calib.status === 'ok' || calib.status === 'refresh';
    // 원 안은 칠하지 않는다: 영상 속 퍽이 흐릿해 보이지 않게 (인식은 오버레이가 아닌 원본 영상으로 하지만, 눈으로도 또렷이)
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.setLineDash(starting || learning ? [] : [unit * 0.014, unit * 0.012]);
    inkStroke(ctx, hair * 1.5, mismatch ? C.red : C.ink);
    ctx.setLineDash([]);

    const prog = starting ? idleHold / 3 : calib.hold / 3;
    if (prog > 0) {
      ctx.beginPath(); ctx.arc(cx, cy, r * 1.13, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, prog));
      ctx.lineWidth = Math.min(unit * 0.009, r * 0.22); ctx.strokeStyle = C.blue; ctx.stroke();
      // 3·2·1: 원이 작으면(퍽 크기의 2배) 원 안에 쓰면 퍽을 가리므로 원 오른쪽에
      const n = String(Math.max(1, Math.ceil(3 - prog * 3)));
      const size = Math.max(fs * 2, r * 0.9); // 숫자는 늘 원 옆에: 원 안에 쓰면 퍽과 날에 겹쳐 안 읽혔다 (2026-12-22)
      text(ctx, n, cx + r * 1.13 + size * 0.6, cy, size, { family: F.display, weight: 900 });
    }
    if (calib.sample?.status === 'ok' && !starting) {
      const [ox, oy] = toC(calib.sample.cx, calib.sample.cy);
      ctx.beginPath(); ctx.arc(ox, oy, Math.min(unit * 0.014, r * 0.3), 0, Math.PI * 2); ctx.fillStyle = `rgb(${calib.sample.r},${calib.sample.g},${calib.sample.b})`; ctx.fill();
      inkStroke(ctx, hair, C.ink);
    }
    if (mismatch && calib.registered) {
      const m = calib.registered, px = cx + r * 1.5, py = cy - r * 0.85;
      ctx.beginPath(); ctx.arc(px, py, unit * 0.022, 0, Math.PI * 2); ctx.fillStyle = `rgb(${m.r},${m.g},${m.b})`; ctx.fill(); inkStroke(ctx, hair, C.ink);
      text(ctx, '등록된 퍽', px, py + unit * 0.045, fs * 0.72, { weight: 600 });
    }

    const REG = { ready: '퍽을 준비해요', empty: '원 안을 비워 주세요', clear: calib.target === 'stick' ? '퍽을 원 밖으로' : '원 안을 비워 주세요', turn: '이번엔 스틱이에요' };
    const WHY = { big: '퍽이나 공만 놓아 주세요', shape: '퍽이나 공만 놓아 주세요', held: '손과 스틱을 떼면 등록돼요', puck: '먼저 퍽을 원 밖으로 빼세요', short: '스틱 날을 원 안에 눕혀 주세요' }; // 위 막대와 같은 말
    const label = calib.shaky && calib.reg !== 'ready' ? '손에 들지 말고 세워 두세요' : REG[calib.reg] ? REG[calib.reg] : calib.reg && WHY[calib.why] ? WHY[calib.why] : starting ? `퍽 인식됨, ${Math.max(1, Math.ceil(3 - idleHold))}초 후 시작`
      : mismatch ? '등록된 퍽과 다른 물체입니다'
      : calib.status === 'blocked' ? '퍽을 원 밖으로 뺐다가 다시'
      : calib.status === 'refresh' ? '등록된 퍽 다시 인식 중, 가만히'
      : calib.status === 'too_big' ? '너무 커요. 카메라에서 더 멀리'
      : calib.status === 'ok' ? (calib.target === 'stick' ? '스틱 등록 중, 가만히' : '퍽 등록 중, 가만히')
      : calib.puckIn ? '먼저 퍽을 원 밖으로 빼세요'
      : calib.sample?.scattered ? '바닥 무늬만 보여요. 물체를 원 안에'
      : (calib.target === 'stick' ? '스틱 테이프를 원 안에' : calib.registered ? '등록된 퍽을 원 안에' : '퍽을 원 안에');
    caption(ctx, label, cx, cy - r - fs * 1.6, fs, mismatch || calib.puckIn ? { bg: C.red } : starting ? { alpha: 1 } : {});
    // 시작 준비 2/3 에서 등록하기를 누르기 전 (wait): 놓은 뒤 누르라고
    const sub = calib.wait ? (calib.target === 'stick' ? '누른 뒤 천천히 놓아도 돼요' : '누른 뒤 천천히 놓아도 돼요')
      : calib.manual ? (calib.target === 'stick' ? '날(테이프) 가운데를 원에. 퍽은 원 밖으로' : '배경과 다른 색이면 무엇이든')
      : starting ? '움직이면 취소됩니다'
      : calib.status === 'blocked' ? '그러면 3초 뒤 시작'
      : mismatch ? '등록된 퍽을 놓거나, 아래 버튼으로 교체하세요'
      : calib.registered ? '3초 두면 시작' : '공, 뚜껑, 퍽: 배경과 색만 다르면 됩니다';
    if (!calib.puckIn && !calib.shaky && !(calib.reg && (calib.reg !== 'place' || calib.why || calib.hold > 0))) caption(ctx, !calib.reg ? sub : calib.target === 'stick' ? '천천히 놓아도 돼요' : '공이나 뚜껑도 돼요', cx, cy + r + fs * 1.5, Math.max(13 * this.dpr, fs * 0.74), { weight: 500, alpha: 0.72 });
  }
}

