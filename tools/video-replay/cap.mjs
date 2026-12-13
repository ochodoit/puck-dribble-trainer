// 유튜브 영상에서 프레임 읽기 (ego-browser nodejs 안에서 import). jobs.json 의 일을 차례로 한다.
//  still: 한 장 (원본 크기 PNG)            { kind:'still', name, id, t }
//  grid : 훑어보기 격자 (JPEG)             { kind:'grid', name, id, cols, rows, tw, th, t0?, t1? }
//  clip : 영역만 연속 프레임 (.pack, PNG)  { kind:'clip', name, id, t0, t1, src:{sx,sy,sw,sh}, W, H, smooth, meta }
const fs = await import('node:fs/promises');
const { writePack, DIR } = await import(new URL('./lib.mjs', import.meta.url).href);
const jobs = JSON.parse(await fs.readFile(DIR + 'jobs.json', 'utf8'));
// 작업 공간 번호와 탭 이름은 환경 변수로 (EGO_SPACE, EGO_PAGE)
const task = await taskSpace(Number(process.env.EGO_SPACE || 1));
const page = task.page(process.env.EGO_PAGE || 'p1');
let curId = null, info = null;

async function open(id) {
  if (curId === id) return info;
  await page.goto('https://www.youtube.com/watch?v=' + id, { timeout: 60000 });
  await page.waitForSelector('video', { state: 'attached', timeout: 30000 });
  await page.waitForFunction(() => { const v = document.querySelector('video'); const p = document.getElementById('movie_player'); return v && v.readyState >= 2 && v.duration > 0 && !p?.classList.contains('ad-showing'); }, undefined, { timeout: 90000 });
  info = await page.evaluate(() => {
    const v = document.querySelector('video'); v.pause();
    const pr = window.ytInitialPlayerResponse, fm = pr?.streamingData?.adaptiveFormats || [];
    const f = fm.find((x) => x.height === v.videoHeight && x.fps) || fm.find((x) => x.fps);
    window.__seek = (t) => new Promise((res) => {
      let done = false; const fin = () => { if (!done) { done = true; res(); } };
      v.addEventListener('seeked', () => { v.requestVideoFrameCallback ? v.requestVideoFrameCallback(() => fin()) : fin(); setTimeout(fin, 250); }, { once: true });
      v.currentTime = t; setTimeout(fin, 5000);
    });
    return { dur: v.duration, vw: v.videoWidth, vh: v.videoHeight, fps: f?.fps || 30, title: pr?.videoDetails?.title, author: pr?.videoDetails?.author, desc: pr?.videoDetails?.shortDescription || '' };
  });
  curId = id;
  return info;
}

