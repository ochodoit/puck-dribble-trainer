// 카메라 제어 (getUserMedia)

/** 카메라에 바라는 화질: 1280×720, 초당 fps 프레임 (모두 'ideal' — 못 맞추면 가장 가까운 것으로) */
export const cameraConstraints = (fps = 60) => ({ width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: fps } });

/**
 * 직접 연결한 카메라의 초당 프레임 자동 조절 ('카메라 프레임: 자동').
 * 60을 바라고 켜되(카메라가 못 내면 카메라가 알아서 30), 이 기기가 60프레임을 다 인식하지 못하면
 * (1초에 인식한 프레임이 36개도 안 되는 일이 4초 이어짐: 처리가 느리거나, 화면이 저전력 모드로 30만 그리거나) 카메라를 30으로 내린다.
 * 남는 프레임은 어차피 버려지고 기기만 뜨거워지기 때문. 내린 뒤에는 카메라를 다시 켤 때까지 30 (자꾸 바꾸면 화면이 잠깐씩 끊긴다)
 */
export class CameraRateAuto {
  constructor() { this.reset(); }
  // dark: 어둡고 자글거려 30 으로 시작함 (인식 자동 맞춤 — main.js autoTuneAfterTest). 기기가 못 따라가 낮춘 것과 구분해 안내
  reset() { this.target = 60; this.badSince = null; this.lowered = false; this.dark = false; }
  /** 1초마다: cam = 카메라가 보내는 fps (모르면 0), done = 그 1초에 인식한 프레임 수. 카메라를 바꿀 fps 를 돌려준다 (그대로면 null) */
  update(now, cam, done) {
    if (this.target !== 60 || !(cam >= 45)) { this.badSince = null; return null; }
    if (done >= Math.max(36, cam * 0.6)) { this.badSince = null; return null; }
    if (this.badSince == null) this.badSince = now;
    if (now - this.badSince < 4000) return null;
    this.target = 30; this.lowered = true;
    return 30;
  }
}

export class Camera {
  constructor(videoEl) {
    this.video = videoEl;
    this.stream = null;
    this.deviceId = '';
  }

  static isSupported() {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  /**
   * facing: 'user'(전면, 화면을 보며 플레이) | 'environment'(후면)
   * fps: 바라는 초당 프레임 (기본 60: 빠른 드리블도 덜 끊기게). 'ideal' 이라 카메라가 못 내면 되는 만큼(보통 30)으로 열린다
   * 지정 장치 -> 방향 기준 -> 아무 카메라 순으로 재시도하고, 각 시도는 15초 안에 응답이 없으면 실패로 처리.
   */
  async start(deviceId = '', facing = 'user', fps = 60) {
    const turn = this.turn = (this.turn || 0) + 1; // 겹쳐 부르면(카메라를 빠르게 두 번 바꿈) 나중 것만 남긴다
    this.stop();
    this.attached = false;
    // 허용할지 묻는 중이면 답할 때까지 기다린다: 15초에 끊었더니 천천히 허용한 사람에게 '다른 프로그램이 쓰는 중'이라 나왔다 (2026-12-23)
    const wait = await asking() ? 120000 : 15000;
    const base = cameraConstraints(fps);
    const attempts = [];
    if (deviceId) attempts.push({ ...base, deviceId: { exact: deviceId } });
    attempts.push({ ...base, facingMode: { ideal: facing } });
    attempts.push(true); // 제약 없이 (노트북 내장 카메라 등)
    let stream = null, lastErr = null;
    this.attemptLog = [];
    for (const video of attempts) {
      try {
        stream = await withTimeout(navigator.mediaDevices.getUserMedia({ video, audio: false }), wait, stopAll);
        break;
      } catch (err) {
        lastErr = err;
        this.attemptLog.push(`${err?.name || 'Error'}: ${err?.message || ''}`);
        // 권한 거부는 재시도해도 같으므로 바로 중단
        if (err?.name === 'NotAllowedError' || err?.name === 'SecurityError' || err?.name === 'PermissionDeniedError') break;
      }
    }
    if (turn !== this.turn) { stopAll(stream); return null; }
    if (!stream) throw lastErr || new Error('카메라 스트림을 얻지 못했습니다');
    this.stream = stream;
    this.video.srcObject = stream;
    const track = stream.getVideoTracks()[0];
    const ts = track.getSettings();
    this.deviceId = ts.deviceId || deviceId;
    this.facing = ts.facingMode || facing;
    await new Promise((resolve) => {
      if (this.video.readyState >= 2) return resolve();
      this.video.onloadedmetadata = () => resolve();
    });
    try { await this.video.play(); } catch { /* autoplay 정책: muted+playsinline이면 보통 통과 */ }
    return { width: this.video.videoWidth, height: this.video.videoHeight, facing: this.facing };
  }

  /**
   * 다른 곳에서 받은 영상(휴대폰 카메라 연결의 WebRTC 스트림)을 이 카메라 자리에 넣는다.
   * 인식·화면은 내 카메라와 똑같이 이 video 요소를 읽는다.
   */
  async attach(stream, timeoutMs = 15000) {
    this.turn = (this.turn || 0) + 1;
    this.stop();
    this.attached = true;
    this.stream = stream;
    this.deviceId = '';
    this.video.srcObject = stream;
    await withTimeout(new Promise((resolve) => {
      if (this.video.readyState >= 2 && this.video.videoWidth) return resolve();
      this.video.onloadedmetadata = () => resolve();
    }), timeoutMs);
    try { await this.video.play(); } catch { /* muted+playsinline */ }
    return { width: this.video.videoWidth, height: this.video.videoHeight };
  }

  /** 카메라가 실제로 보내는 초당 프레임 (모르면 0) */
  frameRate() {
    const t = this.stream?.getVideoTracks?.()[0];
    const f = t?.getSettings?.().frameRate;
    return Number.isFinite(f) && f > 0 ? f : 0;
  }

  /** 켜진 카메라의 초당 프레임만 바꾼다 (다시 켜지 않고). 휴대폰 카메라 연결(받은 영상)은 그쪽에서 정하므로 그대로 */
  async setFrameRate(fps) {
    const t = this.stream?.getVideoTracks?.()[0];
    if (this.attached || !t?.applyConstraints) return false;
    try { await t.applyConstraints(cameraConstraints(fps)); return true; } catch { return false; }
  }

  stop() {
    if (this.stream) {
      stopAll(this.stream);
      this.stream = null;
    }
  }

  /** 아주 끈다: 켜는 중이던 것도 버리고 영상 칸도 비운다 (퍽이 없어 체험으로 갈 때, 2026-12-26) */
  off() { this.turn = (this.turn || 0) + 1; this.stop(); this.video.srcObject = null; }

  async listDevices() {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter((d) => d.kind === 'videoinput');
  }
}

const stopAll = (stream) => stream?.getTracks?.().forEach((t) => t.stop());
/** 카메라를 허용할지 아직 묻는 중인가 (모르는 브라우저는 아니라고 본다) */
const asking = () => Promise.resolve(navigator.permissions?.query?.({ name: 'camera' })).then((p) => p?.state === 'prompt', () => false);

/** late: 시간이 지난 뒤 늦게 온 결과를 치우는 법 (늦게 켜진 카메라가 켜진 채 남지 않게) */
function withTimeout(promise, ms, late) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => { if (late) promise.then(late, () => {}); const e = new Error('카메라가 응답하지 않습니다'); e.name = 'TimeoutError'; reject(e); }, ms);
    promise.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

