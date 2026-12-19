// 퍽 추적: 정규화 바닥 좌표(u,v)에서 알파-베타(등속 예측) 필터 + 이상치 게이트, 속도, 드리블(방향 전환) 카운트
const COAST_MS = 400;         // 미검출 시 예측 유지 시간 (영역 가장자리에서 사라짐 = 밖으로 나감)
const OCCLUDED_MS = 1500;     // 영역 안쪽에서 사라지면(스틱·발에 가림) 마지막 자리 근처에 이만큼 더 둔다 — 게임 화면에서 퍽이 사라지지 않게
const EDGE = 0.06;            // 이보다 가장자리에 가까운 곳에서 사라지면 영역 밖으로 나간 것으로 봄
const REACQUIRE_MS = 250;     // 이만큼 넘게 안 보였다가 가까운 곳에서 다시 보이면 이상치 판정 없이 그 자리로 (가림이 풀린 자리)
const REACQUIRE_DIST = 0.3;   // 그 '가까운 곳'의 범위 (바닥 폭 기준)
// 직접 측정 없이 이만큼 지난 뒤 튀는 측정이 오면 '추적 중'이 아니라 '예측'으로 낸다. 옛 자리를 확실한 자리처럼 내지 않게 (2026-12-13 드릴 영상 시험: 확신 오류 감소)
const STALE_MS = 60;
const DIR_THRESHOLD = 0.35;   // 방향 전환 인정 최소 속도 (바닥폭/초)
const DEADBAND = 0.004;       // 정지 시 이 이하 움직임은 무시 (미세 떨림 억제)
const OUTLIER_FRAMES = 3;     // 튀는 측정값을 몇 프레임 연속이면 진짜 이동으로 받아들일지 (서로 이어지는 측정만 센다)
// 튀는 측정끼리 이 거리(OUTLIER_STEP + OUTLIER_SPEED × 시간) 안으로 이어져야 같은 물체로 본다. 이쪽저쪽으로 튀는 값 네 개로 옮겨 가지 않게 (2026-12-17)
const OUTLIER_STEP = 0.05;    // 바닥폭
const OUTLIER_SPEED = 5;      // 바닥폭/초
// 짐작한 자리(블레이드로 이은 자리·애매한 조각·안 보여 예측한 자리)에 있다가 퍽이 다시 직접 보이면, 이만큼 안이면 바로 그 자리로.
// 짐작이 조금 틀렸던 것이라 세 프레임씩 버리고 '튐'으로 옮기지 않는다 (2026-11-29 녹화: 다시 보인 퍽이 짐작에서 0.08~0.18 떨어져 있었다)
export const RESIGHT_DIST = 0.25;
// 빠르게 움직이기 시작한 퍽: 직접 본 측정이 앞 측정에서 한 프레임 거리(FAST_STEP + FAST_SPEED × 시간) 안으로 같은 쪽으로 이어지면
// 튄 값이 아니라 빠른 이동 — 두 번째 측정에서 바로 따라가고 확실한 자리도 이어진다 (와이드 드리블: 한 프레임 0.12 폭까지 움직임)
export const FAST_STEP = 0.04;  // 바닥폭
export const FAST_SPEED = 7;    // 바닥폭/초
const FAST_MIN = 0.006;         // 이보다 덜 움직였으면 같은 영상이 다시 들어온 것: 판단을 미룬다
// 확실한 자리(감점 판정에 씀): 영상에서 퍽 자체를 직접 본 측정이 이만큼 이어져야 한다. 처음 잡았을 때·튄 자리로 옮긴 뒤·가림이 풀린 뒤에는
// 다시 이만큼 기다린다 (퍽이 가려진 순간 스틱을 퍽으로 잡아 튄 자리로 콘·날아오는 퍽에 '닿았다'고 감점하지 않게)
export const CONFIRM_MS = 150;
const SNAP_FROM = 0.006, SNAP_FULL = 0.02; // 바닥폭

export class Tracker {
  constructor() { this.reset(); }

