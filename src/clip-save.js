// 운영자 인식 녹화 장면을 고른 폴더에 바로 저장한다 (장면마다 '내려받기'를 누르지 않게).
// 컴퓨터의 Chrome·Edge 가 가진 폴더 쓰기(File System Access API)로, 운영자가 한 번 고른 폴더(예: 바탕 화면의 '퍽드리블 오류모음')에
// 장면이 생길 때마다 장면 파일(내려받기와 같은 JSON)을 쓴다. 고른 폴더는 이 기기(IndexedDB)에 기억해 두고,
// 사이트를 다시 열면 화면을 처음 누를 때 브라우저가 '파일 수정 허용'을 한 번 묻는다 ('방문할 때마다 허용'을 고르면 다시 묻지 않음).
// 운영자 장면은 이 컴퓨터의 그 폴더에만 쓰고 서버로 보내지 않는다. 폴더 쓰기가 없는 브라우저(휴대폰·사파리 등)는 예전처럼 내려받기.
// 플레이어가 보낸 장면(동의한 회원이 직접 보낸 것, clip-report.js)도 운영자 화면에서 받으면 같은 폴더에 같은 모양의 파일로 쓴다 (saveText).
import { clipJsonParts, clipFileName, REC_MAX_CLIPS, releaseClip } from './vision-rec.js';

export const SAVE_DB = 'puck-trainer-files'; // IndexedDB 이름 (Firebase 가 쓰는 것과 따로)
export const SAVE_KEY = 'clipDir';           // 고른 폴더(핸들)를 담는 키
const STORE = 'kv';
const NO_PERM = new Set(['NotAllowedError', 'SecurityError']); // 쓰기 허용이 없음 (다시 물어야 함)

/** 이 브라우저가 폴더를 골라 바로 쓸 수 있는지 (컴퓨터의 Chrome·Edge) */
export const canPickFolder = (w = globalThis) => typeof w?.showDirectoryPicker === 'function';

/** 작은 IndexedDB 키-값 저장소 (폴더 핸들은 localStorage 에 담을 수 없어서) */
export function idbStore(name = SAVE_DB, idb = globalThis.indexedDB) {
  let dbp = null;
  const db = () => (dbp ||= new Promise((res, rej) => {
    const r = idb.open(name, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => { dbp = null; rej(r.error); };
  }));
  const run = async (mode, fn) => {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction(STORE, mode), q = fn(t.objectStore(STORE));
      t.oncomplete = () => res(q.result);
      t.onerror = t.onabort = () => rej(t.error);
    });
  };
  return {
    get: (k) => run('readonly', (s) => s.get(k)),
    set: (k, v) => run('readwrite', (s) => s.put(v, k)),
    del: (k) => run('readwrite', (s) => s.delete(k)),
  };
}

/** 장면 하나를 폴더에 파일로 쓴다. 같은 이름이 이미 있으면 -2, -3 … 을 붙인다. 반환: 쓴 파일 이름 */
export async function writeClip(dir, clip, name = clipFileName(clip)) {
  const parts = [];
  for await (const p of clipJsonParts(clip)) parts.push(p); // 사진을 글자로 바꾸는 동안에는 파일을 만들지 않는다 (빈 파일이 남지 않게)
  return writeParts(dir, name, parts);
}

/** 이미 만든 장면 글(JSON)을 폴더에 파일로 (플레이어가 보낸 장면). 같은 이름이면 -2 … 반환: 쓴 파일 이름 */
export const writeText = (dir, name, text) => writeParts(dir, name, [text]);

/**
 * 쓰고 나서 크기를 확인한다. 2026-12-15 밤에 한 판(203422)이 0바이트로 남았다: 파일 이름만 만들어지고 내용은 못 쓴 채 끝난 것.
 * 다 써지지 않았으면 빈 파일을 지우고 WRITE_TRIES 번까지 다시 쓴다. 그래도 안 되면 오류 (장면은 메모리에 남아 있어 내려받을 수 있다)
 */
const WRITE_TRIES = 3;
async function writeParts(dir, name, parts) {
  const blob = new Blob(parts, { type: 'application/json' });
  let err = null;
  for (let k = 0; k < WRITE_TRIES; k++) {
    const file = await freeName(dir, name);
    try {
      const h = await dir.getFileHandle(file, { create: true }), w = await h.createWritable();
      try { await w.write(blob); await w.close(); } catch (e) { try { await w.abort(); } catch { /* 무시 */ } throw e; }
      const size = h.getFile ? (await h.getFile()).size : blob.size;
      if (size === blob.size) return file;
      err = new Error('파일이 다 저장되지 않았어요');
    } catch (e) { err = e; }
    try { await dir.removeEntry?.(file); } catch { /* 못 지워도 다음 이름으로 쓴다 */ }
    if (NO_PERM.has(err?.name)) break; // 쓰기 허용이 풀린 것은 다시 써도 같다
  }
  throw err;
}

async function freeName(dir, name) {
  const base = name.replace(/\.json$/i, '');
  for (let k = 1; k < 100; k++) {
    const n = k === 1 ? `${base}.json` : `${base}-${k}.json`;
    try { await dir.getFileHandle(n); } catch (e) { if (e?.name === 'NotFoundError') return n; throw e; }
  }
  return `${base}-${Date.now()}.json`;
}

