// 운영자 화면 › 광고·소식 탭: 지역 광고(허브의 '내 주변 하키 소식') 만들기·끄기·지우기, 소식 받기(이메일 동의) 신청 목록·내보내기.
// 광고는 [나라 전체] 또는 [도시 중심 + 반경 km] 로 보인다 (src/hub.js pickAds). 도시 목록은 /areas.json (tools/areas.mjs)
// 소식 받기 목록은 Brevo·Mailchimp 같은 발송 서비스로 옮겨 보낸다 (CSV 복사). 첫 메일은 그 서비스의 '이중 확인(double opt-in)'으로
// 받는 사람이 직접 확인하게 하는 것이 안전하다 (남의 이메일을 적어 넣은 신청을 걸러 냄). 해지 링크: /unsubscribe/?id=문서id
// 온라인(Firebase) 저장소에서만 동작한다

const COUNTRIES = [['KR', '대한민국'], ['JP', '일본'], ['US', '미국'], ['CA', '캐나다'], ['*', '모든 나라']];
const LANGS = [['*', '모든 언어'], ['ko', '한국어', 'ko'], ['en', 'English', 'en'], ['ja', '日本語', 'ja']]; // 언어 이름은 그 언어로 (번역하지 않음: 첫 화면 언어 단추와 같게)

