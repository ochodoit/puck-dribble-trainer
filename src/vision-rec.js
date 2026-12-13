// 운영자용 인식 녹화 (데이터 쌓기 2단계): 운영자 화면에서 켜면, 카메라로 하는 게임 중 '판(영역) 부분만' 낮은 해상도로 잘라
// 최근 10초를 이 기기 메모리에 계속 담아 두고(운영자 녹화는 서버로 보내지 않음), 이상한 순간이 생기면 그 앞 10초 + 뒤 2초를 '장면' 하나로 남긴다.
//   이상한 순간: 퍽이 튐(다른 물체로 옮겨 감), 퍽을 놓침, 충돌(감점), 확실하지 않아 넘긴 충돌, 결과 화면의 '인식이 이상했어요'
// 장면은 운영자 화면에서 파일(JSON: 프레임 사진 + 프레임마다 인식 결과)로 내려받아 장면 보기 도구(/clip/)에서 프레임마다 보고,
// 지금 인식으로 다시 돌려 볼 수 있다 (같은 영상 -> 고친 인식이 실제로 나아졌는지).
// 플레이어 녹화 (3단계, PLAYER_REC): 장면 보내기에 동의한 회원만, 같은 녹화기를 더 가볍게 돌린다. 메모리에만 담고,
// 회원이 결과 화면에서 '개발자에게 보내기'를 누를 때만 보낸다 (저절로 보내지 않음 — 보내기·저장은 clip-report.js).

export const REC_PRE_MS = 10000;  // 이상한 순간 앞으로 남기는 시간
export const REC_POST_MS = 2000;  // 뒤로 더 담는 시간
/**
 * 사진을 메모리에 들고 있는 장면 수 상한 — 메모리 보호용이지 저장 개수 제한이 아니다 (2026-11-30 운영자: 개수 제한 없이 저장).
 * 폴더에 저장한 장면은 사진을 바로 비우므로(releaseClip) 세지 않는다: 게임들을 한 바퀴 돌아도 장면은 모두 폴더에 남는다.
 * 폴더 없이(내려받기) 또는 쓰기 허용을 기다리며 사진을 든 장면이 이만큼 넘을 때만 오래된 것부터 뺀다 (장면 하나 1~3MB)
 */
export const REC_MAX_CLIPS = 150;
/** 운영자 화면 목록에 보이는 최근 장면 수 */
export const REC_LIST_MAX = 60;

/** 폴더에 저장한 장면: 사진과 프레임을 비워 메모리를 돌려준다 (목록에는 이름·이유·프레임 수만 남음) */
export function releaseClip(clip) {
  if (!clip || clip.released) return;
  clip.nFrames = clip.frames.length;
  clip.frames = [];
  clip.released = true;
}
export const REC_MAX_W = 360;     // 잘라 담는 판 사진의 최대 폭 (px)
export const REC_KEY = 'puck-trainer.rec.v1';
/** 장면 이유 -> 화면 글 */
export const REC_REASONS = { full: '판 전체', jump: '퍽이 튐', lost: '퍽을 놓침', hit: '충돌', unsure: '넘긴 충돌', report: '이상했어요' };

/**
 * 플레이어 녹화 (장면 보내기에 동의한 회원, 운영자 녹화가 꺼져 있을 때). 운영자 녹화보다 가볍게:
 * 앞 6초 + 뒤 2초, 판 사진 폭 240px, JPEG 0.5, 카메라 프레임 2개에 1개. 이상한 순간은 퍽 튐·놓침만 (게임 처음 3초의 놓침은 뺌).
 * 한 판에 장면 3개까지 (튐을 먼저 남김) + 결과 화면의 '인식이 이상했어요'. 새 게임마다 비운다
 */
export const PLAYER_REC = { preMs: 6000, postMs: 2000, maxW: 240, quality: 0.5, every: 2, maxClips: 3, lostAfterMs: 3000, mask: true };
/** 플레이어 장면을 남기는 순서: '인식이 이상했어요' > 퍽 튐 > 퍽 놓침 */
const CLIP_RANK = { report: 3, jump: 2, lost: 1 };
const clipRank = (c) => Math.max(0, ...(c.reasons || []).map((r) => CLIP_RANK[r] || 0));

