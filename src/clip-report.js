// 플레이어가 보낸 인식 장면 (데이터 쌓기 3단계, 2026-11-30, opt-in): 회원이 '인식 오류 장면 보내기'에 동의했을 때만,
// 결과 화면에서 '개발자에게 보내기'를 누르면 그 판의 이상한 순간(퍽 튐·놓침·'인식이 이상했어요') 앞뒤 몇 초를 보낸다. 저절로 보내지 않는다.
//  - 보내는 것: 운영자 녹화와 같은 장면 파일(JSON, vision-rec.js clipToJson) — 판(영역) 부분만 자른 낮은 화질 사진 + 프레임마다 인식 결과.
//    별명·uid 는 장면 파일에 넣지 않는다 (머리 문서에만). 그래서 장면 보기 도구(/clip/)·로컬 분석이 운영자 장면과 똑같이 연다
//  - 저장: Firestore 만 (Cloud Storage 없음). 장면 하나 = 머리 문서 clipReports/{uid}_{칸 0~2} + 조각 clipReports/{id}/parts/{0~3}.
//    조각 b = 장면 JSON 을 UTF-8 로, 되면 gzip(CompressionStream)으로 줄여 CLIP_PART_MAX 바이트씩 자른 Firestore Bytes.
//    머리 문서와 조각을 한 묶음(writeBatch)으로 쓴다. 한 사람당 3칸: 빈 칸, 없으면 가장 오래된 칸을 덮어쓴다.
//    조각이 4개를 넘으면 프레임을 하나 걸러 하나씩 빼고 다시 만든다
//  - 운영자만 목록·조각을 읽는다 (운영자 화면 '플레이어가 보낸 장면'). 30일 지난 장면은 그 목록을 열 때 지운다.
//    회원이 동의를 끄면 보낸 장면도 지운다. 규칙: firestore.rules 14)
// 계정 저장소(account.js LocalAccountStore · account-firebase.js)가 같은 이름의 함수(setClipConsent·clipSlots·sendClipReport·
// deleteMyClipReports, 운영자: listClipReports·readClipReport·deleteClipReport·purgeClipReports)로 이 도구를 쓴다.
import { clipToJson, clipFileName } from './vision-rec.js';

export const CLIP_PART_MAX = 900000; // 조각 하나의 바이트 (Firestore 문서 1MiB 아래)
export const CLIP_MAX_PARTS = 4;
export const CLIP_SLOTS = 3;         // 한 사람당 남는 장면 수
export const CLIP_KEEP_DAYS = 30;    // 이만큼 지난 장면은 운영자 목록을 열 때 지운다
export const CLIP_LIST_MAX = 50;     // 운영자 화면 목록 (새것부터)
export const CLIP_FRAMES_MAX = 2000; // 머리 문서 frames 상한 (규칙과 같음)
/** 이 나이 이하(만 14세 미만)는 보호자가 함께 읽고 동의해야 켜진다 */
export const CLIP_GUARDIAN_AGE = 13;
export const CLIP_OFF_MSG = '장면 보내기가 꺼져 있어요';
export const CLIP_BAD_MSG = '보낼 장면이 맞지 않아요';
/** 머리 문서의 reason = 장면 이유를 쉼표로 (firestore.rules 의 모양과 같음) */
export const CLIP_REASON_RE = /^(jump|lost|report)(,(jump|lost|report)){0,2}$/;
/** 머리 문서의 q (그 판의 인식 품질 숫자 몇 개) 칸 이름 (firestore.rules smallQ 와 같음) */
export const CLIP_Q_KEYS = ['track', 'sure', 'bridged', 'lost', 'jumps', 'fps', 'w'];

// ---------- 동의 ----------
/** 보호자 동의가 필요한 나이인가 (나이를 모르면 필요) */
export const needsGuardian = (age) => !(Number(age) > CLIP_GUARDIAN_AGE);
/** 저장할 동의 값: 켰고, 만 14세 이상이거나 보호자가 함께 동의했을 때만 true */
export function clipConsent({ on, age, guardian } = {}) { return !!on && (!needsGuardian(age) || !!guardian); }

