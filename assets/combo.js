/* Tibbi Orbit - searchable dropdowns and phone country codes.
 * Every <select class="input"> is shown as a button that opens a panel with keyboard support and a
 * full-width list (long lists also get a search box). The native select stays in the page and keeps the
 * value, so page code and validation keep working unchanged. Country selects show flags;
 * phone fields get a country code picker. */
(function () {
  'use strict';
  const RAW = 'Afghanistan:AF:93|Albania:AL:355|Algeria:DZ:213|Andorra:AD:376|Angola:AO:244|Antigua and Barbuda:AG:1268|Argentina:AR:54|Armenia:AM:374|Australia:AU:61|Austria:AT:43|Azerbaijan:AZ:994|Bahamas:BS:1242|Bahrain:BH:973|Bangladesh:BD:880|Barbados:BB:1246|Belarus:BY:375|Belgium:BE:32|Belize:BZ:501|Benin:BJ:229|Bhutan:BT:975|Bolivia:BO:591|Bosnia and Herzegovina:BA:387|Botswana:BW:267|Brazil:BR:55|Brunei:BN:673|Bulgaria:BG:359|Burkina Faso:BF:226|Burundi:BI:257|Cabo Verde:CV:238|Cambodia:KH:855|Cameroon:CM:237|Canada:CA:1|Central African Republic:CF:236|Chad:TD:235|Chile:CL:56|China:CN:86|Colombia:CO:57|Comoros:KM:269|Congo:CG:242|Costa Rica:CR:506|Côte d\'Ivoire:CI:225|Croatia:HR:385|Cuba:CU:53|Cyprus:CY:357|Czechia:CZ:420|Democratic Republic of the Congo:CD:243|Denmark:DK:45|Djibouti:DJ:253|Dominica:DM:1767|Dominican Republic:DO:1809|Ecuador:EC:593|Egypt:EG:20|El Salvador:SV:503|Equatorial Guinea:GQ:240|Eritrea:ER:291|Estonia:EE:372|Eswatini:SZ:268|Ethiopia:ET:251|Fiji:FJ:679|Finland:FI:358|France:FR:33|Gabon:GA:241|Gambia:GM:220|Georgia:GE:995|Germany:DE:49|Ghana:GH:233|Greece:GR:30|Grenada:GD:1473|Guatemala:GT:502|Guinea:GN:224|Guinea-Bissau:GW:245|Guyana:GY:592|Haiti:HT:509|Honduras:HN:504|Hong Kong:HK:852|Hungary:HU:36|Iceland:IS:354|India:IN:91|Indonesia:ID:62|Iran:IR:98|Iraq:IQ:964|Ireland:IE:353|Italy:IT:39|Jamaica:JM:1876|Japan:JP:81|Jordan:JO:962|Kazakhstan:KZ:7|Kenya:KE:254|Kiribati:KI:686|Kosovo:XK:383|Kuwait:KW:965|Kyrgyzstan:KG:996|Laos:LA:856|Latvia:LV:371|Lebanon:LB:961|Lesotho:LS:266|Liberia:LR:231|Libya:LY:218|Liechtenstein:LI:423|Lithuania:LT:370|Luxembourg:LU:352|Macao:MO:853|Madagascar:MG:261|Malawi:MW:265|Malaysia:MY:60|Maldives:MV:960|Mali:ML:223|Malta:MT:356|Marshall Islands:MH:692|Mauritania:MR:222|Mauritius:MU:230|Mexico:MX:52|Micronesia:FM:691|Moldova:MD:373|Monaco:MC:377|Mongolia:MN:976|Montenegro:ME:382|Morocco:MA:212|Mozambique:MZ:258|Myanmar:MM:95|Namibia:NA:264|Nauru:NR:674|Nepal:NP:977|Netherlands:NL:31|New Zealand:NZ:64|Nicaragua:NI:505|Niger:NE:227|Nigeria:NG:234|North Korea:KP:850|North Macedonia:MK:389|Norway:NO:47|Oman:OM:968|Pakistan:PK:92|Palau:PW:680|Palestine:PS:970|Panama:PA:507|Papua New Guinea:PG:675|Paraguay:PY:595|Peru:PE:51|Philippines:PH:63|Poland:PL:48|Portugal:PT:351|Qatar:QA:974|Romania:RO:40|Russia:RU:7|Rwanda:RW:250|Saint Kitts and Nevis:KN:1869|Saint Lucia:LC:1758|Saint Vincent and the Grenadines:VC:1784|Samoa:WS:685|San Marino:SM:378|Sao Tome and Principe:ST:239|Saudi Arabia:SA:966|Senegal:SN:221|Serbia:RS:381|Seychelles:SC:248|Sierra Leone:SL:232|Singapore:SG:65|Slovakia:SK:421|Slovenia:SI:386|Solomon Islands:SB:677|Somalia:SO:252|South Africa:ZA:27|South Korea:KR:82|South Sudan:SS:211|Spain:ES:34|Sri Lanka:LK:94|Sudan:SD:249|Suriname:SR:597|Sweden:SE:46|Switzerland:CH:41|Syria:SY:963|Taiwan:TW:886|Tajikistan:TJ:992|Tanzania:TZ:255|Thailand:TH:66|Timor-Leste:TL:670|Togo:TG:228|Tonga:TO:676|Trinidad and Tobago:TT:1868|Tunisia:TN:216|Türkiye:TR:90|Turkmenistan:TM:993|Tuvalu:TV:688|Uganda:UG:256|Ukraine:UA:380|United Arab Emirates:AE:971|United Kingdom:GB:44|United States:US:1|Uruguay:UY:598|Uzbekistan:UZ:998|Vanuatu:VU:678|Vatican City:VA:379|Venezuela:VE:58|Vietnam:VN:84|Yemen:YE:967|Zambia:ZM:260|Zimbabwe:ZW:263';
  const COUNTRIES = RAW.split('|').map(s => { const [n, iso, dial] = s.split(':'); return { n, iso, dial }; });
  const BY_NAME = Object.fromEntries(COUNTRIES.map(c => [c.n, c]));
  // Gulf first in the phone picker, the rest alphabetical
  const TOP = ['KW', 'SA', 'AE', 'QA', 'BH', 'OM', 'IN', 'EG', 'GB', 'US'];
  /* Windows cannot draw flag emoji: it shows the two letters in a fallback font that sits lower than the text beside it.
     Where flags do not draw, the country code is plain text instead (html.no-flag styles it), so it lines up with its text. */
  const FLAG_OK = (() => { try { const cv = document.createElement('canvas'); cv.width = cv.height = 24; const x = cv.getContext('2d', { willReadFrequently: true });
    x.textBaseline = 'top'; x.font = '20px sans-serif'; x.fillText('\u{1F1E8}\u{1F1E6}', 0, 0); const d = x.getImageData(0, 0, 24, 24).data;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 60 && Math.max(Math.abs(d[i] - d[i + 1]), Math.abs(d[i + 1] - d[i + 2])) > 30) return true; return false; } catch (e) { return true; } })();
  if (!FLAG_OK) document.documentElement.classList.add('no-flag');
  const flag = iso => !iso ? '' : FLAG_OK ? String.fromCodePoint(...[...iso.toUpperCase()].map(c => 0x1F1E6 + c.charCodeAt(0) - 65)) : iso.toUpperCase();
  const T = s => (window.I18N && window.I18N.t ? window.I18N.t(s) : s);
  // translate "Label: Value" texts piece by piece in Arabic mode
  const TX = s => { const I = window.I18N; if (!I || !I.rtl || !s) return s; const t = I.t(s); if (t !== s) return t; const m = String(s).match(/^(.+?): (.+)$/); return m ? I.t(m[1]) + ': ' + I.t(m[2]) : s; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
  const SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  const SEARCH_MIN = 7; // a search box only on long lists (and lists that take new values); short ones are picked straight from the list

  /* ---------- shared popover ---------- */
  let pop = null, popState = null;
  function closePop(focusBack) {
    if (!pop) return;
    const st = popState; pop.remove(); pop = null; popState = null;
    if (st && st.onClose) { try { st.onClose(); } catch (e) { /* ignore */ } }
    document.removeEventListener('mousedown', outside, true);
    window.removeEventListener('resize', place); document.removeEventListener('scroll', onScroll, true);
    if (st && st.anchor) { st.anchor.setAttribute('aria-expanded', 'false'); st.anchor.classList.remove('open'); if (focusBack) st.anchor.focus(); }
  }
  function outside(e) { if (pop && !pop.contains(e.target) && !(popState && popState.anchor.contains(e.target))) closePop(false); }
  function onScroll(e) { if (pop && !pop.contains(e.target)) place(); }
  function place() {
    if (!pop || !popState) return;
    const box = (popState.edge || popState.anchor).getBoundingClientRect();
    const vh = window.innerHeight, vw = window.innerWidth;
    const w = Math.max(box.width, popState.minW || 220);
    let left = Math.min(Math.max(8, document.dir === 'rtl' || document.documentElement.dir === 'rtl' ? box.right - w : box.left), vw - w - 8);
    pop.style.width = w + 'px'; pop.style.left = left + 'px';
    const below = vh - box.bottom - 12, above = box.top - 12;
    const want = Math.min(360, pop.scrollHeight);
    const up = below < Math.min(want, 240) && above > below;
    const room = Math.max(160, up ? above : below);
    pop.style.maxHeight = Math.min(360, room) + 'px';
    pop.classList.toggle('up', up);
    pop.style.top = up ? (box.top - Math.min(want, room) - 6) + 'px' : (box.bottom + 6) + 'px';
  }

  /* items: [{value, label, sub, flag, disabled, group}] */
  function openList(anchor, items, current, onPick, opts) {
    closePop(false);
    opts = opts || {};
    const searchable = opts.search != null ? opts.search : !!opts.add || items.filter(i => !i.disabled).length > SEARCH_MIN;
    pop = document.createElement('div');
    pop.className = 'cbx-pop' + (opts.cls ? ' ' + opts.cls : '') + (anchor.closest && anchor.closest('.toolbar, .filters, .fsel') ? ' cbx-pop-f' : '');
    pop.setAttribute('role', 'dialog');
    pop.innerHTML = (searchable ? `<div class="cbx-s">${SEARCH}<input type="text" autocomplete="off" spellcheck="false" placeholder="${esc(T(opts.placeholder || 'Search'))}" aria-label="${esc(T('Search'))}"></div>` : '') +
      `<div class="cbx-l" role="listbox"></div>`;
    document.body.appendChild(pop);
    popState = { anchor, edge: opts.edge, minW: opts.minW, active: -1 };
    anchor.setAttribute('aria-expanded', 'true'); anchor.classList.add('open');
    const list = pop.querySelector('.cbx-l'), input = pop.querySelector('.cbx-s input');
    let shown = [], confirmV = null;
    function draw(q) {
      const nq = norm(q).trim();
      shown = items.filter(i => !nq || norm(i.label + ' ' + (i.sub || '') + ' ' + (i.key || '')).includes(nq));
      /* "+ Add" row for lists that take new values: adds what was typed, or asks for a name. */
      if (opts.add) { const raw = String(q || '').trim(), exact = raw && items.some(i => norm(i.label).trim() === nq);
        const what = String(opts.add.label || '').replace(/^add (new |a |an )?/i, '').trim().toLowerCase();
        if (!exact) shown = shown.concat([{ value: '\u0000add', add: raw, label: raw ? T('Add') + ' “' + raw + '”' : T('Add new') + (what ? ' ' + T(what) : ''), cls: 'cbx-add' }]); }
      let html = '', lastG = null;
      shown.forEach((i, k) => {
        if (i.group && i.group !== lastG) { html += `<div class="cbx-g">${esc(i.group)}</div>`; lastG = i.group; }
        const on = i.value === current;
        if (confirmV != null && i.value === confirmV) {
          html += `<div class="cbx-o cbx-rm dis" role="option" aria-disabled="true" data-k="${k}"><span class="cbx-t">${esc(T('Remove'))} “${esc(i.label)}”?<small>${esc(T('Records that already use it keep it.'))}</small></span>` +
            `<button type="button" class="cbx-rmno">${esc(T('Cancel'))}</button><button type="button" class="cbx-rmyes">${esc(T('Remove'))}</button></div>`;
          return;
        }
        html += `<div class="cbx-o${on ? ' sel' : ''}${i.disabled ? ' dis' : ''}${i.empty ? ' cbx-ph' : ''}${i.cls ? ' ' + i.cls : ''}" role="option" aria-selected="${on}" aria-disabled="${!!i.disabled}" data-k="${k}">` +
          (i.cls === 'cbx-add' ? '<span class="cbx-plus" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></span>' : '') + (i.flag ? `<span class="cbx-f">${i.flag}</span>` : '') +
          `<span class="cbx-t">${esc(i.label)}${i.sub ? `<small>${esc(i.sub)}</small>` : ''}</span>` +
          (i.right ? `<span class="cbx-r">${esc(i.right)}</span>` : '') +
          (opts.remove && !i.cls && !i.empty && i.value && opts.remove.can(i.value) ? `<button type="button" class="cbx-x" data-rmk="${k}" title="${esc(T('Remove'))}" aria-label="${esc(T('Remove') + ' ' + i.label)}"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button>` : '') +
          `<span class="cbx-c">${on ? CHECK : ''}</span></div>`;
      });
      list.innerHTML = html || `<div class="cbx-none">${esc(T('No matches'))}${q ? ` <b>“${esc(q)}”</b>` : ''}</div>`;
      const sel = shown.findIndex(i => i.value === current && !i.disabled);
      setActive(sel >= 0 && !nq ? sel : shown.findIndex(i => !i.disabled), !nq);
    }
    function setActive(k, center) {
      popState.active = k;
      list.querySelectorAll('.cbx-o.act').forEach(e => e.classList.remove('act'));
      const el = list.querySelector(`.cbx-o[data-k="${k}"]`);
      if (el) { el.classList.add('act'); const lt = list.getBoundingClientRect(), r = el.getBoundingClientRect(); if (center) list.scrollTop += r.top - lt.top - lt.height / 2 + r.height / 2; else if (r.bottom > lt.bottom) list.scrollTop += r.bottom - lt.bottom + 4; else if (r.top < lt.top) list.scrollTop -= lt.top - r.top + 4; }
    }
    function move(d) { if (!shown.length) return; let k = popState.active; for (let n = 0; n < shown.length; n++) { k = (k + d + shown.length) % shown.length; if (!shown[k].disabled) break; } setActive(k); }
    function pick(k) { const i = shown[k]; if (!i || i.disabled) return; closePop(true); if (i.cls === 'cbx-add') { opts.add.run(i.add); return; } onPick(i); }
    list.addEventListener('mousedown', e => e.preventDefault());
    /* x beside an added value: ask in the row itself, so the list stays open and shows the change straight away. */
    const redraw = () => { const keep = list.scrollTop; draw(input ? input.value : ''); list.scrollTop = keep; };
    list.addEventListener('click', e => {
      const x = e.target.closest('.cbx-x');
      if (x) { e.stopPropagation(); const i = shown[+x.dataset.rmk]; if (i) { confirmV = i.value; redraw(); const b = list.querySelector('.cbx-rmyes'); b && b.focus({ preventScroll: true }); } return; }
      if (e.target.closest('.cbx-rmno')) { e.stopPropagation(); confirmV = null; redraw(); input && input.focus({ preventScroll: true }); return; }
      if (e.target.closest('.cbx-rmyes')) {
        e.stopPropagation(); const v = confirmV, it = items.find(i => i.value === v); confirmV = null;
        const r = it ? opts.remove.run(v, it.label) : null;
        if (r) { items = items.filter(i => i.value !== v); if (r.wasSelected) { current = ''; popState.onClose = r.after; } }
        redraw(); input && input.focus({ preventScroll: true }); return;
      }
      const o = e.target.closest('.cbx-o'); if (o) pick(+o.dataset.k); });
    list.addEventListener('mousemove', e => { const o = e.target.closest('.cbx-o'); if (o && +o.dataset.k !== popState.active && !o.classList.contains('dis')) setActive(+o.dataset.k); });
    const keys = e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter' || (e.key === ' ' && !input)) { if (e.target.closest && e.target.closest('.cbx-rm')) return; e.preventDefault(); pick(popState.active); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (confirmV != null) { confirmV = null; redraw(); return; } closePop(true); }
      else if (e.key === 'Tab') closePop(!input);   // without a search box, Tab goes on from the dropdown button
      else if (!input && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); jump(e.key); }
    };
    /* Without a search box a typed letter moves to the next choice starting with it, as a plain list does. */
    function jump(ch) {
      const c = norm(ch), n = shown.length;
      for (let s = 1; s <= n; s++) { const k = (popState.active + s) % n; if (!shown[k].disabled && norm(shown[k].label).startsWith(c)) { setActive(k); return; } }
    }
    pop.addEventListener('keydown', keys);
    if (input) { input.addEventListener('input', () => draw(input.value)); if (opts.query) input.value = opts.query; }
    draw(input ? opts.query || '' : '');
    if (!input && opts.query) jump(opts.query);
    // size the list area so that the search stays visible
    const fit = () => { place(); list.style.maxHeight = (parseFloat(pop.style.maxHeight) - (input ? 52 : 8)) + 'px'; };
    fit(); requestAnimationFrame(fit);
    document.addEventListener('mousedown', outside, true);
    window.addEventListener('resize', place); document.addEventListener('scroll', onScroll, true);
    if (input) input.focus({ preventScroll: true }); else { pop.tabIndex = -1; pop.focus({ preventScroll: true }); }
  }

  /* ---------- select enhancement ---------- */
  const isCountry = sel => /country/i.test(sel.id || '') || /country/i.test(sel.getAttribute('aria-label') || '') || sel.dataset.country != null;
  function itemsOf(sel) {
    const country = isCountry(sel);
    /* A blank "Select ..." prompt is not a choice, so it is not listed (a blank "None" or "All" still is). */
    return [...sel.options].filter(o => !o.hidden && !(o.value === '' && /^\s*(Select|Choose)\b/i.test(o.text))).map(o => {
      const c = country ? BY_NAME[o.value || o.text] : null;
      const g = o.parentElement && o.parentElement.tagName === 'OPTGROUP' ? o.parentElement.label : null;
      return { value: o.value, label: TX(o.text), disabled: o.disabled, empty: o.value === '', group: g, flag: c ? flag(c.iso) : null, key: c ? c.iso : '' };
    });
  }
  /* "+ Add": the typed text, or a short prompt when nothing was typed. */
  function addNew(sel, text) {
    const lab = sel.id && document.querySelector(`label[for="${CSS.escape(sel.id)}"]`);
    const what = (sel.dataset.addLabel || (lab ? lab.textContent.replace('*', '').trim() : '') || 'value').replace(/^Add (a |an )?/i, '');
    if (text) { UI.addOption(sel, text); return; }
    UI.promptText({ title: 'Add ' + what.toLowerCase(), label: what, body: 'It is added to the list for everyone, and selected here.', onOk: t => UI.addOption(sel, t) });
  }
  function enhance(sel) {
    if (sel.dataset.combo || sel.multiple || sel.size > 1 || sel.closest('.no-combo, .print-sheet')) return;
    sel.dataset.combo = '1';
    const btn = document.createElement('button');
    btn.type = 'button'; btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = '<span class="cbx-f"></span><span class="cbx-v"></span>';
    const lab = sel.id && document.querySelector(`label[for="${CSS.escape(sel.id)}"]`);
    if (sel.getAttribute('aria-label')) btn.setAttribute('aria-label', sel.getAttribute('aria-label'));
    else if (lab) btn.setAttribute('aria-label', lab.textContent.replace('*', '').trim());
    sel.after(btn);
    sel.classList.add('cbx-native'); sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true');
    const fv = btn.querySelector('.cbx-f'), vv = btn.querySelector('.cbx-v');
    function refresh() {
      btn.className = 'cbx ' + [...sel.classList].filter(c => c !== 'cbx-native').join(' ');
      btn.style.cssText = sel.style.cssText;
      btn.disabled = sel.disabled;
      const o = sel.options[sel.selectedIndex];
      vv.textContent = o ? TX(o.text) : '';
      btn.classList.toggle('cbx-ph', !o || o.value === '');
      const c = isCountry(sel) && o ? BY_NAME[o.value || o.text] : null;
      fv.textContent = c ? flag(c.iso) : ''; fv.hidden = !c;
      btn.title = o && o.text.length > 28 ? o.text : '';
    }
    refresh();
    // keep the button in step with any change made by page code
    ['value', 'selectedIndex'].forEach(p => {
      const d = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, p);
      Object.defineProperty(sel, p, { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, v); refresh(); } });
    });
    sel.addEventListener('change', refresh); sel.addEventListener('input', refresh);
    new MutationObserver(refresh).observe(sel, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'disabled', 'style'] });
    sel.addEventListener('focus', () => btn.focus());
    if (lab) lab.addEventListener('click', e => { e.preventDefault(); btn.focus(); });
    const open = query => {
      if (btn.disabled) return;
      if (pop && popState && popState.anchor === btn) { closePop(true); return; }
      openList(btn, itemsOf(sel), sel.value, i => {
        if (sel.value === i.value) return;
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, i.value);
        refresh();
        sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true }));
      }, { query, remove: sel.dataset.addable && window.UI && UI.canRemoveOpt ? { can: v => UI.canRemoveOpt(sel, v), run: (v, lab) => UI.removeOption(sel, v, lab) } : null, placeholder: sel.dataset.addable && (!window.UI || !UI.canAddTo || UI.canAddTo(sel)) ? 'Search or add new' : isCountry(sel) ? 'Search country' : 'Search', add: sel.dataset.addable && window.UI && UI.addOption && (!UI.canAddTo || UI.canAddTo(sel)) ? { label: sel.dataset.addLabel || (sel.id && document.querySelector(`label[for="${CSS.escape(sel.id)}"]`) ? document.querySelector(`label[for="${CSS.escape(sel.id)}"]`).textContent.replace('*', '').trim() : '') || (sel.getAttribute('aria-label') || ''), run: text => addNew(sel, text) } : null });
    };
    btn.addEventListener('click', () => open(''));
    btn.addEventListener('keydown', e => {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); open(''); }
      else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); open(e.key); }
    });
  }

  /* ---------- phone country code ---------- */
  /* Digits allowed after the country code: [min, max]. Other countries: 6 to 12. */
  const PHONE_LEN = { KW: [8, 8], SA: [9, 9], AE: [8, 9], QA: [8, 8], BH: [8, 8], OM: [8, 8], IN: [10, 10], PK: [10, 10], BD: [10, 10], LK: [9, 9], NP: [10, 10], PH: [10, 10], EG: [9, 10], JO: [8, 9], LB: [7, 8], IQ: [10, 10], SY: [9, 9], YE: [9, 9], GB: [10, 10], US: [10, 10], CA: [10, 10], JP: [10, 10], CN: [11, 11], SG: [8, 8], MY: [9, 10], ID: [9, 12], TR: [10, 10], IR: [10, 10], DE: [10, 11], FR: [9, 9], AU: [9, 9], ZA: [9, 9], NG: [10, 10], KE: [9, 9], MA: [9, 9], TN: [8, 8], DZ: [9, 9], SD: [9, 9], LY: [9, 9] };
  const phoneLen = iso => PHONE_LEN[iso] || [6, 12];
  /* Checks a full number such as "+965 2200 0000"; returns '' when it is fine, otherwise the message to show. */
  function phoneProblem(full) {
    const v = String(full || '').trim(); if (!v) return '';
    if (!/^\+?[0-9 ()-]+$/.test(v)) return 'Use digits only.';
    const c = dialOf(v); if (!c) return 'Choose the country code.';
    const n = v.replace(/\D/g, '').slice(c.dial.length).replace(/^0+/, '').length, [a, b] = phoneLen(c.iso);
    if (n < a || n > b) return a === b ? `Enter ${a} digits for ${c.n}.` : `Enter ${a} to ${b} digits for ${c.n}.`;
    return '';
  }
  const DIALS = COUNTRIES.slice().sort((a, b) => b.dial.length - a.dial.length);
  const dialOf = v => { const m = String(v || '').replace(/\s/g, '').match(/^\+(\d{1,4})/); if (!m) return null; return DIALS.find(c => m[1].startsWith(c.dial)) || null; };
  function enhancePhone(inp) {
    if (inp.dataset.phone === 'done' || inp.closest('.no-combo')) return;
    inp.dataset.phone = 'done';
    // The page keeps reading the original input (full number, e.g. "+965 2250 1000").
    // The person edits the local number in a second input next to a country code button.
    const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    const wrap = document.createElement('div'); wrap.className = 'tel-wrap';
    inp.parentNode.insertBefore(wrap, inp);
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'tel-cc'; btn.setAttribute('aria-label', T('Country code'));
    const vis = document.createElement('input');
    vis.type = 'tel'; vis.className = 'input tel-local'; vis.dataset.phone = 'done'; vis.inputMode = 'tel'; vis.autocomplete = 'tel-national';
    vis.maxLength = inp.maxLength > 0 ? inp.maxLength : 20;
    vis.placeholder = (inp.placeholder || '').replace(/^\+\d+\s*/, '');
    const phFor = c => { if (inp.placeholder) return; const n = phoneLen(c ? c.iso : '')[1]; vis.placeholder = '123456789012'.slice(0, Math.min(n, 8)).replace(/(\d{4})(?=\d)/g, '$1 '); };
    const lab = inp.id && document.querySelector(`label[for="${CSS.escape(inp.id)}"]`);
    vis.setAttribute('aria-label', inp.getAttribute('aria-label') || (lab ? lab.textContent.replace('*', '').trim() : T('Contact number')));
    wrap.append(btn, vis, inp);
    inp.classList.add('tel-native'); inp.tabIndex = -1; inp.setAttribute('aria-hidden', 'true');
    let chosen = COUNTRIES.find(c => c.iso === (inp.dataset.cc || 'KW'));
    /* A country picked in the same form becomes this field's code while no number is typed yet. */
    document.addEventListener('orbit:country', e => {
      if (!inp.isConnected || !e.detail.scope.contains(inp) || vis.value.trim()) return;
      const c = COUNTRIES.find(x => x.iso === e.detail.iso); if (!c) return;
      chosen = c; inp.dataset.cc = c.iso; paint();
    });
    const split = full => {
      const v = String(full || '').trim(); const c = dialOf(v);
      if (c) return { c, local: v.replace(/^\+\s*/, '').slice(c.dial.length).trim() };
      return { c: null, local: v };
    };
    const compose = () => {
      const l = vis.value.trim();
      if (!l) return '';
      if (l.startsWith('+')) return l;
      return chosen ? '+' + chosen.dial + ' ' + l.replace(/^0+(?=\d)/, '') : l;
    };
    function paint() {
      const c = chosen;
      btn.innerHTML = c ? `<span class="cbx-f">${flag(c.iso)}</span><span>+${c.dial}</span>` : `<span class="cbx-f cbx-globe">🌐</span><span>+</span>`;
      btn.title = c ? T(c.n) + ' +' + c.dial : ''; phFor(c);
      btn.disabled = inp.disabled || inp.readOnly;
      vis.disabled = inp.disabled; vis.readOnly = inp.readOnly;
      wrap.classList.toggle('bad', inp.classList.contains('bad'));
      wrap.classList.toggle('dis', inp.disabled || inp.readOnly);
    }
    function fromNative() { const r = split(d.get.call(inp)); if (r.c) chosen = r.c; if (document.activeElement !== vis || r.c) vis.value = r.local; paint(); }
    const push = type => { inp.dispatchEvent(new Event(type, { bubbles: true })); };
    vis.addEventListener('input', () => {
      let typed = vis.value.trim();
      if (typed.startsWith('+')) { const c = dialOf(typed); if (c) { chosen = c; } }
      else if (chosen) {   // no more digits than the chosen country uses
        const max = phoneLen(chosen.iso)[1]; let n = 0;
        const cut = vis.value.replace(/\d/g, ch => (++n > max + (/^0/.test(typed) ? 1 : 0) ? '' : ch)).replace(/[^\d ()-]/g, '');
        if (cut !== vis.value) { vis.value = cut; typed = cut.trim(); }
      }
      d.set.call(inp, compose()); paint(); push('input');
    });
    vis.addEventListener('change', () => push('change'));
    vis.addEventListener('blur', () => { const r = split(d.get.call(inp)); if (r.c) { chosen = r.c; vis.value = r.local; paint(); } push('blur'); });
    inp.addEventListener('focus', () => vis.focus());
    Object.defineProperty(inp, 'value', { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, v); fromNative(); } });
    new MutationObserver(paint).observe(inp, { attributes: true, attributeFilter: ['class', 'disabled', 'readonly'] });
    fromNative();
    btn.addEventListener('click', () => {
      if (pop && popState && popState.anchor === btn) { closePop(true); return; }
      const items = TOP.map(i => COUNTRIES.find(c => c.iso === i)).concat(COUNTRIES.filter(c => !TOP.includes(c.iso)))
        .map((c, k) => ({ value: c.iso, label: T(c.n), right: '+' + c.dial, flag: flag(c.iso), key: c.iso + ' +' + c.dial + ' ' + c.dial, group: k < TOP.length ? T('Common') : T('All countries') }));
      openList(btn, items, chosen ? chosen.iso : null, i => {
        chosen = COUNTRIES.find(x => x.iso === i.value);
        if (vis.value.trim().startsWith('+')) { const r = split(vis.value); vis.value = r.local; }
        d.set.call(inp, compose()); paint(); push('input'); push('change');
        vis.focus();
      }, { edge: wrap, minW: 300, search: true, placeholder: 'Search country or code', cls: 'tel-pop' });
    });
  }

  /* ---------- wire up ---------- */
  const PHONE_SEL = 'input[type="tel"], input.input#fPhone, input.input#fMobile, input.input#aMobile, input.input#pMobile, input.input[data-tel]';
  function scan(root) {
    if (!root.querySelectorAll) return;
    if (root.matches && root.matches('select.input')) enhance(root);
    root.querySelectorAll('select.input').forEach(enhance);
    if (root.matches && root.matches(PHONE_SEL)) enhancePhone(root);
    root.querySelectorAll(PHONE_SEL).forEach(enhancePhone);
  }
  function boot() {
    scan(document.body);
    new MutationObserver(list => { list.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && !n.classList.contains('cbx-pop')) scan(n); })); })
      .observe(document.body, { childList: true, subtree: true });
    // close the panel when its drawer or page content is replaced
    new MutationObserver(() => { if (pop && popState && !document.body.contains(popState.anchor)) closePop(false); }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  document.addEventListener('change', e => {
    const sel = e.target; if (!sel || sel.tagName !== 'SELECT' || !isCountry(sel)) return;
    const c = BY_NAME[sel.value]; if (!c) return;
    const scope = sel.closest('.drawer, .modal, form, .ob-item, .ob-card, .card, #page') || document.body;
    document.dispatchEvent(new CustomEvent('orbit:country', { detail: { iso: c.iso, scope } }));
  }, true);
  window.Combo = { phoneProblem, phoneLen, refresh: () => scan(document.body), flag, countries: COUNTRIES };
})();