/**
 * 장면 저장기. state: 'none'(고른 폴더 없음) | 'ask'(쓰기 허용이 필요 — 누른 순간에만 물을 수 있다) | 'ready'(바로 저장) | 'denied'(허용 안 함)
 * add(clip): 고른 폴더가 있으면 줄에 넣고, 허용돼 있으면 바로 쓴다. 허용 전에는 개수 제한 없이 들고 있다가(메모리 보호로 REC_MAX_CLIPS 까지) 허용되면 모두 쓴다.
 * 폴더에 쓴 장면은 사진을 비운다 (releaseClip — 게임을 여러 판 해도 메모리가 늘지 않게)
 * clip.save: 'wait'(저장 대기) | 'saved'(저장됨, clip.savedAs = 파일 이름) | 'error'(clip.saveError) | 'skip'(기다리다 밀려남)
 */
export class ClipSaver {
  constructor(kv = null) {
    this.kv = kv;
    this.dir = null;
    this.state = 'none';
    this.queue = [];
    this.busy = null;     // 쓰는 중이면 다 쓸 때 끝나는 Promise
    this.onChange = null; // 상태·저장 결과가 바뀜 (운영자 화면 새로 고침)
    this.onSaved = null;  // 장면 하나를 저장함 (clip)
  }

  /** 고른 폴더 이름 (경로는 브라우저가 알려 주지 않는다) */
  get folder() { return this.dir?.name || ''; }

  /** 사이트를 열 때: 기억해 둔 폴더를 꺼내 쓰기 허용 상태를 본다 (묻지는 않음) */
  async restore() {
    try { this.dir = (await this.kv?.get(SAVE_KEY)) || null; } catch { this.dir = null; }
    return this._set(this.dir ? stateOf(await this._perm(false)) : 'none');
  }

  /** '저장 폴더 고르기' (누른 순간에만 열 수 있다). 고르다 그만두면 그대로 */
  async pick(w = globalThis) {
    let dir;
    try { dir = await w.showDirectoryPicker({ id: 'puck-clips', mode: 'readwrite', startIn: 'desktop' }); } catch (e) {
      if (e?.name === 'AbortError') return this.state;
      throw e;
    }
    this.dir = dir;
    try { await this.kv?.set(SAVE_KEY, dir); } catch { /* 기억하지 못해도 이번 방문에는 쓴다 */ }
    this._set(stateOf(await this._perm(true)));
    this.flush();
    return this.state;
  }

  /** 쓰기 허용 묻기 (누른 순간에만 물을 수 있다) */
  async ask() {
    if (!this.dir) return this.state;
    this._set(stateOf(await this._perm(true)));
    this.flush();
    return this.state;
  }

  /** 자동 저장 끄기: 기억한 폴더를 잊는다 (이미 저장한 파일은 그대로) */
  async forget() {
    for (const c of this.queue) if (c.save === 'wait') c.save = null;
    this.dir = null;
    this.queue = [];
    try { await this.kv?.del(SAVE_KEY); } catch { /* 무시 */ }
    return this._set('none');
  }

  /** 새 장면. 고른 폴더가 없으면 false (예전처럼 운영자 화면에서 내려받기) */
  add(clip) {
    if (!this.dir || !clip) return false;
    clip.save = 'wait';
    this.queue.push(clip);
    while (this.queue.length > REC_MAX_CLIPS) { const old = this.queue.shift(); if (old.save === 'wait') old.save = 'skip'; }
    this.flush();
    this.onChange?.();
    return true;
  }

  /**
   * 플레이어가 보낸 장면(받은 JSON 글)을 고른 폴더에 바로 쓴다 (운영자 화면에서 받을 때).
   * 쓸 수 없으면(고른 폴더 없음·쓰기 허용 전) null — 그때는 내려받기. 반환: 쓴 파일 이름
   */
  async saveText(name, text) {
    if (!this.dir || this.state !== 'ready') return null;
    try { return await writeText(this.dir, name, text); } catch (e) {
      if (NO_PERM.has(e?.name)) { this._set('ask'); return null; } // 허용이 풀림: 이번에는 내려받기, 다음에 다시 묻는다
      throw e;
    }
  }

  /** 기다리는 장면을 하나씩 쓴다. 반환: 다 쓸 때 끝나는 Promise (쓸 것이 없거나 허용 전이면 쓰는 중인 것 또는 null) */
  flush() {
    if (this.busy || this.state !== 'ready' || !this.queue.length) return this.busy;
    this.busy = this._drain().finally(() => { this.busy = null; });
    return this.busy;
  }

  async _drain() {
    while (this.queue.length && this.state === 'ready' && this.dir) {
      const clip = this.queue[0];
      try {
        clip.savedAs = await writeClip(this.dir, clip);
        clip.save = 'saved';
        releaseClip(clip); // 폴더에 있으니 메모리의 사진은 비운다
        this.queue.shift();
        this.onSaved?.(clip);
      } catch (e) {
        if (NO_PERM.has(e?.name)) { this._set('ask'); break; } // 허용이 풀림: 장면은 줄에 그대로 두고 다시 허용되면 쓴다
        this.queue.shift();
        clip.save = 'error';
        clip.saveError = e?.name === 'NotFoundError' ? '폴더를 찾을 수 없어요' : e?.message || String(e);
      }
      this.onChange?.();
    }
  }

  async _perm(ask) {
    const o = { mode: 'readwrite' };
    try {
      const q = this.dir.queryPermission ? await this.dir.queryPermission(o) : 'granted';
      if (q === 'granted' || !ask || !this.dir.requestPermission) return q;
      return await this.dir.requestPermission(o);
    } catch { return 'prompt'; }
  }

  _set(s) {
    const changed = this.state !== s;
    this.state = s;
    if (changed) this.onChange?.();
    return s;
  }
}

const stateOf = (p) => (p === 'granted' ? 'ready' : p === 'denied' ? 'denied' : 'ask');