// ---------- 장면 -> 바이트 조각 -> 장면 ----------
/** 이 브라우저가 gzip 으로 줄이고 풀 수 있는가 (없으면 줄이지 않고 보낸다) */
export const canGzip = (g = globalThis) => typeof g.CompressionStream === 'function' && typeof g.DecompressionStream === 'function';
async function pipeBytes(u8, stream) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer()); }
export const gzipBytes = (u8) => pipeBytes(u8, new CompressionStream('gzip'));
export const gunzipBytes = (u8) => pipeBytes(u8, new DecompressionStream('gzip'));

/** 장면 글(JSON) -> 보낼 바이트 { bytes, gz } (gz: gzip 으로 줄였는지) */
export async function encodeClipText(text, { gzip = canGzip() } = {}) {
  const raw = new TextEncoder().encode(text);
  return gzip ? { bytes: await gzipBytes(raw), gz: true } : { bytes: raw, gz: false };
}
/** 바이트 -> size 바이트씩 조각 (복사본. 비어 있어도 조각 하나) */
export function chunkBytes(u8, size = CLIP_PART_MAX) {
  const out = [];
  for (let i = 0; i < u8.length; i += size) out.push(u8.slice(i, i + size));
  return out.length ? out : [new Uint8Array(0)];
}
export function joinBytes(parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
/** 조각들 -> 장면 글(JSON). gz 면 풀어서 */
export async function decodeClipParts(parts, gz) {
  const u8 = joinBytes(parts);
  if (gz && !canGzip()) throw new Error('이 브라우저는 압축된 장면을 풀지 못해요');
  return new TextDecoder().decode(gz ? await gunzipBytes(u8) : u8);
}

/**
 * 장면 -> 보낼 조각. 조각이 maxParts 개를 넘으면 프레임을 하나 걸러 하나씩 빼고(첫 프레임은 남김 — 시각 기준) 다시 만든다.
 * 반환: { parts, gz, size (바이트), frames (보낸 프레임 수), dropped (뺀 프레임 수) }
 */
export async function packClip(clip, { gzip = canGzip(), partMax = CLIP_PART_MAX, maxParts = CLIP_MAX_PARTS, toJson = clipToJson } = {}) {
  let c = clip;
  for (;;) {
    const { bytes, gz } = await encodeClipText(await toJson(c), { gzip });
    if (bytes.length <= partMax * maxParts) {
      return { parts: chunkBytes(bytes, partMax), gz, size: bytes.length, frames: c.frames.length, dropped: clip.frames.length - c.frames.length };
    }
    if (c.frames.length <= 1) throw new Error('장면이 너무 커서 보내지 못했어요');
    c = { ...c, frames: c.frames.filter((_, i) => i % 2 === 0) };
  }
}

/** 받은 조각 [{ rev, i, b: Uint8Array }] -> 장면 글. 조각 수·차례·rev(같은 보내기)가 머리 문서와 맞아야 한다 */
export async function clipTextOf(head, parts) {
  if (!Array.isArray(parts) || parts.length !== head.parts || parts.some((p, i) => !p || p.i !== i || p.rev !== head.rev)) {
    throw new Error('장면 조각이 맞지 않아요 (덮어쓴 장면일 수 있어요)');
  }
  return decodeClipParts(parts.map((p) => p.b), !!head.gz);
}

// ---------- 머리 문서 ----------
/** 머리 문서의 q: 그 판의 인식 품질 숫자 몇 개 (vision-log.js qualitySummary 에서, 없으면 빈 칸). 0~100000 정수만 */
export function clipQ(sum) {
  if (!sum) return {};
  const v = { track: sum.track_pct, sure: sum.sure_pct, bridged: sum.bridged_pct, lost: sum.lost_count, jumps: sum.jump_count, fps: sum.fps, w: sum.proc_width };
  const q = {};
  for (const k of CLIP_Q_KEYS) {
    const n = Math.round(Number(v[k]));
    if (Number.isFinite(n) && n >= 0 && n <= 100000) q[k] = n || 0; // -0 은 0 으로 (Firestore 가 실수로 저장해 규칙의 int 검사에 걸리지 않게)
  }
  return q;
}

/** 보낼 장면 확인 (규칙과 같은 범위). 맞지 않으면 CLIP_BAD_MSG, 맞으면 null */
export function validClipReport(rep) {
  const ok = !!rep && Array.isArray(rep.parts) && rep.parts.length >= 1 && rep.parts.length <= CLIP_MAX_PARTS
    && rep.parts.every((p) => p instanceof Uint8Array && p.length <= CLIP_PART_MAX)
    && CLIP_REASON_RE.test(String(rep.reason || ''))
    && Number.isInteger(rep.frames) && rep.frames >= 1 && rep.frames <= CLIP_FRAMES_MAX
    && Number.isInteger(rep.size) && rep.size >= 0 && rep.size <= CLIP_PART_MAX * CLIP_MAX_PARTS
    && typeof rep.mode === 'string' && rep.mode.length <= 40;
  return ok ? null : CLIP_BAD_MSG;
}

/** 머리 문서 (at 은 저장소가 서버 시간으로 채운다). 별명·회원 번호는 머리 문서에만 (운영자 목록용, 장면 파일에는 없음) */
export function clipHead(user, rep, rev) {
  return {
    uid: user.id, nick: user.nick, memberNo: Number.isInteger(user.memberNo) ? user.memberNo : null,
    rev, parts: rep.parts.length, size: rep.size, gz: !!rep.gz, mode: rep.mode, reason: rep.reason, frames: rep.frames, q: rep.q || {},
  };
}

/** 쓸 칸: 빈 칸(at 이 없음) 먼저, 없으면 가장 오래된 칸. slots = [{ slot, at }] (저장소의 clipSlots) */
export function chooseSlot(slots) {
  if (!slots?.length) return 0;
  const empty = slots.find((s) => s.at == null);
  if (empty) return empty.slot;
  return slots.reduce((a, b) => (b.at < a.at ? b : a)).slot;
}

/** 같은 보내기의 표시 (조각이 머리 문서와 같은 때 쓴 것인지): 무작위 12자 */
export function makeRev() {
  const a = new Uint8Array(6);
  if (globalThis.crypto?.getRandomValues) crypto.getRandomValues(a);
  else for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256);
  return [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** 받은 장면 파일 이름: 운영자 장면과 같은 모양 + '-p회원번호' (예: puck-clip-20261130-201500-jump-p17.json). 시각은 장면 파일의 at (찍은 때) */
export function playerClipFileName(head, text = '') {
  const m = /"at":"([^"]+)"/.exec(String(text).slice(0, 300));
  const at = (m && Date.parse(m[1])) || head.at || Date.now();
  const tag = Number.isInteger(head.memberNo) ? `p${head.memberNo}` : 'p';
  return clipFileName({ at, reasons: String(head.reason || 'clip').split(',') }).replace(/\.json$/, `-${tag}.json`);
}