  reset() {
    this.pos = null;
    this.vel = { x: 0, y: 0 };
    this.speed = 0;
    this.state = 'lost';      // 'tracked' | 'predicted' | 'lost'
    this.lastSeen = 0;
    this.lastTime = 0;
    this.trail = [];
    this.dirX = 0;
    this.touches = 0;
    this.distance = 0;        // 누적 이동 거리 (바닥폭 단위)
    this.frames = 0;          // 추적률 계산용
    this.trackedFrames = 0;
    this.outliers = 0;        // 연속 이상치 수 (서로 이어지는 것만)
    this.outlierAt = null;    // 마지막 이상치 자리 { u, v, t }: 다음 이상치가 여기서 이어지는지 본다
    this.seq = 0;             // 받은 카메라 프레임 번호. 게임은 화면을 그릴 때마다 불리므로 이것으로 새 영상인지 가린다
    this.rejected = 0;        // 통계: 무시한 측정값 수
    this.lastInside = false;  // 마지막으로 본 자리가 영역 안쪽인지
    this.seen = false;        // 이번 자리가 영상에서 퍽 자체를 직접 본 것인지 (블레이드로 이은 자리·애매한 조각·예측·튄 값 무시 중이면 false)
    this.seenSince = 0;       // 직접 본 측정이 끊기지 않고 이어진 첫 시각 (튀어서 옮기면 다시 셈)
    this.confident = false;   // 확실한 자리: 직접 본 측정이 CONFIRM_MS 이상 이어짐 (감점 판정은 이때만)
    this.bridged = false;     // 이번 자리가 블레이드로 이은 자리(가려진 퍽 추정)인지 — 화면에는 흐리게
    this.jumps = 0;           // 통계: 튀는 값이 이어져 자리를 옮긴 횟수 (다른 물체로 옮겨 갔을 수 있는 순간 — 인식 기록·녹화)
    this.estimate = false;    // 지금 자리가 짐작인지 (블레이드로 이음·애매한 조각·안 보여 예측). 직접 본 측정을 쓰면 false
    this.pend = null;         // 빠른 이동의 첫 측정 (튀는 값으로 버렸지만 앞 자리에서 한 프레임 거리 안): { u, v, t, fx, fy (그때 자리) }
    this.resights = 0;        // 통계: 짐작한 자리에서 다시 보인 퍽으로 바로 옮긴 횟수
    this.fastMoves = 0;       // 통계: 빠른 이동으로 바로 따라간 횟수
  }

  /** 빠른 이동 판단: 버려 둔 첫 측정(pend)에서 같은 쪽으로 한 프레임 거리 안에 이어졌는가 */
  _fastMove(meas, now) {
    const f = this.pend;
    if (!f || now - f.t > 120) return false;
    const sx = meas.u - f.u, sy = meas.v - f.v, step = Math.hypot(sx, sy);
    if (step < FAST_MIN || step > FAST_STEP + FAST_SPEED * ((now - f.t) / 1000)) return false;
    return (f.u - f.fx) * sx + (f.v - f.fy) * sy > 0; // 처음 벗어난 쪽으로 계속
  }

  resetStats() { this.touches = 0; this.distance = 0; this.dirX = 0; this.frames = 0; this.trackedFrames = 0; this.rejected = 0; }

  get trackRate() { return this.frames ? this.trackedFrames / this.frames : 0; }

  /** 다음 프레임 예측 위치 */
  predict(dt) { return this.pos ? { x: this.pos.x + this.vel.x * dt, y: this.pos.y + this.vel.y * dt } : null; }

  /** 측정값이 예측에서 이만큼 넘게 벗어나면 이상치 (속도가 빠를수록 넓게) */
  gate(dt) { return 0.07 + 2.5 * this.speed * dt; }

