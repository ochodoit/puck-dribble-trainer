// 아케이드 판: 윗변이 30% 짧은 사다리꼴이고, 판 위로 얼음이 이어지며 점점 눌린다 (먼 퍽은 천천히 오다가 판 위끝에서 지금 속도가 된다)
import { THREE, COL, R, T, bake, canvasTex, flat, pinMat, radial, rimMat, warp } from '../common/view.js';
import { HALF, LEN } from '../common/rules.js';
import { FAR } from './game.js';

Object.assign(warp, { key: 0.3, far: { U: FAR, Dh: 0.33 } });

// 먼 얼음까지 이어진 한 장 얼음 (캔버스 위 = 가장 먼 끝). 아래 두 모서리만 둥글고 옆과 아래에만 그늘.
function iceTextureFar(Ue) {
  const LT = LEN + Ue, W = 1024, H = Math.round(1024 * LT);
  const yTop = (Ue / LT) * H; // 판 위끝
  return canvasTex(W, H, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#93a8c0'); grd.addColorStop(Math.max(0.01, yTop / h * 0.55), '#b4c5d8');
    grd.addColorStop(yTop / h, '#cddae7'); grd.addColorStop(yTop / h + (1 - yTop / h) * 0.45, '#e1e9f2'); grd.addColorStop(1, '#e9f0f6');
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
// 둥근 사각형 둘레를 잘게 나눈 점 (길쭉한 옆선도 휘게 펼 수 있도록). nx, ny: 가로와 세로 변을 몇으로 나눌지 (없으면 길이대로)
function outline(x0, y0, x1, y1, r, nx, ny) {
  const pts = [[x0 + r, y0]];
  const seg = (ax, ay, bx, by) => { const n = (ay === by ? nx : ny) || Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.015)); for (let i = 1; i <= n; i++) pts.push([ax + (bx - ax) * i / n, ay + (by - ay) * i / n]); };
  const arc = (cx, cy, a0) => { for (let i = 1; i <= 10; i++) { const a = a0 + (i / 10) * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
  seg(x0 + r, y0, x1 - r, y0); arc(x1 - r, y0 + r, -Math.PI / 2);
  seg(x1, y0 + r, x1, y1 - r); arc(x1 - r, y1 - r, 0);
  seg(x1 - r, y1, x0 + r, y1); arc(x0 + r, y1 - r, Math.PI / 2);
  seg(x0, y1 - r, x0, y0 + r); arc(x0 + r, y0 + r, Math.PI);
  pts.pop();
  return pts;
}
function rrp(p, ...at) { const pts = outline(...at); p.moveTo(...pts[0]); for (const q of pts.slice(1)) p.lineTo(...q); return p; }
/** 가는 띠: 바깥 둘레와 안쪽 둘레를 세모로 잇는다. 통째로 쪼갠 뒤 잘게 나누던 예전 방법은 아케이드를 켤 때 절반의 시간을 썼다 (2026-12-28) */
function strip(outer, inner) {
  const n = outer.length, g = new THREE.BufferGeometry(), at = [];
  for (let i = 0; i < n; i++) at.push(...outer[i], 0, ...inner[i], 0);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 3));
  g.setIndex(Array.from({ length: n }, (_, i) => { const a = i * 2, b = ((i + 1) % n) * 2; return [a, b, a + 1, b, b + 1, a + 1]; }).flat());
  return g;
}

/** 먼 얼음까지 이어진 판. zoneTop: 퍽이 움직이는 자리의 먼 끝(파란 선) */
export function boardFar(s, zoneTop) {
  const F = warp.far;
  const Ue = F.U + 0.25, LT = LEN + Ue, zc = (HALF + (-HALF - Ue)) / 2;
  const shadow = new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(0,0,0,0.7)'], [0.6, 'rgba(0,0,0,0.3)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false });
  s.add(flat(1.5, LEN + 0.3, shadow, 0, -0.035, 0.07, 4, 12));
  // 테두리 (모양 좌표 y = -세계 z)
  const sh = rrp(new THREE.Shape(), -0.5 - T, -HALF - T, 0.5 + T, HALF + Ue + T, R + T);
  sh.holes.push(rrp(new THREE.Path(), -0.5 + 0.002, -HALF + 0.002, 0.5 - 0.002, HALF + Ue - 0.002, R));
  const rim = new THREE.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 3, curveSegments: 1 });
  rim.rotateX(-Math.PI / 2); rim.translate(0, -0.022, 0);
  s.add(bake(new THREE.Mesh(rim, rimMat())));
  const line = (d, r) => outline(-0.5 - T / 2 - d, -HALF - T / 2 - d, 0.5 + T / 2 + d, HALF + Ue + T / 2 + d, R + T / 2 + r, 64, Math.ceil(LT / 0.015));
  const pin = strip(line(0.0025, 0.001), line(-0.0025, -0.001)).rotateX(-Math.PI / 2);
  const pinM = new THREE.Mesh(pin, pinMat()); pinM.position.y = 0.0062;
  s.add(bake(pinM));
  s.add(flat(1, LT, new THREE.MeshBasicMaterial({ color: 0xffffff, map: iceTextureFar(Ue), alphaMap: bottomRoundAlpha(1, LT, R), alphaTest: 0.5 }), 0, 0, zc, 16, 160));
  s.add(flat(1, HALF - zoneTop, new THREE.MeshBasicMaterial({ color: COL.blue, transparent: true, opacity: 0.045, depthWrite: false }), 0, 0.0012, (zoneTop + HALF) / 2, 4, 8));
  s.add(flat(1, 0.0028, new THREE.MeshBasicMaterial({ color: COL.blue, transparent: true, opacity: 0.6, depthWrite: false }), 0, 0.0014, zoneTop, 4, 1));
}
