// Meeting room: start a meeting, follow the one running, read old ones. Server side: meeting.py.
// EN: Opened from the tape recorder in a meeting room (a room with theme "meeting"), from the lobby concierge's menu or
//     with openMeet(). A meeting asks several agents the same question once and keeps the record; only you can start
//     one. While it runs, the attendees sit in the meeting room and what they said shows as speech bubbles (office.js).
// KO: 회의실(테마 "meeting")의 녹음기, 로비 안내 고양이 메뉴, 또는 openMeet() 로 연다. 회의는 여러 에이전트에게 같은 질문을
//     한 번 하고 기록을 남긴다. 시작은 사용자만 할 수 있다. 회의 중에는 참석자가 회의실에 모이고 한 말이 말풍선으로 보인다.
// JA: 会議室（テーマ "meeting"）の録音機、ロビーの案内係メニュー、または openMeet() で開く。会議は複数のエージェントに同じ質問を
//     1 回して記録を残す。始められるのはユーザーだけ。会議中は出席者が会議室に集まり、発言が吹き出しで表示される。
let meet = null;   // {timer, list, view: 'home' | 'past', past, sig}

function makeRecorder() {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'recorder'; b.title = t('mt_rec'); b.setAttribute('aria-label', t('mt_rec'));
  const cv = canvas('rec', 18, 16);
  paint(cv, (g) => {
    const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    r(1, 4, 16, 11, '#2a2a33'); r(2, 5, 14, 9, '#4a4a58');                       // body
    r(3, 6, 5, 5, '#1a1a22'); r(10, 6, 5, 5, '#1a1a22');                         // reels
    r(4, 7, 3, 3, '#d9d2c0'); r(11, 7, 3, 3, '#d9d2c0'); r(5, 8, 1, 1, '#1a1a22'); r(12, 8, 1, 1, '#1a1a22');
    r(3, 12, 8, 1, '#8a8a9a'); r(13, 12, 2, 1, data?.meeting ? '#ff4a3a' : '#7a3a3a');   // keys and the REC lamp
    r(6, 1, 6, 3, '#2a2a33'); r(7, 2, 4, 1, '#8a8a9a');                           // handle
  });
  b.append(cv);
  b.addEventListener('click', (e) => { e.stopPropagation(); openMeet(); });
  return b;
}

async function meetCall(body) {
  try {
    const r = await api('api/meeting', body), j = await r.json().catch(() => ({}));
    if (!r.ok) { toast(t('mt_fail', { e: j.error || r.status })); return null; }
    return j;
  } catch { toast(t('mt_fail', { e: t('ed_net') })); return null; }
}
async function meetLoad() {
  if (!meet) return;
  try { const j = await getJSON('api/meetings'); if (!j || !Array.isArray(j.past)) throw 0; if (meet) meet.list = j; }
  catch { if (meet && !meet.list) $('#meet-body').innerHTML = `<p class="mt-none">${esc(t('mt_loadFail'))}</p>`; return; }   // the timer tries again
  const p = meet.past;                                 // minutes still being written: keep reading that record
  if (meet.view === 'past' && p && ['waiting', 'writing'].includes(p.minutes?.state)) {
    try { const j = await getJSON('api/meeting?id=' + encodeURIComponent(p.id)); if (j.meeting && meet?.past === p) meet.past = j.meeting; } catch { /* next tick */ }
  }
  if (!meet) return;
  meetRender();
}
function openMeet() {
  if (CHAT_ONLY) return;
  $('#meet').style.setProperty('--fur', '#6b7f5c');
  $('#meet').hidden = back.hidden = false;
  $('#meet-close').textContent = t('close');
  $('#meet-back').textContent = t('cm_back');
  meet = { list: null, view: 'home', past: null, sig: '', timer: setInterval(meetLoad, 2500) };
  $('#meet-title').textContent = t('mt_title'); $('#meet-sum').textContent = '';
  $('#meet-body').innerHTML = `<p class="mt-none">${esc(t('mt_loading'))}</p>`;
  meetLoad();
}
function closeMeet() {
  if ($('#meet').hidden) return;
  clearInterval(meet?.timer); meet = null;
  $('#meet').hidden = true; backSync();
}
$('#meet-close').addEventListener('click', closeMeet);
$('#meet-back').addEventListener('click', () => { if (meet) { meet.view = 'home'; meet.past = null; meet.sig = ''; meetRender(); } });

