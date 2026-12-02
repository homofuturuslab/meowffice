/* main.js — start-up: first render, then polling. Loaded last, after every function exists.
 *
 * EN: /api/office every 3 s (paused while the tab is hidden), system stats every 3 s, "While you were away"
 *     every minute. When the server reports that the page files changed (ver), the page reloads itself
 *     once no popup is open — handy for home-screen web apps that have no reload button.
 * KO: /api/office 3초마다(탭이 숨으면 쉼), 시스템 값 3초마다, 자리 비운 사이 1분마다. 서버가 화면 파일이 바뀌었다고
 *     알려 주면(ver) 팝업이 다 닫혔을 때 스스로 새로 읽는다 — 새로고침 단추가 없는 홈 화면 앱을 위해.
 * JA: /api/office は 3 秒ごと（タブが隠れている間は休む）、システム値も 3 秒ごと、留守の間は 1 分ごと。画面ファイルが変わったと
 *     サーバーが知らせたら（ver）、ポップアップが閉じた時に自分で再読み込みする — 再読み込みボタンのないホーム画面アプリのため。
 */
'use strict';

// ── Polling ──
let webVer = 0, stale = false;
async function poll() {
  if (document.hidden) return;
  try {
    const d = await getJSON('api/office');
    if (d && d.agents) {
      // The page files changed on disk (server reports ver): reload itself, once no popup is open.
      if (d.ver) { if (!webVer) webVer = d.ver; else if (d.ver !== webVer) stale = true; }
      if (stale && !chat && !chatWins.size && sheet.hidden && back.hidden) { window.NyanCity?.keepForReload(); location.reload(); return; }
      dropHidden(d);
      const first = !data;
      // Agent names (and roles) may be {en, ko, ja} in office.json: keep the original, show the current language.
      for (const a of d.agents) { if (a.name && typeof a.name === 'object') { a.names = a.name; } if (a.names) a.name = tx(a.names) || a.id; }
      // The office manager (the empty tmux session the server opens) is called that in the page's language until it gets a name.
      for (const a of d.agents) if (a.manager && a.name === a.id) a.name = t('mgr_name');
      uiThemeAdopt(d.uiTheme);   // "Apply this theme to all devices": a newer shared theme is taken once (office.js)
      if (speciesFromServer(d.uiTheme?.species || d.species)) speciesRedraw();   // shared / office.json default, unless this device picked one
      data = d; render(d);
      if (CHAT_ONLY) chatOnlyBoot(d);
      else if (first) pollSys();
    }
  } catch { /* server restarting: next round */ }
}
function tickClock() { $('#clock').textContent = new Date().toTimeString().slice(0, 5); }
// Nyan City first (city.js); it remembers its own settings under the mw. prefix.
window.NyanCity?.init({ prefix: 'mw.', label: (k) => t(k), lang: () => lang, species: () => species, openSettings, nextLang: () => $('#lang').click(), onEnter: () => $('#city-btn').focus({ preventScroll: true }), onTheme: cityThemeChanged });
applyStatic(); applyAppIcon(); poll(); tickClock();
setInterval(poll, 3000);
setInterval(tickClock, 15000);
// A chat-only window needs only /api/office (name, state, look); the wall monitors and notice board stay off.
if (!CHAT_ONLY) { loadAway(); setInterval(pollSys, 3000); setInterval(loadAway, 60000); }
document.addEventListener('visibilitychange', () => { if (!document.hidden) { poll(); if (!CHAT_ONLY) { loadAway(); pollSys(); } } });
