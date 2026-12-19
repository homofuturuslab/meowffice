/* base.js — small shared helpers.
 *
 * EN: Loaded right after sprites.js and city.js. Plain <script> files (no bundler) share one global scope, in this order:
 *     sprites.js → city.js → base.js → i18n.js → qr.js → office.js → chat.js → chatwin.js → arrange.js → main.js
 *     (city.js is self-contained and only exposes window.NyanCity). This file holds DOM shortcuts,
 *     localStorage access that never throws, the JSON fetch helper and time formatting.
 * KO: sprites.js·city.js 바로 다음에 읽힌다. 번들러 없이 <script> 파일들이 전역 범위 하나를 나눠 쓴다(순서: sprites → city → base → i18n → qr →
 *     office → chat → chatwin → arrange → main, city.js 는 window.NyanCity 만 내놓는다). 여기에는 DOM 단축, 예외 없는 localStorage, JSON 요청 도우미, 시각 표시가 있다.
 * JA: sprites.js・city.js の直後に読み込まれる。バンドラーなしの <script> ファイルが 1 つのグローバルスコープを共有する（順番: sprites → city → base → i18n → qr →
 *     office → chat → chatwin → arrange → main、city.js は window.NyanCity だけを公開）。DOM の短縮、例外を出さない localStorage、JSON 取得ヘルパー、時刻表示を置く。
 */
'use strict';

const S = window.Sprites;
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
// Chat-only page: a desktop chat window (chatwin.js) loads this page with ?chatonly=<tmux id>. No office, no city.
const CHAT_ONLY = new URLSearchParams(location.search).get('chatonly') || '';
if (CHAT_ONLY) window.NyanCity = null;
// A traveller's chat (annex.js): this page loaded from /annex/<id>/ — its api/… requests go through this server's relay.
const ANNEX = (/^\/annex\/([a-z0-9_-]+)\//.exec(location.pathname) || [])[1] || '';
if (ANNEX) window.NyanCity = null;


const night = () => { const h = new Date().getHours(); return h >= 19 || h < 7; };
const hhmm = (x) => { const d = typeof x === 'number' ? new Date(x * 1000) : new Date(x); return isNaN(d) ? '' : d.toTimeString().slice(0, 5); };
function ago(x) {
  if (!x) return '';
  const s = Date.now() / 1000 - x;
  if (s < 60) return t('now');
  if (s < 3600) return t('m', { n: Math.floor(s / 60) });
  if (s < 86400) return t('h', { n: Math.floor(s / 3600) });
  return t('d', { n: Math.floor(s / 86400) });
}
const modelName = (id) => { const m = /^claude-([a-z]+)-(\d+)-(\d+)/.exec(id || ''); return m ? `${m[1][0].toUpperCase()}${m[1].slice(1)} ${m[2]}.${m[3]}` : (id || ''); };

// ── Requests: one fetch helper that carries JSON and reports a locked office.
async function api(path, body) {
  const opt = body === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
  const r = await fetch(path, opt);
  if (r.status === 401) { showBanner(t('tokenNeed')); throw new Error('token'); }
  return r;
}
const getJSON = async (path) => (await api(path)).json();
