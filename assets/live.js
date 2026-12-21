/* Live hospital activity.
 * While someone is signed in, the hospital keeps working: patients register and check in, results come back,
 * beds turn over, payments come in, stock runs low, incidents are reported. Each event moves a real record
 * on its module screen (workspace.js), updates the Home figures, adds to the notification bell and, for
 * alerts, shows a message the user can open. Users see only events from modules their role can open.
 * One browser tab drives the activity at a time; the others follow. */
(function () {
  if (!window.UI || !window.WS) return;
  const { esc, icon } = UI;
  const page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  const OFF = /^(login|onboarding|index|access-denied)\.html$/.test(page);
  const POPUPS = false;   // pop-up messages for sample alerts are off; alerts are still listed under the bell

  /* ---------- state (per hospital) ---------- */
  const co = () => { const s = UI.session(); return (s && s.ctx && s.ctx.companyId) || null; };
  const KEY = () => 'orbit.live.v1.' + co();
  const LOCK = 'orbit.live.tick';
  function load() {
    let S; try { S = JSON.parse(localStorage.getItem(KEY())); } catch (e) { S = null; }
    const day = new Date().toDateString();
    if (!S || S.day !== day) S = fresh(S, day);
    return S;
  }
  function fresh(old, day) {
    const h = new Date().getHours() + new Date().getMinutes() / 60, f = Math.max(0.18, Math.min(1.12, (h - 5) / 10));
        return { day, last: Date.now(), feed: old ? old.feed.slice(0, 20) : [], seen: old ? old.seen : 0,
      c: { patients: Math.round(682 * f), admissions: Math.round(124 * f), wait: 24, revenue: Math.round(48750 * f), staff: 742, lab: 24, rad: 48, preauth: 9, lowstock: 12, appts: Math.round(452 * f), er: Math.round(146 * f) } };
  }
  const save = S => { try { localStorage.setItem(KEY(), JSON.stringify(S)); } catch (e) {} };

  /* ---------- who sees what ---------- */
  let VIS = null;
  function visible() {
    if (VIS) return VIS;
    VIS = { mods: new Set(), opts: new Set() };
    try { UI.navModules().forEach(m => { VIS.mods.add(m.id); UI.navScreens(m).forEach(g => g.opts.forEach(o => VIS.opts.add(o.id))); }); } catch (e) {}
    return VIS;
  }
  const sees = ev => { const v = visible(); return ev.ws ? v.opts.has(ev.ws) : v.mods.has(ev.mod); };

  /* ---------- events ---------- */
  const opt = id => { for (const m of UI.db.modules) for (const s of m.subs) for (const o of s.opts) if (o.id === id) return o; return { id, icon: 'circle' }; };
  const ic = id => opt(id).icon;
  const link = (id, st) => 'module.html?m=' + id.split('.')[0] + '&s=' + id + (st ? '&st=' + encodeURIComponent(st) : '');
  const nm = p => p ? p.name : '';
  const nudge = (S, k, d, lo, hi) => { S.c[k] = Math.max(lo == null ? 0 : lo, Math.min(hi == null ? 1e12 : hi, S.c[k] + d)); };
  const EVENTS = [
    [7, 'reception.reg.patient', S => { const x = WS.add('reception.reg.patient', 'user-plus', null, 'Front desk'); const cl = WS.pick(WS.CLINICS);
      WS.add('reception.visit.opd', 'clipboard-list', { pt: x.pt, clinic: cl, doctor: WS.pick(WS.DOCS) }, 'Front desk'); nudge(S, 'patients', 1); nudge(S, 'wait', WS.pick([-1, 0, 1, 1]), 12, 38);
      return { icon: 'user-plus', title: 'New patient registered', text: `${nm(x.pt)} · ${x.pt.mrn} · ${cl}` }; }],
    [5, 'appointments.track', S => { const x = WS.advanceAny('appointments.track', 'list-checks', 'Front desk'); if (!x) return null; nudge(S, 'appts', x.status === 'Checked in' ? 1 : 0);
      return { icon: 'calendar-check', title: `Appointment ${x.status.toLowerCase()}`, text: `${nm(x.pt)} · ${x.clinic} · ${x.doctor}` }; }],
    [4, 'reception.visit.opd', S => { const x = WS.advanceAny('reception.visit.opd', 'clipboard-list', 'OPD'); if (!x) return null; nudge(S, 'wait', WS.pick([-2, -1, 0, 1]), 12, 38);
      return { icon: 'stethoscope', title: x.status === 'Completed' ? 'Consultation completed' : `OPD visit: ${x.status.toLowerCase()}`, text: `${nm(x.pt)} · ${x.clinic}` }; }],
    [3, 'reception.er', S => { const x = WS.add('reception.er', 'siren', null, 'ER triage'); nudge(S, 'patients', 1); nudge(S, 'er', 1); const hi = /ESI [12]/.test(x.esi);
      return { icon: 'siren', title: hi ? `Emergency arrival · ${x.esi}` : 'Emergency arrival', text: `${nm(x.pt)} · ${x.complaint}`, tone: hi ? 'err' : '', alert: hi }; }],
    [2, 'reception.beds', S => { const v = WS.beds().filter(b => b.st === 'Vacant'); if (!v.length) return null; const b = WS.pick(v), p = WS.pick(WS.freePatients().slice(0, 60));
      if (!WS.admit(b.code, p, WS.pick(WS.DOCS), 'Admissions')) return null; nudge(S, 'admissions', 1);
      return { icon: 'bed-double', title: 'Patient admitted', text: `${nm(p)} · ${b.ward} · bed ${b.code}`, beds: true }; }],
    [2, 'reception.beds', S => { const o = WS.beds().filter(b => b.st === 'Occupied'); if (!o.length) return null; const b = WS.pick(o), p = WS.discharge(b.code, 'Ward nurse'); if (!p) return null;
      return { icon: 'door-open', title: 'Patient discharged', text: `${nm(p)} · ${b.ward} · bed ${b.code} sent for cleaning`, beds: true }; }],
    [2, 'reception.beds', S => { const c = WS.beds().filter(b => b.st === 'Cleaning'); if (!c.length) return null; const b = WS.pick(c); WS.bedSet(b.code, 'Vacant');
      return { icon: 'sparkles', title: 'Bed ready', text: `${b.ward} · bed ${b.code} cleaned and available`, beds: true }; }],
    [3, 'appointments.book.slot', S => { const docs = WS.catActive('appointments.doctors'); if (!docs.length) return null; const d = WS.pick(docs), f = WS.nextFree(d.code, WS.addDays(WS.today(), WS.int(0, 4))); if (!f) return null;
      const a = WS.book({ doc: d.code, date: f.date, time: f.time, pt: WS.pick(WS.load().patients.slice(0, 120)), type: WS.pick(WS.names('appointments.types')) }, WS.pick(['Call centre', 'Patient app', 'Front desk'])); if (!a) return null;
      return { icon: 'calendar-plus', title: `Appointment booked ${a.no}`, text: `${nm(a.pt)} · ${a.doctor} · ${f.date === WS.today() ? 'today' : f.date} ${f.time}` }; }],
    [4, 'lab.orders', S => { const x = WS.add('lab.orders', 'clipboard-list', null, WS.pick(WS.DOCS)); nudge(S, 'lab', 1);
      return { icon: 'flask-conical', title: 'Lab order received', text: `${x.item} · ${nm(x.pt)} · ${x.pri}` }; }],
    [5, 'lab.work.result', S => { const x = WS.advanceAny('lab.work.result', 'microscope', 'Lab technologist'); if (!x) return null; nudge(S, 'lab', -1, 6, 60);
      return { icon: 'microscope', title: x.status === 'Validated' ? 'Lab result validated' : 'Lab result entered', text: `${x.item} · ${nm(x.pt)}` }; }],
    [1, 'lab.critical', S => { const x = WS.add('lab.critical', 'bell-ring', null, 'Lab technologist');
      return { icon: 'bell-ring', title: `Critical result: ${x.item} ${x.val}`, text: `${nm(x.pt)} · ${x.loc} · notify ${x.doctor}`, tone: 'err', alert: true }; }],
    [3, 'radiology.exam.report', S => { const x = WS.advanceAny('radiology.exam.report', 'file-pen-line', 'Radiologist'); if (!x) return null; nudge(S, 'rad', -1, 10, 80);
      return { icon: 'scan-line', title: x.status === 'Approved' ? 'Radiology report approved' : 'Radiology report drafted', text: `${x.item} · ${nm(x.pt)}` }; }],
    [2, 'radiology.orders', S => { const x = WS.add('radiology.orders', 'clipboard-list', null, WS.pick(WS.DOCS)); nudge(S, 'rad', 1);
      return { icon: 'scan-line', title: 'Imaging ordered', text: `${x.item} · ${nm(x.pt)} · ${x.pri}` }; }],
    [0.5, 'radiology.critical', S => { const x = WS.add('radiology.critical', 'bell-ring', null, 'Radiologist');
      return { icon: 'bell-ring', title: `Critical finding: ${x.val}`, text: `${x.item} · ${nm(x.pt)} · notify ${x.doctor}`, tone: 'err', alert: true }; }],
    [4, 'pharmacy.disp.op', S => { const x = WS.advanceAny('pharmacy.disp.op', 'list-ordered', 'Pharmacist'); if (!x) return null; if (x.status === 'Dispensed') nudge(S, 'revenue', WS.int(4, 38));
      return { icon: 'pill', title: x.status === 'Dispensed' ? 'Prescription dispensed' : 'Prescription verified', text: `${x.item} · ${nm(x.pt)}` }; }],
    /* Ward and counter usage draws real stock down; crossing the minimum is an alert. */
    [0.8, 'pharmacy.stock', S => { const ok = WS.records('pharmacy.stock', 'boxes').filter(x => x.status === 'In stock' && x.qty > 0); if (!ok.length) return null;
      const x = WS.pick(ok), use = Math.max(1, x.qty - Math.max(0, x.min - WS.int(1, Math.max(2, Math.floor(x.min / 3)))));
      if (!WS.stockUse(x.storeCode, x.code, use)) return null; const left = x.qty - use;
      return { icon: 'package', title: left < x.min ? `Low stock: ${x.item}` : `Stock issued: ${x.item}`, text: `${x.store} · ${left} left, minimum ${x.min}`, tone: left < x.min ? 'warn' : '', alert: left < x.min }; }],
    /* Front office billing: the invoice is finalised (insurance claim for the payer share) and the patient pays. */
    [4, 'reception.cashier', S => { const x = WS.add('reception.cashier', 'banknote', null, 'Cashier'); WS.advance('reception.cashier', 'banknote', x.id, 'Cashier');
      x.mode = WS.pick(['Cash', 'KNET', 'KNET', 'Credit card']); WS.advance('reception.cashier', 'banknote', x.id, 'Cashier'); nudge(S, 'revenue', Math.round(x.ptAmt || x.amt));
      return { icon: 'banknote', title: `Payment received · KWD ${WS.kwd(x.ptAmt == null ? x.amt : x.ptAmt)}`, text: `${nm(x.pt)} · ${x.svc} · ${x.payer}${x.claim ? ' · claim ' + x.claim : ''}` }; }],
    [2, 'insurance.claims.pre', S => { const x = WS.advanceAny('insurance.claims.pre', 'shield-question-mark', 'Payer response'); if (!x) return null; nudge(S, 'preauth', -1, 2, 30);
      return { icon: 'badge-check', title: 'Pre-authorization approved', text: `${x.payer} · ${x.svc} · ${nm(x.pt)}` }; }],
    [1.5, 'insurance.claims.pre', S => { const x = WS.add('insurance.claims.pre', 'shield-question-mark', null, 'Insurance desk'); nudge(S, 'preauth', 1);
      return { icon: 'shield-question-mark', title: 'Pre-authorization requested', text: `${x.payer} · ${x.svc} · KWD ${WS.kwd(x.amt)}` }; }],
    [0.6, 'insurance.rejected', S => { const x = WS.add('insurance.rejected', 'rotate-ccw', null, 'Payer response');
      return { icon: 'rotate-ccw', title: 'Claim rejected', text: `${x.payer} · ${nm(x.pt)} · KWD ${WS.kwd(x.amt)}`, tone: 'warn', alert: true }; }],
    [0.6, 'incident.register', S => { const x = WS.add('incident.register', 'folder-search', null, WS.pick(WS.NURSES)); const hi = x.sev === 'Major';
      return { icon: 'triangle-alert', title: `Incident reported: ${x.type}`, text: `${x.loc} · ${x.sev}`, tone: hi ? 'err' : 'warn', alert: true }; }],
    [1, 'nursing.ward.vitals', S => { const x = WS.add('nursing.ward.vitals', 'activity', { ews: WS.pick([5, 6, 7]), spo2: WS.int(86, 91), pulse: WS.int(112, 134) }, WS.pick(WS.NURSES)); WS.advance('nursing.ward.vitals', 'activity', x.id);
      return { icon: 'heart-pulse', title: `Early warning score ${x.ews}`, text: `${nm(x.pt)} · bed ${x.bed} · SpO₂ ${x.spo2}%`, tone: 'err', alert: true }; }],
    [3, 'nursing.ward.mar', S => { const x = WS.advanceAny('nursing.ward.mar', 'syringe', WS.pick(WS.NURSES)); if (!x) return null;
      return { icon: 'syringe', title: 'Medication given', text: `${x.item} · ${nm(x.pt)}` }; }],
    [2, 'hr.attendance', S => { const x = WS.add('hr.attendance', 'fingerprint', null, 'Biometric'); nudge(S, 'staff', WS.pick([1, 1, -1]), 700, 790);
      return { icon: 'fingerprint', title: 'Staff checked in', text: `${x.emp} · ${x.dept}` }; }],
    [1, 'hr.emp.leave', S => { const x = WS.add('hr.emp.leave', 'plane', null, 'Employee self-service');
      return { icon: 'plane', title: 'Leave request', text: `${x.emp} · ${x.detail}` }; }],
    [1.5, 'experience.feedback', S => { const x = WS.add('experience.feedback', 'message-square', null, 'Patient app'); const low = x.rating.length <= 2;
      return { icon: 'message-square', title: low ? 'Low rating received' : 'Patient feedback received', text: `${x.rating} · ${x.topic} · ${x.channel}`, tone: low ? 'warn' : '' }; }],
    [1.5, 'material.po', S => { const x = WS.advanceAny('material.po', 'shopping-bag', 'Purchasing'); if (!x) return null;
      return { icon: 'shopping-bag', title: `Purchase order ${x.status.toLowerCase()}`, text: `${x.no} · ${x.party} · KWD ${WS.kwd(x.amt)}` }; }],
    [2, 'appointments.book.cc', S => { const x = WS.add('appointments.book.cc', 'headset', null, 'Call centre');
      return { icon: 'headset', title: 'Call in queue', text: `${nm(x.pt)} · ${x.purpose}` }; }],
    [2, 'emr.consult.note', S => { const x = WS.advanceAny('emr.consult.note', 'stethoscope', WS.pick(WS.DOCS)); if (!x) return null;
      return { icon: 'stethoscope', title: x.status === 'Signed' ? 'Consultation note signed' : 'Consultation started', text: `${nm(x.pt)} · ${x.clinic} · ${x.doctor}` }; }],
  ];

  /* ---------- feed, bell, top-bar ticker, alert messages ---------- */
  const listeners = [];
  function push(S, ev, mine) {
    const item = Object.assign({ id: 'lv' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), ts: Date.now(), mine: !!mine }, ev);
    S.feed.unshift(item); if (S.feed.length > 90) S.feed.length = 90;
    return item;
  }
  const unread = S => S.feed.filter(f => !f.mine && f.ts > (S.seen || 0) && sees(f)).length;
  function paint(S, ev, quiet) {
    const n = unread(S), bell = document.getElementById('bellBtn');
    if (bell) { let b = bell.querySelector('.live-n'); if (n) { if (!b) { b = document.createElement('span'); b.className = 'live-n'; bell.appendChild(b); } b.textContent = n > 99 ? '99+' : n; } else if (b) b.remove(); }
    document.querySelectorAll('[data-live]').forEach(el => { const v = fmt(el.dataset.live, S); if (v != null && el.textContent !== v) { el.textContent = v; el.classList.remove('live-flash'); void el.offsetWidth; el.classList.add('live-flash'); } });
    const pill = document.getElementById('livePill');
    if (pill && ev && sees(ev)) { pill.hidden = false; pill.innerHTML = `<i></i><span>${esc(ev.title)}</span>`; pill.title = ev.text; pill.dataset.href = ev.href || ''; pill.classList.remove('in'); void pill.offsetWidth; pill.classList.add('in'); }
    if (POPUPS && ev && ev.alert && !quiet && sees(ev)) alertBox(ev);
  }
  function alertBox(ev) {
    let host = document.querySelector('.live-toasts');
    if (!host) { host = document.createElement('div'); host.className = 'live-toasts'; host.setAttribute('aria-live', 'polite'); document.body.appendChild(host); }
    const t = document.createElement('div');
    t.className = 'live-toast ' + (ev.tone || 'info'); t.setAttribute('role', 'status');
    t.innerHTML = `${icon(ev.icon || 'bell')}<div class="grow"><b>${esc(ev.title)}</b><span>${esc(ev.text)}</span></div>${ev.href ? `<a class="btn sm" href="${UI.R(ev.href)}">Open</a>` : ''}<button class="icon-btn" aria-label="Dismiss">${icon('x')}</button>`;
    t.querySelector('.icon-btn').addEventListener('click', () => t.remove());
    host.appendChild(t); while (host.children.length > 3) host.firstChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, 9000);
  }
  const nf = n => Number(n).toLocaleString('en-US');
  /* Figures shown on Home and module pages. Where the system holds the records (beds, appointments, work lists,
   * stock) the figure is counted from them; hospital-wide totals are kept as running counters. */
  const openN = (id, ic) => { try { return WS.openCount(id, ic) || 0; } catch (e) { return 0; } };
  function fmt(k, S) {
    S = S || load(); const c = S.c;
    switch (k) {
      case 'flow': return nf(c.patients); case 'admissions': return nf(c.admissions);
      case 'beds': { const B = WS.beds().filter(b => b.st !== 'Blocked'); return Math.round(B.filter(b => b.st === 'Occupied').length * 100 / Math.max(1, B.length)) + '%'; }
      case 'waiting': return c.wait + ' min'; case 'revenue': return nf(c.revenue); case 'staff': return nf(c.staff);
      case 'lab': return (openN('lab.work.result', 'microscope') + openN('lab.orders', 'clipboard-list')) + ' pending';
      case 'radiology': return (openN('radiology.exam.report', 'file-pen-line') + openN('radiology.orders', 'clipboard-list')) + ' pending';
      case 'preauth': return openN('insurance.claims.pre', 'shield-question-mark') + ' awaiting';
      case 'inventory': return WS.records('pharmacy.stock', 'boxes').filter(x => x.status === 'Low stock' || x.status === 'Near expiry').length + ' below min';
      case 'appts': return nf(WS.apptsOn(WS.today()).filter(a => a.status !== 'Cancelled').length);
      case 'er': return nf(c.er);
      default: return c[k] != null ? nf(c[k]) : null;
    }
  }

  /* ---------- the clock ---------- */
  function tick(quiet) {
    if (!co()) return null;
    const S = load();
    let ev = null;
    for (let tries = 0; tries < 6 && !ev; tries++) {
      const tot = EVENTS.reduce((a, e) => a + e[0], 0); let r = Math.random() * tot, e = EVENTS[0];
      for (const x of EVENTS) { r -= x[0]; if (r <= 0) { e = x; break; } }
      try { const out = e[2](S); if (out) ev = Object.assign({ mod: e[1].split('.')[0], ws: e[1], href: link(e[1]) }, out); } catch (err) { ev = null; }
    }
    if (!ev) return null;
    const item = push(S, ev); S.last = Date.now(); save(S);
    paint(S, item, quiet);
    window.dispatchEvent(new CustomEvent('orbit:live', { detail: item }));
    listeners.forEach(f => { try { f(item); } catch (e) {} });
    return item;
  }
  let timer = null;
  function schedule() { clearTimeout(timer); timer = setTimeout(run, 6000 + Math.random() * 7000); }
  function run() {
    if (!document.hidden && co()) {
      const other = +localStorage.getItem(LOCK) || 0;
      if (Date.now() - other > 5000) { localStorage.setItem(LOCK, String(Date.now())); tick(false); }
      else { const S = load(); paint(S, S.feed[0], true); }   // another tab is driving: follow it
    }
    schedule();
  }

  /* ---------- public ---------- */
  window.Live = {
    feed: () => { const S = load(); return S.feed.filter(sees); },
    alerts: () => load().feed.filter(f => f.alert && sees(f)),
    unread: () => unread(load()),
    markRead: () => { const S = load(); S.seen = Date.now(); save(S); paint(S); },
    fmt: k => fmt(k), on: f => listeners.push(f), tick: () => tick(false),
    /* The user's own action: in the activity feed, never counted as unread. */
    mine: ev => { const S = load(); const me = UI.session() ? UI.L.user(UI.session().userId) : null; const it = push(S, Object.assign({ by: me ? me.displayName : '' }, ev), true); save(S); paint(S); return it; },
    /* Notification panel section (UI.openNotifications). */
    panel: () => {
      const S = load(), list = S.feed.filter(sees), alerts = list.filter(f => f.alert).slice(0, 8), act = list.filter(f => !f.alert).slice(0, 14), seen = S.seen || 0;
      const row = f => `<a href="${UI.R(f.href || 'home.html')}" class="row live-row ${f.tone || ''} ${f.ts > seen && !f.mine ? 'unread' : ''}">${icon(f.icon || 'activity')}<div class="grow"><b>${esc(f.title)}</b><div class="small muted">${esc(f.text)}</div></div><span class="small mute" style="white-space:nowrap">${esc(WS.ago(f.ts))}</span></a>`;
      return `${alerts.length ? `<div class="live-h">${icon('bell-ring')} Alerts</div><div class="list-rows">${alerts.map(row).join('')}</div>` : ''}
        <div class="live-h">${icon('activity')} Hospital activity <span class="badge b-ok" style="margin-inline-start:auto">Live</span></div>${act.length ? `<div class="list-rows">${act.map(row).join('')}</div>` : '<div class="small muted" style="padding:6px 4px">Activity appears here as it happens.</div>'}`;
    },
  };

  /* ---------- styles ---------- */
  const css = `.live-n{position:absolute;top:-7px;inset-inline-end:-6px;box-sizing:border-box;min-width:16px;height:16px;padding:0 4px;border-radius:999px;background:var(--error,#C4314B);color:#fff;font:800 11px/16px Montserrat,system-ui,sans-serif;text-align:center;box-shadow:0 0 0 2px var(--card,#fff);pointer-events:none}
  #bellBtn{position:relative;overflow:visible}
  #bellBtn:has(.live-n)>.dot{display:none}
  .live-pill{display:inline-flex;align-items:center;gap:7px;max-width:340px;padding:5px 11px;border-radius:999px;background:color-mix(in srgb,var(--theme-soft) 14%,transparent);color:var(--ink);font-size:12px;font-weight:600;cursor:pointer;border:1px solid color-mix(in srgb,var(--theme-accent) 30%,transparent);margin-inline-end:6px}
  .live-pill span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .live-pill i{width:8px;height:8px;border-radius:50%;background:var(--theme-accent);flex:none;box-shadow:0 0 0 0 color-mix(in srgb, var(--theme-accent) 60%, transparent);animation:livePulse 2s infinite}
  .live-pill.in span{animation:liveIn .5s ease-out}
  @keyframes livePulse{0%{box-shadow:0 0 0 0 color-mix(in srgb, var(--theme-accent) 55%, transparent)}70%{box-shadow:0 0 0 8px color-mix(in srgb, var(--theme-accent) 0%, transparent)}100%{box-shadow:0 0 0 0 color-mix(in srgb, var(--theme-accent) 0%, transparent)}}
  @keyframes liveIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
  @media(max-width:900px){.live-pill{display:none}}
  .live-flash{animation:liveFlash 1.6s ease-out}
  @keyframes liveFlash{0%{color:var(--theme-accent);text-shadow:0 0 12px color-mix(in srgb, var(--theme-soft) 80%, transparent)}100%{text-shadow:none}}
  .live-toasts{position:fixed;top:72px;inset-inline-end:20px;z-index:90;display:grid;gap:10px;width:min(380px,calc(100vw - 40px))}
  .live-toast{display:flex;gap:12px;align-items:flex-start;padding:12px 12px 12px 14px;border-radius:14px;background:var(--card,#fff);border:1px solid var(--line);border-inline-start:4px solid #346EBA;box-shadow:0 12px 32px rgba(15,27,45,.18);animation:liveIn .35s ease-out;transition:opacity .4s,transform .4s}
  .live-toast.err{border-inline-start-color:var(--error,#C4314B)} .live-toast.warn{border-inline-start-color:var(--warning,#B7791F)}
  .live-toast>.ico{width:20px;height:20px;flex:none;margin-top:2px;color:#346EBA} .live-toast.err>.ico{color:var(--error,#C4314B)} .live-toast.warn>.ico{color:var(--warning,#B7791F)}
  .live-toast b{display:block;font-size:14px} .live-toast span{font-size:13px;color:var(--sub)} .live-toast .grow{flex:1;min-width:0}
  .live-toast.out{opacity:0;transform:translateX(20px)}
  .live-h{display:flex;align-items:center;gap:8px;font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--mute);margin:14px 4px 6px}
  .live-h .ico{width:14px;height:14px}
  .live-row{color:var(--ink);padding:10px 4px;gap:12px;align-items:flex-start;border-radius:8px;text-decoration:none}
  .live-row>.ico{width:17px;height:17px;color:var(--theme-accent);flex:none;margin-top:2px} .live-row.err>.ico{color:var(--error)} .live-row.warn>.ico{color:var(--warning)}
  .live-row.unread b::after{content:'';display:inline-block;width:7px;height:7px;border-radius:50%;background:#346EBA;margin-inline-start:6px;vertical-align:middle}`;

  /* ---------- start ---------- */
  document.addEventListener('DOMContentLoaded', () => setTimeout(() => {
    if (OFF || !co() || !document.getElementById('bellBtn')) return;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const S = load();
    // Time away: the hospital did not stop. Catch up quietly on what happened meanwhile (a few events).
    const gap = Date.now() - (S.last || Date.now()), n = Math.min(4, Math.floor(gap / 20000));
    save(S);
    for (let i = 0; i < n; i++) tick(true);
    const pill = document.getElementById('livePill');
    if (pill) { pill.addEventListener('click', () => { if (pill.dataset.href) location.href = UI.R(pill.dataset.href); });
      const last = load().feed.find(sees); if (last) { pill.hidden = false; pill.innerHTML = `<i></i><span>${esc(last.title)}</span>`; pill.title = last.text; pill.dataset.href = last.href || ''; } else { pill.hidden = false; pill.innerHTML = '<i></i><span>Live</span>'; } }
    paint(load());
    schedule();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { paint(load()); } });
  }, 0));
})();