function platformHint() {
  const ua = navigator.userAgent;
  const isMac = /Mac OS X/.test(ua) && !/iPhone|iPad/.test(ua);
  const isWin = /Windows/.test(ua);
  const isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isSafari = /Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua);
  return { isMac, isWin, isIOS, isSafari };
}

/** 오류 이름 + 플랫폼별 해결 순서 (NotFoundError 같은 기술 코드는 화면에 안 쓰고, '진단 정보 복사'에만 들어감) */
export function describeCameraError(err) {
  const name = err?.name || '';
  const p = platformHint();
  if (!window.isSecureContext) {
    return '카메라는 HTTPS(또는 localhost)에서만 사용할 수 있습니다.\n배포된 주소(https://)로 열거나, README의 HTTPS 개발 서버 안내를 참고하세요.';
  }
  if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') {
    const steps = p.isIOS ? '설정 > Safari > 카메라를 "허용"으로 바꾼 뒤 새로고침하세요.'
      : p.isSafari ? 'Safari 메뉴 > 이 웹 사이트 설정 > 카메라를 "허용"으로 바꾸세요.'
      : '주소창 왼쪽의 자물쇠(또는 카메라) 아이콘 > 카메라 "허용"으로 바꾸고 새로고침하세요.';
    const os = p.isWin ? '\nWindows: 설정 > 개인 정보 및 보안 > 카메라에서 "카메라 액세스"와 "앱이 카메라에 액세스하도록 허용"을 켜세요 (데스크톱 앱 항목에 브라우저 포함).'
      : p.isMac ? '\nmacOS: 시스템 설정 > 개인정보 보호 및 보안 > 카메라에서 사용 중인 브라우저를 켜세요.' : '';
    return `카메라 권한이 거부되었습니다.\n${steps}${os}`;
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return '연결된 카메라를 찾지 못했습니다.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError' || name === 'TimeoutError') {
    return `카메라를 열 수 없습니다. 다른 프로그램이 카메라를 쓰고 있을 가능성이 큽니다.\nZoom, Teams, 카카오톡, 카메라 앱, OBS 등을 완전히 종료하고(트레이 아이콘까지), 브라우저의 다른 탭에서 카메라를 쓰고 있지 않은지 확인한 뒤 "다시 시도"를 누르세요.${p.isWin ? '\n그래도 안 되면 Windows 설정 > 개인 정보 및 보안 > 카메라에서 접근을 켜고, 브라우저를 완전히 껐다 켜세요.' : ''}`;
  }
  if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
    return `선택한 카메라를 쓸 수 없습니다.\n아래 목록에서 다른 카메라를 고른 뒤 다시 시도하세요.`;
  }
  return `카메라를 시작할 수 없습니다.\n아래 목록에서 카메라를 직접 고르거나, 브라우저를 Chrome/Edge 최신 버전으로 바꿔 보세요.`;
}
