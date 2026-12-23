/* Shared UI for the Tibbi Orbit staff web prototype.
 * Pure HTML/CSS/JS, no build step. Data lives in localStorage (seeded from data.js). */
(function () {
  /* Pages live in docs/html/ and in one folder per module (docs/html/<module>/).
   * ROOT is the docs/html/ URL, worked out from this script's own address. */
  const ROOT = ((document.currentScript && document.currentScript.src) || '').replace(/assets\/ui\.js(\?.*)?$/, '');
  const R = (p) => ROOT + p;
  const relPath = () => location.href.split('#')[0].split('?')[0].replace(ROOT, '');
  const STORE_KEY = 'orbit.db.v1';
  const SESSION_KEY = 'orbit.session.v1';
  const PREF_KEY = 'orbit.prefs.v1';

  /* ---------- Data store ---------- */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  /* Explicit, idempotent migrations for databases saved before a seed change. Each runs once (saved.seedMigrations)
   * and only adds records whose ids are missing, so later edits and deletions by the user are kept. */
  function migrateSeed(saved) {
    let changed = false;
    saved.seedMigrations = Array.isArray(saved.seedMigrations) ? saved.seedMigrations : [];
    // aayush-v1: the handed-over Aayush hospital (company, main branch, Administration, standard accounts and
    // clinics, Hospital Super Admin role, user aayush and the assignment). No approval rule, so changes apply at once.
    [['aayush-v1', window.SEED_AAYUSH], ['lions-v1', window.SEED_LIONS]].forEach(([mig, AY]) => {
    if (!AY) { if (!saved.seedMigrations.includes(mig)) { saved.seedMigrations.push(mig); changed = true; } return; }
    if (AY && !saved.seedMigrations.includes(mig)) {
      Object.keys(AY).forEach(list => {
        saved[list] = saved[list] || [];
        AY[list].forEach(rec => {
          if (saved[list].some(x => x.id === rec.id)) return;
          if (list === 'users' && saved.users.some(x => x.login === rec.login)) return;
          if (list === 'audit') { const i = saved.audit.findIndex(e => String(e.at) < rec.at); saved.audit.splice(i < 0 ? saved.audit.length : i, 0, clone(rec)); }
          else saved[list].push(clone(rec));
        });
      });
      saved.seedMigrations.push(mig);
      changed = true;
    }
    });
    // mfa-flag-v1 (client answer, 8 Dec 2026): MFA comes from the user's own "Require MFA" flag. The Entity Rule
    // "Privileged-user MFA required" is off by default; the handed-over hospital super admins keep MFA on their account.
    if (!saved.seedMigrations.includes('mfa-flag-v1')) {
      const r = (saved.rules || []).find(x => x.key === 'mfa_privileged'), sr = (window.SEED.rules || []).find(x => x.key === 'mfa_privileged');
      if (r && sr) { r.sysDefault = sr.sysDefault; r.desc = sr.desc; }
      (saved.users || []).filter(u => /^us_[a-z]+_admin$/.test(u.id)).forEach(u => { u.mfa = true; });
      saved.seedMigrations.push('mfa-flag-v1'); changed = true;
    }
    // v14-data: rules, sample data and lists, added once for databases saved earlier.
    if (!saved.seedMigrations.includes('v14-data') && window.SEED.seedMode !== 'clean') {
      const S = window.SEED;
      saved.rules = saved.rules || [];
      (S.rules || []).forEach(r => { if (!saved.rules.some(x => x.key === r.key)) saved.rules.push(clone(r)); });
      ['employees', 'users', 'assignments'].forEach(list => (S[list] || []).forEach(rec => { if (!saved[list].some(x => x.id === rec.id) && !(list === 'users' && saved.users.some(x => x.login === rec.login))) saved[list].push(clone(rec)); }));
      (S.users || []).forEach(su => { const u = saved.users.find(x => x.id === su.id); if (!u) return; ['license', 'sponsorEmpId'].forEach(k => { if (su[k] !== undefined && u[k] === undefined) u[k] = clone(su[k]); }); });
      (S.assignments || []).forEach(sa => { const a = saved.assignments.find(x => x.id === sa.id); if (a && sa.reviewedAt && !a.reviewedAt) { a.reviewedAt = sa.reviewedAt; a.reviewedBy = sa.reviewedBy; } });
      saved.seedMigrations.push('v14-data'); changed = true;
    }
    // aay-emergency-v1: clean databases saved before the emergency recovery setup was part of the handover.
    if (!saved.seedMigrations.includes('aay-emergency-v1') && window.SEED.seedMode === 'clean' && window.AAYUSH_EMERGENCY) {
      const em = window.AAYUSH_EMERGENCY();
      if (!saved.users.some(u => u.id === em.user.id || u.login === em.user.login)) saved.users.push(em.user);
      if (!saved.assignments.some(a => a.id === em.assignment.id)) saved.assignments.push(em.assignment);
      if (!saved.emergency || !saved.emergency.userId) saved.emergency = em.config;
      saved.seedMigrations.push('aay-emergency-v1'); changed = true;
    }
    // zydus-v1: the client walkthrough starts with Zydus. Clean databases saved by an earlier release (Aayush only)
    // get the Zydus company, branch, department, role, super admin and assignment; nothing already saved is changed.
    if (!saved.seedMigrations.includes('zydus-v1') && window.SEED.seedMode === 'clean') {
      ['companies', 'branches', 'departments', 'roles', 'users', 'assignments', 'audit'].forEach(list => {
        saved[list] = saved[list] || [];
        (window.SEED[list] || []).forEach(rec => {
          if (saved[list].some(x => x.id === rec.id)) return;
          if (list === 'users' && saved.users.some(x => x.login === rec.login)) return;
          saved[list].push(clone(rec));
        });
      });
      saved.seedMigrations.push('zydus-v1'); changed = true;
    }
    // zydus-staff-v1: databases saved earlier (either data set) get the Zydus hospital; nothing already saved is changed.
    if (!saved.seedMigrations.includes('zydus-staff-v1')) {
      ['companies', 'branches', 'departments', 'roles', 'users', 'employees', 'assignments', 'audit'].forEach(list => {
        saved[list] = saved[list] || [];
        (window.SEED[list] || []).filter(rec => /_zyd/.test(rec.id)).forEach(rec => {
          if (saved[list].some(x => x.id === rec.id)) return;
          if (list === 'users' && saved.users.some(x => x.login === rec.login)) return;
          saved[list].push(clone(rec));
        });
      });
      saved.seedMigrations.push('zydus-staff-v1'); changed = true;
    }
    // zydus-staff-off-v1: the pre-loaded Zydus staff accounts are no longer part of the handover; the hospital adds its
    // own staff. Their users, employees and assignments go; their departments and roles go only when nothing else uses them.
    if (!saved.seedMigrations.includes('zydus-staff-off-v1')) {
      const K = ['doc', 'nurse', 'recep', 'fin', 'hr', 'lab', 'pharm', 'store'];
      const gone = (list, ids) => { saved[list] = (saved[list] || []).filter(x => !ids.includes(x.id)); };
      gone('users', K.map(k => 'us_zyd_' + k)); gone('employees', K.map(k => 'emp_zyd_' + k)); gone('assignments', K.map(k => 'as_zyd_' + k));
      (saved.sessions || []).length && (saved.sessions = saved.sessions.filter(x => !/^us_zyd_(?!admin)/.test(x.userId)));
      const roleIds = ['ro_zyd_doc', 'ro_zyd_nurse', 'ro_zyd_recep', 'ro_zyd_fin', 'ro_zyd_hr', 'ro_zyd_lab', 'ro_zyd_pharm', 'ro_zyd_store'];
      gone('roles', roleIds.filter(id => !(saved.assignments || []).some(a => a.roleId === id)));
      const depIds = ['card', 'medw', 'rec', 'fin', 'hr', 'lab', 'phm', 'str'].map(k => 'dp_zyd_' + k);
      const usedDep = id => ['assignments', 'employees', 'warehouses', 'clinics', 'users'].some(l => (saved[l] || []).some(x => x.deptId === id || x.departmentId === id));
      gone('departments', depIds.filter(id => !usedDep(id)));
      saved.seedMigrations.push('zydus-staff-off-v1'); changed = true;
    }
    // hs-settings-v1: Hospital Settings is part of Administration. Every hospital's super admin role gets it
    // (roles of hospitals onboarded before it existed included).
    if (!saved.seedMigrations.includes('hs-settings-v1')) {
      (saved.roles || []).filter(r => r.code === 'HOSP_SUPER_ADMIN' || r.id === 'ro_sys').forEach(r => { r.perms = r.perms || {}; r.perms['admin.system.settings'] = ['view', 'edit', 'approve']; });
      saved.seedMigrations.push('hs-settings-v1'); changed = true;
    }
    // settings-name-v1: the Hospital Settings screen is called Settings in the menu.
    if (!saved.seedMigrations.includes('settings-name-v1')) {
      (saved.modules || []).forEach(m => (m.subs || []).forEach(sb => (sb.opts || []).forEach(o => { if (o.id === 'admin.system.settings') o.name = 'Settings'; })));
      saved.seedMigrations.push('settings-name-v1'); changed = true;
    }
    // branch-admin-v1: every branch names its administrator. Existing branches take the person who already
    // administers them (a branch-level administrator there, else a hospital-wide administrator).
    if (!saved.seedMigrations.includes('branch-admin-v1')) {
      const isAdm = r => !!r && Object.keys(r.perms || {}).some(k => /^admin\./.test(k) && (r.perms[k] || []).some(x => x !== 'view' && x !== 'print'));
      const roleOf = id => (saved.roles || []).find(r => r.id === id);
      (saved.branches || []).filter(b => !b.adminUserId).forEach(b => {
        const act = (saved.assignments || []).filter(a => a.status === 'Active' && a.companyId === b.companyId && isAdm(roleOf(a.roleId)));
        const here = act.find(a => a.branchId === b.id && (roleOf(a.roleId).adminLevel === 'Branch'));
        const wide = act.find(a => roleOf(a.roleId).adminLevel === 'Company' && a.branchId === b.id) || act.find(a => roleOf(a.roleId).adminLevel === 'Company');
        const pick = here || wide; if (pick) b.adminUserId = pick.userId;
      });
      saved.seedMigrations.push('branch-admin-v1'); changed = true;
    }
    // super-all-modules-v1: the Hospital Super Admin runs the whole hospital system, so the role holds every
    // module (Reception, EMR, Laboratory, Pharmacy, Finance, HR, ...) and not only Administration.
    if (!saved.seedMigrations.includes('super-all-modules-v1')) {
      const mods = (window.SEED && window.SEED.modules) || saved.modules || [];
      (saved.roles || []).filter(r => r.code === 'HOSP_SUPER_ADMIN').forEach(r => { r.perms = r.perms || {};
        mods.forEach(m => m.subs.forEach(sb => sb.opts.forEach(o => { r.perms[o.id] = Array.from(new Set((r.perms[o.id] || []).concat(o.acts || []))); })));
        r.description = (r.description || '').replace('every Administration screen and action', 'every module, screen and action'); });
      saved.seedMigrations.push('super-all-modules-v1'); changed = true;
    }
    // super-all-modules-v2: screens that gained actions (Stock and Expiry: receive stock, reorder, quarantine).
    if (!saved.seedMigrations.includes('super-all-modules-v2')) {
      const mods = (window.SEED && window.SEED.modules) || saved.modules || [];
      (saved.roles || []).filter(r => r.code === 'HOSP_SUPER_ADMIN').forEach(r => { r.perms = r.perms || {};
        mods.forEach(m => m.subs.forEach(sb => sb.opts.forEach(o => { r.perms[o.id] = Array.from(new Set((r.perms[o.id] || []).concat(o.acts || []))); }))); });
      saved.seedMigrations.push('super-all-modules-v2'); changed = true;
    }
    // ctx-demo-v1 (LOG-03/HOM-04): one Japan staff user (lab.japan, Lab Technologist, JMH Laboratory) also works in
    // the JSB Laboratory with the same role, so choosing and switching the work context can be shown. Added once,
    // only when the user, the role and the JSB Laboratory are active and no such assignment exists; nothing is removed.
    if (!saved.seedMigrations.includes('ctx-demo-v1')) {
      const A = saved.assignments = saved.assignments || [];
      const src = A.find(a => a.id === 'as_japan_labjapan' && a.status === 'Active' && a.companyId === 'co_japan');
      const u = src && (saved.users || []).find(x => x.id === src.userId && x.status === 'Active');
      const br = (saved.branches || []).find(b => b.id === 'br_japan_jsb' && b.status === 'Active');
      const dp = (saved.departments || []).find(d => d.id === 'dp_japan_jsb_lab' && d.status === 'Active' && d.branchId === 'br_japan_jsb');
      const ro = src && (saved.roles || []).find(r => r.id === src.roleId && r.status === 'Active');
      if (u && br && dp && ro && !A.some(a => a.id === 'as_japan_labjapan_jsb' || (a.userId === u.id && a.branchId === br.id && a.deptId === dp.id && a.status === 'Active'))) {
        const d = new Date(), p = n => String(n).padStart(2, '0');
        const day = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, at = `${day} ${p(d.getHours())}:${p(d.getMinutes())}`;
        const rec = { id: 'as_japan_labjapan_jsb', userId: u.id, companyId: 'co_japan', branchId: br.id, deptId: dp.id, roleId: ro.id, clinicId: null, warehouseId: null, status: 'Active',
          isDefault: false, from: day, to: '', grantor: 'System Setup', reason: 'Second work place (JSB Laboratory)', at, createdBy: 'System Setup', createdAt: at };
        A.push(rec);
        saved.audit = saved.audit || [];
        const top = Math.max(1048, Number(saved.auditSeq) || 0, ...saved.audit.concat(saved.auditArchive || []).map(e => parseInt(String((e && e.id) || '').replace(/^ev_/, ''), 10) || 0));
        saved.auditSeq = top + 1;
        const co = (saved.companies || []).find(c => c.id === 'co_japan') || {};
        const ev = { id: 'ev_' + saved.auditSeq, ts: d.getTime(), at: at + ':' + p(d.getSeconds()), actor: 'System Setup', action: 'Access granted', entity: 'Assignment', recordId: rec.id, record: u.login,
          scope: [co.code, br.code].filter(Boolean).join(' / '), outcome: 'Success', reason: rec.reason, source: 'Setup', changes: [['Role', '', ro.code || ro.name], ['Context', '', [co.code, br.code, dp.name].join(' / ')]] };
        const prev = (saved.audit[0] && saved.audit[0].hash) || 'GENESIS';
        ev.prevHash = prev; ev.hash = hashStr(prev + JSON.stringify([ev.id, ev.at, ev.actor, ev.action, ev.entity, ev.recordId, ev.record, ev.outcome, ev.reason, ev.changes, '']));
        saved.audit.unshift(ev);
      }
      saved.seedMigrations.push('ctx-demo-v1'); changed = true;
    }
    // export-right-v1 (REP-02): Export is its own right on the reports, separate from Print. Every role that can print
    // a report today keeps exporting it, so nothing that works disappears.
    if (!saved.seedMigrations.includes('export-right-v1')) {
      if (saved.ACTIONS && !saved.ACTIONS.export) saved.ACTIONS = Object.assign({}, saved.ACTIONS, { export: 'Export' });
      if (Array.isArray(saved.ACTION_KEYS) && !saved.ACTION_KEYS.includes('export')) { const i = saved.ACTION_KEYS.indexOf('print'); saved.ACTION_KEYS.splice(i < 0 ? saved.ACTION_KEYS.length : i + 1, 0, 'export'); }
      (saved.roles || []).forEach(r => Object.keys(r.perms || {}).forEach(o => {
        if (/^admin\.reports\.(view|rpt\d+)$/.test(o) && (r.perms[o] || []).includes('print') && !r.perms[o].includes('export')) r.perms[o] = r.perms[o].concat('export');
      }));
      saved.seedMigrations.push('export-right-v1'); changed = true;
    }
    // demo-pw-v1 (L-10): handed-over super admin passwords now meet the 12-character policy.
    if (!saved.seedMigrations.includes('demo-pw-v1')) {
      (saved.users || []).filter(u => ['aayush', 'zydus', 'lions'].includes(u.login) && ['12345678', '123456'].includes(u.demoPassword)).forEach(u => { u.demoPassword = 'Handover#2026'; });
      saved.seedMigrations.push('demo-pw-v1'); changed = true;
    }
    // Shared system roles show a neutral owner (no other hospital's name in a handed-over system).
    (saved.roles || []).forEach(r => { if (r.owner === 'Tibbi IT Governance') { r.owner = 'IT Governance'; changed = true; } });
    if (saved.support && saved.support.email === 'it.helpdesk@tibbihealth.example') { saved.support.email = 'it.helpdesk@tibbiorbit.example'; changed = true; }   // product helpdesk, not one hospital's domain
    return changed;
  }
  function loadDb() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw && (JSON.parse(raw).seedMode || 'full') !== (window.SEED.seedMode || 'full')) localStorage.removeItem(STORE_KEY);   // clean and sample data never mix
      if (localStorage.getItem(STORE_KEY)) {
        const saved = JSON.parse(localStorage.getItem(STORE_KEY));
        // New seed keys (for example a module added later) are added; saved keys are kept.
        let added = false;
        // Seed migrations run first: the key loop below would otherwise copy the seed's migration list as already done.
        if (migrateSeed(saved)) added = true;
        Object.keys(window.SEED).forEach(k => { if (!(k in saved)) { saved[k] = clone(window.SEED[k]); added = true; } });
        saved.modules = clone(window.SEED.modules);   // the screen catalogue always follows the code
        // Protected roles (system administrator, demo) cannot be edited, so they always follow the code.
        // A hospital's protected role follows the code only while that hospital exists; one left without its hospital is removed.
        const hasCo = id => !id || (saved.companies || []).some(c => c.id === id);
        { const n = saved.roles.length; saved.roles = saved.roles.filter(r => !(r.protected && r.companyId && !hasCo(r.companyId) && (window.SEED.roles || []).some(sr => sr.id === r.id))); if (saved.roles.length !== n) added = true; }
        (window.SEED.roles || []).filter(sr => sr.protected && hasCo(sr.companyId)).forEach(sr => {
          const i = saved.roles.findIndex(x => x.id === sr.id);
          if (i < 0) { saved.roles.push(clone(sr)); added = true; }
          else if (JSON.stringify(saved.roles[i].perms) !== JSON.stringify(sr.perms)) { saved.roles[i].perms = clone(sr.perms); added = true; }
        });
        // New catalogue screens are never granted automatically (ROL): only protected roles follow the code above.
        // App Settings changed shape: take the new seed but keep the saved appearance.
        if (window.SEED.appSettings && (saved.appSettings || {}).schema !== window.SEED.appSettings.schema) {
          const theme = (saved.appSettings || {}).theme;
          saved.appSettings = clone(window.SEED.appSettings);
          if (theme) saved.appSettings.theme = theme;
          added = true;
        }
        // Language settings were added later: add them without touching the rest.
        if (window.SEED.appSettings && saved.appSettings && !saved.appSettings.language) {
          saved.appSettings.language = clone(window.SEED.appSettings.language);
          added = true;
        }
        if (added) localStorage.setItem(STORE_KEY, JSON.stringify(saved));
        return saved;
      }
    } catch (e) { /* ignore */ }
    const db = clone(window.SEED);
    localStorage.setItem(STORE_KEY, JSON.stringify(db));
    return db;
  }
  const db = loadDb();
  setTimeout(() => { try { applyAutoExpiry(); } catch (e) { /* ignore */ } }, 0);
  function save() { localStorage.setItem(STORE_KEY, JSON.stringify(db)); }
  /* Another tab saved (for example Master Data opened from a department form): take its data so open forms and
   * later saves see the new records and do not overwrite them. Pages may listen for 'orbit:dbsync' to redraw. */
  window.addEventListener('storage', (e) => {
    if (e.key !== STORE_KEY || !e.newValue) return;
    /* Update records in place (matched by id) so objects already held by this page, such as the user on an open
     * activation-link form, stay part of the data; replacing them would make this page's next save lose its change. */
    try {
      const n = JSON.parse(e.newValue);
      Object.keys(n).forEach(k => {
        const cur = db[k], nv = n[k];
        if (Array.isArray(cur) && Array.isArray(nv) && nv.every(x => x && typeof x === 'object' && x.id)) {
          const byId = new Map(cur.filter(x => x && typeof x === 'object' && x.id).map(x => [x.id, x]));
          db[k] = nv.map(x => { const o = byId.get(x.id); if (!o) return x; Object.keys(o).forEach(p => { if (!(p in x)) delete o[p]; }); return Object.assign(o, x); });
        } else db[k] = nv;
      });
      document.dispatchEvent(new CustomEvent('orbit:dbsync'));
    } catch (x) { /* ignore */ }
  });
  /* Name catalogues (spoken languages, profile services, classifications): seed entries are plain names, edited ones { name, status }. */
  function catalog(key) { return (db[key] || []).map(x => typeof x === 'string' ? { name: x, status: 'Active' } : x); }

  /* ---------- Branding: colours, corners, logo (Administration > App Settings) ---------- */
  const THEMES = {
    navy: { name: 'Tibbi Orbit', primary: '#1F3566', light: '#346EBA', hover: '#18294F', rail: '#16264A', rail2: '#1F3566', railInk: '#B7C3D9', sel: '#E6F4F5', accent: '#33817F', soft: '#62C6CA' },
    teal: { name: 'Clinical Teal', primary: '#0F5E63', light: '#17828A', hover: '#0C4F53', rail: '#0A3B3F', rail2: '#0E4A4F', railInk: '#9FCFD2', sel: '#E3F4F4' },
    indigo: { name: 'Royal Indigo', primary: '#3730A3', light: '#4F46E5', hover: '#312E81', rail: '#1E1B4B', rail2: '#272465', railInk: '#B4B2E6', sel: '#EEF0FF' },
    emerald: { name: 'Care Green', primary: '#116149', light: '#16805F', hover: '#0D4F3B', rail: '#0B3B2D', rail2: '#0F4A39', railInk: '#A3D3C1', sel: '#E4F5EE' },
    maroon: { name: 'Desert Maroon', primary: '#7A1F3D', light: '#9E2A52', hover: '#651933', rail: '#3D0F1F', rail2: '#4D1428', railInk: '#DDB0BF', sel: '#FBEAF0' },
    graphite: { name: 'Graphite', primary: '#1F2937', light: '#374151', hover: '#111827', rail: '#111827', rail2: '#1F2937', railInk: '#A5AFBE', sel: '#EEF1F5' },
  };
  const RADII = { sharp: ['8px', '6px', '6px'], default: ['14px', '10px', '10px'], rounded: ['20px', '12px', '12px'] };
  const hexMix = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  /* Colours for a theme setting: a preset, or a custom primary and sidebar colour. */
  function themeColours(t) {
    t = t || {};
    if (t.preset === 'custom' && /^#[0-9a-f]{6}$/i.test(t.primary || '') && /^#[0-9a-f]{6}$/i.test(t.rail || '')) {
      return { primary: t.primary, light: hexMix(t.primary, '#ffffff', 0.22), hover: hexMix(t.primary, '#000000', 0.15), rail: t.rail, rail2: hexMix(t.rail, '#ffffff', 0.07), railInk: hexMix(t.rail, '#ffffff', 0.62), sel: hexMix(t.primary, '#ffffff', 0.9) };
    }
    return THEMES[t.preset] || THEMES.navy;
  }
  function applyBrand(t) {
    t = t || activeTheme();
    const st = document.documentElement.style, c = themeColours(t), r = RADII[t.radius] || RADII.default;
    st.setProperty('--r-card', r[0]); st.setProperty('--r-ctl', r[1]); st.setProperty('--r-btn', r[2]);
    const vars = { '--primary': c.primary, '--primary-light': c.light, '--primary-hover': c.hover, '--btn-start': c.primary, '--btn-end': c.primary, '--sel': c.sel, '--sel-ink': c.primary, '--rail': c.rail, '--rail-2': c.rail2, '--rail-ink': c.railInk, '--focus': c.light + '38', '--theme-accent': c.accent || c.light, '--theme-soft': c.soft || hexMix(c.light, '#ffffff', 0.35) };
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    Object.entries(vars).forEach(([k, v]) => {
      if (!dark) st.setProperty(k, v);
      else if (/^--theme-/.test(k)) st.setProperty(k, v);   // accents follow the theme in dark mode too
      else if (/rail/.test(k)) st.setProperty(k, k === '--rail-ink' ? v : hexMix(v, '#000000', 0.45));   // dark mode keeps its own palette, only the sidebar follows the brand
      else st.removeProperty(k);
    });
  }
  /* Logo and product name shown in the sidebar, login and print headers. */
  const brandLogo = () => activeTheme().logo || R('assets/brand/orbit-symbol.png');
  const brandLogoFull = () => activeTheme().logo || R('assets/brand/orbit-symbol.png');
  const brandLogoDark = () => activeTheme().logo || R('assets/brand/orbit-symbol-dark.png');
  const brandName = () => activeTheme().name || 'Tibbi Orbit';

  /* ---------- Hospital settings (Administration > System > Hospital Settings) ----------
   * Each hospital (company) shapes the system without code: branding, its own labels, which built-in features
   * are on, form fields (rename, hide, require, add its own), print formats and plugins. Stored per company in
   * db.hospitalSettings[companyId]; catalogues come from the code (window.SEED). */
  const HS_DEF = () => ({ theme: null, labels: {}, forms: {}, featuresOff: [], formats: null, plugins: [] });
  function ctxCompany() { try { const x = session(); return (x && x.ctx && x.ctx.companyId) || null; } catch (e) { return null; } }
  function hs(coId, create) {
    coId = coId || ctxCompany();
    if (!coId) return HS_DEF();
    db.hospitalSettings = db.hospitalSettings || {};
    let h = db.hospitalSettings[coId];
    if (!h && create) h = db.hospitalSettings[coId] = HS_DEF();
    return h ? Object.assign(HS_DEF(), h) : HS_DEF();
  }
  /* The hospital's own theme when it has one, else the system theme (also used on the sign-in page). */
  function activeTheme() { const h = hs(); return (h.theme && h.theme.preset) ? h.theme : ((db.appSettings || {}).theme || {}); }
  /* Features: a module id or a screen id that the hospital has turned off. Some Administration screens cannot be turned off. */
  const CORE_ON = ['admin', 'admin.system.settings', 'admin.org.company', 'admin.security.roles', 'admin.security.users', 'admin.security.mapping', 'admin.reports.audit'];
  function featureOff(id) { if (id === 'admin.system.settings') return !settingsVisible(); if (!id || CORE_ON.includes(id)) return false; const off = hs().featuresOff || []; return off.includes(id) || off.includes(String(id).split('.')[0]); }
  /* Hospital Settings is hidden until the system provider allows it for the hospital (set-up console > Manage hospitals).
   * The allowed sections are kept per company in db.platformGrants[companyId].settings. System administrators always see it. */
  const HS_SECTIONS = [['brand', 'Branding'], ['labels', 'Labels'], ['forms', 'Forms and fields'], ['features', 'Features'], ['formats', 'Print formats'], ['plugins', 'Plugins']];
  /* Every hospital gets all sections by default. Only a limit set later in Manage hospitals (limited: true) narrows it. */
  function settingsAllowed(coId) { coId = coId || ctxCompany(); const gr = (db.platformGrants || {})[coId] || {}, g = gr.settings; return gr.limited && Array.isArray(g) ? g.filter(k => HS_SECTIONS.some(x => x[0] === k)) : HS_SECTIONS.map(x => x[0]); }
  /* Settings sections, each its own screen under Settings in the menu. Language and Maintenance are for system administrators. */
  const SETTINGS_TABS = [['brand', 'Branding', 'palette'], ['labels', 'Labels', 'tag'], ['forms', 'Forms and fields', 'list-checks'], ['features', 'Features', 'toggle-right'],
    ['formats', 'Print formats', 'printer'], ['plugins', 'Plugins', 'puzzle'], ['signin', 'Sign-in page', 'log-in'], ['lang', 'Language', 'languages'], ['maint', 'Maintenance', 'construction']];
  /* Features is hidden for now: the modules it turns on and off come in later phases. Saved choices are kept. */
  /* Also hidden for now (client decision, FRD 1.4 phase 1): Forms and fields (form builder), Print formats, Plugins, Sign-in page designer, Maintenance. Nothing is removed: the screens, saved settings and code stay, and a hospital's saved choices keep working. */
  const SETTINGS_HIDDEN = ['features', 'forms', 'formats', 'plugins', 'signin', 'maint'];
  function settingsTabsFor(coId) { return SETTINGS_TABS.filter(t => !SETTINGS_HIDDEN.includes(t[0])).filter(t => t[0] === 'signin' ? isSystemAdmin() || can('admin.system.settings', 'edit')   /* the hospital's own admin designs it too */ : ['lang', 'maint'].includes(t[0]) ? isSystemAdmin() : (isSystemAdmin() || settingsAllowed(coId).includes(t[0]))); }
  function isSystemAdmin() { try { return scopeFor('admin.system.settings', 'view').all; } catch (e) { return false; } }
  function settingsVisible() { return isSystemAdmin() || settingsAllowed().length > 0; }
  /* Plugins switched on for this hospital, with their catalogue entry. */
  function pluginsOn(coId) {
    const cat = (window.SEED && window.SEED.pluginCatalog) || [], mine = (hs(coId).plugins || []);
    return mine.filter(p => p.enabled).map(p => Object.assign({}, cat.find(c => c.id === p.id) || p.manifest || {}, { inst: p })).filter(p => p.id);
  }
  /* A form the hospital made itself (Hospital Settings > Forms and fields > New form): no standard fields, not on a screen yet. */
  const ownForm = (key, x) => ({ key, name: x.own.name, icon: 'file-text', fields: [], own: true });
  function formList(coId) { const F = (hs(coId) || {}).forms || {}; return ((window.SEED && window.SEED.formCatalog) || []).concat(Object.keys(F).filter(k => F[k] && F[k].own).map(k => ownForm(k, F[k]))); }
  function formCat(key) { const std = ((window.SEED && window.SEED.formCatalog) || []).find(f => f.key === key); if (std) return std; try { return formList().find(f => f.key === key) || null; } catch (e) { return null; } }
  /* Field settings for a form: { cat, fields: {id: {label, labelAr, hidden, req}}, custom: [...] } with plugin fields added. */
  function formCfg(key, coId) {
    const c = (hs(coId).forms || {})[key] || {};
    const fromPlugins = [];
    pluginsOn(coId).forEach(p => ((p.fields || {})[key] || []).forEach(f => fromPlugins.push(Object.assign({ on: true }, f, { plugin: p.name }))));
    return { cat: formCat(key), fields: c.fields || {}, custom: (c.custom || []).filter(f => f.on !== false).map(f => Object.assign({}, f, { form: key })).concat(fromPlugins) };
  }
  const CX_TYPES = { text: 'Text', textarea: 'Long text', number: 'Number', date: 'Date', select: 'Dropdown list', yesno: 'Yes or no', email: 'Email', phone: 'Phone' };
  function customInput(f, v, idp) {
    const id = (idp || 'cx_') + f.key, lab = esc(f.label) + (f.plugin ? ` <span class="badge b-info" style="font-size:11px">${esc(f.plugin)}</span>` : '');
    const hint = f.help ? esc(f.help) : '';
    if (f.type === 'yesno') return `<div class="field"><label>${lab}</label><label class="check"><input type="checkbox" id="${id}" ${v ? 'checked' : ''}> <span>Yes</span></label>${hint ? `<div class="hint">${hint}</div>` : ''}<div class="err hidden" data-err="${id}"></div></div>`;
    if (f.type === 'select') { const opts = (f.options || []).slice(); if (v && !opts.includes(v)) opts.push(v);
      return field({ id, label: lab, req: f.req, type: 'select', value: v || '', options: opts.map(o => [o, o]), hint, add: f.plugin ? '' : 'cx:' + (f.form || '') + ':' + f.key }); }
    if (f.type === 'textarea') return field({ id, label: lab, req: f.req, type: 'textarea', value: v || '', full: true, hint });
    return field({ id, label: lab, req: f.req, type: f.type === 'phone' ? 'tel' : (['number', 'date', 'email'].includes(f.type) ? f.type : 'text'), value: v == null ? '' : v, hint });
  }
  function readCustom(el, f, idp) { const i = $('#' + (idp || 'cx_') + f.key, el); if (!i) return undefined; return f.type === 'yesno' ? i.checked : i.value.trim(); }
  function checkCustom(f, v) {
    if (f.type === 'yesno') return '';
    if (f.req && (v === '' || v == null)) return `${f.label} is required.`;
    if (v && f.type === 'number' && !isFinite(Number(v))) return `${f.label} must be a number.`;
    if (v && f.type === 'email' && !EMAIL_RE.test(v)) return `${f.label}: enter a valid email address.`;
    return '';
  }
  /* ---------- Dynamic lists and fields ----------
   * A dropdown with data-addable="<kind>" offers "+ Add" at the end of its list (combo.js). The new value is kept in
   * the shared data, so every user is offered it from then on:
   *   list:<name>          a list such as warehouse types or site types (db.customLists)
   *   cx:<form>:<field>    a choice of one of the hospital's own fields (Hospital Settings > Forms and fields)
   *   geo-state, geo-city  states and cities (geo.js) */
  const addKinds = {};
  /* Values added to a list can be deactivated in Master Data (db.customListsOff[name]); they are then not offered. */
  const listOff = (name, x) => ((((db.customListsOff || {})[name]) || []).some(y => String(y).toLowerCase() === String(x).toLowerCase()));
  function listOf(name, base) {
    const all = (base || []).slice();
    (((db.customLists || {})[name]) || []).forEach(x => { if (!listOff(name, x) && !all.some(y => String(y).toLowerCase() === String(x).toLowerCase())) all.push(x); });
    return all;
  }
  addKinds.list = (sel, text, name) => {
    /* Shared lists are Master Data: only people who may add Master Data add to them (no session: the set-up wizard). */
    if (session() && !mdCan()) { toast('You cannot add to this list.', 'err'); return ''; }
    if (listOff(name, text)) { toast(`${text} is inactive. Activate it in Master Data.`, 'err'); return ''; }
    const have = listOf(name, Array.from(sel.options).map(o => o.value).filter(Boolean)).find(x => String(x).toLowerCase() === text.toLowerCase()); if (have) return have;
    db.customLists = db.customLists || {}; (db.customLists[name] = db.customLists[name] || []).push(text); save();
    if (session()) audit('List value added', 'List', { id: name, label: name }, [['Value', '', text]], { source: 'Master data feed', reason: 'Added from a form' });
    return text;
  };
  addKinds.list.can = () => !session() || mdCan();
  /* The stored settings object of a hospital (hs() returns a merged copy). */
  function hsRaw(coId) { db.hospitalSettings = db.hospitalSettings || {}; return db.hospitalSettings[coId] = db.hospitalSettings[coId] || HS_DEF(); }
  function formStore(coId, form) { const H = hsRaw(coId); H.forms = H.forms || {}; const F = H.forms[form] = H.forms[form] || { fields: {}, custom: [] }; F.fields = F.fields || {}; F.custom = F.custom || []; return F; }
  addKinds.cx = (sel, text, rest) => {
    const [form, key] = rest.split(':'); const coId = ctxCompany(); if (!coId || !form) return '';
    const F = formStore(coId, form);
    const f = (F.custom || []).find(x => x.key === key); if (!f) return '';
    const have = (f.options || []).find(x => x.toLowerCase() === text.toLowerCase()); if (have) return have;
    (f.options = f.options || []).push(text); save();
    audit('Hospital settings changed', 'Hospital settings', { id: coId, label: (L.company(coId) || {}).code || coId }, [['Form ' + ((formCat(form) || {}).name || form), '', `Choice "${text}" added to ${f.label}`]], { reason: 'Added from a form' });
    return text;
  };
  /* Master Data catalogues and records, added straight from the dropdown that reads them.
     cat:<db key>             hospital-wide list (classifications, care settings, languages, profile services)
     clinic:<companyId>       a clinic or specialty of the company; its code is made from the name
     account:<companyId>:<Revenue|Expense>   a posting account of the company; the next free number is its code
     Only people who may add Master Data see "+ Add" on these lists (addKinds.<kind>.can). */
  const MD_OPT = 'admin.masters.feed';
  /* Standard organization types (onboarding, Hospital details step). Types added later live in db.customLists.orgTypes (Master Data). */
  const ORG_TYPES_STD = ['Hospital', 'Hospital group', 'Medical centre', 'Polyclinic', 'Clinic', 'Diagnostic and specialized centre', 'Long-term and post-acute care'];
  const mdCan = coId => { try { return can(MD_OPT, 'add') && (!coId || scopeFor(MD_OPT, 'add').company(coId)); } catch (e) { return false; } };
  const CAT_ONE = { classifications: 'Classification', deptSettings: 'Care setting', languages: 'Spoken language', profileServices: 'Profile service' };
  addKinds.cat = (sel, text, key) => {
    if (!mdCan()) { toast('You cannot add to this list.', 'err'); return ''; }
    db[key] = db[key] || [];
    const have = catalog(key).find(x => x.name.toLowerCase() === text.toLowerCase());
    if (have) { if (have.status !== 'Active') { toast(`${have.name} is inactive. Activate it in Master Data.`, 'err'); return ''; } return { value: have.code || have.name, label: have.name }; }
    const rec = key === 'deptSettings' ? { code: text, name: text, status: 'Active', added: true } : { name: text, status: 'Active', added: true };
    db[key].push(rec); save();
    const one = CAT_ONE[key] || 'List value';
    audit(one + ' added', one, { id: 'cat:' + key + ':' + text, label: text }, [['Name', '', text], ['Status', '', 'Active']], { source: 'Master data feed', reason: 'Added from a form' });
    toast(`${text} added to ${(CAT_ONE[key] || 'the list').toLowerCase()}s`);
    return { value: rec.code || rec.name, label: text };
  };
  addKinds.cat.can = () => mdCan();
  const freeCode = (name, list) => suggestCode(name, list.map(x => x.code), { max: 20 });
  addKinds.clinic = (sel, text, coId) => {
    if (!coId || !mdCan(coId)) { toast('You cannot add clinics for this company.', 'err'); return ''; }
    const mine = db.clinics.filter(c => c.companyId === coId);
    const have = mine.find(c => c.name.toLowerCase() === text.toLowerCase());
    if (have) return have.status === 'Active' ? { value: have.id, label: have.code + ' · ' + have.name } : (toast(`${have.name} is inactive. Activate it in Master Data.`, 'err'), '');
    const rec = stampNew({ id: uid('cl'), companyId: coId, code: freeCode(text, mine) || 'CL' + (mine.length + 1), name: text, status: 'Active' });
    db.clinics.push(rec); save();
    audit('Clinic added', 'Clinic', { id: rec.id, label: rec.code + ' ' + rec.name }, [['Company', '', (L.company(coId) || {}).code], ['Code', '', rec.code], ['Name', '', rec.name], ['Status', '', 'Active']], { source: 'Master data feed', reason: 'Added from a form' });
    toast(`Clinic ${rec.code} added`);
    return { value: rec.id, label: rec.code + ' · ' + rec.name };
  };
  addKinds.clinic.can = coId => !!coId && mdCan(coId);
  addKinds.account = (sel, text, rest) => {
    const [coId, kind] = rest.split(':');
    if (!coId || !mdCan(coId)) { toast('You cannot add accounts for this company.', 'err'); return ''; }
    const mine = db.accounts.filter(a => a.companyId === coId);
    const have = mine.find(a => a.kind === kind && a.name.toLowerCase() === text.toLowerCase());
    if (have) return have.posting && have.status === 'Active' ? { value: have.id, label: have.code + ' · ' + have.name } : (toast(`${have.name} cannot take postings. Check it in Master Data.`, 'err'), '');
    const nums = mine.filter(a => a.kind === kind && /^\d+$/.test(a.code)).map(a => Number(a.code));
    let code = nums.length ? String(Math.max(...nums) + 10) : (kind === 'Revenue' ? '4100' : '5100');
    while (mine.some(a => a.code === code)) code = String(Number(code) + 1);
    const rec = stampNew({ id: uid('ac'), companyId: coId, code, name: text, kind, posting: true, status: 'Active' });
    db.accounts.push(rec); save();
    audit('Account added', 'Account', { id: rec.id, label: rec.code + ' ' + rec.name }, [['Company', '', (L.company(coId) || {}).code], ['Code', '', rec.code], ['Name', '', rec.name], ['Kind', '', kind], ['Account type', '', 'Posting'], ['Status', '', 'Active']], { source: 'Master data feed', reason: 'Added from a form' });
    toast(`Account ${rec.code} added`);
    return { value: rec.id, label: rec.code + ' · ' + rec.name };
  };
  addKinds.account.can = rest => mdCan(String(rest || '').split(':')[0]);
  /* Removing a value that was added from a dropdown (the x beside it in the list): addKinds.<kind>.removable(value, arg)
     says whether it may go, addKinds.<kind>.remove(value, arg) takes it out. Standard values never show the x. Shared
     lists and catalogues are deactivated rather than deleted, so records that already use the value keep it; Master
     Data can activate it again. Clinics and accounts are records of their own and are managed in Master Data. */
  const lc = x => String(x || '').trim().toLowerCase();
  addKinds.list.removable = (v, name) => (!session() || mdCan()) && ((((db.customLists || {})[name]) || []).some(x => lc(x) === lc(v))) && !listOff(name, v);
  addKinds.list.remove = (v, name) => {
    db.customListsOff = db.customListsOff || {}; (db.customListsOff[name] = db.customListsOff[name] || []).push(v); save();
    if (session()) audit('List value deactivated', 'List', { id: name, label: name }, [['Value', v, '']], { source: 'Master data feed', reason: 'Removed from a form' });
    return true;
  };
  addKinds.cat.removable = (v, key) => mdCan() && (db[key] || []).some(x => x.added && x.status === 'Active' && (lc(x.code) === lc(v) || lc(x.name) === lc(v)));
  addKinds.cat.remove = (v, key) => {
    const rec = (db[key] || []).find(x => x.added && (lc(x.code) === lc(v) || lc(x.name) === lc(v))); if (!rec) return false;
    rec.status = 'Inactive'; save();
    const one = CAT_ONE[key] || 'List value';
    audit(one + ' deactivated', one, { id: 'cat:' + key + ':' + rec.name, label: rec.name }, [['Status', 'Active', 'Inactive']], { source: 'Master data feed', reason: 'Removed from a form' });
    return true;
  };
  addKinds.cx.removable = (v, rest) => { const [form, key] = String(rest || '').split(':'), coId = ctxCompany(); if (!coId || !form || !can('admin.system.settings', 'edit')) return false;
    const f = (formStore(coId, form).custom || []).find(x => x.key === key); return !!f && (f.options || []).some(x => lc(x) === lc(v)); };
  addKinds.cx.remove = (v, rest) => {
    const [form, key] = rest.split(':'), coId = ctxCompany(); const f = (formStore(coId, form).custom || []).find(x => x.key === key); if (!f) return false;
    f.options = (f.options || []).filter(x => lc(x) !== lc(v)); save();
    audit('Hospital settings changed', 'Hospital settings', { id: coId, label: (L.company(coId) || {}).code || coId }, [['Form ' + ((formCat(form) || {}).name || form), '', `Choice "${v}" removed from ${f.label}`]], { reason: 'Removed from a form' });
    return true;
  };
  /* May this dropdown offer the x beside value v? */
  function removeFn(sel) { const kind = (sel && sel.dataset.addable) || '', i = kind.indexOf(':'), fn = addKinds[i < 0 ? kind : kind.slice(0, i)]; return { fn, arg: i < 0 ? '' : kind.slice(i + 1) }; }
  function canRemoveOpt(sel, v) { if (!v) return false; const { fn, arg } = removeFn(sel); try { return !!(fn && fn.removable && fn.remove && fn.removable(v, arg, sel)); } catch (e) { return false; } }
  /* Takes value v out of the dropdown's shared list and out of this dropdown (the dropdown asks first, in the row).
     Returns null when it could not be removed, else { wasSelected, after }: when the removed value was the chosen one,
     after() tells the form once the list closes, so the open list is not redrawn under the user. */
  function removeOption(sel, v, label) {
    const { fn, arg } = removeFn(sel); const name = label || v;
    if (!fn || !fn.remove || !fn.remove(v, arg, sel)) { toast(`${name} could not be removed.`, 'err'); return null; }
    const o = Array.from(sel.options).find(x => x.value === v), was = sel.value === v;
    if (o) o.remove();
    if (was) sel.value = '';
    toast(`${name} removed`);
    return { wasSelected: was, after: () => { sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); } };
  }
  /* May this dropdown offer "+ Add"? */
  function canAddTo(sel) {
    const kind = (sel && sel.dataset.addable) || ''; if (!kind) return false;
    const i = kind.indexOf(':'), fn = addKinds[i < 0 ? kind : kind.slice(0, i)];
    return !!fn && (!fn.can || !!fn.can(i < 0 ? '' : kind.slice(i + 1)));
  }
  /* Adds text to a dropdown's list and selects it. Returns the value, or '' when it cannot be added. */
  function addOption(sel, text) {
    text = String(text || '').replace(/\s+/g, ' ').trim(); if (!text) return '';
    if (text.length > 80) { toast('Use up to 80 characters.', 'err'); return ''; }
    const kind = sel.dataset.addable || '', i = kind.indexOf(':');
    const fn = addKinds[i < 0 ? kind : kind.slice(0, i)]; if (!fn) return '';
    const r = fn(sel, text, i < 0 ? '' : kind.slice(i + 1)); if (!r) return '';
    const v = typeof r === 'object' ? r.value : r, lab = typeof r === 'object' ? r.label : r;
    let o = Array.from(sel.options).find(x => x.value === v);
    if (!o) { o = document.createElement('option'); o.value = v; o.textContent = lab; sel.appendChild(o); }
    o.disabled = false;
    sel.value = v; sel.dataset.added = v;
    sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true }));
    delete sel.dataset.added;
    return v;
  }
  /* One-field text prompt in the standard dialog: promptText({ title, label, onOk(text) }). */
  function promptText(o) {
    let val = o.value || '';
    return confirm({ tone: 'primary', icon: o.icon || 'plus', title: o.title, body: o.body || '', confirm: o.confirm || 'Add',
      extra: `<div class="field" style="margin-top:12px"><label for="ptx">${esc(o.label || 'Name')}<span class="req">*</span></label><input class="input" id="ptx" maxlength="${o.max || 80}" value="${esc(val)}" autocomplete="off"></div>`,
      onMount: (m) => { const inp = $('#ptx', m), ok = $('[data-ok]', m); const upd = () => { val = inp.value; ok.disabled = !val.trim(); }; upd();
        inp.addEventListener('input', upd); inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (val.trim()) ok.click(); } }); setTimeout(() => inp.focus(), 30); },
      onConfirm: () => o.onOk(val.trim()) });
  }
  /* Who may add a field to a form from the form itself: the same people who change Forms and fields in Hospital Settings. */
  const FORM_BUILDER_ON = false;   // phase 2: the form builder and per-form 'Add field' / 'Arrange form' buttons stay hidden
  function canDesignForms(coId) { coId = coId || ctxCompany(); try { return FORM_BUILDER_ON && !!coId && can('admin.system.settings', 'edit') && (isSystemAdmin() || settingsAllowed(coId).includes('forms')); } catch (e) { return false; } }
  /* Add a field to a form for every record of this hospital (kept in Hospital Settings > Forms and fields). */
  /* o.store(field): keep the field somewhere else (for example the onboarding draft) instead of Hospital Settings; o.taken: names in use. */
  function addFieldDialog(form, onAdd, coId, o) {
    o = o || {};
    coId = coId || ctxCompany();
    const cat = o.cat || formCat(form) || { name: form };
    let st = { label: '', type: 'text', req: false, opts: '' };
    const H0 = hs(coId), taken = (o.taken || (((H0.forms || {})[form] || {}).custom || []).map(x => x.label)).map(x => String(x).toLowerCase()).concat(((cat.fields || [])).map(x => String(x[1]).toLowerCase()));
    confirm({ tone: 'primary', icon: 'list-plus', title: 'Add a field to the ' + cat.name + ' form', wide: true, confirm: 'Add field',
      body: o.body || 'The field is added for every ' + cat.name.toLowerCase() + ' record of this hospital. Change or remove it later in Settings &gt; Forms and fields.',
      extra: `<div class="form-grid c2" style="margin-top:14px">
        <div class="field"><label for="afL">Field name<span class="req">*</span></label><input class="input" id="afL" maxlength="60" placeholder="For example: Blood group" autocomplete="off"><div class="err hidden" data-err="afL"></div></div>
        <div class="field"><label for="afT">Type<span class="req">*</span></label><select class="input" id="afT">${Object.entries(CX_TYPES).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></div>
        <div class="field full hidden" id="afOW"><label for="afO">Choices<span class="req">*</span></label><textarea class="input" id="afO" rows="4" placeholder="One choice per line"></textarea><div class="hint">At least two. Staff can add more choices later with + Add in the list.</div></div>
        <div class="field full"><label class="check"><input type="checkbox" id="afR"> <span>Required</span></label></div></div>`,
      onMount: (m) => {
        const ok = $('[data-ok]', m), L1 = $('#afL', m), T1 = $('#afT', m), O1 = $('#afO', m), R1 = $('#afR', m), er = $('[data-err="afL"]', m);
        const upd = () => { st = { label: L1.value.replace(/\s+/g, ' ').trim(), type: T1.value, req: R1.checked, opts: O1.value };
          $('#afOW', m).classList.toggle('hidden', st.type !== 'select');
          const dup = st.label && taken.includes(st.label.toLowerCase());
          er.textContent = dup ? 'This form already has a field with this name.' : ''; er.classList.toggle('hidden', !dup);
          const nOpt = st.opts.split('\n').map(x => x.trim()).filter(Boolean).length;
          ok.disabled = !st.label || dup || (st.type === 'select' && nOpt < 2); };
        [L1, T1, O1, R1].forEach(x => { x.addEventListener('input', upd); x.addEventListener('change', upd); }); upd(); setTimeout(() => L1.focus(), 30);
      },
      onConfirm: () => {
        const key = 'x_' + st.label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) + '_' + Math.random().toString(36).slice(2, 5);
        const f = { key, label: st.label, labelAr: '', type: st.type, req: st.req, options: st.type === 'select' ? Array.from(new Set(st.opts.split('\n').map(x => x.trim()).filter(Boolean))) : undefined, help: '', on: true };
        if (o.store) { o.store(f); onAdd && onAdd(f); return; }
        formStore(coId, form).custom.push(f); save();
        audit('Hospital settings changed', 'Hospital settings', { id: coId, label: (L.company(coId) || {}).code || coId }, [['Form ' + cat.name, '', `Field "${f.label}" added (${CX_TYPES[f.type]}${f.req ? ', required' : ''})`]], { reason: 'Added from the ' + cat.name + ' form' });
        onAdd && onAdd(f);
      } });
  }
  /* ---------- The form as code (Form builder > Custom HTML) ----------
   * The code follows Arrange until the hospital changes it. From then the code is the form: Preview and the screen show
   * it, and only it. Each control is tied to its field by name, so records save as before (the screen's own controls
   * stay underneath and keep doing the work). The code runs in a frame sandboxed without allow-same-origin: it cannot
   * reach this page, its records or the sign-in; only the values of this form's fields pass between them. */
  const FRAME_SANDBOX = 'allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox';
  const isPage = h => /<(!doctype|html|head|body)[\s>\/]/i.test(h);   // a whole page keeps its own look; a snippet takes the system's
  /* What a field carries besides its box: two boxes in one field, a list of chosen items, a button. */
  const FORM_EXTRA = {
    department: { fA: { parts: [['fA', 'Flag A'], ['fB', 'Flag B']] }, fHod: { press: ['hrHod', 'Use HR value'] }, clAdd: { chips: true } },
    warehouse: { fA: { parts: [['fA', 'Flag A'], ['fB', 'Flag B']] } },
  };
  /* Parts of a screen that work only on the screen (upload, the required-contact boxes, social links). The builder's
   * Preview draws them, so everything Arrange lists is there. By form, then by the builder's section. */
  const tx = s => esc(window.I18N && I18N.t ? I18N.t(s) : s);
  const uploadBox = () => `<div class="fx-up"><span class="fx-thumb">${icon('image')}</span><div class="small muted">${tx('PNG or JPEG, up to 300 KB.')}<div class="row"><button type="button" class="btn sm">${icon('image')} ${tx('Choose file')}</button></div></div></div>`;
  function formSystem(key) {
    const links = `      <div class="full small muted">${tx('No links yet. Social links are optional.')}</div>\n      <div class="full"><button type="button" class="btn sm">${icon('plus')} ${tx('Add link')}</button></div>`;
    const required = `      <div class="field full"><div class="row wrap">${['Contact number', 'Email', 'Website', 'Address'].map(t => `<label class="check"><input type="checkbox"> ${tx(t)}</label>`).join('')}</div><div class="hint">${tx('Applies to this company and all its branches. Code and name are always required.')}</div></div>`;
    return ({ company: { s2: required, s4: links }, branch: { s4: links } })[key] || {};
  }
  /* The code of one field. f: { key, type, label, req, full, help, options: [[value, text]], parts, press, chips, box } */
  function fieldCode(f) {
    const k = esc(f.key), pad = '\n      ';
    if (f.type === 'file') return f.box ? `    <div class="field${f.full ? ' full' : ''}" data-field="${k}">${pad}<label><span data-label="${k}">${esc(f.label)}</span></label>${pad}${f.box}\n    </div>`
      : `    <!-- ${esc(f.label)}: the system's own upload box shows under this code -->`;
    const boxes = list => list.map(([name, text, value]) => `${pad}  <label class="check"><input type="checkbox" name="${esc(name)}"${value == null ? '' : ` value="${esc(value)}"`}> ${esc(text)}</label>`).join('');
    const opts = (f.options || []).map(o => `${pad}  <option value="${esc(o[0])}">${esc(o[1])}</option>`).join('');
    const ctl = f.parts ? `<div class="row wrap">${boxes(f.parts)}${pad}</div>`
      : f.type === 'checks' ? `<div class="row wrap" data-options="${k}">${boxes((f.options || []).map(o => [f.key, o[1], o[0]]))}${pad}</div>`
      : f.type === 'select' && f.press ? `<div class="row">${pad}  <select class="input grow" id="${k}" name="${k}">${pad}    <option value="">${tx('Select')}</option>${opts}${pad}  </select>${pad}  <button type="button" class="btn sm" data-press="${esc(f.press[0])}">${esc(f.press[1])}</button>${pad}</div>`
      : f.type === 'select' ? `<select class="input" id="${k}" name="${k}">${pad}  <option value="">${tx('Select')}</option>${opts}${pad}</select>`
      : f.type === 'textarea' ? `<textarea class="input" id="${k}" name="${k}" rows="3"></textarea>`
      : f.type === 'yesno' ? `<label class="check"><input type="checkbox" id="${k}" name="${k}"> ${tx('Yes')}</label>`
      : `<input class="input" id="${k}" name="${k}" type="${f.type === 'phone' ? 'tel' : ['number', 'date', 'email', 'tel', 'url'].includes(f.type) ? f.type : 'text'}">`;
    const more = [f.chips ? `<div class="chips" data-chips="${k}"></div>` : '', f.help ? `<div class="hint">${esc(f.help)}</div>` : ''].filter(Boolean).map(x => pad + x).join('');
    return `    <div class="field${f.full ? ' full' : ''}" data-field="${k}">${pad}<label for="${k}"><span data-label="${k}">${esc(f.label)}</span> <span class="req" data-req="${k}">${f.req ? '*' : ''}</span></label>${pad}${ctl}${more}\n    </div>`;
  }
  /* The whole form as code. sections: [{ key, title, items: [field], extra }]; several sections are steps, as on the screen. */
  function formPage(sections) {
    const secs = sections.filter(s => s.items.length || s.extra); if (!secs.length) return '';
    const top = secs[0].key === 'top' ? secs.shift() : null;
    const grid = (s, attrs) => `  <div class="form-grid c2" data-section="${esc(s.key)}"${attrs}>\n${s.items.map(fieldCode).concat(s.extra || []).join('\n')}\n  </div>`;
    const steps = secs.length > 1, out = [];
    if (top) out.push(grid(top, ''));
    if (steps) out.push(`  <div class="sec-tabs">\n${secs.map((s, i) => `    <button type="button"${i ? '' : ' class="on"'} data-step="${i + 1}"><span class="n">${i + 1}</span> <span data-title="${esc(s.key)}">${esc(s.title)}</span></button>`).join('\n')}\n  </div>`);
    else if (secs.length) out.push(`  <div class="section-t" data-title="${esc(secs[0].key)}">${esc(secs[0].title)}</div>`);
    secs.forEach((s, i) => out.push(grid(s, steps ? ` data-page="${i + 1}"${i ? ' hidden' : ''}` : '')));
    const script = steps ? `\n<script>\n  // Steps: one page at a time\n  document.querySelectorAll('[data-step]').forEach(function (tab) {\n    tab.addEventListener('click', function () {\n      document.querySelectorAll('[data-step]').forEach(function (t) { t.classList.toggle('on', t === tab); });\n      document.querySelectorAll('[data-page]').forEach(function (p) { p.hidden = p.getAttribute('data-page') !== tab.getAttribute('data-step'); });\n    });\n  });\n<\/script>\n` : '';
    return `<style>\n  /* Your styles. The system's form styles are already loaded. */\n</style>\n\n<div class="fx-form">\n${out.join('\n')}\n</div>\n${script}`;
  }
  /* Where the element marked attr="key" starts and ends in the code, its content included. */
  function codeBlock(code, attr, key) {
    const m = new RegExp(`<([a-z][a-z0-9-]*)\\b[^<>]*\\s${attr}\\s*=\\s*(["'])${key.replace(/[^\w-]/g, '\\$&')}\\2[^<>]*>`, 'i').exec(code); if (!m) return null;
    const walk = new RegExp(`<(/?)${m[1]}(?![\\w-])[^<>]*>`, 'gi'); walk.lastIndex = m.index + m[0].length;
    let depth = 1, x;
    while ((x = walk.exec(code))) { if (x[1]) { if (!--depth) return [m.index, x.index + x[0].length]; } else if (!/\/>$/.test(x[0])) depth++; }
    return null;
  }
  /* Keep changed code in step with the form's fields: a field removed since (known) goes, a new one is added.
   * The rest of the code is left exactly as written. fields: every field the form has now. */
  function syncCode(code, known, fields) {
    const now = new Set(fields.map(f => f.key)), was = new Set(known);
    const lineStart = at => { while (at > 0 && (code[at - 1] === ' ' || code[at - 1] === '\t')) at--; return at; };
    was.forEach(key => { if (now.has(key)) return; let r; while ((r = codeBlock(code, 'data-field', key))) { const a = lineStart(r[0]), b = code[r[1]] === '\n' && (!a || code[a - 1] === '\n') ? r[1] + 1 : r[1]; code = code.slice(0, a) + code.slice(b); } });
    fields.forEach(f => {
      if (was.has(f.key) || new RegExp(`\\b(name|data-field)\\s*=\\s*["']${f.key.replace(/[^\w-]/g, '\\$&')}["']`).test(code)) return;
      const secs = (code.match(/\bdata-section\s*=\s*(["'])[\w-]+\1/g) || []).map(s => s.split(/["']/)[1]);
      const sec = codeBlock(code, 'data-section', secs.includes(f.section) ? f.section : secs[secs.length - 1] || '?');
      let at = sec ? code.lastIndexOf('</', sec[1] - 1) : code.search(/<script|<\/body>/i);
      at = lineStart(at < 0 ? code.length : at);
      code = code.slice(0, at) + fieldCode(f) + '\n' + code.slice(at);
    });
    return code;
  }
  let frameNo = 0;
  /* Runs inside the frame: reports the content height, and keeps links and forms from replacing the frame's page. */
  function frameReport(id) {
    var last = -1, timer, acted = true;
    function send() {
      if (!window.innerWidth) return;   // not on screen yet (another step of the form)
      var d = document.documentElement, h = d.getBoundingClientRect().height;
      if (d.scrollHeight > d.clientHeight) h = Math.max(h, d.scrollHeight);
      h = Math.ceil(h);
      if (h !== last) { last = h; parent.postMessage({ fbFrame: id, h: h, acted: acted }, '*'); acted = false; }
    }
    function later() { clearTimeout(timer); timer = setTimeout(send, 60); }
    function changed() { acted = true; later(); }
    window.addEventListener('resize', later);
    ['click', 'input', 'change', 'toggle', 'transitionend', 'animationend'].forEach(function (t) { window.addEventListener(t, changed, true); });
    document.addEventListener('load', changed, true);
    new MutationObserver(changed).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
    document.addEventListener('DOMContentLoaded', function () { if (window.ResizeObserver) new ResizeObserver(later).observe(document.body); send(); });
    window.addEventListener('load', send);
    window.addEventListener('click', function (e) {
      var a = !e.defaultPrevented && e.target.closest && e.target.closest('a[href]'); if (!a) return;
      var href = a.getAttribute('href') || '';
      if (href.charAt(0) === '#') { e.preventDefault(); var t = href.length > 1 && document.getElementById(href.slice(1)); if (t) t.scrollIntoView(); }
      else if (!/^javascript:/i.test(href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    });
    window.addEventListener('submit', function (e) {
      if (e.defaultPrevented) return;
      if (/^https?:\/\//i.test(e.target.getAttribute('action') || '')) e.target.target = '_blank'; else e.preventDefault();
    });
  }
  /* Runs inside the frame: ties each control to its field by name. The page sends what each field holds; what the
   * person enters goes back. */
  function frameBridge(id) {
    var sent = '', errors = '';
    var all = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
    var by = function (attr, v) { return all('[' + attr + '="' + String(v).replace(/["\\]/g, '\\$&') + '"]'); };
    var post = function (o) { o.fbFrame = id; parent.postMessage(o, '*'); };
    var isCtl = function (t) { return t && t.name && t.matches && t.matches('input,select,textarea') && t.type !== 'password' && t.type !== 'file'; };
    function ready() {
      var names = {};
      all('input[name],select[name],textarea[name]').forEach(function (i) { if (isCtl(i)) names[i.name] = 1; });
      all('[data-options]').forEach(function (i) { names[i.getAttribute('data-options')] = 1; });
      var list = Object.keys(names), j = JSON.stringify(list);
      if (j !== sent) { post({ ready: true, names: list, first: !sent }); sent = j; }
    }
    document.addEventListener('DOMContentLoaded', function () { ready(); new MutationObserver(function () { setTimeout(ready, 30); }).observe(document.body, { childList: true, subtree: true }); });
    ['input', 'change'].forEach(function (ev) {
      document.addEventListener(ev, function (e) {
        var t = e.target; if (!isCtl(t)) return;
        post({ set: { name: t.name, value: t.value, checked: t.checked, values: by('name', t.name).filter(function (c) { return c.checked; }).map(function (c) { return c.value; }), ev: ev } });
      }, true);
    });
    document.addEventListener('click', function (e) {
      var x = e.target.closest && e.target.closest('[data-chip-x]');
      if (x) { e.preventDefault(); post({ set: { chip: x.closest('[data-chips]').getAttribute('data-chips'), i: +x.getAttribute('data-chip-x') } }); return; }
      var b = e.target.closest && e.target.closest('[data-press]');
      if (b) { e.preventDefault(); post({ set: { press: b.getAttribute('data-press') } }); }
    });
    function el(tag, props) { var n = document.createElement(tag); for (var k in props) n[k] = props[k]; return n; }
    function fill(s) {
      var n, k;
      for (n in s.groups || {}) by('data-options', n).forEach(function (box) {
        var g = s.groups[n], sig = JSON.stringify(g.map(function (o) { return [o[0], o[1]]; }));
        if (box.fbSig === sig) return; box.fbSig = sig; box.textContent = '';
        g.forEach(function (o) { var l = el('label', { className: 'check' }); l.appendChild(el('input', { type: 'checkbox', name: n, value: o[0] })); l.appendChild(document.createTextNode(' ' + o[1])); box.appendChild(l); });
      });
      for (n in s.groups || {}) { var on = {}; s.groups[n].forEach(function (o) { on[o[0]] = o; }); by('name', n).forEach(function (i) { var o = on[i.value]; if (o) { i.checked = !!o[2]; i.disabled = !!o[3]; } }); }
      for (n in s.controls || {}) {
        var c = s.controls[n], ctls = by('name', n).filter(isCtl);
        ctls.forEach(function (i) {
          if (c.o && i.tagName === 'SELECT') { var sig = JSON.stringify(c.o); if (i.fbSig !== sig) { i.fbSig = sig; i.textContent = ''; c.o.forEach(function (o) { var p = el('option', { value: o[0], textContent: o[1], disabled: !!o[2] }); i.appendChild(p); }); } }
          if (i.type === 'radio') { if (c.v != null) i.checked = i.value === c.v; }
          else if (i.type === 'checkbox') { if (c.c != null) i.checked = !!c.c; }
          else if (c.v != null && i.value !== c.v && i !== document.activeElement) i.value = c.v;
          if (c.m && i.tagName !== 'SELECT') i.maxLength = c.m;
          if (c.d != null) i.disabled = !!c.d;
          if (c.r != null && i.tagName !== 'SELECT') i.readOnly = !!c.r;
        });
        var box = by('data-field', n)[0] || (ctls[0] && ctls[0].parentNode);
        by('data-req', n).forEach(function (x) { var t = c.q ? '*' : ''; if (x.textContent !== t) x.textContent = t; });
        if (!box) continue;
        if (c.h != null && box.getAttribute('data-field') === n) box.hidden = !!c.h;
        if (c.e != null) {
          var er = box.querySelector(':scope > .fx-err');
          if (c.e) { if (!er) box.appendChild(er = el('div', { className: 'fx-err' })); if (er.textContent !== c.e) er.textContent = c.e; } else if (er) er.remove();
          ctls.forEach(function (i) { i.classList.toggle('bad', !!c.e); });
        }
      }
      for (n in s.labels || {}) by('data-label', n).forEach(function (x) { if (s.labels[n] && x.textContent !== s.labels[n]) x.textContent = s.labels[n]; });
      for (n in s.titles || {}) by('data-title', n).forEach(function (x) { if (s.titles[n] && x.textContent !== s.titles[n]) x.textContent = s.titles[n]; });
      for (n in s.hints || {}) by('data-field', n).forEach(function (box) {
        var h = box.querySelector(':scope > .hint'), t = s.hints[n];
        if (t) { if (!h) box.appendChild(h = el('div', { className: 'hint' })); if (h.textContent !== t) h.textContent = t; }
      });
      for (n in s.chips || {}) by('data-chips', n).forEach(function (box) {
        var sig = JSON.stringify(s.chips[n]); if (box.fbSig === sig) return; box.fbSig = sig; box.textContent = '';
        s.chips[n].forEach(function (t, i) { var c = el('span', { className: 'chip', textContent: t + ' ' }), x = el('button', { type: 'button', textContent: '×' }); x.setAttribute('data-chip-x', i); x.setAttribute('aria-label', 'Remove ' + t); c.appendChild(x); box.appendChild(c); });
      });
      for (n in s.press || {}) by('data-press', n).forEach(function (b) { b.hidden = !!s.press[n].h; b.disabled = !!s.press[n].d; });
      /* A save found something to fix: open the step that holds the first of them. */
      k = Object.keys(s.controls || {}).filter(function (x) { return s.controls[x].e; }).join();
      if (k !== errors) {
        errors = k;
        var first = document.querySelector('.fx-err'), page = first && first.closest('[data-page]');
        if (page && page.hidden) { var tab = by('data-step', page.getAttribute('data-page'))[0]; if (tab) tab.click(); }
      }
    }
    window.addEventListener('message', function (e) {
      if (e.source !== parent || !e.data) return;
      if (e.data.fbState) fill(JSON.parse(e.data.fbState));
      if (e.data.fbFonts) e.data.fbFonts.forEach(function (f) { new FontFace(f[0], f[1], f[2]).load().then(function (x) { document.fonts.add(x); }, function () {}); });
    });
  }
  const FRAME_CSS = `html,body{margin:0!important;padding:0!important;height:auto!important;min-height:0!important;display:block!important;background:transparent!important;overflow:visible!important}
html{scrollbar-gutter:auto!important}[hidden],.hidden{display:none!important}.hint:empty{display:none}.fx-err{color:var(--error);font-size:12px;margin-top:4px}
.sec-tabs{position:static!important;margin:0 0 14px!important;padding:0!important;background:none;box-shadow:none}.fx-form>*+.sec-tabs{margin-top:14px!important}
.section-t{margin-top:0}.fx-form>.form-grid+.section-t{margin-top:16px}.chips button{border:0;background:none;color:inherit;cursor:pointer;font:inherit}body>:last-child{margin-bottom:0}`;
  /* The form's own look, carried inside the frame. Opened from disk, a page cannot hand its style files to the frame,
   * which left the form in the browser's plain style. It sits in a cascade layer, so the system's styles (when they
   * load) and the hospital's own code always win over it. */
  const FRAME_VARS = ['--ink', '--sub', '--mute', '--line', '--line-strong', '--card', '--soft', '--hover', '--sel', '--sel-ink', '--primary', '--primary-light', '--error', '--ring', '--ctl-line', '--ctl-line-hover', '--ctl-focus', '--r-ctl', '--r-btn'];
  const FRAME_BASE = `*,*::before,*::after{box-sizing:border-box}
body{font:14px/1.45 Inter,"IBM Plex Sans Arabic","Segoe UI",system-ui,sans-serif;color:var(--ink)}
.form-grid{display:grid;gap:16px;align-items:start}.form-grid.c2{grid-template-columns:repeat(2,minmax(0,1fr))}.form-grid.c3{grid-template-columns:repeat(3,minmax(0,1fr))}.full{grid-column:1/-1}
@media (max-width:640px){.form-grid.c2,.form-grid.c3{grid-template-columns:minmax(0,1fr)}}
.field{display:flex;flex-direction:column;gap:5px;min-width:0}.field>label{display:block;margin:0;font-size:13px;font-weight:600}.req{color:var(--error)}
input:not([type=checkbox],[type=radio],[type=button],[type=submit],[type=reset],[type=file],[type=range],[type=color],[type=image]),select,textarea{width:100%;height:40px;padding:0 12px;border:1px solid var(--ctl-line);border-radius:var(--r-ctl);background-color:var(--card);color:var(--ink);font-family:inherit;font-size:14px;outline:none}
select{appearance:none;padding-inline-end:30px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%238794A7' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 10px center}[dir=rtl] select{background-position:left 10px center}
textarea{height:auto;min-height:88px;padding:10px 12px;line-height:1.5;resize:vertical}
input:not([type=checkbox],[type=radio]):hover:not(:disabled),select:hover:not(:disabled),textarea:hover:not(:disabled){border-color:var(--ctl-line-hover)}
input:not([type=checkbox],[type=radio]):focus,select:focus,textarea:focus{border-color:var(--ctl-focus);box-shadow:0 0 0 3px var(--ring)}
input:disabled,select:disabled,textarea:disabled,input[readonly]{background-color:var(--soft);color:var(--sub)}
input[type=checkbox],input[type=radio]{appearance:none;display:inline-grid;place-content:center;flex:none;width:18px;height:18px;margin:0;border:1px solid var(--line-strong);border-radius:5px;background:var(--card)}input[type=radio]{border-radius:50%}
input[type=checkbox]::before,input[type=radio]::before{content:"";width:10px;height:10px;background:#fff;transform:scale(0);clip-path:polygon(14% 52%,0 66%,38% 100%,100% 26%,86% 12%,38% 72%)}input[type=radio]::before{width:8px;height:8px;border-radius:50%;clip-path:none}
input[type=checkbox]:checked,input[type=radio]:checked{background:var(--primary);border-color:var(--primary)}input:checked::before{transform:scale(1)}
.row{display:flex;gap:10px;align-items:center}.row.wrap{flex-wrap:wrap;gap:8px}.grow{flex:1;min-width:0}
.check{display:inline-flex;align-items:center;gap:9px;min-height:40px;padding:8px 14px;border:1px solid var(--line-strong);border-radius:10px;background:var(--card);font-weight:600;line-height:1.3;cursor:pointer}
.check:has(input:checked){border-color:var(--primary-light);background:var(--sel)}
button,.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:40px;padding:0 14px;border:1px solid var(--ctl-line);border-radius:var(--r-btn);background:var(--card);color:var(--ink);font-family:inherit;font-size:14px;font-weight:600;cursor:pointer}
button:hover,.btn:hover{background:var(--hover)}.btn.sm{height:32px;padding:0 12px;font-size:13px}.btn.primary{border-color:var(--primary);background:var(--primary);color:var(--card)}
.sec-tabs{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 14px;border-bottom:1px solid var(--line)}
.sec-tabs button{gap:8px;margin:0 0 -1px;padding:8px 12px 10px;border:0;border-bottom:2px solid transparent;border-radius:0;background:none;color:var(--sub);font-size:13px;font-weight:700}
.sec-tabs button.on{border-bottom-color:var(--primary);color:var(--primary)}
.sec-tabs .n{display:inline-grid;place-items:center;width:20px;height:20px;border-radius:999px;background:var(--soft);font-size:11px;font-weight:800}.sec-tabs button.on .n{background:var(--primary);color:var(--card)}
.section-t{margin:0 0 10px;font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--mute)}
.hint{font-size:12px;color:var(--mute)}.small{font-size:13px}.muted{color:var(--sub)}
.chips{display:flex;flex-wrap:wrap;gap:6px}.chip{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border:1px solid var(--line);border-radius:999px;font-size:13px;font-weight:600}.chip button{height:auto;padding:0;border:0;background:none}
.ico{display:inline-flex;flex:none;width:16px;height:16px}.ico svg{width:100%;height:100%}
.fx-up{display:flex;align-items:center;gap:12px}.fx-up .row{margin-top:8px}.fx-thumb{display:grid;place-items:center;flex:none;width:64px;height:64px;border:1px solid var(--line);border-radius:14px;background:var(--soft);color:var(--sub)}`;
  function frameBase() {
    const cs = getComputedStyle(document.documentElement);
    const vars = FRAME_VARS.map(v => [v, cs.getPropertyValue(v).trim()]).filter(x => x[1]).map(x => x.join(':')).join(';');
    return `<style>@layer fx-base{:root{color-scheme:${cs.colorScheme};${vars}}\n${FRAME_BASE}}</style>`;   // same scheme as the page: the frame stays see-through in dark
  }
  function frameDoc(html, id) {
    const run = `<script>(${frameReport})(${JSON.stringify(id)});(${frameBridge})(${JSON.stringify(id)});<\/script>`;
    if (isPage(html)) {   // a whole page: as written, with the system's two helpers put first
      const at = html.match(/<head(\s[^>]*)?>/i) || html.match(/<html(\s[^>]*)?>/i) || html.match(/<!doctype[^>]*>/i), i = at ? at.index + at[0].length : 0;
      return html.slice(0, i) + run + html.slice(i);
    }
    const attrs = Array.from(document.documentElement.attributes).filter(a => /^(lang|dir|style|data-)/.test(a.name)).map(a => ` ${a.name}="${esc(a.value)}"`).join('');
    const css = location.protocol === 'file:' ? '' : $$('link[rel="stylesheet"]').map(l => `<link rel="stylesheet" href="${esc(l.href)}">`).join('');   // from disk the frame may not load local files
    return `<!doctype html><html${attrs}><head><meta charset="utf-8">${run}${frameBase()}${css}<style>${FRAME_CSS}</style></head><body>${html}</body></html>`;
  }
  function htmlFrame(html, title) {
    const src = String(html || '');
    return `<iframe class="fb-frame${isPage(src) ? ' fb-page' : ''}" data-fbf sandbox="${FRAME_SANDBOX}" title="${esc(title || 'Custom HTML')}" srcdoc="${esc(frameDoc(src, 'fbf' + (++frameNo)))}"></iframe>`;
  }
  /* The frame is another origin, which the font files can refuse: hand them over as data. */
  let fontData = null;
  function frameFonts(f) {
    const list = [['Inter', 'Inter-var.woff2', { weight: '100 900' }], ['Montserrat', 'Montserrat-var.woff2', { weight: '100 900' }]];
    if (document.documentElement.dir === 'rtl') [400, 500, 600, 700].forEach((w, i) => list.push(['IBM Plex Sans Arabic', `IBMPlexSansArabic-${['Regular', 'Medium', 'SemiBold', 'Bold'][i]}.ttf`, { weight: String(w) }]));
    fontData = fontData || Promise.all(list.map(([fam, file, d]) => fetch(R('assets/fonts/' + file)).then(r => r.ok ? r.arrayBuffer() : null).then(b => b && [fam, b, d]).catch(() => null))).then(l => l.filter(Boolean));
    fontData.then(l => { if (f.isConnected && f.contentWindow && l.length) f.contentWindow.postMessage({ fbFonts: l }, '*'); });
  }
  /* link: { state(), ready(names), apply(change) } - what the frame shows and what happens with what is typed in it. */
  function linkFrame(f, link) { f.fbLink = link; }
  function pushState(f) {
    if (!f.fbLink || !f.fbReady || !f.contentWindow) return;
    const s = JSON.stringify(f.fbLink.state()); if (s !== f.fbSent) { f.fbSent = s; f.contentWindow.postMessage({ fbState: s }, '*'); }
  }
  window.addEventListener('message', e => {
    const m = e.data; if (!m || typeof m.fbFrame !== 'string') return;
    const f = $$('iframe[data-fbf]').find(x => x.contentWindow === e.source); if (!f) return;   // only our own frames are heard
    if (m.ready) {
      if (m.first) frameFonts(f);
      f.fbReady = true; f.fbSent = '';
      if (f.fbLink) { if (f.fbLink.ready) f.fbLink.ready(Array.isArray(m.names) ? m.names : []); pushState(f); if (!f.fbTimer) f.fbTimer = setInterval(() => { if (f.isConnected) pushState(f); else clearInterval(f.fbTimer); }, 250); }
      return;
    }
    if (m.set) { if (f.fbLink && f.fbLink.apply) { f.fbLink.apply(m.set); pushState(f); } return; }
    if (!(m.h > 0)) return;
    const h = Math.min(4000, Math.ceil(m.h)), step = h - (parseFloat(f.style.height) || 60);
    /* A design sized to the window itself (100vh plus a margin) would ask for a little more for ever: stop there. */
    if (step > 0 && step === f.fbLoop) return;
    f.fbSame = step > 0 && !m.acted && step === f.fbStep ? (f.fbSame || 0) + 1 : 0; f.fbStep = step;
    if (f.fbSame >= 2) f.fbLoop = step; else f.style.height = h + 'px';
  });
  /* What a live form holds, read from the screen's own controls. */
  function formState(grid) {
    const s = { controls: {}, groups: {}, chips: {}, labels: {}, titles: {}, hints: {}, press: {} };
    const off = n => { for (; n && n !== grid; n = n.parentElement) if (n.hidden || n.classList.contains('hidden') || n.classList.contains('co-one')) return true; return false; };
    const state = (n, box) => { const er = $(`[data-err="${CSS.escape(n.id)}"]`, box);
      const lab = $(':scope > label', box) || $('label', box); if (lab) s.labels[n.id] = textOf(lab);
      const hint = $$(':scope > .hint', box).filter(h => getComputedStyle(h).display !== 'none').map(h => h.textContent.trim()).filter(Boolean).join(' '); if (hint) s.hints[n.id] = hint;
      return s.controls[n.id] = { h: off(n.parentElement), q: $$(':scope > label .req, :scope > .lbl-row .req', box).some(r => r.textContent.trim() && !r.classList.contains('hidden')), e: er && !er.classList.contains('hidden') ? er.textContent : '' }; };
    $$('input[id], select[id], textarea[id]', grid).forEach(i => {
      if (['hidden', 'file', 'password'].includes(i.type) || i.closest('[data-fb-html]')) return;
      const c = state(i, i.closest('.field') || i.parentElement);
      c.d = i.disabled; c.r = !!i.readOnly; if (i.maxLength > 0) c.m = i.maxLength;
      if (i.type === 'checkbox' || i.type === 'radio') c.c = i.checked; else c.v = i.value;
      if (i.tagName === 'SELECT') c.o = Array.from(i.options).map(o => [o.value, o.textContent, o.disabled]);
    });
    $$('[data-fb-field][id]', grid).forEach(g => { state(g, g); s.groups[g.id] = $$('input[type=checkbox]', g).map(c => [c.dataset.set || c.value, (c.closest('label') || c).textContent.trim(), c.checked, c.disabled]); });
    $$('.chips', grid).forEach(box => { const f = box.closest('.field'), sel = f && $('select[id]', f); if (sel) s.chips[sel.id] = $$('.chip', box).map(c => c.textContent.trim()); });
    $$(':scope > .section-t[data-fb-key]', grid).forEach(h => { s.titles[h.dataset.fbKey] = textOf(h); });
    $$('button[id]', grid).forEach(b => { s.press[b.id] = { h: off(b), d: b.disabled }; });
    return s;
  }
  /* What was entered in the frame goes into the screen's own control, which then behaves as if typed there. */
  function formApply(grid, m) {
    const find = id => { const n = id && document.getElementById(id); return n && grid.contains(n) ? n : null; };
    const fire = (n, type) => n.dispatchEvent(new Event(type, { bubbles: true }));
    if (m.press != null) { const b = find(m.press); if (b && b.tagName === 'BUTTON' && !b.disabled) b.click(); return; }
    if (m.chip != null) { const sel = find(m.chip), box = sel && $('.chips', sel.closest('.field')), x = box && $$('.chip', box)[m.i], rm = x && $('button', x); if (rm) rm.click(); return; }
    const n = find(m.name); if (!n) return;
    if (n.hasAttribute('data-fb-field')) { $$('input[type=checkbox]', n).forEach(c => { const on = (m.values || []).includes(c.dataset.set || c.value); if (c.checked !== on && !c.disabled) { c.checked = on; fire(c, 'change'); } }); return; }
    if (!n.matches('input, select, textarea') || n.disabled || n.readOnly || ['hidden', 'file', 'password'].includes(n.type)) return;
    if (n.type === 'checkbox' || n.type === 'radio') { if (n.checked !== !!m.checked) { n.checked = !!m.checked; fire(n, 'input'); fire(n, 'change'); } return; }
    const v = String(m.value == null ? '' : m.value);
    if (n.value !== v) { n.value = v; fire(n, 'input'); if (n.tagName === 'SELECT') fire(n, 'change'); }
    else if (m.ev === 'change' && n.tagName !== 'SELECT') fire(n, 'change');
  }
  /* The screen's blocks under the code: hidden when the code carries them. Kept: what only the system can do (upload,
   * password, panels that are not fields of the builder) and a required field the code left out, so saving still works. */
  function coverForm(grid, known, names, cat) {
    const blocks = Array.from(grid.children).filter(b => !b.hasAttribute('data-fb-html'));
    blocks.forEach(b => {
      if (b.classList.contains('section-t')) return;
      const id = blockId(b);
      let keep;
      if ($('input[type=file], input[type=password]', b)) keep = true;
      else if (id && known.has(id)) keep = !names.has(id) && (!!(cat.fields.find(x => x[0] === id) || [])[2] || $$('label .req', b).some(r => r.textContent.trim()));
      else keep = !!$('input:not([type=hidden]), select, textarea, button, a[href]', b);
      b.classList.toggle('fb-off', !keep);
    });
    /* A heading stays only when a part of the system's own shows under it. */
    let shows = false;
    for (let i = blocks.length - 1; i >= 0; i--) {
      const b = blocks[i];
      if (b.classList.contains('section-t')) { b.classList.toggle('fb-off', !shows); shows = false; }
      else if (!b.classList.contains('fb-off') && !b.classList.contains('hidden')) shows = true;
    }
  }
  /* The kept code brought up to date with the form's fields today (added and removed since it was written). */
  function designCode(blk, cat, fields, custom) {
    const own = custom.map(f => ({ key: 'cx_' + f.key, section: cat.own ? 'top' : '__cx', type: f.type, label: f.label, req: !!f.req, full: f.type === 'textarea', help: f.help, options: f.type === 'select' ? (f.options || []).map(o => [o, o]) : null }));
    const std = (blk.known || []).filter(k => !k.startsWith('cx_') && !((fields[k] || {}).hidden && !(cat.fields.find(x => x[0] === k) || [])[2])).map(k => ({ key: k }));
    const now = std.concat(own);
    return { code: syncCode(blk.html, blk.known || [], now), known: new Set((blk.known || []).concat(now.map(f => f.key))) };
  }
  /* Put the hospital's code in place of an open form. */
  function mountDesign(el, grid, key, blk) {
    const cfg = formCfg(key); if (!cfg.cat || $(':scope > [data-fb-html]', grid)) return;
    /* A screen whose fields sit in several parts (the steps of New user) keeps its own look. */
    if (cfg.cat.fields.some(([id]) => { const n = $('#' + id, el); return n && !grid.contains(n); })) return;
    const { code, known } = designCode(blk, cfg.cat, cfg.fields, cfg.custom);
    const host = document.createElement('div'); host.id = 'hb_' + blk.key; host.className = 'field full fb-html';
    host.setAttribute('data-fb-html', blk.key); host.setAttribute('translate', 'no');
    host.innerHTML = htmlFrame(code, blk.label);
    readLayout(grid);   // names each section heading, for its title in the code
    grid.insertBefore(host, grid.firstChild);
    grid.classList.add('fb-designed');
    coverForm(grid, known, known, cfg.cat);   // hidden at once; the frame then says what it carries
    linkFrame($('iframe', host), { state: () => formState(grid), ready: names => coverForm(grid, known, new Set(names), cfg.cat), apply: m => formApply(grid, m) });
  }

  /* ---------- Form layout (Hospital Settings > Forms and fields > Form builder) ----------
   * A form is read as sections (each .section-t heading and the blocks after it) of blocks (direct children of the
   * form grid). A block with an input that has an id is a field that the builder can move; other blocks (notes,
   * panels) stay where the screen put them. Standard sections are keyed s0, s1... in screen order, blocks before the
   * first heading are "top", the hospital's own fields sit in "__cx", and sections the hospital adds are "n_...".
   * The layout a hospital saves: forms[key].layout = [{ key, title, titleAr, items: [field ids] }];
   * per field: forms[key].fields[id] = { width: 'full'|'half', help, helpAr, def }. */
  function formGrid(el) {
    const grids = $$('.form-grid', el).filter(g => !g.closest('.modal-bg, .confirm'));
    return grids.find(g => $(':scope > .section-t', g)) || grids[0] || null;
  }
  /* A .field marked data-fb-field (for example a group of tick boxes) is one field by itself, named by its own id. */
  const blockId = b => { if (b.classList.contains('section-t')) return ''; if (b.hasAttribute && b.hasAttribute('data-fb-field') && b.id) return b.id; const i = b.matches('input, select, textarea') ? b : b.querySelector('input[id]:not([type=hidden]), select[id], textarea[id]'); return i && i.id ? i.id : ''; };
  const textOf = n => Array.from(n.childNodes).filter(c => !(c.nodeType === 1 && c.matches('button, .btn, .req, .badge, .tag, svg'))).map(c => c.textContent).join('').replace(/\*/g, '').replace(/\s+/g, ' ').trim();
  function readLayout(grid) {
    const out = [{ key: 'top', title: '', head: null, blocks: [] }]; let n = 0;
    Array.from(grid.children).forEach(c => {
      if (c.classList.contains('section-t')) { const key = c.hasAttribute('data-hs-cx') ? '__cx' : c.dataset.fbKey || ('s' + n++); c.dataset.fbKey = key; out.push({ key, title: textOf(c), head: c, blocks: [] }); return; }
      out[out.length - 1].blocks.push(c);
    });
    return out;
  }
  /* The standard layout of a form as the screen draws it (kept so the builder can show every field). */
  function captureLayout(grid) {
    return readLayout(grid).map(sec => ({ key: sec.key, title: sec.title, items: sec.blocks.map(b => {
      if (b.hasAttribute('data-fb-html')) return null;   // the hospital's own HTML is not part of the standard form
      const id = blockId(b); if (!id || b.classList.contains('hidden') && !b.dataset.hsHidden) return null;
      const lab = b.querySelector(':scope > label') || b.querySelector('label');
      const inp = b.id === id ? b : $('#' + id, b);
      return { id, label: lab ? textOf(lab) : id, req: !!(lab && Array.from(lab.querySelectorAll('.req')).some(r => r.textContent.trim())), full: b.classList.contains('full'),
        type: inp === b ? 'checks' : inp.tagName === 'SELECT' ? 'select' : inp.tagName === 'TEXTAREA' ? 'textarea' : (inp.type === 'checkbox' ? 'yesno' : inp.type || 'text') };
    }).filter(Boolean) })).filter(sec => sec.key !== '__cx' && (sec.items.length || sec.key !== 'top'));
  }
  function formLayout(key) {
    const own = (db.formLayouts || {})[key], std = ((window.FORM_LAYOUTS || {})[key]) || null;
    if (!own || !std) return own || std;
    /* A snapshot taken before a field existed: add the missing standard fields to their own section. */
    const have = new Set(); own.forEach(sc => (sc.items || []).forEach(it => have.add(it.id)));
    const out = JSON.parse(JSON.stringify(own));
    std.forEach(sc => (sc.items || []).forEach(it => { if (have.has(it.id)) return; let t = out.find(x => x.key === sc.key); if (!t) { t = { key: sc.key, title: sc.title, items: [] }; out.push(t); } t.items.push(it); }));
    return out;
  }
  function rememberLayout(key, grid) {
    const cap = captureLayout(grid); if (!cap.some(s => s.items.length)) return;
    db.formLayouts = db.formLayouts || {};
    if (JSON.stringify(db.formLayouts[key]) !== JSON.stringify(cap)) { db.formLayouts[key] = cap; save(); }
  }
  /* Put an open form in the hospital's order: sections, field order, width, help text and default values. */
  function applyLayout(el, key, cfgRaw, rec) {
    const grid = formGrid(el); if (!grid) return;
    const ar = (window.I18N || {}).lang === 'ar';
    const fields = cfgRaw.fields || {};
    Object.entries(fields).forEach(([id, f]) => {
      const inp = $('#' + id, el); if (!inp) return; const b = inp.closest('.field') || inp.parentElement;
      if (f.width === 'full') b.classList.add('full'); else if (f.width === 'half') b.classList.remove('full');
      const help = ar ? (f.helpAr || f.help) : f.help;
      if (help) { let h = $(':scope > .hs-help', b); if (!h) { h = document.createElement('div'); h.className = 'hint hs-help'; const er = $(':scope > .err', b); b.insertBefore(h, er || null); } h.textContent = help; }
      if (!rec && f.def != null && f.def !== '' && !inp.disabled && !inp.readOnly) {
        if (inp.type === 'checkbox') { if (!inp.checked && (f.def === true || f.def === 'yes')) { inp.checked = true; inp.dispatchEvent(new Event('change', { bubbles: true })); } }
        else if ((inp.tagName === 'SELECT' ? inp.value !== f.def && Array.from(inp.options).some(o => o.value === f.def) : !String(inp.value || '').trim())) { inp.value = f.def; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); }
      }
    });
    /* The hospital's code (Form builder > Custom HTML): it takes the place of the form. */
    const addHtml = () => {
      const x = (cfgRaw.blocks || []).find(b => b && b.on !== false && String(b.html || '').trim());
      if (!x || $(':scope > [data-fb-html]', grid)) return;
      if (x.design) { mountDesign(el, grid, key, x); return; }
      const b = document.createElement('div'); b.id = 'hb_' + x.key; b.className = 'field fb-html full';
      b.setAttribute('data-fb-html', x.key); b.setAttribute('translate', 'no'); b.innerHTML = htmlFrame(x.html, x.label); grid.appendChild(b);
    };
    const L = cfgRaw.layout; if (!Array.isArray(L) || !L.length) { addHtml(); return; }
    const secs = readLayout(grid), byKey = {}; secs.forEach(sc => { byKey[sc.key] = sc; });
    const blockOf = {}; secs.forEach(sc => sc.blocks.forEach(b => { const id = blockId(b); if (id) blockOf[id] = b; }));
    const placed = new Set(); L.forEach(sc => (sc.items || []).forEach(id => { if (blockOf[id]) placed.add(id); }));
    const out = [], used = new Set();
    const put = b => { if (b && !used.has(b)) { used.add(b); out.push(b); } };
    const fill = (orig, want) => {   // keep notes and unknown blocks where they were; planned fields fill the field slots in the planned order
      const q = want.filter(id => blockOf[id]).map(id => blockOf[id]);
      orig.forEach(b => { const id = blockId(b); if (id && placed.has(id)) { if (q.length) put(q.shift()); } else put(b); });
      q.forEach(put);
    };
    const top = byKey.top; fill(top ? top.blocks : [], ((L.find(x => x.key === 'top') || {}).items) || []);
    L.filter(sc => sc.key !== 'top').forEach(sc => {
      const std = byKey[sc.key];
      let head = std && std.head;
      if (!head) { head = document.createElement('div'); head.className = 'section-t'; head.dataset.fbKey = sc.key; head.innerHTML = '<span></span>'; }
      const title = ar ? (sc.titleAr || sc.title) : sc.title;
      if (title && sc.key !== '__cx') { const sp = $(':scope > span', head); if (sp) sp.textContent = title; else { const tn = Array.from(head.childNodes).find(n => n.nodeType === 3 && n.nodeValue.trim()); if (tn) tn.nodeValue = title; else head.insertAdjacentText('afterbegin', title); } head.setAttribute('translate', 'no'); }
      else if (title && sc.key === '__cx') { const sp = $(':scope > span', head); if (sp) { sp.textContent = title; head.setAttribute('translate', 'no'); } }
      const before = out.length; put(head);
      fill(std ? std.blocks : [], sc.items || []);
      const hasField = out.slice(before + 1).some(b => blockId(b) && !b.classList.contains('hidden'));
      const hasAny = out.length > before + 1;
      if (!hasAny || (!hasField && !std)) { out.splice(before); }   // an empty section is left out
      else if (!hasField && std && !out.slice(before + 1).some(b => !b.classList.contains('hidden'))) { out.splice(before, 1); }
    });
    secs.forEach(sc => { if (sc.key === 'top') return; if (!used.has(sc.head) && sc.head && sc.blocks.some(b => !used.has(b))) put(sc.head); sc.blocks.forEach(put); });
    /* Whatever is left: the hospital's own-fields heading (it carries Add field) goes last; an emptied heading is taken out. */
    Array.from(grid.children).forEach(c => { if (used.has(c)) return; if (c.classList.contains('section-t') && !c.querySelector('button, a')) c.remove(); else put(c); });
    out.forEach(b => grid.appendChild(b));
    grid.classList.add('fb-laid');
    addHtml();
  }
  let pendingCustom = null;
  /* Apply a hospital's field settings to an open form (a drawer). Call from the form's onMount: UI.applyForm(el, 'department', record).
   * Renames and hides standard fields, adds the hospital's required marks and its own fields, and checks them on save. */
  function applyForm(el, key, rec, opt) {
    opt = opt || {};
    const cfg = formCfg(key); if (!cfg.cat) return;
    const locked = id => !!(cfg.cat.fields.find(x => x[0] === id) || [])[2];
    const ar = (window.I18N || {}).lang === 'ar';
    Object.entries(cfg.fields).forEach(([id, f]) => {
      const inp = $('#' + id, el); if (!inp) return;
      const wrap = inp.closest('.field'), lab = wrap && wrap.querySelector('label');
      if (f.hidden && !locked(id) && wrap) { wrap.classList.add('hidden'); wrap.dataset.hsHidden = '1'; return; }
      const name = ar ? (f.labelAr || f.label) : f.label;
      if (name && lab) { const tn = Array.from(lab.childNodes).find(n => n.nodeType === 3 && n.nodeValue.trim()); if (tn) tn.nodeValue = name; lab.setAttribute('translate', 'no'); }
      if (f.req && !locked(id) && lab && !lab.querySelector('.req')) lab.insertAdjacentHTML('beforeend', '<span class="req">*</span>');
    });
    /* One company only: the Company choice is selected and hidden, in English and in Arabic alike (the page-wide check reads the English label). */
    { const co = $('#fCo', el); const real = co && co.tagName === 'SELECT' ? Array.from(co.options).filter(o => o.value && !o.disabled) : [];
      if (real.length === 1 && co.options.length - (co.options[0] && !co.options[0].value ? 1 : 0) === 1) { if (co.value !== real[0].value) co.value = real[0].value; const w = co.closest('.field'); if (w) w.classList.add('co-one'); } }
    const design = canDesignForms();
    /* Hospital-added fields join the last part of the form under a sub-heading; no tab of their own, and nothing when there are none. */
    if (cfg.custom.length) {
      const vals = (rec && rec.custom) || {};
      const addBtn = design ? `<a class="btn sm ghost cx-design" href="settings.html?tab=forms&form=${encodeURIComponent(key)}&builder=1" title="Arrange this form in the form builder">${icon('layout-grid')} Arrange form</a><button type="button" class="btn sm ghost cx-add" data-cx-add title="Add a field to this form for every record">${icon('plus')} Add field</button>` : '';
      const html = `<div class="section-t sub cx-head" data-hs-cx><span>Additional details</span></div>${cfg.custom.map(f => customInput(f, vals[f.key])).join('')}`;
      const here = $('[data-cx-here]', el);   // a form can say where its own fields go
      const grid = here || $('.form-grid', el);
      const status = grid && ($('#fStatus', grid) || {}).closest ? ($('#fStatus', grid) || null) : null;
      const anchor = status && status.closest('.field, .sw-group, .status-field') ;
      if (here) here.insertAdjacentHTML('beforeend', html);
      else if (grid && anchor && anchor.parentElement === grid && !design && !$('.section-t', grid)) anchor.insertAdjacentHTML('beforebegin', html);
      else if (grid) grid.insertAdjacentHTML('beforeend', html);
      else ($('.drawer-body', el) || el).insertAdjacentHTML('beforeend', `<div class="form-grid c2" style="margin-top:14px">${html}</div>`);
      const head = $('[data-hs-cx]', el), addB = head && $('[data-cx-add]', head);
      if (addB) addB.addEventListener('click', () => addFieldDialog(key, f => {
        const fx = Object.assign({}, f, { form: key }), prev = cfg.custom[cfg.custom.length - 1];
        const after = (prev && $('#cx_' + prev.key, el) && $('#cx_' + prev.key, el).closest('.field')) || head;
        cfg.custom.push(fx); after.insertAdjacentHTML('afterend', customInput(fx, ''));
        if (window.Combo) Combo.refresh();
        const inp = $('#cx_' + fx.key, el); if (inp) { inp.closest('.field').classList.add('cx-new'); (inp.type === 'checkbox' || inp.tagName === 'SELECT' ? (inp.nextElementSibling || inp) : inp).focus(); }
        toast(`Field "${f.label}" added to the ${cfg.cat.name} form.`);
      }));
    }
    /* The hospital's layout: remember how the screen draws the form (for the builder), then arrange it. */
    if (el.classList && el.classList.contains('drawer')) { const g = formGrid(el); if (g && !opt.noLayout && !rec) { try { if (!$(':scope > .section-t[data-fb-key^="n_"]', g)) rememberLayout(key, g); } catch (e) { /* layout snapshot is best effort */ } } }
    if (!opt.noLayout) try { applyLayout(el, key, ((hs().forms || {})[key]) || {}, rec); } catch (e) { console.warn('Form layout not applied', e); }
    // Checked before the screen's own save runs; values are attached to the record when the screen saves it.
    if (el.__cxClick) el.removeEventListener('click', el.__cxClick, true);   // a re-drawn form keeps one check
    el.addEventListener('click', el.__cxClick = (e) => {
      const b = e.target.closest && e.target.closest(opt.save || '#sv'); if (!b || b.disabled) return;
      const errs = {}, values = {};
      Object.entries(cfg.fields).forEach(([id, f]) => {
        if (!f.req || f.hidden || locked(id)) return;
        const i = $('#' + id, el); if (i && (i.hasAttribute('data-fb-field') ? !$$('input:checked', i).length : !String(i.value || '').trim())) errs[id] = `${f.label || ((cfg.cat.fields.find(x => x[0] === id) || [])[1]) || 'This field'} is required.`;
      });
      cfg.custom.forEach(f => { const v = readCustom(el, f); if (v === undefined) return; values[f.key] = v; const m = checkCustom(f, v); if (m) errs['cx_' + f.key] = m; });
      if (Object.keys(errs).length) { e.stopPropagation(); e.preventDefault(); showErrors(el, errs); return; }
      pendingCustom = { el, key, values };
    }, true);
  }
  function takeCustom(rec) {
    if (!pendingCustom || !rec) return;
    if (!pendingCustom.el.isConnected) { pendingCustom = null; return; }
    if (Object.keys(pendingCustom.values).length) rec.custom = Object.assign({}, rec.custom || {}, pendingCustom.values);
    pendingCustom = null;
  }
  /* True when the open form changed one of the hospital's own fields (for screens that skip a save with no changes). */
  function customChanged(rec) {
    if (!pendingCustom || !pendingCustom.el.isConnected) return false;
    const cur = (rec && rec.custom) || {};
    return Object.entries(pendingCustom.values).some(([k, v]) => String(cur[k] == null ? '' : cur[k]) !== String(v == null ? '' : v));
  }
  /* Read-only rows of a record's own fields, for detail views. */
  function customView(key, rec) {
    const cfg = formCfg(key); if (!cfg.custom.length) return '';
    const vals = (rec && rec.custom) || {};
    return `<div class="psec"><div class="psec-h">Additional details</div><dl class="kv2">${cfg.custom.map(f => `<div${f.type === 'textarea' ? ' style="grid-column:1/-1"' : ''}><dt>${esc(f.label)}</dt><dd>${f.type === 'yesno' ? (vals[f.key] ? 'Yes' : 'No') : esc(vals[f.key] == null || vals[f.key] === '' ? '—' : vals[f.key])}</dd></div>`).join('')}</dl></div>`;
  }
  /* ---------- Branch administrators ----------
   * Every branch has a named administrator: an existing user (from any hospital: one person may administer several
   * hospitals and branches) or a new user. The person gets the hospital's Branch Administrator role in the branch's
   * Administration department, unless they already administer the whole hospital. */
  function isAdminRole(r) { return !!r && Object.keys(r.perms || {}).some(k => /^admin\./.test(k) && (r.perms[k] || []).some(a => a !== 'view' && a !== 'print' && a !== 'export')); }
  /* ROL-03: one rule for "privileged" everywhere (access mapping approval, access reviews, role lists, role editor).
   * A role is privileged when it is marked privileged, or when it holds a privileged right: Admin Access on any screen,
   * Approve on an administration screen, or any change right (not View or Print) on a security screen. */
  function isPrivilegedRight(opt, act) { return act === 'admin' || (/^admin\./.test(opt) && act === 'approve') || (opt.indexOf('admin.security.') === 0 && act !== 'view' && act !== 'print'); }
  function isPrivilegedRole(r) { return !!r && (!!r.privileged || Object.entries(r.perms || {}).some(([o, acts]) => (acts || []).some(k => isPrivilegedRight(o, k)))); }
  function branchAdminPerms() {
    const full = ['admin.masters.dept', 'admin.masters.wh', 'admin.security.users', 'admin.users.hrfeed', 'admin.security.mapping', 'admin.security.reviews', 'admin.security.roles'];
    const p = {};
    ((db.modules || []).find(m => m.id === 'admin') || { subs: [] }).subs.forEach(sb => sb.opts.forEach(o => {
      if (o.id === 'admin.system.settings') return;
      if (full.includes(o.id)) p[o.id] = o.acts.filter(a => a !== 'admin' && !(o.id === 'admin.security.roles' && a === 'approve'));   // role changes are approved by the company administrator
      /* RUL-01: a branch manager sets their own branch's value of a rule (a branch override). The Entity Rule Screen
       * limits it to their branch; company values stay with the company administrator, who also approves when
       * approval is on. */
      else if (o.id === 'admin.org.rules') p[o.id] = o.acts.filter(a => ['view', 'print', 'add', 'edit'].includes(a));
      else p[o.id] = o.acts.filter(a => a === 'view' || a === 'print' || a === 'export');
    }));
    return p;
  }
  function companyAdminOf(userId, coId) { return db.assignments.some(a => a.userId === userId && a.companyId === coId && a.status === 'Active' && (!a.to || a.to >= today()) && (() => { const r = L.role(a.roleId); return r && adminLevel(r) !== 'Branch' && isAdminRole(r); })()); }
  function adminsOfBranch(brId) {
    const b = L.branch(brId); if (!b) return [];
    const ids = new Set();
    db.assignments.filter(a => a.status === 'Active' && (!a.to || a.to >= today()) && a.companyId === b.companyId).forEach(a => { const r = L.role(a.roleId); if (!r || !isAdminRole(r)) return; if (adminLevel(r) !== 'Branch' || a.branchId === brId) ids.add(a.userId); });
    return Array.from(ids).map(id => L.user(id)).filter(Boolean);
  }
  function tempPassword() { const w = ['Cedar', 'Falcon', 'Harbor', 'Summit', 'Meadow', 'Orchid', 'Coral', 'Saffron']; const a = new Uint32Array(2); crypto.getRandomValues(a); return w[a[0] % w.length] + '-' + (1000 + a[1] % 9000) + '#Br'; }
  /* provisionBranchAdmin({ branchId, userId } or { branchId, newUser: { displayName, login, email, mobile } }, opts)
   * Returns { user, pw (new users only), assignment (or null when the person already administers the hospital) }. */
  function provisionBranchAdmin(o, opts) {
    opts = opts || {};
    const b = L.branch(o.branchId), coId = b.companyId, co = L.company(coId) || {};
    const by = opts.actor || (me() || {}).displayName || 'System Setup', at = nowStamp(), day = today();
    const st = { createdBy: by, createdAt: at, updatedBy: by, updatedAt: at, version: 1 };
    const log = (action, entity, id, label, ch) => audit(action, entity, { id, label }, ch || [], Object.assign({ reason: opts.reason || 'Branch administrator' }, opts.actor ? { actor: opts.actor } : {}));
    // The branch's Administration department (assignments need one).
    let dep = db.departments.find(d => d.branchId === b.id && d.status === 'Active' && (d.code === 'ADM' || /^administration$/i.test(d.name)));
    if (!dep) {
      dep = Object.assign({ id: uid('dp'), companyId: coId, branchId: b.id, code: 'ADM', name: 'Administration', type: 'Admin', settings: [], hodEmpId: null, hodSource: 'HR', clinicIds: [], status: 'Active', description: 'Branch administration.', acc: { opdRev: 'NA', opdExp: 'NA', ipdRev: 'NA', ipdExp: 'NA' }, flags: { a: false, b: false, c: '' } }, st);
      db.departments.push(dep); log('Department created', 'Department', dep.id, 'ADM - Administration', [['Branch', '', b.code], ['Type', '', 'Admin']]);
    }
    let user, pw = null;
    if (o.newUser) {
      const n = o.newUser; pw = n.pw || tempPassword();   // onboarding passes the password it already showed
      /* USR-09 / USR-27: a branch manager is hospital staff, so the account is an Employee user linked to an HR record
       * (a Non Employee account would need an employee sponsor and an end date). */
      const emp = { id: uid('emp'), empNo: n.empNo || ('BM-' + b.code), name: n.displayName, designation: 'Branch Manager', branchId: b.id, deptId: dep.id, education: '', hrStatus: 'Active', lastWorkingDate: null, lastSync: at };
      (db.employees = db.employees || []).push(emp); log('Employee created', 'Employee', emp.id, emp.empNo, [['Name', '', emp.name], ['Designation', '', emp.designation], ['Branch', '', b.code]]);
      user = Object.assign({ id: uid('us'), login: n.login, displayName: n.displayName, type: 'Employee', empId: emp.id, email: n.email, mobile: n.mobile || '', companyId: coId, branchId: b.id, authSource: 'Local', status: 'Active', activeFrom: day, activeTo: '', classification: 'Administrator',
        isDoctor: false, isNurse: false, isTech: false, admitting: false, mobileDisplay: false, blocked: false, blockReason: '', expiry: '', languages: ['English', 'Arabic'], services: [], details: 'Branch administrator.', education: '', flags: { a: false, b: false, c: '' }, lastLogin: '', hasPhoto: false, hasSignature: false, firstLogin: true, mfa: false, demoPassword: pw }, st);
      db.users.push(user); log('User created', 'User', user.id, user.login, [['Name', '', user.displayName], ['Purpose', '', 'Branch administrator of ' + b.code]]);
    } else user = L.user(o.userId);
    b.adminUserId = user.id;
    let asg = null;
    if (!companyAdminOf(user.id, coId)) {
      let role = db.roles.find(r => r.companyId === coId && r.code === 'BR_ADMIN' && r.status === 'Active');
      if (!role) {
        role = Object.assign({ id: uid('ro'), code: 'BR_ADMIN', adminLevel: 'Branch', name: 'Branch Administrator', scope: 'Company', companyId: coId, status: 'Active', protected: false, privileged: false, owner: co.legalName || co.name || '', description: 'Runs one branch: departments, warehouses, users, employees and access in that branch.', perms: branchAdminPerms() }, st);
        db.roles.push(role); log('Role created', 'Role', role.id, 'BR_ADMIN', [['Name', '', role.name], ['Level', '', 'Branch']]);
      }
      const dup = db.assignments.find(a => a.userId === user.id && a.roleId === role.id && a.branchId === b.id && a.status === 'Active' && (!a.to || a.to >= day));
      if (dup) asg = dup;
      else {
        asg = Object.assign({ id: uid('as'), userId: user.id, companyId: coId, branchId: b.id, deptId: dep.id, clinicId: null, warehouseId: null, roleId: role.id, from: day, to: '', status: 'Active', grantor: by, reason: opts.reason || 'Branch administrator', at, isDefault: !db.assignments.some(a => a.userId === user.id && a.isDefault && a.status === 'Active') }, st);
        db.assignments.push(asg); log('Access granted', 'Assignment', asg.id, user.login + ' · ' + co.code + ' / ' + b.code, [['Role', '', 'BR_ADMIN'], ['Context', '', co.code + ' / ' + b.code + ' / Administration']]);
      }
    }
    log('Branch administrator set', 'Branch', b.id, b.code + ' - ' + b.name, [['Branch administrator', opts.before || '', user.displayName + ' (' + user.login + ')']]);
    return { user, pw, assignment: asg, dept: dep };
  }
  /* Print formats for this hospital: its own list, or the defaults, plus formats from enabled plugins. */
  function printFormats(coId) {
    const h = hs(coId);
    const own = h.formats || JSON.parse(JSON.stringify((window.SEED && window.SEED.printFormats) || []));
    const ids = new Set(own.map(f => f.id));
    pluginsOn(coId).forEach(p => (p.formats || []).forEach(f => { if (!ids.has(f.id)) own.push(Object.assign({ status: 'Active', paper: 'A4', showLogo: true, showAddress: true, showContact: true, pageNo: true, printedBy: true, signatures: [] }, f, { plugin: p.name })); }));
    return own;
  }
  /* Header and footer of a printed document from a print format (Hospital Settings > Print formats).
   * o: { title, sub, branchId, companyId, printedAt, printedBy }. Used by every print and by the format preview. */
  function docHead(f, o) {
    f = f || {}; o = o || {};
    const s = session() || {}, ctx = s.ctx || {};
    const co = L.company(o.companyId || ctx.companyId) || {}, br = L.branch(o.branchId || ctx.branchId) || {};
    const col = /^#[0-9a-f]{6}$/i.test(f.color || '') ? f.color : themeColours(activeTheme()).primary;
    const a = br.address || co.address || {};
    const addr = [a.line1, a.line2, a.city, a.country].map(x => String(x || '').trim()).filter((x, i, l) => x && l.findIndex(y => y.toLowerCase() === x.toLowerCase()) === i && !l.some((y, k) => k < i && y.toLowerCase().split(/,\s*/).includes(x.toLowerCase()))).join(', ');
    const contact = [br.phone || co.phone, br.email || co.email].filter(Boolean).join(' · ');
    const reg = [br.regRef ? 'Licence ' + br.regRef : '', co.regRef ? 'CR ' + co.regRef : '', f.taxNo ? (f.taxLabel || 'Tax') + ' no. ' + f.taxNo : ''].filter(Boolean).join(' · ');
    const pos = f.logoPos || 'left';
    const logo = f.showLogo !== false ? `<img src="${esc(brandLogo())}" alt="" style="width:${f.paper === '80mm' ? 28 : 40}px;height:${f.paper === '80mm' ? 28 : 40}px;object-fit:contain;flex:none">` : '';
    const names = `<div style="min-width:0;${pos === 'center' ? 'text-align:center' : ''}"><b style="font-size:${f.paper === '80mm' ? 12 : 14}px;display:block">${esc(br.name || co.name || brandName())}</b>${f.bilingual && (br.nameAr || co.nameAr) ? `<div dir="rtl" lang="ar" style="font-size:${f.paper === '80mm' ? 11 : 12.5}px;font-weight:600;line-height:1.5;color:#333;margin-bottom:2px;font-family:'IBM Plex Sans Arabic',Tahoma,sans-serif;text-align:${f.paper === '80mm' || pos === 'center' ? 'center' : pos === 'right' ? 'right' : 'left'}">${esc(br.nameAr || co.nameAr)}</div>` : ''}
      ${f.showAddress !== false && addr ? `<div style="font-size:10px;color:#555">${esc(addr)}</div>` : ''}${f.showContact !== false && contact ? `<div style="font-size:10px;color:#555">${esc(contact)}</div>` : ''}${f.showReg !== false && reg ? `<div style="font-size:10px;color:#555">${esc(reg)}</div>` : ''}
      ${f.header ? `<div style="font-size:10px;color:#333;margin-top:2px">${esc(f.header)}</div>` : ''}</div>`;
    const meta = `<div style="font-size:10px;color:#555;text-align:end;flex:none">${o.title ? `<b style="font-size:${f.paper === '80mm' ? 12 : 15}px;color:${col};display:block;text-transform:uppercase;letter-spacing:.03em">${esc(o.title)}</b>` : ''}${o.sub ? `<div>${esc(o.sub)}</div>` : ''}${f.printedBy !== false ? `<div><span>Printed</span> <bdi dir="ltr">${esc(fmtWhen(o.printedAt || nowStamp()))}</bdi>${o.printedBy !== false ? ` <span>by</span> <bdi>${esc(o.printedBy || (me() || {}).displayName || '')}</bdi>` : ''}</div>` : ''}</div>`;
    const inner = f.paper === '80mm' || pos === 'center'
      ? `<div style="display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center">${logo}${names}${meta.replace('text-align:end', 'text-align:center')}</div>`
      : pos === 'right' ? `<div class="row" style="display:flex;gap:10px;align-items:flex-start">${meta.replace('text-align:end', 'text-align:start')}<span style="flex:1"></span>${names.replace('min-width:0;', 'min-width:0;text-align:end;')}${logo}</div>`
      : `<div class="row" style="display:flex;gap:10px;align-items:flex-start">${logo}${names}<span style="flex:1"></span>${meta}</div>`;
    return `<div class="pd-head" style="border-bottom:2px solid ${col};padding-bottom:8px;margin-bottom:12px;position:relative">${inner}</div>`;
  }
  function docFoot(f, o) {
    f = f || {}; o = o || {};
    const sig = (f.signatures || []).filter(Boolean);
    return `${sig.length && !o.noSign ? `<div class="doc-sign" style="display:flex;gap:28px;margin-top:30px;font-size:10.5px;color:#555;break-inside:avoid">${sig.map(l => `<div style="flex:1;min-width:0"><div style="height:26px"></div><div style="border-top:1px solid #999;padding-top:4px">${esc(l)}</div></div>`).join('')}</div>` : ''}
      ${f.footer || f.pageNo ? `<div class="doc-fmt-foot" style="display:flex;gap:10px;margin-top:14px;padding-top:6px;border-top:1px solid #ddd;font-size:9.5px;color:#666"><span style="flex:1">${esc(f.footer || '')}</span>${f.pageNo ? `<span>Page ${o.page || 1} of ${o.pages || 1}</span>` : ''}</div>` : ''}`;
  }
  function docWatermark(f) { return f && f.watermark ? `<div aria-hidden="true" style="position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;overflow:hidden"><span style="font-size:64px;font-weight:800;color:rgba(0,0,0,.06);transform:rotate(-28deg);white-space:nowrap">${esc(f.watermark)}</span></div>` : ''; }
  function defaultFormat(type, coId) { const l = printFormats(coId).filter(f => f.type === type && f.status === 'Active'); return l.find(f => f.isDefault) || l[0] || null; }

  /* ---------- Maintenance mode ---------- */
  const localStamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
  /* { status: 'off' | 'scheduled' | 'active' | 'ended', m } for the web portal channel. */
  function maintState(channel) {
    const m = (db.appSettings || {}).maintenance;
    if (!m || !m.on || !(m.scope || []).includes(channel || 'web')) return { status: 'off', m };
    const now = localStamp();
    if (m.from && now < m.from) return { status: 'scheduled', m };
    if (m.to && now > m.to) return { status: 'ended', m };
    return { status: 'active', m };
  }
  const fmtLocal = (v) => v ? fmtDate(v.replace('T', ' ')) : 'further notice';
  function resetDb() { localStorage.removeItem(STORE_KEY); localStorage.removeItem(SESSION_KEY); location.href = R('login.html'); }
  const by = (list, id) => (db[list] || []).find(x => x.id === id);
  /* ADM-10: "now" and "today" are taken in the branch timezone of the active context, so validity dates,
   * overlaps and event times follow the branch, not the browser. */
  const nowStamp = () => {
    let tz = 'Asia/Kuwait'; try { tz = ctxTimezone(); } catch (e) { /* data not ready yet */ }
    try {
      const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
      const g = t => (parts.find(x => x.type === t) || {}).value;
      return `${g('year')}-${g('month')}-${g('day')} ${g('hour')}:${g('minute')}`;
    } catch (e) { const d = new Date(); const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; }
  };
  const today = () => nowStamp().slice(0, 10);
  const uid = (p) => p + '_' + Math.random().toString(36).slice(2, 8);

  /* ---------- Prefs (theme, favourites, recents) ---------- */
  /* Language belongs to the browser; favourites, recents and notification state belong to the signed-in user. The theme
     lasts for one sign-in: signing out (and signing in) clears it without repainting the screen being left, so nothing
     flashes; the sign-in page and the next sign-in open in the light theme (resetTheme). */
  const allPrefs = (() => { try { return JSON.parse(localStorage.getItem(PREF_KEY)) || {}; } catch (e) { return {}; } })();
  const prefUser = (() => { try { const x = session(); return x && x.userId; } catch (e) { return null; } })();
  allPrefs.byUser = allPrefs.byUser || {};
  const userPrefs = prefUser ? (allPrefs.byUser[prefUser] = allPrefs.byUser[prefUser] || {}) : {};
  const prefs = new Proxy(allPrefs, {
    get: (t, k) => (k === 'theme' ? t.theme : userPrefs[k]),
    set: (t, k, v) => { if (k === 'theme') t.theme = v; else userPrefs[k] = v; return true; },
  });
  function savePrefs() { localStorage.setItem(PREF_KEY, JSON.stringify(allPrefs)); }
  function resetTheme() { delete allPrefs.theme; savePrefs(); }   // the next page opens light; this one keeps its look until it is left
  document.documentElement.setAttribute('data-theme', prefs.theme || 'light');
  applyBrand();
  new MutationObserver(() => applyBrand()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  /* ---------- Helpers ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ALIAS = { filter: 'funnel', help: 'circle-question-mark' };
  function icon(name, cls) {
    const I = window.ICONS || {}, A = window.ICON_ALIAS || {};
    const inner = I[ALIAS[name] || name] || I[A[name]] || I['circle'] || '';
    const flip = /^(chevrons?|arrow|arrow-big|move|corner-down|corner-up|step)-(left|right)$/.test(name) || /^(undo|redo|undo-2|redo-2|log-in|log-out|reply|forward)$/.test(name) ? ' flip-rtl' : '';
    return `<span class="ico ${cls || ''}${flip}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg></span>`;
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.from((root || document).querySelectorAll(sel)); }
  /* Soft, stable colour per person so avatars are easy to tell apart. */
  function avatarTone(name) { let h = 0; String(name || '').split('').forEach(c => { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return 'av-t' + (h % 8); }
  function initials(name) { return String(name || '?').replace(/^Dr\.?\s*/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase(); }
  function param(name) { return new URLSearchParams(location.search).get(name); }
  /* ADM-10: event times are recorded in the branch timezone of the active context and shown with its zone. */
  const TZ_ABBR = { 'Asia/Kuwait': 'AST', 'Asia/Riyadh': 'AST', 'Asia/Dubai': 'GST', 'Asia/Bahrain': 'AST', 'Asia/Qatar': 'AST', 'Asia/Muscat': 'GST' };
  function ctxTimezone() {
    try { const x = session(); const b = x && x.ctx && (db.branches || []).find(y => y.id === x.ctx.branchId); return (b && effectiveRule('branch_timezone', b.id).value) || 'Asia/Kuwait'; } catch (e) { return 'Asia/Kuwait'; }
  }
  const tzLabel = (tz) => { tz = tz || ctxTimezone(); return TZ_ABBR[tz] ? TZ_ABBR[tz] + ' (' + tz + ')' : tz; };   // no "Asia/Kolkata (Asia/Kolkata)"
  /* fmtWhen: a timestamp with its timezone abbreviation, for history, audit and reports. */
  function fmtWhen(s, tz) { if (!s) return ''; const f = fmtDate(s); return s.length > 10 ? f + ' ' + (TZ_ABBR[tz || ctxTimezone()] || '') : f; }
  function fmtDate(s) {
    if (!s) return '';
    const d = new Date(s.length <= 10 ? s + 'T00:00:00' : s.replace(' ', 'T'));
    if (isNaN(d)) return s;
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const out = String(d.getDate()).padStart(2, '0') + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear();
    return s.length > 10 ? out + ', ' + s.slice(11, 16) : out;
  }

  const STATUS_TONE = {
    'Active': 'ok', 'Success': 'ok', 'Completed': 'ok', 'Logout': 'neutral',
    'Inactive': 'neutral', 'Superseded': 'neutral', 'Draft': 'neutral',
    'Pending activation': 'info', 'Scheduled': 'info', 'Pending separation': 'warn',
    'Locked': 'warn', 'Expiring': 'warn', 'Future': 'info', 'No access': 'warn',
    'Blocked': 'err', 'Suspended': 'warn', 'Escalated': 'err', 'Overdue': 'err', 'Due soon': 'warn', 'Up to date': 'ok', 'Review pending': 'warn', 'Reviewed': 'ok', 'Open': 'err', 'Closed': 'neutral', 'Failure': 'err', 'Denied': 'err', 'Expired': 'err', 'Separated': 'err', 'Revoked': 'neutral',
  };
  function badge(status, label) {
    const tone = STATUS_TONE[status] || 'neutral';
    return `<span class="badge b-${tone}">${esc(label || status)}</span>`;
  }

  /* ---------- Lookups ---------- */
  const L = {
    company: id => by('companies', id),
    branch: id => by('branches', id),
    dept: id => by('departments', id),
    wh: id => by('warehouses', id),
    clinic: id => by('clinics', id),
    role: id => by('roles', id),
    user: id => by('users', id),
    emp: id => by('employees', id),
    account: id => by('accounts', id),
    cName: id => (by('companies', id) || {}).name || '',
    bName: id => (by('branches', id) || {}).name || '',
    dName: id => (by('departments', id) || {}).name || '',
    wName: id => (by('warehouses', id) || {}).name || '',
    clName: id => (by('clinics', id) || {}).name || '',
    rName: id => (by('roles', id) || {}).name || '',
    uName: id => (by('users', id) || {}).displayName || '',
  };
  function tupleText(a, short) {
    const parts = [short ? (L.company(a.companyId) || {}).code : L.cName(a.companyId), short ? (L.branch(a.branchId) || {}).code : L.bName(a.branchId), L.dName(a.deptId)];
    if (a.clinicId) parts.push(L.clName(a.clinicId));
    parts.push(a.warehouseId ? L.wName(a.warehouseId) : 'No warehouse');
    return parts.join(' / ');
  }

  /* ---------- Authorization (Section 11) ---------- */
  function isActiveOn(a, day) {
    day = day || today();
    return a.status === 'Active' && a.from <= day && (!a.to || a.to >= day);
  }
  /* USR-11..USR-14: effective access end = earliest of Active To, account expiry and the HR separation cutoff.
   * HR separation ends access at the end of the last working day (next local midnight) unless HR gave an
   * explicit earlier separation time. Checked on every request, not only at sign-in. */
  function userUsable(u, day) {
    day = day || today();
    if (!u) return { ok: false, why: 'Unknown user' };
    // The access end is shown for every account, also blocked or not yet activated ones.
    const emp = u.type === 'Employee' && u.empId ? L.emp(u.empId) : null;
    const hrCut = emp && !u.hrExempt ? (emp.separationAt ? emp.separationAt.slice(0, 10) : emp.lastWorkingDate) : null;
    const ends = [[u.activeTo, 'Active To'], [u.expiry, 'Account expiry'], [hrCut, 'HR separation']].filter(x => x[0]);
    ends.sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const first = ends[0];
    const end = { endsOn: first ? first[0] : null, endsBy: first ? first[1] : null };
    if (u.blocked) return Object.assign({ ok: false, why: 'Blocked' }, end);
    if (u.status !== 'Active') return Object.assign({ ok: false, why: u.status === 'Pending activation' ? 'Pending activation' : u.status === 'Suspended' ? 'Suspended (unused account)' : u.status === 'Pending approval' ? 'Activation waiting for approval' : 'Inactive' }, end);
    if (u.activationApproval === 'Pending') return Object.assign({ ok: false, why: 'Activation waiting for approval' }, end);   // USR-30
    if (u.activeFrom && u.activeFrom > day) return Object.assign({ ok: false, why: 'Starts ' + fmtDate(u.activeFrom) }, end);
    if (first) {
      // separationAt is an exact time; other dates end at the end of that day.
      const sep = emp && emp.separationAt && first[1] === 'HR separation';
      if (sep ? emp.separationAt <= nowStamp() : first[0] < day) return Object.assign({ ok: false, why: first[1] + ' ' + fmtDate(first[0]), cutoff: first[0], source: first[1] }, end);
    }
    return Object.assign({ ok: true, why: 'Active', cutoff: end.endsOn, source: end.endsBy }, end);
  }
  /* First time a user is found past their cutoff, record it once (actor System) and mark the account inactive. */
  function applyAutoExpiry() {
    let changed = false;
    (db.users || []).forEach(u => {
      if (u.status !== 'Active' || u.blocked) return;
      // USR-28: an account unused beyond the approved limit is suspended until an access review.
      const ia = inactivity(u);
      if (ia && ia.suspend) {
        u.status = 'Suspended'; u.suspendReason = `Not used for ${ia.days} days (limit ${ia.suspD})`;
        u.sessionsRevokedAt = Date.now(); u.updatedBy = 'System'; u.updatedAt = nowStamp(); u.version = (u.version || 1) + 1;
        audit('Account suspended (unused)', 'User', { id: u.id, label: u.login }, [['Status', 'Active', 'Suspended']], { actor: 'System', scope: 'System', source: 'Scheduler', reason: u.suspendReason });
        changed = true; return;
      }
      const v = userUsable(u);
      if (v.ok || !v.source) return;
      u.status = 'Inactive'; u.inactiveReason = v.source === 'HR separation' ? 'Deactivated by HR separation' : 'Account expired';
      u.sessionsRevokedAt = Date.now(); u.updatedBy = 'System'; u.updatedAt = nowStamp(); u.version = (u.version || 1) + 1;
      audit(v.source === 'HR separation' ? 'Deactivated by HR separation' : 'Account expired (automatic)', 'User', { id: u.id, label: u.login }, [['Status', 'Active', 'Inactive']], { actor: 'System', scope: 'System', source: 'Scheduler', reason: v.why });
      changed = true;
    });
    if (changed) save();
  }
  function assignmentUsable(a) {
    const u = L.user(a.userId), c = L.company(a.companyId), b = L.branch(a.branchId), d = L.dept(a.deptId), r = L.role(a.roleId);
    const w = a.warehouseId ? L.wh(a.warehouseId) : null, cl = a.clinicId ? L.clinic(a.clinicId) : null;
    const uv = userUsable(u);
    /* Every reason, in priority order, so the administrator can fix them all at once (why = the first one). */
    const all = [];
    if (!uv.ok) all.push('User: ' + uv.why);
    if (!c || c.status !== 'Active') all.push('Company inactive');
    if (!b || b.status !== 'Active') all.push('Branch inactive');
    if (!d || d.status !== 'Active') all.push('Department inactive');
    if (a.warehouseId && (!w || w.status !== 'Active')) all.push('Warehouse inactive');
    if (a.clinicId && (!cl || cl.status !== 'Active')) all.push('Clinic inactive');
    if (!r || r.status !== 'Active') all.push('Role inactive');
    if (a.status !== 'Active') all.push('Assignment revoked');
    if (a.from > today()) all.push('Starts ' + fmtDate(a.from));
    if (a.to && a.to < today()) all.push('Expired ' + fmtDate(a.to));
    if (all.length) return { ok: false, why: all[0], all };
    return { ok: true, why: 'Active', all: [] };
  }
  const ctxKey = c => [c.companyId, c.branchId, c.deptId, c.clinicId || '', c.warehouseId || ''].join('|');
  function contextsFor(userId) {
    const seen = {};
    db.assignments.filter(a => a.userId === userId && assignmentUsable(a).ok).forEach(a => {
      const k = ctxKey(a);
      if (!seen[k]) seen[k] = { companyId: a.companyId, branchId: a.branchId, deptId: a.deptId, clinicId: a.clinicId, warehouseId: a.warehouseId, isDefault: false, roles: [] };
      seen[k].roles.push(a.roleId);
      if (a.isDefault) seen[k].isDefault = true;
    });
    return Object.values(seen);
  }
  /* MAP-05: combine permissions only for assignments with the exact same context tuple. */
  function permsFor(userId, ctx) {
    const out = {};
    if (!ctx) return out;
    db.assignments.filter(a => a.userId === userId && ctxKey(a) === ctxKey(ctx) && assignmentUsable(a).ok).forEach(a => {
      const r = L.role(a.roleId);
      Object.entries(r.perms || {}).forEach(([opt, acts]) => {
        const o = optionById(opt);
        if (o && o.warehouse && !a.warehouseId) return; // MAP-06
        // USR-29: an expired or suspended licence suspends clinical approval rights (Verify, Approve) outside Administration.
        const ac = o && o.moduleId !== 'admin' && clinicalRightsSuspended(L.user(userId)) ? acts.filter(k => k !== 'approve' && k !== 'verify') : acts;
        out[opt] = Array.from(new Set((out[opt] || []).concat(ac)));
      });
    });
    return out;
  }
  function optionById(id) {
    for (const m of db.modules) for (const s of m.subs) for (const o of s.opts) if (o.id === id) return Object.assign({ moduleId: m.id, subId: s.id }, o);
    return null;
  }
  function can(optId, action) {
    const s = session();
    if (!s || !s.ctx) return false;
    const p = permsFor(s.userId, s.ctx)[optId] || [];
    return p.includes(action || 'view');
  }

  /* ---------- Session ---------- */
  function session() { try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY)); } catch (e) { return null; } }
  /* L-18: a shared-workstation session lives in this browser tab only (sessionStorage), so nothing stays
   * after the browser closes; a personal session stays in localStorage. Every write goes through here. */
  function writeSession(s) {
    const shared = !!(s && s.shared);
    try { (shared ? localStorage : sessionStorage).removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
    (shared ? sessionStorage : localStorage).setItem(SESSION_KEY, JSON.stringify(s));
  }
  function setSession(s) {
    if (s && !s.issuedAt) s.issuedAt = Date.now();
    if (s) s.lastActive = Date.now();
    writeSession(s);
  }
  /* L-19: on a shared workstation, lock and sign-out clear what the previous user worked on
   * (recent screens, patients and records cached in this browser), so the next person cannot see it. */
  const SHARED_CACHE_KEYS = ['orbit.dash.patients', 'orbit.sb.open'];
  function clearSharedCache() {
    SHARED_CACHE_KEYS.forEach(k => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } });
    try { Object.keys(sessionStorage).filter(k => k !== SESSION_KEY).forEach(k => sessionStorage.removeItem(k)); } catch (e) { /* ignore */ }
    prefs.recent = []; savePrefs();
  }
  /* LOG-07/LOG-08: a session ends when it was revoked (password reset, block, "Sign out other sessions")
   * or when it has been idle longer than the Entity Rule. Returns the reason, or null when still valid. */
  function sessionProblem(s) {
    const u = s && L.user(s.userId);
    if (!u) return 'ended';
    if (u.sessionsRevokedAt && (s.issuedAt || 0) < u.sessionsRevokedAt) return 'revoked';
    /* Every sign-in registers its device session (sid 'ss_…'). A session with no sid, or with a sign-in sid that the
     * session list does not know, is not valid. A session ended by its own sign-out reads "You signed out". */
    if (!s.sid) return 'ended';
    { const ds = (db.sessions || []).find(x => x.id === s.sid);
      if (!ds && /^ss_/.test(s.sid)) return 'ended';
      if (ds && ds.status !== 'Active') return ds.endReason === 'Signed out' ? 'signedout' : 'elsewhere'; }
    const lim = sessionLimits(s);
    if (Date.now() > lim.maxEnd) return 'max';
    if (s.lastActive && Date.now() - s.lastActive > lim.idleMin * 60000) return 'idle';
    return null;
  }
  function endSession(why) {
    const s = session(), u = s && L.user(s.userId);
    if (u && why !== 'signedout') audit(why === 'idle' ? 'Session expired (idle)' : why === 'revoked' ? 'Session ended (revoked)' : why === 'max' ? 'Session ended (maximum duration)' : why === 'elsewhere' ? 'Session ended from another device' : 'Session ended', 'Session', { id: u.id, label: u.login }, []);
    if (s && s.sid) endDeviceSession(s.sid, why === 'max' ? 'Maximum session duration' : why === 'idle' ? 'Idle timeout' : 'Ended');
    if (s && s.shared) clearSharedCache();
    clearSession(); try { sessionStorage.clear(); } catch (e) { /* ignore */ }
    location.replace(R('login.html?' + (why === 'idle' ? 'idle=1' : why === 'max' ? 'max=1' : why === 'elsewhere' ? 'elsewhere=1' : why === 'signedout' ? 'out=1' : 'ended=1')));
  }
  function touchSession() { try { const s = session(); if (s) { s.lastActive = Date.now(); writeSession(s); const ds = s.sid && (db.sessions || []).find(x => x.id === s.sid); if (ds) { ds.lastActive = Date.now(); save(); } } } catch (e) { /* ignore */ } }
  function clearSession() { localStorage.removeItem(SESSION_KEY); try { sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ } }
  function me() { const s = session(); return s ? L.user(s.userId) : null; }

  /* AUD-02: unique, increasing event IDs. The counter is stored with the data and never reused. */
  function nextEventId() {
    const top = Math.max(1048, ...db.audit.concat(db.auditArchive || []).map(e => parseInt(String((e && e.id) || '').replace(/^ev_/, ''), 10) || 0));
    db.auditSeq = Math.max(db.auditSeq || 0, top) + 1; return 'ev_' + db.auditSeq;
  }
  function audit(action, entity, rec, changes, extra) {
    const s = session();
    const u = me();
    const ev = Object.assign({
      id: nextEventId(), ts: Date.now(),   // ts: timezone-free time for the AUD-09 thresholds
      at: nowStamp() + ':' + String(new Date().getSeconds()).padStart(2, '0'),
      actor: u ? u.displayName : 'Anonymous', action, entity, recordId: rec.id, record: rec.label,
      scope: s && s.ctx ? [(L.company(s.ctx.companyId) || {}).code, (L.branch(s.ctx.branchId) || {}).code].join(' / ') : '',
      outcome: 'Success', reason: '', source: 'Web 10.20.4.18', changes: changes || [], tz: ctxTimezone(), correlationId: 'COR-' + Date.now().toString(36).toUpperCase(),
    }, extra || {});
    if (isCritical(action, entity, changes) && ev.outcome !== 'Failure' && ev.outcome !== 'Denied') { ev.priority = 'High'; ev.trackingId = ev.trackingId || 'TRK-' + Date.now().toString(36).toUpperCase().slice(-6); }
    sealAudit();
    const prev = (db.audit[0] && db.audit[0].hash) || 'GENESIS';
    ev.prevHash = prev; ev.hash = hashStr(prev + evCore(ev));
    db.audit.unshift(ev); save();
    if (ev.priority === 'High') {
      const hour = db.audit.filter(e => e.priority === 'High' && e.actor === ev.actor && e.ts && Date.now() - e.ts < 3600000).length;
      const lim = Number(effectiveRule('alert_priv_changes', s && s.ctx && s.ctx.branchId).value) || 8;
      if (hour >= lim) raiseAlert('Unusual privileged changes', `${ev.actor} made ${hour} critical changes within one hour.`, 'High', s && s.ctx ? s.ctx.companyId : null);
    }
    return ev;
  }

  /* ---------- Toasts ---------- */
  /* A notification: the state's icon, the message and a close button; it fades away by itself. */
  function toast(msg, kind) {
    let host = $('.toasts');
    if (!host) { host = document.createElement('div'); host.className = 'toasts'; document.body.appendChild(host); }
    const t = document.createElement('div');
    t.className = 'toast' + (kind === 'err' ? ' err' : '');
    t.setAttribute('role', kind === 'err' ? 'alert' : 'status');
    t.innerHTML = `<span class="toast-i">${icon(kind === 'err' ? 'circle-alert' : 'circle-check')}</span><span class="toast-m">${esc(msg)}</span><button type="button" class="toast-x" aria-label="Close" title="Close">${icon('x')}</button>`;
    const go = () => { if (t.classList.contains('out')) return; t.classList.add('out'); setTimeout(() => t.remove(), 200); };
    t.querySelector('.toast-x').addEventListener('click', go);
    host.appendChild(t);
    setTimeout(go, 3600);
  }

  /* ---------- Overlays ---------- */
  function overlay(el, onClose) {
    const scrim = document.createElement('div'); scrim.className = 'scrim';
    document.body.appendChild(scrim); document.body.appendChild(el);
    const close = () => { scrim.remove(); el.remove(); document.removeEventListener('keydown', key); onClose && onClose(); };
    // Escape closes only the panel on top; panels underneath stay open.
    const key = (e) => { if (e.key !== 'Escape') return; const tops = Array.from(document.querySelectorAll('.drawer, .modal, .palette, .menu')); if (tops.length && tops[tops.length - 1] !== el) return; e.stopImmediatePropagation(); close(); };
    scrim.addEventListener('click', close);
    document.addEventListener('keydown', key);
    setTimeout(() => { const f = el.querySelector('input:not([type=hidden]):not([readonly]), select, textarea, button.primary'); f && f.focus(); }, 30);
    return close;
  }
  /* drawer({title, sub, body (html), foot (html), wide, onMount(el, close)}) */
  function drawer(o) {
    const el = document.createElement('aside');
    el.className = 'drawer' + (o.wide ? ' wide' : '') + (o.narrow ? ' narrow' : '');
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = `<div class="drawer-head"><div><h2>${esc(o.title)}</h2>${o.sub ? `<div class="muted small">${o.sub}</div>` : ''}</div>
      <button class="icon-btn x" data-close aria-label="Close">${icon('x')}</button></div>
      <div class="drawer-body">${o.body || ''}</div>${o.foot ? `<div class="drawer-foot">${o.foot}</div>` : ''}`;
    const close = overlay(el, () => { o.onClose && o.onClose(); });
    $$('[data-close]', el).forEach(b => b.addEventListener('click', close));
    o.onMount && o.onMount(el, close);
    requestAnimationFrame(() => sectionTabs(el));
    return { el, close };
  }
  /* confirm({title, body, impact:[...], tone:'danger'|'primary', confirm, reason:true, onConfirm(reason)}) */
  function confirm(o) {
    const el = document.createElement('div');
    el.className = 'modal' + (o.wide ? ' wide' : '');
    el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true');
    const tone = o.tone || 'danger';
    const tileCls = tone === 'danger' ? 'b-err' : tone === 'warn' ? 'b-warn' : 'b-info';
    el.innerHTML = `<div class="m-ico ${tileCls}">${icon(o.icon || (tone === 'danger' ? 'triangle-alert' : 'info'))}</div>
      <h2>${esc(o.title)}</h2><div class="muted">${o.body || ''}</div>
      ${o.impact && o.impact.length ? `<div class="impact"><b>Impact</b><ul>${o.impact.map(i => `<li>${i}</li>`).join('')}</ul></div>` : ''}
      ${o.extra || ''}
      ${o.reason ? `<div class="field" style="margin-top:14px"><label>Reason<span class="req">*</span></label><textarea class="input" data-reason maxlength="500" placeholder="Why is this change needed?"></textarea></div>` : ''}
      <div class="m-foot"><button class="btn" data-cancel>${esc(o.cancel || 'Cancel')}</button>
      <button class="btn ${tone === 'danger' ? 'destructive' : 'primary'}" data-ok ${o.reason ? 'disabled' : ''}>${esc(o.confirm || 'Confirm')}</button></div>`;
    let chosen = false;   // o.onClose runs when the question is dismissed (Cancel, Escape, outside), not after OK
    const close = overlay(el, () => { if (!chosen && o.onClose) o.onClose(); });
    const ok = $('[data-ok]', el), r = $('[data-reason]', el);
    if (r) r.addEventListener('input', () => { ok.disabled = r.value.trim().length < 3; });
    $('[data-cancel]', el).addEventListener('click', close);
    ok.addEventListener('click', () => { chosen = true; const reason = r ? r.value.trim() : ''; close(); if (o.sensitive) reverify(o.title, () => o.onConfirm && o.onConfirm(reason)); else o.onConfirm && o.onConfirm(reason); });
    o.onMount && o.onMount(el, close);
    return close;
  }

  /* ---------- Shell ---------- */
  const ADMIN_OPTS = ['admin.org.company', 'admin.org.rules', 'admin.masters.dept', 'admin.masters.wh', 'admin.security.roles', 'admin.security.users', 'admin.users.hrfeed', 'admin.masters.feed', 'admin.security.mapping', 'admin.reports.view', 'admin.reports.audit', 'admin.system.settings'];
  function hasAnyAdmin() { return ADMIN_OPTS.some(o => can(o, 'view')); }
  /* Screens of a module the user may open (HOM-01: built from permissions, default deny). */
  function moduleScreens(m) {
    return m.subs.map(sb => ({ sub: sb, opts: sb.opts.filter(o => o.page && can(o.id, 'view') && !featureOff(o.id)) })).filter(g => g.opts.length);
  }
  /* Modules with at least one permitted screen. Modules outside have no pages; they open the module overview. */
  /* only modules whose screens are built (inScope not false) appear on Home, the rail and
   * search. Other modules stay in the role and access catalogue until their own is delivered;
   * to add one, build its pages and remove inScope:false for it in data.js. */
  function visibleModules() { return db.modules.filter(m => !m.hidden && (m.status || 'Active') === 'Active' && !featureOff(m.id) && m.inScope !== false && moduleScreens(m).length); }
  /* Sidebar: areas of work in the order a hospital runs, so each role finds its area in one place. */
  const NAV_GROUPS = [['front', 'Front office'], ['clinical', 'Clinical care'], ['revenue', 'Billing and claims'], ['ops', 'Supply and people'], ['quality', 'Quality and experience'], ['admin', 'Administration']];
  /* Screens of any module the user may open, built or planned (planned screens keep their spec path). */
  function navScreens(m) {
    return m.subs.map(sb => ({ sub: sb, opts: sb.opts.filter(o => o.nav !== false && (o.page || o.spec) && can(o.id, 'view') && !featureOff(o.id)) })).filter(g => g.opts.length);
  }
  /* A module's Overview: its own figures. Administration keeps its charts on Home's admin view; approvals stay on admin.html. */
  const ovLink = m => m.id === 'admin' ? 'home.html?m=admin' : 'overview.html?m=' + encodeURIComponent(m.id);
  function navModules() { return db.modules.filter(m => !m.hidden && (m.status || 'Active') === 'Active' && !featureOff(m.id) && navScreens(m).length); }
  function moduleOf(o) {
    if (o.module) return db.modules.find(m => m.id === o.module) || null;
    if (/(^|\/)module\.html$/.test(relPath())) { const id = new URLSearchParams(location.search).get('m'); const pm = db.modules.find(m => m.id === id); if (pm) return pm; }   // planned-module screens
    if (o.opt) { const x = optionById(o.opt); if (x) return db.modules.find(m => m.id === x.moduleId) || null; }
    if (o.active) return db.modules.find(m => m.home === o.active || m.subs.some(sb => sb.opts.some(x => x.page === o.active))) || null;
    return null;
  }

  function maintenanceScreen(m) {
    document.body.innerHTML = `<div class="maint-screen"><div class="maint-card">
      <img src="${esc(brandLogo())}" alt="" class="maint-logo">
      <div class="m-ico b-warn">${icon('construction')}</div>
      <h1>Under maintenance</h1>
      <p>${esc(m.msgEn || 'The system is under maintenance.')}</p>
      ${m.msgAr ? `<p dir="rtl" lang="ar" class="maint-ar">${esc(m.msgAr)}</p>` : ''}
      <div class="maint-when">${icon('clock')}<span>Expected back: <b>${esc(fmtLocal(m.to))}</b></span></div>
      <div><button class="btn" id="maintOut">${icon('log-out')} Sign out</button></div>
      <div class="xs muted" style="margin-top:14px">${esc(brandName())} · Contact the IT helpdesk if this is urgent.</div>
    </div></div>`;
    document.title = 'Under maintenance · ' + brandName();
    $('#maintOut').addEventListener('click', () => { clearSession(); location.href = R('login.html'); });
  }

  /* page({ title, subtitle, opt (required option id), module, active, crumbs, actions (html), body (html), wide, noSide }) */
  function page(o) {
    const s = session();
    const here = relPath();
    if (!s) { location.replace(R('login.html?next=' + encodeURIComponent(here + location.search))); return false; }
    const why = sessionProblem(s);
    if (why) { endSession(why); return false; }
    touchSession();
    if (!s.ctx) { location.replace(R('context.html')); return false; }
    const u = me();
    if (!u || u.status !== 'Active' || u.blocked) { clearSession(); location.replace(R('login.html?ended=1')); return false; }
    // HOM-06: context may have become invalid during the session.
    const valid = contextsFor(u.id).some(c => ctxKey(c) === ctxKey(s.ctx));
    if (!valid) { s.ctx = null; setSession(s); location.replace(R('context.html?invalid=1')); return false; }
    // Maintenance mode: only exempt roles keep working; everybody else sees the maintenance screen.
    const ms = maintState('web');
    const myRoles = (contextsFor(u.id).find(c => ctxKey(c) === ctxKey(s.ctx)) || {}).roles || [];
    const exempt = myRoles.some(r => (ms.m && ms.m.exemptRoles || []).includes(r));
    if (ms.status === 'active' && !exempt) { maintenanceScreen(ms.m); return false; }
    const maintBanner = ms.status === 'active'
      ? `<div class="banner warn" style="margin-bottom:14px">${icon('construction')}<span><b>Maintenance mode is on</b> until ${esc(fmtLocal(ms.m.to))}. Other users see the maintenance screen; your role is exempt.</span>${can('admin.system.settings', 'view') ? `<a class="btn sm" href="${R('settings.html?tab=maint')}">Manage</a>` : ''}</div>`
      : ms.status === 'scheduled' ? `<div class="banner info" style="margin-bottom:14px">${icon('calendar-clock')}<span><b>Planned maintenance</b> from ${esc(fmtLocal(ms.m.from))} to ${esc(fmtLocal(ms.m.to))}. Save your work before it starts.</span></div>` : '';
    const mod = moduleOf(o);
    // HOM-05: never rely on a hidden menu; check the option on the page itself.
    if (o.opt && featureOff(o.opt)) { location.replace(R('access-denied.html?off=1&from=' + encodeURIComponent(o.title))); return false; }
    if (o.opt && !can(o.opt, 'view')) { location.replace(R('access-denied.html?from=' + encodeURIComponent(o.title))); return false; }
    if (!o.opt && mod && !moduleScreens(mod).length && !navScreens(mod).length) { location.replace(R('access-denied.html?from=' + encodeURIComponent(o.title))); return false; }
    if (o.opt) trackRecent(o.title, here + location.search);

    const ctx = s.ctx;
    const mods = visibleModules();
    const activeKey = o.active || here;
    const co = L.company(ctx.companyId) || {}, br = L.branch(ctx.branchId) || {};
    const isOn = (x) => x.page === activeKey || x.id === o.opt;
    /* One sidebar: brand, Home, then the user's modules grouped by area of work, then preferences and the user.
     * Every entry comes from permissions (default deny): a role sees only its own areas, modules and screens.
     * Modules whose screens are specified in their own open the planned-module page (module.html). */
    const multiCtx = contextsFor(s.userId).length > 1;   // Change appears only when the user has another context to go to
    const qp = new URLSearchParams(location.search);
    const onPlanned = /(^|\/)module\.html$/.test(here);
    const navMods = navModules();
    const optHref = (m, x) => x.page ? R(x.page) : R('module.html?m=' + m.id + '&s=' + x.id);
    const optOn = (m, x) => x.page ? isOn(x) : onPlanned && qp.get('m') === m.id && qp.get('s') === x.id;
    const ovHref = m => R(ovLink(m));
    const ovOn = m => m.id === 'admin' ? (here === 'home.html' && qp.get('m') === 'admin') : (here === 'overview.html' && qp.get('m') === m.id);
    /* The menu shows Home alone, or Home and the one module being worked in (picking another module on Home swaps it). */
    const curMod = mod ? navMods.find(m => m.id === mod.id) || null : null;
    const aprOn = here === 'admin.html';
    const aprLink = m => m.id === 'admin' ? `<a href="${R('admin.html')}" class="sb-link ${aprOn ? 'on' : ''}" title="Approvals">${icon('inbox')}<span>Approvals</span>${pendN ? `<span class="count">${pendN}</span>` : ''}</a>` : '';
    const pendN = pendingFor().length;
    /* Users manage their own menu: modules (one open at a time) and the screen groups inside a module collapse.
     * What the user opens or closes is remembered; the branch holding the current page always opens. "Setup and
     * reports" starts closed: it is used less often than the work screens. */
    let navState = {};
    try { navState = JSON.parse(localStorage.getItem('orbit.sb.state') || '{}') || {}; } catch (e) { navState = {}; }
    navState.s = navState.s || {};
    const isSetupSub = sb => /\.(setup|reports)$/.test(sb.id) || /setup|reports/i.test(sb.name);
    const subHas = (m, g) => g.opts.some(x => optOn(m, x));
    const subOpen = (m, g) => subHas(m, g) || (g.sub.id in navState.s ? navState.s[g.sub.id] : !isSetupSub(g.sub));
    /* Settings opens as a group: each section is its own screen. */
    const settingsNav = (m, x) => { const tabs = settingsTabsFor(), here0 = isOn(x), cur = qp.get('tab') || (tabs[0] || [])[0];
      const open = here0 || !!navState.s['nest-settings'];
      return `<details class="sb-sg sb-nest" data-s="nest-settings" ${open ? 'open' : ''}><summary class="sb-link sb-nest-h${here0 ? ' cur' : ''}" title="${esc(x.name)}">${icon(x.icon || 'settings')}<span>${esc(x.name)}</span>${icon('chevron-down', 'sb-chev')}</summary>
        <div class="sb-nest-b">${tabs.map(t => { const on = here0 && cur === t[0]; return `<a href="${R('settings.html?tab=' + t[0])}" class="sb-link ${on ? 'on' : ''}"${on ? ' aria-current="page"' : ''} title="${esc(t[1])}">${icon(t[2])}<span>${esc(t[1])}</span></a>`; }).join('')}</div></details>`; };
    const linkHtml = (m, x) => x.id === 'admin.system.settings' ? settingsNav(m, x) : `<a href="${optHref(m, x)}" class="sb-link ${optOn(m, x) ? 'on' : ''}"${optOn(m, x) ? ' aria-current="page"' : ''} title="${esc(x.name)}">${icon(x.icon || 'circle')}<span>${esc(x.name)}</span></a>`;
    /* Each group of the menu has its own icon: beside its heading when the menu is open, and as its tile in the collapsed rail. */
    const GROUP_ICON = { 'admin.org': 'network', 'admin.masters': 'database', 'admin.security': 'user-cog', 'admin.reports': 'chart-pie', 'admin.system': 'monitor-cog' };
    const groupIcon = (m, sb) => GROUP_ICON[sb.id] || (/\.reports$/.test(sb.id) ? 'chart-pie' : isSetupSub(sb) ? 'settings-2' : m.icon);
    /* Inside a module a group of one screen has no heading (it read Cashier over Cashier and Shift): a line sets it apart. */
    const subHtml = (m, top) => navScreens(m).map(g => !top && g.opts.length === 1 ? `<div class="sb-one">${linkHtml(m, g.opts[0])}</div>` : `<details class="sb-sg${top ? ' sb-sg-top' : ''}${top && subHas(m, g) ? ' cur' : ''}" data-s="${esc(g.sub.id)}" ${subOpen(m, g) ? 'open' : ''}>
        <summary class="${top ? 'sb-label' : 'sb-sublabel'} sb-sum">${top ? icon(groupIcon(m, g.sub), 'sb-gi') : ''}<span class="sb-gn">${esc(g.sub.name)}</span><span class="sb-n">${g.opts.length}</span>${icon('chevron-down', 'sb-chev')}</summary>
        <div class="sb-sg-b">${top ? `<div class="sb-fly-h">${esc(g.sub.name)}</div>` : ''}${g.opts.map(x => linkHtml(m, x)).join('')}</div></details>`).join('');
    let navHtml;
    if (!curMod) {
      navHtml = '';   // Home (and any page outside a module): no module in the menu
    } else if (navMods.length === 1) {
      /* One module: its screen groups are the menu (no extra level), each group collapsible. */
      const m = curMod;
      const ov = `<a href="${ovHref(m)}" class="sb-link ${ovOn(m) ? 'on' : ''}" title="Overview">${icon('layout-dashboard')}<span>Overview</span></a>` + ((approvalRequired() || pendN) ? aprLink(m) : '');
      navHtml = ov + subHtml(m, true);
    } else {
      let openId = null;
      try { openId = localStorage.getItem('orbit.sb.open'); } catch (e) { /* ignore */ }
      const activeMod = curMod;
      openId = curMod.id;
      navHtml = NAV_GROUPS.map(([gid, gname]) => {
        const list = [curMod].filter(m => (m.group || 'admin') === gid);
        if (!list.length) return '';
        /* No heading over an area: it would write a name twice (Administration over Administration). A line divides
         * the areas; the area is still named for screen readers. */
        return `<div class="sb-grp" data-g="${gid}" role="group" aria-label="${esc(gname)}">` + list.map(m => {
          const planned = m.inScope === false;
          const badge = m.id === 'admin' && pendN ? `<span class="count">${pendN}</span>` : '';
          return `<details class="sb-acc${activeMod === m ? ' cur' : ''}" data-m="${esc(m.id)}" ${openId === m.id ? 'open' : ''}>
            <summary class="sb-link sb-modrow" title="${esc(m.name)}">${icon(m.icon)}<span>${esc(m.short || m.name)}</span>${badge}${icon('chevron-down', 'sb-chev')}</summary>
            <div class="sb-sub"><div class="sb-fly-h">${esc(m.name)}</div><a href="${ovHref(m)}" class="sb-link ${ovOn(m) ? 'on' : ''}" title="Overview">${icon('layout-dashboard')}<span>Overview</span></a>${aprLink(m)}${subHtml(m, false)}</div></details>`;
        }).join('') + '</div>';
      }).join('');
    }
    const navTools = `<div class="sb-tbar"><label class="sb-find">${icon('search')}<input id="sbFind" type="search" placeholder="Find in menu" aria-label="Find a screen in the menu" autocomplete="off"></label>
      <button type="button" class="sb-tb" id="sbAll" title="Collapse all" aria-label="Collapse all">${icon('chevrons-down-up')}</button></div>`;
    const side = `<aside class="sb" aria-label="Navigation">
        <a class="sb-brand" href="${R('home.html')}"><img src="${esc(brandLogoDark())}" alt=""><span><b class="sb-word">${brandName() === 'Tibbi Orbit' ? '<strong>TIBBI</strong> ORBIT' : esc(brandName())}</b><small>Hospital administration</small></span></a><button class="icon-btn sb-close" id="sbClose" type="button" aria-label="Close menu" title="Close menu">${icon('x')}</button>
        <button class="sb-mini-btn" id="sbMini" type="button" aria-label="Collapse menu" title="Collapse menu (Ctrl+B)">${icon('panel-left-close', 'flip-rtl')}</button>
        ${curMod ? navTools : ''}
        <nav class="sb-nav">
          <a href="${R('home.html')}" class="sb-link ${/home\.html$/.test(here) && !qp.get('m') ? 'on' : ''}" title="Home">${icon('house')}<span>Home</span></a>
          ${navHtml}
          <div class="sb-none hidden" id="sbNone">No screen matches. Try another word, or press Ctrl+K to search everything.</div>
        </nav>
        <div class="sb-foot">
          <div class="sb-tools">
            ${window.I18N ? I18N.switchHtml('sb-tool') : ''}
            <button class="sb-tool" id="lockBtn" aria-label="Lock screen" title="Lock screen (Ctrl+L)">${icon('lock-keyhole')}</button>
            <button class="sb-tool" id="themeBtn" aria-label="Switch light or dark" title="Light or dark">${icon(prefs.theme === 'dark' ? 'sun' : 'moon')}</button>
          </div>
          <div class="sb-card sb-card-ctx"><button class="sb-ctx" id="ctxBtn" title="Switch context" aria-haspopup="dialog">
          <span class="sb-ctx-ico">${icon('hospital')}</span>
          <span class="sb-ctx-t"><b title="${esc(co.code)}">${esc(br.name || co.name)}</b><small>${esc(co.code || '')} · ${esc(L.dName(ctx.deptId))}${ctx.warehouseId ? ' · ' + esc(L.wName(ctx.warehouseId)) : ''}</small></span>
          ${icon('chevrons-up-down', 'mute')}
        </button></div>
        </div>
      </aside>`;
    const crumbs = o.crumbs ? o.crumbs.map(([t, h]) => [t, h ? (/^(https?:|\.\.|\/)/.test(h) ? h : R(h)) : null])
      : [['Home', R('home.html')]].concat(mod ? [[mod.name, mod.home && mod.home !== here && visibleModules().length > 1 ? R(mod.home) : null]] : []).concat(mod && mod.home === here ? [] : [[o.title, null]])
        .filter((c, i, a) => !(i > 0 && c[0] === a[i - 1][0]));   // no "Home > Home"
    if (crumbs.length === 1) crumbs[0][1] = null;
    // Detail screens (a record opened from a list) get a back link to that list: the same link as its breadcrumb.
    const backTo = crumbs.length >= 4 && crumbs[crumbs.length - 2][1] ? crumbs[crumbs.length - 2] : null;
    document.body.innerHTML = `
    <div class="shell v3">
      ${side}
      <div class="main">
        ${s.emergency ? `<div class="em-bar" role="alert">${icon('siren')}<span class="grow"><b>Emergency administrator access.</b> Opened by ${esc(s.emergency.by)} · ends ${esc(new Date(sessionLimits(s).maxEnd).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))}. Security staff were alerted and every action is recorded for the post-use review.</span><button class="btn sm" id="emEnd">${icon('log-out')} End emergency access</button></div>` : ''}
        <header class="top">
          <button class="icon-btn menu-toggle" id="menuToggle" aria-label="Menu">${icon('menu')}</button>
          <div class="crumbs">${crumbs.map(([t, h]) => h ? `<a href="${h}">${esc(t)}</a>` : `<span>${esc(t)}</span>`).join(icon('chevron-right', 'mute'))}</div>
          <div class="grow"></div>
          ${multiCtx ? `<button type="button" class="top-cx" id="topCtx" aria-haspopup="dialog" title="${esc([co.name, br.name, L.dName(ctx.deptId)].filter(Boolean).join(' › ') + (ctx.warehouseId ? ' · ' + L.wName(ctx.warehouseId) : ''))}">${icon('hospital')}<span class="top-cx-t"><bdi class="top-cx-co">${esc(co.name || '')}</bdi>${icon('chevron-right', 'mute flip-rtl top-cx-co')}<bdi>${esc(br.name || '')}</bdi>${icon('chevron-right', 'mute flip-rtl')}<bdi>${esc(L.dName(ctx.deptId) || '')}</bdi>${ctx.warehouseId ? `<span class="top-cx-wh"> · <bdi>${esc(L.wName(ctx.warehouseId))}</bdi></span>` : ''}</span><span class="top-cx-ch">Change</span></button>` : ''}
          <span class="top-ctx small muted">${icon('clock')} ${esc(tzLabel())}</span>
          <button class="icon-btn top-ib" id="gsearch" type="button" aria-label="Search screens" title="Search screens (Ctrl+K)">${icon('search')}</button>
          <button class="icon-btn top-ib" aria-label="Notifications" id="bellBtn">${icon('bell')}${prefs.notifSeen ? '' : '<span class="dot"></span>'}</button>
          <button class="top-me" id="meBtn" type="button" aria-haspopup="menu" aria-label="My account" title="${esc(u.displayName)} · ${esc(rolesLabel(u.id, ctx))}"><span class="avatar ${avatarTone(u.displayName)}" translate="no">${avatarIn(u)}</span><span class="top-me-t"><b>${esc(u.displayName)}</b><small>${esc(rolesLabel(u.id, ctx))}</small></span>${icon('chevron-down', 'mute')}</button>
        </header>
        <main class="content ${o.wide ? 'full' : ''}" id="content">
          ${backTo ? `<a class="ph-back" href="${backTo[1]}">${icon('arrow-left', 'flip-rtl')}<span>Back to ${esc(backTo[0])}</span></a>` : ''}
          <div class="page-head"><div class="grow">
            <h1>${esc(o.title)}</h1>${o.subtitle ? `<div class="ph-sub">${o.subtitle}</div>` : ''}</div>
            <div class="actions">${o.actions || ''}</div></div>
          ${maintBanner}<div id="page">${o.body || ''}</div>
        </main>
      </div>
    </div>`;
    $('#ctxBtn').addEventListener('click', openContextSwitcher);
    if (multiCtx) $('#topCtx').addEventListener('click', openContextSwitcher);   // one context: no pill (the account menu shows it)
    document.body.classList.toggle('live-on', navModules().some(m => m.id !== 'admin'));   // simulated activity messages only outside the admin-only scope
    /* Collapsed menu: the Settings gear opens the Settings screen (its sections are listed there). */
    $$('.sb-nest > summary').forEach(sm => sm.addEventListener('click', e => { if (document.body.classList.contains('sb-mini') && matchMedia('(min-width: 1101px)').matches) { e.preventDefault(); location.href = R('settings.html'); } }));
    if (!document.querySelector('link[href*="fix-shell.css"]')) { const lk = document.createElement('link'); lk.rel = 'stylesheet'; lk.href = R('assets/fix-shell.css' + (((document.querySelector('script[src*="assets/ui.js"]') || {}).src || '').replace(/^[^?]*/, ''))); document.head.appendChild(lk); }
    /* The menu shows a fade at its bottom edge while more entries are hidden below. */
    { const nv = $('.sb-nav'); if (nv) { const cue = () => nv.classList.toggle('more-below', nv.scrollHeight - nv.scrollTop - nv.clientHeight > 4);
      nv.addEventListener('scroll', cue, { passive: true }); window.addEventListener('resize', cue); nv.addEventListener('toggle', () => requestAnimationFrame(cue), true); requestAnimationFrame(cue); } }
    const flip =() => { prefs.theme = prefs.theme === 'dark' ? 'light' : 'dark'; savePrefs(); document.documentElement.setAttribute('data-theme', prefs.theme); $('#themeBtn').innerHTML = icon(prefs.theme === 'dark' ? 'sun' : 'moon'); };
    $('#themeBtn').addEventListener('click', flip);
    /* Sidebar behaviour (see the rendering above). */
    const saveNav = () => { try { localStorage.setItem('orbit.sb.state', JSON.stringify(navState)); } catch (e) { /* ignore */ } };
    const isMini = () => document.body.classList.contains('sb-mini');
    let finding = false;   // while filtering or switching the rail, opening and closing is not remembered
    const allBtn = $('#sbAll');
    const syncAll = () => {
      if (!allBtn) return;
      const anyOpen = $$('.sb-acc[open], .sb-sg[open]').length > 0;
      allBtn.innerHTML = icon(anyOpen ? 'chevrons-down-up' : 'chevrons-up-down');
      const t = anyOpen ? 'Collapse all' : 'Expand all'; allBtn.title = t; allBtn.setAttribute('aria-label', t);
    };
    $$('.sb-sg').forEach(d => d.addEventListener('toggle', () => { if (finding || isMini()) return; navState.s[d.dataset.s] = d.open; saveNav(); syncAll(); }));
    /* Collapsed rail: every entry is a tile with its name under it. A module (or group of screens) opens a list beside
     * it, headed by its name, on hover or click, so a screen is always seen together with the module it belongs to. */
    const wide = window.matchMedia('(min-width: 1101px)');
    const isRail = () => isMini() && wide.matches;
    const FLY = '.sb-acc, .sb-sg-top';
    const placeFly = d => {
      const r = d.querySelector(':scope > summary').getBoundingClientRect(), list = d.querySelector(':scope > .sb-sub, :scope > .sb-sg-b');
      list.style.top = Math.max(8, Math.min(r.top - 8, innerHeight - Math.min(list.scrollHeight, innerHeight * 0.8) - 8)) + 'px';
    };
    const closeFlys = keep => $$(FLY).forEach(x => { if (x !== keep) x.open = false; });
    let flyT = 0;
    const openFly = d => { clearTimeout(flyT); closeFlys(d); d.open = true; placeFly(d); };
    $$(FLY).forEach(d => {
      d.addEventListener('mouseenter', () => { if (isRail()) openFly(d); });
      d.addEventListener('mouseleave', () => { if (!isRail()) return; clearTimeout(flyT); flyT = setTimeout(() => { d.open = false; }, 220); });
      d.querySelector(':scope > summary').addEventListener('click', e => { if (isRail()) { e.preventDefault(); openFly(d); } });
      d.addEventListener('focusout', e => { if (isRail() && e.relatedTarget && !d.contains(e.relatedTarget)) d.open = false; });
    });
    document.addEventListener('click', e => { if (isRail() && !e.target.closest(FLY)) closeFlys(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && isRail()) closeFlys(); });
    /* Modules: one open at a time, remembered between pages. */
    $$('.sb-acc').forEach(d => d.addEventListener('toggle', () => {
      if (d.open && !finding) { $$('.sb-acc').forEach(x => { if (x !== d) x.open = false; }); if (!isMini()) { try { localStorage.setItem('orbit.sb.open', d.dataset.m); } catch (e) { /* ignore */ } } }
      if (d.open && isRail()) placeFly(d);
      syncAll();
    }));
    /* Collapse all / expand all. */
    if (allBtn) allBtn.addEventListener('click', () => {
      const anyOpen = $$('.sb-acc[open], .sb-sg[open]').length > 0;
      if (anyOpen) $$('.sb-acc, .sb-sg').forEach(d => { d.open = false; });
      else { $$('.sb-sg').forEach(d => { d.open = true; }); const cur = $('.sb-acc.cur') || $('.sb-acc'); if (cur) cur.open = true; }
      syncAll();
    });
    syncAll();
    /* Find in menu: shows only matching screens and opens their groups; clearing restores the menu as it was. */
    const find = $('#sbFind');
    if (find) {
      let before = null;
      /* Matching text is marked in the screen names and the group names (a different look from the active screen). */
      const unmark = () => $$('.sb-nav mark.sb-hl').forEach(m => { const p = m.parentNode; p.replaceChild(document.createTextNode(m.textContent), m); p.normalize(); });
      const markIn = (el, q) => {
        const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('.ico, svg, .sb-tip, .badge, .count') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
        let n; const hits = [];
        while ((n = w.nextNode())) { const i = n.nodeValue.toLowerCase().indexOf(q); if (i >= 0) hits.push([n, i]); }
        hits.forEach(([t, i]) => { const r = t.splitText(i); r.splitText(q.length); const m = document.createElement('mark'); m.className = 'sb-hl'; m.textContent = r.nodeValue; r.parentNode.replaceChild(m, r); });
      };
      const run = () => {
        const q = find.value.trim().toLowerCase();
        unmark();
        const dets = $$('.sb-nav details');
        if (q && !before) before = dets.map(d => d.open);
        finding = true;
        if (!q) {
          $$('.sb-nav .sb-link, .sb-nav details').forEach(x => { x.hidden = false; });
          if (before) dets.forEach((d, i) => { d.open = before[i]; });
          before = null; $('#sbNone').classList.add('hidden');
          $$('.sb-nav .sb-grp, .sb-nav .sb-one').forEach(x => { x.hidden = false; });
        } else {
          let hits = 0;
          dets.forEach(d => { d.hidden = false; });
          $$('.sb-nav a.sb-link').forEach(a => {
            const mod = a.closest('.sb-acc'), nest = a.closest('.sb-nest'), modName = (mod ? mod.querySelector('summary').textContent.toLowerCase() : '') + (nest ? ' ' + nest.querySelector('summary').textContent.toLowerCase() : '');
            const ok = a.textContent.toLowerCase().includes(q) || modName.includes(q);
            a.hidden = !ok; if (ok) hits++;
          });
          dets.forEach(d => { const any = $$('a.sb-link', d).some(a => !a.hidden); d.hidden = !any; d.open = any; });
          $$('.sb-nav .sb-grp, .sb-nav .sb-one').forEach(x => { x.hidden = !$$('a.sb-link', x).some(a => !a.hidden); });   // no divider without a match
          $('#sbNone').classList.toggle('hidden', hits > 0);
          $$('.sb-nav a.sb-link').filter(x => !x.hidden).forEach(x => markIn(x, q));
          $$('.sb-nav details').filter(d => !d.hidden).forEach(d => { const sm = d.querySelector(':scope > summary'); if (sm) markIn(sm, q); });
        }
        setTimeout(() => { finding = false; syncAll(); }, 0);
      };
      find.addEventListener('input', run);
      find.addEventListener('keydown', e => {
        if (e.key === 'Escape') { find.value = ''; run(); }
        if (e.key === 'Enter') { const a = $$('.sb-nav a.sb-link').find(x => !x.hidden && x.offsetParent); if (a) location.href = a.href; }
      });
    }
    /* Collapse the whole sidebar to an icon rail (desktop); remembered. Ctrl+B toggles it. In the rail every list stays
     * closed until asked for; the open sidebar gets its own open and closed sections back. */
    const railState = () => {
      finding = true;
      if (isRail()) {
        $$('.sb-sg').forEach(d => { if (!d.dataset.was) d.dataset.was = d.open ? '1' : '0'; d.open = !d.classList.contains('sb-sg-top'); });
        $$('.sb-acc[open]').forEach(x => { x.open = false; });
        $$('.sb-nav [title]').forEach(x => { if (x.title) { x.dataset.sbtip = x.title; x.removeAttribute('title'); } });   // the names show: no browser tooltip over the list
      } else {
        $$('.sb-sg').forEach(d => { if (d.dataset.was) { d.open = d.dataset.was === '1'; d.dataset.was = ''; } });
        const cur = $('.sb-acc.cur'); if (cur) cur.open = true;
        $$('.sb-nav [data-sbtip]').forEach(x => { if (!x.title) x.title = x.dataset.sbtip; });
      }
      setTimeout(() => { finding = false; syncAll(); }, 0);
    };
    const setMini = on => {
      document.body.classList.toggle('sb-mini', on);
      try { localStorage.setItem('orbit.sb.mini', on ? '1' : '0'); } catch (e) { /* ignore */ }
      const b = $('#sbMini');
      if (b) { const t = on ? 'Expand menu' : 'Collapse menu'; b.title = t + ' (Ctrl+B)'; b.setAttribute('aria-label', t); b.setAttribute('aria-expanded', String(!on)); b.innerHTML = icon(on ? 'panel-left-open' : 'panel-left-close', 'flip-rtl'); }
      railState();
    };
    wide.addEventListener('change', () => { if (isMini()) railState(); });
    const mb = $('#sbMini'); if (mb) mb.addEventListener('click', e => { e.stopPropagation(); setMini(!isMini()); });
    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'b' && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) { e.preventDefault(); setMini(!isMini()); }
    });
    try { if (localStorage.getItem('orbit.sb.mini') === '1') setMini(true); } catch (e) { /* ignore */ }
    { const on = $('.sb-nav .sb-link.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' }); }
    const lb = $('#lockBtn'); if (lb) lb.addEventListener('click', () => lockScreen('Quick lock'));
    document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'L' || e.key === 'l')) { e.preventDefault(); lockScreen('Keyboard shortcut'); } });
    const eb = $('#emEnd'); if (eb) eb.addEventListener('click', () => confirm({ title: 'End emergency access?', body: 'The emergency session ends now. Security staff complete the post-use review.', tone: 'warn', icon: 'siren', confirm: 'End emergency access', onConfirm: () => { const u = me(); const use = (db.emergencyUses || []).find(x => x.status === 'Active'); if (use) { use.status = 'Ended'; use.endedAt = nowStamp(); } audit('Emergency access ended', 'Session', { id: u.id, label: u.login }, [], { reason: 'Ended by the user' }); signOutClean('out=1'); } }));
    /* Small screens: the sidebar opens over the page. It closes with its X button, a tap on the dimmed page, or Escape. */
    const sbScrim = document.createElement('div'); sbScrim.className = 'sb-scrim'; document.body.appendChild(sbScrim);
    const setNav = (open) => { document.body.classList.toggle('nav-open', open); $('#menuToggle').setAttribute('aria-expanded', open ? 'true' : 'false'); if (!open && document.activeElement && $('.sb') && $('.sb').contains(document.activeElement)) $('#menuToggle').focus(); };
    $('#menuToggle').setAttribute('aria-expanded', 'false');
    $('#menuToggle').addEventListener('click', () => setNav(!document.body.classList.contains('nav-open')));
    $('#sbClose').addEventListener('click', () => setNav(false));
    sbScrim.addEventListener('click', () => setNav(false));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented && document.body.classList.contains('nav-open') && !document.querySelector('.drawer, .modal, .palette, .menu')) setNav(false); }, true);   // capture: runs before a menu or panel on top removes itself, so Escape closes only the top layer
    /* Small screens: the breadcrumb is one swipeable line, opened at its end so the current page shows. */
    const crumbBar = $('.top .crumbs');
    const crumbFit = () => { if (!crumbBar) return; const over = crumbBar.scrollWidth > crumbBar.clientWidth + 1; crumbBar.classList.toggle('ovf', over); if (over) crumbBar.scrollLeft = document.documentElement.dir === 'rtl' ? -crumbBar.scrollWidth : crumbBar.scrollWidth; };
    requestAnimationFrame(crumbFit); window.addEventListener('resize', crumbFit);
    $('#bellBtn').addEventListener('click', openNotifications);
    $('#meBtn').addEventListener('click', (e) => openUserMenu(e.currentTarget));
    $('#gsearch').addEventListener('click', openPalette);
    document.addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); } });
    startIdleTimer();
    return true;
  }

  /* Global search: patients (by name, MRN, Civil ID, mobile) and permitted screens. */
  /* patient lists are outside this document, so search covers permitted screens only. */
  function patientHref() { return null; }
  function openPalette() {
    if ($('.palette')) return;
    const el = document.createElement('div');
    el.className = 'palette'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = `<div class="p-in">${icon('search')}<input placeholder="Search screens" aria-label="Search"><button type="button" class="icon-btn p-close" aria-label="Close search" title="Close (Esc)">${icon('x')}</button></div><div class="p-list"></div>
      <div class="p-foot"><span><span class="kbd">↑</span> <span class="kbd">↓</span> to move</span><span><span class="kbd">Enter</span> to open</span><span class="grow"></span><span>Results are limited to your permissions</span></div>`;
    const close = overlay(el);
    $('.p-close', el).addEventListener('click', () => close());
    const input = $('input', el), list = $('.p-list', el);
    let items = [], cur = 0;
    const screens = visibleModules().reduce((acc, m) => acc.concat(moduleScreens(m).reduce((a, g) => a.concat(g.opts.filter(x => x.nav !== false).map(x => ({ t: x.name, s: m.name, href: R(x.page), ic: x.icon || m.icon }))), [])), [{ t: 'Home', s: 'Tibbi Orbit', href: R('home.html'), ic: 'house' }]);
    function draw() {
      const q = input.value.trim().toLowerCase();
      const pts = (db.patients && patientHref({ id: '' }) !== null) ? db.patients.filter(p => !q || [p.name, p.mrn, p.civilId, p.mobile, p.nameAr].join(' ').toLowerCase().includes(q)).slice(0, q ? 7 : 4) : [];
      const recent = (prefs.recent || []).slice(0, 4).map(r => ({ t: r.title, s: 'Recent', href: R(r.href), ic: 'history' }));
      const scr = q ? screens.filter(x => (x.t + ' ' + x.s).toLowerCase().includes(q)).slice(0, 8) : recent.concat(screens.filter(x => !recent.some(r => r.t === x.t))).slice(0, 6);
      items = pts.map(p => ({ href: patientHref(p), html: `<span class="avatar sm ${p.gender === 'Female' ? 'av-f' : 'av-m'}">${initials(p.name)}</span><div class="grow"><b>${esc(p.name)}</b><small>${esc(p.mrn)} · ${esc(p.gender || '')}${p.dob ? ' · ' + ageOf(p.dob) : ''} · ${esc(p.mobile || 'no mobile')}</small></div>${p.allergies && p.allergies.length ? '<span class="badge b-err">Allergy</span>' : ''}` }))
        .concat(scr.map(x => ({ href: x.href, html: `${icon(x.ic)}<div class="grow"><b>${esc(x.t)}</b><small>${esc(x.s)}</small></div>${icon('arrow-right', 'mute')}` })));
      cur = Math.min(cur, Math.max(0, items.length - 1));
      list.innerHTML = (pts.length ? `<div class="p-group">Patients</div>` + items.slice(0, pts.length).map((it, i) => `<div class="p-item ${i === cur ? 'on' : ''}" data-i="${i}">${it.html}</div>`).join('') : '')
        + (scr.length ? `<div class="p-group">Screens</div>` + items.slice(pts.length).map((it, i) => `<div class="p-item ${i + pts.length === cur ? 'on' : ''}" data-i="${i + pts.length}">${it.html}</div>`).join('') : '')
        + (!items.length ? `<div class="empty">${icon('search')}<b>Nothing found</b><span>Try a screen name, for example User Master.</span></div>` : '');
      $$('.p-item', list).forEach(n => n.addEventListener('click', () => { location.href = items[+n.dataset.i].href; }));
    }
    input.addEventListener('input', () => { cur = 0; draw(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { cur = Math.min(items.length - 1, cur + 1); draw(); e.preventDefault(); }
      if (e.key === 'ArrowUp') { cur = Math.max(0, cur - 1); draw(); e.preventDefault(); }
      if (e.key === 'Enter' && items[cur]) { location.href = items[cur].href; close(); }
    });
    draw(); setTimeout(() => input.focus(), 20);
  }
  function ageOf(dob) {
    if (!dob) return '';
    const d = new Date(dob + 'T00:00:00'), t = new Date(today() + 'T00:00:00');
    let y = t.getFullYear() - d.getFullYear(); if (t < new Date(t.getFullYear(), d.getMonth(), d.getDate())) y--;
    if (y < 2) { const mths = (t.getFullYear() - d.getFullYear()) * 12 + t.getMonth() - d.getMonth(); return mths + ' mo'; }
    return y + ' y';
  }
  function openNotifications() {
    /* Work items for this user in this context. only administrative items; no patient data on Home. */
    const u = me();
    const pend = pendingFor(c => canDecide(c) || c.requestedById === u.id);
    const mineDone = (db.pendingChanges || []).filter(c => c.requestedById === u.id && c.status !== 'Pending approval').slice(0, 3);
    const items = pend.map(c => ({ icon: 'inbox', title: (canDecide(c) ? 'Approval needed: ' : 'Waiting for approval: ') + c.no, text: c.label + ' · ' + c.requestedBy, at: fmtWhen(c.requestedAt), href: hasAnyAdmin() ? 'admin.html#approvals' : null }))
      .concat(mineDone.map(c => ({ icon: c.status === 'Approved' ? 'circle-check' : 'circle-x', title: c.no + ' ' + c.status.toLowerCase(), text: c.label + (c.decisionReason ? ' · ' + c.decisionReason : ''), at: fmtWhen(c.decidedAt), href: null })));
    // AUD-09: open security alerts for security staff; RPT-17: reminders that are due for administrators.
    alertsFor(u).filter(x => x.status === 'Open').slice(0, 5).forEach(x => items.unshift({ icon: 'siren', title: 'Security alert: ' + x.kind, text: x.text, at: x.at, href: 'audit.html?tab=alerts' }));
    if (can('admin.security.reviews', 'view')) { const rsc = scopeFor('admin.security.reviews', 'view'); reminders(x => userInScope(x, rsc)) .filter(r => !r.sent && r.daysLeft <= 14).slice(0, 5).forEach(r => items.push({ icon: 'alarm-clock', title: `${r.kind}: ${r.subject}`, text: `${r.daysLeft} day${r.daysLeft === 1 ? '' : 's'} left (${fmtDate(r.cutoff)}) · reminder to ${r.to.join(', ')}`, at: '', href: 'access-reviews.html?tab=reminders' })); }
    prefs.notifSeen = true; savePrefs();
    const dot = $('#bellBtn .dot'); if (dot) dot.remove();
    /* FRD §3: operational dashboards and clinical notifications are outside the administration scope, so the
     * simulated hospital activity is shown only when a non-administration module is open to the user. */
    const liveOn = !!window.Live && navModules().some(m => m.id !== 'admin');
    const live = liveOn ? Live.panel() : '';
    if (liveOn) Live.markRead();
    drawer({ title: 'Notifications', sub: liveOn ? 'Alerts, hospital activity, approvals and decisions for you in this context.' : 'Alerts, approvals and decisions for you in this context.', narrow: true,
      body: live + (live ? `<div class="live-h">${icon('inbox')} Approvals and decisions</div>` : '') + (items.length ? `<div class="list-rows">${items.map(n => `<${n.href ? `a href="${R(n.href)}"` : 'div'} class="row" style="color:var(--ink);padding:10px 4px;gap:12px;align-items:flex-start;border-radius:8px">${icon(n.icon)}<div class="grow"><b>${esc(n.title)}</b><div class="small muted">${esc(n.text)}</div></div><span class="small mute" style="white-space:nowrap">${esc(n.at)}</span></${n.href ? 'a' : 'div'}>`).join('')}</div>`
        : live ? '<div class="small muted" style="padding:6px 4px">Nothing waiting for your decision.</div>' : `<div class="empty">${icon('bell')}<b>No new notifications</b><span>Approvals waiting for you and decisions on your requests appear here.</span></div>`) });
  }
  function rolesLabel(userId, ctx) {
    const r = db.assignments.filter(a => a.userId === userId && ctxKey(a) === ctxKey(ctx) && assignmentUsable(a).ok).map(a => L.rName(a.roleId));
    return r.length ? r.join(' + ') : 'No role';
  }

  function openUserMenu(anchor) {
    const old = $('.menu'); if (old) { old.remove(); anchor.setAttribute('aria-expanded', 'false'); return; }
    const r = anchor.getBoundingClientRect();
    const m = document.createElement('div');
    m.className = 'menu'; m.setAttribute('role', 'menu'); m.setAttribute('aria-label', 'Account');
    m.style.position = 'fixed'; m.style.top = (r.bottom + 8) + 'px';   // the top bar stays put while the page scrolls, so the menu does too
    if (document.documentElement.dir === 'rtl') { m.style.left = Math.max(12, r.left) + 'px'; m.style.right = 'auto'; }
    else m.style.right = Math.max(12, document.documentElement.clientWidth - r.right) + 'px';
    const u = me();
    m.innerHTML = `<div class="um-head"><span class="avatar ${avatarTone(u.displayName)}" translate="no">${avatarIn(u)}</span><div class="um-t"><b>${esc(u.displayName)}</b><small translate="no">${esc(u.login)}</small></div></div><hr>
      <button role="menuitem" data-a="profile">${icon('user')} My Profile and Preferences</button>
      ${contextsFor(u.id).length > 1 ? `<button role="menuitem" data-a="ctx">${icon('arrow-right-left')} Switch context</button>` : ''}
      <button role="menuitem" data-a="pwd">${icon('key-round')} Change password</button>
      <button role="menuitem" data-a="devices">${icon('monitor-smartphone')} Sessions and devices</button>
      <button role="menuitem" data-a="lock">${icon('lock-keyhole')} Lock screen</button><hr>
      <button role="menuitem" data-a="logout" class="danger">${icon('log-out')} Log out</button>`;
    document.body.appendChild(m);
    if (document.documentElement.dir !== 'rtl') { const dx = m.getBoundingClientRect().right - r.right; if (Math.abs(dx) > 0.5) m.style.right = (parseFloat(m.style.right) + dx) + 'px'; }
    // Open upwards only when there is no room below the button.
    const mh = m.offsetHeight;
    if (r.bottom + 8 + mh > window.innerHeight - 8) { m.style.maxHeight = Math.max(160, window.innerHeight - r.bottom - 16) + 'px'; m.style.overflowY = 'auto'; }
    anchor.setAttribute('aria-expanded', 'true');
    const items = $$('button', m);
    const close = (focusBack) => { m.remove(); anchor.setAttribute('aria-expanded', 'false'); document.removeEventListener('click', off); if (focusBack) anchor.focus(); };
    function off(e) { if (!m.contains(e.target) && e.target !== anchor && !anchor.contains(e.target)) close(); }
    setTimeout(() => { document.addEventListener('click', off); items[0] && items[0].focus(); }, 0);
    // HOM-08: keyboard operable menu.
    m.addEventListener('keydown', (e) => {
      const i = items.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); close(true); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
      else if (e.key === 'Tab') close();
    });
    m.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; close();
      if (b.dataset.a === 'logout') confirmLogout();
      if (b.dataset.a === 'pwd') openChangePassword();
      if (b.dataset.a === 'devices') openDevices();
      if (b.dataset.a === 'lock') lockScreen('Quick lock from the user menu');
      if (b.dataset.a === 'ctx') openContextSwitcher();
      if (b.dataset.a === 'profile') openMyProfile();
    });
  }
  function confirmLogout() { confirmLeave(doLogoutConfirm, 'log out'); }
  function doLogoutConfirm() {
    confirm({ title: 'Log out?', body: 'Your session ends on this device. Unsaved changes are lost.', confirm: 'Log out', icon: 'log-out', onConfirm: () => {
      const u = me();
      if (u) audit('Logout', 'Session', { id: u.id, label: u.login }, [], { reason: 'User logged out' });   // LOG-09
      signOutClean('out=1');   // ends this device session and clears screens, filters and cached data
    } });
  }

  /* LOG-10 / LOG-11 / LOG-12: this session, its limits and the user's other devices. */
  function openDevices() {
    const s = session(), u = me(); if (!s || !u) return;
    const lim = sessionLimits(s), dl = deviceLimit(u);
    const draw = (el) => {
      const list = liveSessions(u.id);
      $('[data-body]', el).innerHTML = `<div class="kv2" style="margin-bottom:14px">
          <div><div class="k">Signed in</div><div class="v">${esc(fmtWhen(new Date(s.issuedAt).toISOString().slice(0, 16).replace('T', ' ')))}</div></div>
          <div><div class="k">Maximum session ends</div><div class="v">${esc(new Date(lim.maxEnd).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }))} <span class="small muted">(${lim.maxH} h, LOG-10)</span></div></div>
          <div><div class="k">Idle sign-out</div><div class="v">${lim.idleMin} minutes${s.shared ? ' · shared workstation' : ''}</div></div>
          <div><div class="k">Device limit</div><div class="v">${dl.limit} device${dl.limit === 1 ? '' : 's'} · ${esc(dl.policy)}</div></div></div>
        <div class="psec-h">Devices with an active session (${list.length})</div>
        <div class="list-rows">${list.map(x => `<div class="row" style="padding:10px 4px;gap:12px">${icon(/iPad|iOS|Android/.test(x.device) ? 'tablet-smartphone' : 'monitor')}<div class="grow"><b>${esc(x.device)}</b>${x.deviceId === deviceId() ? ' <span class="badge b-ok">This device</span>' : ''}${x.shared ? ' <span class="badge b-info nodot">Shared workstation</span>' : ''}<div class="small muted">Started ${esc(new Date(x.startedAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }))} · last active ${Math.max(0, Math.round((Date.now() - x.lastActive) / 60000))} min ago · ${esc(x.ip || '')}</div></div>${x.deviceId === deviceId() ? '' : `<button class="btn sm danger" data-end="${x.id}">${icon('log-out')} End session</button>`}</div>`).join('')}</div>`;
      $$('[data-end]', el).forEach(b => b.addEventListener('click', () => confirm({ title: 'End this session?', body: 'The other device is signed out at its next action.', tone: 'warn', icon: 'log-out', confirm: 'End session', onConfirm: () => { endDeviceSession(b.dataset.end, 'Ended by the user from another device'); audit('Session ended from another device', 'Session', { id: u.id, label: u.login }, [], { reason: 'User ended a session on another device' }); toast('Session ended.'); draw(el); } })));
      const sm = $('#simMax', el); if (sm) sm.addEventListener('click', () => { const x = session(); x.issuedAt = Date.now() - (lim.maxH * 3600000 - 65000); writeSession(x); window.dispatchEvent(new Event('orbit:session-changed')); toast('The session now ends in about one minute.'); });
    };
    drawer({ title: 'Sessions and devices', sub: 'Where you are signed in and when this session ends.', body: '<div data-body></div>', onMount: (el) => draw(el) });
  }

  /* The photo a person uploaded in My profile, else their initials. */
  const avatarIn = u => u && u.photo ? `<img src="${esc(u.photo)}" alt="">` : initials(u.displayName);
  /* A chosen image becomes a 256 px square JPEG (small enough to keep with the user record). */
  function photoData(file) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onerror = () => rej(new Error('read'));
      r.onload = () => { const im = new Image(); im.onerror = () => rej(new Error('image')); im.onload = () => {
        const n = 256, c = document.createElement('canvas'); c.width = n; c.height = n; const s = Math.min(im.width, im.height), x = (im.width - s) / 2, y = (im.height - s) / 2;
        c.getContext('2d').drawImage(im, x, y, s, s, 0, 0, n, n); res(c.toDataURL('image/jpeg', 0.85)); }; im.src = r.result; };
      r.readAsDataURL(file);
    });
  }

  /* USR-07: self-service display preferences and permitted contact fields only. */
  function openMyProfile() {
    const u = me();
    drawer({ title: 'My profile', sub: 'You can change your display preferences and contact details. Roles, status and access are managed by an administrator.',
      body: `<div class="row pf-head" style="margin-bottom:18px"><span class="avatar lg pf-av" id="pPhotoAv" translate="no">${avatarIn(u)}</span><div class="grow"><b style="font-size:16px">${esc(u.displayName)}</b><div class="muted">${esc(u.login)}</div>
        <div class="row" style="gap:8px;margin-top:8px"><button type="button" class="btn sm" id="pPhotoBtn">${icon('upload')} <span id="pPhotoTxt">${u.photo ? 'Change photo' : 'Upload photo'}</span></button><button type="button" class="btn sm ghost" id="pPhotoDel" ${u.photo ? '' : 'hidden'}>${icon('trash-2')} Remove</button></div>
        <input type="file" id="pPhotoFile" accept="image/png,image/jpeg,image/webp" hidden><div class="err hidden" data-err="pPhoto"></div></div></div>
      <div class="form-grid">
        <div class="field"><label for="pMobile">Mobile</label><input class="input" id="pMobile" value="${esc(u.mobile)}" autocomplete="tel"><div class="err hidden" data-err="pMobile"></div></div>
        <div class="field"><label for="pEmail">Email</label><input class="input" id="pEmail" value="${esc(u.email)}" autocomplete="email"><div class="err hidden" data-err="pEmail"></div></div>
        <div class="field"><label for="pTheme">Theme</label><select class="input" id="pTheme"><option value="light">Light</option><option value="dark" ${prefs.theme === 'dark' ? 'selected' : ''}>Dark</option></select></div>
        ${window.I18N && I18N.config && I18N.config.arabic ? `<div class="field"><label for="pLang">Language</label><select class="input" id="pLang"><option value="en">English</option><option value="ar" ${I18N.lang === 'ar' ? 'selected' : ''}>العربية</option></select></div>` : ''}
        <div class="field"><label for="pLayout">Home layout</label><select class="input" id="pLayout"><option value="tiles">Tiles</option><option value="list" ${prefs.layout === 'list' ? 'selected' : ''}>List</option></select></div>
        <div class="full banner info">${icon('info')}<span>A new email address is used for password recovery only after it has been verified.</span></div>
      </div>`,
      foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="pSave" disabled>Save</button>`,
      onMount: (el, close) => {
        const mob = $('#pMobile', el), em = $('#pEmail', el), th = $('#pTheme', el), ly = $('#pLayout', el), btn = $('#pSave', el), lg = $('#pLang', el);
        let photo = u.photo || '';   // the picture to keep when saving
        const showPhoto = () => { $('#pPhotoAv', el).innerHTML = photo ? `<img src="${esc(photo)}" alt="">` : initials(u.displayName); $('#pPhotoTxt', el).textContent = photo ? 'Change photo' : 'Upload photo'; $('#pPhotoDel', el).hidden = !photo; };
        const pf = $('#pPhotoFile', el);
        $('#pPhotoBtn', el).addEventListener('click', () => pf.click());
        $('#pPhotoDel', el).addEventListener('click', () => { photo = ''; pf.value = ''; err('pPhoto', ''); showPhoto(); upd(); });
        pf.addEventListener('change', async () => {
          const f = pf.files[0]; if (!f) return;
          if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { err('pPhoto', 'Choose a PNG, JPG or WebP image.'); return; }
          if (f.size > 5 * 1048576) { err('pPhoto', 'The image must be 5 MB or smaller.'); return; }
          try { photo = await photoData(f); err('pPhoto', ''); showPhoto(); upd(); } catch (e) { err('pPhoto', 'This image could not be read. Try another one.'); }
        });
        const err = (id, msg) => { const e = $(`[data-err=${id}]`, el); e.textContent = msg || ''; e.classList.toggle('hidden', !msg); };
        const upd = () => {
          const mv = mob.value.trim(), ev = em.value.trim();
          const mOk = !mv || PHONE_RE.test(mv), eOk = !!ev && EMAIL_RE.test(ev);
          err('pMobile', mOk ? '' : 'Enter a valid phone number.'); err('pEmail', eOk ? '' : 'Enter a valid email address.');
          const changed = mv !== (u.mobile || '') || ev !== (u.email || '') || th.value !== (prefs.theme || 'light') || ly.value !== (prefs.layout || 'tiles') || photo !== (u.photo || '') || (lg && lg.value !== I18N.lang);
          btn.disabled = !(mOk && eOk && changed);
        };
        [mob, em].forEach(i => i.addEventListener('input', upd)); [th, ly, lg].filter(Boolean).forEach(i => i.addEventListener('change', upd)); upd();
        btn.addEventListener('click', () => {
          if (btn.disabled) return;
          const s = session(); const why = s ? sessionProblem(s) : 'ended'; if (why) { endSession(why); return; }
          if (simulatedFailure()) { failure('Your profile was not saved.', () => btn.click()); return; }
          btn.disabled = true;
          const ch = [];
          if (mob.value.trim() !== (u.mobile || '')) ch.push(['Mobile', u.mobile || '', mob.value.trim()]);
          if (em.value.trim() !== (u.email || '')) ch.push(['Email', u.email || '', em.value.trim()]);
          if (photo !== (u.photo || '')) ch.push(['Photo', u.photo ? 'Set' : '', photo ? 'Updated' : 'Removed']);
          u.mobile = mob.value.trim(); u.email = em.value.trim();
          if (photo) u.photo = photo; else delete u.photo;
          if (ch.length) { u.updatedBy = u.displayName; u.updatedAt = nowStamp(); u.version = (u.version || 1) + 1; }
          save();
          prefs.theme = th.value; prefs.layout = ly.value; savePrefs();
          document.documentElement.setAttribute('data-theme', prefs.theme);
          if (ch.length) audit('Profile self-service update', 'User', { id: u.id, label: u.login }, ch);
          clearDirty(); close(); toast('Profile saved');
          if (lg && lg.value !== I18N.lang) setTimeout(() => I18N.set(lg.value), 400); else setTimeout(() => location.reload(), 400);   // a new language reloads the page by itself
        });
      } });
  }

  /* HOM-09 */
  function passwordRules(pw, u) {
    return [
      { ok: pw.length >= 12, t: 'At least 12 characters' },
      { ok: !/^(password|orbit|tibbi|12345|qwerty)/i.test(pw) && !/(.)\1{3,}/.test(pw), t: 'Not a common or easily guessed password' },
      { ok: !u || !pw.toLowerCase().includes(String(u.login).split('.')[0].toLowerCase()), t: 'Does not contain your name or login' },
    ];
  }
  function pwField(id, label, auto) {
    return `<div class="field"><label for="${id}">${label}<span class="req">*</span></label><div class="input-wrap"><input class="input" type="password" id="${id}" autocomplete="${auto}" placeholder="${/confirm/i.test(label) ? 'Re-enter the new password' : auto === 'new-password' ? 'Enter a new password' : 'Enter your current password'}"><button type="button" class="in-btn" data-eye="${id}" aria-label="Show password">${icon('eye')}</button></div><div class="err hidden" data-err="${id}"></div></div>`;
  }
  function bindEyes(root) {
    $$('[data-eye]', root).forEach(b => b.addEventListener('click', () => { const i = $('#' + b.dataset.eye, root); i.type = i.type === 'password' ? 'text' : 'password'; b.innerHTML = icon(i.type === 'password' ? 'eye' : 'eye-off'); }));
  }
  function openChangePassword() {
    const u = me();
    if (u.authSource !== 'Local') { confirm({ title: 'Change password with your provider', body: 'Your account uses an external identity provider. Change your password there.', tone: 'primary', confirm: 'OK' }); return; }
    drawer({ title: 'Change password', sub: 'After the change, your other sessions are signed out. This session stays open.',
      body: `<div class="stack">${pwField('cpCur', 'Current password', 'current-password')}${pwField('cpNew', 'New password', 'new-password')}
        <ul class="rules" id="cpRules"></ul>${pwField('cpConf', 'Confirm new password', 'new-password')}</div>`,
      foot: `<span class="grow"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="cpSave" disabled>Change password</button>`,
      onMount: (el, close) => {
        bindEyes(el);
        const cur = $('#cpCur', el), nw = $('#cpNew', el), cf = $('#cpConf', el), btn = $('#cpSave', el);
        const upd = () => {
          const rules = passwordRules(nw.value, u).concat([{ ok: !!nw.value && nw.value !== cur.value, t: 'Different from your current password' }]);
          $('#cpRules', el).innerHTML = rules.map(r => `<li class="${r.ok ? 'ok' : ''}">${icon(r.ok ? 'circle-check' : 'minus')}${r.t}</li>`).join('');
          const match = cf.value && cf.value === nw.value;
          const e = $('[data-err=cpConf]', el); e.textContent = cf.value && !match ? 'Passwords do not match.' : ''; e.classList.toggle('hidden', !(cf.value && !match));
          btn.disabled = !(cur.value && rules.every(r => r.ok) && match);
        };
        [cur, nw, cf].forEach(i => i.addEventListener('input', () => { cur.classList.remove('bad'); const e = $('[data-err=cpCur]', el); e.classList.add('hidden'); upd(); })); upd();
        const doSave = () => {
          const s = session(); const why = s ? sessionProblem(s) : 'ended';
          if (why) { endSession(why); return; }
          const e = $('[data-err=cpCur]', el);
          if (cur.value !== u.demoPassword) { e.textContent = 'The current password is not correct.'; e.classList.remove('hidden'); cur.classList.add('bad'); audit('Password change failed', 'User', { id: u.id, label: u.login }, [], { outcome: 'Failure', reason: 'Wrong current password' }); return; }
          if (nw.value === u.demoPassword) { const n = $('[data-err=cpNew]', el); n.textContent = 'The new password must be different from the current one.'; n.classList.remove('hidden'); audit('Password change failed', 'User', { id: u.id, label: u.login }, [], { outcome: 'Failure', reason: 'New password same as current' }); return; }
          if (simulatedFailure()) { failure('Your password was not changed.', () => { btn.disabled = false; btn.click(); }); return; }
          btn.disabled = true;
          // LOG-07/HOM-09: every other session ends; this one is re-issued so it survives.
          const now = Date.now();
          u.demoPassword = nw.value; u.sessionsRevokedAt = now; u.firstLogin = false; save();
          setSession(Object.assign(session(), { issuedAt: now }));
          (db.resetTokens || []).filter(t => t.userId === u.id && !t.used).forEach(t => { t.used = true; t.usedAt = now; t.closedBy = 'Password changed'; });
          save();
          audit('Password changed', 'User', { id: u.id, label: u.login }, [['Password', '', 'Changed'], ['Other sessions', '', 'Signed out']]);   // no password values
          clearDirty(); close(); toast('Password changed. Your other sessions were signed out.');
        };
        btn.addEventListener('click', () => { if (!btn.disabled) doSave(); });
      } });
  }

  /* LOG-03, HOM-04: context switcher */
  function contextPicker(userId, initial, onPick, opts) {
    opts = opts || {};
    const ctxs = contextsFor(userId);
    const uniq = (arr, f) => Array.from(new Set(arr.map(f))).filter(Boolean);
    const state = Object.assign({ companyId: '', branchId: '', deptId: '', clinicId: '', warehouseId: '' }, initial || {});
    const root = document.createElement('div');
    root.className = 'stack';
    function render() {
      const cos = uniq(ctxs, c => c.companyId);
      if (cos.length === 1) state.companyId = cos[0];
      const brs = uniq(ctxs.filter(c => c.companyId === state.companyId), c => c.branchId);
      if (brs.length === 1) state.branchId = brs[0];
      if (!brs.includes(state.branchId)) state.branchId = '';
      const dps = uniq(ctxs.filter(c => c.companyId === state.companyId && c.branchId === state.branchId), c => c.deptId);
      if (dps.length === 1) state.deptId = dps[0];
      if (!dps.includes(state.deptId)) state.deptId = '';
      const base = ctxs.filter(c => c.companyId === state.companyId && c.branchId === state.branchId && c.deptId === state.deptId);
      const cls = Array.from(new Set(base.map(c => c.clinicId || '')));
      if (cls.length === 1) state.clinicId = cls[0];
      if (!cls.includes(state.clinicId || '')) state.clinicId = cls.length === 1 ? cls[0] : null;
      const base2 = base.filter(c => (c.clinicId || '') === (state.clinicId || ''));
      const whs = Array.from(new Set(base2.map(c => c.warehouseId || '')));
      if (whs.length === 1) state.warehouseId = whs[0];
      if (!whs.includes(state.warehouseId || '')) state.warehouseId = whs.length === 1 ? whs[0] : null;
      const sel = (id, label, list, val, name, opt) => `<div class="field"><label for="${id}">${label}${opt ? '' : '<span class="req">*</span>'}</label><select class="input" id="${id}" ${list.length <= 1 ? 'disabled' : ''}>
        ${list.length > 1 ? `<option value="__">Select ${label.toLowerCase()}</option>` : ''}${list.map(v => `<option value="${v}" ${(val || '') === v ? 'selected' : ''}>${v ? esc(name(v)) : 'None'}</option>`).join('')}</select></div>`;
      root.innerHTML = `
        ${sel('cxCo', 'Company', cos, state.companyId, L.cName)}
        ${state.companyId ? sel('cxBr', 'Branch', brs, state.branchId, L.bName) : ''}
        ${state.branchId ? sel('cxDp', 'Department', dps, state.deptId, L.dName) : ''}
        ${state.deptId && (cls.length > 1 || cls[0]) ? sel('cxCl', 'Clinic or specialty', cls, state.clinicId, v => L.clName(v), true) : ''}
        ${state.deptId && state.clinicId !== null ? sel('cxWh', 'Warehouse', whs, state.warehouseId, v => L.wName(v), true) : ''}
        ${state.deptId && state.clinicId !== null && state.warehouseId !== null ? `<div class="banner ok">${icon('shield-check')}<span>Roles in this context: ${esc(base2.find(c => (c.warehouseId || '') === (state.warehouseId || '')).roles.map(L.rName).join(', '))}</span></div>` : ''}`;
      const on = (id, key, resets) => { const s = $('#' + id, root); if (s) s.addEventListener('change', () => { state[key] = s.value === '__' ? '' : s.value; resets.forEach(r => state[r] = ''); render(); }); };
      on('cxCo', 'companyId', ['branchId', 'deptId', 'clinicId', 'warehouseId']);
      on('cxBr', 'branchId', ['deptId', 'clinicId', 'warehouseId']);
      on('cxDp', 'deptId', ['clinicId', 'warehouseId']);
      on('cxCl', 'clinicId', ['warehouseId']);
      on('cxWh', 'warehouseId', []);
      const ready = !!(state.companyId && state.branchId && state.deptId && state.clinicId !== null && state.warehouseId !== null);
      onPick(ready ? { companyId: state.companyId, branchId: state.branchId, deptId: state.deptId, clinicId: state.clinicId || null, warehouseId: state.warehouseId || null } : null);
    }
    render();
    return root;
  }
  function openContextSwitcher() { confirmLeave(doContextSwitcher, 'switch context'); }
  function doContextSwitcher() {
    const s = session(); let picked = null;
    drawer({ title: 'Switch context', narrow: true, sub: 'Only the companies, branches and departments you are authorized for are listed.',
      body: `<div id="cxHost"></div><div class="banner info" style="margin-top:16px">${icon('info')}<span>Switching reloads your modules and permissions and clears filters and cached data.</span></div>`,
      foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="cxGo" disabled>Switch</button>`,
      onMount: (el, close) => {
        $('#cxHost', el).appendChild(contextPicker(s.userId, s.ctx, c => { picked = c; $('#cxGo', el).disabled = !c || ctxKey(c) === ctxKey(s.ctx); }));
        /* Only one valid assignment: explain why nothing can be changed and where access is added. */
        if (contextsFor(s.userId).length <= 1) {
          const canMap = can('admin.security.mapping', 'add');
          $('#cxHost', el).insertAdjacentHTML('afterend', `<div class="callout warn" style="margin-top:16px">${icon('info')}<span><b>You have access to this context only.</b> The list shows only the companies, branches and departments where your user has an active assignment. To work in another company or branch, for example one you just created, an access administrator must first add an assignment for your user in Access Mapping. Where change approval is on, a second administrator approves it in Administration, Approvals.${canMap ? `<br><a class="btn sm" style="margin-top:10px" href="${R('access-mapping.html?new=1&user=' + encodeURIComponent(s.userId))}">${icon('key-round')} Open Access Mapping</a>` : ''}</span></div>`);
        }
        $('#cxGo', el).addEventListener('click', () => {
          const cur = session(); const why = cur ? sessionProblem(cur) : 'ended';
          if (why) { endSession(why); return; }
          // HOM-04/HOM-06: the chosen context must still be valid at the moment of switching.
          if (!picked || !contextsFor(cur.userId).some(c => ctxKey(c) === ctxKey(picked))) { toast('That context is no longer available. Choose another one.', 'err'); close(); setTimeout(doContextSwitcher, 300); return; }
          const old = cur.ctx; cur.ctx = picked; setSession(cur);
          try { Object.keys(sessionStorage).filter(k => k !== SESSION_KEY).forEach(k => sessionStorage.removeItem(k)); } catch (e) { /* ignore */ }
          audit('Context switched', 'Session', { id: cur.userId, label: me().login }, [['Context', tupleText(old, true), tupleText(picked, true)]]);
          clearDirty(); close(); location.href = R('home.html');
        });
      } });
  }

  /* LOG-07: idle expiry with a warning one minute before. Prototype uses the effective rule value. */
  function effectiveRule(key, branchId) {
    const rule = db.rules.find(r => r.key === key);
    const br = L.branch(branchId) || {};
    /* Branch timezone and language live on the company and branch master (one source). */
    const orgF = { branch_timezone: 'timezone', branch_language: 'language' }[key];
    if (orgF) { const co = L.company(br.companyId) || {}; if ((br.overrides || []).includes(orgF) && br[orgF]) return { value: br[orgF], source: 'Branch', version: null }; if (co[orgF]) return { value: co[orgF], source: 'Company', version: null }; return { value: rule ? rule.sysDefault : null, source: 'System', version: null }; }
    // RUL-03: a Scheduled version is in force from its start date; an Active one until its end date.
    const act = v => (v.status === 'Active' || v.status === 'Scheduled') && v.from <= today() && (!v.to || v.to >= today());
    const b = db.ruleVersions.find(v => v.key === key && v.scope === 'branch' && v.scopeId === branchId && act(v));
    if (b) return { value: b.value, source: 'Branch', version: b };
    const c = db.ruleVersions.find(v => v.key === key && v.scope === 'company' && v.scopeId === br.companyId && act(v));
    if (c) return { value: c.value, source: 'Company', version: c };
    const sv = db.ruleVersions.find(v => v.key === key && v.scope === 'system' && act(v));
    if (sv) return { value: sv.value, source: 'System', version: sv };
    return { value: rule ? rule.sysDefault : null, source: 'System', version: null };
  }
  let idleT, warnT, maxT, maxWarnT, cdT, warnClose = null, warnEl = null;
  /* LOG-07, LOG-10, LOG-12 and HOM-10: idle limit (shorter on a shared workstation) and the maximum session length.
   * A countdown shows one minute before either. Idle time can be extended; the maximum length cannot. */
  function startIdleTimer() {
    const s = session(); if (!s || !s.ctx) return;
    if (s.locked) showLock();
    const lim = sessionLimits(s);
    const logout = () => { const u = me(); if (u) audit('Logout', 'Session', { id: u.id, label: u.login }, [], { reason: 'Chose log out at the session warning' }); signOutClean('out=1'); };
    const warn = (kind) => {
      if (warnEl && document.body.contains(warnEl)) return;
      const endAt = kind === 'max' ? sessionLimits().maxEnd : Date.now() + 60000;
      const dirty = isDirty();
      const text = kind === 'max'
        ? `Your session reaches its maximum length of ${lim.maxH} hours. It cannot be extended: sign in again to continue.`
        : `For your security you will be signed out because of inactivity (${lim.idleMin} minutes${s.shared ? ' on a shared workstation' : ''}).`;
      warnClose = confirm({ title: kind === 'max' ? 'Your session is ending' : 'Are you still there?', tone: 'warn', icon: 'clock',
        body: `<p style="margin:0">${esc(text)}</p><div class="countdown" id="cdown"></div>${dirty ? `<div class="callout warn" style="margin-top:10px">${icon('triangle-alert')}<span><b>Unsaved changes on this screen will be lost.</b> Save them before the countdown ends.</span></div>` : ''}`,
        confirm: kind === 'max' ? 'Sign in again now' : 'Stay signed in', cancel: 'Log out',
        onConfirm: () => { clearInterval(cdT); warnClose = null; if (kind === 'max') endSession('max'); else { touchSession(); reset(); } },
        onMount: (el) => { warnEl = el;
          const tick = () => { const left = Math.max(0, Math.round((endAt - Date.now()) / 1000)); const c = $('#cdown', el); if (c) c.innerHTML = `<b>${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</b><span>until you are signed out</span>`; };
          tick(); clearInterval(cdT); cdT = setInterval(tick, 1000);
          $('[data-cancel]', el).addEventListener('click', () => { clearInterval(cdT); warnClose = null; logout(); }); } });
    };
    const reset = () => {
      clearTimeout(idleT); clearTimeout(warnT);
      warnT = setTimeout(() => warn('idle'), Math.max(0, lim.idleMin - 1) * 60000);
      idleT = setTimeout(() => endSession('idle'), lim.idleMin * 60000);   // endSession audits "Session expired (idle)"
    };
    const armMax = () => {
      clearTimeout(maxT); clearTimeout(maxWarnT);
      const left = sessionLimits().maxEnd - Date.now();
      maxWarnT = setTimeout(() => warn('max'), Math.max(0, left - 60000));
      maxT = setTimeout(() => endSession('max'), Math.max(0, left));
    };
    window.addEventListener('orbit:session-changed', armMax);
    // Activity resets the idle timer while no warning is open; once the warning shows, the user must answer it.
    ['click', 'keydown', 'mousemove'].forEach(e => document.addEventListener(e, debounce(() => { if (warnClose && warnEl && document.body.contains(warnEl)) return; warnClose = null; touchSession(); reset(); }, 1500)));
    // Another tab or device may have ended, revoked or idled out the session.
    setInterval(() => { const x = session(); if (!x) location.replace(R('login.html?ended=1')); else { const w = sessionProblem(x); if (w) endSession(w); } }, 15000);
    reset(); armMax();
  }
  function debounce(fn, ms) { let t; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; }

  function trackRecent(title, href) {
    prefs.recent = (prefs.recent || []).filter(r => r.href !== href);
    prefs.recent.unshift({ title, href, at: nowStamp() });
    prefs.recent = prefs.recent.slice(0, 6);
    /* How often each screen is opened, per user: Home shows the most used screens first. Kept after sign-out. */
    const f = String(href || '').split('#')[0].split('?')[0].split('/').pop();
    if (f) { const u = Object.assign({}, prefs.usage || {}); u[f] = (u[f] || 0) + 1; prefs.usage = u; }
    savePrefs();
  }

  /* ---------- Data table ---------- */
  /* table(host, {columns:[{key,label,render,sort}], rows, pageSize, empty, onRow, filters:[...], search:fn, toolbar}) */
  function table(host, o) {
    const st = { q: '', page: 1, sort: o.sort || null, dir: 1, filters: {} };
    const size = o.pageSize || 10;
    host.innerHTML = `<div class="card">
      <div class="filters">
        <div class="search grow" style="max-width:340px">${icon('search')}<input class="input" placeholder="${esc(o.searchPlaceholder || 'Search')}" aria-label="Search"></div>
        ${(o.filters || []).map((f, i) => `<select class="input" data-f="${i}" aria-label="${esc(f.label)}"><option value="">${esc(f.label)}: All</option>${f.options.map(op => `<option value="${esc(op[0])}">${esc(op[1])}</option>`).join('')}</select>`).join('')}
        <div class="grow"></div>${o.toolbar || ''}
      </div>
      <div class="table-wrap"><table class="tbl"><thead><tr>${o.columns.map((c, i) => `<th class="${c.sort ? 'sortable' : ''} ${/\bnum\b/.test(c.cls || '') ? 'num' : ''} ${c.wide ? 'col-wide' : ''}" data-c="${i}">${esc(c.label)}${c.sort ? '<span class="th-sort">\u2060' + icon('chevron-down', 'mute') + '</span>' : ''}</th>`).join('')}</tr></thead><tbody></tbody></table></div>
      <div class="pager"><span class="cnt"></span><div class="grow"></div><button class="btn sm" data-p="-1">${icon('chevron-left')} Previous</button><span class="pg"></span><button class="btn sm" data-p="1">Next ${icon('chevron-right')}</button></div>
    </div>`;
    const tb = $('tbody', host);
    function rows() {
      let r = (typeof o.rows === 'function' ? o.rows() : o.rows).slice();
      if (st.q) r = r.filter(x => o.search(x).toLowerCase().includes(st.q.toLowerCase()));
      (o.filters || []).forEach((f, i) => { const v = st.filters[i]; if (v) r = r.filter(x => f.test(x, v)); });
      /* Records are appended when created, so reversing shows the latest added first until a column is sorted. */
      if (st.sort == null && o.newestFirst !== false) r.reverse();
      if (st.sort != null) { const c = o.columns[st.sort]; r.sort((a, b) => String(c.sort(a)).localeCompare(String(c.sort(b)), undefined, { numeric: true }) * st.dir); }
      return r;
    }
    function draw() {
      const all = rows(); const pages = Math.max(1, Math.ceil(all.length / size));
      st.page = Math.min(st.page, pages);
      const slice = all.slice((st.page - 1) * size, st.page * size);
      tb.innerHTML = slice.length ? slice.map((x, i) => `<tr class="${o.onRow ? 'click' : ''}" data-i="${i}" ${o.onRow ? 'tabindex="0" aria-label="Open record"' : ''}>${o.columns.map(c => `<td class="${c.cls || ''}${c.wide ? ' col-wide' : ''}">${c.render(x)}</td>`).join('')}</tr>`).join('')
        : `<tr><td colspan="${o.columns.length}"><div class="empty">${icon(o.emptyIcon || 'search')}<b>${esc(o.empty || 'No records found')}</b>${st.q || Object.values(st.filters).some(Boolean) ? '<span>Try a different search or clear the filters.</span> <button class="link-btn" data-clear>Clear search and filters</button>' : ''}</div></td></tr>`;
      $('.cnt', host).textContent = `${all.length} record${all.length === 1 ? '' : 's'}`;
      $('.pg', host).textContent = `Page ${st.page} of ${pages}`;
      $('[data-p="-1"]', host).disabled = st.page <= 1; $('[data-p="1"]', host).disabled = st.page >= pages;
      if (o.onRow) $$('tr.click', tb).forEach(tr => {
        tr.addEventListener('click', (e) => { if (e.target.closest('button,a,input,select')) return; o.onRow(slice[+tr.dataset.i]); });
        tr.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === tr) { e.preventDefault(); o.onRow(slice[+tr.dataset.i]); } });
      });
      const clr = $('[data-clear]', tb); if (clr) clr.addEventListener('click', () => { st.q = ''; st.filters = {}; $('.search input', host).value = ''; $$('[data-f]', host).forEach(s => s.value = ''); draw(); });
      o.afterDraw && o.afterDraw(tb, slice);
    }
    $('.search input', host).addEventListener('input', debounce(() => { st.q = $('.search input', host).value.trim(); st.page = 1; draw(); }, 150));
    $$('[data-f]', host).forEach(s => s.addEventListener('change', () => { st.filters[s.dataset.f] = s.value; st.page = 1; draw(); }));
    $$('th.sortable', host).forEach(th => th.addEventListener('click', () => { const c = +th.dataset.c; st.dir = st.sort === c ? -st.dir : 1; st.sort = c; draw(); }));
    $$('[data-p]', host).forEach(b => b.addEventListener('click', () => { st.page += +b.dataset.p; draw(); }));
    draw();
    /* reveal(test): go to the page that holds the first matching row (clearing the search if it hides it) and highlight it. */
    function reveal(test) {
      let all = rows(), i = all.findIndex(test);
      if (i < 0 && (st.q || Object.values(st.filters).some(Boolean))) { st.q = ''; st.filters = {}; $('.search input', host).value = ''; $$('[data-f]', host).forEach(s => s.value = ''); all = rows(); i = all.findIndex(test); }
      if (i >= 0) st.page = Math.floor(i / size) + 1;
      draw();
      const tr = i >= 0 ? $(`tr[data-i="${i % size}"]`, tb) : null;
      if (tr) { tr.classList.add('sel'); tr.scrollIntoView({ block: 'nearest' }); setTimeout(() => tr.classList.remove('sel'), 2500); }
      return i >= 0;
    }
    return { redraw: draw, state: st, reveal };
  }

  /* ---------- Form helpers ---------- */
  function field(o) {
    const req = o.req ? '<span class="req">*</span>' : '';
    const hint = o.hint ? `<div class="hint">${o.hint}</div>` : '';
    const err = `<div class="err hidden" data-err="${o.id}"></div>`;
    const cls = o.full ? 'field full' : 'field' + (o.span ? ' span' + o.span : '');
    const dis = o.disabled ? 'disabled' : '';
    const ro = o.readonly ? 'readonly' : '';
    /* Fixed choices are dropdowns everywhere (user request). A form can still ask for segmented buttons with seg: true.
     * The real <select> keeps its id and stays in the form, so every read, write and change listener works as before. */
    if (o.type === 'select' && o.seg === true && o.options.length >= 2 && o.options.length <= 4 && o.options.every(op => String(op[1]).length <= 24)) {
      const opts = o.options.map(op => `<option value="${esc(op[0])}" ${String(o.value) === String(op[0]) ? 'selected' : ''} ${op[2] ? 'disabled' : ''}>${esc(op[1])}</option>`).join('');
      return `<div class="${cls}"><label id="${o.id}-lbl" for="${o.id}">${o.label}${req}</label><div class="seg seg-field" role="radiogroup" aria-labelledby="${o.id}-lbl" data-seg-for="${o.id}"></div><select class="input seg-src" id="${o.id}" tabindex="-1" aria-hidden="true" ${dis}>${opts}</select>${hint}${err}</div>`;
    }
    if (o.type === 'select') return `<div class="${cls}"><label for="${o.id}">${o.label}${req}</label><select class="input" id="${o.id}" ${dis} ${o.add ? `data-addable="${esc(o.add)}"` : ''} ${o.attrs || ''}>${o.placeholder !== false ? `<option value="">${esc(o.placeholder || 'Select')}</option>` : ''}${o.options.map(op => `<option value="${esc(op[0])}" ${String(o.value) === String(op[0]) ? 'selected' : ''} ${op[2] ? 'disabled' : ''}>${esc(op[1])}</option>`).join('')}</select>${hint}${err}</div>`;
    if (o.type === 'textarea') return `<div class="${cls}"><label for="${o.id}">${o.label}${req}</label><textarea class="input" id="${o.id}" maxlength="${o.max || 500}" ${dis} ${ro}>${esc(o.value || '')}</textarea>${hint}${err}</div>`;
    return `<div class="${cls}"><label for="${o.id}">${o.label}${req}</label><input class="input" id="${o.id}" type="${o.type || 'text'}" value="${esc(o.value == null ? '' : o.value)}" ${o.max ? `maxlength="${o.max}"` : ''} ${o.placeholder ? `placeholder="${esc(o.placeholder)}"` : ''} ${dis} ${ro} ${o.attrs || ''}>${hint}${err}</div>`;
  }
  /* Status as the last field of a form: an on/off switch. A hidden <select> with the same id keeps the value,
   * so save code reads it as before. On an existing record the switch is locked (use Activate or Deactivate). */
  function statusField(o) {
    const on = (o.value || 'Active') === 'Active';
    const hint = o.hint || (o.disabled ? 'Use Activate or Deactivate on the record.' : 'Inactive records cannot be used until they are activated.');
    return `<div class="field full st-field"><label>Status</label><label class="sw-row st-row${o.disabled ? ' is-off' : ''}"><span class="sw-t"><b class="st-l">${on ? 'Active' : 'Inactive'}</b><small>${esc(hint)}</small></span><span class="switch"><input type="checkbox" data-st-for="${o.id}" aria-label="Active" ${on ? 'checked' : ''} ${o.disabled ? 'disabled' : ''}><span></span></span></label><select class="st-src" id="${o.id}" hidden ${o.disabled ? 'disabled' : ''}><option value="Active" ${on ? 'selected' : ''}>Active</option><option value="Inactive" ${on ? '' : 'selected'}>Inactive</option></select></div>`;
  }
  document.addEventListener('change', (e) => {
    const cb = e.target.closest && e.target.closest('input[data-st-for]'); if (!cb) return;
    const f = cb.closest('.st-field'), sel = f && f.querySelector('select.st-src'); if (!sel) return;
    sel.value = cb.checked ? 'Active' : 'Inactive'; f.querySelector('.st-l').textContent = sel.value;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  });
  /* From dev-nikhil (designer pass): placeholders and filter-bar dividers, layout and text only. */
  /* ---------- Placeholders (text only) ----------
   * An editable field with no placeholder gets one from its label, so every form reads the same:
   * "Enter branch name (English)", "Enter description". Fields that already have a placeholder keep it. English only. */
  /* Example placeholders by label: the person sees how the value should look. First match wins. */
  const PH_EXAMPLES = [
    [/arabic/i, l => /branch/i.test(l) ? 'مثال: فرع السالمية' : /department/i.test(l) ? 'مثال: أمراض القلب' : /warehouse|store/i.test(l) ? 'مثال: المستودع الرئيسي' : /hospital|company/i.test(l) ? 'مثال: شركة السلام' : 'مثال: الاسم بالعربية'],
    [/e-?mail/i, 'e.g. name@company.com'], [/website|url/i, 'e.g. https://www.company.com'], [/username|login/i, 'e.g. sara.ali'],
    [/legal name/i, 'e.g. Al Salam Medical Co. W.L.L.'], [/hospital name|company name/i, 'e.g. Al Salam Medical'], [/branch name/i, 'e.g. Salmiya Branch'],
    [/department name/i, 'e.g. Cardiology'], [/warehouse name|store name/i, 'e.g. Main Pharmacy Store'], [/clinic name/i, 'e.g. Cardiology Clinic'],
    [/display name|full name|contact person|person name|^name$/i, 'e.g. Sara Al-Mutairi'], [/commercial registration/i, 'e.g. CR-123456'], [/licen[cs]e/i, 'e.g. MOH-LIC-2041'],
    [/employee number|staff (id|number)/i, 'e.g. EMP-0001'], [/designation|job title/i, 'e.g. Staff Nurse'], [/specialty/i, 'e.g. Cardiology'],
    [/address line 1/i, 'e.g. Block 3, Street 12, Building 5'], [/address line 2/i, 'e.g. 2nd floor, near the main gate'], [/city/i, 'e.g. Kuwait City'], [/region|state|governorate/i, 'e.g. Hawalli'],
    [/postal|zip/i, 'e.g. 13001'], [/location/i, 'e.g. Ground floor, room 12'],
  ];
  const phExample = label => { const r = PH_EXAMPLES.find(([re]) => re.test(label)); return r ? (typeof r[1] === 'function' ? r[1](label) : r[1]) : ''; };
  let phRaf = 0;
  function fillPlaceholders() {
    phRaf = 0;
    if (document.documentElement.dir === 'rtl') return;
    document.querySelectorAll('.field').forEach(f => {
      const inp = f.querySelector('input.input:not([type]), input.input[type="text"], input.input[type="email"], input.input[type="number"], input.input[type="url"], input.input[type="search"], textarea.input');
      if (!inp || inp.readOnly || inp.disabled || inp.dataset.ph || inp.closest('.tel-wrap') || inp.classList.contains('cbx-native')) return;
      if (inp.placeholder && !/^Enter /.test(inp.placeholder)) return;   // a page's own example stays; a plain "Enter ..." gets an example
      const l = f.querySelector(':scope > label, :scope > .lbl-row > label'); if (!l) return;
      let t = Array.from(l.childNodes).filter(n => n.nodeType === 3).map(n => n.textContent).join('').replace(/\*/g, '').replace(/\s+/g, ' ').trim();
      if (!t) return;
      const ex = phExample(t); if (ex) { inp.placeholder = ex; inp.dataset.ph = 'auto'; return; }
      if (inp.placeholder) return;
      /* Sentence case for the hint ("Enter role name"), keeping short codes such as HR or ID. */
      t = t.split(' ').map(w => /^[A-Z][a-z]/.test(w) ? w.toLowerCase() : w).join(' ');
      inp.placeholder = 'Enter ' + t; inp.dataset.ph = 'auto';
    });
  }
  const phLater = () => { if (!phRaf) phRaf = requestAnimationFrame(fillPlaceholders); };
  new MutationObserver(ms => { if (ms.some(m => m.addedNodes.length)) phLater(); }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', phLater);

  /* ---------- Search boxes: a clear button ----------
   * Every search box gets an × at its end while it holds text. It empties the box and tells the page (an input event,
   * as when typing), so the list shows everything again; the cursor stays in the box. */
  let sxRaf = 0;
  function addSearchClear() {
    sxRaf = 0;
    document.querySelectorAll('.search > input.input[placeholder]:not([data-sx])').forEach(inp => {
      inp.dataset.sx = '1';
      const b = document.createElement('button'); b.type = 'button'; b.className = 'search-x'; b.title = 'Clear search'; b.setAttribute('aria-label', 'Clear search'); b.innerHTML = icon('x');
      b.addEventListener('click', () => { inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.focus(); });
      inp.insertAdjacentElement('afterend', b);
    });
  }
  const sxLater = () => { if (!sxRaf) sxRaf = requestAnimationFrame(addSearchClear); };
  new MutationObserver(ms => { if (ms.some(m => m.addedNodes.length)) sxLater(); }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', sxLater);

  /* ---------- Tables on phones ----------
   * Each body cell gets the text of its column header (data-label). On a narrow screen the CSS shows
   * every row as a card with "label: value" lines instead of a table that has to scroll sideways. */
  let tlRaf = 0;
  /* A cell that mixes loose text with elements is wrapped in one box, so on a phone card the whole value sits in the value column. */
  function wrapCell(c) {
    if (c.classList.contains('actions') || c.cellIndex === 0 || c.querySelector(':scope > .td-v')) return;
    const ns = Array.from(c.childNodes); if (ns.length < 2 || !ns.some(n => n.nodeType === 3 && n.textContent.trim())) return;
    const w = document.createElement('div'); w.className = 'td-v'; ns.forEach(n => w.appendChild(n)); c.appendChild(w);
  }
  function labelTables() {
    tlRaf = 0;
    document.querySelectorAll('table.tbl:not(.no-cards)').forEach(t => {
      const hr = t.tHead && t.tHead.rows[t.tHead.rows.length - 1]; if (!hr) return;
      const heads = []; Array.from(hr.cells).forEach(c => { const n = c.colSpan || 1, txt = c.textContent.replace(/\s+/g, ' ').trim(); for (let i = 0; i < n; i++) heads.push(txt); });
      const sig = heads.join('|');
      Array.from(t.tBodies).forEach(b => Array.from(b.rows).forEach(r => {
        if (r.dataset.tl === sig && r.cells.length === +r.dataset.tn) return;
        let col = 0; Array.from(r.cells).forEach(c => { const lbl = (c.colSpan || 1) > 1 ? '' : (heads[col] || ''); if (lbl) c.setAttribute('data-label', lbl); else c.removeAttribute('data-label'); col += c.colSpan || 1; wrapCell(c); });
        r.dataset.tl = sig; r.dataset.tn = r.cells.length;
      }));
    });
  }
  /* A table or tab row that scrolls sideways gets .ovf. */
  function fitWraps() { document.querySelectorAll('.table-wrap, .tabs').forEach(w => w.classList.toggle('ovf', w.scrollWidth > w.clientWidth + (w.classList.contains('ovf') && w.classList.contains('tabs') ? 25 : 1))); }
  window.addEventListener('resize', () => requestAnimationFrame(fitWraps));
  let fwRaf = 0; new MutationObserver(() => { if (!fwRaf) fwRaf = requestAnimationFrame(() => { fwRaf = 0; fitWraps(); }); }).observe(document.documentElement, { childList: true, subtree: true });
  const tlLater = () => { if (!tlRaf) tlRaf = requestAnimationFrame(() => { labelTables(); fitWraps(); }); };
  new MutationObserver(ms => { if (ms.some(m => m.addedNodes.length && m.target.closest && (m.target.closest('table') || [...m.addedNodes].some(n => n.nodeType === 1 && (n.tagName === 'TABLE' || (n.querySelector && n.querySelector('table')))))) ) tlLater(); }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', tlLater);

  /* ---------- Filter bar dividers (layout only) ----------
   * A divider between two chip groups is hidden when the next group wraps to a new line,
   * so no divider is left hanging at the end of a row. */
  let sepRaf = 0;
  function sepFix() {
    sepRaf = 0;
    document.querySelectorAll('.toolbar > :is(.fsep, .am-sep)').forEach(s => {
      s.classList.remove('sep-wrap');
      const a = s.previousElementSibling, b = s.nextElementSibling;
      if (!a || !b) return;
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      if (ra.height && rb.height && rb.top >= ra.bottom - 2) s.classList.add('sep-wrap');
    });
  }
  const sepLater = () => { if (!sepRaf) sepRaf = requestAnimationFrame(sepFix); };
  window.addEventListener('resize', sepLater);
  new MutationObserver(ms => { if (ms.some(m => m.target.closest && m.target.closest('.toolbar'))) sepLater(); }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', sepLater);
  /* One company only (the usual hospital set-up): a Company choice with a single possible value is not a choice.
   * The field is selected and hidden everywhere (forms and filters); with two or more companies it shows as before. */
  const CO_FIELD = /^(parent |owning )?company\b/i;
  function coSingle(sel) {
    const f = sel.closest('.field, .flt, .fsel, label'); const lb = sel.closest('.field') ? sel.closest('.field').querySelector(':scope > label') : null;
    const txt = (lb ? lb.textContent : (sel.getAttribute('aria-label') || '')).trim();
    if (!CO_FIELD.test(txt) && !/^(company\b|all companies)/i.test(((sel.options[0] || {}).textContent || '').trim())) return;
    const opts = Array.from(sel.options), real = opts.filter(o => o.value && !/^(__all|all)$/i.test(o.value));
    const box = sel.closest('.field') || f || sel;
    if (real.length === 1 && !real[0].disabled) {
      const wantVal = lb ? real[0].value : sel.value;
      if (lb && sel.value !== wantVal) { sel.value = wantVal; sel.dispatchEvent(new Event('change', { bubbles: true })); }
      box.classList.add('co-one');
    } else box.classList.remove('co-one');
  }
  const coScan = (root) => { if (!root || root.nodeType !== 1) return; if (root.tagName === 'SELECT') coSingle(root); else root.querySelectorAll && root.querySelectorAll('select').forEach(coSingle); };
  new MutationObserver(ms => ms.forEach(m => { if (m.target.tagName === 'SELECT') coSingle(m.target); else if (m.target.closest && m.target.closest('select')) coSingle(m.target.closest('select')); m.addedNodes.forEach(coScan); })).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', () => coScan(document.body));
  /* An Arabic box (dir="rtl") that is filled must hold Arabic letters: "11323" or "asdf" is not an Arabic name. */
  const AR_LETTER = /[\u0600-\u06FF\u0750-\u077F]/;
  function arabicErrors(root, errs) {
    $$('input[dir="rtl"], textarea[dir="rtl"]', root).forEach(i => {
      if (!i.id || errs[i.id] || i.disabled || i.readOnly || i.hasAttribute('data-allow-latin') || !i.offsetParent && !i.closest('.drawer')) return;
      const v = i.value.trim(); if (v && !AR_LETTER.test(v)) errs[i.id] = 'Write this in Arabic letters.';
    });
    return errs;
  }
  function showErrors(root, errs) {
    if (errs && root) arabicErrors(root, errs);
    $$('[data-err]', root).forEach(e => { e.classList.add('hidden'); e.textContent = ''; });
    $$('.input.bad', root).forEach(i => i.classList.remove('bad'));
    Object.entries(errs).forEach(([id, msg]) => { const e = $(`[data-err="${id}"]`, root); if (e) { e.textContent = msg; e.classList.remove('hidden'); } const i = $('#' + id, root); if (i) i.classList.add('bad'); });
    const sum = $('.err-summary', root);
    const list = Object.values(errs);
    if (sum) { sum.classList.toggle('hidden', !list.length); sum.innerHTML = list.length ? `Please fix ${list.length} field${list.length > 1 ? 's' : ''}:<ul>${list.map(m => `<li>${esc(m)}</li>`).join('')}</ul>` : ''; }
    const tabsOf = root && (root.__secTabs || (root.closest && root.closest('.drawer') && root.closest('.drawer').__secTabs));
    if (tabsOf) tabsOf.errors(Object.keys(errs));
    return !list.length;
  }

  /* ---------- Segmented choice fields (see field()) ---------- */
  function segDraw(sel) {
    const host = sel.parentElement && sel.parentElement.querySelector(`[data-seg-for="${sel.id}"]`);
    if (!host) return;
    host.innerHTML = Array.from(sel.options).map(op => `<button type="button" role="radio" data-v="${esc(op.value)}" aria-checked="${op.selected}" class="${op.selected ? 'on' : ''}" ${sel.disabled || op.disabled ? 'disabled' : ''}>${esc(op.textContent)}</button>`).join('');
    host.classList.toggle('dis', sel.disabled);
    host.classList.toggle('bad', sel.classList.contains('bad'));
  }
  const VALUE_DESC = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  function segWire(sel) {
    if (sel.__seg) return; sel.__seg = true;
    /* Code that sets .value directly still updates the buttons. */
    Object.defineProperty(sel, 'value', { configurable: true, get() { return VALUE_DESC.get.call(this); }, set(v) { VALUE_DESC.set.call(this, v); segDraw(this); } });
    new MutationObserver(() => segDraw(sel)).observe(sel, { attributes: true, attributeFilter: ['disabled', 'class'], childList: true, subtree: true });
    sel.addEventListener('change', () => segDraw(sel));
    segDraw(sel);
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('.seg-field button[data-v]');
    if (!b || b.disabled) return;
    const sel = document.getElementById(b.parentElement.dataset.segFor);
    if (!sel || sel.disabled || sel.value === b.dataset.v) return;
    sel.value = b.dataset.v;
    sel.dispatchEvent(new Event('input', { bubbles: true }));
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  });
  document.addEventListener('keydown', (e) => {
    const b = e.target.closest && e.target.closest('.seg-field button[data-v]');
    if (!b || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    const all = Array.from(b.parentElement.querySelectorAll('button:not([disabled])')); let i = all.indexOf(b);
    let d = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : -1;
    if (document.documentElement.dir === 'rtl' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) d = -d;
    i = (i + d + all.length) % all.length; e.preventDefault(); all[i].click(); const n = b.parentElement.querySelector(`[data-v="${CSS.escape(all[i].dataset.v)}"]`); n && n.focus();
  });
  function segScan(root) { (root.querySelectorAll ? Array.from(root.querySelectorAll('select.seg-src')) : []).forEach(segWire); }
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.matches('select.seg-src')) segWire(n); else segScan(n); } }))).observe(document.documentElement, { childList: true, subtree: true });

  /* ---------- Section tabs for long drawer forms ----------
   * A form with section headings (.section-t) that does not fit the drawer is split into tabs, one per section,
   * so the user switches sections instead of scrolling. Nothing is removed: hidden sections stay in the form and
   * are saved as before. A tab shows a dot while one of its required fields is empty, and validation errors open
   * the first tab that has one. */
  function sectionTabs(dr) {
    /* A heading with class "sub" is a sub-heading inside a tab, not a tab of its own. */
    const isHead = c => c.classList.contains('section-t') && !c.classList.contains('sub');
    const body = $('.drawer-body', dr); if (!body) return;
    const grid = Array.from(body.querySelectorAll('.form-grid')).find(g => !g.classList.contains('fb-designed') && Array.from(g.children).filter(isHead).length >= (+g.dataset.tabsMin || 3));   // the hospital's code has its own steps; a form can allow two steps with data-tabs-min="2"
    if (!grid || body.scrollHeight < body.clientHeight + 80) return;
    const kids = () => Array.from(grid.children);
    const heads = () => kids().filter(isHead);
    function secIndex() { let i = -1; kids().forEach(c => { if (isHead(c)) i++; c.dataset.sec = i; }); }
    /* Pack neighbouring sections into one tab while they fit the drawer, so a tab is never a near-empty page. */
    secIndex();
    const top = (n) => n.getBoundingClientRect().top;
    const hs0 = heads();
    const bottomOf = (i) => Math.max(...kids().filter(c => +c.dataset.sec === i).map(c => c.getBoundingClientRect().bottom));
    const pre = kids().filter(c => +c.dataset.sec < 0);
    const budget = body.clientHeight - 64 - (pre.length ? Math.max(...pre.map(c => c.getBoundingClientRect().bottom)) - top(grid) : 0);
    const pageOf = []; let page = 0, used = 0;
    /* Up to six sections: one clear step per section. Longer forms pack neighbouring sections by height. */
    if (hs0.length <= 6 || grid.classList.contains('fb-laid')) { hs0.forEach((h, i) => { pageOf[i] = i; }); page = hs0.length - 1; }   // a hospital's own layout: every section is its own step
    else hs0.forEach((h, i) => { const hgt = bottomOf(i) - top(h) + 14; if (used && used + hgt > budget) { page++; used = 0; } pageOf[i] = page; used += hgt; });
    const pages = page + 1;
    if (pages < 2) return;
    let cur = 0;
    const bar = document.createElement('div');
    bar.className = 'sec-tabs'; bar.setAttribute('role', 'tablist');
    grid.parentNode.insertBefore(bar, grid);
    grid.classList.add('sec-tabbed');
    const pg = (c) => { const s = +c.dataset.sec; return s < 0 ? -1 : pageOf[s] != null ? pageOf[s] : pages - 1; };
    function tag() {
      secIndex();
      kids().forEach(c => { const p = pg(c); c.classList.toggle('sec-off', p >= 0 && p !== cur); });
      /* A heading is shown when its tab holds more than one section. */
      const multi = heads().filter(h => pg(h) === cur).length > 1;
      grid.classList.toggle('sec-multi', multi);
    }
    const emptyReq = (p) => kids().filter(c => pg(c) === p).some(c => Array.from(c.querySelectorAll('.field')).concat(c.classList.contains('field') ? [c] : []).some(f => {
      if (!Array.from(f.querySelectorAll(':scope > label .req')).some(r => r.textContent.trim() && !r.classList.contains('hidden'))) return false;
      const inp = f.querySelector('input.input, select.input, textarea.input');
      return inp && !inp.disabled && !inp.readOnly && !String(inp.value || '').trim();
    }));
    let errPages = [];
    function draw() {
      if (cur >= pages) cur = 0;
      tag();
      const hs = heads();
      const ht = h => Array.from(h.childNodes).filter(n => !(n.nodeType === 1 && n.matches('button, .btn'))).map(n => n.textContent).join('').trim();   // heading text without its buttons
      const label = (p) => { const n = hs.filter(h => pg(h) === p).map(ht); return n.length > 1 ? n[0] + ' +' + (n.length - 1) : n[0] || ''; };
      const full = (p) => hs.filter(h => pg(h) === p).map(ht).join(', ');
      bar.innerHTML = Array.from({ length: pages }, (_, p) => `<button type="button" role="tab" data-t="${p}" aria-selected="${p === cur}" title="${esc(full(p))}" class="${p === cur ? 'on' : ''}${p < cur ? ' done' : ''}${errPages.includes(p) ? ' err' : ''}"><span class="n">${p + 1}</span><span>${esc(label(p))}</span>${emptyReq(p) ? '<i class="dot" title="Required fields to fill"></i>' : ''}</button>`).join('');
      if (nav) {
        nav.back.hidden = cur === 0;
        const nx = nav.next; nx.hidden = cur >= pages - 1;
        if (wizard && saveBtn) saveBtn.hidden = cur < pages - 1;
        nx.querySelector('.sn-l').textContent = cur < pages - 1 ? label(cur + 1) : '';
        nav.querySelector('.sn-c').textContent = `Step ${cur + 1} of ${pages}`;
      }
    }
    /* Wizard footer: Step x of y on the left; Cancel, Previous and Next on the right. A create form shows its
     * Create button only on the last step (Next is the main action before that). Edit forms keep Save on every step. */
    const foot = $('.drawer-foot', dr); let nav = null, saveBtn = null, wizard = false;
    if (foot) {
      saveBtn = Array.from(foot.querySelectorAll('.btn.primary')).pop() || null;
      const svT = saveBtn ? saveBtn.textContent.trim().toLowerCase() : '', svL = window.I18N ? String(I18N.t('Save changes')).trim().toLowerCase() : '';
      wizard = !!saveBtn && !(/save changes/.test(svT) || (svL && svT.includes(svL)));   // also when the label is already in Arabic
      nav = document.createElement('div'); nav.className = 'sec-nav';
      nav.innerHTML = `<span class="sn-c small muted"></span>`;
      foot.insertBefore(nav, foot.firstChild);
      const back = document.createElement('button'); back.type = 'button'; back.className = 'btn'; back.dataset.sn = '-1'; back.innerHTML = `${icon('chevron-left', 'flip-rtl')}<span>Previous</span>`;
      const next = document.createElement('button'); next.type = 'button'; next.className = 'btn ' + (wizard ? 'primary' : ''); next.dataset.sn = '1'; next.innerHTML = `<span class="sn-n">Next</span><span class="sn-l"></span>${icon('chevron-right', 'flip-rtl')}`;
      const anchor = saveBtn || null;
      foot.insertBefore(back, anchor); foot.insertBefore(next, anchor);
      nav.back = back; nav.next = next;
      [back, next].forEach(b => b.addEventListener('click', () => go(Math.min(pages - 1, Math.max(0, cur + +b.dataset.sn)))));
    }
    function go(p) { cur = p; draw(); body.scrollTop = 0; }
    bar.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) go(+b.dataset.t); });
    grid.addEventListener('input', debounce(draw, 120)); grid.addEventListener('change', debounce(draw, 60));
    new MutationObserver(ms => { if (ms.some(m => Array.from(m.addedNodes).some(n => n.nodeType === 1 && n.parentNode === grid))) tag(); }).observe(grid, { childList: true });
    dr.__secTabs = {
      errors(ids) {
        errPages = [];
        ids.forEach(id => { const n = dr.querySelector('#' + CSS.escape(id)) || dr.querySelector(`[data-err="${id}"]`); const c = n && kids().find(ch => ch.contains(n)); const p = c ? pg(c) : -1; if (p >= 0 && !errPages.includes(p)) errPages.push(p); });
        errPages.sort((a, b) => a - b);
        if (errPages.length && !errPages.includes(cur)) cur = errPages[0];
        draw();
      },
      go
    };
    draw();
  }
  const CODE_RE = /^[A-Za-z0-9_-]{1,30}$/;
  const normCode = c => String(c || '').trim().toUpperCase().replace(/^[-_\s]+|[-_\s]+$/g, '');

  /* ---------- Auto-generated codes ----------
   * Suggests a short code from the name (and prefix), unique among `taken`. The admin can still type their own;
   * once they do, the suggestion stops. Clearing the field brings the suggestion back. */
  const CODE_STOP = new Set(['THE', 'OF', 'AND', 'FOR', 'AT', 'IN', 'ON', 'A', 'AN']);
  function suggestCode(name, taken, o) {
    o = o || {};
    const drop = new Set(String(o.drop || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').split(' ').filter(Boolean));
    let w = String(name || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').split(' ').filter(x => x && !CODE_STOP.has(x) && !drop.has(x));
    if (!w.length) w = String(name || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').split(' ').filter(Boolean);
    const n = o.len || 4;
    let base = w.length >= 2 ? w.map(x => x[0]).join('').slice(0, 6) : (w[0] || '').slice(0, n);
    if (w.length >= 2 && base.length < 3) base = w[0].slice(0, 3) + w[1][0];
    if (o.prefix) base = base ? o.prefix + '-' + base : o.prefix;
    if (!base) return '';
    const set = new Set((taken || []).map(normCode));
    if (o.seq) { let i = 1; while (set.has(normCode(`${base}-${String(i).padStart(2, '0')}`))) i++; return `${base}-${String(i).padStart(2, '0')}`; }
    let c = base.slice(0, 30), i = 2;
    while (set.has(normCode(c))) c = base.slice(0, 27) + (i++);
    return c;
  }
  function autoCode(root, o) {
    const code = root.querySelector(o.code || '#fCode'); if (!code || code.readOnly || code.disabled) return;
    let touched = !!code.value.trim();
    const hint = code.closest('.field') && code.closest('.field').querySelector('.hint');
    const base = hint ? hint.textContent : '';
    const paint = () => {
      const dup = !!(o.taken && code.value.trim() && o.taken().map(normCode).includes(normCode(code.value)));
      if (hint) { hint.textContent = dup ? 'This code is already used. Choose another one.' : touched ? base : 'Auto-generated · unique · you can change it'; hint.classList.toggle('hint-bad', dup); }
      code.classList.toggle('bad', dup);
      /* The first hint may be hidden by the code helper (bilingual.js), so the duplicate message has its own visible line. */
      const fld = code.closest('.field');
      if (fld) {
        let dm = fld.querySelector(':scope > .code-dup');
        if (dup && !dm) { dm = document.createElement('div'); dm.className = 'hint hint-bad code-dup'; dm.setAttribute('role', 'alert'); fld.insertBefore(dm, fld.querySelector(':scope > .err') || null); }
        if (dm) { dm.textContent = dup ? 'This code is already used. Choose another one.' : ''; dm.hidden = !dup; }
        $$(':scope > .code-hint', fld).forEach(h => { h.hidden = dup; });
      }
    };
    const run = () => { if (touched) return; const v = o.make() || ''; if (code.value !== v) { code.value = v; code.dataset.auto = '1'; code.dispatchEvent(new Event('input', { bubbles: true })); code.dispatchEvent(new Event('change', { bubbles: true })); } paint(); };
    code.addEventListener('input', (e) => { if (!e.isTrusted) return; touched = !!code.value.trim(); delete code.dataset.auto; paint(); });
    code.addEventListener('blur', () => { if (!code.value.trim()) { touched = false; run(); } });
    const deps = (o.deps || []).join(',');
    if (deps) ['input', 'change'].forEach(t => root.addEventListener(t, (e) => { if (e.target !== code && e.target.matches && e.target.matches(deps)) run(); }));
    run();
  }
  function validUrl(u) { try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:'; } catch (e) { return false; } }
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const PHONE_RE = /^\+?[0-9 ()-]{6,20}$/;

  /* ---------- Audit drawer ---------- */
  /* AUD-05: record history is visible only with View Audit (Audit Log view). Admin Access alone is not enough. */
  function canViewAudit() { return can('admin.reports.audit', 'view'); }
  /* AUD-06: an audit event is visible through its "COMPANY / BRANCH" scope; company-level events need company-wide
   * scope; events without a scope follow the user they are about (same rule as the Audit Log screen). */
  function eventVisible(e, sc) {
    sc = sc || scopeFor('admin.reports.audit', 'view');
    if (sc.all) return true;
    if (window.Kit && Kit.eventInScope) return Kit.eventInScope(e, sc);   // same rule as the Audit Log (company administrators' actions hidden from branch scope)
    { const by = db.users.find(x => (e.user && x.login === e.user) || x.login === e.actor) || db.users.find(x => x.displayName === e.actor); if (by && outranks(by, sc)) return false; }
    const [cc, bc] = String(e.scope || '').split('/').map(x => x.trim());
    const co = cc && db.companies.find(c => c.code === cc);
    if (co && bc) return db.branches.some(b => b.companyId === co.id && b.code === bc && sc.branch(b.id));
    if (co) return sc.wholeCompany(co.id);
    const u = L.user(e.recordId) || db.users.find(x => x.login === e.record);
    return !!u && userInScope(u, sc);
  }
  function historyDrawer(recordId, title) {
    const hs = scopeFor('admin.reports.audit', 'view');
    const ev = db.audit.filter(e => e.recordId === recordId && eventVisible(e, hs));
    if (!canViewAudit()) {
      toast('You do not have View Audit permission for this record.', 'err'); return;
    }
    drawer({ title: 'History', sub: esc(title) + ' · read-only audit trail',
      body: ev.length ? `<div class="timeline">${ev.map(e => `<div class="tl-item"><b>${esc(e.action)}</b> ${badge(e.outcome)}<div class="meta">${fmtWhen(e.at)} · ${esc(e.actor)} · ${esc(e.source)} · ${esc(e.id)}</div>${e.reason ? `<div class="small" style="margin-top:4px">Reason: ${esc(e.reason)}</div>` : ''}${e.changes.length ? `<div class="diff" style="margin-top:8px"><div class="h">Field</div><div class="h">Before</div><div class="h">After</div>${e.changes.map(c => `<div>${esc(c[0])}</div><div class="old">${esc(c[1] || '(empty)')}</div><div class="new">${esc(c[2])}</div>`).join('')}</div>` : ''}</div>`).join('')}</div>`
        : `<div class="empty">${icon('history')}<b>No history yet</b><span>Changes to this record will appear here.</span></div>` });
  }

  /* Shared: deactivate / activate with impact */
  function statusToggle(o) {
    const deact = o.record.status === 'Active';
    confirm({ title: (deact ? 'Deactivate ' : 'Activate ') + o.label + '?',
      body: deact ? 'The record stays in history but cannot be used for new assignments. Existing contexts that depend on it stop authorizing on the next request.' : 'The record becomes available for new selections. Children that were disabled on their own stay disabled.',
      impact: deact ? o.impact : null, reason: true, tone: deact ? 'danger' : 'primary', confirm: deact ? 'Deactivate' : 'Activate',
      onConfirm: (reason) => {
        const before = o.record.status;
        o.record.status = deact ? 'Inactive' : 'Active';
        if (deact) { o.record.deactivationReason = reason; o.record.deactivatedAt = today(); } else { delete o.record.deactivationReason; delete o.record.deactivatedAt; }
        o.record.updatedBy = me().displayName; o.record.updatedAt = nowStamp(); o.record.version = (o.record.version || 1) + 1;
        save();
        audit((deact ? 'Deactivated' : 'Reactivated') + ' ' + o.entity.toLowerCase(), o.entity, { id: o.record.id, label: o.label }, [['Status', before, o.record.status]], { reason });
        toast(`${o.label} ${deact ? 'deactivated' : 'activated'}`);
        o.done && o.done();
      } });
  }

  function lastUpdated(r) { return `<span class="small muted">${esc(r.updatedBy || '')}<br>${fmtWhen(r.updatedAt)}</span>`; }
  function codeName(code, name, sub) { return `<div class="cell-main"><b>${esc(name)}</b><span class="mono">${esc(code)}</span>${sub ? ` · <span>${sub}</span>` : ''}</div>`; }

  /* ---------- Operation guard ----------
   * Revalidate before every protected operation: session, user status, context and permission.
   * Hidden buttons are never the only control. Returns true when allowed. */
  function guard(opt, action, what) {
    const s = session();
    const why = s ? sessionProblem(s) : 'ended';
    if (why) { endSession(why); return false; }
    const u = me();
    if (!u || u.status !== 'Active' || u.blocked) { endSession('ended'); return false; }
    if (!s.ctx || !contextsFor(u.id).some(c => ctxKey(c) === ctxKey(s.ctx))) {
      toast('Your current context is no longer valid. Choose another context.', 'err');
      setTimeout(() => { s.ctx = null; setSession(s); location.replace(R('context.html?invalid=1')); }, 1200);
      return false;
    }
    if (!can(opt, action || 'view')) {
      const ref = 'DEN-' + String(Date.now()).slice(-6);
      audit('Access denied', 'Authorization', { id: opt, label: (optionById(opt) || {}).name || opt }, [], { outcome: 'Denied', reason: 'Missing ' + (action || 'view') + ' permission' + (what ? ' for ' + what : '') + '. Reference ' + ref });
      toast('You do not have permission to do this. Reference ' + ref + '.', 'err');
      return false;
    }
    return true;
  }

  /* ---------- Organizational scope ----------
   * Which companies and branches the user may see or change through an option and action.
   * System-scope privileged roles: everything. Company-scope privileged roles: every branch of the
   * assignment's company. Anything else: the assignment's own branch only. */
  function scopeFor(opt, action) {
    const s = session(), out = { all: false, companies: new Set(), branches: new Set() };
    if (!s) return mkScope(out);
    db.assignments.filter(a => a.userId === s.userId && assignmentUsable(a).ok).forEach(a => {
      const r = L.role(a.roleId); if (!r) return;
      const acts = (r.perms || {})[opt] || [];
      if (!acts.includes(action || 'view')) return;
      const lvl = adminLevel(r);
      if (lvl === 'System') out.all = true;
      else if (lvl === 'Company') { out.companies.add(a.companyId); db.branches.filter(b => b.companyId === a.companyId).forEach(b => out.branches.add(b.id)); }
      else { out.companies.add(a.companyId); out.branches.add(a.branchId); }
    });
    return mkScope(out);
  }
  /* Role field adminLevel: System (every company), Company (the assignment's company) or Branch (the assignment's branch).
   * Company-wide and system-wide reach is an explicit grant on the role. */
  /* Roles a viewer may see: own-company roles in scope and the shared System roles. Protected
   * platform roles (System Administrator, Demo) are visible only to System-level administrators, so a hospital
   * handed over with its own super admin never sees the developer's roles. */
  /* USR-01: a user is in an administrator's scope through an assignment branch, the HR home branch or the branch the
   * user was created in. */
  /* REP-03 and segregation of duties: a user who holds company-wide (or system-wide) administration is outside
   * a branch-only scope, even when their working context is in that branch. A branch manager therefore never lists,
   * edits, blocks or reviews the hospital owner. */
  function outranks(u, sc) {
    if (!u || sc.all) return false;
    return db.assignments.some(a => a.userId === u.id && a.status === 'Active' && ['System', 'Company'].includes(adminLevel(L.role(a.roleId) || {})) && !sc.wholeCompany(a.companyId));
  }
  function userInScope(u, sc) {
    if (!u) return false; if (sc.all) return true;
    if (outranks(u, sc)) return false;
    const e = u.empId ? L.emp(u.empId) : null;
    return db.assignments.some(a => a.userId === u.id && sc.branch(a.branchId)) || !!(e && sc.branch(e.branchId)) || !!(u.branchId && sc.branch(u.branchId));
  }
  function roleVisible(r, sc) { if (!r) return false; if (sc.all) return true; if (r.scope === 'Branch') return sc.branch(r.branchId); return r.scope === 'System' ? !r.protected : sc.company(r.companyId); }
  /* ROL-03 grant authority for a Branch role: the branch manager of that branch decides the operational screens and
   * actions of their staff roles (stock, wards, billing, ...). Administration screens and Admin Access stay with the
   * rights the manager holds, and privileged roles stay with the company administrator. */
  function branchGrant(r, opt, act) {
    if (!r || r.scope !== 'Branch' || act === 'admin' || /^admin\./.test(opt)) return false;
    return scopeFor('admin.security.roles', 'edit').branch(r.branchId);
  }
  /* A branch works with the company's roles. When a branch changes one of them, it gets its own version of that role
   * (name and branch), the branch's people move to it, and the company role is no longer listed for that branch. */
  function roleVersion(base, brId) { return base && brId ? db.roles.find(x => x.baseRoleId === base.id && x.branchId === brId) : null; }
  function roleForBranch(r, brId) { if (!r || r.scope !== 'Company') return r; return roleVersion(r, brId) || r; }
  function makeRoleVersion(base, brId, perms, reason) {
    const have = roleVersion(base, brId); if (have) return have;
    const b = db.branches.find(x => x.id === brId);
    const r = stampNew({ id: uid('ro'), code: (base.code + '_' + (b.code || b.name)).toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 30), name: base.name + ' · ' + b.name,
      nameAr: base.nameAr ? base.nameAr + ' · ' + (b.nameAr || b.name) : '', scope: 'Branch', companyId: base.companyId, branchId: brId, baseRoleId: base.id,
      adminLevel: base.adminLevel, privileged: !!base.privileged, status: 'Active', protected: false, owner: base.owner || '', description: base.description || '', perms: JSON.parse(JSON.stringify(perms || base.perms || {})) });
    db.roles.push(r);
    const moved = db.assignments.filter(a => a.roleId === base.id && a.branchId === brId && a.status === 'Active');
    moved.forEach(a => { a.roleId = r.id; stampEdit(a); });
    save();
    audit('Branch version of role created', 'Role', { id: r.id, label: r.code }, [['Company role', '', base.code], ['Branch', '', b.name], ['People moved to it', '', String(moved.length)]], { reason });
    return r;
  }
  function adminLevel(r) { return r.adminLevel || (r.scope === 'System' && r.privileged ? 'System' : 'Branch'); }
  function mkScope(o) {
    o.company = (id) => o.all || o.companies.has(id);
    o.branch = (id) => o.all || o.branches.has(id);
    /* Company-level records (company master, company rules) need company-wide rights, not one branch. */
    o.wholeCompany = (id) => o.all || (o.companies.has(id) && db.branches.filter(b => b.companyId === id).every(b => o.branches.has(b.id)));
    o.label = o.all ? 'All companies' : Array.from(o.companies).map(id => (L.company(id) || {}).code).join(', ') + ' · ' + o.branches.size + ' branch' + (o.branches.size === 1 ? '' : 'es');
    return o;
  }

  /* ---------- Last usable privileged administrator ----------
   * Counts users who could still administer users and access if a change were applied.
   * The demo role is a walkthrough account and does not count. */
  const PRIV_OPTS = ['admin.security.users', 'admin.security.mapping', 'admin.security.roles'];
  function privilegedAdmins() {
    const ids = new Set();
    db.assignments.forEach(a => {
      if (!assignmentUsable(a).ok) return;
      const r = L.role(a.roleId);
      if (!r || !r.privileged || r.id === 'ro_demo' || (L.user(a.userId) || {}).emergency) return;   // break-glass is not a routine administrator
      if (PRIV_OPTS.every(o => ((r.perms || {})[o] || []).includes('edit') || ((r.perms || {})[o] || []).includes('add'))) ids.add(a.userId);
    });
    return Array.from(ids);
  }
  /* Simulate a change on a copy of the data; true when at least one privileged administrator remains. */
  function keepsAdmin(change) {
    // Simulate on copies of every list, then put the original lists back, so records the page
    // already holds stay the live ones.
    const orig = {}; Object.keys(db).forEach(k => { orig[k] = db[k]; db[k] = JSON.parse(JSON.stringify(db[k])); });
    let left = 0;
    try { change(db); left = privilegedAdmins().length; } finally { Object.keys(db).forEach(k => { if (k in orig) db[k] = orig[k]; else delete db[k]; }); }
    return left > 0;
  }
  const LAST_ADMIN_MSG = 'This change would leave no usable privileged administrator. Grant the role to another administrator first.';

  /* ---------- Concurrent edits ----------
   * Remember the version when a form opens; before saving, reload the stored record and compare. */
  function staleCheck(list, id, v0) {
    if (!id) return null;
    try {
      const stored = JSON.parse(localStorage.getItem(STORE_KEY));
      const r = ((stored && stored[list]) || []).find(x => x.id === id);
      if (r && (r.version || 1) !== (v0 || 1)) return `This record was changed by ${r.updatedBy || 'another user'} at ${fmtWhen(r.updatedAt)}. Close the form and open it again to see the changes.`;
    } catch (e) { /* ignore */ }
    return null;
  }

  /* ---------- Created and changed stamps (standard fields) ---------- */
  function stampNew(rec) { takeCustom(rec); const n = (me() || {}).displayName || 'System'; rec.createdBy = n; rec.createdAt = nowStamp(); rec.updatedBy = n; rec.updatedAt = rec.createdAt; rec.version = 1; return rec; }
  function stampEdit(rec) { takeCustom(rec); rec.updatedBy = (me() || {}).displayName || 'System'; rec.updatedAt = nowStamp(); rec.version = (rec.version || 1) + 1; return rec; }
  /* Shared System roles are maintained by the platform: a hospital administrator outside System scope sees the
   * platform as the maker, not the names of another hospital's staff. */
  function roleStamp(r) {
    if (!r || r.scope !== 'System') return r;
    try { if (scopeFor('admin.security.roles', 'view').all) return r; } catch (e) { return r; }
    return Object.assign({}, r, { createdBy: 'System Setup', updatedBy: 'System Setup' });
  }
  function createdLine(r) { return r.createdAt ? `Created by ${esc(r.createdBy || '-')} on ${fmtWhen(r.createdAt)} · Last changed by ${esc(r.updatedBy || '-')} on ${fmtWhen(r.updatedAt)} · Version ${esc(r.version || 1)}` : `Last changed by ${esc(r.updatedBy || '-')} on ${fmtWhen(r.updatedAt)} · Version ${esc(r.version || 1)}`; }

  /* ---------- Recoverable errors ----------
   * Shows a message with a reference number and no internal details. Add ?fail=save to any admin URL
   * to see the first save fail once. */
  function failure(msg, retry) {
    const ref = 'ERR-' + String(Date.now()).slice(-6);
    confirm({ title: 'Something went wrong', icon: 'triangle-alert', tone: 'warn', body: `${esc(msg || 'The change was not saved.')} Nothing was changed, so you can try again safely.<div class="small muted" style="margin-top:8px">Reference ${ref}</div>`, confirm: retry ? 'Try again' : 'Close', onConfirm: () => { retry && retry(); } });
    return ref;
  }
  let failOnce = param('fail') === 'save';
  function simulatedFailure() { if (failOnce) { failOnce = false; return true; } return false; }

  /* ---------- Unsaved changes ---------- */
  const dirtyForms = new Set();
  document.addEventListener('input', (e) => { const d = e.target.closest && e.target.closest('.drawer'); if (d && !e.target.closest('.filters')) dirtyForms.add(d); });
  function isDirty() { Array.from(dirtyForms).forEach(d => { if (!document.body.contains(d)) dirtyForms.delete(d); }); return dirtyForms.size > 0; }
  function clearDirty() { dirtyForms.clear(); }
  function confirmLeave(go, what) {
    if (!isDirty()) { go(); return; }
    confirm({ title: 'Discard unsaved changes?', body: `You have unsaved changes in an open form. If you ${what || 'continue'}, they are lost.`, tone: 'warn', icon: 'triangle-alert', confirm: 'Discard changes', onConfirm: () => { clearDirty(); go(); } });
  }
  window.addEventListener('beforeunload', (e) => { if (isDirty()) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- Maker-checker approval ----------
   * When the Entity Rule "Administrative change approval" is on, privileged role grants and role permission
   * changes are saved as a request with no effect. Another user with Approve on the same option applies or
   * rejects it. Payload ops are generic: { list, add } adds a record, { list, id, patch } changes fields. */
  /* ==================== ==================== */
  const num = (k, br, d) => { const v = Number(effectiveRule(k, br).value); return isFinite(v) && v > 0 ? v : d; };
  const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(String(a).slice(0, 10) + 'T00:00:00')) / 86400000);
  const addDaysIso = (iso, n) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); const p = x => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const addMonthsIso = (iso, n) => { const d = new Date(iso.slice(0, 10) + 'T00:00:00'); d.setMonth(d.getMonth() + n); const p = x => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  function homeBranchOf(u) { const a = db.assignments.find(x => x.userId === u.id && x.isDefault) || db.assignments.find(x => x.userId === u.id); return a ? a.branchId : (u.branchId || 'br_01'); }

  /* ---- LOG-11: devices with an active session. The browser keeps a device id in a cookie. ---- */
  function deviceId() {
    const m = document.cookie.match(/(?:^|; )orbit_device=([^;]+)/); if (m) return m[1];
    const id = 'dv_' + Math.random().toString(36).slice(2, 10);
    document.cookie = 'orbit_device=' + id + '; path=/; max-age=31536000; SameSite=Lax'; return id;
  }
  function deviceName() {
    const ua = navigator.userAgent;
    const os = /iPad|iPhone/.test(ua) ? 'iOS' : /Mac/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : 'Linux';
    const br = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox/.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
    return os + ' · ' + br;
  }
  function normSessions() {
    db.sessions = db.sessions || []; let ch = false;
    db.sessions.forEach(x => ['startedAt', 'lastActive'].forEach(k => { if (typeof x[k] === 'string' && x[k].indexOf('NOW-') === 0) { x[k] = Date.now() - Number(x[k].slice(4)) * 60000; ch = true; } }));
    if (ch) save();
  }
  function liveSessions(userId) {
    normSessions();
    const u = L.user(userId) || {}; const hrs = num('max_session_hours', homeBranchOf(u), 12);
    return db.sessions.filter(x => x.userId === userId && x.status === 'Active' && Date.now() - x.startedAt < hrs * 3600000);
  }
  const otherDeviceSessions = userId => liveSessions(userId).filter(x => x.deviceId !== deviceId());
  function deviceLimit(u) { const br = homeBranchOf(u); return { limit: num('concurrent_sessions', br, 2), policy: effectiveRule('device_limit_policy', br).value || 'Let the user end a session' }; }
  function openDeviceSession(u, shared) {
    normSessions(); const did = deviceId();
    db.sessions.forEach(x => { if (x.userId === u.id && x.deviceId === did && x.status === 'Active') Object.assign(x, { status: 'Ended', endedAt: Date.now(), endReason: 'New sign-in on this device' }); });
    const ss = { id: uid('ss'), userId: u.id, deviceId: did, device: deviceName(), ip: '10.20.4.18', startedAt: Date.now(), lastActive: Date.now(), status: 'Active', shared: !!shared };
    db.sessions.push(ss); save(); return ss.id;
  }
  function endDeviceSession(sid, reason) { normSessions(); const x = db.sessions.find(y => y.id === sid); if (x && x.status === 'Active') { Object.assign(x, { status: 'Ended', endedAt: Date.now(), endReason: reason || 'Signed out' }); save(); } }

  /* ---- LOG-10 / LOG-12 / HOM-10 helpers ---- */
  function sessionLimits(s) {
    s = s || session(); if (!s) return null;
    const br = s.ctx && s.ctx.branchId || homeBranchOf(L.user(s.userId) || {});
    const idleMin = s.shared ? num('shared_idle_timeout', br, 5) : num('idle_timeout', br, 15);
    const maxH = s.emergency ? (db.emergency && db.emergency.minutes || 60) / 60 : num('max_session_hours', br, 12);
    return { idleMin, maxH, maxEnd: (s.issuedAt || Date.now()) + maxH * 3600000 };
  }

  /* ---- LOG-12: quick lock and re-verification ---- */
  function lockScreen(why) {
    const s = session(); if (!s) return; const u = me(); if (!u) return;
    s.locked = true; writeSession(s);
    if (s.shared) clearSharedCache();
    audit('Screen locked', 'Session', { id: u.id, label: u.login }, [], { reason: why || 'Quick lock' });
    showLock();
  }
  function showLock() {
    const u = me(); if (!u || $('.lockscreen')) return;
    document.body.classList.add('is-locked');
    const el = document.createElement('div'); el.className = 'lockscreen'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Screen locked');
    const lctx = (session() || {}).ctx || {}, lco = L.company(lctx.companyId) || {}, lbr = L.branch(lctx.branchId) || {};
    const lockedAt = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    el.innerHTML = `<div class="lk-brand"><img src="${esc(brandLogoDark())}" alt=""><b translate="no">${esc(brandName())}</b></div>
      <div class="lk-clock" aria-hidden="true"><div class="lk-time" id="lkTime"></div><div class="lk-date" id="lkDate"></div></div>
      <div class="lock-card lk-card">
        <div class="lk-av"><span class="avatar ${avatarTone(u.displayName)}" translate="no">${avatarIn(u)}</span><span class="lk-badge">${icon('lock-keyhole')}</span></div>
        <h2>${esc(u.displayName)}</h2>
        <p class="lk-sub">${esc(rolesLabel(u.id, lctx) || u.login)}</p>
        <p class="lk-note"><span>Screen locked at</span> <bdi>${esc(lockedAt)}</bdi>.<br><span>Your work is hidden. Enter your password to continue.</span></p>
        <form id="unlockF" class="stack" novalidate><div class="field"><label for="unlockPw">Password</label><div class="lk-pw">${icon('lock', 'lk-lead')}<input class="input" type="password" id="unlockPw" autocomplete="current-password" placeholder="Your password"><button type="button" class="lk-eye" id="lkEye" aria-label="Show password" title="Show password">${icon('eye')}</button></div></div>
        <div class="err hidden" id="unlockErr">The password is not correct.</div>
        <button class="btn primary lg" id="unlockGo" type="submit" disabled>${icon('lock-open')} Unlock</button></form>
        <button class="lk-switch" id="switchUser" type="button">${icon('users')} <span>Not you?</span> <span class="lk-sw">Switch user</span></button>
      </div>
      ${lco.name ? `<div class="lk-foot">${icon('hospital')}<span>${esc(lco.name)}${lbr.name ? ' · ' + esc(lbr.name) : ''}</span></div>` : ''}`;
    document.body.appendChild(el);
    const pw = $('#unlockPw', el), go = $('#unlockGo', el);
    pw.addEventListener('input', () => { go.disabled = !pw.value; $('#unlockErr', el).classList.add('hidden'); });
    const eye = $('#lkEye', el); eye.addEventListener('click', () => { const show = pw.type === 'password'; pw.type = show ? 'text' : 'password'; eye.innerHTML = icon(show ? 'eye-off' : 'eye'); eye.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); eye.title = eye.getAttribute('aria-label'); pw.focus(); });
    const tick = () => { const n = new Date(), t = $('#lkTime', el), d = $('#lkDate', el); if (!t) return; t.textContent = n.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); d.textContent = n.toLocaleDateString((window.I18N || {}).lang === 'ar' ? 'ar-KW-u-nu-latn' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); };
    tick(); setInterval(tick, 15000);
    $('#unlockF', el).addEventListener('submit', e => {
      e.preventDefault(); if (!pw.value) return;
      if (pw.value !== u.demoPassword) { $('#unlockErr', el).classList.remove('hidden'); pw.value = ''; go.disabled = true; audit('Unlock failed', 'Session', { id: u.id, label: u.login }, [], { outcome: 'Failure' }); return; }
      const s = session(); delete s.locked; s.lastActive = Date.now(); writeSession(s);
      audit('Screen unlocked', 'Session', { id: u.id, label: u.login }, []);
      location.reload();   // screens, filters and cached data start fresh
    });
    $('#switchUser', el).addEventListener('click', () => { audit('User switched (lock screen)', 'Session', { id: u.id, label: u.login }, []); signOutClean('out=1'); });
    setTimeout(() => pw.focus(), 50);
  }
  function signOutClean(q) {
    const s = session(); if (s && s.sid) endDeviceSession(s.sid, 'Signed out');
    if (s && s.shared) clearSharedCache();
    clearSession(); try { sessionStorage.clear(); } catch (e) { /* ignore */ }
    prefs.recent = []; resetTheme();   // the next page opens light; this screen keeps its theme until it is left (no flash)
    location.href = R('login.html?' + (q || 'out=1'));
  }
  /* Designated sensitive actions ask for the password again on a shared workstation. */
  function reverify(title, onOk) {
    const s = session(); const u = me();
    if (!s || !s.shared || !u) { onOk(); return; }
    confirm({ title: 'Confirm it is you', tone: 'primary', icon: 'shield-check', confirm: 'Verify and continue',
      body: `<p>${esc(title || 'This action')} is a sensitive action. On a shared workstation your password is needed again.</p><div class="field"><label for="rvPw">Password</label><input class="input" type="password" id="rvPw" autocomplete="current-password"></div><div class="err hidden" id="rvErr">The password is not correct.</div>`,
      onMount: (m) => { const ok = $('[data-ok]', m); const pw = $('#rvPw', m); ok.disabled = true; pw.addEventListener('input', () => { ok.disabled = !pw.value; }); setTimeout(() => pw.focus(), 50);
        ok.addEventListener('click', (e) => { if (pw.value !== u.demoPassword) { e.stopImmediatePropagation(); $('#rvErr', m).classList.remove('hidden'); pw.value = ''; ok.disabled = true; } }, true); },
      onConfirm: () => { audit('Identity re-verified', 'Session', { id: u.id, label: u.login }, [], { reason: title || '' }); onOk(); } });
  }

  /* ---- AUD-09: security alerts for designated security staff ---- */
  function raiseAlert(kind, text, severity, companyId) {
    db.securityAlerts = db.securityAlerts || [];
    // One open alert per kind and company per hour: a repeat updates it instead of adding another.
    const recent = db.securityAlerts.find(a => a.kind === kind && a.status === 'Open' && (a.companyId || null) === (companyId || null) && Date.now() - (a.ts || 0) < 3600000);
    if (recent) { recent.text = text; recent.at = nowStamp(); recent.count = (recent.count || 1) + 1; save(); return recent; }
    const a = { id: uid('sa'), at: nowStamp(), ts: Date.now(), kind, severity: severity || 'High', text, companyId: companyId || null, status: 'Open', by: 'System' };
    db.securityAlerts.unshift(a); save(); return a;
  }
  const isSecurityStaff = u => !!u && ((db.emergency && (db.emergency.securityStaff || []).includes(u.id)) || db.assignments.some(a => a.userId === u.id && assignmentUsable(a).ok && (L.role(a.roleId) || {}).id === 'ro_audit'));
  function alertsFor(u) { if (!isSecurityStaff(u)) return []; return (db.securityAlerts || []).filter(a => !a.companyId || db.assignments.some(x => x.userId === u.id && x.companyId === a.companyId) || (L.role((db.assignments.find(x => x.userId === u.id) || {}).roleId) || {}).scope === 'System'); }

  /* ---- AUD-07: append-only audit with a checksum chain ---- */
  function hashStr(str) { let h1 = 0x811c9dc5, h2 = 0x01000193; for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619) >>> 0; h2 = Math.imul(h2 ^ c, 2246822519) >>> 0; } return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0'); }
  const evCore = e => JSON.stringify([e.id, e.at, e.actor, e.action, e.entity, e.recordId, e.record, e.outcome, e.reason, e.changes || [], e.priority || '']);
  function sealAudit() {
    const list = db.audit || []; if (!list.length) return;
    if (list.every(e => e.hash)) return;
    let prev = 'GENESIS';
    for (let i = list.length - 1; i >= 0; i--) { const e = list[i]; e.prevHash = prev; e.hash = hashStr(prev + evCore(e)); prev = e.hash; }
    save();
  }
  function verifyAudit() {
    const list = db.audit || []; const broken = []; let prev = 'GENESIS';
    for (let i = list.length - 1; i >= 0; i--) { const e = list[i]; if (e.prevHash !== prev || e.hash !== hashStr(prev + evCore(e))) broken.push(e); prev = e.hash; }
    return { ok: !broken.length, count: list.length, broken };
  }

  /* ---- ADM-12: critical actions are high-priority audit records with a tracking id ---- */
  const CRITICAL = /(deactivated|reactivated|^Role (created|copied|edited|deleted)|Role permissions changed|Privileged role settings changed|^Assignment (granted|revoked|edited|deleted)|^Access (removed|confirmed)|blocked|disabled|expired|suspended|Password reset initiated|Administrator password reset|MFA required|MFA requirement removed|^Rule version|Emergency access|Change approved and applied)/i;
  const isCritical = (action, entity, changes) => CRITICAL.test(action) || (entity === 'Department' && (changes || []).some(c => /account/i.test(c[0] || '')));

  /* ---- USR-28: unused accounts ---- */
  function inactivity(u) {
    if (!u || u.emergency || u.status !== 'Active' || u.blocked) return null;
    const last = [u.lastLogin, u.activeFrom, u.reactivatedAt].filter(Boolean).map(x => String(x).slice(0, 10)).sort().pop(); if (!last) return null;
    const br = homeBranchOf(u); const flagD = num('inactivity_flag_days', br, 45), suspD = num('inactivity_suspend_days', br, 90);
    const days = daysBetween(last, today());
    return { days, flagged: days >= flagD, suspend: days >= suspD, flagD, suspD, suspendOn: addDaysIso(last, suspD) };
  }
  /* ---- USR-29: professional licence ---- */
  function licenseState(u) {
    if (!u || !(u.isDoctor || u.isNurse || u.isTech)) return null;
    const l = u.license; if (!l || !l.no) return { state: 'Missing', text: 'No licence recorded' };
    if (l.status === 'Suspended') return { state: 'Suspended', text: 'Suspended by ' + (l.authority || 'the authority'), l };
    if (!l.expiry) return { state: 'Valid', l };
    const d = daysBetween(today(), l.expiry);
    if (d < 0) return { state: 'Expired', text: 'Expired on ' + fmtDate(l.expiry), days: d, l };
    if (d <= 30) return { state: 'Expiring', text: 'Expires in ' + d + ' day' + (d === 1 ? '' : 's'), days: d, l };
    return { state: 'Valid', days: d, l };
  }
  const clinicalRightsSuspended = u => { const s = licenseState(u); return !!s && (s.state === 'Expired' || s.state === 'Suspended'); };
  /* ---- USR-27: Non Employee sponsor ---- */
  function sponsorState(u) {
    if (!u || u.type !== 'Non Employee' || u.emergency || u.login === 'demo') return null;
    // SCP-04: the first administrator handed over at setup (a protected role) is not a sponsored visitor account.
    if (db.assignments.some(a => a.userId === u.id && (L.role(a.roleId) || {}).protected)) return null;
    const e = u.sponsorEmpId ? L.emp(u.sponsorEmpId) : null;
    const max = num('nonemp_max_days', homeBranchOf(u), 180);
    const tooLong = !u.activeTo || daysBetween(u.activeFrom || today(), u.activeTo) > max;
    const issues = [];
    if (!e) issues.push('No employee sponsor');
    else if (e.hrStatus !== 'Active') issues.push('Sponsor ' + e.name + ' is ' + String(e.hrStatus).toLowerCase() + ': reassign the sponsor or deactivate');
    if (tooLong) issues.push(u.activeTo ? 'Validity is longer than ' + max + ' days' : 'No Active To date (maximum ' + max + ' days)');
    return { sponsor: e, max, issues };
  }

  /* ---- RPT-17: reminders before cut-offs ---- */
  function reminderDays(br) { return String(effectiveRule('reminder_days', br).value || '30, 14, 7, 1').split(/[^0-9]+/).map(Number).filter(n => n > 0).sort((a, b) => b - a); }
  function stageFor(daysLeft, stages) { let st = null; stages.forEach(s => { if (daysLeft <= s) st = s; }); return st; }
  function supervisorOf(u) { const e = u.empId ? L.emp(u.empId) : null; const d = e && (e.deptId || null) ? L.dept(e.deptId) : null; const hod = d && d.hodEmpId ? L.emp(d.hodEmpId) : null; return hod && hod.id !== (e || {}).id ? hod.name : 'Head of department'; }
  function reminders(scopeOk) {
    const out = []; const t = today();
    const push = (o) => { if (o.daysLeft < 0) return; const st = stageFor(o.daysLeft, o.stages); if (st == null) return; out.push(Object.assign(o, { stage: st, sent: (db.reminderLog || []).some(r => r.key === o.key + '@' + st) })); };
    (db.users || []).filter(u => !u.emergency && u.login !== 'demo' && (!scopeOk || scopeOk(u))).forEach(u => {
      const br = homeBranchOf(u); const stages = reminderDays(br);
      const v = userUsable(u);
      if (u.status === 'Active' && v.ok && v.endsOn) push({ key: 'acct:' + u.id, kind: 'Account expiry', userId: u.id, subject: u.displayName, cutoff: v.endsOn, daysLeft: daysBetween(t, v.endsOn), stages, to: ['User', supervisorOf(u), 'Access administrator'] });
      const sp = sponsorState(u);
      if (sp && sp.sponsor && u.activeTo && u.status === 'Active') push({ key: 'spon:' + u.id, kind: 'Sponsorship ends', userId: u.id, subject: u.displayName, cutoff: u.activeTo, daysLeft: daysBetween(t, u.activeTo), stages, to: ['Sponsor ' + sp.sponsor.name, 'Access administrator'] });
      const ls = licenseState(u);
      if (ls && ls.l && ls.l.expiry && u.status === 'Active') push({ key: 'lic:' + u.id, kind: 'Licence expiry', userId: u.id, subject: u.displayName, cutoff: ls.l.expiry, daysLeft: daysBetween(t, ls.l.expiry), stages, to: ['User', 'HR', 'Credentialing'] });
      const ia = inactivity(u);
      if (ia && ia.flagged && !ia.suspend) push({ key: 'idle:' + u.id, kind: 'Inactivity suspension', userId: u.id, subject: u.displayName, cutoff: ia.suspendOn, daysLeft: daysBetween(t, ia.suspendOn), stages, to: ['User', supervisorOf(u), 'Access administrator'] });
    });
    (db.assignments || []).filter(a => a.status === 'Active' && a.to).forEach(a => {
      const u = L.user(a.userId); if (!u || u.emergency || (scopeOk && !scopeOk(u, a))) return;
      push({ key: 'asg:' + a.id, kind: 'Role assignment ends', userId: u.id, assignmentId: a.id, subject: u.displayName + ' · ' + L.rName(a.roleId), cutoff: a.to, daysLeft: daysBetween(t, a.to), stages: reminderDays(a.branchId), to: ['User', supervisorOf(u), 'Access administrator'] });
    });
    return out.sort((x, y) => x.daysLeft - y.daysLeft);
  }
  /* ---- RPT-18: recurring access reviews ---- */
  function reviewItems(scopeOk) {
    const t = today();
    return (db.assignments || []).filter(a => a.status === 'Active' && assignmentUsable(a).ok).map(a => {
      const u = L.user(a.userId), r = L.role(a.roleId) || {};
      if (!u || u.emergency || u.login === 'demo' || (scopeOk && !scopeOk(u, a))) return null;
      const high = isPrivilegedRole(r); const br = a.branchId;
      const months = high ? num('review_high_months', br, 3) : num('review_std_months', br, 6);
      const last = (a.reviewedAt || a.lastReviewedAt || a.from || t).slice(0, 10); const due = addMonthsIso(last, months);
      const left = daysBetween(t, due);
      const d = L.dept(a.deptId); const hod = d && d.hodEmpId ? L.emp(d.hodEmpId) : null;
      /* RPT-18: administrator and high-risk access is reviewed by the company administrator; other staff access by the
       * head of the department, or the branch manager of the branch. Nobody reviews their own access. */
      const adminRole = Object.entries(r.perms || {}).some(([k, v]) => /^admin\.(security|org|masters|settings)/.test(k) && (v || []).some(x => ['add', 'edit', 'approve'].includes(x)));
      const b = L.branch(a.branchId) || {}, mgr = b.adminUserId && b.adminUserId !== u.id ? L.user(b.adminUserId) : null;
      const kind = high || adminRole ? 'company' : 'branch';
      const reviewer = kind === 'company' ? 'Company administrator'
        : hod ? hod.name + ' (head of department)' : mgr ? mgr.displayName + ' (branch manager)' : 'Company administrator';
      const status = left < -14 ? 'Escalated' : left < 0 ? 'Overdue' : left <= 14 ? 'Due soon' : 'Up to date';
      const reviewerId = kind === 'branch' && !hod && mgr ? mgr.id : null;
      return { a, u, r, high, months, last, due, left, reviewer, reviewerId, kind, status };
    }).filter(Boolean).sort((x, y) => x.left - y.left);
  }
  /* LOG-06 and the Entity Rule "Privileged-user MFA required": MFA when the account requires it, or when the user
   * holds a usable privileged role and the rule is on for their home branch. The prototype walkthrough role
   * (Demo: All Modules) is not a production role and is exempt. Returns the reason, or '' when no MFA. */
  function mfaReason(u) {
    if (!u) return '';
    if (u.mfa) return 'Required for this account';
    const a0 = db.assignments.find(x => x.userId === u.id && x.isDefault) || db.assignments.find(x => x.userId === u.id);
    const br = a0 ? a0.branchId : (u.branchId || 'br_01');
    const v = effectiveRule('mfa_privileged', br).value;
    if (!(v === true || v === 'true' || v === 'Yes' || v === 1)) return '';
    const priv = db.assignments.some(a => a.userId === u.id && a.roleId !== 'ro_demo' && assignmentUsable(a).ok && (L.role(a.roleId) || {}).privileged);
    return priv ? 'Required by Entity Rule: privileged role' : '';
  }
  const mfaRequired = u => !!mfaReason(u);
  function approvalRequired() { const s = session(); return !!(s && s.ctx && effectiveRule('admin_approval', s.ctx.branchId).value); }
  function requestChange(o) {
    db.pendingChanges = db.pendingChanges || [];
    const u = me() || {};
    const req = { id: uid('chg'), no: 'CHG-' + String(1000 + db.pendingChanges.length + 1), type: o.type, opt: o.opt, label: o.label, summary: o.summary || [], ops: o.ops, reason: o.reason || '', requestedBy: u.displayName, requestedById: u.id, requestedAt: nowStamp(), status: 'Pending approval' };
    db.pendingChanges.unshift(req); save();
    audit('Change submitted for approval', o.entity || 'Approval', { id: req.id, label: req.no + ' · ' + o.label }, req.summary, { reason: o.reason || '' });
    return req;
  }
  function pendingFor(pred) { return (db.pendingChanges || []).filter(c => c.status === 'Pending approval' && (!pred || pred(c))); }
  function canDecide(c) { const u = me(); return !!u && c.status === 'Pending approval' && c.requestedById !== u.id && can(c.opt, 'approve') && (!c.companyAdmin || scopeFor(c.opt, 'approve').wholeCompany(c.companyAdmin)); }
  function applyOps(ops) {
    ops.forEach(op => {
      const list = db[op.list] = db[op.list] || [];
      if (op.remove) { const i = list.findIndex(x => x.id === op.id); if (i >= 0) list.splice(i, 1); }
      else if (op.add) list.push(op.add);
      else { const r = list.find(x => x.id === op.id); if (r) Object.assign(r, op.patch); }
    });
  }
  function decideChange(id, approve, reason) {
    const c = (db.pendingChanges || []).find(x => x.id === id);
    if (!c || !canDecide(c)) { toast('You cannot decide this request. The requester cannot approve their own change.', 'err'); return false; }
    /* ROL-03, MAP-02: an access grant is revalidated for the approver at decision time (grant authority, scope,
     * inactive records, blocked user, overlapping duplicate), with the same checks as Access Mapping. */
    if (approve && (c.ops || []).some(op => op.list === 'assignments')) {
      const why = window.Mapping && window.Mapping.approvalCheck ? window.Mapping.approvalCheck(c) : 'Open Access Mapping to decide this request.';
      if (why) { toast('You cannot approve ' + c.no + ': ' + why, 'err'); audit('Change approval failed', 'Approval', { id: c.id, label: c.no + ' · ' + c.label }, [], { outcome: 'Failure', reason: why }); return false; }
    }
    if (approve && !keepsAdmin(d => { applyOpsOn(d, c.ops); })) { toast(LAST_ADMIN_MSG, 'err'); return false; }
    if (approve) applyOps(c.ops);
    c.status = approve ? 'Approved' : 'Rejected'; c.decidedBy = me().displayName; c.decidedAt = nowStamp(); c.decisionReason = reason || '';
    save();
    audit(approve ? 'Change approved and applied' : 'Change rejected', 'Approval', { id: c.id, label: c.no + ' · ' + c.label }, c.summary, { reason: reason || '' });
    return true;
  }
  function applyOpsOn(d, ops) { ops.forEach(op => { const list = d[op.list] = d[op.list] || []; if (op.remove) { const i = list.findIndex(x => x.id === op.id); if (i >= 0) list.splice(i, 1); return; } if (op.add) list.push(JSON.parse(JSON.stringify(op.add))); else { const r = list.find(x => x.id === op.id); if (r) Object.assign(r, JSON.parse(JSON.stringify(op.patch))); } }); }

  /* Instant tooltips for icon buttons: reuse their title text, keep it for screen readers via aria-label. */
  (function tooltips() {
    let tip = null, cur = null;
    const show = (el) => {
      const t = el.getAttribute('data-tt') || el.getAttribute('title');
      if (!t) return;
      if (el.hasAttribute('title')) { el.setAttribute('data-tt', t); el.removeAttribute('title'); }
      if (!tip) { tip = document.createElement('div'); tip.className = 'tip-pop'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip); }
      tip.textContent = t; cur = el;
      tip.classList.toggle('in-layer', !!el.closest('.drawer, .modal, .palette, .menu'));   // buttons behind an open panel keep their tooltip hidden
      const r = el.getBoundingClientRect(), w = tip.offsetWidth;
      tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
      tip.style.top = (r.top - 34 < 8 ? r.bottom + 8 : r.top - 34) + 'px';
      requestAnimationFrame(() => tip && tip.classList.add('show'));
    };
    const hide = () => { cur = null; if (tip) tip.classList.remove('show'); };
    document.addEventListener('mouseover', (e) => { const el = e.target.closest && e.target.closest('.icon-btn, .sb-tool, .tpill[title], [data-tt], :is(.row-acts, .mx-acts, td.actions, .acts) .btn.ghost'); if (el && el !== cur) show(el); else if (!el && cur) hide(); });
    document.addEventListener('focusin', (e) => { const el = e.target.closest && e.target.closest('.icon-btn, .sb-tool, :is(.row-acts, .mx-acts, td.actions, .acts) .btn.ghost'); if (el) show(el); });
    ['focusout', 'scroll', 'click'].forEach(ev => document.addEventListener(ev, hide, true));
  })();

  /* App version shown on the sign-in page. Change it only for a major release (1.0 -> 2.0). */
  const APP_VERSION = '1.0';
  /* Privacy policy page opened from the sign-in footer; a value in db.support.privacyUrl replaces it. */
  const PRIVACY_URL = 'privacy.html';
  /* The name of a company administrator is not shown to a branch-level viewer (REP-03). */
  function nameFor(name, sc) { if (!name || !sc || sc.all) return name; const u = db.users.find(x => x.displayName === name || x.login === name); return u && outranks(u, sc) ? 'Company administrator' : name; }
  window.UI = { ovLink, ORG_TYPES_STD, mdCanAdd: () => !session() || mdCan(), SETTINGS_TABS, settingsTabsFor, formLayout, captureLayout, addKinds, canAddTo, listOf, addOption, canRemoveOpt, removeOption, promptText, canDesignForms, addFieldDialog, nameFor, roleVersion, roleForBranch, makeRoleVersion, branchGrant, outranks, APP_VERSION, PRIVACY_URL, THEMES, themeColours, applyBrand, hs, activeTheme, featureOff, CORE_ON, pluginsOn, formCat, formList, formCfg, CX_TYPES, customInput, applyForm, customChanged, customView, printFormats, defaultFormat, HS_SECTIONS, settingsAllowed, settingsVisible, isSystemAdmin, isAdminRole, isPrivilegedRole, isPrivilegedRight, branchAdminPerms, companyAdminOf, adminsOfBranch, provisionBranchAdmin, tempPassword, docHead, docFoot, docWatermark, brandLogo, brandLogoFull, brandLogoDark, brandName, maintState, fmtLocal, ROOT, R, relPath, ageOf, moduleScreens, visibleModules, navModules, navScreens, NAV_GROUPS, openPalette, db, save, resetDb, by, L, uid, today, nowStamp, esc, icon, $, $$, initials, param, fmtDate, badge, tupleText, ctxKey, contextsFor, permsFor, optionById, can, assignmentUsable, isActiveOn,
    session, setSession, clearSession, me, audit, toast, drawer, confirm, page, table, field, statusField, showErrors, CODE_RE, normCode, suggestCode, autoCode, validUrl, EMAIL_RE, PHONE_RE,
    mfaRequired, mfaReason, deviceId, deviceName, liveSessions, otherDeviceSessions, deviceLimit, openDeviceSession, endDeviceSession, sessionLimits, lockScreen, signOutClean, resetTheme, htmlFrame, linkFrame, formCode: { field: fieldCode, page: formPage, sync: syncCode, current: designCode, extra: FORM_EXTRA, system: formSystem, upload: uploadBox }, reverify, raiseAlert, isSecurityStaff, alertsFor, sealAudit, verifyAudit, hashStr, isCritical, inactivity, licenseState, clinicalRightsSuspended, sponsorState, reminders, reviewItems, reminderDays, daysBetween, addDaysIso, addMonthsIso, homeBranchOf, historyDrawer, catalog, statusToggle, lastUpdated, codeName, prefs, savePrefs, contextPicker, effectiveRule, passwordRules, pwField, bindEyes, hasAnyAdmin, ADMIN_OPTS, rolesLabel,
    guard, scopeFor, privilegedAdmins, keepsAdmin, LAST_ADMIN_MSG, staleCheck, stampNew, stampEdit, createdLine, failure, simulatedFailure, isDirty, clearDirty, confirmLeave,
    fmtWhen, tzLabel, ctxTimezone, sessionProblem, endSession, userUsable, adminLevel, roleVisible, userInScope, roleStamp, eventVisible,
    approvalRequired, requestChange, pendingFor, canDecide, decideChange, openChangePassword, openMyProfile, openContextSwitcher, canViewAudit, avatarTone };
})();

