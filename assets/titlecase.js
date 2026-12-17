/* Title Case for the portal's own labels (English only): headings, labels, buttons, menus, tabs, table headers, badges
 * and step names. Text that is data or a sentence is left as it is: anything inside inputs, tables cells, tags, code
 * (.mono), translate="no", emails, user names, codes, and any text that ends with a full stop or runs past 8 words. */
(function () {
  if ((document.documentElement.lang || 'en').slice(0, 2) === 'ar' || localStorage.getItem('orbit.lang') === 'ar') return;
  const SMALL = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'vs', 'via', 'with', 'per', 'from', 'into', 'than', 'if', 'is', 'be', 'it']);
  const SEL = '.mx-sum .v > span, .mx-sum .v .mx-c, a.lg-alt-btn > span, .auth-foot a, .mx-side .v, .mx-sum .v, .rv-kv dd, .ob-sum b, button, button > span, [role="tab"] > span, [role="menuitem"] > span, th > span, label > span:not(.req), th, label, h1, h2, h3, h4, legend, summary, [role="tab"], [role="menuitem"], .tab, .tabs a, .sb-link, .sb-sg-h, .badge, .st-l, .fchip, .lbl, .psec-h, .section-t, .card-head, .crumbs a, .crumbs span, .ob-steps b, .ob-parts button, .steps .st, .m-foot, .drawer-head h2, .page-head h1, .kpi-l, .menu-h, .dropdown-h';
  const SKIP = 'input, textarea, select, option, td, .tag, .mono, code, [translate="no"], .cbx-pop, .mp-tags, .mp-pop, .cell-user, .avatar, .um-t, .no-tc, [contenteditable], .toast, .callout, .hint, .err, .muted, small, .small, .sub';
  const word = (w, first) => {
    if (!w || /[@\d_\/\\]/.test(w) || /[A-Z]/.test(w.slice(1)) || /\.\w/.test(w)) return w;      // codes, emails, numbers, acronyms, e.g.
    const m = w.match(/^([^A-Za-z]*)([a-z])(.*)$/); if (!m) return w;
    if (!first && SMALL.has(w.toLowerCase())) return w;
    return m[1] + m[2].toUpperCase() + m[3];
  };
  function tc(s) {
    const t = s.trim(); if (!t || !/[a-z]/.test(t)) return s;
    if (/[.!:;]$/.test(t) || (/[?]$/.test(t) && t.split(/\s+/).length > 6) || /[@]/.test(t) || t.split(/\s+/).length > 8) return s;
    if (!/\s/.test(t) && /[._-]/.test(t)) return s;                               // a single token such as zydus.admin or AB-12
    let first = true;
    return s.replace(/[^\s]+/g, w => { const r = word(w, first); first = false; return r; }).replace(/(\s)(and|or|of|the|to|in|for|on|with|a|an)(\s*$)/, (m0, a, b, c) => a + b.charAt(0).toUpperCase() + b.slice(1) + c);
  }
  function fix(el) {
    /* Status badges are labels even inside a table cell. */
    if (el.matches('.badge') ? el.closest(SKIP.replace('td, ', '').replace('.cell-user, ', '').replace('small, ', '').replace('.small, ', '')) : el.closest(SKIP)) return;
    for (const n of el.childNodes) {
      if (n.nodeType !== 3) continue;
      const v = n.nodeValue, r = tc(v);
      if (r !== v) n.nodeValue = r;
    }
  }
  const scan = root => { if (root.nodeType !== 1) return; if (root.matches(SEL)) fix(root); root.querySelectorAll(SEL).forEach(fix); };
  let q = new Set(), t = 0;
  const flush = () => { t = 0; q.forEach(scan); q = new Set(); };
  new MutationObserver(list => {
    for (const r of list) { if (r.type === 'childList') r.addedNodes.forEach(n => n.nodeType === 1 ? q.add(n) : n.parentElement && q.add(n.parentElement)); else if (r.target.parentElement) q.add(r.target.parentElement); }
    if (!t) t = requestAnimationFrame(flush);
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  const all = () => scan(document.body);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', all); else all();
  window.TitleCase = tc;
})();