  /**
   * meas: {u,v, bridged?, doubtful?} | null, now: ms.
   * bridged: 블레이드로 이은 자리 (StickBridge), doubtful: 애매한 조각 (Vision — 가려져 작아진·가늘고 긴·떼어 낸 조각).
   * 둘 다 자리로는 쓰되 '직접 본 퍽'으로 세지 않는다 (확실한 자리 confident 는 직접 본 측정만)
   */
  update(meas, now) {
    const dt = this.lastTime ? Math.min(0.1, (now - this.lastTime) / 1000) : 1 / 30;
    this.lastTime = now; this.seq++;
    let used = false, jumped = false; // 이번 측정을 자리로 썼는지, 튀어서 자리를 옮겼는지
    let keepChain = false;            // 직접 본 측정이 끊기지 않은 것으로 볼지 (빠른 이동의 첫 측정을 잠깐 버린 프레임)
    const direct = !!meas && !meas.bridged && !meas.doubtful; // 영상에서 퍽 자체를 직접 본 측정

    if (meas && (!this.pos || this.state === 'lost')) {
      // 새로 획득
      this.pos = { x: meas.u, y: meas.v };
      this.vel = { x: 0, y: 0 };
      this.outliers = 0;
      this.state = 'tracked';
      this.lastSeen = now;
      used = true; jumped = true;
    } else if (meas) {
      const pred = this.predict(dt);
      const ix = meas.u - pred.x, iy = meas.v - pred.y;
      const innovation = Math.hypot(ix, iy);
      const out = innovation > this.gate(dt);
      if (out) {
        // 앞 이상치에서 이어지지 않으면 처음부터 다시 센다
        const q = this.outlierAt;
        if (q && Math.hypot(meas.u - q.u, meas.v - q.v) > OUTLIER_STEP + OUTLIER_SPEED * ((now - q.t) / 1000)) this.outliers = 0;
        this.outlierAt = { u: meas.u, v: meas.v, t: now };
      } else this.outlierAt = null;
      if (now - this.lastSeen > REACQUIRE_MS && innovation < REACQUIRE_DIST) {
        // 가려졌던 퍽이 다시 보임: 그사이 움직였어도 바로 그 자리로 (몇 프레임씩 이상치로 버리면 화면의 퍽이 늦게 따라온다)
        this.pos = { x: meas.u, y: meas.v };
        this.vel = { x: 0, y: 0 };
        this.outliers = 0;
        this.state = 'tracked';
        this.lastSeen = now;
        used = true; jumped = true;
      } else if (out && direct && this._fastMove(meas, now)) {
        // 빠르게 움직이기 시작한 퍽: 버려 둔 첫 측정에서 같은 쪽으로 이어짐 -> 그 자리로, 속도도 그 움직임으로 (튐이 아니라 확실한 자리도 그대로)
        const f = this.pend, s = Math.max(0.005, (now - f.t) / 1000);
        this.vel = { x: (meas.u - f.u) / s, y: (meas.v - f.v) / s };
        this.distance += Math.hypot(meas.u - this.pos.x, meas.v - this.pos.y);
        this.pos = { x: meas.u, y: meas.v };
        this.outliers = 0;
        this.state = 'tracked';
        this.lastSeen = now;
        used = true; keepChain = true; this.fastMoves++;
      } else if (out && direct && this.estimate && Math.hypot(meas.u - this.pos.x, meas.v - this.pos.y) < RESIGHT_DIST) {
        // 짐작한 자리(블레이드로 이음·애매한 조각·예측)에 있다가 퍽이 다시 직접 보임: 짐작이 조금 틀렸던 것 -> 바로 그 자리로 (튐으로 세지 않음)
        this.pos = { x: meas.u, y: meas.v };
        this.vel = { x: 0, y: 0 };
        this.outliers = 0;
        this.state = 'tracked';
        this.lastSeen = now;
        used = true; jumped = true; this.resights++; // 확실한 자리는 다시 CONFIRM_MS 부터
      } else if (out && this.outliers < OUTLIER_FRAMES) {
        // 한두 프레임 튀는 값(다른 물체·조각 오검출): 무시하고 예측으로 유지.
        // 직접 본 측정이 지금 자리에서 한 프레임 거리 안이면 빠른 이동의 시작일 수 있어 기억해 둔다 (같은 영상이 다시 들어오면 처음 것 그대로)
        if (direct && !this.estimate) {
          const f = this.pend, dup = f && Math.hypot(meas.u - f.u, meas.v - f.v) < FAST_MIN;
          if (!dup && Math.hypot(meas.u - this.pos.x, meas.v - this.pos.y) <= FAST_STEP + FAST_SPEED * dt) {
            this.pend = { u: meas.u, v: meas.v, t: now, fx: this.pos.x, fy: this.pos.y };
            keepChain = true;
          } else if (dup) keepChain = true;
          else this.pend = null;
        }
        this.outliers++; this.rejected++;
        this._coast(dt, now);
        this.state = this.outliers >= 2 || now - this.lastSeen > STALE_MS ? 'predicted' : 'tracked';
      } else {
        used = true;
        if (this.outliers >= OUTLIER_FRAMES) {
          // 같은 곳으로 계속 측정됨 -> 진짜 이동(재획득): 속도 초기화 후 점프
          this.pos = { x: meas.u, y: meas.v };
          this.vel = { x: 0, y: 0 };
          jumped = true; this.jumps++;
        } else {
          const slow = this.speed < 0.15;
          const moved = Math.hypot(meas.u - this.pos.x, meas.v - this.pos.y);
          if (slow && moved < DEADBAND) {
            // 정지 상태 미세 떨림: 위치 유지, 속도 감쇠
            this.vel.x *= 0.6; this.vel.y *= 0.6;
          } else {
            // 알파-베타 필터: 예측 + 잔차 보정 (느릴수록 더 부드럽게)
            let alpha = slow ? 0.45 : 0.7; const beta = slow ? 0.15 : 0.35;
            // 직접 본 측정이 예측에서 떨림보다 크게 벗어나면(퍽이 움직이기 시작함) 부드럽게 하지 않고 거의 그 자리로. 화면 퍽이 뒤처지지 않게 (2026-12-13 손 정답: 2~3 반지름 늦음)
            if (direct) alpha += (0.95 - alpha) * Math.min(1, Math.max(0, (innovation - SNAP_FROM) / (SNAP_FULL - SNAP_FROM)));
            const nx = pred.x + alpha * ix, ny = pred.y + alpha * iy;
            if (dt > 0) { this.vel.x += (beta * ix) / dt; this.vel.y += (beta * iy) / dt; }
            this.distance += Math.hypot(nx - this.pos.x, ny - this.pos.y);
            this.pos.x = nx; this.pos.y = ny;
          }
        }
        this.outliers = 0;
        this.state = 'tracked';
        this.lastSeen = now;
      }
    } else if (this.pos && now - this.lastSeen < (this.lastInside ? OCCLUDED_MS : COAST_MS)) {
      // 안 보이는 동안: 예측 자리(속도는 금방 줄어 멈춤)에 흐리게 둔다. 'predicted' 는 게임 판정(충돌·득점)에 쓰이지 않는다
      this._coast(dt, now);
      this.state = 'predicted';
    } else {
      this.state = 'lost';
      this.pos = null;
      this.vel = { x: 0, y: 0 };
      this.outliers = 0;
    }

    this.speed = Math.hypot(this.vel.x, this.vel.y);
    // 확실한 자리: 직접 본 측정이 끊기지 않고(튀어서 옮기지 않고) CONFIRM_MS 넘게 이어졌는지.
    // 빠른 이동의 첫 측정을 잠깐 버린 프레임(keepChain)은 끊긴 것으로 보지 않는다 — 다음 프레임에 이어 받으면 확실한 자리 그대로
    const seenNow = used && direct;
    // 인식이 다른 덩어리로 갈아탄 측정(meas.switched, 테두리에 붙들렸다 풀려난 프레임)은 자리로는 받되 확실한 자리는 CONFIRM_MS 뒤부터 (2026-12-13, ChatGPT 검토 C4)
    if (seenNow) { if (jumped || !this.seen || meas.switched) this.seenSince = now; }
    else if (!keepChain) this.seenSince = 0;
    this.seen = seenNow || (keepChain && this.seen);
    this.bridged = used && !!meas.bridged;
    // 짐작한 자리인지: 직접 본 측정을 쓰면 아님, 안 보이거나 블레이드로 이은·애매한 측정뿐이면 짐작 (직접 본 측정을 튀는 값으로 버린 프레임은 그대로)
    if (used) this.estimate = !direct;
    else if (!direct) this.estimate = true;
    if (used || !this.pos) this.pend = null;
    this.confident = seenNow && this.state === 'tracked' && now - this.seenSince >= CONFIRM_MS;
    // 마지막으로 본 자리가 영역 안쪽이었는지 (사라졌을 때 가림인지, 밖으로 나간 것인지 가르는 데 씀)
    if (this.state === 'tracked' && this.pos) {
      const { x, y } = this.pos;
      this.lastInside = x > EDGE && x < 1 - EDGE && y > EDGE && y < 1 - EDGE;
    }
    this.frames++;
    if (this.state === 'tracked') this.trackedFrames++;

    // 드리블(좌우 방향 전환) 카운트
    if (this.state === 'tracked') {
      const sign = this.vel.x > DIR_THRESHOLD ? 1 : this.vel.x < -DIR_THRESHOLD ? -1 : 0;
      if (sign !== 0) {
        if (this.dirX !== 0 && sign !== this.dirX) { this.touches++; this.lastTouch = now; }
        this.dirX = sign;
      }
    }

    if (this.pos) {
      this.trail.push({ x: this.pos.x, y: this.pos.y, t: now });
      if (this.trail.length > 40) this.trail.shift();
    } else if (this.trail.length) {
      this.trail = this.trail.filter((p) => now - p.t < 600);
    }
  }

  _coast(dt) {
    this.pos.x += this.vel.x * dt * 0.6;
    this.pos.y += this.vel.y * dt * 0.6;
    this.vel.x *= 0.85; this.vel.y *= 0.85;
  }
}
