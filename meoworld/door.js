/* The door (/): go to the mode this device used last. Meowffice and Meoworld each note themselves in
 * localStorage 'meoworld.opt' .mode ('office' | 'world') when opened. Old links keep working: /?mode=world → Meoworld,
 * any other query (/?world=…, ?chat=…) → Meowffice with it. ?first=meoworld = where to go when nothing is noted yet. */
(function () {
  var q = new URLSearchParams(location.search), mode = '';
  try { mode = (JSON.parse(localStorage.getItem('meoworld.opt')) || {}).mode || ''; } catch (e) { /* private mode */ }
  var first = q.get('first'); q.delete('first');
  var world;
  if (q.get('mode') === 'world') { world = true; q.delete('mode'); }
  else if (q.toString()) world = false;
  else world = mode ? mode === 'world' : first === 'meoworld';
  var rest = q.toString();
  location.replace((world ? 'meoworld/' : 'meowffice/') + (rest ? '?' + rest : '') + location.hash);
})();
