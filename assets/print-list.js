/* Print a list screen (Company and branch, Departments, Warehouses, Master Data, Entity rules).
 * PrintList.open({ title, sub, cols: [[label, row => text]], rows, filters })
 * Uses the shared printable document (Kit.printDoc): the hospital's letterhead, its print format and paper size. */
(function () {
  'use strict';
  const T = s => (window.I18N && I18N.t ? I18N.t(s) : s);
  function open(o) {
    if (!window.Kit || !Kit.printDoc) { UI.toast(T('Printing is not available on this screen.'), 'err'); return; }
    const esc = UI.esc, rows = o.rows || [], cols = o.cols || [];
    const txt = v => esc(v == null || v === '' ? '—' : String(v));
    const head = `<div style="font-size:11px;color:#444;margin-bottom:10px"><span>${esc(T('Records'))}</span>: ${rows.length}${o.filters ? ` · <span>${esc(o.filters)}</span>` : ''}</div>`;
    const html = head + `<table><thead><tr>${cols.map(c => `<th>${esc(T(c[0]))}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${cols.map(c => `<td>${txt(c[1](r))}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length || 1}">${esc(T('No records match'))}</td></tr>`}</tbody></table>`;
    Kit.printDoc({ title: o.title, sub: o.sub || '', html });
  }
  window.PrintList = { open };
})();
