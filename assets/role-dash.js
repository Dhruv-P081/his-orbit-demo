/* Role-based Home dashboards.
 * Each role sees the figures, charts and lists it works with: a doctor sees today's patients, results and
 * inpatients; finance sees revenue, billing desk, receivables and claims; and so on. The hospital overview
 * (the client's mockup layout) stays as the management view.
 * - The view follows the signed-in user's permissions (HomeCal.rolesOfUser). A user with several roles,
 *   switches between their own dashboards; administrators see every department's dashboard as tabs.
 *   Everyone arranges cards directly on the dashboard (drag by the handle, hide with the eye). Saved per user.
 * - Every card, row and button opens a screen: the module screen when the user may open it, otherwise the
 *   matching dashboard detail view.
 * - Doctor and nurse figures are counted from the same events as their calendar, so both always agree. */
(function () {
  const { icon, esc } = UI;
  const H = HomeDash.H;
  const R = p => UI.R(p);
  const can = o => UI.can(o, 'view');
  const dv = (view, q) => R('dashboard.html?view=' + view + (q ? '&' + q : ''));
  const ms = o => R('module.html?m=' + o.split('.')[0] + '&s=' + o);
  /* First target the user may open: a module screen, else a dashboard view. */
  const to = (opt, view, q) => (opt && can(opt)) ? ms(opt) : view ? dv(view, q) : '';
  const enc = encodeURIComponent;
  const nf = n => Number(n).toLocaleString('en-US');
  const fmtT = t => { if (!t) return 'All day'; const [h, m] = t.split(':').map(Number), hh = ((h + 11) % 12) + 1; return `${hh}:${String(m).padStart(2, '0')} ${h < 12 || h === 24 ? 'AM' : 'PM'}`; };

  /* ---------- views ---------- */
  const VIEWS = {
    overview: 'Hospital overview', doctor: 'Doctor', nurse: 'Nurse', frontdesk: 'Front desk', finance: 'Finance',
    hr: 'HR', lab: 'Laboratory', pharmacy: 'Pharmacy', stores: 'Stores',
  };
  const uid = () => (UI.session() || {}).userId || 'anon';
  const PKEY = () => 'orbit.dash.pref.' + uid();
  const pref = () => { try { return JSON.parse(localStorage.getItem(PKEY())) || {}; } catch (e) { return {}; } };
  const savePref = p => localStorage.setItem(PKEY(), JSON.stringify(p));
  function viewsFor() {
    const own = (window.HomeCal ? HomeCal.rolesOfUser() : []).filter(k => VIEWS[k]);
    const admin = UI.hasAnyAdmin && UI.hasAnyAdmin();
    /* Administrators see the hospital overview only (no dashboard tabs); other users see their own role dashboards. */
    let list = admin ? ['overview'] : own.slice();
    if (!list.length) list = ['overview'];
    return list;
  }
  function current() { const vs = viewsFor(), p = pref(); return vs.includes(p.view) ? p.view : vs[0]; }

  /* ---------- building blocks ---------- */
  const A = (href, inner, cls, extra) => href ? `<a class="${cls || ''}" href="${href}"${extra || ''}>${inner}</a>` : `<span class="${cls || ''}"${extra || ''}>${inner}</span>`;
  const more = (label, href) => href ? `<a class="dc-link" href="${href}">${esc(label)} ${icon('arrow-right', 'flip-rtl')}</a>` : '';
  const st = (t, k) => `<span class="hc-st ${k}">${esc(t)}</span>`;

  /* KPI card: [href, title, value, change %, direction, good?, status tone, status text, sparkline, note] */
  const kpi = ([href, t, v, d, dir, good, tone, stT, sp, note]) => `
    <a class="card dk" href="${href}"><div class="dk-h"><span>${esc(t)}</span>${icon('chevron-right', 'flip-rtl')}</div>
      <b class="dk-v">${esc(v)}</b>
      <div class="dk-d">${d == null ? `<span>${esc(note || '')}</span>` : `<span class="dk-tri ${dir} ${good ? 'good' : 'bad'}" aria-hidden="true"></span><b>${dir === 'down' ? '−' : '+'}${d}%</b> ${esc(note || 'vs last week')}`}</div>
      ${H.spark(sp)}
      <div class="dk-st"><i class="dot-${tone}"></i>${esc(stT)}</div></a>`;

  /* Vertical bars (stacked). series: [{ name, cls, vals }] */
  function vbars(labels, series, o) {
    const max = o.max, tk = o.ticks;
    return `<ul class="dc-leg rd-leg">${series.map(s => `<li><i class="${s.cls}"></i>${esc(s.name)}</li>`).join('')}</ul>
      <div class="dc-chart rd-vb" role="img" aria-label="${esc(o.aria)}">
        <div class="dc-y">${tk.map(t => `<span>${t}</span>`).join('')}</div>
        <div class="dc-plot"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${H.grid(tk.length - 1)}</svg>
          <div class="rd-bars">${labels.map((l, i) => A(o.href ? o.href(i) : '', `<span class="rd-stk">${series.map(s => `<i class="${s.cls}" style="height:${(s.vals[i] * 100) / max}%"></i>`).join('')}</span>`, 'rd-bar', ` title="${esc(l + ': ' + series.map(s => s.name + ' ' + (o.fmt ? o.fmt(s.vals[i]) : s.vals[i])).join(', '))}"`)).join('')}</div></div>
        <div class="dc-x dc-x-even">${labels.map(l => `<span>${esc(l)}</span>`).join('')}</div></div>`;
  }
  /* Lines with an optional target. series: [{ name, cls, vals, fill }] */
  function lines(labels, series, o) {
    const n = series[0].vals.length, every = o.every || 1;
    return `<ul class="dc-leg rd-leg">${series.map(s => `<li><i class="${s.cls}"></i>${esc(s.name)}</li>`).join('')}${o.target != null ? `<li><i class="lg-avg"></i>${esc(o.targetLabel || 'Target')}</li>` : ''}</ul>
      <div class="dc-chart rd-ln" role="img" aria-label="${esc(o.aria)}">
        <div class="dc-y">${o.ticks.map(t => `<span>${t}</span>`).join('')}</div>
        <div class="dc-plot"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${H.grid(o.ticks.length - 1)}
          ${series.filter(s => s.fill).map(s => H.area(s.vals, o.max, 'rd-a ' + s.cls)).join('')}
          ${o.target != null ? `<line class="fl-tgt" x1="0" x2="100" y1="${H.Y(o.target, o.max)}" y2="${H.Y(o.target, o.max)}" vector-effect="non-scaling-stroke"/>` : ''}
          ${series.map(s => H.line(s.vals, o.max, 'rd-l ' + s.cls)).join('')}</svg></div>
        <div class="dc-x">${labels.map((l, i) => i % every ? '' : `<span style="left:${H.X(i, n)}%">${esc(l)}</span>`).join('')}</div></div>`;
  }
  /* Donut with a legend. segs: [label, value, cls, href] */
  function donut(segs, center, sub, aria, fmt) {
    const tot = segs.reduce((a, s) => a + s[1], 0), r = 40, c = 2 * Math.PI * r; let off = 0;
    const arcs = segs.map(([, v, cls]) => { const len = (v / tot) * c, out = `<circle class="rd-seg ${cls}" cx="50" cy="50" r="${r}" stroke-dasharray="${Math.max(len - 1.2, 0)} ${c}" stroke-dashoffset="${-off}" transform="rotate(-90 50 50)"/>`; off += len; return out; }).join('');
    return `<div class="rd-dnw"><div class="db-donut rd-dn" role="img" aria-label="${esc(aria)}"><svg viewBox="0 0 100 100"><circle class="db-track" cx="50" cy="50" r="${r}"/>${arcs}</svg>
        <div class="db-c"><b>${esc(center)}</b><small>${esc(sub)}</small></div></div>
      <ul class="rd-dl">${segs.map(([l, v, cls, href]) => `<li>${A(href, `<i class="${cls}"></i><span>${esc(l)}</span><b>${esc(fmt ? fmt(v) : nf(v))}</b><small>${Math.round((v * 100) / tot)}%</small>`)}</li>`).join('')}</ul></div>`;
  }
  /* Horizontal bars. rows: [label, value, href, shown text] */
  function hbars(rows, o) {
    const mx = (o && o.max) || Math.max(...rows.map(r => r[1]));
    return `<ul class="rd-hb">${rows.map(([l, v, href, txt]) => `<li>${A(href, `<span>${esc(l)}</span><em><i style="width:${(v * 100) / mx}%"></i></em><b>${esc(txt || nf(v))}</b>`)}</li>`).join('')}</ul>`;
  }
  /* Progress rows. rows: [label, done, total, href, text] */
  function progress(rows) {
    return `<ul class="rd-pg">${rows.map(([l, d, t, href, txt]) => { const p = Math.min(100, Math.round((d * 100) / t)), k = p >= 90 ? 'ok' : p >= 70 ? 'info' : 'warn';
      return `<li>${A(href, `<div><span>${esc(l)}</span><b>${esc(txt || d + ' / ' + t)}</b></div><em class="${k}"><i style="width:${p}%"></i></em>`)}</li>`; }).join('')}</ul>`;
  }
  /* Table whose rows open a screen. rows: { href, cells: [html] } */
  function table(head, rows, empty) {
    if (!rows.length) return `<div class="rd-empty">${icon('circle-check')}<span>${esc(empty || 'Nothing to show.')}</span></div>`;
    return `<div class="rd-tw"><table class="dt rd-t"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(r => `<tr${r.href ? ` data-href="${r.href}" tabindex="0"` : ''}>${r.cells.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  /* Item list. items: [icon, tone, title, meta, href, tag, tagTone] */
  function items(list, empty) {
    if (!list.length) return `<div class="rd-empty">${icon('circle-check')}<span>${esc(empty || 'Nothing waiting.')}</span></div>`;
    return `<ul class="rd-li">${list.map(([ic, tone, t, meta, href, tag, tk]) => `<li>${A(href, `<i class="rd-ic ${tone}">${icon(ic)}</i><span><b>${esc(t)}</b><small>${esc(meta)}</small></span>${tag ? st(tag, tk || tone) : ''}${href ? icon('chevron-right', 'flip-rtl') : ''}`)}</li>`).join('')}</ul>`;
  }
  /* Big-number tiles. tiles: [label, value, note, tone, href] */
  function tiles(list) {
    return `<div class="rd-tiles">${list.map(([l, v, n, k, href]) => A(href, `<small>${esc(l)}</small><b>${esc(v)}</b><span><i class="dot-${k}"></i>${esc(n)}</span>`, 'rd-tile')).join('')}</div>`;
  }

  /* A widget: id, title, default width (1-12 columns), body and an optional footer link. */
  const W = (id, title, span, body, link) => ({ id, title, span, body, link });

  /* ---------- role content ---------- */
  const today = new Date();
  const dayStr = d => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const plusDays = n => { const d = new Date(today); d.setDate(d.getDate() + n); return d; };

  const ROLE = {};

  ROLE.doctor = () => {
    const x = HomeCal.ctxInfo(), evs = HomeCal.dayEvents('doctor');
    const ap = evs.filter(e => e.cat === 'appt'), seen = ap.filter(e => e.status[0] === 'Completed').length, ns = ap.filter(e => e.status[0] === 'No-show').length;
    const left = ap.filter(e => ['Upcoming', 'In progress'].includes(e.status[0])).length, rounds = evs.filter(e => e.cat === 'round');
    /* Last 7 days, counted from the same calendar: clinics only run on working days. */
    const wk = Array.from({ length: 7 }, (_, i) => { const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + i), a = HomeCal.dayEvents('doctor', d).filter(e => e.cat === 'appt' && e.status[0] !== 'No-show' && (i < 6 || e.status[0] === 'Completed'));
      return { l: d.toLocaleDateString('en-GB', { weekday: 'short' }), n: a.filter(e => /^New/.test(e.sub)).length, f: a.filter(e => !/^New/.test(e.sub)).length }; });
    const CON = to('emr.consult.note', 'appointments', 'spec=' + enc(x.spec)), LAB = to('lab.critical', 'services', 's=lab'), INP = to('emr.inpatient', 'beds'), RX = to('emr.consult.rx', 'patients');
    const res = [['flask-conical', 'err', 'Potassium 6.1 mmol/L', 'Fatima Al-Harbi · MRN-204118 · 25 min ago', LAB, 'Critical'],
      ['flask-conical', 'warn', 'HbA1c 9.2%', 'Yousef Al-Faraj · MRN-198342 · 1 hr ago', to('lab.out', 'services', 's=lab'), 'High'],
      ['scan-line', 'info', 'Chest X-ray report ready', 'Sara Al-Kuwari · MRN-201775 · 2 hr ago', to('radiology.out', 'services', 's=radiology'), 'New'],
      ['flask-conical', 'info', 'Lipid profile ready', 'Hamad Al-Azmi · MRN-187640 · 3 hr ago', to('lab.out', 'services', 's=lab'), 'New']];
    const inpat = [['M-12', 'Abdullah Al-Sayed', 'Day 4', 'Discharge tomorrow', 'ok', 'Stable'], ['M-07', 'Reem Al-Ajmi', 'Day 2', 'Repeat troponin 6 pm', 'warn', 'Watch'],
      ['S-03', 'Salem Al-Hajri', 'Day 6', 'Physiotherapy review', 'ok', 'Stable'], ['ICU-2', 'Mona Al-Kandari', 'Day 1', 'Cardiology plan, ECHO', 'err', 'Critical'], ['M-15', 'Bader Al-Otaibi', 'Day 3', 'Switch to oral antibiotics', 'ok', 'Stable']];
    return {
      hero: { line: left ? `${left} ${left === 1 ? 'patient' : 'patients'} still to see today.` : ap.length ? 'Your clinic list for today is finished.' : 'No clinic booked today.',
        link: ['2 results need your review', LAB], role: x.spec,
        acts: [['stethoscope', 'Consultation', CON], ['users', 'My patients', dv('patients')], ['clipboard-list', 'Orders', to('emr.consult.orders', 'services', 's=lab')], ['pill', 'e-Prescription', RX], ['calendar-days', 'My calendar', dv('calendar', 'scope=doctor')]] },
      kpis: [
        [dv('appointments', 'spec=' + enc(x.spec)), 'Patients seen today', `${seen} of ${ap.length}`, null, '', true, seen + ns >= ap.length ? 'ok' : 'info', ap.length ? (left ? left + ' still to see' : 'Clinic finished') : 'No clinic today', [6, 8, 7, 9, 8, 10, 9, 11, 10, seen || 1], ns ? ns + ' no-show' : 'booked in your clinic'],
        [CON, 'Waiting for you', String(left), null, '', true, left > 5 ? 'warn' : 'ok', left > 5 ? 'Running late' : 'On time', [4, 6, 5, 7, 6, 4, 5, 3, 2, left || 1], 'avg wait 14 min'],
        [LAB, 'Results to review', '7', null, '', true, 'err', '2 critical', [3, 5, 4, 6, 5, 7, 6, 8, 6, 7], 'lab and radiology'],
        [INP, 'My inpatients', '5', null, '', true, 'warn', '1 critical', [4, 5, 5, 6, 6, 5, 4, 5, 6, 5], rounds.length ? 'round done at ' + fmtT(rounds[0].start) : 'no ward round today'],
        [RX, 'Prescriptions today', '14', 8, 'up', true, 'ok', 'All signed', [9, 10, 12, 11, 13, 12, 14, 13, 12, 14]],
        [dv('appointments'), 'Avg. consultation', '14 min', 5, 'down', true, 'ok', 'Within 15 min', [18, 17, 17, 16, 16, 15, 15, 14, 15, 14]],
      ],
      widgets: [
        W('calendar', 'My calendar', 12),
        W('queue', "Today's patients", 7, table(['Time', 'Patient', 'Visit', 'Status', ''], ap.map(e => ({ href: e.href || dv('patients', 'q=' + enc(e.title)),
          cells: [esc(fmtT(e.start)), `<b>${esc(e.title)}</b>`, esc(e.sub.split(' · ')[0]), st(e.status[0], e.status[1]), `<span class="rd-go">Open ${icon('chevron-right', 'flip-rtl')}</span>`] })), 'No clinic booked today.'), ['Open consultation console', CON]),
        W('results', 'Results to review', 5, items(res), ['View all results', LAB]),
        W('seen', 'Patients seen · last 7 days', 4, vbars(wk.map(w => w.l), [{ name: 'New patient', cls: 's1', vals: wk.map(w => w.n) }, { name: 'Follow-up', cls: 's2', vals: wk.map(w => w.f) }], { max: 12, ticks: [12, 6, 0], aria: 'Patients seen per day this week, new and follow-up', href: () => dv('appointments', 'spec=' + enc(x.spec)) }), ['Open appointments', dv('appointments', 'spec=' + enc(x.spec))]),
        W('mix', 'Visit mix this month', 4, donut([['Follow-up', 168, 's2', dv('appointments')], ['New patient', 74, 's1', dv('appointments')], ['Referral', 22, 's3', to('emr.referral', 'patients')], ['Teleconsultation', 11, 's5', dv('appointments')]], '275', 'visits', 'Visit mix this month')),
        W('inpat', 'My inpatients', 4, table(['Bed', 'Patient', 'Stay', 'Status'], inpat.map(([b, n, d, plan, k, s]) => ({ href: INP, cells: [`<span class="mono">${b}</span>`, `<b>${esc(n)}</b><small class="rd-sub">${esc(plan)}</small>`, d, st(s, k)] }))), ['Open rounds', INP]),
        W('tasks', 'To sign and complete', 6, items([['file-text', 'warn', '3 consultation notes to sign', 'From this morning\'s clinic', CON, '3'], ['clipboard-list', 'info', '2 discharge summaries', 'M-12 and S-03', INP, '2'],
          ['send', 'info', '1 referral reply', 'Endocrinology · Yousef Al-Faraj', to('emr.referral', 'patients'), '1'], ['pill', 'mute', 'Renew 4 chronic prescriptions', 'Due this week', RX, '4']])),
        W('dx', 'Top diagnoses this month', 6, hbars([['Hypertension', 46, dv('patients', 'q=I10')], ['Type 2 diabetes', 38, dv('patients', 'q=E11')], ['Heart failure', 21, dv('patients', 'q=I50')], ['Atrial fibrillation', 17, dv('patients', 'q=I48')], ['Chest pain', 14, dv('patients', 'q=R07')]])),
      ],
    };
  };

  ROLE.nurse = () => {
    const x = HomeCal.ctxInfo(), evs = HomeCal.dayEvents('nurse'), shift = evs.find(e => e.cat === 'shift');
    const ward = x.ward, MAR = to('nursing.ward.mar', 'beds', 'ward=' + enc(ward)), VIT = to('nursing.ward.vitals', 'beds', 'ward=' + enc(ward)), BEDS = dv('beds', 'ward=' + enc(ward)), HO = to('nursing.ward.handover', 'calendar', 'scope=nurse');
    const meds = [['20:00', 'M-04', 'Abdullah Al-Sayed', 'Enoxaparin 40 mg', 'SC', 'Overdue', 'err'], ['20:00', 'M-09', 'Reem Al-Ajmi', 'Metoprolol 25 mg', 'Oral', 'Overdue', 'err'],
      ['21:00', 'M-11', 'Salem Al-Hajri', 'Ceftriaxone 1 g', 'IV', 'Due', 'warn'], ['21:00', 'M-02', 'Dana Al-Mutairi', 'Insulin glargine 18 units', 'SC', 'Due', 'warn'],
      ['22:00', 'M-15', 'Bader Al-Otaibi', 'Paracetamol 1 g', 'IV', 'Upcoming', 'mute'], ['22:00', 'M-07', 'Layla Al-Faraj', 'Omeprazole 40 mg', 'IV', 'Upcoming', 'mute']];
    const bedSt = ['occ', 'occ', 'occ', 'occ', 'occ', 'occ', 'occ', 'occ', 'occ', 'res', 'occ', 'occ', 'occ', 'occ', 'occ', 'vac', 'occ', 'occ', 'occ', 'cln', 'occ', 'occ', 'occ', 'vac'];
    const bedName = { occ: 'Occupied', vac: 'Available', cln: 'Being cleaned', res: 'Reserved' };
    return {
      hero: { line: shift ? (shift.allDay ? 'Day off today.' : `${shift.title}, ${fmtT(shift.start)} – ${fmtT(shift.end)}.`) : 'No shift today.', link: ['2 doses overdue', MAR], role: ward + ' ward',
        acts: [['pill', 'Medications', MAR], ['activity', 'Vitals', VIT], ['bed-double', 'Ward beds', BEDS], ['repeat', 'Handover', HO], ['calendar-days', 'My shifts', dv('calendar', 'scope=nurse&cv=week')]] },
      kpis: [
        [BEDS, 'Patients in my ward', '20 / 24', null, '', true, 'warn', '83% occupied', [17, 18, 19, 18, 20, 21, 20, 19, 20, 20], '2 available, 1 cleaning'],
        [MAR, 'Medications due (1 hr)', '9', null, '', true, 'err', '2 overdue', [6, 8, 7, 9, 10, 8, 7, 9, 8, 9], 'next round 9:00 PM'],
        [VIT, 'Vitals due', '6', null, '', true, 'warn', 'Due by 10:00 PM', [4, 5, 6, 5, 7, 6, 5, 6, 7, 6], '4-hourly and post-op'],
        [VIT, 'Early warning alerts', '2', null, '', true, 'err', 'NEWS 5 or more', [1, 2, 1, 3, 2, 1, 2, 2, 3, 2], 'escalate to doctor'],
        [BEDS, 'Admissions pending', '2', null, '', true, 'info', 'From ER', [1, 2, 3, 2, 1, 2, 3, 2, 1, 2], 'beds M-16 and M-24'],
        [to('nursing.discharge', 'beds', 'ward=' + enc(ward)), 'Discharges today', '3', null, '', true, 'ok', '2 done', [2, 3, 2, 4, 3, 2, 3, 4, 3, 3], '1 waiting for pharmacy'],
      ],
      widgets: [
        W('calendar', 'My shifts', 12),
        W('meds', 'Medications due', 7, table(['Time', 'Bed', 'Patient', 'Medicine', 'Route', 'Status'], meds.map(([t, b, n, m, r, s, k]) => ({ href: MAR, cells: [esc(fmtT(t)), `<span class="mono">${b}</span>`, `<b>${esc(n)}</b>`, esc(m), r, st(s, k)] }))), ['Open medication administration', MAR]),
        W('ews', 'Early warning alerts', 5, items([['triangle-alert', 'err', 'M-09 · Reem Al-Ajmi · NEWS 6', 'HR 118, BP 92/58, SpO2 93% · 15 min ago', VIT, 'Escalate'],
          ['triangle-alert', 'warn', 'M-04 · Abdullah Al-Sayed · NEWS 5', 'Temp 38.6 °C, RR 22 · 40 min ago', VIT, 'Recheck'],
          ['droplet', 'info', 'M-11 · Fluid balance −650 mL', 'Since 7:00 AM', to('nursing.ward.vitals', 'beds'), 'Review'],
          ['shield-alert', 'warn', 'M-02 · Falls risk high', 'Morse score 55 · bed alarm on', to('nursing.assess', 'beds'), 'Check']]), ['Open vitals', VIT]),
        W('beds', `${ward} ward beds`, 6, `<div class="rd-beds">${bedSt.map((s, i) => `<a class="rd-bed ${s}" href="${BEDS}" title="Bed M-${String(i + 1).padStart(2, '0')}: ${bedName[s]}"><b>M-${String(i + 1).padStart(2, '0')}</b></a>`).join('')}</div>
          <ul class="dc-leg rd-bleg"><li><i class="b-occ"></i>Occupied 20</li><li><i class="b-res"></i>Reserved 1</li><li><i class="b-cln"></i>Being cleaned 1</li><li><i class="b-vac"></i>Available 2</li></ul>`, ['Open bed board', BEDS]),
        W('shiftwork', 'This shift', 6, progress([['Medications given', 38, 52, MAR], ['Vitals recorded', 14, 22, VIT], ['Nursing assessments', 5, 6, to('nursing.assess', 'beds')], ['Progress notes', 11, 20, to('nursing.notes', 'beds')], ['Fluid charts updated', 7, 8, VIT]]), ['Open order worklist', to('nursing.orders', 'beds')]),
        W('acuity', 'Patient acuity', 4, donut([['Low', 9, 's2', BEDS], ['Medium', 8, 's1', BEDS], ['High', 3, 's4', BEDS]], '20', 'patients', 'Patients in the ward by acuity')),
        W('handover', 'Handover from last shift', 8, items([['repeat', 'info', 'M-07 · Repeat troponin at 6:00 PM', 'Result to be called to Dr. Khalid', HO], ['repeat', 'warn', 'M-11 · Pain score 7, analgesia reviewed', 'Reassess in 1 hour', HO],
          ['repeat', 'mute', 'M-15 · Nil by mouth from midnight', 'Endoscopy tomorrow 8:00 AM', HO], ['repeat', 'mute', 'M-02 · Family meeting tomorrow 11:00 AM', 'Social worker informed', HO]]), ['Open shift handover', HO]),
      ],
    };
  };

  ROLE.frontdesk = () => {
    const REG = dv('registration'), APPT = to('appointments.book.slot', 'appointments'), TRACK = to('appointments.track', 'appointments'), CASH = to('reception.cashier', 'revenue');
    const appts = [['8:45 PM', 'Fatima Al-Kuwari', 'Cardiology', 'Dr. Khalid Al-Rashidi', 'Checked in', 'info'], ['8:50 PM', 'Ahmed Al-Enezi', 'ENT', 'Dr. Hassan Al-Bloushi', 'Booked', 'mute'],
      ['9:00 PM', 'Noura Al-Harbi', 'Paediatrics', 'Dr. Noura Al-Enezi', 'Booked', 'mute'], ['9:00 PM', 'Salem Al-Ajmi', 'Orthopaedics', 'Dr. Ahmed Fathy', 'Insurance check', 'warn'],
      ['9:15 PM', 'Maryam Al-Sayed', 'Dermatology', 'Dr. Lina Saeed', 'Booked', 'mute'], ['9:20 PM', 'Yousef Al-Hajri', 'Internal Med.', 'Dr. Priya Nair', 'Booked', 'mute']];
    return {
      hero: { line: '31 patients waiting, average wait 18 minutes.', link: ['4 insurance checks pending', to('insurance.claims.pre', 'services', 's=preauth')], role: 'Main reception',
        acts: [['user-plus', 'New registration', REG], ['calendar-plus', 'Book appointment', APPT], ['search', 'Find a patient', dv('patients')], ['wallet', 'Cashier', CASH], ['calendar-days', 'Clinic calendar', dv('calendar', 'scope=frontdesk')]] },
      kpis: [
        [REG, 'Registrations today', '86', 6, 'up', true, 'ok', '14 new patients', [60, 64, 70, 66, 72, 75, 78, 80, 83, 86]],
        [TRACK, 'Checked in', '212', 4, 'up', true, 'ok', 'On track', [150, 160, 170, 175, 182, 190, 196, 200, 207, 212]],
        [dv('waiting'), 'Waiting now', '31', 9, 'up', false, 'warn', 'Avg. wait 18 min', [20, 22, 25, 24, 28, 30, 27, 29, 33, 31]],
        [APPT, 'Appointments left', '64', null, '', true, 'info', 'Until 11:00 PM', [120, 110, 100, 95, 90, 84, 78, 72, 68, 64], 'of 452 today'],
        [TRACK, 'No-shows', '9', 2, 'down', true, 'ok', '5% no-show rate', [12, 11, 12, 10, 11, 10, 9, 10, 9, 9]],
        [CASH, 'Desk collections (KWD)', '3,420', 7, 'up', true, 'ok', 'Shift open', [2.1, 2.3, 2.5, 2.4, 2.8, 2.9, 3.0, 3.1, 3.3, 3.4]],
      ],
      widgets: [
        W('arrivals', 'Arrivals by hour', 8, vbars(['7am', '9am', '11am', '1pm', '3pm', '5pm', '7pm', '9pm'], [{ name: 'With appointment', cls: 's1', vals: [22, 48, 44, 30, 36, 40, 28, 8] }, { name: 'Walk-in', cls: 's2', vals: [8, 16, 18, 12, 14, 20, 16, 6] }], { max: 80, ticks: [80, 40, 0], aria: 'Patient arrivals by hour, with appointment and walk-in', href: () => dv('flow') }), ['View patient flow', dv('flow')]),
        W('waitclinic', 'Waiting by clinic', 4, hbars([['Cardiology', 8, dv('waiting', 'dept=Cardiology'), '8 · 22 min'], ['Paediatrics', 7, dv('waiting', 'dept=Paediatrics'), '7 · 19 min'], ['Orthopaedics', 6, dv('waiting', 'dept=Orthopaedics'), '6 · 16 min'], ['Internal Med.', 5, dv('waiting'), '5 · 14 min'], ['ENT', 3, dv('waiting'), '3 · 9 min'], ['Dermatology', 2, dv('waiting'), '2 · 7 min']]), ['View waiting times', dv('waiting')]),
        W('calendar', 'Clinic calendar', 12),
        W('next', 'Next appointments', 7, table(['Time', 'Patient', 'Clinic', 'Doctor', 'Status'], appts.map(([t, n, c, d, s, k]) => ({ href: TRACK, cells: [t, `<b>${esc(n)}</b>`, esc(c), esc(d), st(s, k)] }))), ['Open appointment tracking', TRACK]),
        W('sessions', 'Clinic sessions today', 5, progress([['Cardiology · Dr. Khalid Al-Rashidi', 11, 12, APPT, '11 / 12 booked'], ['Paediatrics · Dr. Noura Al-Enezi', 15, 16, APPT, '15 / 16 booked'], ['Orthopaedics · Dr. Ahmed Fathy', 10, 14, APPT, '10 / 14 booked'], ['Internal Med. · Dr. Priya Nair', 12, 16, APPT, '12 / 16 booked'], ['ENT · Dr. Hassan Al-Bloushi', 6, 12, APPT, '6 / 12 booked']]), ['Open appointment book', APPT]),
        W('desk', 'Pending at the desk', 6, items([['shield-check', 'warn', '4 insurance eligibility checks', 'Waiting for payer response', to('insurance.claims.pre', 'services', 's=preauth'), '4'], ['file-text', 'info', '6 documents to scan', 'Civil ID and referral letters', REG, '6'],
          ['phone', 'info', '31 confirmation calls for tomorrow', 'Call centre list', to('appointments.book.cc', 'appointments'), '31'], ['user-x', 'mute', '2 possible duplicate patients', 'Same name and date of birth', to('reception.reg.merge', 'patients'), '2']])),
        W('pay', 'Payments at the desk today', 6, donut([['K-Net', 1620, 's1', CASH], ['Cash', 980, 's2', CASH], ['Card', 640, 's3', CASH], ['Insurance co-pay', 180, 's5', CASH]], '3,420', 'KWD', 'Desk payments by method', v => nf(v))),
      ],
    };
  };

  ROLE.finance = () => {
    const REV = dv('revenue'), CLM = to('insurance.claims.sub', 'revenue', 'tab=claims'), AR = to('finance.ar', 'revenue'), BILL = to('finance.bill.invoice', 'revenue'), REC = to('finance.bill.receipt', 'revenue'), CASH = to('reception.cashier', 'revenue');
    const days = Array.from({ length: 30 }, (_, i) => { const d = plusDays(i - 29); return dayStr(d); });
    const cash = [14, 15, 16, 14, 13, 17, 18, 16, 15, 17, 19, 18, 16, 15, 18, 19, 20, 18, 17, 19, 21, 20, 18, 17, 20, 22, 21, 19, 20, 22];
    const ins = [26, 28, 30, 27, 25, 31, 33, 30, 29, 31, 34, 33, 30, 28, 32, 35, 36, 33, 31, 34, 37, 36, 33, 31, 35, 38, 37, 34, 36, 39];
    const decs = HomeDash.D.approvals.filter(a => a.type === 'Discount' || a.type === 'Purchase order');
    const dst = HomeDash.decState();
    return {
      hero: { line: 'Collection rate this month 90%. Month-end closing starts in ' + (31 - today.getDate()) + ' days.', link: [decs.filter(a => !dst[a.id]).length + ' approvals waiting for you', dv('approvals')], role: 'Finance and accounts',
        acts: [['receipt', 'Patient billing', BILL], ['wallet', 'Cash receipts', REC], ['file-check', 'Claims', CLM], ['circle-check', 'Approvals', dv('approvals')], ['calendar-days', 'Finance calendar', dv('calendar', 'scope=finance')]] },
      kpis: [
        [REV, 'Revenue today (KWD)', '48,750', 7, 'up', true, 'ok', 'Above target', [40, 41, 43, 42, 45, 46, 45, 48, 50, 52]],
        [BILL, 'Billed this month (KWD)', '1.24M', 5, 'up', true, 'ok', '82% of target', [0.9, 0.95, 1.0, 1.02, 1.08, 1.1, 1.14, 1.18, 1.21, 1.24], 'vs last month'],
        [REC, 'Collected this month (KWD)', '1.12M', 4, 'up', true, 'ok', '90% collection rate', [0.8, 0.85, 0.9, 0.92, 0.97, 1.0, 1.03, 1.06, 1.09, 1.12], 'vs last month'],
        [AR, 'Receivables (KWD)', '386,400', 3, 'up', false, 'warn', '18% over 90 days', [340, 350, 355, 360, 362, 370, 372, 378, 381, 386]],
        [CLM, 'Claims pending (KWD)', '214,300', null, '', true, 'info', '1,284 claims', [180, 190, 200, 196, 205, 210, 208, 212, 215, 214], 'with 6 payers'],
        [to('insurance.rejected', 'revenue', 'tab=claims'), 'Claim rejection rate', '4.1%', 6, 'down', true, 'ok', 'Target ≤ 5%', [5.6, 5.4, 5.2, 5.0, 4.9, 4.7, 4.5, 4.4, 4.2, 4.1]],
      ],
      widgets: [
        W('trend', 'Revenue · last 30 days (KWD thousands)', 8, lines(days, [{ name: 'Insurance', cls: 's1', vals: ins, fill: true }, { name: 'Cash and card', cls: 's2', vals: cash, fill: true }], { max: 50, ticks: [50, 25, 0], target: 30, targetLabel: 'Daily insurance target', every: 5, aria: 'Daily revenue for the last 30 days, insurance and cash' }), ['View revenue', REV]),
        W('payer', 'Payer mix this month', 4, donut([['GIG Kuwait', 412, 's1', CLM], ['Warba Insurance', 286, 's3', CLM], ['Self-pay', 318, 's2', REC], ['Boubyan Takaful', 134, 's4', CLM], ['Government', 90, 's5', CLM]], '1.24M', 'KWD billed', 'Billed amount by payer this month', v => v + 'K')),
        W('desk', 'Billing desk today', 7, table(['Counter', 'Cashier', 'Shift', 'Invoices', 'Collected (KWD)', 'Status'], [
          ['Main reception 1', 'Mona Al-Saleh', '7 AM – 3 PM', 142, '9,860', 'Closed', 'ok'], ['Main reception 2', 'Fahad Al-Enezi', '3 PM – 11 PM', 96, '6,410', 'Open', 'info'],
          ['ER cashier', 'Dana Al-Kandari', '3 PM – 11 PM', 38, '2,975', 'Open', 'info'], ['Pharmacy counter', 'Salem Al-Azmi', '3 PM – 11 PM', 121, '3,120', 'Open', 'info'], ['Inpatient billing', 'Reem Al-Harbi', '8 AM – 4 PM', 17, '26,385', 'Not balanced', 'warn']]
          .map(([c, n, s, i, v, t, k]) => ({ href: CASH, cells: [`<b>${esc(c)}</b>`, esc(n), s, i, `<span class="mono">${v}</span>`, st(t, k)] }))), ['Open cashier shifts', CASH]),
        W('ageing', 'Receivables ageing (KWD thousands)', 5, vbars(['0–30 days', '31–60', '61–90', '90+'], [{ name: 'Insurance', cls: 's1', vals: [142, 68, 41, 52] }, { name: 'Self-pay', cls: 's2', vals: [38, 18, 11, 16] }], { max: 200, ticks: [200, 100, 0], aria: 'Receivables by age, insurance and self-pay', href: () => AR, fmt: v => v + 'K' }), ['Open receivables', AR]),
        W('claims', 'Claims pipeline this month', 6, tiles([['Submitted', '3,940', 'KWD 662K', 'info', CLM], ['Under review', '1,284', 'KWD 214K', 'warn', CLM], ['Approved', '2,486', 'KWD 412K', 'ok', to('insurance.remit', 'revenue', 'tab=claims')], ['Rejected', '162', 'KWD 27K', 'err', to('insurance.rejected', 'revenue', 'tab=claims')], ['Paid', '2,310', 'KWD 381K', 'ok', to('insurance.remit', 'revenue', 'tab=claims')]]) +
          progress([['Approval rate (target 95%)', 94, 100, CLM, '94%'], ['Paid within 45 days', 71, 100, to('insurance.remit', 'revenue', 'tab=claims'), '71%']]).replace('rd-pg', 'rd-pg rd-gap'), ['Open claim batches', CLM]),
        W('depts', 'Revenue by department this month', 6, hbars([['Cardiology', 248, dv('departments', 'd=Cardiology'), 'KWD 248K'], ['Surgery', 214, dv('departments', 'd=Surgery'), 'KWD 214K'], ['Internal Medicine', 186, dv('departments', 'd=Internal%20Medicine'), 'KWD 186K'], ['Emergency', 162, dv('departments', 'd=Emergency'), 'KWD 162K'], ['Laboratory', 131, dv('services', 's=lab'), 'KWD 131K'], ['Pharmacy', 118, dv('services', 's=pharmacy'), 'KWD 118K']]), ['View departments', dv('departments')]),
        W('approve', 'Waiting for your approval', 6, items(decs.filter(a => !dst[a.id]).map(a => [a.icon, a.type === 'Discount' ? 'warn' : 'info', a.title, a.by + (a.amount ? ' · ' + a.amount : ''), dv('approvals', 'id=' + a.id), 'Review'])), ['View all approvals', dv('approvals')]),
        W('close', 'Month-end closing', 6, progress([['Bank reconciliation', 4, 6, to('finance.close', 'revenue'), '4 of 6 accounts'], ['Cashier shifts balanced', 27, 30, CASH, '27 of 30 days'], ['Claim batches submitted', 9, 10, CLM, '9 of 10 payers'], ['Vendor invoices matched', 118, 140, to('material.match', 'revenue'), '118 of 140'], ['Journal vouchers approved', 46, 52, to('finance.journal', 'revenue'), '46 of 52']]), ['Open period closing', to('finance.close', 'revenue')]),
        W('calendar', 'Finance calendar', 12),
      ],
    };
  };

  ROLE.hr = () => {
    const STAFF = dv('staff'), ROS = to('hr.roster', 'staff'), LV = to('hr.emp.leave', 'approvals'), CRED = to('hr.cred', 'staff'), PAY = to('hr.payroll', 'staff'), EMP = to('hr.emp.master', 'staff');
    const att = [95, 96, 94, 93, 97, 95, 96, 94, 92, 95, 96, 97, 95, 96];
    const d14 = Array.from({ length: 14 }, (_, i) => dayStr(plusDays(i - 13)));
    return {
      hero: { line: '742 staff on duty now, roster coverage 96%.', link: ['12 leave requests waiting', LV], role: 'Human resources',
        acts: [['calendar-range', 'Duty roster', ROS], ['plane', 'Leave', LV], ['users', 'Employees', EMP], ['banknote', 'Payroll', PAY], ['calendar-days', 'HR calendar', dv('calendar', 'scope=hr')]] },
      kpis: [
        [EMP, 'Headcount', '1,248', 1, 'up', true, 'ok', '9 joined this month', [1220, 1224, 1228, 1230, 1233, 1236, 1240, 1242, 1245, 1248]],
        [STAFF, 'On duty now', '742', 1, 'up', true, 'ok', 'Coverage 96%', [720, 726, 730, 728, 734, 736, 738, 740, 741, 742]],
        [LV, 'On leave today', '38', 4, 'up', false, 'info', '29 annual, 9 sick', [30, 32, 31, 34, 33, 35, 36, 37, 36, 38]],
        [LV, 'Leave requests', '12', null, '', true, 'warn', 'Waiting for approval', [8, 9, 10, 9, 11, 10, 12, 11, 13, 12], '3 starting this week'],
        [to('hr.reports', 'staff'), 'Open vacancies', '17', null, '', true, 'info', '6 nursing posts', [20, 20, 19, 19, 18, 18, 18, 17, 17, 17], '4 interviews this week'],
        [CRED, 'Licences expiring', '9', null, '', true, 'err', 'Within 30 days', [4, 5, 6, 6, 7, 7, 8, 8, 9, 9], '2 within 7 days'],
      ],
      widgets: [
        W('cat', 'Staff by category', 4, donut([['Nursing', 486, 's1', EMP], ['Doctors', 214, 's4', EMP], ['Allied health', 198, 's3', EMP], ['Administration', 206, 's2', EMP], ['Support services', 144, 's5', EMP]], '1,248', 'employees', 'Employees by staff category')),
        W('att', 'Attendance % · last 14 days', 8, lines(d14, [{ name: 'Attendance %', cls: 's1', vals: att.map(v => v - 80), fill: true }], { max: 20, ticks: [100, 90, 80], target: 15, targetLabel: 'Target 95%', every: 2, aria: 'Daily attendance rate for the last 14 days against the 95% target' }), ['Open attendance', to('hr.attendance', 'staff')]),
        W('cover', 'Roster coverage today', 6, progress([['Nursing · Medical ward', 22, 24, ROS, '22 of 24 shifts'], ['Nursing · ICU', 16, 16, ROS, '16 of 16 shifts'], ['Emergency doctors', 9, 10, ROS, '9 of 10 shifts'], ['Laboratory', 14, 14, ROS, '14 of 14 shifts'], ['Pharmacy', 10, 12, ROS, '10 of 12 shifts'], ['Front desk', 12, 12, ROS, '12 of 12 shifts']]), ['Open duty roster', ROS]),
        W('leave', 'Leave requests', 6, items([['plane', 'info', 'Aisha Rahman · Staff Nurse, ICU', 'Annual leave · 14–20 Dec · 5 days', dv('approvals', 'id=L-2774'), 'Review'], ['plane', 'info', 'Dr. Priya Nair · Internal Medicine', 'Annual leave · 21–31 Dec · 8 days', LV, 'Review'],
          ['thermometer', 'warn', 'Fahad Al-Enezi · Cashier', 'Sick leave · today · certificate attached', LV, 'Review'], ['clock', 'mute', 'Overtime · Emergency department', '14 hours this week · 3 staff', to('hr.emp.leave', 'approvals'), 'Review']]), ['View all leave', LV]),
        W('cred', 'Licences and credentials expiring', 6, table(['Employee', 'Licence', 'Expires', ''], [['Dr. Ahmed Fathy', 'MOH medical licence', 4, 'err'], ['Maria Santos', 'Nursing licence', 6, 'err'], ['Salem Al-Azmi', 'Pharmacist licence', 13, 'warn'], ['Dana Al-Kandari', 'BLS certificate', 19, 'warn'], ['Dr. Lina Saeed', 'Malpractice insurance', 27, 'mute']]
          .map(([n, l, d, k]) => ({ href: CRED, cells: [`<b>${esc(n)}</b>`, esc(l), esc(dayStr(plusDays(d))), st('in ' + d + ' days', k)] }))), ['Open licences', CRED]),
        W('payroll', 'December payroll', 6, progress([['Attendance locked', 26, 30, to('hr.attendance', 'staff'), '26 of 30 departments'], ['Overtime approved', 88, 96, LV, '88 of 96 requests'], ['Loans and deductions', 41, 41, to('hr.loans', 'staff'), 'Complete'], ['Payroll calculated', 0, 1, PAY, 'Starts 25 Dec'], ['Bank file sent', 0, 1, to('hr.payslips', 'staff'), 'Due 28 Dec']]), ['Open payroll run', PAY]),
        W('calendar', 'HR calendar', 12),
      ],
    };
  };

  ROLE.lab = () => {
    const LAB = dv('services', 's=lab'), RES = to('lab.work.result', 'services', 's=lab'), CRIT = to('lab.critical', 'services', 's=lab'), SMP = to('lab.work.sample', 'services', 's=lab');
    return {
      hero: { line: '84 results pending, average turnaround 1.2 hours.', link: ['3 critical results to call', CRIT], role: 'Laboratory',
        acts: [['test-tube', 'Sample collection', SMP], ['inbox', 'Sample receiving', to('lab.accession', 'services', 's=lab')], ['clipboard-check', 'Result entry', RES], ['siren', 'Critical results', CRIT], ['calendar-days', 'Lab calendar', dv('calendar', 'scope=lab')]] },
      kpis: [
        [SMP, 'Samples today', '640', 5, 'up', true, 'ok', 'On track', [520, 540, 560, 580, 590, 600, 610, 620, 630, 640]],
        [RES, 'Results pending', '84', 12, 'up', false, 'warn', '22 STAT', [60, 64, 70, 72, 76, 74, 78, 80, 82, 84]],
        [CRIT, 'Critical to call', '3', null, '', true, 'err', 'Oldest 18 min', [1, 2, 1, 3, 2, 2, 3, 2, 3, 3], 'call within 30 min'],
        [dv('waiting'), 'Avg. turnaround', '1.2 hrs', 6, 'down', true, 'ok', 'Target ≤ 2 hrs', [1.6, 1.5, 1.5, 1.4, 1.4, 1.3, 1.3, 1.2, 1.3, 1.2]],
        [to('lab.accession', 'services', 's=lab'), 'Samples rejected', '6', null, '', true, 'warn', 'Haemolysed 4', [4, 5, 3, 6, 5, 4, 6, 5, 7, 6], '0.9% of samples'],
        [to('lab.masters', 'services', 's=lab'), 'QC runs today', '18 / 18', null, '', true, 'ok', 'All in range', [18, 18, 18, 18, 18, 18, 18, 18, 18, 18], 'chemistry and haematology'],
      ],
      widgets: [
        W('tat', 'Turnaround by hour (minutes)', 8, lines(['7am', '8am', '9am', '10am', '11am', '12pm', '1pm', '2pm', '3pm', '4pm', '5pm', '6pm', '7pm', '8pm'], [{ name: 'Routine', cls: 's1', vals: [62, 70, 84, 92, 88, 76, 70, 66, 72, 78, 74, 68, 64, 60] }, { name: 'STAT', cls: 's2', vals: [38, 42, 50, 56, 52, 46, 40, 38, 44, 48, 44, 40, 36, 34] }], { max: 150, ticks: [150, 75, 0], target: 120, targetLabel: 'Routine target 120 min', every: 2, aria: 'Turnaround time per hour, routine and STAT' }), ['View turnaround', dv('waiting')]),
        W('sect', 'Workload by section', 4, hbars([['Chemistry', 248, LAB], ['Haematology', 176, LAB], ['Microbiology', 84, LAB], ['Immunology', 72, LAB], ['Urine and stool', 60, LAB]])),
        W('crit', 'Critical results to call', 5, items([['siren', 'err', 'Potassium 6.1 mmol/L', 'Fatima Al-Harbi · Dr. Khalid Al-Rashidi · 18 min', CRIT, 'Call'], ['siren', 'err', 'Haemoglobin 6.4 g/dL', 'Salem Al-Hajri · Surgical ward · 9 min', CRIT, 'Call'], ['siren', 'err', 'Troponin I 2.8 ng/mL', 'Reem Al-Ajmi · Emergency · 4 min', CRIT, 'Call']]), ['Open critical results', CRIT]),
        W('queue', 'Pending results', 7, table(['Accession', 'Patient', 'Test', 'Priority', 'Waiting'], [['L-260948', 'Mona Al-Kandari', 'Blood culture', 'STAT', '42 min', 'err'], ['L-260951', 'Bader Al-Otaibi', 'CBC, CRP', 'STAT', '28 min', 'warn'], ['L-260955', 'Noura Al-Faraj', 'Renal profile', 'Routine', '54 min', 'mute'], ['L-260957', 'Hamad Al-Sayed', 'HbA1c', 'Routine', '47 min', 'mute'], ['L-260960', 'Layla Al-Azmi', 'Thyroid profile', 'Routine', '35 min', 'mute']]
          .map(([a, n, t, p, w, k]) => ({ href: RES, cells: [`<span class="mono">${a}</span>`, `<b>${esc(n)}</b>`, esc(t), st(p, k), w] }))), ['Open result validation', RES]),
        W('calendar', 'Lab calendar', 12),
      ],
    };
  };

  ROLE.pharmacy = () => {
    const PH = dv('services', 's=pharmacy'), Q = to('pharmacy.disp.op', 'services', 's=pharmacy'), IPD = to('pharmacy.ipd', 'services', 's=pharmacy'), STK = to('pharmacy.stock', 'services', 's=pharmacy');
    return {
      hero: { line: '18 prescriptions waiting, average wait 9 minutes.', link: ['7 items below minimum stock', STK], role: 'Pharmacy',
        acts: [['list-ordered', 'OPD queue', Q], ['clipboard-check', 'Review and dispense', to('pharmacy.verify', 'services', 's=pharmacy')], ['bed-double', 'IPD orders', IPD], ['package', 'Stock and expiry', STK], ['calendar-days', 'Pharmacy calendar', dv('calendar', 'scope=pharmacy')]] },
      kpis: [
        [Q, 'Prescriptions today', '412', 3, 'up', true, 'ok', 'On track', [360, 370, 380, 375, 390, 395, 400, 405, 408, 412]],
        [Q, 'Waiting to dispense', '18', 10, 'up', false, 'warn', 'Avg. wait 9 min', [10, 12, 14, 13, 15, 16, 14, 17, 19, 18]],
        [IPD, 'IPD orders to verify', '26', null, '', true, 'info', '4 STAT', [20, 22, 24, 21, 25, 27, 26, 24, 27, 26], 'next ward round 10 PM'],
        [to('pharmacy.cd', 'services', 's=pharmacy'), 'Controlled drugs', 'Balanced', null, '', true, 'ok', 'Checked 3:00 PM', [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], 'next check 11 PM'],
        [STK, 'Below minimum', '7', null, '', true, 'err', 'Reorder needed', [3, 4, 4, 5, 5, 6, 6, 7, 7, 7], '2 out of stock'],
        [STK, 'Expiring in 90 days', '23', null, '', true, 'warn', 'KWD 4,180 value', [18, 19, 20, 20, 21, 21, 22, 22, 23, 23], 'return or use first'],
      ],
      widgets: [
        W('byhour', 'Prescriptions by hour', 8, vbars(['8am', '10am', '12pm', '2pm', '4pm', '6pm', '8pm', '10pm'], [{ name: 'Outpatient', cls: 's1', vals: [34, 58, 46, 30, 42, 50, 36, 12] }, { name: 'Inpatient', cls: 's2', vals: [22, 14, 18, 12, 10, 16, 20, 8] }], { max: 80, ticks: [80, 40, 0], aria: 'Prescriptions per hour, outpatient and inpatient', href: () => Q }), ['Open prescription queue', Q]),
        W('mix', 'Dispensing mix today', 4, donut([['Insurance', 228, 's1', Q], ['Cash', 112, 's2', to('pharmacy.sale', 'services', 's=pharmacy')], ['Inpatient', 72, 's3', IPD]], '412', 'prescriptions', 'Prescriptions by payment type')),
        W('queue', 'Prescription queue', 7, table(['Token', 'Patient', 'Doctor', 'Items', 'Waiting', 'Status'], [['P-118', 'Fatima Al-Kuwari', 'Dr. Khalid Al-Rashidi', 3, '12 min', 'Insurance approval', 'warn'], ['P-119', 'Ahmed Al-Enezi', 'Dr. Hassan Al-Bloushi', 2, '9 min', 'Preparing', 'info'], ['P-120', 'Noura Al-Harbi', 'Dr. Noura Al-Enezi', 1, '7 min', 'Ready', 'ok'], ['P-121', 'Salem Al-Ajmi', 'Dr. Ahmed Fathy', 4, '5 min', 'Waiting', 'mute'], ['P-122', 'Maryam Al-Sayed', 'Dr. Lina Saeed', 2, '2 min', 'Waiting', 'mute']]
          .map(([t, n, d, i, w, s, k]) => ({ href: Q, cells: [`<span class="mono">${t}</span>`, `<b>${esc(n)}</b>`, esc(d), i, w, st(s, k)] }))), ['Open OPD queue', Q]),
        W('low', 'Below minimum stock', 5, items([['pill', 'err', 'Amoxicillin 500 mg capsules', 'Out of stock · min 2,000', STK, 'Reorder'], ['pill', 'err', 'Insulin glargine 100 units/mL', 'Out of stock · min 60', STK, 'Reorder'], ['pill', 'warn', 'Paracetamol 500 mg tablets', '1,200 left · min 5,000', STK, 'Low'], ['pill', 'warn', 'Omeprazole 40 mg vials', '35 left · min 100', STK, 'Low']]), ['Open stock and expiry', STK]),
        W('calendar', 'Pharmacy calendar', 12),
      ],
    };
  };

  ROLE.stores = () => {
    const INV = dv('services', 's=inventory'), PO = to('material.po', 'approvals'), PR = to('material.pr', 'approvals'), GRN = to('material.grn', 'services', 's=inventory'), STK = to('material.stock.view', 'services', 's=inventory'), REQ = to('material.stock.req', 'services', 's=inventory');
    return {
      hero: { line: '24 material requests from wards and departments.', link: ['6 purchase orders need approval', dv('approvals')], role: 'Main store',
        acts: [['clipboard-list', 'Material requests', REQ], ['shopping-cart', 'Purchase orders', PO], ['truck', 'Goods receipt', GRN], ['package', 'Stock', STK], ['calendar-days', 'Stores calendar', dv('calendar', 'scope=stores')]] },
      kpis: [
        [REQ, 'Open material requests', '24', null, '', true, 'info', '9 urgent', [18, 20, 22, 19, 21, 23, 22, 25, 23, 24], 'from 11 departments'],
        [PO, 'POs to approve', '6', null, '', true, 'warn', 'KWD 18,640', [4, 5, 3, 6, 5, 4, 6, 7, 5, 6], 'oldest 2 days'],
        [GRN, 'Deliveries due today', '5', null, '', true, 'info', '2 received', [3, 4, 5, 4, 6, 5, 4, 5, 6, 5], '3 still expected'],
        [STK, 'Below minimum', '12', null, '', true, 'err', 'Reorder needed', [6, 7, 8, 8, 9, 10, 10, 11, 12, 12], 'auto-requisition ready'],
        [STK, 'Stock value (KWD)', '412,300', 2, 'down', true, 'ok', 'Within budget', [430, 428, 425, 424, 420, 418, 416, 415, 413, 412]],
        [STK, 'Expiring in 90 days', '31', null, '', true, 'warn', 'KWD 6,920', [24, 25, 26, 27, 27, 28, 29, 30, 30, 31], 'move to first use'],
      ],
      widgets: [
        W('cons', 'Consumption · last 8 weeks (KWD thousands)', 7, lines(['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8'], [{ name: 'Medical supplies', cls: 's1', vals: [42, 44, 41, 46, 48, 45, 47, 49], fill: true }, { name: 'Drugs to wards', cls: 's2', vals: [28, 30, 29, 31, 30, 33, 32, 34] }], { max: 60, ticks: [60, 30, 0], aria: 'Weekly consumption for the last 8 weeks' }), ['Open stock and valuation', STK]),
        W('value', 'Stock value by store', 5, hbars([['Main store', 214, INV, 'KWD 214K'], ['Pharmacy store', 96, INV, 'KWD 96K'], ['Ward sub-stores', 54, INV, 'KWD 54K'], ['Laboratory store', 31, INV, 'KWD 31K'], ['ER store', 17, INV, 'KWD 17K']])),
        W('below', 'Below minimum level', 7, table(['Item', 'Store', 'On hand', 'Minimum', ''], [['Surgical gloves 7.5', 'Main store', '240 pairs', '1,000', 'Out soon', 'err'], ['IV cannula 20G', 'Main store', '310', '800', 'Low', 'warn'], ['Syringe 5 mL', 'Ward sub-stores', '1,150', '2,500', 'Low', 'warn'], ['Blood culture bottles', 'Laboratory store', '40', '120', 'Out soon', 'err'], ['Gauze swabs 10x10', 'Main store', '900', '1,500', 'Low', 'warn']]
          .map(([n, s, h, m, t, k]) => ({ href: STK, cells: [`<b>${esc(n)}</b>`, esc(s), h, m, st(t, k)] }))), ['Open stock levels', STK]),
        W('po', 'Purchase orders this month', 5, tiles([['Requested', '48', 'KWD 92K', 'info', PR], ['Approved', '36', 'KWD 71K', 'ok', PO], ['Waiting approval', '6', 'KWD 18.6K', 'warn', dv('approvals')], ['Received', '29', 'KWD 58K', 'ok', GRN]]), ['Open purchase orders', PO]),
        W('calendar', 'Stores calendar', 12),
      ],
    };
  };

  /* ---------- several branches: the hospital owner sees all of them, or one at a time ---------- */
  /* Branches of the active hospital the user manages at company level (hospital owner), else none. */
  function ownBranches() {
    const s = UI.session(); if (!s || !s.ctx) return [];
    const cid = s.ctx.companyId, db = UI.db;
    const company = db.assignments.some(a => a.userId === s.userId && a.companyId === cid && UI.assignmentUsable(a).ok && (UI.adminLevel(UI.L.role(a.roleId) || {}) === 'Company' || UI.adminLevel(UI.L.role(a.roleId) || {}) === 'System'));
    if (!company) return [];
    return db.branches.filter(b => b.companyId === cid && (b.status || 'Active') !== 'Inactive');
  }
  /* Sample share of the hospital's activity for each branch, by site type. */
  const WAIT_TARGET = 30;   // minutes, as on the waiting-time card
  const SITE_W = { Hospital: 1, 'Day care centre': .34, Clinic: .22, Laboratory: .12, Pharmacy: .08, 'Administrative office': .03 };
  const hashOf = t => Array.from(String(t)).reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  function branchFigures(brs, totals) {
    const w = brs.map(b => (SITE_W[b.siteType] || .2) * (0.85 + (hashOf(b.code) % 30) / 100)), sum = w.reduce((a, b) => a + b, 0) || 1;
    const hasBeds = b => (b.siteType || 'Hospital') === 'Hospital' || b.siteType === 'Day care centre', bedSum = brs.reduce((a, b, i) => a + (hasBeds(b) ? w[i] : 0), 0) || 1;
    const db = UI.db;
    return brs.map((b, i) => {
      const f = w[i] / sum, h = hashOf(b.code + b.id), beds = (b.siteType || 'Hospital') === 'Hospital' || b.siteType === 'Day care centre';
      return { b, f, beds,
        patients: Math.max(1, Math.round(totals.patients * f)),
        adm: beds ? Math.max(1, Math.round(totals.adm * w[i] / bedSum)) : 0,
        occ: beds ? Math.min(97, Math.max(48, totals.occ + (h % 17) - 8)) : null,
        wait: Math.max(6, totals.wait + (h % 13) - 6),
        rev: Math.round(totals.rev * f),
        staff: Math.max(1, Math.round(totals.staff * f)),
        emp: db.employees.filter(e => e.branchId === b.id).length,
        depts: db.departments.filter(d => d.branchId === b.id).length,
        users: db.assignments.filter(a => a.branchId === b.id && a.status === 'Active').map(a => a.userId).filter((x, j, A) => A.indexOf(x) === j).length,
      };
    }).map(x => Object.assign(x, { alert: x.beds && x.occ >= 90 ? ['Beds almost full', 'err'] : x.wait > WAIT_TARGET ? [`Waiting over ${WAIT_TARGET} min`, 'warn'] : x.beds && x.occ >= 85 ? ['Beds filling up', 'warn'] : null }));
  }
  const numOf = t => Number(String(t).replace(/[^\d.]/g, '')) || 0;
  function totalsFrom(widgets) {
    const v = i => { const w = widgets.find(x => x.id === 'k' + i); if (!w) return 0; const d = document.createElement('div'); d.innerHTML = w.html; return numOf((d.querySelector('.dk-v') || {}).textContent); };
    return { patients: v(0), adm: v(1), occ: v(2), wait: v(3), rev: v(4), staff: v(5) };
  }
  /* KPI cards for one branch: same cards, the branch's own figures. */
  function scopeKpis(widgets, fig) {
    const val = [nf(fig.patients), fig.beds ? nf(fig.adm) : '—', fig.beds ? fig.occ + '%' : '—', fig.wait + ' min', nf(fig.rev), nf(fig.staff)];
    widgets.forEach(w => { const m = /^k(\d)$/.exec(w.id); if (!m || val[m[1]] == null) return;
      const d = document.createElement('div'); d.innerHTML = w.html; const v = d.querySelector('.dk-v'); if (!v) return;
      v.textContent = val[m[1]]; v.removeAttribute('data-live');
      if (!fig.beds && (m[1] === '1' || m[1] === '2')) { const st = d.querySelector('.dk-d'); if (st) st.innerHTML = '<span>No inpatient beds at this site</span>'; const ds = d.querySelector('.dk-st'); if (ds) ds.innerHTML = '<i class="dot-info"></i>Not used here'; const sp = d.querySelector('.dk-spark'); if (sp) sp.style.visibility = 'hidden'; }
      w.html = d.innerHTML; });
  }
  function branchesCard(figs, sel) {
    const tot = figs.reduce((a, x) => ({ p: a.p + x.patients, r: a.r + x.rev, s: a.s + x.staff }), { p: 0, r: 0, s: 0 });
    return `<div class="card dc rd-brs"><div class="dc-h"><h3>Branches</h3><span class="rd-brs-n">${figs.length}</span><span class="grow"></span>
        <span class="rd-brs-tot">${nf(tot.p)} patients · KWD ${nf(tot.r)} · ${nf(tot.s)} staff on duty today</span></div>
      <div class="rd-brs-g">${figs.map(x => `<article class="rd-br${sel === x.b.id ? ' on' : ''}">
        <header><span class="rd-br-ic">${icon(x.beds ? 'hospital' : 'stethoscope')}</span><div><b title="${esc(x.b.name)}">${esc(x.b.name)}</b><small><span class="mono" translate="no">${esc(x.b.code)}</span> · ${esc(x.b.siteType || 'Hospital')}</small></div>
          ${x.alert ? `<span class="hc-st ${x.alert[1]}">${esc(x.alert[0])}</span>` : `<span class="hc-st ok">On track</span>`}</header>
        <dl><div><dt>Patients today</dt><dd>${nf(x.patients)}</dd></div><div><dt>Revenue today</dt><dd>${nf(x.rev)} <small>KWD</small></dd></div><div><dt>Avg. waiting</dt><dd class="${x.wait > WAIT_TARGET ? 'warn' : ''}">${x.wait} <small>min</small></dd></div></dl>
        <div class="rd-br-occ">${x.beds ? `<div class="rd-br-ol"><span>Bed occupancy</span><b class="${x.occ >= 90 ? 'err' : x.occ >= 85 ? 'warn' : ''}">${x.occ}%</b></div>
          <div class="rd-br-bar" role="img" aria-label="Bed occupancy ${x.occ}%"><i class="${x.occ >= 90 ? 'err' : x.occ >= 85 ? 'warn' : 'ok'}" style="width:${x.occ}%"></i></div>` : `<div class="rd-br-ol"><span>Bed occupancy</span><b class="na">No inpatient beds</b></div>`}</div>
        <footer><span class="rd-br-meta">${icon('users')} ${x.emp} employees · ${x.depts} departments</span><span class="grow"></span>
          <button type="button" class="btn sm${sel === x.b.id ? ' primary' : ''}" data-act="bscope" data-b="${esc(x.b.id)}">${sel === x.b.id ? 'Showing' : 'View branch'} ${icon('arrow-right', 'flip-rtl')}</button></footer></article>`).join('')}</div></div>`;
  }
  /* ---------- owner's business view ---------- */
  const isDoc = e => /doctor|physician|consultant|surgeon|specialist|paediatrician|dermatologist|cardiologist|\bdr\b/i.test((e.designation || '') + ' ' + (e.name || ''));
  /* Sample leave for today, the same all day: about one in eight staff and one in four doctors. */
  const LEAVE_T = ['Annual leave', 'Sick leave', 'Conference', 'Emergency leave', 'Annual leave'];
  function leaveOf(e) {
    const day = new Date().toISOString().slice(0, 10), h = hashOf(e.id + day);
    if (h % 100 >= (isDoc(e) ? 25 : 12)) return null;
    const back = new Date(Date.now() + ((h % 5) + 1) * 864e5);
    return { type: LEAVE_T[h % LEAVE_T.length], back: back.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) };
  }
  function managerOf(b) {
    const db = UI.db;
    const as = db.assignments.filter(a => a.branchId === b.id && a.status === 'Active' && /BR_ADMIN/.test((UI.L.role(a.roleId) || {}).code || ''));
    const u = as.map(a => db.users.find(x => x.id === a.userId)).find(Boolean);
    return u || null;
  }
  function ownerCards(brs, sel) {
    const db = UI.db, list = sel === 'all' ? brs : brs.filter(b => b.id === sel);
    const ids = list.map(b => b.id), bn = id => (brs.find(b => b.id === id) || {}).name || '';
    const emps = db.employees.filter(e => ids.includes(e.branchId) && (e.hrStatus || 'Active') !== 'Separated');
    const owner = db.users.find(x => x.id === UI.session().userId) || {};
    const onLeave = emps.map(e => ({ e, l: leaveOf(e) })).filter(x => x.l), docs = emps.filter(isDoc), docOff = onLeave.filter(x => isDoc(x.e));
    const ini = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
    const when = t => t ? UI.fmtWhen(t) : 'Not signed in yet';
    const mgr = `<div class="card dc ow-c"><div class="dc-h"><h3>Branch managers</h3><span class="grow"></span>${more('Users', can('admin.security.users') ? R('users.html') : '')}</div>
      <ul class="ow-mg">${list.map(b => { const u = managerOf(b);
        return `<li><span class="ow-av${u ? '' : ' own'}">${esc(ini(u ? u.displayName : owner.displayName))}</span><div><b>${esc(u ? u.displayName : owner.displayName || 'Hospital owner')}</b><small>${esc(b.name)} · ${u ? 'Branch Administrator' : 'Managed by you'}</small></div>
          <div class="ow-mg-r">${u ? `<span class="mono">${esc(u.login)}</span><small>${esc(when(u.lastLogin))}</small>` : '<span class="hc-st info">You</span>'}</div></li>`; }).join('')}</ul></div>`;
    const staff = `<div class="card dc ow-c"><div class="dc-h"><h3>Staff today</h3><span class="grow"></span>${more('Employees', can('admin.users.hrfeed') || can('admin.security.users') ? R('employees.html') : '')}</div>
      <div class="ow-st"><div><b>${emps.length}</b><span>Employees</span></div><div><b>${emps.length - onLeave.length}</b><span>At work</span></div><div class="warn"><b>${onLeave.length}</b><span>On leave</span></div><div><b>${docs.length - docOff.length}<small> / ${docs.length}</small></b><span>Doctors available</span></div></div>
      ${sel === 'all' && list.length > 1 ? `<table class="dt ow-tb"><thead><tr><th>Branch</th><th>Staff</th><th>On leave</th><th>Doctors in</th></tr></thead><tbody>${list.map(b => { const E = emps.filter(e => e.branchId === b.id), L = onLeave.filter(x => x.e.branchId === b.id).length, Dc = E.filter(isDoc);
        return `<tr><td title="${esc(b.name)}">${esc(b.name)}</td><td>${E.length}</td><td>${L ? `<b class="ow-w">${L}</b>` : 0}</td><td>${Dc.length - Dc.filter(e => leaveOf(e)).length} of ${Dc.length}</td></tr>`; }).join('')}</tbody></table>` : ''}</div>`;
    const leave = `<div class="card dc ow-c"><div class="dc-h"><h3>On leave today</h3><span class="rd-brs-n">${onLeave.length}</span><span class="grow"></span></div>
      ${onLeave.length ? `<ul class="ow-lv">${onLeave.sort((a, b) => isDoc(b.e) - isDoc(a.e)).map(({ e, l }) => `<li><span class="ow-av${isDoc(e) ? ' doc' : ''}">${esc(ini(e.name))}</span><div><b>${esc(e.name)}</b><small>${esc(e.designation || 'Staff')}${sel === 'all' ? ' · ' + esc(bn(e.branchId)) : ''}</small></div><div class="ow-mg-r"><span class="hc-st ${/sick|emergency/i.test(l.type) ? 'warn' : 'info'}">${esc(l.type)}</span><small>Back ${esc(l.back)}</small></div></li>`).join('')}</ul>`
        : `<div class="ow-none">${icon('circle-check')} Everyone is at work today.</div>`}</div>`;
    return [{ id: 'own-mgr', title: 'Branch managers', span: 4, html: mgr }, { id: 'own-staff', title: 'Staff today', span: 4, html: staff }, { id: 'own-leave', title: 'On leave today', span: 4, html: leave }];
  }
  /* The owner runs the business: shortcuts to branches, staff, money and reports, not to patient work. */
  function ownerHero(hero) {
    const acts = [['git-branch', 'Branches', can('admin.org.company') ? R('companies.html') : ''], ['users', 'Staff', can('admin.users.hrfeed') ? R('employees.html') : can('admin.security.users') ? R('users.html') : ''],
      ['wallet', 'Revenue', dv('revenue')], ['chart-column', 'Reports', can('admin.reports.view') ? R('reports.html') : ''], ['circle-check', 'Approvals', dv('approvals')]].filter(a => a[2]);
    const t = document.createElement('div'); t.innerHTML = hero; const nav = t.querySelector('.dh-acts');
    if (nav) nav.innerHTML = acts.map(([ic, tx, href]) => `<a class="dh-act" href="${href}">${icon(ic)}<span>${esc(tx)}</span></a>`).join('');
    return t.innerHTML;
  }
  function scopeBar(brs, sel) {
    return `<nav class="rd-scope" aria-label="Branch">${icon('map-pin')}<span>Showing</span>
      <select class="input hq-br" id="rdBr" aria-label="Branch"><option value="all">All branches</option>${brs.map(b => `<option value="${esc(b.id)}" translate="no"${sel === b.id ? ' selected' : ''}>${esc(b.name)}${b.status === 'Inactive' ? ' · Inactive' : ''}</option>`).join('')}</select></nav>`;
  }

  /* Hospital overview: the mockup's cards, taken from HomeDash so they look the same, as movable widgets. */
  const OV = [['kpis', 'Key figures', 12], ['calendar', 'Calendar', 12], ['flow', 'Patient flow today', 7], ['beds', 'Bed occupancy', 5], ['revenue', 'Revenue and claims', 4], ['appts', 'Appointments today', 4], ['waiting', 'Waiting and turnaround', 4], ['decisions', 'Needs your decision', 3], ['insights', 'Orbit Insights', 3], ['depts', 'Departments today', 3], ['services', 'Key services at a glance', 3]];

  /* ---------- every module on Home ---------- */
  /* The module each overview card reports on: a card shows when the user can open one of them. */
  const OV_MODS = {
    k0: ['reception'], k1: ['reception'], k2: ['reception', 'nursing'], k3: ['reception', 'appointments'], k4: ['finance'], k5: ['hr'],
    flow: ['reception'], beds: ['reception', 'nursing'], revenue: ['finance', 'insurance'], appts: ['appointments'], waiting: ['reception', 'lab', 'radiology'],
    decisions: ['finance', 'material', 'hr'], depts: ['reception', 'emr'], services: ['lab', 'radiology', 'pharmacy', 'insurance', 'material'],
  };
  /* Modules a role dashboard already draws, and the overview cards that draw the modules without a module card. */
  const COVERS = { doctor: ['emr', 'appointments'], nurse: ['nursing'], frontdesk: ['reception', 'appointments'], finance: ['finance', 'insurance'], hr: ['hr'], lab: ['lab'], pharmacy: ['pharmacy'], stores: ['material'] };
  const OV_FOR = { reception: 'flow', appointments: 'appts', finance: 'revenue' };

  /* One chart per module the overview has no graph for: [columns, what it shows, draw]. Sample figures, like the rest
     of this dashboard; f scales the counts down to one branch. The order fills rows of 12 columns. */
  function moduleCharts(f) {
    const n = v => v ? Math.max(1, Math.round(v * f)) : 0;
    const days = Array.from({ length: 7 }, (_, i) => plusDays(i - 6).toLocaleDateString('en-GB', { weekday: 'short' }));
    const months = Array.from({ length: 6 }, (_, i) => new Date(today.getFullYear(), today.getMonth() - 5 + i, 1).toLocaleDateString(window.I18N && I18N.rtl ? 'ar-KW' : 'en-GB', { month: 'short' }));
    const pie = (list, sub, aria) => { const segs = list.map(([l, v, cls, href]) => [l, n(v), cls, href]), tot = segs.reduce((a, s) => a + s[1], 0); return donut(segs, nf(tot), sub, aria); };
    const bars = list => hbars(list.map(([l, v, href, unit]) => [l, n(v), href, unit ? unit.replace('#', nf(n(v))) : undefined]));
    const tasks = list => progress(list.map(([l, d, t, href]) => [l, n(d), n(t), href, nf(n(d)) + ' / ' + nf(n(t))]));
    const RAD = dv('services', 's=radiology'), LAB = dv('services', 's=lab'), PH = dv('services', 's=pharmacy'), BED = dv('beds'),
      CLM = dv('revenue', 'tab=claims'), INV = dv('services', 's=inventory'), STAFF = dv('staff');
    return {
      emr: [8, 'Consultations in the last 7 days', () => {
        const nw = [138, 146, 152, 141, 149, 96, 150].map(n), fu = [430, 452, 468, 431, 447, 268, 474].map(n), top = nice(Math.max(...nw.map((v, i) => v + fu[i])));
        return vbars(days, [{ name: 'New patient', cls: 's1', vals: nw }, { name: 'Follow-up', cls: 's2', vals: fu }], { max: top, ticks: [nf(top), nf(top / 2), 0], aria: 'Consultations per day, new and follow-up', href: () => dv('appointments') });
      }],
      radiology: [4, 'Studies today by type', () => pie([['X-ray', 128, 's1', RAD], ['Ultrasound', 64, 's2', RAD], ['CT', 42, 's3', RAD], ['MRI', 21, 's4', RAD], ['Mammography', 9, 's5', RAD]], 'studies', 'Radiology studies today by type')],
      lab: [4, 'Samples today by section', () => bars([['Chemistry', 248, LAB], ['Haematology', 176, LAB], ['Microbiology', 84, LAB], ['Immunology', 72, LAB], ['Urine and stool', 60, LAB]])],
      pharmacy: [4, 'Prescriptions today by payment type', () => pie([['Insurance', 228, 's1', PH], ['Cash', 112, 's2', PH], ['Inpatient', 72, 's3', PH]], 'prescriptions', 'Prescriptions today by payment type')],
      nursing: [4, 'Care tasks done today', () => tasks([['Medications given', 1142, 1310, BED], ['Vitals recorded', 388, 412, BED], ['Nursing assessments', 96, 104, BED], ['Progress notes', 251, 366, BED]])],
      insurance: [4, 'Claims this month by status', () => bars([['Submitted', 3940, CLM], ['Approved', 2486, CLM], ['Paid', 2310, CLM], ['Under review', 1284, CLM], ['Rejected', 162, CLM]])],
      material: [4, 'Stock value by store (KWD thousands)', () => bars([['Main store', 214, INV, 'KWD #K'], ['Pharmacy store', 96, INV, 'KWD #K'], ['Ward sub-stores', 54, INV, 'KWD #K'], ['Laboratory store', 31, INV, 'KWD #K'], ['ER store', 17, INV, 'KWD #K']])],
      hr: [4, 'Staff by category', () => pie([['Nursing', 486, 's1', STAFF], ['Doctors', 214, 's4', STAFF], ['Allied health', 198, 's3', STAFF], ['Administration', 206, 's2', STAFF], ['Support services', 144, 's5', STAFF]], 'employees', 'Employees by staff category')],
      experience: [8, 'Patient satisfaction, last 6 months', m => lines(months, [{ name: 'Satisfaction %', cls: 's1', vals: [81, 82, 84, 83, 86, 88].map(v => v - 60), fill: true }],
        { max: 40, ticks: [100, 80, 60], target: 25, targetLabel: 'Target 85%', aria: 'Patient satisfaction for the last 6 months against the 85% target' })],
      incident: [4, 'Incidents this month by type', m => bars([['Medication error', 7, m.href], ['Patient fall', 5, m.href], ['Equipment failure', 4, m.href], ['Needle stick injury', 3, m.href], ['Other', 6, m.href]])],
    };
  }
  /* mods: the modules the user can open ({ id, name, icon, href }). skip: modules already drawn. */
  function moduleCards(mods, f, skip) {
    const charts = moduleCharts(f);
    return Object.keys(charts).map(id => mods.find(m => m.id === id)).filter(m => m && !skip.has(m.id)).map(m => {
      const [span, cap, draw] = charts[m.id];
      return { id: 'mod-' + m.id, title: m.name, span, html: `<div class="card dc rd-mod"><div class="dc-h"><h3>${icon(m.icon)}<span>${esc(m.name)}</span></h3><span class="grow"></span>${more('Open module', m.href)}</div>
        <p class="rd-cap">${esc(cap)}</p>${draw(m)}</div>` };
    });
  }
  /* What is waiting for an administrator joins the Orbit Insights card, so one card holds both. */
  function addAttention(model, list) {
    const w = model.widgets.find(x => x.id === 'insights'); if (!w) return;
    const d = document.createElement('div'); d.innerHTML = w.html; const ul = d.querySelector('.di-list');
    ul.insertAdjacentHTML('afterbegin', list.map(([ic, tone, t, num, href]) => `<li>${A(href ? R(href) : '', `<i class="di-ic ${tone === 'ic-err' ? 'err' : 'warn'}">${icon(ic)}</i><span>${num} · ${esc(t)}</span>${href ? icon('chevron-right', 'flip-rtl') : ''}`)}</li>`).join(''));
    if (!ul.children.length) ul.innerHTML = `<li>${A('', `<i class="di-ic ok">${icon('circle-check')}</i><span>Nothing needs your attention in your scope.</span>`)}</li>`;
    w.html = d.innerHTML;
  }
  /* One branch: every overview card shows that branch's own figures. The sample data is swapped in
     while the cards are built and put back straight after. */
  const KEYS = ['flow', 'beds', 'rev', 'appts', 'wait', 'insights', 'depts', 'services'];
  const nice = v => { const p = Math.pow(10, Math.floor(Math.log10(Math.max(v, 1)))); return Math.ceil(v / p) * p; };
  const scaleTxt = (t, f) => String(t).replace(/[\d,]+/, m => nf(Math.max(1, Math.round(Number(m.replace(/,/g, '')) * f))));
  function branchData(fig) {
    const D = HomeDash.D, f = fig.f, db = UI.db;
    const F = D.flow, sc = a => a.map(v => Math.round(v * f));
    const out = sc(F.out), er = fig.beds ? sc(F.er) : F.er.map(() => 0), avg = sc(F.avg);
    D.flow = Object.assign({}, F, { out, er, avg, max: nice(Math.max(...out, ...er, ...avg) * 1.2), steps: F.steps.map(([t, v, ic]) => [t, scaleTxt(v, f), ic]) });
    if (fig.beds) {
      const total = Math.max(12, Math.round(D.beds.total * f)), wards = D.beds.wards.map(([n, u, t, k], i) => { const tt = Math.max(4, Math.round(t * f)); return [n, Math.min(tt, Math.round(tt * (fig.occ + (i % 2 ? 4 : -4)) / 100)), tt, k]; });
      D.beds = { pct: fig.occ, used: Math.round(total * fig.occ / 100), total, wards };
    }
    D.rev = Object.assign({}, D.rev, { foot: D.rev.foot.map(([t, v], i) => [t, i < 2 ? scaleTxt(v, f) : v]) });
    const mine = db.departments.filter(d => d.branchId === fig.b.id), clin = mine.filter(d => d.type === 'Clinical' && !/lab|radiol|pharm/i.test(d.name));
    const names = clin.length ? clin.map(d => d.name).slice(0, 6) : ['Outpatient clinic'];
    const appTot = Math.max(1, Math.round(D.appts.total * f));
    const spread = (tot, n) => { const w = Array.from({ length: n }, (_, i) => n - i + 1), sw = w.reduce((a, b) => a + b, 0); return w.map(x => Math.max(1, Math.round(tot * x / sw))); };
    D.appts = clin.length || mine.length ? { total: appTot, noShow: D.appts.noShow, rows: names.map((n, i) => [n, spread(appTot, names.length)[i]]) } : Object.assign({}, D.appts, { total: appTot, rows: D.appts.rows.map(([n, v]) => [n, Math.max(1, Math.round(v * f))]) });
    const dW = fig.wait - 24;
    D.wait = Object.assign({}, D.wait, { er: D.wait.er.map(v => Math.max(5, v + dW)) });
    const dn = clin.map(d => d.name).slice(0, 4), dp = spread(fig.patients, dn.length || 1);
    D.depts = !dn.length && mine.length ? mine.slice(0, 4).map(d => [d.name, '—', '—', '—', 'No patients', 'info']) : dn.length ? dn.map((n, i) => { const w = Math.max(6, fig.wait + (i === 0 ? 8 : -i * 3)), occ = fig.beds ? Math.min(98, fig.occ + (i === 0 ? 10 : -i * 4)) + '%' : '—';
      return [n, dp[i], w + ' min', occ, w > WAIT_TARGET ? 'Action' : 'On track', w > WAIT_TARGET ? 'err' : 'ok']; }) : D.depts.map(r => [r[0], Math.max(1, Math.round(r[1] * f))].concat(r.slice(2)));
    D.services = D.services.map(([n, ic, t, k, key]) => [n, ic, /pending|awaiting/.test(t) ? scaleTxt(t, f) : t, k, 'pharmacy']);   // 'pharmacy' keeps the live hospital total out
    const ins = [];
    if (fig.beds && fig.occ >= 85) ins.push([`Bed occupancy at ${fig.occ}%`, fig.occ >= 90 ? 'err' : 'warn', 'beds', '']);
    if (fig.wait > WAIT_TARGET) ins.push([`Average wait ${fig.wait} min, over the ${WAIT_TARGET}-minute target`, 'err', 'waiting', '']);
    ins.push([`${Math.max(1, Math.round(3 * f + .5))} medicine${Math.round(3 * f + .5) > 1 ? 's' : ''} low stock`, 'warn', 'services', 's=pharmacy']);
    D.insights = ins;
  }
  function overviewModel(o, fig) {
    const t = document.createElement('div');
    if (fig) { const D = HomeDash.D, keep = {}; KEYS.forEach(k => { keep[k] = D[k]; }); try { branchData(fig); t.innerHTML = HomeDash.overview(o); } finally { KEYS.forEach(k => { D[k] = keep[k]; }); }
      const fy = t.querySelector('.dc-flow .dc-y'), fm = fig && (() => { const F = HomeDash.D.flow, f = fig.f; return nice(Math.max(...F.out, ...F.er, ...F.avg) * f * 1.2); })();
      if (fy) fy.innerHTML = [1, 2 / 3, 1 / 3, 0].map(x => `<span>${nf(Math.round(fm * x))}</span>`).join('');
      const ry = t.querySelector('.dc-rev .dc-y'); if (ry) { const m = 100 * fig.f; ry.innerHTML = [1, .5, 0].map(x => `<span>${m * x >= 10 ? Math.round(m * x) : (m * x).toFixed(1).replace(/\.0$/, '')}K</span>`).join(''); }
      t.querySelectorAll('.dc-rev .dc-bars span[title]').forEach(sp => { sp.title = sp.title.replace(/(\d+)K/g, (_, n) => (n * fig.f).toFixed(1) + 'K'); });
      if (!fig.beds) { const bw = t.querySelector('[data-w="beds"]'); if (bw) bw.remove(); }
      t.querySelectorAll('[data-live]').forEach(el => el.removeAttribute('data-live'));
    } else t.innerHTML = HomeDash.overview(o);
    const widgets = [];
    OV.forEach(([id, title, span]) => {
      const el = t.querySelector(`[data-w="${id}"]`); if (!el) return;
      if (id === 'kpis') { Array.from(el.children).forEach((k, i) => { const h = k.querySelector('.dk-h span'); widgets.push({ id: 'k' + i, title: h ? h.textContent.trim() : 'Key figure', span: 2, kpi: true, html: k.outerHTML }); }); return; }
      el.removeAttribute('data-w'); el.removeAttribute('hidden'); widgets.push({ id, title, span, html: el.outerHTML });
    });
    return { hero: t.querySelector('.dh-hero').outerHTML, widgets };
  }

  /* ---------- layout: arranged directly on the dashboard, saved per user and per view ---------- */
  const TAB_ICON = { overview: 'hospital', doctor: 'stethoscope', nurse: 'heart-pulse', frontdesk: 'contact-round', finance: 'wallet', hr: 'users', lab: 'flask-conical', pharmacy: 'pill', stores: 'package' };
  function getLay(view) {
    const p = pref(), L = Object.assign({}, (p.layout || {})[view] || {});
    if (!L.hide && p.hide && p.hide[view]) L.hide = p.hide[view];   // cards hidden with an earlier version
    return { order: L.order || [], hide: L.hide || [], size: L.size || {}, ht: L.ht || {} };
  }
  function setLay(view, L) { const p = pref(); p.layout = p.layout || {}; p.layout[view] = { order: L.order, hide: L.hide, size: L.size || {}, ht: L.ht || {} }; if (p.hide) delete p.hide[view]; savePref(p); }
  /* Saved order first; a card not in it (new, or never moved) goes back to its default place. */
  const idsOf = (model, L) => {
    const all = model.widgets.map(w => w.id), out = L.order.filter(id => all.includes(id));
    all.forEach((id, i) => { if (out.includes(id)) return; const next = all.slice(i + 1).find(x => out.includes(x)); out.splice(next ? out.indexOf(next) : out.length, 0, id); });
    return out;
  };
  const MIN_SP = w => w.kpi ? 2 : 3;
  const SIZE_NAME = n => ({ 2: 'Sixth', 3: 'Quarter', 4: 'Third', 6: 'Half', 8: 'Two thirds', 9: 'Three quarters', 12: 'Full width' })[n] || n + ' of 12 columns';

  let lastO = null, cur = null;
  /* Card controls, shown on hover or focus: a drag handle (arrow keys move it too) and a hide button. */
  function tools(w) {
    const t = esc(w.title);
    return `<div class="rd-tools" role="group" aria-label="${t}">
      <button type="button" class="rd-handle" draggable="true" data-act="drag" data-id="${w.id}" title="Drag to move" aria-label="Move ${t}. Drag it, or use the arrow keys.">${icon('grip-vertical')}</button>
      <button type="button" data-act="hide" data-id="${w.id}" title="Hide card" aria-label="Hide ${t}">${icon('eye-off')}</button></div>`;
  }
  function body(w) {
    if (w.html) return w.html;
    if (w.id === 'calendar') return `<section class="card dc hc" id="homeCal" data-scope="${esc(w.scope || '')}" aria-label="Calendar"></section>`;
    return `<div class="card dc"><div class="dc-h"><h3>${esc(w.title)}</h3><span class="grow"></span>${w.link ? more(w.link[0], w.link[1]) : ''}</div>${w.body}</div>`;
  }
  /* Administrators see every department's dashboard as tabs; other users see only their own (tabs only when they hold several roles). */
  function tabs(view) {
    const vs = viewsFor(); if (vs.length < 2) return '';
    const admin = UI.hasAnyAdmin && UI.hasAnyAdmin();
    return `<nav class="tabs rd-tabs" role="tablist" aria-label="${admin ? 'Department dashboards' : 'Your dashboards'}">${vs.map(k =>
      `<button type="button" role="tab" class="${k === view ? 'on' : ''}" data-act="view" data-view="${k}" aria-selected="${k === view}"${k === view ? '' : ' tabindex="-1"'}>${icon(TAB_ICON[k] || 'layout-dashboard')}<span>${esc(VIEWS[k])}</span></button>`).join('')}</nav>`;
  }
  function bar(view, L, scope, title) {
    const changed = L.order.length || L.hide.length || Object.keys(L.size).length || Object.keys(L.ht).length;
    return `<div class="rd-top"><div><b>${esc(title || (view === 'overview' ? 'Hospital overview' : VIEWS[view] + ' dashboard'))}</b>
      <span>${icon('grip-vertical')} Drag a card by its handle to move it, drag its bottom edge or corner to make it shorter, taller, narrower or wider, and use ${icon('eye-off')} to hide it.</span></div>${scope || ''}
      ${changed ? `<button type="button" class="btn" data-act="reset">${icon('rotate-ccw')} Reset layout</button>` : ''}</div>`;
  }
  function grid(view, model, L) {
    const byId = {}; model.widgets.forEach(w => { byId[w.id] = w; w.scope = view; });
    const ids = idsOf(model, L), hidden = new Set(L.hide), shown = ids.filter(id => !hidden.has(id)), off = ids.filter(id => hidden.has(id));
    const cards = shown.map(id => { const w = byId[id];
      const own = L.size[id], sp = own || w.span, h = L.ht[id];
      return `<div class="rd-w${w.kpi ? ' rd-k' : ''}" data-w="${id}" data-sp="${sp}"${own ? ' data-user="1"' : ''}${h ? ` data-h="${h}"` : ''} style="--sp:${sp}${h ? `;--h:${h}px` : ''}">${tools(w)}${body(w)}
        <button type="button" class="rd-hsize" data-id="${id}" title="Drag to change the height. Double-click to fit the content." aria-label="Change the height of ${esc(w.title)}. Use the up and down arrow keys; Delete fits the content."><span class="rd-size-l" aria-hidden="true"></span></button>
        <button type="button" class="rd-size" data-id="${id}" title="Drag to resize" aria-label="Resize ${esc(w.title)}. Arrow keys change width and height."><span class="rd-size-l" aria-hidden="true"></span></button></div>`; }).join('');
    const tray = off.length ? `<div class="rd-tray"><b>${icon('eye-off')} Hidden cards</b>${off.map(id => `<button type="button" class="rd-chip" data-act="show" data-id="${id}" title="Show this card again">${icon('eye')} ${esc(byId[id].title)}</button>`).join('')}
      ${off.length > 1 ? `<button type="button" class="rd-link" data-act="showall">Show all</button>` : ''}</div>` : '';
    const none = !shown.length ? `<div class="card rd-allhidden">${icon('eye-off')}<b>All cards are hidden</b><span>Show the cards you need again.</span><button type="button" class="btn sm" data-act="showall">${icon('eye')} Show all cards</button></div>` : '';
    return `${tray}<div class="rd-grid">${cards}</div>${none}`;
  }
  function roleHero(o, v, h) {
    return `<section class="dh-hero rd-hero"><div class="dh-hi"><h1>${esc(o.greet)}, ${esc(o.name)}</h1>
        <div class="dh-sub"><span>${esc(o.date)}</span><i></i><span translate="no">${esc(o.hospital)}</span>${h.role ? `<i></i><span>${esc(h.role)}</span>` : ''}</div>
        </div>
      <nav class="dh-acts" aria-label="Quick actions">${h.acts.filter(a => a[2]).map(([ic, t, href]) => `<a class="dh-act" href="${href}">${icon(ic)}<span>${esc(t)}</span></a>`).join('')}</nav></section>`;
  }
  /* ---------- one module's Overview: only the cards that report on that module ---------- */
  /* The role dashboard that draws a module (when it is the first module that dashboard covers). */
  const OWN_ROLE = { reception: 'frontdesk', appointments: 'frontdesk', emr: 'doctor', nursing: 'nurse', finance: 'finance', insurance: 'finance', hr: 'hr', lab: 'lab', pharmacy: 'pharmacy', material: 'stores' };
  /* Where one role dashboard serves two modules, each module keeps only its own cards. */
  const ONLY = {
    reception: ['k0', 'k1', 'k2', 'k5', 'arrivals', 'desk', 'pay', 'flow', 'beds'],
    appointments: ['k3', 'k4', 'calendar', 'next', 'sessions', 'waitclinic', 'appts'],
    insurance: ['k4', 'k5', 'claims'],
  };
  /* Cards that add up several modules (key services, waiting, departments, decisions, revenue) belong to no single module. */
  const NOT = { finance: ['k4', 'k5', 'claims'] };   // claims are the Insurance module's
  const SHARED = new Set(['services', 'waiting', 'depts', 'decisions', 'revenue']);
  const OWN_CAL = new Set(['emr', 'nursing', 'appointments']);
  const OV_OWN = { reception: ['flow', 'beds'], appointments: ['appts'] };
  function moduleView(o) {
    const id = o.module, view = 'mod-' + id, L = getLay(view), widgets = [], seen = new Set();
    const keep = w => !SHARED.has(w.id) && !(NOT[id] || []).includes(w.id) && (ONLY[id] ? ONLY[id].includes(w.id) : (w.id !== 'calendar' || OWN_CAL.has(id)));
    const add = w => { if (!seen.has(w.id) && keep(w)) { seen.add(w.id); widgets.push(w); } };
    const rk = OWN_ROLE[id];
    if (rk && ROLE[rk]) {
      const R0 = ROLE[rk]();
      R0.kpis.forEach((k, i) => add({ id: 'k' + i, title: k[1], span: 2, kpi: true, html: kpi(k) }));
      R0.widgets.filter(w => w.id === 'calendar').concat(R0.widgets.filter(w => w.id !== 'calendar')).forEach(add);
    }
    if (OV_OWN[id]) overviewModel(o).widgets.filter(w => OV_OWN[id].includes(w.id)).forEach(w => { if (!seen.has(w.id)) { seen.add(w.id); widgets.push(w); } });
    moduleCards(o.mods || [], 1, new Set()).filter(w => w.id === 'mod-' + id).forEach(add);
    if (!widgets.length) add({ id: 'none', title: 'Overview', span: 12, html: `<div class="card dc rd-mod"><div class="dc-h"><h3>${icon(o.modIcon || 'layout-dashboard')}<span>${esc(o.modName || 'Module')}</span></h3></div><p class="rd-cap">No figures are drawn for this module yet. Its screens are in the menu.</p></div>` });
    const model = { widgets };
    cur = { view, model };
    return `<div class="dh rd" data-view="${view}">${bar(view, L, '', (o.modName || 'Module') + ' overview')}${grid(view, model, L)}</div>`;
  }
  /* A page that brings its own cards (Administration's Overview): same grid, same hide / move / resize controls and saved layout. */
  function customView(o) {
    const c = o.custom(), view = c.view, L = getLay(view), model = { widgets: c.widgets };
    cur = { view, model };
    return `<div class="dh rd" data-view="${view}">${bar(view, L, '', c.title)}${grid(view, model, L)}</div>`;
  }
  function html(o) {
    if (o.custom) { lastO = o; return customView(o); }
    if (o.module) { lastO = o; return moduleView(o); }
    lastO = o;
    const view = current(), L = getLay(view);
    let hero, model;
    let scopeHtml = '';
    const mods = o.mods || [], has = new Set(mods.map(m => m.id));
    if (view === 'overview' || !ROLE[view]) {
      const owner = view === 'overview' ? ownBranches() : [];
      /* Home passes its own list of branches and the chosen one, so one dropdown drives the whole page. */
      const brs = view === 'overview' && o.branches && o.branches.length > 1 ? o.branches : owner;
      let fig = null, closed = false;
      if (brs.length > 1) {
        const isOwner = owner.length > 1;
        let sel = (o.branches ? o.branch : pref().branch) || 'all'; if (sel !== 'all' && !brs.some(b => b.id === sel)) sel = 'all';
        const co = UI.L.company(UI.session().ctx.companyId) || {}, one = brs.find(b => b.id === sel);
        /* The owner's branch cards cover active branches only; a closed branch picked in the dropdown still gets figures. */
        const owned = isOwner && (!one || owner.some(b => b.id === one.id)), pool = owned ? owner : brs;
        const oo = Object.assign({}, o, { hospital: one ? `${co.name || ''} · ${one.name}` : `${co.name || o.hospital} · All ${pool.length} branches` });
        const figs = branchFigures(pool, totalsFrom(overviewModel(oo).widgets));
        fig = one && figs.find(x => x.b.id === sel);
        closed = !!one && one.status === 'Inactive';
        const m = overviewModel(oo, fig);
        if (fig) scopeKpis(m.widgets, fig);
        else if (isOwner) { const at = m.widgets.findIndex(w => !/^k\d$/.test(w.id)); m.widgets.splice(at < 0 ? m.widgets.length : at, 0, { id: 'branches', title: 'Branches', span: 12, html: branchesCard(figs, sel) }); }
        if (owned) { const own = ownerCards(owner, sel), at2 = m.widgets.findIndex(w => !/^k\d$/.test(w.id) && w.id !== 'branches');
          m.widgets.splice(at2 < 0 ? m.widgets.length : at2, 0, ...own); }
        hero = isOwner ? ownerHero(m.hero) : m.hero; model = m; scopeHtml = scopeBar(brs, sel);
      } else { const m = overviewModel(o); hero = m.hero; model = m; }
      if (o.mods) model.widgets = model.widgets.filter(w => !OV_MODS[w.id] || OV_MODS[w.id].some(id => has.has(id)));
      /* A closed branch has no activity of its own: only the calendar and what needs the administrator stay. */
      if (closed) { model.widgets = model.widgets.filter(w => w.id === 'calendar' || w.id === 'insights');
        model.widgets.forEach(w => { if (w.id === 'insights') w.html = w.html.replace(/(<ul class="di-list">)[\s\S]*?(<\/ul>)/, '$1$2'); }); }
      addAttention(model, o.attention ? o.attention() : []);
      if (!closed) model.widgets.push(...moduleCards(mods, fig ? fig.f : 1, new Set(fig && !fig.beds ? ['nursing'] : [])));
    }
    else { const R0 = ROLE[view](); hero = roleHero(o, view, R0.hero); const calW = R0.widgets.filter(w => w.id === 'calendar'), rest = R0.widgets.filter(w => w.id !== 'calendar');   // calendar sits right under the key figures
      model = { widgets: R0.kpis.map((k, i) => ({ id: 'k' + i, title: k[1], span: 2, kpi: true, html: kpi(k) })).concat(calW, rest) };
      /* Modules the user can open that none of their dashboards draw get a card too. */
      const covered = new Set([].concat(...viewsFor().map(v => COVERS[v] || [])));
      const extra = Object.keys(OV_FOR).filter(id => has.has(id) && !covered.has(id)).map(id => OV_FOR[id]);
      if (extra.length) model.widgets.push(...overviewModel(o).widgets.filter(w => extra.includes(w.id)));
      model.widgets.push(...moduleCards(mods, 1, covered)); }
    cur = { view, model };
    return `<div class="dh rd" data-view="${view}">${tabs(view)}${hero}${bar(view, L, scopeHtml)}${grid(view, model, L)}</div>`;
  }

  function bind(root) {
    const dh = root.querySelector('.dh'); if (!dh) return;
    const view = dh.dataset.view, model = cur.model;
    if (lastO && lastO.onBound) lastO.onBound(root);   // a page with its own cards re-attaches its handlers after every redraw
    const cal = dh.querySelector('#homeCal');
    if (cal && window.HomeCal) HomeCal.mount(cal, cal.dataset.scope ? { scope: cal.dataset.scope } : {});
    dh.querySelectorAll('tr[data-href]').forEach(tr => {
      tr.addEventListener('click', e => { if (!e.target.closest('a')) location.href = tr.dataset.href; });
      tr.addEventListener('keydown', e => { if (e.key === 'Enter') location.href = tr.dataset.href; });
    });
    const rerender = (focus, msg) => {
      const y = window.scrollY, n = document.createElement('div'); n.innerHTML = html(lastO); dh.replaceWith(n.firstElementChild); bind(root); window.scrollTo(0, y);
      if (focus) { const el = root.querySelector(focus); if (el) el.focus({ preventScroll: true }); }
      if (msg) UI.toast(msg);
    };
    const update = (fn, focus, msg) => { const L = getLay(view); fn(L); setLay(view, L); rerender(focus, msg); };
    const pickBranch = id => {
      const one = id !== 'all' && UI.L.branch(id);
      if (lastO.onBranch) lastO.onBranch(id); else { const p = pref(); p.branch = id; savePref(p); rerender(); }
      UI.toast(one ? `Showing ${one.name}.` : 'Showing all branches.');
    };
    const brPick = dh.querySelector('#rdBr');
    if (brPick) brPick.addEventListener('change', () => pickBranch(brPick.value));
    const move = (id, to, focus) => update(L => { const ids = idsOf(model, L).filter(x => x !== id); ids.splice(to < 0 ? 0 : Math.min(to, ids.length), 0, id); L.order = ids; }, focus);
    const titleOf = id => (model.widgets.find(w => w.id === id) || {}).title || '';
    /* After a keyboard choice the focus stays on the chosen tab; a mouse click leaves no focus ring behind. */
    const setView = (k, keys) => { const p = pref(); p.view = k; savePref(p); rerender(keys ? `[data-act="view"][data-view="${k}"]` : null); };

    dh.addEventListener('click', e => {
      /* The calendar answers its own buttons. It redraws before the click gets here, so ask the click's path. */
      const b = e.target.closest('[data-act]'); if (!b || e.composedPath().some(n => n.id === 'homeCal')) return;
      const a = b.dataset.act, id = b.dataset.id;
      if (a === 'bscope') { pickBranch(b.dataset.b); return; }
      if (a === 'view') { if (b.dataset.view !== view) setView(b.dataset.view, e.detail === 0); }
      else if (a === 'reset') UI.confirm({ tone: 'warn', icon: 'rotate-ccw', title: 'Reset this layout?', body: 'Cards go back to their original order and size, and every hidden card is shown again.', confirm: 'Reset', onConfirm: () => { setLay(view, { order: [], hide: [], size: {}, ht: {} }); rerender(null, 'Layout reset.'); } });
      else if (a === 'hide') update(L => { L.hide = Array.from(new Set(L.hide.concat(id))); }, '.rd-chip:last-of-type', `${titleOf(id)} hidden. Show it again from Hidden cards.`);
      else if (a === 'show') update(L => { L.hide = L.hide.filter(x => x !== id); }, `[data-act="drag"][data-id="${id}"]`, `${titleOf(id)} shown.`);
      else if (a === 'showall') update(L => { L.hide = []; }, null, 'All cards shown.');
    });
    dh.addEventListener('keydown', e => {
      const tab = e.target.closest('[role="tab"]');
      if (tab && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
        const all = Array.from((tab.closest('[role="tablist"]') || dh).querySelectorAll('[role="tab"]')), i = all.indexOf(tab), rtl = document.dir === 'rtl';
        const j = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : (i + ((e.key === 'ArrowRight') !== rtl ? 1 : -1) + all.length) % all.length;
        e.preventDefault(); all[j].focus(); return;
      }
      const h = e.target.closest('[data-act="drag"]'); if (!h || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      const id = h.dataset.id, L = getLay(view), hid = new Set(L.hide), all = idsOf(model, L), vis = all.filter(x => !hid.has(x)), i = vis.indexOf(id);
      const later = e.key === 'ArrowDown' || (e.key === 'ArrowRight') !== (document.dir === 'rtl'), j = later ? i + 1 : i - 1;
      if (j < 0 || j >= vis.length) return;
      const rest = all.filter(x => x !== id), at = rest.indexOf(vis[j]) + (later ? 1 : 0);
      move(id, at, `[data-act="drag"][data-id="${id}"]`);
      UI.toast(`${titleOf(id)} moved ${later ? 'later' : 'earlier'}.`);
    });

    /* Drag and drop: pick a card up by its handle and drop it before or after another card. */
    let dragId = null;
    const clear = () => { dh.classList.remove('rd-dragging'); dh.querySelectorAll('.drop-before, .drop-after, .dragging').forEach(x => x.classList.remove('drop-before', 'drop-after', 'dragging')); };
    const sideOf = (el, e) => { const r = el.getBoundingClientRect(), full = r.width > dh.clientWidth * 0.9;
      const after = full ? e.clientY > r.top + r.height / 2 : (e.clientX > r.left + r.width / 2) !== (document.dir === 'rtl'); return after ? 'after' : 'before'; };
    dh.querySelectorAll('.rd-handle').forEach(hd => {
      const w = hd.closest('.rd-w');
      hd.addEventListener('dragstart', e => {
        dragId = w.dataset.w; e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', dragId); const r = w.getBoundingClientRect(); e.dataTransfer.setDragImage(w, e.clientX - r.left, e.clientY - r.top); } catch (x) { /* older browsers */ }
        requestAnimationFrame(() => { w.classList.add('dragging'); dh.classList.add('rd-dragging'); });
      });
      hd.addEventListener('dragend', () => { dragId = null; clear(); });
    });
    dh.querySelectorAll('.rd-w').forEach(w => {
      w.addEventListener('dragover', e => { if (!dragId || w.dataset.w === dragId) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; const s = sideOf(w, e); w.classList.toggle('drop-before', s === 'before'); w.classList.toggle('drop-after', s === 'after'); });
      w.addEventListener('dragleave', e => { if (!w.contains(e.relatedTarget)) w.classList.remove('drop-before', 'drop-after'); });
      w.addEventListener('drop', e => {
        e.preventDefault(); if (!dragId || w.dataset.w === dragId) return;
        const s = sideOf(w, e), id = dragId, L = getLay(view), ids = idsOf(model, L).filter(x => x !== id), at = ids.indexOf(w.dataset.w) + (s === 'after' ? 1 : 0);
        clear(); dragId = null; move(id, at); UI.toast('Layout saved.');
      });
    });

    /* Resize: the bottom corner changes width and height, the bottom edge changes height only (arrow keys work on both).
       Width snaps to the 12-column grid, height to 10 px. Double-click the bottom edge to fit the content again. */
    const grd = dh.querySelector('.rd-grid');
    const wOf = id => model.widgets.find(x => x.id === id) || {};
    const MIN_H = id => wOf(id).kpi ? 110 : 140, MAX_H = 1400, snapH = h => Math.round(h / 10) * 10;
    const saveSize = (id, sp, h) => { const L = getLay(view);
      if (sp != null) L.size = Object.assign({}, L.size, { [id]: sp });
      if (h !== undefined) { L.ht = Object.assign({}, L.ht); if (h) L.ht[id] = h; else delete L.ht[id]; }
      setLay(view, L); };
    const label = (el, txt) => el.querySelectorAll('.rd-size-l').forEach(l => { l.textContent = txt; });
    const applyW = (el, sp) => { el.style.setProperty('--sp', sp); el.dataset.sp = sp; el.dataset.user = '1'; };
    const applyH = (el, h) => { if (h) { el.style.setProperty('--h', h + 'px'); el.dataset.h = h; } else { el.style.removeProperty('--h'); delete el.dataset.h; } };
    const descr = el => `${SIZE_NAME(Number(el.dataset.sp))}${el.dataset.h ? ' · ' + el.dataset.h + ' px high' : ''}`;
    const colInfo = () => { const gap = parseFloat(getComputedStyle(grd).columnGap) || 12; return { gap, col: (grd.clientWidth - gap * 11) / 12 }; };
    const spanNow = el => { const { gap, col } = colInfo(); return Math.round((el.getBoundingClientRect().width + gap) / (col + gap)); };
    const startDrag = (g, e, doW) => {
      if (e.button !== 0) return; e.preventDefault(); try { g.setPointerCapture(e.pointerId); } catch (x) { /* pointer already released */ }
      const el = g.closest('.rd-w'), id = g.dataset.id, { gap, col } = colInfo(), r = el.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, rtl = document.dir === 'rtl', minW = MIN_SP(wOf(id));
      let sp = Math.max(minW, Math.min(12, spanNow(el))), h = Number(el.dataset.h) || 0;
      el.classList.add('resizing', doW ? 'rs-both' : 'rs-h'); dh.classList.add('rd-resizing', doW ? 'rd-rs-both' : 'rd-rs-h');
      if (doW) applyW(el, sp); label(el, descr(el));
      const mv = ev => {
        if (doW) { const dx = (ev.clientX - x0) * (rtl ? -1 : 1), n = Math.max(minW, Math.min(12, Math.round((r.width + dx + gap) / (col + gap)))); if (n !== sp) { sp = n; applyW(el, sp); } }
        const dy = ev.clientY - y0;
        if (h || Math.abs(dy) > 4) { const n = Math.max(MIN_H(id), Math.min(MAX_H, snapH(r.height + dy))); if (n !== h) { h = n; applyH(el, h); } }
        label(el, descr(el));
      };
      const up = () => { g.removeEventListener('pointermove', mv); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up);
        el.classList.remove('resizing', 'rs-both', 'rs-h'); dh.classList.remove('rd-resizing', 'rd-rs-both', 'rd-rs-h');
        saveSize(id, doW ? sp : null, h || undefined); UI.toast(`${wOf(id).title}: ${descr(el)}.`); };
      g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
    };
    const keyResize = (g, e, allowW) => {
      const el = g.closest('.rd-w'), id = g.dataset.id;
      if (allowW && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault(); const grow = (e.key === 'ArrowRight') !== (document.dir === 'rtl'), cur = spanNow(el), n = Math.max(MIN_SP(wOf(id)), Math.min(12, cur + (grow ? 1 : -1)));
        if (n !== cur) { applyW(el, n); saveSize(id, n); }
      } else if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault(); const cur = Number(el.dataset.h) || snapH(el.getBoundingClientRect().height), n = Math.max(MIN_H(id), Math.min(MAX_H, cur + (e.key === 'ArrowDown' ? 20 : -20)));
        applyH(el, n); saveSize(id, null, n);
      } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); applyH(el, 0); saveSize(id, null, 0); UI.toast(`${wOf(id).title}: height fits the content.`); }
      else return;
      g.setAttribute('aria-label', `Resize ${wOf(id).title}. Now ${descr(el)}.`);
    };
    dh.querySelectorAll('.rd-size').forEach(g => { g.addEventListener('pointerdown', e => startDrag(g, e, true)); g.addEventListener('keydown', e => keyResize(g, e, true)); });
    dh.querySelectorAll('.rd-hsize').forEach(g => {
      g.addEventListener('pointerdown', e => startDrag(g, e, false)); g.addEventListener('keydown', e => keyResize(g, e, false));
      g.addEventListener('dblclick', () => { const el = g.closest('.rd-w'); applyH(el, 0); saveSize(g.dataset.id, null, 0); UI.toast(`${wOf(g.dataset.id).title}: height fits the content.`); });
    });
  }

  window.RoleDash = { html, bind, current, viewsFor, VIEWS };
})();
