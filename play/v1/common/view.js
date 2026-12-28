// 새 게임 화면 13개가 같이 쓰는 그리기 (2026-12-23 정리). 게임마다 look.js 가 View 를 이어받아 decor(놓기), zones(매 장면), fx(일이 생길 때)만 채운다.
// 정사영이라 떨어지는 속도는 화면 위아래가 같다 (진짜 원근이면 가까운 퍽이 70% 넘게 빨라 보임).
import * as THREE from '../../../src/vendor/three/three.js'; // 쓰는 것만 추린 묶음: 새 THREE.이름을 쓰면 tools/build-three.mjs 로 다시 만든다
import { HALF, LEN } from './rules.js';

export { THREE };
export const COL = { blue: 0x1666c5, red: 0xd4262e, yellow: 0xffc72c, white: 0xffffff };
const asset = (f) => new URL('./assets/' + f, import.meta.url).href;
const TILT = THREE.MathUtils.degToRad(27); // 판을 살짝 눕혀 퍽 옆면과 판 두께가 보이게

// 아케이드만 쓰는 사다리꼴: key 윗변이 줄어드는 비율, far { U, Dh } 판 위끝 너머 점점 눌리는 얼음 (board-far.js 가 켠다)
export const warp = { key: 0, far: null };
export const sAt = (z) => 1 - warp.key * (HALF - z) / LEN;
/** 판 위 z 자리의 [가로 비율, 그릴 z] */
export function wz(z) {
  const F = warp.far;
  if (!F || z >= -HALF) return [sAt(z), z];
  const u = -HALF - z, d = F.Dh * (1 - Math.exp(-u / F.Dh));
  return [Math.max(0.04, (1 - warp.key) - warp.key / LEN * d), -HALF - d];
}

// ---------- 무늬 ----------
// ---------- 무늬 ----------
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// 고급판 얼음: 조금 차분한 색, 먼 쪽이 살짝 어둡고, 테두리 밑 그늘, 가운데 옅은 로고
function iceTexturePremium() {
  return canvasTex(2048, 2048 * LEN, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#cfdbe8'); grd.addColorStop(0.45, '#e1e9f2'); grd.addColorStop(1, '#e9f0f6');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    const sheen = g.createRadialGradient(w / 2, h * 0.55, 0, w / 2, h * 0.55, w * 0.55);
    sheen.addColorStop(0, 'rgba(255,255,255,0.35)'); sheen.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sheen; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      g.strokeStyle = Math.random() < 0.6 ? 'rgba(255,255,255,0.6)' : 'rgba(90,120,160,0.13)';
      g.lineWidth = Math.random() * 1.6 + 0.3;
      const x = Math.random() * w, y = Math.random() * h, a = Math.random() * Math.PI, l = 50 + Math.random() * 360;
      g.beginPath(); g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (Math.random() - 0.5) * 60, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    for (let i = 0; i < 4200; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.22})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    // 테두리 밑 그늘
    const r = (0.045 / 1) * w;
    g.save(); g.beginPath(); g.roundRect(0, 0, w, h, r); g.clip();
    g.shadowColor = 'rgba(5,11,24,0.55)'; g.shadowBlur = 70;
    g.lineWidth = 80; g.strokeStyle = '#0b1b33';
    g.beginPath(); g.roundRect(-40, -40, w + 80, h + 80, r + 40); g.stroke();
    g.restore();
  });
}
export function rr(p, w, h, r) {
  const x = -w / 2, y = -h / 2;
  p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r);
  p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r);
  p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y);
  return p;
}
function ringShape(w1, h1, r1, w2, h2, r2) {
  const s = rr(new THREE.Shape(), w1, h1, r1);
  s.holes.push(rr(new THREE.Path(), w2, h2, r2));
  return s;
}
// 둥근 모서리 (얼음과 테두리를 잘라 냄)
function roundAlpha(w, h, r) {
  const t = canvasTex(1024, Math.round(1024 * h / w), (g, W, H) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff';
    g.beginPath(); g.roundRect(0, 0, W, H, (r / w) * W); g.fill();
  });
  t.colorSpace = THREE.NoColorSpace; return t;
}
export function radial(stops) {
  return canvasTex(256, 256, (g, w) => {
    const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    for (const [k, c] of stops) grd.addColorStop(k, c);
    g.fillStyle = grd; g.fillRect(0, 0, w, w);
  });
}

