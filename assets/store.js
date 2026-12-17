/* Shared data store.
 * When the pages are served by server.py, the data lives in its SQLite database: every browser, tablet and
 * phone sees the same hospitals, users, settings and audit log. This file must load before data.js and ui.js.
 *  - On load it takes the server's copy (or, the first time, uploads this browser's data).
 *  - Every save of the data is sent to the server, only the collections that changed.
 *  - Every few seconds it checks for changes from other devices and passes them to the page
 *    the same way as a change from another tab (ui.js 'storage' listener, 'orbit:dbsync').
 * On a plain static web server there is no /api, and the data stays in this browser as before.
 * The sign-in session and screen preferences always stay in the browser. */
(function () {
  const KEY = 'orbit.db.v1', FLAG = 'orbit.fullSeed';
  const ls = window.localStorage, proto = Storage.prototype;
  const rawSet = proto.setItem, rawRemove = proto.removeItem;
  const base = (document.currentScript && document.currentScript.src) ? new URL('../', document.currentScript.src).href : new URL('./', location.href).href;
  const API = base + 'api/';
  const S = window.OrbitStore = { mode: 'browser', rev: 0, lastError: '' };

  function call(method, path, body) {
    const x = new XMLHttpRequest();
    x.open(method, API + path, false);   // synchronous: pages read and write the data synchronously
    if (body !== undefined) x.setRequestHeader('Content-Type', 'application/json');
    x.send(body === undefined ? null : JSON.stringify(body));
    if (x.status < 200 || x.status >= 300) throw new Error('HTTP ' + x.status);
    const r = JSON.parse(x.responseText);
    if (!r || r.orbit !== 1) throw new Error('Not the Tibbi Orbit server');
    return r;
  }

  let first;
  try { first = call('GET', 'db'); } catch (e) { return; }   // static hosting: browser storage only
  S.mode = 'server'; S.rev = first.rev;

  /* last[collection] = what the server holds, as JSON text, so a save sends only what changed */
  let last = {};
  const remember = data => { last = {}; Object.keys(data || {}).forEach(k => { last[k] = JSON.stringify(data[k]); }); };
  const flagFor = data => { try { if (data && data.seedMode === 'clean') rawRemove.call(ls, FLAG); else if (data) rawSet.call(ls, FLAG, '1'); } catch (e) { /* ignore */ } };

  function push(text) {
    let data; try { data = JSON.parse(text); } catch (e) { return; }
    const set = {}, del = [];
    Object.keys(data).forEach(k => { const j = JSON.stringify(data[k]); if (last[k] !== j) set[k] = data[k]; });
    Object.keys(last).forEach(k => { if (!(k in data)) del.push(k); });
    if (!Object.keys(set).length && !del.length) return;
    try {
      const r = call('PUT', 'db', { set, del, base: S.rev });
      S.rev = r.rev; S.lastError = '';
      Object.keys(set).forEach(k => { last[k] = JSON.stringify(set[k]); }); del.forEach(k => { delete last[k]; });
    } catch (e) {
      // Kept in this browser; the next save sends it again because "last" did not move.
      S.lastError = String(e.message || e);
      if (!S.warned) { S.warned = true; setTimeout(() => { if (window.UI && UI.toast) UI.toast('Could not reach the server. Changes are kept in this browser and sent with the next save.', 'err'); }, 0); }
    }
  }

  if (first.data) {
    // The server's copy is the truth; the seed choice (sample or clean data) follows it.
    flagFor(first.data);
    rawSet.call(ls, KEY, JSON.stringify(first.data));
    remember(first.data);
  } else {
    // Empty server: the first browser to connect uploads its data (if it has any); otherwise ui.js seeds it.
    const mine = ls.getItem(KEY);
    if (mine) push(mine);
  }

  proto.setItem = function (k, v) {
    rawSet.call(this, k, v);
    if (this === ls && k === KEY) push(String(v));
  };
  proto.removeItem = function (k) {
    rawRemove.call(this, k);
    if (this === ls && k === KEY) {   // Reset demo data
      try { S.rev = call('DELETE', 'db').rev; last = {}; } catch (e) { S.lastError = String(e.message || e); }
    }
  };

  /* Changes from other devices */
  let busy = false;
  async function poll() {
    if (busy || document.hidden) return; busy = true;
    try {
      const r = await (await fetch(API + 'rev', { cache: 'no-store' })).json();
      if (r && r.orbit === 1 && r.rev > S.rev) {
        const d = await (await fetch(API + 'db', { cache: 'no-store' })).json();
        if (d && d.orbit === 1 && d.rev > S.rev) {
          S.rev = d.rev;
          if (d.data) {
            const text = JSON.stringify(d.data);
            rawSet.call(ls, KEY, text); remember(d.data);
            window.dispatchEvent(new StorageEvent('storage', { key: KEY, newValue: text, storageArea: ls }));
          }
        }
      }
    } catch (e) { /* offline for a moment */ }
    busy = false;
  }
  setInterval(poll, 4000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
})();