// ---------- 결과 화면 ----------
/**
 * 결과 화면의 장면 보내기 줄:
 *  - 동의한 회원 + 이번 판 장면이 있음: { kind: 'send', n: 아직 안 보낸 장면 수 } (모두 보냈으면 { kind: 'sent', n })
 *  - 동의하지 않은 회원 + 이번 판에 이상한 순간이 있었음 + 이번 방문에 아직 안내하지 않음: { kind: 'hint' }
 *  - 그 밖 (게스트 포함): null
 */
export function clipOffer({ user, clips = [], sent = new Set(), problems = 0, hinted = false } = {}) {
  if (!user) return null;
  if (user.clipOk === true) {
    if (!clips.length) return null;
    const n = clips.filter((c) => !sent.has(c)).length;
    return n ? { kind: 'send', n } : { kind: 'sent', n: clips.length };
  }
  return problems > 0 && !hinted ? { kind: 'hint' } : null;
}

/** 미리 보기로 보여 줄 프레임: 처음 이상한 순간에 가장 가까운, 사진이 있는 프레임 (없으면 null) */
export function previewFrame(clip) {
  const fr = (clip?.frames || []).filter((f) => f.img);
  if (!fr.length) return null;
  const t = clip.marks?.[0]?.t ?? fr[Math.floor(fr.length / 2)].t;
  return fr.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a));
}
