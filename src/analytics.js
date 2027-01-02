// 방문·플레이 통계: Google 애널리틱스 4 (GA4, Firebase 프로젝트 headsuppuck 에 연결된 속성).
// 공식 주소(https://puck-trainer.com)에서만 켠다 — 내 컴퓨터·테스트·같은 Wi-Fi에서는 아무것도 보내지 않는다.
// 개인정보(별명·나이·팀·등번호·계정 id)는 보내지 않고, 광고용 신호(Google 신호·광고 맞춤설정)도 끈다.
// 보내는 이벤트 (GA 관리 > 맞춤 정의에 같은 이름으로 측정기준 mode·member·completed·method·error, 측정항목 play_seconds 등록):
//   game_start { mode, member }   game_end { mode, member, completed, play_seconds, score }
//   team_open (팀 링크로 들어옴)   team_share { method } (팀 링크를 보냄). 팀 이름은 보내지 않는다
//   sign_up { method }   login { method }   camera_start   camera_error { error }   puck_registered
//   install_prompt { outcome }   install_help { kind }   app_installed   (바로가기 만들기, src/install.js)
//   홈의 TV(src/home-tv.js)와 게임 소개 페이지의 카메라 없이 체험하기 (src/hub-demo.js, 자동으로 도는 장면은 안 셈): demo_play { mode, input }   demo_end { mode, score }   demo_pick { mode, from: tabs | card | next }
//   칼럼 안 맛보기도 demo_play, demo_end 로 센다 (어느 글인지는 페이지 경로로 구분). 맛보기가 반쯤 보이면 demo_view { mode }
//   나중에 하기 (src/later.js): later_open { from }   later_save { from, method: share | copy }   다시 온 사람은 유입 소스 utm_source=later
//   게임으로 가는 링크 클릭 (src/page.js, 안내 페이지 전부): play_click { from, mode? } — from = 어느 단추(data-cta), mode = 도전 링크의 게임
//   홈에서 어디까지 보고 떠났는지 (src/seen.js): see_01_hero ~ see_10_end (내 방 칸은 06b_room), leave_<구역> { seconds }, stay_5s, stay_30s
//   sep_check { result }   (시작 준비 끝 인식 점검: 'good' 또는 먼저 고칠 항목 floor·stick·light·clutter, src/sep-check.js)
//   reg_size { result }   (시작 준비 3/3 등록 크기 검사: ok | big | small, src/reg-size.js)
//   share_card { mode, method, size }   (결과 카드 공유·저장. size = '4:5' 카드 | '9:16' 세로 스토리 — 보려면 측정기준 size 도 등록)
//   다시 올 이유 (2026-12-24, src/main.js, src/jersey-maker.js): finish_open { from: result | practice }   finish_done { picked: yes | no }
//     next_pick { mode, why: again | new | weak | old } (끝낼 때 다음 게임을 고름)   next_start { mode, days } (첫 화면에서 그 게임으로 시작)   next_done { mode, days } (그 게임을 끝까지)
//     touch_mark { count } (터치 100, 500, 1000 ... 번을 넘음)   week_stamp { count } (오늘 도장을 받음)   week_goal { goal } (이번 주 목표를 채운 날. 기본 2번)
//     jersey_open { from: room | card | page }   jersey_make { from } (처음 하나라도 바꿈)   jersey_mix   jersey_share { method }   jersey_play { days, from: 만든 자리 } (만든 지 7일 안에 카메라로 게임을 시작, 한 번만)
//     이름, 번호, 색은 보내지 않는다
//   손님에게 가입 권하기 (2026-12-25, src/main.js): join_ask { from: room } (유니폼이 걸린 방에 한 줄이 보임)   join_later { from }   join_click { from: splash | result | room }
//   내 방 (src/room.js): room_open { from: home | start | back | pick | finish }   room_wins { item: all 또는 물건 이름 } (진열장)
//     room_decorate { from: button | things | letters } (꾸미기 서랍을 엶)   room_brag { from: room | case } (자랑하기 그림을 봄)   room_share { method: share | download }   room_flag { flag: a | b } (깃발에 적음). 놓은 자리, 적은 글과 붙인 글자, 이름은 보내지 않는다
//   시작 준비 단계 (src/main.js): area_fit (1/3 네 모서리 맞춤 끝)   stick_registered (2/3 스틱 등록 끝)   puck_registered 는 위
//     no_floor (바닥 맞추기에서 '카메라 없이 체험하기' -> 이어서 trial_start)   area_shaky (휴대폰을 손에 든 채 완료를 눌러 '세워 두고 다시'를 봄)
//     puck_tuned (등록한 화면에서 퍽이 잘 안 읽혀 견주는 방법이나 허용 오차를 고침)   puck_like_floor (퍽과 바닥 색이 비슷해 못 가름)
//     no_puck (퍽 등록에서 '지금 퍽이 없어요' -> 이어서 trial_start). 12초 동안 등록이 안 됐을 때 한 번:
//     puck_stuck_empty (원에 아무것도 안 놓음)   puck_stuck_seen (놓았는데 못 잡음)   puck_stuck_ring (빈 원을 비었다고 못 봄)   stick_stuck
//   미니게임으로 가는 띠: quick_click { from: home | columns | column }   나라 대항 (src/battle-ui.js): battle_join { game, team }   battle_better { game }
//   반응속도 테스트 (/reaction/, src/reaction.js): reaction_start { from: challenge | direct }   reaction_done { ms, result: win | lose | tie | none }
//     reaction_share { method: share | copy } (도전장)   reaction_save { method: share | download } (결과 그림). 도전장으로 온 사람은 유입 소스 reaction_challenge
// 통계 스위치 (주소 끝 ?stats=..., 그 브라우저에 기억된다):
//   off    = 이 기기는 아무것도 안 보냄 (운영자 휴대폰·태블릿처럼 운영자로 로그인하지 않는 시험 기기). on = 다시 보냄(시험 표시도 지움)
//   tester = 직접 부탁한 시험 사용자. 보내긴 하되 사용자 속성 tester=yes 를 붙여 자연 유입과 나눠 본다
//            (GA 관리 > 맞춤 정의 > 사용자 범위 측정기준 'tester' 를 등록해야 보고서에서 나눌 수 있다)
export const GA_ID = 'G-ZMXQ9TNPLQ';
const HOSTS = ['puck-trainer.com', 'www.puck-trainer.com'];

