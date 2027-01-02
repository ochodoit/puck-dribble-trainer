// ‘나중에 하기’: 글을 읽는 때와 퍽을 놓을 수 있는 때가 다른 사람을 위해, 게임 링크를 남겨 두게 한다 (칼럼의 맛보기와 안내 상자, 게임 첫 화면).
//  - 휴대폰, 태블릿: 기기의 공유 창 (LINE, 카카오톡, 문자, 메모). 공유 창이 없는 앱 안 브라우저와 컴퓨터: 링크 복사
//  - 단추: <button data-later="place" data-url="https://…" data-title="…">, 바로 뒤의 [data-later-done] 에 복사한 뒤의 안내
//  - 링크에는 utm_source=later 가 붙어 있다: 다시 온 사람은 애널리틱스의 유입 소스 later 로 센다 (개인을 알아보는 값은 없음)
//  - 통계: later_open { from } (눌렀다)   later_save { from, method: share | copy } (공유 창을 끝까지 했거나 복사됐다. 정말 보냈는지는 알 수 없다)
import { track } from './analytics.js';

/** 공유 창을 쓸 기기인가: 손가락으로 쓰는 기기이고 공유 창이 있을 때만 (컴퓨터의 공유 창은 낯설어서 복사로) */
export const canShare = (nav = navigator, coarse = matchMedia('(pointer: coarse)').matches) => coarse && typeof nav.share === 'function';

/** 링크 보내기: 공유 창(휴대폰, 태블릿)이나 복사. 돌려주는 값: 'share' | 'copy' | 'closed'(사람이 닫음) | 'fail'(복사까지 막힘) */
export async function sendLink(url, title) {
  if (canShare()) {
    try { await navigator.share({ title, url }); return 'share'; }
    catch (e) { if (e?.name === 'AbortError') return 'closed'; } // 다른 까닭이면 복사로
  }
  return (await copyText(url)) ? 'copy' : 'fail';
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* 아래 방법으로 */ }
  const t = document.createElement('textarea');
  t.value = text; t.readOnly = true; t.className = 'later-tmp';
  document.body.append(t); t.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { /* 복사를 막은 브라우저 */ }
  t.remove();
  return ok;
}

export function initLater(doc = document) {
  for (const b of doc.querySelectorAll('[data-later]')) {
    const done = b.parentElement.querySelector('[data-later-done]'), from = b.dataset.later;
    b.addEventListener('click', async () => {
      const { url, title } = b.dataset;
      track('later_open', { from });
      const how = await sendLink(url, title), ok = how === 'copy';
      if (ok || how === 'share') track('later_save', { from, method: how });
      if (!done || how === 'share' || how === 'closed') return;
      // 복사까지 막힌 브라우저: 주소를 글자로 보여 주어 길게 눌러 고르게 한다
      done.querySelector('[data-ok]').hidden = !ok;
      done.querySelector('[data-url-text]').textContent = ok ? '' : url;
      done.hidden = false;
    });
  }
}
