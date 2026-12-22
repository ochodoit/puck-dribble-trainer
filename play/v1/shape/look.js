// 중계 원근 다섯 가지. 판은 ChatGPT 예시처럼 윗변이 30% 짧은 사다리꼴.
// 진짜 카메라 원근이 아니라 '가로만 좁히는' 원근이라, 떨어지는 속도는 화면 위아래가 같다.
// (진짜 원근으로 같은 사다리꼴을 만들면 가까운 퍽이 70% 넘게 빨라 보임, 회의 1차 걱정)
import * as THREE from '../../../src/vendor/three/three.module.js';
import { RoomEnvironment } from '../../../src/vendor/three/addons/RoomEnvironment.js';
import { TessellateModifier } from '../../../src/vendor/three/addons/TessellateModifier.js';
import { HALF, LEN, ZONE_TOP, SHOW, setShape, BOX, ZONE, TARGET_R, GATE_R, CONE_R, GATES, CONES } from './game.js';

export const COL = {
  navy: 0x0b1b33, deep: 0x050b18, ice: 0xe8f1f8, yellow: 0xffc72c,
  blue: 0x1666c5, red: 0xd4262e, white: 0xffffff,
};
export let KEY = 0.30; // 윗변이 아랫변보다 줄어드는 비율 (이 판은 0: 원근 없음)
export const sAt = (z) => 1 - KEY * (HALF - z) / LEN;
const TILT = 27; // 판을 살짝 눕혀 퍽 옆면과 판 두께가 보이게 (정사영)
// 판 위쪽 너머 '먼 얼음': 판 안은 지금과 같고, 판 위로는 얼음이 이어지며 점점 눌린다.
// 옆선은 판의 사다리꼴 옆선을 그대로 곧게 이어 가고(beta 를 주면 안쪽으로 휘어 수평선처럼),
// 먼 퍽은 천천히 오다가 판 위끝에서 지금 속도가 된다 (속도가 끊기지 않게 d'(0) = 1).
let F = null, ZONED = true;
export function wz(z) {
  if (!F || z >= -HALF) return [sAt(z), z];
  const u = -HALF - z, d = F.Dh * (1 - Math.exp(-u / F.Dh));
  return [Math.max(0.04, (1 - KEY) - KEY / LEN * d - F.beta * d * d), -HALF - d];
}

// hud: 중계 그래픽 자리. top 위 가운데, bottom 아래 자막, corner 왼쪽 위, jumbo 경기장 전광판
const F1 = { look: 'f1', hud: 'split', premium: true, far: { U: 0.48, Dh: 0.33, beta: 0 }, fit: [1.03, -0.97], fog: 'top' };
const QB = { look: 'f1', hud: 'split', premium: true, key: 0, shape: 0.5625, fit: [0.72, -0.93], fitNarrow: [0.6, -0.95], fog: '', zone: false };
export const LOOKS = {
  v1: { ...QB, name: '모양 따라가기 1차 완성', mode: 's2' },
};
export const shapeOf = (k) => LOOKS[k].shape;
const FIT = { top: [0.74, -0.97], bottom: [0.95, -0.70], corner: [0.77, -0.97], jumbo: [0.96, -0.97] };