for (const job of jobs) {
  const t00 = Date.now();
  try {
    const inf = await open(job.id);
    if (job.kind === 'still') {
      const url = await page.evaluate(async (t) => { const v = document.querySelector('video'); await window.__seek(t); const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); return c.toDataURL('image/png'); }, job.t);
      await fs.writeFile(DIR + 'frames/' + job.name + '.png', Buffer.from(url.split(',')[1], 'base64'));
      await fs.writeFile(DIR + 'frames/' + job.name + '.json', JSON.stringify({ ...job, ...inf, desc: undefined }));
    } else if (job.kind === 'grid') {
      const n = job.cols * job.rows, t0 = job.t0 ?? 0, t1 = job.t1 ?? inf.dur;
      await page.evaluate(({ cols, rows, tw, th }) => { const c = window.__cv = document.createElement('canvas'); c.width = cols * tw; c.height = rows * th; }, job);
      for (let k = 0; k < n; k += 4) {
        await page.evaluate(async ({ k0, n, t0, t1, cols, tw, th }) => {
          const v = document.querySelector('video'), x = window.__cv.getContext('2d');
          for (let k = k0; k < Math.min(n, k0 + 4); k++) {
            const t = t0 + (t1 - t0) * (k + 0.5) / n; await window.__seek(t);
            const X = (k % cols) * tw, Y = Math.floor(k / cols) * th;
            x.drawImage(v, X, Y, tw, th); x.fillStyle = '#000'; x.fillRect(X, Y, 58, 16); x.fillStyle = '#fff'; x.font = '12px sans-serif'; x.fillText(t.toFixed(1) + 's', X + 3, Y + 12);
          }
        }, { k0: k, n, t0, t1, cols: job.cols, tw: job.tw, th: job.th });
      }
      const url = await page.evaluate(() => window.__cv.toDataURL('image/jpeg', 0.85));
      await fs.writeFile(DIR + 'overview/' + job.name + '.jpg', Buffer.from(url.split(',')[1], 'base64'));
      await fs.writeFile(DIR + 'overview/' + job.name + '.json', JSON.stringify({ ...job, ...inf }));
    } else if (job.kind === 'clip') {
      const fps = inf.fps, n0 = Math.round(job.t0 * fps), n1 = Math.round(job.t1 * fps);
      const pngs = [], frames = [];
      let dup = 0, lastSig = null;
      for (let n = n0; n < n1; n += 8) {
        const part = await page.evaluate(async ({ a, b, fps, src, W, H, smooth }) => {
          const v = document.querySelector('video');
          const c = window.__c1 || (window.__c1 = document.createElement('canvas')), c2 = window.__c2 || (window.__c2 = document.createElement('canvas'));
          const dw = smooth ? W * 2 : W, dh = smooth ? H * 2 : H;
          if (c.width !== dw || c.height !== dh) { c.width = dw; c.height = dh; }
          if (c2.width !== W || c2.height !== H) { c2.width = W; c2.height = H; }
          const x = c.getContext('2d', { willReadFrequently: true }), x2 = c2.getContext('2d');
          const out = [];
          for (let n = a; n < b; n++) {
            const t = (n + 0.5) / fps; await window.__seek(t);
            x.drawImage(v, src.sx, src.sy, src.sw, src.sh, 0, 0, dw, dh);
            let url, sig = 0;
            if (smooth) {
              const img = x.getImageData(0, 0, dw, dh), s = img.data, o = new ImageData(W, H), d = o.data, row = dw * 4;
              for (let y = 0, q = 0; y < H; y++) for (let xx = 0, p = y * 2 * row; xx < W; xx++, p += 8, q += 4) {
                d[q] = (s[p] + s[p + 4] + s[p + row] + s[p + row + 4] + 2) >> 2; d[q + 1] = (s[p + 1] + s[p + 5] + s[p + row + 1] + s[p + row + 5] + 2) >> 2; d[q + 2] = (s[p + 2] + s[p + 6] + s[p + row + 2] + s[p + row + 6] + 2) >> 2; d[q + 3] = 255;
              }
              x2.putImageData(o, 0, 0); url = c2.toDataURL('image/png');
              for (let i = 0; i < d.length; i += 404) sig = (sig * 31 + d[i]) >>> 0;
            } else {
              url = c.toDataURL('image/png');
              const d = x.getImageData(0, 0, dw, dh).data; for (let i = 0; i < d.length; i += 404) sig = (sig * 31 + d[i]) >>> 0;
            }
            out.push({ n, t: v.currentTime, url, sig });
          }
          return out;
        }, { a: n, b: Math.min(n1, n + 8), fps, src: job.src, W: job.W, H: job.H, smooth: !!job.smooth });
        for (const f of part) { if (f.sig === lastSig) dup++; lastSig = f.sig; pngs.push(Buffer.from(f.url.split(',')[1], 'base64')); frames.push({ n: f.n, t: +(f.n / fps).toFixed(4), ct: +f.t.toFixed(4) }); }
      }
      writePack(DIR + 'clips/' + job.name + '.pack', { ...job, fps, vw: inf.vw, vh: inf.vh, title: inf.title, frames }, pngs);
      console.log(JSON.stringify({ clip: job.name, frames: frames.length, dup, mb: +(pngs.reduce((s, b) => s + b.length, 0) / 1e6).toFixed(1) }));
    }
    console.log(JSON.stringify({ done: job.name, kind: job.kind, sec: +((Date.now() - t00) / 1000).toFixed(1), fps: inf.fps, vw: inf.vw, vh: inf.vh, dur: +inf.dur.toFixed(1) }));
  } catch (e) { console.log(JSON.stringify({ fail: job.name, error: String(e).slice(0, 400) })); curId = null; }
}