const mtTime = (s) => new Date(s * 1000).toLocaleString(lang, { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const mtWho = (m, e) => (e.who === 'user' ? t('mt_me') : e.who === 'system' ? t('mt_title') : tx(e.name));   // old records may hold a {en, ko, ja} name
// The record reads like a group chat: each agent's face and a bubble, your own notes on the right.
const mtFaces = {};
function mtFace(id) {
  const a = data?.agents.find((x) => x.id === id), lk = lookOf(a || { id, kind: 'claude' });
  const key = id + '|' + JSON.stringify(lk).length + '|' + (ls('mw.species') || '') + '|' + artScale;
  if (mtFaces[id]?.key !== key) { const cv = canvas('', 16, 11); paint(cv, (g) => S.drawHead(g, lk)); mtFaces[id] = { key, url: cv.toDataURL() }; }
  return mtFaces[id].url;
}
const mtBody = (e) => (/^\s*\[PASS\]\s*$/i.test(e.text) ? `<i class="mt-pass">${esc(t('mt_pass'))}</i>` : md(e.text));
function mtBubble(m, e, i) {
  if (e.who === 'system') return `<div class="note">${esc(e.text)}</div>`;
  const tag = e.kind === 'summary' ? `<i class="mt-tag">${esc(t('mt_sum'))}</i>` : e.kind === 'note' ? `<i class="mt-tag">${esc(t('mt_noteTag'))}</i>` : '';
  if (e.who === 'user') return `<div class="msg u k-${e.kind}"><div class="bub2">${tag}${mtBody(e)}</div></div>`;
  const first = m.log[i - 1]?.who !== e.who || m.log[i - 1]?.round !== e.round;
  const round = e.kind === 'say' && m.limits.rounds > 1 && first ? `<i class="mt-r">${e.round}</i>` : '';
  return `<div class="msg a k-${e.kind}"><img class="av" src="${mtFace(e.who)}" alt=""><div class="mt-col">${first ? `<span class="mt-nm">${esc(mtWho(m, e))}${round}</span>` : ''}<div class="bub2">${tag}${mtBody(e)}</div>${e.cut ? `<i class="mt-cut">${esc(t('mt_cut'))}</i>` : ''}</div></div>`;
}
// The minutes: one document the scribe (an agent) wrote after the meeting closed.
function mtMinutes(m) {
  const mn = m.minutes; if (!mn) return '';
  const busy = mn.state === 'waiting' || mn.state === 'writing';
  const body = mn.text ? `<div class="mt-doc">${md(mn.text)}</div>${mn.cut ? `<p class="mt-cut">${esc(t('mt_cut'))}</p>` : ''}` : `<p class="mt-none">${esc(t(busy ? 'mt_minBusy' : 'mt_minNone', { name: mn.name }))}</p>`;
  return `<section class="mt-min"><h3><span>${esc(t('mt_min'))}</span><small>${esc(t('mt_minBy', { name: mn.name }))}${busy && mn.text ? ' · ' + esc(t('mt_minBusy', { name: mn.name })) : ''}</small></h3>${body}` +
    `<div class="mt-btns"><a class="mt-dl" href="api/meeting?id=${encodeURIComponent(m.id)}&fmt=md" download="meeting-${esc(m.id)}.md">${esc(t('mt_dl'))}</a></div></section>`;
}
function meetLogHTML(m) {
  const rows = m.log.map((e, i) => mtBubble(m, e, i)).join('');
  const typing = m.members.filter((x) => x.status === 'asked' && !m.log.some((e) => e.who === x.id && e.round === m.round && e.kind === 'say'))
    .map((x) => `<div class="msg a typing"><img class="av" src="${mtFace(x.id)}" alt=""><div class="mt-col"><span class="mt-nm">${esc(tx(x.name))}</span><div class="bub2"><span class="dots"><i></i><i></i><i></i></span></div></div></div>`).join('');
  const chips = m.members.map((x) => `<span class="mt-chip ${x.status}" title="${esc(x.why || '')}">${esc(tx(x.name))} · ${esc(t('mt_s_' + x.status))}</span>`).join('');
  return `<p class="mt-topic">${esc(m.topic)}</p><div class="mt-chips">${chips}</div><div class="mt-log">${rows + typing || `<p class="mt-none">${esc(t('mt_waiting'))}</p>`}</div>`;
}
function meetRender() {
  if (!meet || !meet.list) return;
  const L = meet.list, cur = L.current, body = $('#meet-body');
  $('#meet-back').hidden = meet.view === 'home';
  if (meet.view === 'past' && meet.past) {
    const m = meet.past;
    $('#meet-title').textContent = t('mt_past'); $('#meet-sum').textContent = `${mtTime(m.created)} · ${t('mt_st_' + m.state)}`;
    const sig = 'p' + m.id + (m.minutes ? m.minutes.state + m.minutes.text.length : ''); if (sig === meet.sig) return; meet.sig = sig;
    body.innerHTML = mtMinutes(m) + meetLogHTML(m) + `<p class="mt-note">${esc(t('mt_notApproval'))}</p>`;
    return;
  }
  $('#meet-title').textContent = t('mt_title');
  $('#meet-sum').textContent = cur ? t('mt_st_' + cur.state) + (cur.limits.rounds > 1 && cur.state === 'asking' ? ` · ${cur.round}/${cur.limits.rounds}` : '') : L.demo ? t('mt_demo') : t('mt_idle');
  if (cur) {
    const sig = 'c' + JSON.stringify([cur.state, cur.round, cur.log.length, cur.members.map((x) => x.status + x.text.length), L.past.length, L.past[0]?.minutes]);
    if (sig === meet.sig) return;
    const keep = body.querySelector('#mt-say')?.value || '';
    meet.sig = sig;
    const review = cur.state === 'review', more = cur.round < L.limits.rounds;
    body.innerHTML = meetLogHTML(cur) +
      (review ? `<textarea id="mt-say" rows="3" maxlength="6000" placeholder="${esc(t('mt_sayHint'))}"></textarea><label class="mt-tell"><input type="checkbox" id="mt-tell" checked> ${esc(t('mt_tell'))}</label>` : '') +
      `<div class="mt-btns">${review && more ? `<button type="button" data-mt="round">${esc(t('mt_round'))}</button>` : ''}` +
      `${review ? `<button type="button" class="go" data-mt="end">${esc(t('mt_end'))}</button>` : ''}` +
      `<button type="button" class="danger" data-mt="stop">${esc(t('mt_stop'))}</button></div><p class="mt-note">${esc(t('mt_notApproval'))}</p>` + mtPastHTML(L);
    if (keep && body.querySelector('#mt-say')) body.querySelector('#mt-say').value = keep;
    const log = body.querySelector('.mt-log'); log.scrollTop = log.scrollHeight;
    return;
  }
  const sig = 'h' + L.past.length + (L.past[0]?.id || '') + (L.past[0]?.minutes || '') + lang;
  if (sig === meet.sig) return;
  meet.sig = sig;
  const awake = (data?.agents || []).filter((a) => a.state !== 'sleep' && !a.guest || (a.state !== 'sleep' && a.guest));
  const free = (a) => a.state === 'idle' && !a.asks && ['claude', 'agy'].includes(a.kind);
  body.innerHTML = L.demo ? `<p class="mt-none">${esc(t('mt_demo'))}</p>` : `<form id="mt-form">
    <label class="mt-l">${esc(t('mt_topic'))}<textarea name="topic" rows="3" maxlength="600" required placeholder="${esc(t('mt_topicHint'))}"></textarea></label>
    <fieldset class="mt-modes"><legend>${esc(t('mt_who'))}</legend>
      <label><input type="radio" name="mode" value="awake" checked> ${esc(t('mt_m_awake'))}</label>
      <label><input type="radio" name="mode" value="random"> ${esc(t('mt_m_random'))} <input type="number" name="n" min="1" max="${L.limits.members}" value="3" class="mt-n"></label>
      <label><input type="radio" name="mode" value="pick"> ${esc(t('mt_m_pick'))}</label>
      <div class="mt-pick" hidden>${awake.map((a) => `<label class="${free(a) ? '' : 'busy'}"><input type="checkbox" name="ids" value="${esc(a.id)}"> ${esc(a.name)}${free(a) ? '' : ` <i>${esc(t('mt_busy'))}</i>`}</label>`).join('') || esc(t('mt_nobody'))}</div>
    </fieldset>
    <label class="mt-l">${esc(t('mt_mod'))}<select name="moderator"><option value="user">${esc(t('mt_me'))}</option>${awake.filter(free).map((a) => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</select></label>
    <label class="mt-l">${esc(t('mt_scribe'))}<select name="scribe"><option value="auto">${esc(t('mt_scribeAuto'))}</option><option value="none">${esc(t('mt_scribeNone'))}</option>${awake.filter((a) => ['claude', 'agy'].includes(a.kind)).map((a) => `<option value="${esc(a.id)}">${esc(tx(a.name))}</option>`).join('')}</select></label>
    <p class="mt-note">${esc(t('mt_scribeHint'))}</p>
    <label class="mt-l mt-row">${esc(t('mt_rounds'))} <input type="number" name="rounds" min="1" max="${L.limits.rounds}" value="1"></label>
    <p class="mt-note">${esc(t('mt_roundsHint'))}</p>
    <details class="mt-lim"><summary>${esc(t('mt_limits'))}</summary>
      <label>${esc(t('mt_chars'))} <input type="number" name="chars" min="100" max="2000" step="100" value="600"></label>
      <label>${esc(t('mt_wait'))} <input type="number" name="wait" min="1" max="30" value="5"></label>
      <label>${esc(t('mt_max'))} <input type="number" name="max" min="1" max="${L.limits.members}" value="5"></label>
    </details>
    <p class="mt-note">${esc(t('mt_cost'))}</p>
    <div class="mt-btns"><button type="submit" class="go">${esc(t('mt_start'))}</button></div></form>` +
    mtPastHTML(L);
}
// The list of old meetings. It also shows under a running meeting, so the records can be read while one is open.
function mtPastHTML(L) {
  return `<h3 class="mt-h">${esc(t('mt_past'))}</h3><ul class="mt-past">${L.past.map((m) => `<li><button type="button" data-past="${esc(m.id)}"><time>${esc(mtTime(m.created))}</time><span>${m.minutes === 'done' ? '📄 ' : ''}${esc(m.topic)}</span><i>${esc(m.members.join(', '))}</i></button></li>`).join('') || `<li class="mt-none">${esc(t('mt_noPast'))}</li>`}</ul>`;
}
$('#meet-body').addEventListener('change', (e) => {
  if (e.target.name === 'mode') $('#meet-body .mt-pick').hidden = e.target.value !== 'pick';
});
$('#meet-body').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target), mode = f.get('mode');
  const ids = f.getAll('ids');
  if (mode === 'pick' && !ids.length) { toast(t('mt_pickOne')); return; }
  const j = await meetCall({ op: 'start', topic: f.get('topic'), mode, ids, n: +f.get('n'), moderator: f.get('moderator'), scribe: f.get('scribe'), lang,
    chars: +f.get('chars'), wait: +f.get('wait') * 60, max: +f.get('max'), rounds: +f.get('rounds') });
  if (j?.ok) { meet.sig = ''; await meetLoad(); poll(); }
});
$('#meet-body').addEventListener('click', async (e) => {
  const p = e.target.closest('[data-past]');
  if (p) {
    try { const j = await getJSON('api/meeting?id=' + encodeURIComponent(p.dataset.past)); if (j.meeting && meet) { meet.view = 'past'; meet.past = j.meeting; meet.sig = ''; meetRender(); $('#meet-body').scrollTop = 0; } else toast(t('mt_openFail')); } catch { toast(t('mt_openFail')); }
    return;
  }
  const b = e.target.closest('[data-mt]'), cur = meet?.list?.current;
  if (!b || !cur) return;
  const op = b.dataset.mt, text = $('#mt-say')?.value.trim() || '';
  if (op === 'stop' && !(await askSure(t('mt_cfStop'), t('mt_stop')))) return;
  if (op === 'round' && !text) { toast(t('mt_needNote')); return; }
  const j = await meetCall({ op, id: cur.id, text, tell: $('#mt-tell') ? $('#mt-tell').checked : true });
  if (j?.ok) {
    if ($('#mt-say')) $('#mt-say').value = '';
    if (op === 'end') { try { const r = await getJSON('api/meeting?id=' + encodeURIComponent(cur.id)); if (r.meeting && meet) { meet.view = 'past'; meet.past = r.meeting; } } catch { /* the list shows it */ } }
    meet.sig = ''; await meetLoad(); poll();
  }
});