let send = null; // 켜지면 gtag 함수

/** 이 주소에서 통계를 켜는가: 공식 주소(https)만 */
export const analyticsAllowed = (loc) => loc?.protocol === 'https:' && HOSTS.includes(loc?.hostname);

// 운영자가 쓰는 브라우저는 통계에서 뺀다: 운영자로 로그인하면 이 표시를 남기고, 그 뒤로 이 브라우저에서는 아무것도 보내지 않는다
const SKIP_KEY = 'puck.stats.skip';
const TESTER_KEY = 'puck.stats.tester';
const store = (doc) => { try { return doc?.defaultView?.localStorage || globalThis.localStorage || null; } catch { return null; } };
const getKey = (st, k) => { try { return st?.getItem(k) === '1'; } catch { return false; } };
const setKey = (st, k, on) => { try { if (on) st?.setItem(k, '1'); else st?.removeItem(k); } catch { /* 사생활 보호 모드 */ } };
export function skipMyStats() { send = null; setKey(store(globalThis.document), SKIP_KEY, true); }

/** 주소의 ?stats=off | on | tester 를 이 브라우저에 기억한다. 반환: 지금 상태 { skip, tester } */
export function applyStatsSwitch(loc, st) {
  let v = '';
  try { v = new URLSearchParams(loc?.search || '').get('stats') || ''; } catch { /* 주소 없음 */ }
  if (v === 'off') setKey(st, SKIP_KEY, true);
  else if (v === 'on') { setKey(st, SKIP_KEY, false); setKey(st, TESTER_KEY, false); }
  else if (v === 'tester') { setKey(st, SKIP_KEY, false); setKey(st, TESTER_KEY, true); }
  return { skip: getKey(st, SKIP_KEY), tester: getKey(st, TESTER_KEY) };
}

/** GA4 태그를 한 번만 불러온다. 반환: 켜졌는지 */
export function initAnalytics(loc = globalThis.location, doc = globalThis.document) {
  if (send) return true;
  if (!doc || !analyticsAllowed(loc)) return false;
  const sw = applyStatsSwitch(loc, store(doc));
  if (sw.skip) return false;
  const w = doc.defaultView;
  w.dataLayer = w.dataLayer || [];
  w.gtag = function gtag() { w.dataLayer.push(arguments); }; // gtag.js 가 읽는 형식 그대로 (arguments 객체)
  w.gtag('js', new Date());
  if (sw.tester) w.gtag('set', 'user_properties', { tester: 'yes' }); // 직접 부탁한 시험 사용자 (config 앞에 둬야 첫 이벤트부터 붙는다)
  w.gtag('config', GA_ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
  const s = doc.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  doc.head.appendChild(s);
  send = w.gtag;
  return true;
}

/** 이벤트 하나 (꺼져 있으면 아무것도 안 함). 값은 숫자와 짧은 글자만 — 통계가 실패해도 게임은 그대로 */
export function track(name, params = {}) {
  if (!send) return;
  try { send('event', name, params); } catch { /* 무시 */ }
}

/**
 * 게임(/play/, /en/play/, /ja/play/)으로 가는 링크면 play_click 에 보낼 값, 아니면 null.
 * from: 어느 단추인지 (영문 소문자 짧은 이름만, 아니면 'link'). mode: 도전 링크(?ch=arcade.60.normal)의 게임 id
 */
export function playLinkInfo(href, from = 'link', origin = null) {
  let u;
  try { u = new URL(href); } catch { return null; }
  if (origin && u.origin !== origin) return null;
  if (!/^\/((en|ja)\/)?play\/(index\.html)?$/.test(u.pathname)) return null;
  const info = { from: /^[a-z]{1,12}$/.test(from) ? from : 'link' };
  const mode = (u.searchParams.get('ch') || '').split('.')[0];
  if (/^[a-z0-9]{1,12}$/.test(mode)) info.mode = mode;
  return info;
}
