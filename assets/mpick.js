/* Multi-select dropdown made from a group of checkboxes (Care Setting and similar lists).
 * Mark the element that holds the <label class="check"><input type="checkbox"> Name</label> items with class "mpick".
 * The checkboxes stay in the page (hidden) and stay the source of truth: forms read them as before. The dropdown shows
 * the chosen values as removable tags, has a search box, keyboard support and a Clear Selection action.
 * Checkboxes added later (for example by "+ Add") appear in the list by themselves. */
(function () {
  const T = s => (window.I18N && I18N.t ? I18N.t(s) : s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const CHEV = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>';
  const X = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>';
  const TICK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
  let open = null;
  function close() { if (!open) return; if (open.reset) open.reset(); const o = open; open = null; o.pop.remove(); o.btn.setAttribute('aria-expanded', 'false'); o.btn.classList.remove('open'); document.removeEventListener('mousedown', o.out, true); }
  function enhance(box) {
    if (box.dataset.mp) return; box.dataset.mp = '1';
    box.classList.add('mp-src');
    const wrap = document.createElement('div'); wrap.className = 'mp';
    const btn = document.createElement('div'); btn.className = 'input mp-btn'; btn.tabIndex = 0; btn.setAttribute('role', 'combobox'); btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
    const lab = box.closest('.field') && box.closest('.field').querySelector(':scope > label'); if (lab) btn.setAttribute('aria-label', lab.textContent.replace('*', '').trim());
    wrap.appendChild(btn); box.after(wrap);
    const items = () => Array.from(box.querySelectorAll('input[type=checkbox]')).map(cb => ({ cb, label: (cb.closest('label') || cb.parentElement).textContent.trim() || cb.value }));
    /* data-removable="cat:<list>" on the .mpick box: values added with "+ Add" get an x in the list (asks first, in the row). */
    const rmKind = () => { const k = box.dataset.removable || '', n = k.indexOf(':'); return n < 0 ? null : { fn: window.UI && UI.addKinds && UI.addKinds[k.slice(0, n)], arg: k.slice(n + 1) }; };
    const valOf = cb => cb.value && cb.value !== 'on' ? cb.value : (cb.dataset.set || cb.dataset.v || '');
    const canRm = i => { const r = rmKind(); try { return !!(r && r.fn && r.fn.removable && r.fn.removable(valOf(i.cb), r.arg)); } catch (e) { return false; } };
    let asking = null;
    const set = (cb, on) => { if (cb.disabled || cb.checked === on) return; cb.checked = on; cb.dispatchEvent(new Event('change', { bubbles: true })); };
    function draw() {
      const on = items().filter(i => i.cb.checked);
      btn.classList.toggle('dis', items().every(i => i.cb.disabled));
      btn.innerHTML = `<span class="mp-tags">${on.length ? on.map((i, k) => `<span class="mp-tag">${esc(i.label)}<button type="button" data-k="${k}" aria-label="${esc(T('Remove'))} ${esc(i.label)}" tabindex="-1">${X}</button></span>`).join('') : `<span class="mp-ph">${esc(T('Select'))}</span>`}</span><span class="mp-chev">${CHEV}</span>`;
      btn.querySelectorAll('.mp-tag button').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); set(on[+b.dataset.k].cb, false); draw(); if (open && open.box === box) open.list(); }));
    }
    function show() {
      if (open && open.box === box) { close(); return; }
      close();
      const pop = document.createElement('div'); pop.className = 'mp-pop'; pop.setAttribute('role', 'listbox'); pop.setAttribute('aria-multiselectable', 'true');
      pop.innerHTML = `<div class="mp-s"><input type="text" class="input" placeholder="${esc(T('Search'))}" aria-label="${esc(T('Search'))}"></div><div class="mp-l"></div><div class="mp-f"><button type="button" class="btn ghost sm" data-clear>${esc(T('Clear Selection'))}</button></div>`;
      wrap.appendChild(pop);
      const inp = pop.querySelector('input'), list = pop.querySelector('.mp-l'); let act = 0, shown = [];
      const drawList = () => {
        const q = inp.value.trim().toLowerCase(); shown = items().filter(i => !q || i.label.toLowerCase().includes(q));
        act = Math.min(act, Math.max(0, shown.length - 1));
        list.innerHTML = shown.map((i, k) => `<div class="mp-o${i.cb.checked ? ' sel' : ''}${i.cb.disabled ? ' dis' : ''}${k === act ? ' act' : ''}" role="option" aria-selected="${i.cb.checked}" data-k="${k}"><span class="mp-box">${i.cb.checked ? TICK : ''}</span>${esc(i.label)}${canRm(i) ? `<button type="button" class="mp-x" data-rm="${k}" title="${esc(T('Remove from the list'))}" aria-label="${esc(T('Remove'))} ${esc(i.label)}">${X}</button>` : ''}</div>`).join('') || `<div class="mp-none">${esc(T('No matches'))}</div>`;
        if (asking) { const k = shown.findIndex(i => i.cb === asking.cb), row = list.querySelector(`.mp-o[data-k="${k}"]`);
          if (row) { row.className = 'mp-o mp-ask'; row.innerHTML = `<div class="mp-askt"><b>${esc(T('Remove'))} "${esc(asking.label)}"?</b><small>${esc(T('Departments that already use it keep it.'))}</small></div><div class="mp-askb"><button type="button" class="mp-no">${esc(T('Cancel'))}</button><button type="button" class="mp-yes">${esc(T('Remove'))}</button></div>`; } }
        pop.querySelector('[data-clear]').disabled = !items().some(i => i.cb.checked && !i.cb.disabled);
      };
      const toggle = k => { const i = shown[k]; if (!i || i.cb.disabled) return; set(i.cb, !i.cb.checked); draw(); drawList(); };
      list.addEventListener('mousedown', e => e.preventDefault());
      list.addEventListener('click', e => {
        if (e.target.closest('.mp-no')) { asking = null; drawList(); return; }
        if (e.target.closest('.mp-yes')) { const a = asking, r = rmKind(); asking = null;
          if (a && r && r.fn.remove(valOf(a.cb), r.arg)) { const lab = a.cb.closest('label'); a.cb.checked = false; a.cb.dispatchEvent(new Event('change', { bubbles: true })); if (lab) lab.remove(); }
          draw(); drawList(); inp.focus(); return; }
        if (e.target.closest('.mp-ask')) return;
        const x = e.target.closest('[data-rm]'); if (x) { e.stopPropagation(); asking = shown[+x.dataset.rm]; drawList(); return; }
        const o = e.target.closest('.mp-o'); if (o) { act = +o.dataset.k; toggle(act); } });
      pop.querySelector('[data-clear]').addEventListener('click', () => { items().forEach(i => set(i.cb, false)); draw(); drawList(); });
      inp.addEventListener('input', () => { act = 0; drawList(); });
      inp.addEventListener('keydown', e => {
        if (e.key === 'ArrowDown') { e.preventDefault(); act = Math.min(shown.length - 1, act + 1); drawList(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); act = Math.max(0, act - 1); drawList(); }
        else if (e.key === 'Enter') { e.preventDefault(); toggle(act); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); btn.focus(); }
        else if (e.key === 'Tab') close();
      });
      const out = e => { if (!wrap.contains(e.target)) close(); };
      document.addEventListener('mousedown', out, true);
      open = { box, pop, btn, out, list: drawList, reset: () => { asking = null; } };
      btn.setAttribute('aria-expanded', 'true'); btn.classList.add('open');
      drawList(); inp.focus();
    }
    btn.addEventListener('click', () => { if (!btn.classList.contains('dis')) show(); });
    btn.addEventListener('keydown', e => { if (['Enter', ' ', 'ArrowDown'].includes(e.key)) { e.preventDefault(); show(); } });
    box.addEventListener('change', () => { draw(); if (open && open.box === box) open.list(); });
    new MutationObserver(() => { draw(); if (open && open.box === box) open.list(); }).observe(box, { childList: true, subtree: true });
    draw();
  }
  const scan = root => (root.querySelectorAll ? root.querySelectorAll('.mpick:not([data-mp])') : []).forEach(enhance);
  let t = 0;
  new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => scan(document), 0); }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', () => scan(document));
  window.MPick = { enhance, scan };
})();