/* Number fields never take a negative value: the minus key is blocked and the spinner stops at 0.
   A field that really needs negatives sets min below 0 or data-negative. */
(function () {
  const allowNeg = el => el.hasAttribute('data-negative') || (el.min !== '' && Number(el.min) < 0);
  const isNum = el => el && el.tagName === 'INPUT' && el.type === 'number' && !allowNeg(el);
  document.addEventListener('keydown', e => { if (isNum(e.target) && (e.key === '-' || e.key === 'e' || e.key === 'E' || e.key === '+')) e.preventDefault(); }, true);
  document.addEventListener('input', e => { const el = e.target; if (!isNum(el)) return; if (el.value !== '' && Number(el.value) < 0) el.value = '0'; if (el.min === '') el.min = '0'; }, true);
  document.addEventListener('focusin', e => { const el = e.target; if (isNum(el) && el.min === '') el.min = '0'; }, true);
  document.addEventListener('paste', e => { const el = e.target; if (!isNum(el)) return; const t = (e.clipboardData || window.clipboardData).getData('text'); if (/-/.test(t)) { e.preventDefault(); const n = t.replace(/[^\d.]/g, ''); if (n) el.value = n; el.dispatchEvent(new Event('input', { bubbles: true })); } }, true);
})();

/* Tables fit the screen: a list card's table gets the height that is left below it, so the page does not scroll for a long list.
 * The rows scroll inside the box (and sideways when the table is wider). Never less than 320px, so a short window still shows rows.
 * Phones keep the normal page scroll. Only the main list card is touched; drawers, pop-ups and small tables are left alone. */
