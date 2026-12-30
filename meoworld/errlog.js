// First script on the page: any load or script error is written to the server log (meowffice/logs/meoworld.log)
// and shown in a small red line at the bottom, so a half-loaded page says why instead of staying blank.
(() => {
  const seen = new Set();
  const report = (m, quiet) => {   // quiet (12/23): a picture or clip in a chat that did not load goes to the log only — the red line covered the input box
    m = String(m).slice(0, 400); if (seen.has(m) || seen.size > 20) return; seen.add(m);
    try { new Image().src = 'api/clientlog?m=' + encodeURIComponent(m + ' | ' + innerWidth + 'x' + innerHeight + ' | ' + navigator.userAgent.slice(0, 120)); } catch {}
    if (quiet) return;
    const show = () => { let b = document.getElementById('errlog'); if (!b) { b = document.createElement('div'); b.id = 'errlog';
      b.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;max-width:90vw;background:#a3262e;color:#fff;font:12px monospace;padding:6px 8px;white-space:pre-wrap';
      b.onclick = () => b.remove(); document.body.appendChild(b); } b.textContent += (b.textContent ? '\n' : '') + '⚠ ' + m; };
    document.body ? show() : addEventListener('DOMContentLoaded', show);
  };
  addEventListener('error', (e) => {
    const t = e.target;
    if (t && t !== window && (t.src || t.href)) report('load failed: ' + (t.src || t.href), /^(IMG|VIDEO|AUDIO|SOURCE)$/.test(t.tagName));
    else report((e.message || 'error') + ' @ ' + (e.filename || '').split('/').pop() + ':' + e.lineno);
  }, true);
  // a read that the network dropped (phone on mobile data: "Load failed", "aborted", "Failed to fetch") goes to the log only — the page asks again by itself
  addEventListener('unhandledrejection', (e) => { const m = String(e.reason && (e.reason.message || e.reason.stack) || e.reason);
    report('promise: ' + (e.reason && (e.reason.stack || e.reason.message) || e.reason), /Load failed|aborted|Failed to fetch|NetworkError|network connection|timed out/i.test(m)); });
})();