// 퍽 그림: ChatGPT 꾸러미의 Blender 그림 중 32도 (판 기울기 27도와 가장 가까움). FOOT: 바닥에 닿는 자리(위에서 px)
const FOOT = { me: 178.7614, red: 178.7614, coin: 166.8551 };
const PX = 320, DIA = 272.3404;

class Kit {
  constructor(kinds) {
    this.blob = new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(5,11,24,0.55)'], [0.5, 'rgba(5,11,24,0.22)'], [1, 'rgba(5,11,24,0)']]), transparent: true, depthWrite: false });
    this.blobGeo = new THREE.PlaneGeometry(1, 0.8).rotateX(-Math.PI / 2);
    this.mats = {};
    for (const k of kinds) this.sprite(k); // 처음 나올 때 비어 보이지 않게 미리
  }
  sprite(kind) {
    if (this.mats[kind]) return this.mats[kind];
    const map = new THREE.TextureLoader().load(asset(kind + '.webp')); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    return this.mats[kind] = new THREE.SpriteMaterial({ map, depthTest: false, depthWrite: false });
  }
  /** 퍽이나 코인 하나: 바닥 그림자 + 그림 */
  make(kind, r) {
    const g = new THREE.Group();
    const sh = new THREE.Mesh(this.blobGeo, this.blob); sh.scale.setScalar(r * 2.5); sh.position.set(0, 0.0015, r * 0.15); sh.renderOrder = 1;
    const s = new THREE.Sprite(this.sprite(kind));
    s.center.set(0.5, 1 - FOOT[kind] / PX); s.scale.setScalar((PX / DIA) * r * 2); s.renderOrder = 2;
    g.add(sh, s); return g;
  }
}

// ---------- 판 위에 놓는 것 ----------
/** 바닥에 눕힌 반투명 도형 */
export const decal = (geo, color, opacity, y = 0) => {
  const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  m.position.y = y; m.renderOrder = 1; return m;
};
/** 놓인 자리를 사다리꼴로: 가로와 높이를 먼 쪽일수록 좁힌다 */
export function bake(m) {
  m.updateMatrix();
  m.geometry = m.geometry.clone().applyMatrix4(m.matrix);
  m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1);
  const p = m.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) { const [k, z] = wz(p.getZ(i)); p.setX(i, p.getX(i) * k); p.setY(i, p.getY(i) * k); p.setZ(i, z); }
  p.needsUpdate = true; m.geometry.computeBoundingSphere();
  return m;
}
export const flat = (w, h, mat, x, y, z, sx = 4, sz = 24) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, sx, sz).rotateX(-Math.PI / 2), mat); m.position.set(x, y, z); return bake(m); };

/** 시작 원: 옅은 바닥, 테두리, 차오르는 고리 */
export function goalRing(r) {
  const g = new THREE.Group();
  const f = (geo, mat) => { const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), mat); m.position.y = 0.002; g.add(m); return m; };
  f(new THREE.CircleGeometry(r, 64), new THREE.MeshBasicMaterial({ color: COL.blue, transparent: true, opacity: 0.16, depthWrite: false }));
  f(new THREE.RingGeometry(r * 0.93, r, 96), new THREE.MeshBasicMaterial({ color: COL.blue }));
  g.userData = { r, prog: f(new THREE.RingGeometry(r * 1.07, r * 1.17, 96, 1, Math.PI / 2, 0.001), new THREE.MeshBasicMaterial({ color: COL.blue })) };
  return g;
}
export function setProgress(ring, p) {
  const { r, prog } = ring.userData;
  prog.geometry.dispose();
  prog.geometry = new THREE.RingGeometry(r * 1.07, r * 1.17, 96, 1, Math.PI / 2, Math.max(0.001, p * Math.PI * 2)).rotateX(-Math.PI / 2);
}

