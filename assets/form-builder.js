/* Form builder: arrange a form for one hospital (Hospital Settings > Forms and fields).
 * FormBuilder.open({ cat, F, canEdit, onSave(next), host })
 *   cat  form catalogue entry ({ key, name, fields })
 *   F    the hospital's working settings for the form ({ fields, custom, blocks, layout })
 *   host when given, the builder opens in the page in place of the host's content (else as a full-screen dialog)
 * The builder edits copies; Save hands back { fields, custom, blocks, layout } and the page saves and audits it.
 * open() returns { close(force), isOpen, dirty } so the page can ask before it redraws over an open builder.
 * The tabs are Arrange | Custom HTML | Preview. Custom HTML is the form as code (blocks: [{ key, label, html, known,
 * design }]). It follows Arrange until the hospital changes it; then the code is the form: Preview and the screen show
 * it, with any HTML, CSS and JavaScript, in a sandboxed frame (UI.htmlFrame). Controls are tied to fields by name, so
 * records save as before. Fields added or removed later are added to the code or removed from it (UI.formCode.sync).
 * Sections and fields are dragged into place (or moved with the buttons in the side panel, for keyboard use).
 * Locked fields (needed by the system) can be moved and renamed but never hidden or made optional.
 * "Show only when" (conditional fields) is reserved in the side panel for the next step. */
