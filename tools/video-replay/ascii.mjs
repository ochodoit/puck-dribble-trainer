// 한 프레임의 퍽 마스크를 글자로: node ascii.mjs <clip> <frame> [halfW] [halfH]   (# 퍽색, x 지운 줄, o 스틱, + 고른 퍽, P 예측)
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { DIR, CLIPS, REPO, readPack } from './lib.mjs';
const [name, K, hw = 22, hh = 9] = process.argv.slice(2);
const SRC = (process.env.SRC || REPO.replace(/\/$/, '')) + '/src/';
const { Vision } = await import(pathToFileURL(SRC + 'vision.js').href);
const reg = JSON.parse(fs.readFileSync(DIR + 'clips/' + name + '.reg.json', 'utf8')), pack = readPack(DIR + 'clips/' + name + '.pack'), head = pack.head;
const settings = reg.settings; if (process.env.PTOL) settings.puckTol = +process.env.PTOL; if (process.env.NOSTICK) settings.stickModel = null;
const v = new Vision(reg.pw); v.mirror = false; v.setSourceSize(reg.vw, reg.vh);
let r, pred = null;
for (let k = 0; k <= +K; k++) { pred = v.lastPuck ? { ...v.lastPuck } : null; r = v.processRoi({ ...head.roi, W: head.W, H: head.H, data: pack.frame(k).data }, settings); }
const ro = v.roi, W = ro.W, H = ro.H, toH = (x, y) => [Math.round((x + 0.5 - ro.x0) * ro.sx - 0.5), Math.round((y + 0.5 - ro.y0) * ro.sy - 0.5)];
console.log('puck', JSON.stringify(r.puck && { x: +r.puck.x.toFixed(1), y: +r.puck.y.toFixed(1), area: +r.puck.area.toFixed(1), score: +r.puck.score.toFixed(2), d: r.puck.doubtful, s: r.puck.split }), 'pred', pred && [pred.x.toFixed(1), pred.y.toFixed(1), pred.area.toFixed(1), 'v', pred.vx.toFixed(1), pred.vy.toFixed(1), 'miss', pred.missed], 'flat', v.flat?.toFixed(2), 'tol', settings.puckTol, 'expArea', settings.puckModel.area, 'sx', ro.sx, 'shadow', JSON.stringify(v.shadow));
console.log('cands', r.puckCandidates.map((c) => [c.cx.toFixed(1), c.cy.toFixed(1), c.area.toFixed(0), (c.score || 0).toFixed(2), c.split ? 'S' : ''].join(',')).join(' | '));
const c0 = r.puck ? toH(r.puck.x, r.puck.y) : pred ? toH(pred.x, pred.y) : [W >> 1, H >> 1], pp = pred ? toH(pred.x + pred.vx, pred.y + pred.vy) : null;
const cx = process.env.CX ? +process.env.CX : c0[0], cy = process.env.CY ? +process.env.CY : c0[1];
for (let y = Math.max(0, cy - hh); y <= Math.min(H - 1, cy + +hh); y++) { let s = ''; for (let x = Math.max(0, cx - hw); x <= Math.min(W - 1, cx + +hw); x++) { const i = y * W + x; s += r.puck && x === c0[0] && y === c0[1] ? '+' : pp && x === pp[0] && y === pp[1] ? 'P' : v.puckMask[i] ? '#' : v.cutMask[i] ? 'x' : settings.stickModel && v.stickMask[i] ? 'o' : '.'; } console.log(s); }