// ---------- 무늬 ----------
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.userData.ctx = c.getContext('2d');
  return t;
}
function iceTexture() {
  return canvasTex(2048, 1152, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#e4edf6'); grd.addColorStop(0.5, '#eef5fb'); grd.addColorStop(1, '#e8f0f7');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 340; i++) {
      g.strokeStyle = Math.random() < 0.55 ? 'rgba(255,255,255,0.75)' : 'rgba(110,140,180,0.15)';
      g.lineWidth = Math.random() * 1.8 + 0.3;
      const x = Math.random() * w, y = Math.random() * h, a = Math.random() * Math.PI, l = 50 + Math.random() * 340;
      g.beginPath(); g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (Math.random() - 0.5) * 60, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    for (let i = 0; i < 3600; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.25})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  });
}
// 고급판 얼음: 조금 차분한 색, 먼 쪽이 살짝 어둡고, 테두리 밑 그늘, 가운데 옅은 로고
function iceTexturePremium() {
  return canvasTex(2048, Math.round(2048 * LEN), (g, w, h) => {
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
// 먼 얼음까지 이어진 한 장 얼음 (캔버스 위 = 가장 먼 끝). 아래 두 모서리만 둥글고 옆과 아래에만 그늘.
function iceTextureFar(Ue) {
  const LT = LEN + Ue, W = 1024, H = Math.round(1024 * LT);
  const yTop = (Ue / LT) * H; // 판 위끝
  return canvasTex(W, H, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#93a8c0'); grd.addColorStop(Math.max(0.01, yTop / h * 0.55), '#b4c5d8');
    grd.addColorStop(yTop / h, '#cddaE7'.toLowerCase()); grd.addColorStop(yTop / h + (1 - yTop / h) * 0.45, '#e1e9f2'); grd.addColorStop(1, '#e9f0f6');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    const cy = yTop + (HALF / LT) * h * 1.1;
    const sheen = g.createRadialGradient(w / 2, cy, 0, w / 2, cy, w * 0.55);
    sheen.addColorStop(0, 'rgba(255,255,255,0.32)'); sheen.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sheen; g.fillRect(0, 0, w, h);
    const n = Math.round(220 * LT / LEN);
    for (let i = 0; i < n; i++) {
      g.strokeStyle = Math.random() < 0.6 ? 'rgba(255,255,255,0.55)' : 'rgba(90,120,160,0.13)';
      g.lineWidth = Math.random() * 1 + 0.3;
      const x = Math.random() * w, y = Math.random() * h, a = Math.random() * Math.PI, l = 25 + Math.random() * 180;
      g.beginPath(); g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (Math.random() - 0.5) * 30, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    for (let i = 0; i < 2400 * LT / LEN; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.2})`; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); }
    // 옆과 아래 테두리 밑 그늘 (위쪽은 이어지니 그늘 없음)
    const r = 0.045 * w;
    g.save(); g.beginPath(); g.roundRect(0, -200, w, h + 200, [0, 0, r, r]); g.clip();
    g.shadowColor = 'rgba(5,11,24,0.5)'; g.shadowBlur = 35;
    g.lineWidth = 40; g.strokeStyle = '#0b1b33';
    g.beginPath(); g.roundRect(-20, -400, w + 40, h + 420, [0, 0, r + 20, r + 20]); g.stroke();
    g.restore();
  });
}
function bottomRoundAlpha(w, h, r) {
  const t = canvasTex(512, Math.round(512 * h / w), (g, W, H) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff';
    const rr = (r / w) * W; g.beginPath(); g.roundRect(0, -rr, W, H + rr, [0, 0, rr, rr]); g.fill();
  });
  t.colorSpace = THREE.NoColorSpace; return t;
}
// 둥근 사각형 길을 잘게 나눈 점으로 (길쭉한 옆선도 휘게 펼 수 있도록)
function rrp(p, x0, y0, x1, y1, r) {
  const pts = [[x0 + r, y0]];
  const seg = (ax, ay, bx, by) => { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.015)); for (let i = 1; i <= n; i++) pts.push([ax + (bx - ax) * i / n, ay + (by - ay) * i / n]); };
  const arc = (cx, cy, a0) => { for (let i = 1; i <= 10; i++) { const a = a0 + (i / 10) * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
  seg(x0 + r, y0, x1 - r, y0); arc(x1 - r, y0 + r, -Math.PI / 2);
  seg(x1, y0 + r, x1, y1 - r); arc(x1 - r, y1 - r, 0);
  seg(x1 - r, y1, x0 + r, y1); arc(x0 + r, y1 - r, Math.PI / 2);
  seg(x0, y1 - r, x0, y0 + r); arc(x0 + r, y0 + r, Math.PI);
  pts.pop();
  p.moveTo(...pts[0]); for (const q of pts.slice(1)) p.lineTo(...q);
  return p;
}

function rr(p, w, h, r) {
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
function radial(stops) {
  return canvasTex(256, 256, (g, w) => {
    const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    for (const [k, c] of stops) grd.addColorStop(k, c);
    g.fillStyle = grd; g.fillRect(0, 0, w, w);
  });
}

// ChatGPT 꾸러미의 Blender 그림 중 32도 (판 기울기 27도와 가장 가까움). 기준점은 anchors.json.
const SPRITES = {
  me: { file: './assets/C-black.png', ay: 178.7614 },
  red: { file: './assets/C-red.png', ay: 178.7614 },
  coin: { file: './assets/C-coin.png', ay: 166.8551 },
};
const PX = 320, DIA = 272.3404;

// + 코인 그림에서 + 를 지우고(같은 줄의 양쪽 노란 면으로 메우고 세로로 고르게) 남색 C 를 윗면 기울기대로 눌러 그림
function coinC(file) {
  const c = document.createElement('canvas'); c.width = 320; c.height = 320;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const img = new Image();
  img.onload = async () => {
    try { await document.fonts.load('800 168px Poppins'); } catch (e) { /* 글꼴 없어도 그림 */ }
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const id = g.getImageData(0, 0, 320, 320), d = id.data, cx = 160, cy = 148, rx = 104, ry = 92;
    const inFace = (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
    const isFace = (i) => d[i] > 238 && d[i + 1] > 195 && d[i + 2] < 140;
    for (let y = 60; y < 240; y++) {
      let x = 40;
      while (x < 280) {
        if (inFace(x, y) && !isFace((y * 320 + x) * 4)) {
          let a = x - 1; while (a > 0 && !isFace((y * 320 + a) * 4)) a--;
          let b = x + 1; while (b < 319 && !isFace((y * 320 + b) * 4)) b++;
          const A = (y * 320 + a) * 4, B = (y * 320 + b) * 4;
          for (let k = x; k < b; k++) { const t = (k - a) / (b - a), j = (y * 320 + k) * 4; for (let ch = 0; ch < 3; ch++) d[j + ch] = d[A + ch] * (1 - t) + d[B + ch] * t; d[j + 3] = 255; }
          x = b;
        } else x++;
      }
    }
    const cp = new Uint8ClampedArray(d);
    for (let y = 62; y < 238; y++) for (let x = 42; x < 278; x++) { if (!inFace(x, y)) continue; const j = (y * 320 + x) * 4; for (let ch = 0; ch < 3; ch++) { let sum = 0; for (let k = -3; k <= 3; k++) sum += cp[((y + k) * 320 + x) * 4 + ch]; d[j + ch] = sum / 7; } }
    g.putImageData(id, 0, 0);
    g.save(); g.translate(cx, cy + 4); g.scale(1, 0.86);
    g.font = '800 168px Poppins, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(120,70,0,0.35)'; g.fillText('C', 3, 7);
    g.fillStyle = '#2b3750'; g.fillText('C', 0, 0);
    g.fillStyle = '#1b2742'; g.fillText('C', 0, 2);
    g.restore(); tex.needsUpdate = true;
  };
  img.src = file;
  return tex;
}

class Kit {
  constructor() {
    this.ice = iceTexture();
    this.blob = new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(5,11,24,0.55)'], [0.5, 'rgba(5,11,24,0.22)'], [1, 'rgba(5,11,24,0)']]), transparent: true, depthWrite: false });
    this.blobGeo = new THREE.PlaneGeometry(1, 0.8).rotateX(-Math.PI / 2);
    this.spr = {};
    const ld = new THREE.TextureLoader();
    for (const [k, s] of Object.entries(SPRITES)) {
      if (k === 'coin') { this.spr.coin = new THREE.SpriteMaterial({ map: coinC(s.file), depthTest: false, depthWrite: false }); continue; }
      const t = ld.load(s.file); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      this.spr[k] = new THREE.SpriteMaterial({ map: t, depthTest: false, depthWrite: false });
    }
  }
  make(kind, r) {
    const g = new THREE.Group();
    const sh = new THREE.Mesh(this.blobGeo, this.blob); sh.scale.setScalar(r * 2.5); sh.position.set(0, 0.0015, r * 0.15); sh.renderOrder = 1; g.add(sh);
    const s = new THREE.Sprite(this.spr[kind]);
    s.center.set(0.5, 1 - SPRITES[kind].ay / PX); s.scale.setScalar((PX / DIA) * r * 2); s.renderOrder = 2;
    g.add(s); g.userData.r = r;
    if (kind === 'coin') {
      const gm = new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(255,230,140,0.95)'], [0.4, 'rgba(255,199,44,0.5)'], [1, 'rgba(255,199,44,0)']]), transparent: true, depthWrite: false, depthTest: false });
      const w = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), gm);
      w.scale.setScalar(r * 7); w.position.y = 0.004; w.renderOrder = 1; w.visible = false; g.add(w); g.userData.glow = w;
    }
    if (kind === 'red') {
      if (!this.warnMat) this.warnMat = new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(255,90,90,0.95)'], [0.35, 'rgba(212,38,46,0.55)'], [1, 'rgba(212,38,46,0)']]), transparent: true, depthWrite: false, depthTest: false });
      const w = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.warnMat.clone());
      w.scale.setScalar(r * 6); w.position.y = 0.004; w.renderOrder = 1; w.visible = false; g.add(w); g.userData.warn = w;
    }
    return g;
  }
}

// 놓인 자리를 사다리꼴로: 가로와 높이를 먼 쪽일수록 좁힌다 (세로 자리는 그대로)
function bake(m) {
  m.updateMatrix();
  m.geometry = m.geometry.clone().applyMatrix4(m.matrix);
  m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1);
  const p = m.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) { const [k, z] = wz(p.getZ(i)); p.setX(i, p.getX(i) * k); p.setY(i, p.getY(i) * k); p.setZ(i, z); }
  p.needsUpdate = true; m.geometry.computeBoundingSphere();
  return m;
}
const flat = (w, h, mat, x, y, z, sx = 4, sz = 24) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, sx, sz).rotateX(-Math.PI / 2), mat); m.position.set(x, y, z); return bake(m); };

function goalRing(r) {
  const g = new THREE.Group();
  const f = (geo, mat) => { const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), mat); m.position.y = 0.002; g.add(m); return m; };
  f(new THREE.CircleGeometry(r, 64), new THREE.MeshBasicMaterial({ color: COL.blue, transparent: true, opacity: 0.16, depthWrite: false }));
  f(new THREE.RingGeometry(r * 0.93, r, 96), new THREE.MeshBasicMaterial({ color: COL.blue }));
  g.userData = { r, prog: f(new THREE.RingGeometry(r * 1.07, r * 1.17, 96, 1, Math.PI / 2, 0.001), new THREE.MeshBasicMaterial({ color: COL.blue })) };
  return g;
}
function setProgress(ring, p) {
  const { r, prog } = ring.userData;
  prog.geometry.dispose();
  prog.geometry = new THREE.RingGeometry(r * 1.07, r * 1.17, 96, 1, Math.PI / 2, Math.max(0.001, p * Math.PI * 2)).rotateX(-Math.PI / 2);
}

// 판: 둥근 얼음 + 진한 두꺼운 테두리 (ChatGPT 예시처럼)
const T = 0.015, R = 0.045;
function board(s, kit) {
  const deep = new THREE.MeshBasicMaterial({ color: COL.deep, alphaMap: roundAlpha(1 + 2 * T, LEN + 2 * T, R + T), alphaTest: 0.5 });
  s.add(flat(1 + 2 * T, LEN + 2 * T, deep, 0, -0.022, 0.012, 8, 48)); // 아래로 내려 두께처럼 보이게
  s.add(flat(1 + 2 * T, LEN + 2 * T, deep, 0, -0.0008, 0, 8, 48));
  s.add(flat(1, LEN, new THREE.MeshBasicMaterial({ map: kit.ice, alphaMap: roundAlpha(1, LEN, R), alphaTest: 0.5 }), 0, 0, 0, 16, 64));
  s.add(flat(1, HALF - ZONE_TOP, new THREE.MeshBasicMaterial({ color: COL.blue, transparent: true, opacity: 0.05, depthWrite: false }), 0, 0.0012, (ZONE_TOP + HALF) / 2, 4, 8));
  s.add(flat(1, 0.003, new THREE.MeshBasicMaterial({ color: COL.blue, transparent: true, opacity: 0.5, depthWrite: false }), 0, 0.0014, ZONE_TOP, 4, 1));
}

function crowd(s, color) {
  const seats = [];
  for (const side of [-1, 1]) for (let row = 0; row < 4; row++) for (let i = 0; i < 16; i++) seats.push([side * (0.58 + row * 0.04), 0.012 + row * 0.024, -HALF + 0.02 + i * (LEN - 0.04) / 15]);
  for (let row = 0; row < 4; row++) for (let i = 0; i < 30; i++) seats.push([-0.56 + i * 1.12 / 29, 0.012 + row * 0.024, -HALF - 0.075 - row * 0.04]);
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.024, 0.018, 0.024), new THREE.MeshStandardMaterial({ color, roughness: 0.85 }), seats.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  seats.forEach((p, i) => { const k = sAt(p[2]); m4.compose(new THREE.Vector3(p[0] * k, p[1] * k, p[2]), q, new THREE.Vector3(k, k, k)); im.setMatrixAt(i, m4); });
  s.add(im);
  s.add(flat(1.8, LEN + 0.6, new THREE.MeshBasicMaterial({ color: 0x081429 }), 0, -0.03, -0.05, 4, 24));
}

// S4: 흰 보드와 남색 캡, 유리, 먼 쪽 보드 광고판 (우리 이름만), 어두운 관중석
// 고급판 판: 둥글게 깎인 입체 테두리(은은한 광택), 안쪽 가는 파란 선, 판 아래 그림자
function boardPremium(s, kit) {
  const shadow = new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(0,0,0,0.5)'], [0.6, 'rgba(0,0,0,0.22)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false });
  s.add(flat(1.5, LEN + 0.34, shadow, 0, -0.035, 0.05, 4, 12));
  const W = 1 + 2 * T, D = LEN + 2 * T;
  const rim = new THREE.ExtrudeGeometry(ringShape(W, D, R + T, 1 - 0.004, LEN - 0.004, R), { depth: 0.022, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 3, curveSegments: 24 });
  rim.rotateX(-Math.PI / 2); rim.translate(0, -0.022, 0);
  const rimMat = new THREE.MeshPhysicalMaterial({ color: 0x0a1931, roughness: 0.55, metalness: 0, specularIntensity: 0.35, clearcoat: 0.35, clearcoatRoughness: 0.25, envMapIntensity: 0.12 });
  s.add(bake(new THREE.Mesh(rim, rimMat)));
  const pin = new THREE.ShapeGeometry(ringShape(1 + T + 0.0025, LEN + T + 0.0025, R + T / 2 + 0.001, 1 + T - 0.0025, LEN + T - 0.0025, R + T / 2 - 0.001), 28);
  pin.rotateX(-Math.PI / 2);
  const pinM = new THREE.Mesh(pin, new THREE.MeshBasicMaterial({ color: 0x3a78c9, transparent: true, opacity: 0.6 })); pinM.position.y = 0.0062;
  s.add(bake(pinM));
  s.add(flat(1, LEN, new THREE.MeshBasicMaterial({ color: 0xffffff, map: iceTexturePremium(), alphaMap: roundAlpha(1, LEN, R), alphaTest: 0.5 }), 0, 0, 0, 16, 64));
  if (!ZONED) return;
  s.add(flat(1, HALF - ZONE_TOP, new THREE.MeshBasicMaterial({ color: COL.blue, transparent: true, opacity: 0.045, depthWrite: false }), 0, 0.0012, (ZONE_TOP + HALF) / 2, 4, 8));
  s.add(flat(1, 0.0028, new THREE.MeshBasicMaterial({ color: COL.blue, transparent: true, opacity: 0.6, depthWrite: false }), 0, 0.0014, ZONE_TOP, 4, 1));
}

// 먼 얼음까지 이어진 판: 아래와 옆만 테두리, 위는 화면 끝(또는 수평선)까지 열려 있음
function boardFar(s, kit) {
  const Ue = F.U + 0.25, LT = LEN + Ue, zc = (HALF + (-HALF - Ue)) / 2;
  const shadow = new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(0,0,0,0.7)'], [0.6, 'rgba(0,0,0,0.3)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false });
  s.add(flat(1.5, LEN + 0.3, shadow, 0, -0.035, 0.07, 4, 12));
  // 테두리 (모양 좌표 y = -세계 z)
  const sh = rrp(new THREE.Shape(), -0.5 - T, -HALF - T, 0.5 + T, HALF + Ue + T, R + T);
  sh.holes.push(rrp(new THREE.Path(), -0.5 + 0.002, -HALF + 0.002, 0.5 - 0.002, HALF + Ue - 0.002, R));
  const rim = new THREE.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 3, curveSegments: 1 });
  rim.rotateX(-Math.PI / 2); rim.translate(0, -0.022, 0);
  const rimMat = new THREE.MeshPhysicalMaterial({ color: 0x0a1931, roughness: 0.55, metalness: 0, specularIntensity: 0.35, clearcoat: 0.35, clearcoatRoughness: 0.25, envMapIntensity: 0.12 });
  const tess = (g) => { const t = new TessellateModifier(0.02, 10).modify(g); t.computeVertexNormals(); return t; }; // 길쭉한 삼각형을 잘게 (휘는 옆선용)
  s.add(bake(new THREE.Mesh(F.beta ? tess(rim) : rim, rimMat)));
  const pinS = rrp(new THREE.Shape(), -0.5 - T / 2 - 0.0025, -HALF - T / 2 - 0.0025, 0.5 + T / 2 + 0.0025, HALF + Ue + T / 2 + 0.0025, R + T / 2 + 0.001);
  pinS.holes.push(rrp(new THREE.Path(), -0.5 - T / 2 + 0.0025, -HALF - T / 2 + 0.0025, 0.5 + T / 2 - 0.0025, HALF + Ue + T / 2 - 0.0025, R + T / 2 - 0.001));
  let pin = new THREE.ShapeGeometry(pinS); pin.rotateX(-Math.PI / 2); pin = tess(pin);
  const pinM = new THREE.Mesh(pin, new THREE.MeshBasicMaterial({ color: 0x3a78c9, transparent: true, opacity: 0.6 })); pinM.position.y = 0.0062;
  s.add(bake(pinM));
  s.add(flat(1, LT, new THREE.MeshBasicMaterial({ color: 0xffffff, map: iceTextureFar(Ue), alphaMap: bottomRoundAlpha(1, LT, R), alphaTest: 0.5 }), 0, 0, zc, 16, 160));
  if (!ZONED) return;
  s.add(flat(1, HALF - ZONE_TOP, new THREE.MeshBasicMaterial({ color: COL.blue, transparent: true, opacity: 0.045, depthWrite: false }), 0, 0.0012, (ZONE_TOP + HALF) / 2, 4, 8));
  s.add(flat(1, 0.0028, new THREE.MeshBasicMaterial({ color: COL.blue, transparent: true, opacity: 0.6, depthWrite: false }), 0, 0.0014, ZONE_TOP, 4, 1));
}

function boardsAds(s) {
  const white = new THREE.MeshStandardMaterial({ color: 0xf3f6fa, roughness: 0.55 });
  const cap = new THREE.MeshStandardMaterial({ color: COL.navy, roughness: 0.5 });
  const glass = new THREE.MeshBasicMaterial({ color: 0xcfe2f5, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide });
  const W = 0.008, o = T + W / 2;
  const walls = [[1 + 2 * o + W, W, 0, -HALF - o, 0.03, true], [W, LEN + 2 * o, -0.5 - o, 0, 0.022, true], [W, LEN + 2 * o, 0.5 + o, 0, 0.022, true], [1 + 2 * o + W, W, 0, HALF + o, 0.008, false]];
  for (const [w, d, x, z, h, gl] of walls) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d, 1, 1, 16), white); b.position.set(x, h / 2, z); s.add(bake(b));
    const c = new THREE.Mesh(new THREE.BoxGeometry(w + 0.004, 0.004, d + 0.004, 1, 1, 16), cap); c.position.set(x, h + 0.002, z); s.add(bake(c));
    if (gl) {
      const gh = 0.05, p = new THREE.Mesh(new THREE.PlaneGeometry(w > d ? w : d, gh, 1, 1), glass);
      p.position.set(x, h + 0.004 + gh / 2, z); if (d > w) p.rotation.y = Math.PI / 2; s.add(bake(p));
    }
  }
  const ad = canvasTex(2048, 64, (g, w, h) => {
    g.fillStyle = '#0b1b33'; g.fillRect(0, 0, w, h);
    g.font = '800 40px Sansita, Poppins, sans-serif'; g.textBaseline = 'middle';
    for (let i = 0; i < 4; i++) {
      const x = i * w / 4 + 30;
      g.fillStyle = i % 2 ? '#ffc72c' : '#ffffff';
      g.fillText(i % 2 ? 'puck-trainer.com' : 'PUCK DRIBBLE TRAINER', x, h / 2 + 2);
    }
  });
  const led = new THREE.Mesh(new THREE.PlaneGeometry(1 + 2 * o, 0.024, 8, 1), new THREE.MeshBasicMaterial({ map: ad }));
  led.position.set(0, 0.015, -HALF - o + W / 2 + 0.0015); s.add(bake(led));
  crowd(s, 0x16253f);
}

// S5: 어두운 경기장, 먼 쪽 위에 매달린 전광판, 조명. 경기 영역 밝기는 고르게.
function arena(s, view) {
  const jz = -HALF - 0.09, jy = 0.24;
  const k = sAt(jz);
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.3, 0.04), new THREE.MeshStandardMaterial({ color: 0x16243d, roughness: 0.6 }));
  body.position.set(0, jy, jz); s.add(bake(body));
  const tex = canvasTex(1536, 384, () => {});
  view.jumboTex = tex; view.jumboKey = '';
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.26), new THREE.MeshBasicMaterial({ map: tex }));
  scr.position.set(0, jy, jz + 0.0205); s.add(bake(scr));
  for (const x of [-0.4, 0.4]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.3, 0.008), new THREE.MeshBasicMaterial({ color: 0x0d1a30 })); c.position.set(x, jy + 0.3, jz); s.add(bake(c)); }
  const lamp = new THREE.SpriteMaterial({ map: radial([[0, 'rgba(255,246,222,1)'], [0.25, 'rgba(255,236,190,0.45)'], [1, 'rgba(255,236,190,0)']]), depthWrite: false });
  for (const x of [-0.86, -0.72, 0.72, 0.86]) { const l = new THREE.Sprite(lamp); l.position.set(x * k, (jy + 0.08) * k, jz); l.scale.setScalar(0.09); s.add(l); }
  const glow = new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(255,255,255,0.9)'], [0.4, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]), transparent: true, opacity: 0.35, depthWrite: false });
  for (const x of [-0.3, 0.3]) { const p = flat(0.06, 0.3, glow, x, 0.0009, -HALF * 0.55, 2, 8); p.renderOrder = 1; s.add(p); }
  crowd(s, 0x111d33);
  view.jumboPts = [[-0.58, jy + 0.155, jz], [0.58, jy + 0.155, jz]];
}

// ---------- 그리는 쪽 ----------
// 좁게 넓게 칸: 판 가로 10칸 중 지금 찍을 칸(진한 파랑)과 다음 칸(아주 옅게)만 보임. 테두리 없음.
// N1 은 진한 칸이 박자 시간만큼 위에서부터 줄어듦(남은 시간)
// 반응 타겟: 파란 원과 가운데 흰 점(진짜 타겟 모양, 실제 게임과 같음). 테두리 없음.
// R2 는 둘레에 링이 1초 동안 타겟 크기까지 줄며 남은 점수를 보여 줌(출발하면 그 자리에서 멈추고 흐려짐)
function reactTarget(s) {
  const mat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(TARGET_R, 48).rotateX(-Math.PI / 2), mat(COL.blue, 0.88));
  const dot = new THREE.Mesh(new THREE.CircleGeometry(TARGET_R * 0.3, 32).rotateX(-Math.PI / 2), mat(0xffffff, 1));
  dot.position.y = 0.0004; g.add(disc, dot); g.position.y = 0.0016; g.renderOrder = 1; s.add(g);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 64).rotateX(-Math.PI / 2), mat(COL.blue, 0.55));
  ring.position.y = 0.0015; ring.renderOrder = 1; ring.visible = false; s.add(ring);
  return { g, ring };
}

export class View {
  constructor(canvas, hudEl, sound) {
    this.canvas = canvas; this.hud = hudEl; this.sound = sound;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    const pm = new THREE.PMREMGenerator(this.r); this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    this.r.setPixelRatio(Math.min(2, devicePixelRatio));
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.kit = new Kit();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 20);
    this.aspect = 16 / 9;
    this.ray = new THREE.Raycaster(); this.ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  }

  use(key, game) {
    this.key = key; this.look = LOOKS[key]; this.game = game;
    const L = this.look; KEY = L.key ?? 0.30; F = L.far || null; ZONED = L.zone !== false; game.far = F ? F.U : 0;
    const s = this.scene = new THREE.Scene();
    if (L.premium) {
      s.background = null; s.environment = this.env; s.environmentIntensity = 0.55; // 바탕은 페이지의 어두운 조명 그라데이션
      s.add(new THREE.HemisphereLight(0xdfe9ff, 0x0b1b33, 0.6));
      const key = new THREE.DirectionalLight(0xfff4e6, 1.3); key.position.set(-0.5, 2, 1.4); s.add(key);
    } else {
      s.background = new THREE.Color(L.arena ? COL.deep : COL.navy);
      s.add(new THREE.HemisphereLight(0xf2f7ff, 0x223355, 1.7));
      const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(-0.6, 2, 1.4); s.add(sun);
    }
    this.jumboTex = null; this.jumboPts = null;
    if (L.boards) boardsAds(s);
    if (L.arena) arena(s, this);
    if (F) boardFar(s, this.kit); else if (L.premium) boardPremium(s, this.kit); else board(s, this.kit);
    // 8자: 게이트(파란 원, 테두리 없음), 콘(남색 원뿔에 흰 띠), 길 점(작은 파란 점)
    { const mat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
      this.gates = GATES.map(() => { const m = new THREE.Mesh(new THREE.CircleGeometry(GATE_R, 40).rotateX(-Math.PI / 2), mat(COL.blue, 0)); m.renderOrder = 1; s.add(m); return m; });
      // 방향 세모 (2026-12-19 운영자: 점선 대신 작은 세모로 갈 방향을). 뾰족한 쪽이 +x, 눕힌 뒤 y 축으로 돌려 방향을 맞춘다
      this.tris = Array.from({ length: 120 }, () => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.0078, 3).rotateX(-Math.PI / 2), mat(COL.blue, 0)); m.renderOrder = 1; m.visible = false; s.add(m); return m; });
      this.dots = Array.from({ length: 400 }, () => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.0042, 12).rotateX(-Math.PI / 2), mat(COL.blue, 0)); m.renderOrder = 1; m.visible = false; s.add(m); return m; });
      this.cones = CONES.map(() => {
        // 위에서 본 콘(작전판 그림처럼 납작하게): 닿는 범위 옅은 원, 남색 몸, 흰 띠, 남색 꼭지
        const g = new THREE.Group(), r = CONE_R;
        const body = new THREE.MeshBasicMaterial({ color: COL.red, transparent: true, opacity: 0.95, depthWrite: false });
        const foot = new THREE.Mesh(new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2), mat(COL.red, 0.1)); foot.position.y = 0.001;
        const cone = new THREE.Mesh(new THREE.CircleGeometry(r * 0.7, 48).rotateX(-Math.PI / 2), body); cone.position.y = 0.0018;
        const band = new THREE.Mesh(new THREE.RingGeometry(r * 0.34, r * 0.48, 48).rotateX(-Math.PI / 2), mat(0xffffff, 1)); band.position.y = 0.0022;
        g.renderOrder = 1;
        g.add(foot, cone, band); s.add(g); return { g, body };
      }); }
    this.me = this.kit.make('me', game.rMe * SHOW); s.add(this.me);
    const f0 = game.face(); this.ring = goalRing(f0.r); this.put(this.ring, f0.x, f0.z, 1); s.add(this.ring);
    this.rings = [];
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: COL.yellow, transparent: true, opacity: 0, depthWrite: false }));
      m.position.y = 0.003; m.renderOrder = 1; s.add(m); this.rings.push({ m, t0: -1e9, ms: 1, z: 0 });
    }
    const sp = new THREE.BufferGeometry(); this.spPos = new Float32Array(30 * 3); sp.setAttribute('position', new THREE.BufferAttribute(this.spPos, 3));
    this.spray = new THREE.Points(sp, new THREE.PointsMaterial({ color: 0xffffff, size: 3, sizeAttenuation: false, transparent: true, opacity: 0.95, depthWrite: false }));
    s.add(this.spray); this.sparks = [];
    this.objs = new Map(); this.sized = game.size;
    this.resize();
  }

  // C3: 출발 전과 출발 직후 0.4초, 날아갈 길을 빨간 점선으로
  path(o, m, now) {
    let ln = m.userData.line;
    if (!ln) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(14 * 3), 3));
      ln = new THREE.Line(geo, new THREE.LineDashedMaterial({ color: COL.red, dashSize: 0.012, gapSize: 0.009, transparent: true, depthTest: false }));
      ln.renderOrder = 1; this.scene.add(ln); m.userData.line = ln;
    }
    const age = this.game.t - o.launchAt;
    const op = o.warn ? 0.9 : Math.max(0, 0.9 - age / 0.4 * 0.9);
    ln.visible = op > 0 && !o.gone && !o.hit; ln.material.opacity = op;
    if (!ln.visible) return;
    const sp = Math.hypot(o.vx, o.vz) || 1, len = 0.32, a = ln.geometry.attributes.position;
    for (let i = 0; i < 14; i++) {
      const t = (i / 13) * len, x = o.x + (o.vx / sp) * t, z = o.z + (o.vz / sp) * t;
      const [k, z2] = wz(z); a.setXYZ(i, x * k, 0.003, z2);
    }
    a.needsUpdate = true; ln.computeLineDistances();
  }

  put(o, x, z, base) { const [k, z2] = wz(z); o.position.set(x * k, 0, z2); o.scale.setScalar(k * base); }

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.r.setSize(w, h, false);
    this.aspect = w / h; this.place();
  }

  // 판 전체(와 S4 보드, S5 전광판)가 화면에 꽉 차되 중계 그래픽 자리는 비운다
  place() {
    const L = this.look, a = this.aspect, cam = this.cam;
    const th = THREE.MathUtils.degToRad(TILT);
    cam.position.set(0, Math.cos(th) * 4, Math.sin(th) * 4); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    const pts = [];
    const e = T + (L.boards ? 0.012 : 0) + (L.premium ? 0.006 : 0), hy = L.boards ? 0.09 : 0;
    for (const sx of [-1, 1]) {
      pts.push([sx * (0.5 + e), -0.022, HALF + e + 0.012]);
      if (!F) pts.push([sx * (0.5 + e), hy, -HALF - e]);
    }
    if (F) pts.push([0, 0, -HALF - F.U]);
    if (this.jumboPts) pts.push(...this.jumboPts);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y, z] of pts) {
      const [k, z2] = wz(z), q = new THREE.Vector3(x * k, y * k, z2).applyMatrix4(cam.matrixWorldInverse);
      x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y);
    }
    const [YT, YB] = (a < 1.5 && L.fitNarrow) || L.fit || FIT[L.hud], XM = 0.975, want = (YT + YB) / 2;
    const hh = Math.max((y1 - y0) / (YT - YB), (x1 - x0) / (2 * XM * a));
    const cy = F ? y0 - YB * hh : (y0 + y1) / 2 - want * hh; // 먼 얼음 안은 내 쪽 끝을 고정 (가로가 모자라면 먼 끝이 화면 밖으로)
    cam.left = -hh * a; cam.right = hh * a; cam.top = cy + hh; cam.bottom = cy - hh;
    cam.updateProjectionMatrix();
    // 먼 끝(수평선)의 화면 높이를 CSS 로 알려 줌 (안개 띠 자리)
    if (F) { const [k, z2] = wz(-HALF - F.U); const q = new THREE.Vector3(0, 0, z2).project(cam); this.canvas.parentElement.style.setProperty('--hz', ((1 - q.y) / 2 * 100).toFixed(2) + '%'); }
  }

  pointer(cx, cy) {
    const b = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1), this.cam);
    const p = new THREE.Vector3();
    if (!this.ray.ray.intersectPlane(this.ground, p)) return null;
    const wx = p.x; p.xAt = (z) => wx / sAt(z); p.x = p.xAt(p.z); return p;
  }

  // S5 전광판 글씨 (점수나 시간이 바뀔 때만 다시 그림)
  jumbo(score, time, level) {
    if (!this.jumboTex) return;
    const key = score + '|' + time + '|' + level;
    if (key === this.jumboKey) return; this.jumboKey = key;
    const g = this.jumboTex.userData.ctx, w = 1536, h = 384;
    g.fillStyle = '#050b18'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.fillRect(24, 24, 560, h - 48);
    g.fillStyle = '#ffc72c'; g.fillRect(w - 584, 24, 560, h - 48);
    g.fillStyle = '#0b1b33'; g.fillRect(600, 24, w - 1200, h - 48);
    g.fillStyle = '#1666c5'; g.fillRect(600, h - 40, w - 1200, 16);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#0b1b33'; g.font = '700 44px "Noto Sans KR", sans-serif';
    g.fillText('점수', 304, 92); g.fillText('남은 시간', w - 304, 92);
    g.font = '800 190px Sansita, sans-serif'; g.fillText(String(score), 304, 238); g.fillText(String(time), w - 304, 238);
    g.fillStyle = '#ffffff'; g.font = 'italic 800 72px Sansita, "Noto Sans KR", sans-serif'; g.fillText('아케이드', w / 2, 150);
    for (let i = 0; i < 3; i++) { g.fillStyle = i < level ? '#ffc72c' : 'rgba(255,255,255,0.25)'; g.fillRect(w / 2 - 130 + i * 92, 232, 76, 16); }
    this.jumboTex.needsUpdate = true;
  }

  label(x, z, text, cls, ms) {
    if (cls === 'gold' || cls === 'red' || cls === 'soft') {
      const on = this.hud.querySelectorAll('.pop.gold, .pop.red, .pop.soft');
      if (on.length >= 2) on[0].remove();
    }
    const [k, z2] = wz(z), p = new THREE.Vector3(x * k, 0.02, z2).project(this.cam);
    const el = document.createElement('b'); el.className = 'pop ' + cls; el.textContent = text;
    el.style.left = ((p.x + 1) / 2) * 100 + '%'; el.style.top = ((1 - p.y) / 2) * 100 + '%';
    el.style.animationDuration = ms + 'ms';
    this.hud.appendChild(el); setTimeout(() => el.remove(), ms);
  }

  ringAt(x, z, color, ms, now, size = 1) {
    const slot = this.rings.reduce((a, b) => (a.t0 < b.t0 ? a : b));
    slot.m.material.color.setHex(color); slot.t0 = now; slot.ms = ms; slot.z = z; slot.size = size;
    slot.m.position.x = x * sAt(z); slot.m.position.z = z;
  }

  burst(x, z, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 0.08 + Math.random() * 0.1;
      this.sparks.push({ x, y: 0.006, z, vx: Math.cos(a) * v, vy: 0.05 + Math.random() * 0.08, vz: Math.sin(a) * v * 0.6, life: 0.24 + Math.random() * 0.08, age: 0 });
    }
  }

  frame(dt, now) {
    const g = this.game;
    if (this.sized !== g.size) this.use(this.key, g);
    g.camBusy = false;
    this.put(this.me, g.me.x, g.me.z, 1);
    this.me.visible = g.phase !== 'end' && !(g.inv && Math.floor(now / 90) % 2); // 부딪힌 뒤 무적 동안 깜빡임
    const show = g.phase === 'ready' || g.phase === 'count' || g.holdOn;
    this.ring.visible = show;
    if (show) setProgress(this.ring, g.holdOn ? g.holdT / 1.5 : g.phase === 'count' ? 1 : g.hold / 2);

    // 모양 점과 선
    { const play = g.phase === 'play', mode = g.mode, sh = g.shape, n0 = sh.pts.length, at = (k, q = sh) => g.gate(k, q);
      const nx = play ? g.wp : 0, end = g.phase === 'end';
      this.gates.forEach((m, i) => {
        if (i >= n0 || end) { m.visible = false; return; }
        m.visible = true; const p = at(i); this.put(m, p.x, p.z, 1); m.position.y = 0.0016;
        // 같은 자리에 두 번 오는 점(V자, L자의 끝)은 지금 갈 차례인 것만 진하게
        const next = i === nx, same = !next && Math.hypot(p.x - at(nx).x, p.z - at(nx).z) < 1e-6;
        m.material.opacity = same ? 0 : next ? 0.85 : mode === 's2' ? 0.16 : 0;
        const a = (g.t - g.gateAt) / 0.25; if (play && i === g.gateI && g.t - g.lapAt > 0.01 && a >= 0 && a < 1) m.material.opacity = Math.max(m.material.opacity, 0.6 * (1 - a));
      });
      // 선: S2 는 모양 전체를 옅은 점선으로, S3 는 지나간 점끼리 진한 선으로 그려짐(완성하면 잠깐 금빛)
      const legs = [], edges = (q, upto) => { const L = []; for (let k = 0; k + 1 < Math.min(upto, q.pts.length); k++) L.push([at(k, q), at(k + 1, q)]); if (q.closed && upto >= q.pts.length) L.push([at(q.pts.length - 1, q), at(0, q)]); return L; };
      let col = COL.blue, op = 0.22, gap = 0.022, rad = 1;
      if (mode === 's2' && !end) legs.push(...edges(sh, n0));
      if (mode === 's3' && play) {
        if (g.lastShape && g.t - g.lapAt < 0.7) { legs.push(...edges(g.lastShape, 9)); col = COL.yellow; }
        else legs.push(...edges(sh, g.wp));
        op = 0.9; gap = 0.009; rad = 1.25;
      }
      let n = 0, tn = 0;
      // S2: 모든 변에 갈 방향 세모. 지금 가는 변은 진하게, 나머지는 옅게. 같은 변을 되돌아오는 모양(V자, L자)은 지금 방향만 그린다
      const tri = mode === 's2' && !end && this.tris;
      const curA = at(nx - 1), curB = at(nx), sameLeg = (p, q, a, b) => Math.hypot(p.x - a.x, p.z - a.z) < 1e-6 && Math.hypot(q.x - b.x, q.z - b.z) < 1e-6;
      const tlegs = [];
      if (tri) {
        const all = []; for (let k = 0; k < n0; k++) all.push([at(k - 1), at(k), k === nx]);
        const cur = all.find((x) => x[2]);
        for (const x of all) { if (!x[2] && cur && sameLeg(x[0], x[1], cur[1], cur[0])) continue; if (Math.hypot(x[1].x - x[0].x, x[1].z - x[0].z) > 1e-6) tlegs.push(x); }
      }
      for (const [p, q, now_] of tlegs) {
        const L = Math.hypot(q.x - p.x, q.z - p.z), cnt = Math.max(2, Math.round(L / 0.034)), ang = Math.atan2(-(q.z - p.z), q.x - p.x);
        for (let k = 1; k < cnt && tn < this.tris.length; k++) {
          const u = k / cnt, m = this.tris[tn++]; m.visible = true; this.put(m, p.x + (q.x - p.x) * u, p.z + (q.z - p.z) * u, 1); m.position.y = 0.0013;
          m.rotation.y = ang; m.material.opacity = now_ ? 0.7 : 0.26; m.material.color.setHex(COL.blue);
        }
      }
      if (this.tris) for (; tn < this.tris.length; tn++) this.tris[tn].visible = false;
      for (const [p, q] of tri ? [] : legs) {
        const L = Math.hypot(q.x - p.x, q.z - p.z), cnt = Math.max(2, Math.floor(L / gap));
        for (let k = 1; k < cnt && n < this.dots.length; k++) {
          const u = k / cnt, m = this.dots[n++]; m.visible = true; this.put(m, p.x + (q.x - p.x) * u, p.z + (q.z - p.z) * u, rad); m.position.y = 0.0013;
          m.material.opacity = op; m.material.color.setHex(col);
        }
      }
      for (; n < this.dots.length; n++) this.dots[n].visible = false;
    }
    const seen = new Set();
    for (const o of g.items) {
      let m = this.objs.get(o);
      if (!m) { m = this.kit.make(o.kind, o.kind === 'coin' ? g.rCoin : g.rRed); this.scene.add(m); this.objs.set(o, m); }
      seen.add(o);
      const r = m.userData.r;
      this.put(m, o.x, o.z, (o.gone ? 1 - Math.min(1, o.goneT / 0.2) : 1) * (o.gold ? 1.35 : 1));
      if (m.userData.glow) { m.userData.glow.visible = !!o.gold && !o.gone; if (o.gold) m.userData.glow.material.opacity = 0.6 + 0.4 * Math.sin(now / 120); }
      m.visible = Math.abs(o.x) < 0.66 && o.z < HALF + 0.12 && o.z > -HALF - (F ? F.U + 0.1 : 0.12);
      const w = m.userData.warn;
      if (w) {
        w.visible = !!(o.warn || o.splitting);
        if (o.warn || o.splitting) w.material.opacity = 0.55 + 0.45 * Math.sin(now / 55);
        if (this.game.idea.path) this.path(o, m, now); else if (m.userData.line) m.userData.line.visible = false;
      }
    }
    for (const [o, m] of this.objs) if (!seen.has(o)) { this.scene.remove(m); if (m.userData.line) this.scene.remove(m.userData.line); this.objs.delete(o); }

    for (const e of g.events) {
      if (e.type === 'coin') { this.ringAt(e.x, e.z, COL.yellow, 300, now); this.label(e.x, e.z - 0.03, e.text, 'gold', 600); this.burst(e.x, e.z, 5); this.sound?.('coin'); }
      if (e.type === 'touch') { this.ringAt(e.x, e.z, 0xffffff, 200, now, 0.6); this.sound?.('tick'); }
      if (e.type === 'miss') this.label(e.x, e.z, e.text, 'soft', 700);
      if (e.type === 'beat') this.sound?.('beat');
      if (e.type === 'gate') { this.ringAt(e.x, e.z, 0xffffff, 220, now, 1.1); this.sound?.('ting'); }
      if (e.type === 'lap') { this.ringAt(0, 0, COL.yellow, 420, now, 2); this.sound?.('combo'); }
      if (e.type === 'move') this.sound?.('up'); // 글자 없이 소리만 (12/18)
      if (e.type === 'fever') this.sound?.('combo');
      if (e.type === 'cone') { this.ringAt(e.x, e.z, COL.red, 300, now, 1.4); this.label(e.x, e.z - 0.05, e.text, 'red', 650); this.sound?.('hit'); }
      if (e.type === 'gold') { this.ringAt(e.x, e.z, COL.yellow, 420, now, 1.5); this.label(e.x, e.z - 0.03, e.text, 'gold', 800); this.burst(e.x, e.z, 10); this.sound?.('combo'); }
      if (e.type === 'knock') { this.ringAt(e.x, e.z, 0xffffff, e.text ? 320 : 220, now, e.text ? 1.1 : 0.7); this.sound?.('clack'); }
      if (e.type === 'split') { this.ringAt(e.x, e.z, COL.red, 320, now, 1.2); this.sound?.('split'); }
      if (e.type === 'ting') { this.ringAt(e.x, e.z, COL.yellow, 200, now, 0.6); this.sound?.('ting'); }
      if (e.type === 'clack') { this.ringAt(e.x, e.z, 0xffffff, 200, now, 0.7); this.sound?.('clack'); }
      if (e.type === 'bounce') { this.ringAt(e.x, e.z, 0x8fbaf0, 220, now, 0.55); this.sound?.('bounce'); }
      if (e.type === 'hit') { this.ringAt(e.x, e.z, COL.red, 300, now); this.label(e.x, e.z - 0.035, e.text, 'red', 600); this.sound?.('hit'); }
      if (e.type === 'combo') { this.hud.parentElement.dataset.pulse = Date.now(); this.sound?.('combo'); }
      if (e.type === 'up') this.sound?.('up');
      if (e.type === 'start') { this.label(e.x, e.z, e.text, 'big', 800); this.sound?.('go'); }
      if (e.type === 'beep') this.sound?.('beep');
      if (e.type === 'end') this.sound?.('end');
    }
    g.events.length = 0;

    for (const s of this.rings) {
      const k = (now - s.t0) / s.ms;
      s.m.material.opacity = k >= 0 && k < 1 ? 0.95 * (1 - k) : 0;
      if (k >= 0 && k < 1) s.m.scale.setScalar(g.rMe * SHOW * (1.5 + k * 1.4) * sAt(s.z) * (s.size || 1));
    }
    let n = 0;
    this.sparks = this.sparks.filter((s) => (s.age += dt) < s.life);
    for (const s of this.sparks) { s.x += s.vx * dt; s.z += s.vz * dt; s.y += s.vy * dt; s.vy -= 0.5 * dt; if (n < 30) { const k = sAt(s.z); this.spPos.set([s.x * k, Math.max(0.004, s.y) * k, s.z], n * 3); n++; } }
    this.spray.geometry.setDrawRange(0, n); this.spray.geometry.attributes.position.needsUpdate = true;

    const t0 = performance.now();
    this.r.render(this.scene, this.cam);
    this.ms = performance.now() - t0;
    return this.r.info.render.calls;
  }
}
