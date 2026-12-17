/* Keyboard shortcuts for the whole system.
 * Only keys that the browser and Windows leave free are used:
 *   F2, F4, F8 and Shift with them, Ctrl+Enter inside a panel, and single letter keys while the cursor is not in a field.
 * Not used, because the browser or Windows already owns them: F1, F3, F5, F6, F7, F9, F10, F11, F12, Ctrl+digits,
 * Ctrl+N/T/W/Shift+N, Alt combinations (menus, back/forward) and Alt+Shift (keyboard language).
 * Letters are read by their position on the keyboard, so they also work with the Arabic layout. */
(function () {
  if (!window.UI) return;
  const page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  if (/^(login|onboarding|index)\.html$/.test(page)) return;
  const { esc, icon, R } = UI;
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const rtl = () => document.documentElement.dir === 'rtl';

  const GO = [
    ['KeyH', 'h', 'Home', () => 'home.html'],
    ['KeyR', 'r', 'Reception and ADT', 'reception'], ['KeyA', 'a', 'Appointments', 'appointments'],
    ['KeyC', 'c', 'Appointment calendar', 'appointments.book.slot'], ['KeyB', 'b', 'Bed board', 'reception.beds'],
    ['KeyE', 'e', 'Clinical EMR', 'emr'], ['KeyN', 'n', 'Nursing and wards', 'nursing'], ['KeyL', 'l', 'Laboratory', 'lab'],
    ['KeyX', 'x', 'Radiology', 'radiology'], ['KeyP', 'p', 'Pharmacy', 'pharmacy'], ['KeyI', 'i', 'Insurance and claims', 'insurance'],
    ['KeyF', 'f', 'Finance', 'finance'], ['KeyM', 'm', 'Material management', 'material'], ['KeyS', 's', 'HR and payroll', 'hr'],
    ['KeyQ', 'q', 'Incidents', 'incident'], ['KeyV', 'v', 'Patient experience', 'experience'], ['KeyD', 'd', 'Administration', 'admin.html']
  ];
  const HELP = [
    ['Anywhere', [['F2', 'Go to any screen (search)'], ['F4', 'Find a patient and everything open for them'], ['F8', 'New record on this screen, or Save in an open panel'], ['Ctrl + Enter', 'Save in an open panel'], ['Shift + F2', 'This list of shortcuts'], ['Shift + F4', 'Notifications'], ['Esc', 'Close the panel on top'], ['Ctrl + K', 'Search (same as F2)'], ['Ctrl + B', 'Collapse or expand the menu'], ['Ctrl + Shift + L', 'Lock the screen']]],
    ['Go to (press G, then the letter)', GO.map(g => ['G then ' + g[1].toUpperCase(), g[2]])],
    ['Lists and work queues', [['/', 'Search on this screen'], ['↓ ↑  or  J K', 'Move between rows'], ['Enter', 'Open the selected row'], ['A', 'Next step on the selected row (also Shift + F8)'], ['N', 'New record'], ['[  ]', 'Previous or next status filter'], [',  .', 'Previous or next screen of this module']]],
    ['Appointment calendar', [['T', 'Today'], ['←  →', 'Previous or next day, week or month'], ['D  W  M', 'Day, week or month view'], ['F8', 'Book the next free slot']]]
  ];

  const typing = () => { const a = document.activeElement; return !!a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable); };
  const topLayer = () => { const l = $$('.drawer, .modal, .palette, .menu'); return l[l.length - 1] || null; };
  const visible = el => !!el && !el.disabled && el.offsetParent !== null;
  const click = el => { if (visible(el)) { el.click(); return true; } return false; };
  const screenHref = id => { const m = id.split('.')[0]; return 'module.html?m=' + m + (id.includes('.') ? '&s=' + id : ''); };
  function canOpen(id) {
    try {
      const mods = UI.navModules(), m = mods.find(x => x.id === id.split('.')[0]); if (!m) return false;
      return !id.includes('.') || UI.navScreens(m).some(g => g.opts.some(o => o.id === id));
    } catch (e) { return false; }
  }
  function go(g) {
    const t = g[3], href = typeof t === 'function' ? t() : /\.html$/.test(t) ? t : canOpen(t) ? screenHref(t) : null;
    if (!href) { UI.toast(`${g[2]} is not part of your role.`, 'err'); return; }
    location.href = R(href);
  }

  /* ---------- rows ---------- */
  const rows = () => $$('#ws tr.ws-row, #ws tr[data-mid], #ws tr[data-leave], .page tbody tr[tabindex]').filter(r => r.offsetParent !== null);
  const selRow = () => $('tr.kb-sel');
  function moveRow(d) {
    const list = rows(); if (!list.length) return false;
    const cur = selRow(); let i = cur ? list.indexOf(cur) : -1;
    i = Math.max(0, Math.min(list.length - 1, i < 0 ? (d > 0 ? 0 : list.length - 1) : i + d));
    if (cur) cur.classList.remove('kb-sel');
    list[i].classList.add('kb-sel'); list[i].scrollIntoView({ block: 'nearest' });
    keep = list[i].dataset.id || list[i].dataset.mid || list[i].dataset.leave || null;
    return true;
  }
  /* A page that redraws keeps the selected row by its id. */
  var keep = null;
  new MutationObserver(() => { const s = selRow(); if (s) { keep = s.dataset.id || s.dataset.mid || s.dataset.leave; return; } if (!keep) return; const r = $(`tr[data-id="${keep}"], tr[data-mid="${keep}"], tr[data-leave="${keep}"]`); if (r) r.classList.add('kb-sel'); }).observe(document.documentElement, { childList: true, subtree: true });

  /* ---------- panels ---------- */
  function savePanel() {
    const t = topLayer(); if (!t) return false;
    const b = $('.drawer-foot .btn.primary:not([disabled]), .m-foot [data-ok]:not([disabled])', t);
    if (b) { b.click(); return true; }
    return false;
  }

  /* ---------- help ---------- */
  function help() {
    if ($('.drawer.kb-help')) return;
    const d = UI.drawer({ title: 'Keyboard shortcuts', sub: 'These keys do not clash with the browser or Windows. Letter keys work when the cursor is not in a field.', body: HELP.map(([h, list]) => `<h4 style="margin:6px 0 8px">${esc(h)}</h4><table class="tbl" style="margin-bottom:16px"><tbody>${list.map(([k, t]) => `<tr><td style="width:42%">${k.split('  ').map(x => `<kbd class="kbd">${esc(x)}</kbd>`).join(' ')}</td><td>${esc(t)}</td></tr>`).join('')}</tbody></table>`).join(''), foot: '<button class="btn primary" data-close>Close</button>' });
    d.el.classList.add('kb-help');
  }

  /* ---------- patient finder (F4) ---------- */
  function finder() {
    if (!window.WS) return;
    if ($('.drawer.kb-find')) { $('#kfQ').focus(); return; }
    const titleOf = id => { for (const m of UI.db.modules) for (const s of m.subs) for (const o of s.opts) if (o.id === id) return [m, o]; return [null, { name: id }]; };
    let mrn = null;
    const d = UI.drawer({ title: 'Find a patient', sub: 'Name, MRN or mobile. Shows the bed, appointments and everything open for the patient across the hospital.', wide: true,
      body: `<input class="input" id="kfQ" type="search" placeholder="Type a name, MRN or mobile" autocomplete="off" aria-label="Find a patient"><div id="kfOut" style="margin-top:12px"></div>`, foot: '<button class="btn" data-close>Close</button>',
      onMount: el => {
        const q = $('#kfQ', el), out = $('#kfOut', el);
        const list = () => { const res = WS.patientFind(q.value); mrn = null;
          out.innerHTML = res.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>Patient</th><th>MRN</th><th>Mobile</th><th>Age / sex</th><th>Now</th></tr></thead><tbody>${res.map((p, i) => { const r = WS.patientRecords(p.mrn); return `<tr class="ws-row ${i === 0 ? 'kb-sel' : ''}" data-mrn="${esc(p.mrn)}" tabindex="-1" style="cursor:pointer"><td><b>${esc(p.name)}</b></td><td class="mono">${esc(p.mrn)}</td><td class="mono">${esc(p.mobile || '')}</td><td>${esc((p.age || '') + ' / ' + (p.sex || ''))}</td><td>${r.bed ? `<span class="badge b-info">Bed ${esc(r.bed.code)}</span>` : ''} ${r.appts.some(a => a.date >= WS.today() && /Booked|Confirmed|Checked in|With doctor/.test(a.status)) ? '<span class="badge b-ok">Appointment</span>' : ''}</td></tr>`; }).join('')}</tbody></table></div><div class="small muted" style="margin-top:8px">↓ ↑ to choose, Enter to open.</div>`
            : `<div class="ws-empty">${icon('search-x')}<div>No patient matches.</div></div>`; };
        const show = m => { mrn = m; const p = WS.load().patients.find(x => x.mrn === m); if (!p) return; const r = WS.patientRecords(m);
          const up = r.appts.filter(a => a.date >= WS.today() && a.status !== 'Cancelled');
          const recs = r.lists.filter(x => !/^(Completed|Discharged|Paid|Closed|Signed|Cancelled|Dispensed|Validated|Sent)$/.test(x.rec.status)).slice(0, 20);
          out.innerHTML = `<button class="btn sm" type="button" id="kfBack">${icon('arrow-left', 'flip-rtl')} All results</button>
            <div class="kv2" style="margin-top:12px">${[['Patient', esc(p.name)], ['MRN', `<span class="mono">${esc(p.mrn)}</span>`], ['Mobile', `<span class="mono">${esc(p.mobile || '')}</span>`], ['Age / sex', esc((p.age || '') + ' / ' + (p.sex || ''))], ['Nationality', esc(p.nat || '')], ['Bed', r.bed ? `<a href="${R('module.html?m=reception&s=reception.beds')}">${esc(r.bed.ward + ' · ' + r.bed.code)}</a>` : 'Not admitted'], ['Unbilled charges', (() => { const u = WS.unbilled ? WS.unbilled(p.mrn) : []; return u.length ? `<a href="${R('module.html?m=finance&s=finance.bill.invoice')}">KWD ${WS.kwd(u.reduce((n, c) => n + c.price * c.qty, 0))} · ${u.length} item${u.length === 1 ? '' : 's'}</a>` : 'None'; })()]].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>
            <h4 style="margin:16px 0 6px">${icon('calendar-days')} Appointments</h4>${up.length ? `<table class="tbl"><tbody>${up.map(a => `<tr><td class="mono">${esc(a.date)} ${esc(a.time)}</td><td>${esc(a.doctor)}</td><td>${esc(a.clinic)}</td><td><span class="badge b-info">${esc(a.status)}</span></td><td><a class="btn sm" href="${R(`module.html?m=appointments&s=appointments.book.slot&date=${a.date}`)}">Open</a></td></tr>`).join('')}</tbody></table>` : '<div class="small muted">None coming up.</div>'}
            <h4 style="margin:16px 0 6px">${icon('list-checks')} Open across the hospital</h4>${recs.length ? `<table class="tbl"><tbody>${recs.map(x => { const [m2, o] = titleOf(x.ws); return `<tr><td>${esc(m2 ? m2.name : '')}</td><td>${esc(o.name)}</td><td class="mono">${esc(x.rec.no)}</td><td><span class="badge b-warn">${esc(x.rec.status)}</span></td><td>${m2 ? `<a class="btn sm" href="${R('module.html?m=' + m2.id + '&s=' + o.id)}">Open</a>` : ''}</td></tr>`; }).join('')}</tbody></table>` : '<div class="small muted">Nothing open.</div>'}`;
          $('#kfBack', el).addEventListener('click', () => { list(); q.focus(); }); };
        q.addEventListener('input', list);
        q.addEventListener('keydown', e => {
          const rs = $$('tr[data-mrn]', out); if (!rs.length) return;
          let i = rs.findIndex(r => r.classList.contains('kb-sel'));
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (i >= 0) rs[i].classList.remove('kb-sel'); i = Math.max(0, Math.min(rs.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))); rs[i].classList.add('kb-sel'); rs[i].scrollIntoView({ block: 'nearest' }); }
          if (e.key === 'Enter') { e.preventDefault(); show(rs[Math.max(0, i)].dataset.mrn); }
        });
        out.addEventListener('click', e => { const r = e.target.closest('tr[data-mrn]'); if (r) show(r.dataset.mrn); });
        list();
      } });
    d.el.classList.add('kb-find');
  }

  /* ---------- top-bar button and hints ---------- */
  function mountButton() {
    /* No keyboard button in the top bar; Shift + F2 still opens the list of shortcuts. */
    const gs = document.getElementById('gsearch'); if (gs) gs.title = 'Search screens (F2 or Ctrl + K)';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(mountButton, 0)); else setTimeout(mountButton, 0);
  const st = document.createElement('style');
  st.textContent = `kbd.kb-hint{margin-inline-start:6px;padding:0 5px;border-radius:5px;font:700 10px/16px ui-monospace,monospace;border:1px solid currentColor;opacity:.7}
    @media (max-width:900px),(pointer:coarse){kbd.kb-hint{display:none}}
    .kb-chord{position:fixed;inset-block-end:18px;inset-inline-start:50%;transform:translateX(-50%);z-index:90;background:#1F3566;color:#fff;border-radius:12px;padding:10px 14px;font-size:13px;box-shadow:0 8px 30px rgba(15,27,45,.3);display:flex;gap:10px;flex-wrap:wrap;max-width:min(760px,92vw)}
    tr.kb-sel td{background:var(--hover)} tr.kb-sel td:first-child{box-shadow:inset 3px 0 0 var(--theme-accent)}
    .kb-chord b{color:var(--theme-soft)}.kb-chord span{white-space:nowrap}`;
  document.head.appendChild(st);

  /* ---------- the "G then letter" chord ---------- */
  let chord = null, chordEl = null;
  const endChord = () => { chord = null; if (chordEl) { chordEl.remove(); chordEl = null; } };
  function startChord() {
    chord = setTimeout(endChord, 2200);
    chordEl = document.createElement('div'); chordEl.className = 'kb-chord'; chordEl.setAttribute('role', 'status');
    chordEl.innerHTML = '<span>Go to:</span>' + GO.filter(g => typeof g[3] === 'function' || /\.html$/.test(g[3]) || canOpen(g[3])).map(g => `<span><b>${g[1].toUpperCase()}</b> ${esc(g[2])}</span>`).join('');
    document.body.appendChild(chordEl);
  }

  /* ---------- the key handler ---------- */
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.isComposing) return;
    const k = e.key, code = e.code, top = topLayer();
    /* Function keys work everywhere, also while typing. */
    if (k === 'F2' && !e.ctrlKey && !e.altKey) { e.preventDefault(); if (e.shiftKey) help(); else if (UI.openPalette && !$('.palette')) UI.openPalette(); return; }
    if (k === 'F4' && !e.ctrlKey && !e.altKey) { e.preventDefault(); if (e.shiftKey) { const b = document.getElementById('bellBtn'); if (b) b.click(); } else finder(); return; }
    if (k === 'F8' && !e.ctrlKey && !e.altKey) { e.preventDefault();
      if (e.shiftKey) { const r = selRow(); if (r) click($('[data-adv]', r)); return; }
      if (top) { savePanel(); return; }
      if (!click($('#ws [data-kb="new"]')) && !click($('.page-head [data-kb="new"]'))) click($('[data-kb="new"]'));
      return; }
    if (k === 'Enter' && (e.ctrlKey || e.metaKey) && !e.altKey && top) { if (savePanel()) e.preventDefault(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (typing()) {
      if (k === 'Escape' && document.activeElement && document.activeElement.id === 'wsQ') { document.activeElement.blur(); }
      if ((k === 'ArrowDown') && document.activeElement && document.activeElement.id === 'wsQ' && rows().length) { e.preventDefault(); document.activeElement.blur(); moveRow(1); }
      return;
    }
    if (top) return;   // a panel is open: its own keys apply
    /* G then letter */
    if (chord) { const g = GO.find(x => x[0] === code); endChord(); if (g) { e.preventDefault(); go(g); } return; }
    if (code === 'KeyG' && !e.shiftKey) { e.preventDefault(); startChord(); return; }
    if (code === 'Slash' && e.shiftKey) { e.preventDefault(); help(); return; }
    if (code === 'Slash') { e.preventDefault(); const qi = $('#wsQ'); if (qi) { qi.focus(); qi.select(); } else if (UI.openPalette) UI.openPalette(); return; }
    if (e.shiftKey) return;
    /* calendar */
    const cal = window.WSPage && window.WSPage.cal;
    if (cal) {
      if (code === 'KeyT') { e.preventDefault(); cal('today'); return; }
      if (code === 'KeyD') { e.preventDefault(); cal('day'); return; }
      if (code === 'KeyW') { e.preventDefault(); cal('week'); return; }
      if (code === 'KeyM') { e.preventDefault(); cal('month'); return; }
      if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); cal((k === 'ArrowRight') !== rtl() ? 'next' : 'prev'); return; }
    }
    /* rows */
    if ((k === 'ArrowDown' || code === 'KeyJ') && moveRow(1)) { e.preventDefault(); return; }
    if ((k === 'ArrowUp' || code === 'KeyK') && moveRow(-1)) { e.preventDefault(); return; }
    if (k === 'Enter') { const r = selRow(); const a = document.activeElement; if (r && (!a || a === document.body || a === r)) { e.preventDefault(); r.click(); } return; }
    if (code === 'KeyA') { const r = selRow(); if (r && click($('[data-adv]', r))) e.preventDefault(); return; }
    if (code === 'KeyN') { const b = $('[data-kb="new"]'); if (click(b)) e.preventDefault(); return; }
    if (code === 'BracketLeft' || code === 'BracketRight') { const st2 = $$('#ws [data-st]'); if (!st2.length) return; e.preventDefault(); let i = st2.findIndex(x => x.classList.contains('on')); i = (i + (code === 'BracketRight' ? 1 : -1) + st2.length) % st2.length; st2[i].click(); return; }
    if (code === 'Comma' || code === 'Period') { const tabs = $$('#ws > .ws-tabs:first-child .ws-tab'); if (!tabs.length) return; e.preventDefault(); let i = tabs.findIndex(x => x.classList.contains('on')); i = Math.max(0, Math.min(tabs.length - 1, i + ((code === 'Period') !== rtl() ? 1 : -1))); if (!tabs[i].classList.contains('on')) tabs[i].click(); return; }
  });

  window.Keys = { help, finder, HELP };
})();