(function () {
  const { $, $$, esc, icon, confirm, toast } = UI;
  const T = s => (window.I18N && I18N.t ? I18N.t(s) : s);
  const clone = o => JSON.parse(JSON.stringify(o == null ? null : o));
  const TYPE_NAME = { text: 'Text', textarea: 'Long text', number: 'Number', date: 'Date', select: 'Choice list', yesno: 'Yes or no', email: 'Email', phone: 'Phone', tel: 'Phone', file: 'File', checkbox: 'Yes or no', url: 'Web address', checks: 'Tick boxes' };

  function open(o) {
    const cat = o.cat, canEdit = o.canEdit !== false, inline = !!o.host;
    const fieldsW = clone(o.F.fields || {}), customW = clone(o.F.custom || []);
    /* Custom HTML: the form as code. own: the hospital changed it, so the code (not Arrange) is what the form shows. */
    const kept = (o.F.blocks || [])[0];
    const hb = { key: (kept && kept.key) || 'b' + Math.random().toString(36).slice(2, 8), label: (kept && kept.label) || '', html: (kept && kept.html) || '', known: ((kept && kept.known) || []).slice() };
    let own = !!String(hb.html).trim();
    const cxHome = cat.own ? 'top' : '__cx';   // a hospital's own form has no standard part, so no "Additional details"
    /* Standard layout: as the screen draws the form, or the catalogue list when the form was never opened. */
    const std = clone(UI.formLayout(cat.key)) || [{ key: 'top', title: '', items: cat.fields.map(([id, label, lk]) => ({ id, label, req: !!lk, full: false, type: 'text' })) }];
    const catLock = {}; cat.fields.forEach(([id, label, lk]) => { catLock[id] = { label, lk: !!lk }; });
    const meta = {};
    std.forEach(sc => sc.items.forEach(it => { meta[it.id] = { id: it.id, label: (catLock[it.id] || {}).label || it.label, locked: !!((catLock[it.id] || {}).lk || it.req), full: !!it.full, type: it.type, kind: 'std', home: sc.key }; }));
    const cxMeta = () => customW.forEach(c => { meta['cx_' + c.key] = { id: 'cx_' + c.key, label: c.label, locked: false, full: c.type === 'textarea', type: c.type, kind: 'cx', ref: c }; });
    cxMeta();
    const stdTitle = {}; std.forEach(sc => { stdTitle[sc.key] = sc.title; });
    stdTitle.__cx = 'Additional details';

    /* Working sections: the saved layout, completed with any field it does not list yet. */
    function fromStd() {
      const m = std.map(sc => ({ key: sc.key, title: '', titleAr: '', items: sc.items.map(i => i.id) }));
      if (customW.length) { const own_ = customW.map(c => 'cx_' + c.key); if (cat.own) m[0].items.push(...own_); else m.push({ key: '__cx', title: '', titleAr: '', items: own_ }); }
      return m;
    }
    let M = Array.isArray(o.F.layout) && o.F.layout.length ? clone(o.F.layout) : fromStd();
    function normalise() {
      const seen = new Set();
      M.forEach(sc => { sc.items = (sc.items || []).filter(id => meta[id] && !seen.has(id) && seen.add(id)); });
      Object.values(meta).forEach(m => {
        if (seen.has(m.id)) return;
        const home = m.kind === 'cx' ? cxHome : m.home;
        let sc = M.find(x => x.key === home);
        if (!sc) { sc = { key: home, title: '', titleAr: '', items: [] }; if (home === 'top') M.unshift(sc); else M.push(sc); }
        sc.items.push(m.id); seen.add(m.id);
      });
      if (!M.some(x => x.key === 'top')) M.unshift({ key: 'top', title: '', titleAr: '', items: [] });
    }
    normalise();

    let sel = null, mode = 'edit', dirty = false;
    const fw = id => (fieldsW[id] = fieldsW[id] || {});
    const labelOf = id => { const m = meta[id]; if (!m) return id; return m.kind === 'cx' ? m.ref.label : (fieldsW[id] || {}).label || T(m.label); };
    const isFull = id => { const w = (fieldsW[id] || {}).width; return w ? w === 'full' : meta[id].full; };
    const isHidden = id => { const m = meta[id]; return m.kind === 'cx' ? m.ref.on === false : !!(fieldsW[id] || {}).hidden && !m.locked; };
    const isReq = id => { const m = meta[id]; return m.locked || (m.kind === 'cx' ? !!m.ref.req : !!(fieldsW[id] || {}).req); };
    const secTitle = sc => sc.title || (sc.key === 'top' ? T('Top of the form') : T(stdTitle[sc.key] || 'New section'));
    const secOf = id => M.find(sc => sc.items.includes(id));
    const touch = () => { dirty = true; };

    /* ---------- the form as code ---------- */
    const extra = (UI.formCode.extra || {})[cat.key] || {};
    const info = (id, sc) => {
      const m = meta[id], cx = m.kind === 'cx' ? m.ref : null, x = extra[id] || {};
      const options = cx && m.type === 'select' ? (cx.options || []).map(v => [v, v]) : id === 'fStatus' ? [['Active', T('Active')], ['Inactive', T('Inactive')]]
        : m.type === 'checks' ? UI.catalog('deptSettings').filter(y => y.status === 'Active').map(y => [y.code || y.name, y.name]) : null;
      return { key: id, section: sc.key, type: m.type, label: labelOf(id), req: isReq(id), full: isFull(id), help: cx ? cx.help : (fieldsW[id] || {}).help, options,
        parts: x.parts && x.parts.map(([n, t]) => [n, T(t)]), press: x.press && [x.press[0], T(x.press[1])], chips: x.chips };
    };
    const shown = () => M.map(sc => ({ key: sc.key, title: secTitle(sc), items: sc.items.filter(id => !isHidden(id)).map(id => info(id, sc)) })).filter(sc => sc.items.length);
    const allShown = () => shown().reduce((a, sc) => a.concat(sc.items), []);
    const generated = () => UI.formCode.page(shown());
    const code = () => own ? hb.html : generated();
    /* Fields added or removed reach changed code too; the rest of it stays as written. */
    const sync = () => { if (!own) return; const now = allShown(); hb.html = UI.formCode.sync(hb.html, hb.known, now); hb.known = now.map(f => f.key); };
    if (own && kept && !kept.design) { hb.html = generated() + kept.html; hb.known = allShown().map(f => f.key); }   // an earlier end-of-form block joins the code

    const bg = document.createElement('div');
    bg.className = inline ? 'fb-wrap' : 'fb-bg';
    bg.innerHTML = `<div class="fb${inline ? ' inline' : ''}" ${inline ? 'role="region"' : 'role="dialog" aria-modal="true"'} aria-label="${esc(T('Form builder'))}">
      <header class="fb-head"><span class="fb-ico">${icon(cat.icon || 'layout-grid')}</span><div class="grow"><h2>${esc(T('Form builder'))} <span>· ${esc(T(cat.name))}</span></h2><p>${esc(T('Drag fields to arrange the form. Click a field or a section to change it.'))}</p></div>
        <div class="fb-seg" role="tablist"><button type="button" data-mode="edit" class="on">${icon('pencil')} ${esc(T('Arrange'))}</button><button type="button" data-mode="html">${icon('code-xml')} ${esc(T('Custom HTML'))}</button><button type="button" data-mode="preview">${icon('eye')} ${esc(T('Preview'))}</button></div>
        <button type="button" class="icon-btn" data-x aria-label="${esc(T('Close'))}">${icon('x')}</button></header>
      ${canEdit ? `<div class="fb-tools"><button type="button" class="btn sm" data-add-sec>${icon('plus')} ${esc(T('Add section'))}</button><button type="button" class="btn sm" data-add-field>${icon('list-plus')} ${esc(T('Add field'))}</button><span class="grow"></span><span class="badge b-info fb-owncode" title="${esc(T('The form shows your Custom HTML. Fields added or removed here are added to it or removed from it; order and width are set in your code.'))}" hidden>${esc(T('Custom HTML in use'))}</span>${cat.own ? '' : `<button type="button" class="btn sm ghost" data-reset title="${esc(T('Reset to standard layout'))}" aria-label="${esc(T('Reset to standard layout'))}">${icon('rotate-ccw')} <span class="fb-tl">${esc(T('Reset to standard layout'))}</span></button>`}</div>` : ''}
      <div class="fb-main"><div class="fb-canvas" id="fbCanvas"></div><aside class="fb-props" id="fbProps"></aside></div>
      <footer class="fb-foot"><span class="muted small">${icon('info')} ${esc(T('Changes apply the next time the form is opened. Records keep their data.'))}</span><span class="grow"></span><button type="button" class="btn" data-x>${esc(T('Cancel'))}</button>${canEdit ? `<button type="button" class="btn primary" data-save>${icon('check')} ${esc(T('Save and publish'))}</button>` : ''}</footer></div>`;
    /* In the page, the builder takes the place of the host's content until it is closed. */
    const away = inline ? Array.from(o.host.children).filter(c => !c.hidden) : [], y0 = window.scrollY;   // the page goes back to where it was on close
    if (inline) { away.forEach(c => { c.hidden = true; }); o.host.appendChild(bg); }
    else { document.body.appendChild(bg); document.body.classList.add('fb-open'); }
    const canvas = $('#fbCanvas', bg), props = $('#fbProps', bg);

    const unload = e => { if (dirty && bg.isConnected) { e.preventDefault(); e.returnValue = ''; } };   // in the page, leaving with unsaved changes asks first
    const close = force => {
      const go = () => { bg.remove(); document.removeEventListener('keydown', onKey); window.removeEventListener('beforeunload', unload);
        if (inline) { away.forEach(c => { if (c.isConnected) c.hidden = false; }); window.scrollTo({ top: y0, behavior: 'instant' }); } else document.body.classList.remove('fb-open'); };
      if (dirty && !force) confirm({ title: T('Discard the changes to this form?'), body: T('The layout changes you made here are not saved.'), confirm: T('Discard'), onConfirm: go }); else go();
    };
    const onKey = e => { if (e.key === 'Escape' && !document.querySelector('.modal-bg, .confirm-bg')) { e.preventDefault(); close(); } };
    if (inline) window.addEventListener('beforeunload', unload); else document.addEventListener('keydown', onKey);
    $$('[data-x]', bg).forEach(b => b.addEventListener('click', () => close()));

    /* ---------- arrange view ---------- */
    const tile = id => {
      const m = meta[id], on = sel && sel.t === 'f' && sel.id === id;
      const badges = [m.locked ? `<span class="fb-b lock" title="${esc(T('Needed by the system'))}">${icon('lock')}</span>` : '', isReq(id) && !m.locked ? `<span class="fb-b">${esc(T('Required'))}</span>` : '', m.kind === 'cx' ? `<span class="fb-b own">${esc(T('Own field'))}</span>` : '', isHidden(id) ? `<span class="fb-b off">${esc(T('Hidden'))}</span>` : ''].join('');
      return `<div class="fb-f${isFull(id) ? ' full' : ''}${isHidden(id) ? ' off' : ''}${on ? ' sel' : ''}" data-id="${esc(id)}" ${canEdit ? 'draggable="true"' : ''} tabindex="0" role="button" aria-pressed="${on}">
        <span class="fb-grip" aria-hidden="true">${icon('grip-vertical')}</span><span class="fb-l"><b translate="no">${esc(labelOf(id))}${isReq(id) ? '<i>*</i>' : ''}</b><small>${esc(T(TYPE_NAME[m.type] || 'Text'))}${isFull(id) ? ' · ' + esc(T('Full width')) : ''}</small></span><span class="fb-bs">${badges}</span></div>`;
    };
    function drawCanvas() {
      if (!M.some(sc => sc.items.length || sc.key !== 'top')) { canvas.innerHTML = `<div class="fb-none">${icon('layout-list')}<b>${esc(T('Nothing on this form yet'))}</b><p>${esc(T('Use Add section or Add field to start.'))}</p></div>`; return; }
      canvas.innerHTML = M.map((sc, i) => {
        if (sc.key === 'top' && !sc.items.length) return '';
        const on = sel && sel.t === 's' && sel.key === sc.key;
        return `<section class="fb-sec${on ? ' sel' : ''}" data-sec="${esc(sc.key)}">
          <div class="fb-sec-h" data-sec-h="${esc(sc.key)}" tabindex="0" role="button"><span class="fb-sn">${sc.key === 'top' ? icon('arrow-up-to-line') : i}</span><b translate="no">${esc(secTitle(sc))}</b><small>${sc.items.length} ${esc(T(sc.items.length === 1 ? 'field' : 'fields'))}</small><span class="grow"></span>
            ${canEdit && sc.key !== 'top' ? `<button type="button" class="icon-btn sm" data-sup="${esc(sc.key)}" ${i <= 1 ? 'disabled' : ''} aria-label="${esc(T('Move section up'))}">${icon('chevron-up')}</button><button type="button" class="icon-btn sm" data-sdn="${esc(sc.key)}" ${i >= M.length - 1 ? 'disabled' : ''} aria-label="${esc(T('Move section down'))}">${icon('chevron-down')}</button>` : ''}</div>
          <div class="fb-grid" data-drop="${esc(sc.key)}">${sc.items.map(tile).join('')}<div class="fb-empty">${icon('move')} ${esc(T('Drop fields here'))}</div></div></section>`;
      }).join('');
    }

    /* ---------- side panel ---------- */
    const sw = (k, on, dis, label) => `<label class="sw-row fb-sw"><span>${esc(T(label))}</span><span class="switch"><input type="checkbox" data-p="${k}" ${on ? 'checked' : ''} ${dis ? 'disabled' : ''}><span></span></span></label>`;
    const inp = (k, label, v, extra) => `<div class="field"><label for="fbp_${k}">${esc(T(label))}</label><input class="input" id="fbp_${k}" data-p="${k}" value="${esc(v || '')}" ${extra || ''} ${canEdit ? '' : 'disabled'}></div>`;
    function drawProps() {
      if (!sel) { props.innerHTML = `<div class="fb-hint">${icon('mouse-pointer-click')}<b>${esc(T('Select a field or a section'))}</b><p>${esc(T('Its settings show here: name, Arabic name, help text, width, required and position.'))}</p><ul><li>${esc(T('Drag a field to another place or section.'))}</li><li>${esc(T('Add a section to group fields under a new step.'))}</li><li>${esc(T('Fields with a lock are needed by the system: they always stay on the form.'))}</li></ul></div>`; return; }
      if (sel.t === 's') {
        const sc = M.find(x => x.key === sel.key); if (!sc) { sel = null; drawProps(); return; }
        const isNew = /^n_/.test(sc.key), idx = M.indexOf(sc);
        props.innerHTML = `<div class="fb-ph"><span class="fb-pk">${esc(T('Section'))}</span><h3 translate="no">${esc(secTitle(sc))}</h3></div>
          ${sc.key === 'top' ? `<p class="muted small">${esc(T('Fields shown above the first section.'))}</p>` : `${inp('title', 'Section name', sc.title, `placeholder="${esc(T(stdTitle[sc.key] || 'New section'))}" maxlength="40"`)}${inp('titleAr', 'Section name (Arabic)', sc.titleAr, 'dir="rtl" maxlength="40"')}
          ${canEdit ? `<div class="fb-row"><button type="button" class="btn sm" data-sup="${esc(sc.key)}" ${idx <= 1 ? 'disabled' : ''}>${icon('chevron-up')} ${esc(T('Move up'))}</button><button type="button" class="btn sm" data-sdn="${esc(sc.key)}" ${idx >= M.length - 1 ? 'disabled' : ''}>${icon('chevron-down')} ${esc(T('Move down'))}</button></div>` : ''}
          ${canEdit && isNew ? `<button type="button" class="btn sm danger-ghost" data-del-sec>${icon('trash-2')} ${esc(T('Remove section'))}</button><p class="muted small">${esc(T('Its fields move to the section above.'))}</p>` : ''}`}`;
        return;
      }
      const id = sel.id, m = meta[id]; if (!m) { sel = null; drawProps(); return; }
      const f = fieldsW[id] || {}, sc = secOf(id), pos = sc.items.indexOf(id);
      const cx = m.kind === 'cx' ? m.ref : null;
      props.innerHTML = `<div class="fb-ph"><span class="fb-pk">${esc(T(cx ? 'Own field' : 'Standard field'))} · ${esc(T(TYPE_NAME[m.type] || 'Text'))}</span><h3 translate="no">${esc(labelOf(id))}</h3>${m.locked ? `<div class="fb-lock">${icon('lock')} ${esc(T('Needed by the system: always shown and required.'))}</div>` : ''}</div>
        ${cx ? inp('cxLabel', 'Field name', cx.label, 'maxlength="60"') + inp('cxLabelAr', 'Field name (Arabic)', cx.labelAr, 'dir="rtl" maxlength="60"') + inp('cxHelp', 'Help text', cx.help, 'maxlength="120"')
             : inp('label', 'Label', f.label, `placeholder="${esc(m.label)}" maxlength="60"`) + inp('labelAr', 'Label (Arabic)', f.labelAr, 'dir="rtl" maxlength="60"') + inp('help', 'Help text', f.help, `maxlength="120" placeholder="${esc(T('Shown under the field'))}"`)}
        ${cx && cx.type === 'select' ? `<div class="field"><label for="fbp_opts">${esc(T('Choices'))}</label><textarea class="input" id="fbp_opts" data-p="opts" rows="4" ${canEdit ? '' : 'disabled'}>${esc((cx.options || []).join('\n'))}</textarea><div class="hint">${esc(T('One choice per line.'))}</div></div>` : ''}
        <div class="field"><label>${esc(T('Width'))}</label><div class="fb-seg sm"><button type="button" data-w="half" class="${isFull(id) ? '' : 'on'}" ${canEdit ? '' : 'disabled'}>${icon('columns-2')} ${esc(T('Half'))}</button><button type="button" data-w="full" class="${isFull(id) ? 'on' : ''}" ${canEdit ? '' : 'disabled'}>${icon('rectangle-horizontal')} ${esc(T('Full'))}</button></div></div>
        ${sw('show', !isHidden(id), !canEdit || m.locked, 'Show on the form')}
        ${sw('req', isReq(id), !canEdit || m.locked || isHidden(id), 'Required')}
        ${!cx && ['text', 'select', 'email', 'number', 'tel', 'url'].includes(m.type) ? inp('def', 'Default value', f.def, `placeholder="${esc(T('None'))}" maxlength="80"`) + `<div class="hint fb-hint2">${esc(T('Filled in when a new record is started.'))}</div>` : ''}
        <div class="field"><label for="fbp_sec">${esc(T('Section'))}</label><select class="input" id="fbp_sec" data-p="sec" ${canEdit ? '' : 'disabled'}>${M.map(x => `<option value="${esc(x.key)}" ${x === sc ? 'selected' : ''}>${esc(secTitle(x))}</option>`).join('')}</select></div>
        ${canEdit ? `<div class="fb-row"><button type="button" class="btn sm" data-fup ${pos <= 0 ? 'disabled' : ''}>${icon('arrow-up')} ${esc(T('Move up'))}</button><button type="button" class="btn sm" data-fdn ${pos >= sc.items.length - 1 ? 'disabled' : ''}>${icon('arrow-down')} ${esc(T('Move down'))}</button></div>` : ''}
        <div class="fb-soon">${icon('git-branch')}<div><b>${esc(T('Show only when…'))}</b><small>${esc(T('Coming next: show or hide this field from the value of another field.'))}</small></div></div>
        ${cx && canEdit ? `<button type="button" class="btn sm danger-ghost" data-del-cx>${icon('trash-2')} ${esc(T('Remove field'))}</button>` : ''}`;
    }

    /* ---------- Custom HTML: the form's code ---------- */
    /* Required fields the code no longer carries: the screen still shows them under the code, so saving keeps working. */
    const missing = () => own ? allShown().filter(f => f.req && f.type !== 'file' && !new RegExp(`\\b(name|data-options)\\s*=\\s*["']${f.key}["']`).test(hb.html)) : [];
    function drawTags() {
      const box = $('#fbTags', canvas); if (!box) return;
      const miss = missing();
      box.innerHTML = `<span class="tag" title="${esc(T(own ? 'The form shows this code. Fields added or removed in Arrange are added to it or removed from it.' : 'This code follows Arrange. Change it to give the form your own look.'))}">${esc(T(own ? 'Your code' : 'Follows Arrange'))}</span>
        ${miss.length ? `<span class="badge b-warn" title="${esc(T('Not in your code, so shown under it to keep saving working:') + ' ' + miss.map(f => f.label).join(', '))}">${esc(T('Required missing')) + ': ' + miss.length}</span>` : ''}
        <span class="tag fb-safe" title="${esc(T('Your code runs in its own frame, apart from the system. It can read what is on this form, so use only code you trust.'))}">${icon('shield-check')} ${esc(T('Isolated'))}</span>`;
      const r = $('[data-reset-code]', canvas); if (r) r.disabled = !own;
    }
    function drawHtmlEditor() {
      canvas.innerHTML = `<div class="fb-hed">
        <div class="fb-hed-bar"><div class="field"><label for="fbh_name">${esc(T('Block name'))}</label><input class="input" id="fbh_name" data-h="label" value="${esc(hb.label)}" maxlength="60" placeholder="${esc(T('Custom HTML'))}" ${canEdit ? '' : 'disabled'}></div><span class="grow"></span>
          <span class="fb-tags" id="fbTags"></span>
          ${canEdit ? `<button type="button" class="btn sm" data-reset-code>${icon('rotate-ccw')} ${esc(T('Reset code'))}</button>` : ''}</div>
        <div class="fb-hpane"><div class="fb-hpane-h">${icon('code-xml')} <span>${esc(T('HTML, CSS and JavaScript'))}</span><span class="grow"></span><small>${esc(T('Keep each field name so its value is saved'))}</small></div>
          <textarea class="input fb-code" id="fbh_html" data-h="html" dir="ltr" spellcheck="false" autocomplete="off" aria-label="HTML" placeholder="${esc(T('Leave this empty to use the form as arranged.'))}" ${canEdit ? '' : 'disabled'}>${esc(code())}</textarea></div></div>`;
      props.innerHTML = '';
      drawTags();
    }

    /* ---------- preview: the code, as the form will show it ---------- */
    /* Everything Arrange lists, the screen's own parts (upload, contact boxes, social links) included. */
    const fullForm = () => { const sys = UI.formCode.system(cat.key);
      return M.map(sc => ({ key: sc.key, title: secTitle(sc), extra: sys[sc.key], items: sc.items.filter(id => !isHidden(id)).map(id => { const f = info(id, sc); if (f.type === 'file') f.box = UI.formCode.upload(); return f; }) })).filter(sc => sc.items.length || sc.extra); };
    /* What the screen keeps under changed code: those parts, and any required field the code left out. */
    const under = () => { if (!own || cat.key === 'user') return '';
      const miss = new Set(missing().map(f => f.key));
      return fullForm().map(sc => { const items = sc.items.filter(f => f.box || miss.has(f.key));
        return items.length || sc.extra ? `<div class="section-t">${esc(sc.title)}</div>${items.map(UI.formCode.field).join('').replace(/ (id|for)="[^"]*"/g, '')}${sc.extra || ''}` : ''; }).join(''); };
    const previewState = () => {
      const s = { controls: {}, labels: {}, titles: {} };
      shown().forEach(sc => { s.titles[sc.key] = sc.title; sc.items.forEach(f => { s.labels[f.key] = f.label; s.controls[f.key] = { q: f.req }; }); });
      return s;
    };
    function drawPreview() {
      const html = own ? hb.html : UI.formCode.page(fullForm()), rest = under();
      canvas.innerHTML = `<div class="fb-pv"><div class="fb-pv-h"><b>${esc(cat.own ? cat.name : T('New') + ' ' + T(cat.name).toLowerCase())}</b><small>${esc(T('Fields marked * are required.'))}</small></div>
        <div class="fb-pv-body">${String(html).trim() ? UI.htmlFrame(html, hb.label || T(cat.name)) : `<div class="fb-none">${icon('eye')}<b>${esc(T('Nothing on this form yet'))}</b><p>${esc(T('Add fields in Arrange, or write your own code in Custom HTML.'))}</p></div>`}${rest ? `<div class="form-grid c2 fb-under">${rest}</div>` : ''}</div></div>`;
      const f = $('iframe', canvas); if (f) UI.linkFrame(f, { state: previewState });
      props.innerHTML = '';
    }

    function draw() {
      sync();
      $$('[data-mode]', bg).forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
      bg.classList.toggle('fb-preview', mode === 'preview'); bg.classList.toggle('fb-hm', mode === 'html');
      $('.fb-head p', bg).textContent = T(mode === 'html' ? "The form's code. Change it to design the form your way, then open Preview."
        : mode !== 'preview' ? 'Drag fields to arrange the form. Click a field or a section to change it.'
        : !own ? 'This is how staff see the form. Each section is one step.' : cat.key === 'user' ? 'New user keeps its own steps, so your code shows here only.' : 'This is your Custom HTML, as staff will see the form.');
      const oc = $('.fb-owncode', bg); if (oc) oc.hidden = !own;
      if (mode === 'preview') drawPreview(); else if (mode === 'html') drawHtmlEditor(); else { drawCanvas(); drawProps(); }
    }

    /* ---------- actions ---------- */
    const moveSec = (key, d) => { const i = M.findIndex(x => x.key === key), j = i + d; if (i < 1 || j < 1 || j >= M.length) return; [M[i], M[j]] = [M[j], M[i]]; touch(); draw(); };
    const moveField = (id, toKey, idx) => { const from = secOf(id); from.items.splice(from.items.indexOf(id), 1); const to = M.find(x => x.key === toKey); idx = idx == null || idx > to.items.length ? to.items.length : idx; to.items.splice(idx, 0, id); touch(); };
    bg.addEventListener('click', e => {
      const t = e.target.closest('button, [data-id], [data-sec-h]'); if (!t || !bg.contains(t)) return;
      if (t.dataset.mode) {
        mode = t.dataset.mode; draw();
        if (mode === 'html') { const ta = $('#fbh_html', canvas); if (ta && canEdit) { ta.focus({ preventScroll: true }); ta.setSelectionRange(0, 0); ta.scrollTop = 0; } }
        return;
      }
      if (t.dataset.sup) { moveSec(t.dataset.sup, -1); return; }
      if (t.dataset.sdn) { moveSec(t.dataset.sdn, 1); return; }
      if (t.dataset.id && !t.matches('button')) { sel = { t: 'f', id: t.dataset.id }; draw(); return; }
      if (t.dataset.secH) { sel = { t: 's', key: t.dataset.secH }; draw(); return; }
      if (!canEdit) return;
      if (t.hasAttribute('data-w')) { const id = sel.id, w = t.dataset.w; if ((w === 'full') === meta[id].full) delete fw(id).width; else fw(id).width = w; touch(); draw(); return; }
      if (t.hasAttribute('data-fup') || t.hasAttribute('data-fdn')) { const sc = secOf(sel.id), i = sc.items.indexOf(sel.id), j = i + (t.hasAttribute('data-fup') ? -1 : 1); [sc.items[i], sc.items[j]] = [sc.items[j], sc.items[i]]; touch(); draw(); return; }
      if (t.hasAttribute('data-add-sec')) {
        UI.promptText({ title: T('Add a section'), label: T('Section name'), body: T('A section is a group of fields. On the form it becomes its own step.'), max: 40, onOk: name => {
          const key = 'n_' + Math.random().toString(36).slice(2, 8); M.push({ key, title: name, titleAr: window.Bilingual ? Bilingual.toArabic(name) : '', items: [] }); sel = { t: 's', key }; touch(); draw();
          toast(T('Section added. Drag fields into it.'));
          setTimeout(() => { const s = $(`[data-sec="${key}"]`, canvas); s && s.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 50);
        } });
        return;
      }
      if (t.hasAttribute('data-add-field')) {
        UI.addFieldDialog(cat.key, f => {
          customW.push(f); cxMeta(); const id = 'cx_' + f.key;
          const target = sel ? (sel.t === 's' ? M.find(x => x.key === sel.key) : secOf(sel.id)) : null;
          (target || M.find(x => x.key === cxHome) || (M.push({ key: cxHome, title: '', titleAr: '', items: [] }), M[M.length - 1])).items.push(id);
          sel = { t: 'f', id }; touch(); draw();
        }, null, { cat, store: () => {}, taken: customW.map(c => c.label).concat(Object.keys(meta).map(labelOf)), body: T('The field is added to the form when you save and publish.') });
        return;
      }
      if (t.hasAttribute('data-reset-code')) {
        confirm({ title: T('Reset the code?'), body: T('Your code is replaced by the form as arranged, when you save and publish.'), confirm: T('Reset'), onConfirm: () => { own = false; hb.html = ''; hb.known = []; touch(); draw(); } });
        return;
      }
      if (t.hasAttribute('data-reset')) {
        confirm({ title: T('Reset to the standard layout?'), body: T('Sections and field order go back to how the screen shows them. Names, help text and your own fields stay.'), confirm: T('Reset'), onConfirm: () => {
          M = fromStd(); normalise(); Object.values(fieldsW).forEach(f => { delete f.width; }); sel = null; touch(); draw(); } });
        return;
      }
      if (t.hasAttribute('data-del-sec')) { const i = M.findIndex(x => x.key === sel.key); const sc = M[i]; M[i - 1].items.push(...sc.items); M.splice(i, 1); sel = null; touch(); draw(); return; }
      if (t.hasAttribute('data-del-cx')) {
        const id = sel.id, c = meta[id].ref;
        confirm({ title: T('Remove the field') + ' ' + c.label + '?', body: T('Values already saved on records are kept but no longer shown. To keep the field but stop using it, turn off Show on the form.'), confirm: T('Remove field'), onConfirm: () => {
          customW.splice(customW.indexOf(c), 1); delete meta[id]; const sc = secOf(id); if (sc) sc.items.splice(sc.items.indexOf(id), 1); sel = null; touch(); draw(); } });
      }
    });
    bg.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-id], [data-sec-h]')) { e.preventDefault(); e.target.click(); } });
    props.addEventListener('input', e => {
      const k = e.target.dataset.p; if (!k || !sel) return; const v = e.target.value;
      if (sel.t === 's') { const sc = M.find(x => x.key === sel.key); sc[k] = v.trim(); touch(); drawCanvas(); return; }
      const m = meta[sel.id];
      if (k === 'cxLabel') { m.ref.label = v.trim() || m.ref.label; m.label = m.ref.label; }
      else if (k === 'cxLabelAr') m.ref.labelAr = v.trim();
      else if (k === 'cxHelp') m.ref.help = v.trim();
      else if (k === 'opts') m.ref.options = Array.from(new Set(v.split('\n').map(x => x.trim()).filter(Boolean)));
      else if (['label', 'labelAr', 'help', 'def'].includes(k)) { if (v.trim()) fw(sel.id)[k] = v.trim(); else delete fw(sel.id)[k]; }
      else return;
      touch(); drawCanvas();
    });
    props.addEventListener('change', e => {
      const k = e.target.dataset.p; if (!k || !sel || sel.t !== 'f') return; const m = meta[sel.id];
      if (k === 'show') { if (m.kind === 'cx') m.ref.on = e.target.checked; else { fw(sel.id).hidden = !e.target.checked; if (!e.target.checked) fw(sel.id).req = false; } }
      else if (k === 'req') { if (m.kind === 'cx') m.ref.req = e.target.checked; else fw(sel.id).req = e.target.checked; }
      else if (k === 'sec') moveField(sel.id, e.target.value);
      else return;
      touch(); draw();
    });
    /* The Custom HTML editor: its name and code. Code equal to the arranged form's still follows Arrange. */
    canvas.addEventListener('input', e => {
      const k = e.target.dataset.h; if (!k || mode !== 'html') return;
      if (k === 'label') hb.label = e.target.value.trim();
      else {
        const v = e.target.value;
        if (v === generated()) { own = false; hb.html = ''; hb.known = []; }
        else { if (!own) hb.known = allShown().map(f => f.key); own = true; hb.html = v; }
        drawTags();
      }
      touch();
    });

    /* ---------- drag and drop ---------- */
    let dragId = null; const mark = document.createElement('div'); mark.className = 'fb-mark';
    canvas.addEventListener('dragstart', e => { const f = e.target.closest('[data-id]'); if (!f) return; dragId = f.dataset.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); setTimeout(() => f.classList.add('drag'), 0); });
    canvas.addEventListener('dragend', () => { dragId = null; mark.remove(); $$('.drag, .over', canvas).forEach(x => x.classList.remove('drag', 'over')); });
    const spot = (grid, x, y) => {   // the tile the pointer is before, by reading order (row, then column)
      const tiles = $$(':scope > [data-id]', grid).filter(t => t.dataset.id !== dragId);
      for (const t of tiles) { const r = t.getBoundingClientRect(); if (y < r.top + r.height / 2 && (y < r.top || x < r.right) || (y <= r.bottom && x < r.left + r.width / 2)) return t; }
      return null;
    };
    canvas.addEventListener('dragover', e => {
      const g = e.target.closest('[data-drop]'); if (!g || !dragId) return; e.preventDefault();
      $$('.over', canvas).forEach(x => x !== g && x.classList.remove('over')); g.classList.add('over');
      const before = spot(g, e.clientX, e.clientY); if (before) g.insertBefore(mark, before); else g.insertBefore(mark, $('.fb-empty', g));
    });
    canvas.addEventListener('drop', e => {
      const g = e.target.closest('[data-drop]'); if (!g || !dragId) return; e.preventDefault();
      const ids = Array.from(g.children).filter(c => c.dataset.id !== dragId && (c.dataset.id || c === mark));
      const idx = ids.indexOf(mark); const id = dragId; dragId = null; mark.remove();
      moveField(id, g.dataset.drop, idx < 0 ? null : idx); sel = { t: 'f', id }; draw();
      const n = $(`[data-id="${CSS.escape(id)}"]`, canvas); if (n) { n.classList.add('fb-drop'); setTimeout(() => n.classList.remove('fb-drop'), 600); }
    });

    /* ---------- save ---------- */
    const sv = $('[data-save]', bg);
    if (sv) sv.addEventListener('click', () => {
      sync();
      const same = JSON.stringify(M) === JSON.stringify(fromStd());
      Object.keys(fieldsW).forEach(id => { const f = fieldsW[id]; Object.keys(f).forEach(k => { if (f[k] === '' || f[k] === undefined) delete f[k]; }); if (!Object.keys(f).length) delete fieldsW[id]; });
      const layout = M.map(sc => ({ key: sc.key, title: sc.title || '', titleAr: sc.titleAr || '', items: sc.items.slice() }));
      const html = own && String(hb.html).trim() ? hb.html : '';   // code that follows Arrange (or was emptied) is not kept
      const blocks = html || hb.label ? [{ key: hb.key, label: hb.label || T('Custom HTML'), html, known: html ? hb.known : [], design: true, on: true }] : [];
      o.onSave({ fields: fieldsW, custom: customW, blocks, layout: same ? undefined : layout });
      close(true);
    });

    draw();
    if (inline) $('.fb', bg).scrollIntoView({ block: 'start', behavior: 'instant' });   // straight into place, no sliding
    setTimeout(() => { const f = $('[data-id]', canvas); if (f) f.focus({ preventScroll: true }); }, 50);
    return { close, get isOpen() { return bg.isConnected; }, get dirty() { return dirty && bg.isConnected; } };
  }
  window.FormBuilder = { open };
})();