/** 플레이어 녹화: 한 판에 max 개만. 넘치면 순서가 낮은 장면부터 (같으면 나중 장면부터) 뺀다. 남은 장면은 생긴 차례 그대로 */
export function keepPlayerClips(clips, max = PLAYER_REC.maxClips) {
  if (clips.length <= max) return clips;
  const order = clips.map((c, i) => ({ c, i, k: clipRank(c) })).sort((a, b) => b.k - a.k || a.i - b.i);
  const keep = new Set(order.slice(0, max).map((x) => x.c));
  return clips.filter((c) => keep.has(c));
}

/**
 * 이 판의 녹화 방식: 'operator'(운영자 화면에서 켠 운영자 녹화 — 예전 그대로) | 'player'(장면 보내기에 동의한 회원: 판 부분을 메모리에)
 * | 'count'(동의하지 않은 회원: 이상한 순간 수만 센다 — 결과 화면 한 줄 안내용) | null(게스트: 아무것도 안 함)
 */
export function recMode(user, operatorOn) {
  if (user?.admin && operatorOn) return 'operator';
  if (!user) return null;
  return user.clipOk === true ? 'player' : 'count';
}

/** 플레이어 녹화의 이상한 순간: 퍽 튐(추적기 jumps 가 늚), 퍽 놓침(추적 -> 놓침, 게임 처음 lostAfterMs 동안은 뺌) */
export function playerTriggers(prev, cur, sinceStart) {
  const out = [];
  if (!prev) return out;
  if (cur.jumps > prev.jumps) out.push('jump');
  if (prev.state !== 'lost' && cur.state === 'lost' && sinceStart >= PLAYER_REC.lostAfterMs) out.push('lost');
  return out;
}

/**
 * 영역(네 모서리)을 바깥으로 d 만큼 넓힌 다각형: 변마다 d 만큼 밖으로 옮긴 선들이 만나는 점 (뾰족한 모서리는 4d 까지만).
 * 플레이어 녹화는 판 사진에서 이 다각형 밖(영역을 감싼 사각형의 귀퉁이 — 방·배경이 보일 수 있는 곳)을 회색으로 지운다
 */
export function growQuad(q, d) {
  const n = q.length;
  let area = 0;
  for (let i = 0; i < n; i++) { const [x0, y0] = q[i], [x1, y1] = q[(i + 1) % n]; area += x0 * y1 - x1 * y0; }
  const s = area >= 0 ? 1 : -1; // 도는 방향 (바깥쪽 법선의 부호)
  const edges = q.map((p, i) => {
    const r = q[(i + 1) % n], dx = r[0] - p[0], dy = r[1] - p[1], len = Math.hypot(dx, dy) || 1;
    const nx = (s * dy) / len, ny = (-s * dx) / len;
    return { x: p[0] + nx * d, y: p[1] + ny * d, dx, dy, nx, ny };
  });
  return q.map((p, i) => {
    const a = edges[(i - 1 + n) % n], b = edges[i], den = a.dx * b.dy - a.dy * b.dx;
    let x = p[0] + b.nx * d, y = p[1] + b.ny * d;
    if (Math.abs(den) > 1e-9) { const t = ((b.x - a.x) * b.dy - (b.y - a.y) * b.dx) / den; x = a.x + a.dx * t; y = a.y + a.dy * t; }
    const ox = x - p[0], oy = y - p[1], far = Math.hypot(ox, oy);
    if (far > 4 * d) { x = p[0] + (ox / far) * 4 * d; y = p[1] + (oy / far) * 4 * d; }
    return [x, y];
  });
}

/** 플레이어 녹화의 한 판 상태 (startAt: 게임 시작 시각 ms) */
export const newPlayerRecState = (startAt = 0) => ({ n: 0, watch: null, startAt, problems: 0 });

/**
 * 플레이어 녹화의 카메라 프레임 하나 (main.js, 게임 중). rec = 플레이어 녹화기, st = newPlayerRecState,
 * on = 장면 보내기에 동의한 회원 (false 면 사진을 담지 않고 이상한 순간 수만 센다).
 * capture() -> { img, c } (판 부분 사진: 담는 프레임에서만 부른다), summary() -> 인식 결과 요약. 반환: 이번 프레임에 잡은 이상한 순간
 */
export function playerRecFrame(rec, st, { t, on, tracker, capture, summary }) {
  if (on && st.n++ % PLAYER_REC.every === 0) rec.push({ t, ...capture(), r: summary() });
  const cur = { jumps: tracker.jumps || 0, state: tracker.state };
  const hit = playerTriggers(st.watch, cur, t - st.startAt);
  st.watch = cur;
  for (const reason of hit) { st.problems++; if (on) rec.trigger(reason, t); }
  return hit;
}