export function initOps({ $, esc, toast, app, isAdmin }) {
  const root = $('#adm-tab-ads');
  let areas = [];
  const store = () => (isAdmin(app.account?.current()) && typeof app.account?.listAds === 'function' ? app.account : null);
  const opt = (list, v) => list.map(([k, t, l]) => `<option value="${k}"${k === v ? ' selected' : ''}${l ? ` lang="${l}" data-ugc` : ''}>${esc(t)}</option>`).join('');

  root.innerHTML = `
    <section class="adm-sec">
      <h3>지역 광고</h3>
      <p class="muted">허브와 칼럼의 '내 주변 하키 소식'에 보입니다. 반경 0 = 그 나라 전체, 반경을 주면 고른 도시 중심에서 그 거리 안의 방문자에게만(방문자가 지역을 고르거나 '내 주변 소식 보기'를 눌렀을 때). 기간은 그 날짜를 포함합니다.</p>
      <form id="ops-ad-form" class="ops-form">
        <input type="hidden" name="id" />
        <label>제목<input name="title" maxlength="80" required placeholder="예: 겨울방학 스케이팅과 스틱핸들링 특강" /></label>
        <label>내용<textarea name="body" maxlength="300" rows="2" placeholder="예: 12/26~1/9, 초등부, 장비 대여"></textarea></label>
        <label>링크 (https)<input name="url" maxlength="300" placeholder="https://…" /></label>
        <label>광고주<input name="sponsor" maxlength="40" placeholder="예: ○○ 아이스링크" /></label>
        <div class="ops-row">
          <label>나라<select name="country">${opt(COUNTRIES, 'KR')}</select></label>
          <label>화면 언어<select name="lang">${opt(LANGS, '*')}</select></label>
        </div>
        <div class="ops-row">
          <label>도시 (중심)<select name="area"><option value="">(나라 전체)</option></select></label>
          <label>반경 km<input name="radiusKm" type="number" min="0" max="2000" step="5" value="0" /></label>
        </div>
        <div class="ops-row">
          <label>시작일<input name="start" type="date" /></label>
          <label>종료일<input name="end" type="date" /></label>
          <label>우선순위<input name="weight" type="number" min="0" max="100" value="0" /></label>
        </div>
        <label class="check-row"><input name="active" type="checkbox" checked /> 켜기</label>
        <p><button type="submit" class="btn btn-primary">광고 저장</button> <button type="reset" class="btn btn-ghost">새로 쓰기</button></p>
      </form>
      <div id="ops-ads" class="ops-list"></div>
    </section>
    <section class="adm-sec">
      <h3>소식 받기 신청</h3>
      <p class="muted">허브, 칼럼, 게임 결과 화면에서 나라별 동의(개인정보, 광고성 정보, 나이)를 모두 체크한 신청만 저장됩니다. 발송은 Brevo나 Mailchimp 같은 서비스에서: 아래 CSV 를 붙여 넣고, 첫 메일은 이중 확인으로 보내세요. 메일마다 수신 거부 링크와 보내는 사람(이름과 연락처)을 넣어야 합니다.</p>
      <p><button type="button" id="ops-subs-refresh" class="btn">불러오기</button> <button type="button" id="ops-subs-csv" class="btn btn-ghost">CSV 복사</button></p>
      <div id="ops-subs" class="ops-list"></div>
    </section>`;

  const form = root.querySelector('#ops-ad-form');
  const areaSel = form.area;
  fetch('/areas.json').then((r) => r.json()).then((list) => {
    areas = list;
    for (const cc of ['KR', 'JP', 'US', 'CA']) {
      const g = document.createElement('optgroup'); g.label = COUNTRIES.find(([k]) => k === cc)[1];
      for (const a of list.filter((x) => x.country === cc)) { const o = document.createElement('option'); o.value = a.id; o.textContent = a.name.ko; o.dataset.ugc = ''; g.appendChild(o); }
      areaSel.appendChild(g);
    }
  }).catch(() => {});
  areaSel.addEventListener('change', () => { const a = areas.find((x) => x.id === areaSel.value); if (a) { form.country.value = a.country; if (!(Number(form.radiusKm.value) > 0)) form.radiusKm.value = 40; } else form.radiusKm.value = 0; });

  let ads = [];
  const renderAds = () => {
    const box = root.querySelector('#ops-ads');
    if (!ads.length) { box.innerHTML = '<p class="muted">아직 광고가 없습니다</p>'; return; }
    box.innerHTML = `<table class="adm-table"><thead><tr><th>제목</th><th>대상</th><th>기간</th><th>상태</th><th></th></tr></thead><tbody>${ads.map((a) => `<tr data-id="${esc(a.id)}">
      <td data-ugc><b>${esc(a.title)}</b><br><small>${esc(a.sponsor || '')}</small></td>
      <td><span data-ugc>${esc(a.country)}${a.city ? `, ${esc(a.city)}` : ''}</span> ${a.radiusKm > 0 ? `${Number(a.radiusKm)} km` : '전국'}</td>
      <td data-ugc>${esc(a.start || '')} ~ ${esc(a.end || '')}</td>
      <td>${a.active === false ? '꺼짐' : '켜짐'}</td>
      <td><button type="button" class="btn btn-ghost" data-act="edit">고치기</button> <button type="button" class="btn btn-ghost" data-act="toggle">${a.active === false ? '켜기' : '끄기'}</button> <button type="button" class="btn btn-ghost" data-act="del">지우기</button></td></tr>`).join('')}</tbody></table>`;
  };
  const loadAds = async () => { const s = store(); if (!s) { root.querySelector('#ops-ads').innerHTML = '<p class="muted">온라인 저장소(Firebase)에서 운영자로 로그인해야 합니다</p>'; return; } ads = await s.listAds().catch(() => []); renderAds(); };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const s = store(); if (!s) return;
    const a = areas.find((x) => x.id === form.area.value);
    const ad = {
      id: form.id.value || undefined, title: form.title.value.trim(), body: form.body.value.trim(), url: form.url.value.trim(), sponsor: form.sponsor.value.trim(),
      country: form.country.value, lang: form.lang.value, city: a ? a.name.ko : '', lat: a ? a.lat : 0, lng: a ? a.lng : 0,
      radiusKm: a ? Math.max(0, Number(form.radiusKm.value) || 0) : 0, start: form.start.value, end: form.end.value, active: form.active.checked, weight: Number(form.weight.value) || 0,
      createdAt: Date.now(),
    };
    if (!ad.title) { toast('제목을 적어 주세요'); return; }
    if (ad.url && !/^https:\/\//.test(ad.url)) { toast('링크는 https:// 로 시작해야 합니다'); return; }
    try { await s.saveAd(ad); toast('광고를 저장했습니다'); form.reset(); form.id.value = ''; loadAds(); }
    catch (err) { toast(`저장하지 못했습니다: ${err.code || err.message}`); }
  });
  form.addEventListener('reset', () => { form.id.value = ''; });
  root.querySelector('#ops-ads').addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    const id = b.closest('tr').dataset.id, a = ads.find((x) => x.id === id), s = store(); if (!a || !s) return;
    if (b.dataset.act === 'edit') {
      form.id.value = a.id; form.title.value = a.title || ''; form.body.value = a.body || ''; form.url.value = a.url || ''; form.sponsor.value = a.sponsor || '';
      form.country.value = a.country || 'KR'; form.lang.value = a.lang || '*';
      form.area.value = areas.find((x) => x.name.ko === a.city)?.id || ''; form.radiusKm.value = a.radiusKm || 0;
      form.start.value = a.start || ''; form.end.value = a.end || ''; form.weight.value = a.weight || 0; form.active.checked = a.active !== false;
      form.scrollIntoView({ block: 'nearest' });
    } else if (b.dataset.act === 'toggle') { await s.saveAd({ ...a, active: a.active === false }); loadAds(); }
    else if (b.dataset.act === 'del') {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = '정말 지우기'; return; }
      await s.deleteAd(id); loadAds();
    }
  });

  let subs = [];
  /** CSV 한 칸: = + - @ 로 시작하는 글은 엑셀과 구글 시트가 수식으로 실행할 수 있어 앞에 ' 를 붙인다 (메일 칸은 아무나 적을 수 있다) */
  const q = (v) => `"${String(v ?? '').replace(/^(?=[=+\-@\t\r])/, "'").replace(/"/g, '""')}"`;
  const unsubUrl = (id) => `https://puck-trainer.com/unsubscribe/?id=${id}`;
  const day = (ms) => (ms ? new Date(ms).toISOString().slice(0, 10) : '');
  const renderSubs = () => {
    const box = root.querySelector('#ops-subs');
    if (!subs.length) { box.innerHTML = '<p class="muted">아직 신청이 없습니다</p>'; return; }
    const by = (k) => Object.entries(subs.reduce((m, x) => { const v = Array.isArray(x[k]) ? x[k].join('+') : x[k]; m[v] = (m[v] || 0) + 1; return m; }, {})).map(([v, n]) => `${esc(v)} ${n}`).join(', ');
    box.innerHTML = `<p>${subs.length}명. 나라 <span data-ugc>${by('country')}</span>. 주제 <span data-ugc>${by('topics')}</span></p>
      <table class="adm-table"><thead><tr><th>이메일</th><th>나라/언어</th><th>주제</th><th>동의</th><th>날짜</th><th></th></tr></thead><tbody>${subs.map((x) => `<tr data-id="${esc(x.id)}">
      <td data-ugc>${esc(x.email)}</td><td data-ugc>${esc(x.country)}/${esc(x.lang)}</td><td data-ugc>${esc((x.topics || []).join(', '))}</td><td data-ugc>${esc(x.consentVer || '')}</td><td>${day(x.at)}</td>
      <td><button type="button" class="btn btn-ghost" data-act="del">지우기</button></td></tr>`).join('')}</tbody></table>`;
  };
  const loadSubs = async () => { const s = store(); if (!s) return; subs = (await s.listSubscribers().catch(() => [])).sort((a, b) => (b.at || 0) - (a.at || 0)); renderSubs(); };
  root.querySelector('#ops-subs-refresh').addEventListener('click', loadSubs);
  root.querySelector('#ops-subs-csv').addEventListener('click', async () => {
    if (!subs.length) await loadSubs();
    const csv = ['email,country,lang,topics,consent_version,signed_up,source,unsubscribe_url', ...subs.map((x) => [x.email, x.country, x.lang, (x.topics || []).join('+'), x.consentVer, day(x.at), x.source, unsubUrl(x.id)].map(q).join(','))].join('\n');
    try { await navigator.clipboard.writeText(csv); toast(`${subs.length}명의 CSV 를 복사했습니다`); } catch { toast('복사하지 못했습니다'); }
  });
  root.querySelector('#ops-subs').addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-act="del"]'); if (!b) return;
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = '정말 지우기'; return; }
    await store()?.deleteSubscriber(b.closest('tr').dataset.id); loadSubs();
  });

  return { refresh: () => { loadAds(); loadSubs(); } };
}
