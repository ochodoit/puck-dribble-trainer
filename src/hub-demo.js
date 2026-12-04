// 하키 허브 첫 화면의 미니 게임 (아케이드 미리 보기): 화면 속 빨간 퍽이 내려오는 검은 퍽을 피하고 노란 코인을 모은다.
// 바닥 그림의 진짜 퍽(data-floor-puck)도 같은 좌우 위치로 움직여 '바닥의 퍽 = 화면의 퍽'을 보여 준다.
// 첫 화면에서 움직이는 것은 이것 하나 — 화면 밖이거나 탭이 숨으면 멈추고, '동작 줄이기' 설정이면 한 장면만 그린다.
// 진짜 게임 코드는 불러오지 않는다 (첫 화면을 가볍게)
const C = { paper: '#F4F1EA', paper2: '#EAE5D9', ink: '#161616', red: '#E03C31', yellow: '#FFC72C', mute: '#8C877C' };

export function initDemo(canvas, floorPuck) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = 640, H = 400, LANE = { l: 44, r: W - 44 }, ZONE = 286, PY = 336, R = 12;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.scale(dpr, dpr);
  const rand = (a, b) => a + Math.random() * (b - a);
  let pucks = [], coins = [], pops = [], px = W / 2, vx = 0, score = 0, t = 0, nextPuck = 0, nextCoin = 1.2, lastDir = 0, hitFlash = 0;

  function step(dt) {
    t += dt;
    if (t > nextPuck) { pucks.push({ x: rand(LANE.l + 16, LANE.r - 16), y: -16, v: rand(150, 190) }); nextPuck = t + rand(0.32, 0.6); }
    if (t > nextCoin) { coins.push({ x: rand(LANE.l + 30, LANE.r - 30), y: -16, v: 150 }); nextCoin = t + rand(1.6, 2.6); }
    for (const p of pucks) p.y += p.v * dt;
    for (const c of coins) c.y += c.v * dt;
    // 빨간 퍽: 가까운 코인을 향하고, 바로 위 검은 퍽은 피한다 (사람이 하는 것처럼 조금 늦게)
    const coin = coins.filter((c) => c.y < PY && c.y > 40).sort((a, b) => b.y - a.y)[0];
    let target = coin ? coin.x : W / 2 + Math.sin(t * 0.9) * 170;
    for (const p of pucks) {
      const dy = PY - p.y;
      if (dy > 0 && dy < 120 && Math.abs(p.x - px) < 46) target = px + (px < p.x ? -90 : 90);
    }
    target = Math.max(LANE.l + R + 6, Math.min(LANE.r - R - 6, target));
    vx += ((target - px) * 9 - vx * 5) * dt;
    const dir = Math.sign(vx);
    if (dir && lastDir && dir !== lastDir && Math.abs(vx) > 40) score += 1; // 방향을 바꾸면 터치
    if (dir) lastDir = dir;
    px += vx * dt;
    coins = coins.filter((c) => {
      if (Math.hypot(c.x - px, c.y - PY) < R + 11) { score += 10; pops.push({ x: c.x, y: c.y, a: 1 }); return false; }
      return c.y < H + 20;
    });
    pucks = pucks.filter((p) => {
      if (Math.hypot(p.x - px, p.y - PY) < R + 10) { hitFlash = 0.35; return false; }
      return p.y < H + 20;
    });
    for (const p of pops) { p.y -= 40 * dt; p.a -= dt * 1.2; }
    pops = pops.filter((p) => p.a > 0);
    hitFlash = Math.max(0, hitFlash - dt);
  }

  function draw() {
    ctx.fillStyle = C.paper; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = C.paper2; ctx.fillRect(0, 0, LANE.l, H); ctx.fillRect(LANE.r, 0, W - LANE.r, H);
    ctx.strokeStyle = 'rgba(22,22,22,0.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(LANE.l, 0); ctx.lineTo(LANE.l, H); ctx.moveTo(LANE.r, 0); ctx.lineTo(LANE.r, H); ctx.moveTo(LANE.l, ZONE); ctx.lineTo(LANE.r, ZONE); ctx.stroke();
    if (hitFlash > 0) { ctx.fillStyle = `rgba(224,60,49,${hitFlash * 0.25})`; ctx.fillRect(LANE.l, ZONE, LANE.r - LANE.l, H - ZONE); }
    for (const c of coins) {
      ctx.fillStyle = C.yellow; ctx.beginPath(); ctx.arc(c.x, c.y, 11, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = C.ink; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(c.x, c.y, 8, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = C.ink;
    for (const p of pucks) { ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, Math.PI * 2); ctx.fill(); }
    // 내 퍽 + 짧은 궤적
    ctx.strokeStyle = 'rgba(224,60,49,0.25)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px - vx * 0.08, PY); ctx.lineTo(px, PY); ctx.stroke();
    ctx.fillStyle = C.red; ctx.beginPath(); ctx.arc(px, PY, R, 0, Math.PI * 2); ctx.fill();
    ctx.font = '700 15px Poppins, system-ui, sans-serif'; ctx.textBaseline = 'middle';
    for (const p of pops) { ctx.fillStyle = `rgba(22,22,22,${p.a})`; ctx.fillText('+10', p.x + 10, p.y - 16); }
    ctx.fillStyle = C.ink; ctx.font = '800 26px "Bricolage Grotesque", Poppins, system-ui, sans-serif';
    ctx.fillText(String(score), LANE.l + 14, 26);
    ctx.fillStyle = C.mute; ctx.font = '600 11px Poppins, system-ui, sans-serif';
    ctx.fillText('SCORE', LANE.l + 14, 48);
    if (floorPuck) floorPuck.setAttribute('transform', `translate(${50 + ((px - W / 2) / (LANE.r - LANE.l)) * 300} 0)`);
  }

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  if (still.matches) { for (let i = 0; i < 180; i++) step(1 / 60); draw(); return; }
  let on = true, last = 0, raf = 0;
  const loop = (now) => {
    raf = 0;
    if (!on || document.hidden) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    step(dt); draw();
    raf = requestAnimationFrame(loop);
  };
  const start = () => { if (!raf && on && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } };
  new IntersectionObserver(([e]) => { on = e.isIntersecting; start(); }).observe(canvas);
  document.addEventListener('visibilitychange', start);
  draw();
  start();
}