export class VisionRecorder {
  /**
   * 기본값 = 운영자 녹화 (앞 10초 + 뒤 2초, 메모리 보호 REC_MAX_CLIPS). 플레이어 녹화는 PLAYER_REC 값과 keep(keepPlayerClips)을 준다.
   * keep(clips) -> 남길 장면 (장면이 생길 때마다. 주면 운영자 녹화의 메모리 보호 대신 이것만)
   */
  constructor({ preMs = REC_PRE_MS, postMs = REC_POST_MS, maxClips = REC_MAX_CLIPS, keep = null } = {}) {
    this.preMs = preMs;
    this.postMs = postMs;
    this.maxClips = maxClips;
    this.keep = keep;
    this.enabled = false;
    this.clips = [];
    this.onClip = null; // 장면이 하나 생길 때 (운영자 화면 목록 새로 고침)
    this.reset();
  }

  /** 새 게임: 담아 둔 프레임을 비운다 (장면 목록은 그대로) */
  reset() { this.ring = []; this.pending = null; this.meta = null; }

  /** 프레임 하나 (게임 중, 카메라로 처리한 프레임마다). entry: { t (ms), img (Blob | Promise<Blob> | null), c (자른 자리), r (인식 결과) } */
  push(entry) {
    this.ring.push(entry);
    // 앞 10초 + 뒤 2초를 담는 동안에도 앞부분이 잘리지 않게 (12초 남짓 담아 두고, 장면을 담는 중이면 그 시작 앞으로는 지우지 않는다)
    let keepFrom = entry.t - this.preMs - this.postMs - 500;
    if (this.pending) keepFrom = Math.min(keepFrom, this.pending.from);
    let k = 0;
    while (k < this.ring.length && this.ring[k].t < keepFrom) k++;
    if (k) this.ring.splice(0, k);
    if (this.pending && entry.t >= this.pending.until) this._finish();
  }

  /** 이상한 순간 (t: ms). 이미 장면을 담는 중이면 이유·표시만 더한다 */
  trigger(reason, t) {
    if (this.pending) {
      if (!this.pending.reasons.includes(reason)) this.pending.reasons.push(reason);
      this.pending.marks.push({ t, reason });
      return;
    }
    this.pending = { reasons: [reason], marks: [{ t, reason }], from: t - this.preMs, until: t + this.postMs };
  }

  /**
   * 운영자 녹화: 판 전체를 장면 하나로 (2026-12-13 운영자 요청: 인식 정답을 찍고 엔진끼리 견주려면 처음부터 끝까지 이어진 영상이 필요).
   * 게임 첫 프레임(t)부터 flush(게임 끝)까지 담는다. 그 사이 이상한 순간은 trigger 가 이 장면에 표시(marks)로 더한다
   */
  startFull(t) { this.pending = { reasons: ['full'], marks: [], from: t, until: Infinity }; }

  /** 게임이 끝남: 담는 중인 장면을 지금까지로 마무리 */
  flush() { return this.pending ? this._finish() : null; }

  /** '인식이 이상했어요' (게임이 끝난 뒤): 담아 둔 마지막 10초(플레이어 녹화는 6초)를 장면으로. t 를 주지 않으면 마지막으로 담은 프레임 시각 */
  report(t) {
    if (!this.ring.length || this.pending) return null; // 판 전체를 담는 중이면 (게임 중) 따로 만들지 않는다
    const at = t ?? this.ring[this.ring.length - 1].t;
    this.trigger('report', at);
    this.pending.until = at;
    return this._finish();
  }

  _finish() {
    const p = this.pending;
    this.pending = null;
    if (!p) return null;
    const frames = this.ring.filter((e) => e.t >= p.from && e.t <= p.until);
    if (!frames.length) return null;
    const clip = { id: `${frames[0].t.toFixed(0)}-${p.reasons[0]}`, at: Date.now(), reasons: p.reasons, marks: p.marks, meta: this.meta, frames };
    this.clips.push(clip);
    if (this.keep) {
      // 플레이어 녹화: 한 판에 몇 개만 (고르는 순서는 keep). 이번 장면이 밀려났으면 알리지 않는다
      this.clips = this.keep(this.clips);
      if (!this.clips.includes(clip)) return null;
    } else {
      // 사진을 든 장면(폴더에 아직 안 쓴 것)만 센다. 넘치면 그중 가장 오래된 것부터 목록에서 뺀다
      const held = this.clips.filter((c) => !c.released);
      for (let k = 0; k < held.length - this.maxClips; k++) this.clips.splice(this.clips.indexOf(held[k]), 1);
      // 폴더에 저장한 장면(사진 없음)은 목록 길이만 줄인다
      while (this.clips.length > this.maxClips * 4) { const j = this.clips.findIndex((c) => c.released); if (j < 0) break; this.clips.splice(j, 1); }
    }
    this.onClip?.(clip);
    return clip;
  }

