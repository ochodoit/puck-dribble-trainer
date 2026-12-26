// 어느 판인가. 공식 사이트(puck-trainer.com)는 false.
// tools/build-itch.mjs 가 itch.io 에 올리는 묶음을 만들 때 묶음 안의 이 파일만 true 로 바꿔 쓴다 (저장소의 이 파일은 늘 false).
// itch.io 판 = 손님 판: 가입, 로그인, 랭킹, 커뮤니티 없이 코스 게임 13가지만 (자유 연습은 커뮤니티의 코스로 열려 공식 사이트에만). 기록은 그 기기에만 남고, 랭킹과 가입은 공식 사이트로 안내한다.
export const ITCH = false;

/** 공식 사이트 주소 (itch.io 판에서 랭킹, 가입, 안내 페이지로 보낼 때) */
export const SITE = 'https://puck-trainer.com/';

/** itch.io 판의 언어별 파일: 영어가 첫 화면(index.html), 한국어 ko.html, 일본어 ja.html (모두 묶음 맨 위 폴더) */
export const ITCH_PAGES = { en: 'index.html', ko: 'ko.html', ja: 'ja.html' };
export const itchPage = (l) => ITCH_PAGES[l] || ITCH_PAGES.en;

/** 공식 사이트에서 그 언어의 주소 (section 예: 'play/'). 한국어는 맨 앞, 영어와 일본어는 /en/, /ja/ */
export const siteUrl = (l, section = '') => `${SITE}${l === 'en' || l === 'ja' ? `${l}/` : ''}${section}`;

/**
 * itch.io 가 게임을 띄우는 주소인가: 게임 파일은 html-classic.itch.zone (예전 주소 *.ssl.hwcdn.net) 에서,
 * 페이지 자체는 itch.io 에서 열린다 (전체 화면 새 창 포함)
 */
export function isItchHost(loc) {
  const h = String(loc?.hostname || '');
  return loc?.protocol === 'https:' && (h === 'itch.zone' || h.endsWith('.itch.zone') || h.endsWith('.hwcdn.net') || h === 'itch.io' || h.endsWith('.itch.io'));
}