(function () {
  const MIN = 320, BOTTOM = 40;
  let raf = 0;
  function fit() {
    raf = 0;
    const list = document.querySelectorAll('.content .card > .table-wrap');
    const phone = window.matchMedia('(max-width: 760px)').matches;
    list.forEach(t => {
      if (t.closest('.drawer, .modal, dialog, [role="dialog"]') || !t.offsetParent) return;
      if (phone) { t.style.maxHeight = ''; t.style.overflowY = ''; return; }
      t.style.maxHeight = ''; t.style.overflowY = '';                       // measure with no limit
      const top = t.getBoundingClientRect().top;
      let below = 0; for (let n = t.nextElementSibling; n; n = n.nextElementSibling) below += n.getBoundingClientRect().height;
      const room = Math.max(MIN, Math.floor(window.innerHeight - top - below - BOTTOM));
      if (t.scrollHeight > room) { t.style.maxHeight = room + 'px'; t.style.overflowY = 'auto'; }
    });
  }
  const queue = () => { if (!raf) raf = requestAnimationFrame(fit); };
  window.addEventListener('resize', queue);
  window.addEventListener('load', () => { queue(); const c = document.querySelector('.content'); if (c) new MutationObserver(queue).observe(c, { childList: true, subtree: true }); });
})();
