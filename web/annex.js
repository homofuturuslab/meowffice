/* annex.js — travellers (출장자): agents of your other Meowffice machines, seated in this office's travellers' room.
 *
 * The server lists them with this office's own agents (annex.py trip_agents); each has `ax` = {id, label, tmux}.
 * Clicking one opens its chat: on a desktop an ordinary chat window (chatwin.js), on a phone a full-screen frame —
 * either way this same page in chat-only mode, loaded from /annex/<id>/ so its requests go through this server's relay.
 */
'use strict';
const ANNEX_COLORS = ['#63c7ff', '#7fe08f', '#ff9ecb', '#c9a6ff'];        // one colour per office; this one keeps yellow
const annexColor = (id) => {
  const list = data?.trip?.offices || [];
  return ANNEX_COLORS[Math.max(0, list.findIndex((x) => x.id === id)) % ANNEX_COLORS.length];
};
function annexChatClose() { $('#annex-chat')?.remove(); }
function annexChatOpen(annexId, tmuxId, label, name) {
  if (deskChat()) { openChatWin({ id: `${annexId}~${tmuxId}`, name, ax: { id: annexId, label, tmux: tmuxId } }); return; }
  annexChatClose();
  const box = document.createElement('div');
  box.id = 'annex-chat'; box.style.setProperty('--ax', annexColor(annexId));
  const q = new URLSearchParams({ chatonly: tmuxId, lang });
  box.innerHTML = `<span class="cw-annex">${esc(label)}</span><iframe title="${esc(name)}" src="annex/${encodeURIComponent(annexId)}/?${q}"></iframe>`;
  document.body.append(box);
}
addEventListener('message', (e) => {
  const fr = $('#annex-chat iframe');
  if (fr && e.source === fr.contentWindow && e.origin === location.origin && (e.data?.chatWin === 'close' || e.data?.chatWin === 'min')) annexChatClose();
});