export const T = 0.015, R = 0.045; // 테두리 두께, 모서리 둥글기
export const rimMat = () => new THREE.MeshPhysicalMaterial({ color: 0x0a1931, roughness: 0.55, metalness: 0, specularIntensity: 0.35, clearcoat: 0.35, clearcoatRoughness: 0.25, envMapIntensity: 0.12 });
export const pinMat = () => new THREE.MeshBasicMaterial({ color: 0x3a78c9, transparent: true, opacity: 0.6 });
// 판: 둥글게 깎인 입체 테두리(은은한 광택), 안쪽 가는 파란 선, 판 아래 그림자
function board(s) {
  const shadow = new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(0,0,0,0.5)'], [0.6, 'rgba(0,0,0,0.22)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false });
  s.add(flat(1.5, LEN + 0.34, shadow, 0, -0.035, 0.05, 4, 12));
  const W = 1 + 2 * T, D = LEN + 2 * T;
  const rim = new THREE.ExtrudeGeometry(ringShape(W, D, R + T, 1 - 0.004, LEN - 0.004, R), { depth: 0.022, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 3, curveSegments: 24 });
  rim.rotateX(-Math.PI / 2); rim.translate(0, -0.022, 0);
  s.add(bake(new THREE.Mesh(rim, rimMat())));
  const pin = new THREE.ShapeGeometry(ringShape(1 + T + 0.0025, LEN + T + 0.0025, R + T / 2 + 0.001, 1 + T - 0.0025, LEN + T - 0.0025, R + T / 2 - 0.001), 28);
  pin.rotateX(-Math.PI / 2);
  const pinM = new THREE.Mesh(pin, pinMat()); pinM.position.y = 0.0062;
  s.add(bake(pinM));
  s.add(flat(1, LEN, new THREE.MeshBasicMaterial({ color: 0xffffff, map: iceTexturePremium(), alphaMap: roundAlpha(1, LEN, R), alphaTest: 0.5 }), 0, 0, 0, 16, 64));
}

// ---------- 화면 ----------
export class View {
  static items = []; // 내 퍽 말고 나오는 것
  constructor(canvas, hudEl, game, sound) {
    this.canvas = canvas; this.hud = hudEl; this.game = game; this.sound = sound;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.r.setPixelRatio(Math.min(2, devicePixelRatio));
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 20);
    this.ray = new THREE.Raycaster(); this.ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    const s = this.scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(this.r);
    s.environment = pm.fromScene(new THREE.RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.55; pm.dispose(); // 바탕은 페이지의 어두운 조명 그라데이션
    s.add(new THREE.HemisphereLight(0xdfe9ff, 0x0b1b33, 0.6));
    const key = new THREE.DirectionalLight(0xfff4e6, 1.3); key.position.set(-0.5, 2, 1.4); s.add(key);
    this.board(s);
    this.decor(s, game);
    this.kit = new Kit(this.constructor.items);
    this.me = this.kit.make('me', game.rShow); s.add(this.me);
    const f = game.face(); this.ring = goalRing(f.r); this.put(this.ring, f.x, f.z); s.add(this.ring);
    this.rings = Array.from({ length: 8 }, () => {
      const m = decal(new THREE.RingGeometry(0.86, 1, 64), COL.yellow, 0, 0.003); s.add(m);
      return { m, t0: -1e9, ms: 1, z: 0, size: 1 };
    });
    const sp = new THREE.BufferGeometry(); this.spPos = new Float32Array(30 * 3); sp.setAttribute('position', new THREE.BufferAttribute(this.spPos, 3));
    this.spray = new THREE.Points(sp, new THREE.PointsMaterial({ color: 0xffffff, size: 3, sizeAttenuation: false, transparent: true, opacity: 0.95, depthWrite: false }));
    s.add(this.spray); this.sparks = [];
    this.objs = new Map(); // 코인, 빨간 퍽 -> 그림
    this.resize();
  }

  // 게임마다 채우는 것
  board(s) { board(s); }
  decor() {}
  zones() {}
  fx() { return false; } // 이 게임만의 연출을 했으면 true

