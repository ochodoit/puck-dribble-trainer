// 별명 거르기: 아이들이 보는 공개 화면(첫 화면 나이대별 1위·랭킹)에 욕설·성적인 말·혐오 표현이 뜨지 않게 한다.
//  - 새 별명: 가입할 때 막는다 (account.js validateProfile). 서버 규칙(firestore.rules validNick)도 큰 말은 같이 막는다
//  - 이미 있는 별명: 공개 화면에서 '선수 #등번호'로 가린다 (week-top.js, main.js 랭킹). 기록 자체는 운영자가 랭킹에서 지운다
// 비교 전에 별명을 고른다: NFKC(전각→반각·반각 가타카나→전각), 소문자, 가타카나→히라가나, 숫자·기호를 비슷한 글자로(0→o 1→i 3→e 4→a 5→s 7→t @→a $→s)
//  - SUB: 별명 어디에 들어 있어도 막는 말. 다른 낱말 속에 들어갈 일이 거의 없는 것만 넣는다 (띄어쓰기·_-. 를 뺀 뒤 찾음)
//  - WORD: 별명 전체이거나, 띄어쓰기·_-. 로 나뉜 조각 하나가 그 말일 때만 막는다 (Dickson·Essex·ころすけ 같은 이름은 그대로)
// 목록을 고치면 test/harness.html 의 '별명 거르기' 검사와 firestore.rules 의 validNick 도 같이 본다

const SUB = [
  // 한국어
  '씨발', '시발', '씨바', '씨팔', '시팔', '씹', '좆', '존나', '병신', '븅신', '빙신', '지랄', '개새', '개색', '개세끼', '썅', '니미', '느금', '니애미', '애미', '섹스', '보지', '자지', '강간', '창녀', '꼴리',
  '짱깨', '쪽바리', '깜둥', '틀딱', 'ㅅㅂ', 'ㅆㅂ', 'ㅂㅅ', 'ㅄ', 'ㅈㄹ',
  // 영어
  'fuck', 'shit', 'bitch', 'cunt', 'nigg', 'fagg', 'whore', 'slut', 'porn', 'rapist', 'hitler', 'asshole', 'dickhead', 'motherf', 'cocksuck', 'jerkoff', 'retard', 'penis', 'vagina', 'kkk',
  // 일본어 (가타카나는 히라가나로 바꾼 뒤 찾는다)
  'ちんこ', 'ちんぽ', 'まんこ', 'せっくす', 'れいぷ', 'きちがい', 'がいじ', '死ね', '殺す', '氏ね',
];
const WORD = [
  '미친', '미친놈', '미친년', 'ㅗ', 'ㅗㅗ', '놈', '년',
  'fuk', 'fck', 'fag', 'nazi', 'pedo', 'wank', 'boob', 'boobs', 'tits', 'sex', 'sexy', 'dick', 'cock', 'ass', 'anal', 'cum', 'kys', 'rape',
  'しね', 'ころす', 'うんこ', 'ちんちん', 'ばか', 'あほ',
];

const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };
const fold = (s) => String(s || '').normalize('NFKC').toLowerCase()
  .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)) // 가타카나 → 히라가나
  .replace(/[013457@$!]/g, (c) => LEET[c]);
const SUB_F = SUB.map(fold), WORD_F = new Set(WORD.map(fold));

/** 공개 화면에 내보이면 안 되는 별명인가 */
export function badNick(nick) {
  const f = fold(nick).trim();
  if (!f) return false;
  const squashed = f.replace(/[\s_.\-]+/g, '');
  if (SUB_F.some((w) => squashed.includes(w))) return true;
  return WORD_F.has(squashed) || f.split(/[\s_.\-]+/).some((p) => WORD_F.has(p));
}

/** 공개 화면에 보일 별명: 거른 별명이면 '선수' (anon: 그 언어의 말) */
export const shownNick = (nick, anon = '선수') => (badNick(nick) ? anon : String(nick || ''));