  clear() { this.clips = []; }
}

/** Blob -> data URL (내려받을 파일에 사진을 글자로 담는다) */
function blobToDataUrl(blob) {
  return new Promise((res) => {
    if (!blob) { res(null); return; }
    const fr = new FileReader();
    fr.onload = () => res(fr.result);
    fr.onerror = () => res(null);
    fr.readAsDataURL(blob);
  });
}

/**
 * 장면 -> 파일(JSON) 글자를 조각으로: 머리, 프레임 하나씩, 꼬리. 이어 붙이면 장면 파일 하나 (내려받기·폴더 저장이 같은 글자).
 * 프레임마다 나눠 만들어서 게임 중에 폴더로 저장해도 큰 글자 하나를 한 번에 만들지 않는다.
 * 사진은 data URL, 시각은 장면 첫 프레임부터의 ms.
 * meta: { app, mode, rankKey, settings(인식 설정 — 등록한 퍽·스틱 색, 허용 오차, 해상도, 영역 네 모서리), src: { PW, PH }, mirror:false (사진은 인식 방향 그대로) }
 */
export async function* clipJsonParts(clip) {
  const t0 = clip.frames[0]?.t || 0;
  const head = JSON.stringify({
    v: 1, kind: 'puck-trainer-clip', at: new Date(clip.at).toISOString(), reasons: clip.reasons,
    marks: clip.marks.map((m) => ({ t: Math.round(m.t - t0), reason: m.reason })), meta: clip.meta || null,
  });
  yield `${head.slice(0, -1)},"frames":[`;
  let n = 0;
  for (const f of clip.frames) yield (n++ ? ',' : '') + JSON.stringify({ t: Math.round(f.t - t0), img: await blobToDataUrl(await f.img), c: f.c || null, r: f.r || null });
  yield ']}';
}

/** 장면 -> 내려받을 JSON 글자 하나 */
export async function clipToJson(clip) {
  let s = '';
  for await (const p of clipJsonParts(clip)) s += p;
  return s;
}

/** 파일 이름: puck-clip-20261128-153012-jump.json */
export function clipFileName(clip) {
  const d = new Date(clip.at), p = (n) => String(n).padStart(2, '0');
  return `puck-clip-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}-${clip.reasons[0] || 'clip'}.json`;
}

/**
 * 프레임 하나의 인식 결과 요약 (장면 파일에 담는 것, 숫자 몇 개):
 *  p: 인식이 고른 퍽 [x, y, 면적, 애매한 조각 0/1] (처리 좌표) | null
 *  s: 블레이드 [x, y] | null
 *  m: 추적기에 넣은 측정 [u, v, 블레이드로 이음 0/1, 애매함 0/1] | null
 *  k: 추적기 [u, v, 상태(t 추적 · p 예측 · l 놓침), 확실 0/1, 블레이드로 이음 0/1]
 *  g: 게임 [원점수, 감점 수, 넘긴 충돌 수]
 */
export function frameSummary(result, meas, tracker, game) {
  const r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000;
  const p = result?.puck, s = result?.stick, k = tracker?.pos;
  return {
    p: p ? [r2(p.x), r2(p.y), r2(p.area), p.doubtful ? 1 : 0] : null,
    s: s ? [r2(s.x), r2(s.y)] : null,
    m: meas ? [r3(meas.u), r3(meas.v), meas.bridged ? 1 : 0, meas.doubtful ? 1 : 0] : null,
    k: [k ? r3(k.x) : null, k ? r3(k.y) : null, (tracker?.state || 'lost')[0], tracker?.confident ? 1 : 0, tracker?.bridged ? 1 : 0],
    g: game ? [Math.round(game.score || 0), game.hits || 0, game.unsure || 0] : null,
  };
}