  /** 판 위 자리에 놓기 */
  put(o, x, z, base = 1) { const [k, z2] = wz(z); o.position.set(x * k, 0, z2); o.scale.setScalar(k * base); }

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.r.setSize(w, h, false);
    this.aspect = w / h; this.place();
  }

  // 판 전체가 화면에 꽉 차되 위쪽 점수판 자리는 비운다
  place() {
    const a = this.aspect, cam = this.cam, F = warp.far;
    cam.position.set(0, Math.cos(TILT) * 4, Math.sin(TILT) * 4); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    const pts = [];
    const e = T + 0.006;
    for (const sx of [-1, 1]) {
      pts.push([sx * (0.5 + e), -0.022, HALF + e + 0.012]);
      if (!F) pts.push([sx * (0.5 + e), 0, -HALF - e]);
    }
    if (F) pts.push([0, 0, -HALF - F.U]);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y, z] of pts) {
      const [k, z2] = wz(z), q = new THREE.Vector3(x * k, y * k, z2).applyMatrix4(cam.matrixWorldInverse);
      x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y);
    }
    const [YT, YB] = F ? [1.03, -0.97] : a < 1.5 ? [0.6, -0.95] : [0.72, -0.93], XM = 0.975, want = (YT + YB) / 2;
    const hh = Math.max((y1 - y0) / (YT - YB), (x1 - x0) / (2 * XM * a));
    const cy = F ? y0 - YB * hh : (y0 + y1) / 2 - want * hh; // 먼 얼음 안은 내 쪽 끝을 고정 (가로가 모자라면 먼 끝이 화면 밖으로)
    cam.left = -hh * a; cam.right = hh * a; cam.top = cy + hh; cam.bottom = cy - hh;
    cam.updateProjectionMatrix();
    // 먼 끝(수평선)의 높이를 CSS 로 (안개 띠, 세로 화면 위쪽 자리)
    if (F) {
      const y = (1 - new THREE.Vector3(0, 0, wz(-HALF - F.U)[1]).project(cam).y) / 2, css = this.canvas.parentElement.style;
      css.setProperty('--rt', (y * this.canvas.clientHeight).toFixed(1) + 'px'); css.setProperty('--hz', (y * 100).toFixed(2) + '%');
    }
  }

  /** 화면 좌표 -> 판 좌표 */
  pointer(cx, cy) {
    const b = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1), this.cam);
    const p = new THREE.Vector3();
    if (!this.ray.ray.intersectPlane(this.ground, p)) return null;
    const wx = p.x; p.xAt = (z) => wx / sAt(z); p.x = p.xAt(p.z); return p;
  }

  /** 판 위 자리가 화면에서 어디인지 (왼쪽, 위에서 몇 %) */
  spot(x, z) {
    const [k, z2] = wz(z), p = new THREE.Vector3(x * k, 0.02, z2).project(this.cam);
    return [((p.x + 1) / 2) * 100, ((1 - p.y) / 2) * 100];
  }

  /** 떠오르는 글자 */
  label(x, z, text, cls, ms) {
    if (cls !== 'big') { const on = this.hud.querySelectorAll('.pop:not(.big)'); if (on.length >= 2) on[0].remove(); }
    const [left, top] = this.spot(x, z);
    const el = document.createElement('b'); el.className = 'pop ' + cls; el.textContent = text;
    el.style.left = left + '%'; el.style.top = top + '%';
    el.style.animationDuration = ms + 'ms';
    this.hud.appendChild(el); setTimeout(() => el.remove(), ms);
  }

  /** 퍼지는 고리 */
  ringAt(x, z, color, ms, now, size = 1) {
    const slot = this.rings.reduce((a, b) => (a.t0 < b.t0 ? a : b));
    slot.m.material.color.setHex(color); slot.t0 = now; slot.ms = ms; slot.z = z; slot.size = size;
    slot.m.position.x = x * sAt(z); slot.m.position.z = z;
  }

  /** 얼음 가루 */
  burst(x, z, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 0.08 + Math.random() * 0.1;
      this.sparks.push({ x, y: 0.006, z, vx: Math.cos(a) * v, vy: 0.05 + Math.random() * 0.08, vz: Math.sin(a) * v * 0.6, life: 0.24 + Math.random() * 0.08, age: 0 });
    }
  }

  effect(e, now) {
    const { type, x, z, text } = e;
    if (this.fx(e, now)) return;
    if (type === 'coin') { this.ringAt(x, z, COL.yellow, 300, now); this.label(x, z - 0.03, text, 'gold', 600); this.burst(x, z, 5); this.sound('coin'); }
    if (type === 'hit') { this.ringAt(x, z, COL.red, 300, now); this.label(x, z - 0.035, text, 'red', 600); this.sound('hit'); }
    if (type === 'touch') { this.ringAt(x, z, 0xffffff, 200, now, 0.6); this.sound('zone'); } // 2026-12-19 운영자: 파란 구역에 들어가면 또렷한 두 음
    if (type === 'tgt') { this.ringAt(x, z, 0xffffff, 260, now, 1.4); this.sound('ting'); }
    if (type === 'gate') { this.ringAt(x, z, 0xffffff, 220, now, 1.1); this.sound('ting'); }
    if (type === 'lap') { this.ringAt(0, 0, COL.yellow, 420, now, 2); this.sound('combo'); }
    if (type === 'cone' || type === 'wrong') { this.ringAt(x, z, COL.red, 300, now, 1.4); this.label(x, z - 0.05, text, 'red', 650); this.sound('hit'); }
    if (type === 'move' || type === 'up') this.sound('up');
    if (type === 'fever' || type === 'combo') this.sound('combo'); // 불꽃은 판 위에 아무것도 안 띄움 (점수판 연속 칸 x2와 소리만, 12/19)
    if (type === 'start') { this.label(x, z, text, 'big', 800); this.sound('go'); }
    if (type === 'beep' || type === 'end') this.sound(type);
  }

  frame(dt, now) {
    const g = this.game, wait = g.phase === 'ready' || g.phase === 'count' || !!g.holdOn;
    this.put(this.me, g.me.x, g.me.z);
    this.me.visible = g.phase !== 'end' && !(g.inv && Math.floor(now / 90) % 2); // 부딪힌 뒤 무적 동안 깜빡임
    this.ring.visible = wait;
    if (wait) setProgress(this.ring, g.holdOn ? g.holdT / 1.5 : g.phase === 'count' ? 1 : g.hold / 2);
    this.zones(g, now);

    for (const [o, m] of this.objs) if (!g.items.includes(o)) { this.scene.remove(m); this.objs.delete(o); }
    for (const o of g.items) {
      let m = this.objs.get(o);
      if (!m) { m = this.kit.make(o.kind, o.kind === 'coin' ? g.rCoin : g.rRed); this.scene.add(m); this.objs.set(o, m); }
      this.put(m, o.x, o.z, o.gone ? 1 - Math.min(1, o.goneT / 0.2) : 1);
      this.item?.(o, m, now);
    }

    for (const e of g.events) this.effect(e, now);
    g.events.length = 0;

    for (const s of this.rings) {
      const k = (now - s.t0) / s.ms, on = k >= 0 && k < 1;
      s.m.material.opacity = on ? 0.95 * (1 - k) : 0;
      if (on) s.m.scale.setScalar(g.rShow * (1.5 + k * 1.4) * sAt(s.z) * s.size);
    }
    let n = 0;
    this.sparks = this.sparks.filter((s) => (s.age += dt) < s.life);
    for (const s of this.sparks) { s.x += s.vx * dt; s.z += s.vz * dt; s.y += s.vy * dt; s.vy -= 0.5 * dt; if (n < 30) { const k = sAt(s.z); this.spPos.set([s.x * k, Math.max(0.004, s.y) * k, s.z], n * 3); n++; } }
    this.spray.geometry.setDrawRange(0, n); this.spray.geometry.attributes.position.needsUpdate = true;
    this.r.render(this.scene, this.cam);
  }
}
