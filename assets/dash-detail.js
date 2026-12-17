/* Detail screens behind the Home dashboard: dashboard.html?view=<name>.
 * Every card, tile and link on Home opens one of these. Demo figures match the Home dashboard
 * (HomeDash.D) until the Front Office, Clinical, Finance and Supply modules are connected.
 * Approvals and new registrations are kept in this browser, so actions show their effect on Home. */
document.addEventListener('DOMContentLoaded', () => {
  const { $, $$, icon, esc } = UI;
  const Q = new URLSearchParams(location.search);
  const view = Q.get('view') || 'flow';
  const D = HomeDash.D;
  const link = (v, q) => UI.R('dashboard.html?view=' + v + (q ? '&' + q : ''));

  /* ---------- deterministic demo records ---------- */
  let seedN = 7;
  const rnd = () => ((seedN = (seedN * 16807) % 2147483647) / 2147483647);
  const pick = a => a[Math.floor(rnd() * a.length)];
  const FIRST = ['Ahmad', 'Fatima', 'Yousef', 'Mariam', 'Khalid', 'Noura', 'Hassan', 'Aisha', 'Omar', 'Layla', 'Faisal', 'Sara', 'Abdullah', 'Huda', 'Bader', 'Reem', 'Saad', 'Dana', 'Jassim', 'Hessa'];
  const LAST = ['Al-Mutairi', 'Al-Enezi', 'Al-Rashidi', 'Al-Ajmi', 'Al-Kandari', 'Al-Shammari', 'Al-Hajri', 'Al-Azmi', 'Al-Otaibi', 'Al-Fadhli', 'Hussain', 'Karam'];
  const DOCS = ['Dr. Khalid Al-Rashidi', 'Dr. Noura Al-Enezi', 'Dr. Ahmed Fathy', 'Dr. Priya Nair', 'Dr. Omar Haddad', 'Dr. Lina Saeed'];
  const SPECS = D.appts.rows.map(r => r[0]);
  const name = () => pick(FIRST) + ' ' + pick(LAST);
  const mrn = () => 'MRN-' + (100000 + Math.floor(rnd() * 899999));
  const hhmm = (h, m) => String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  const tm = () => hhmm(7 + Math.floor(rnd() * 13), Math.floor(rnd() * 12) * 5);

  /* ---------- shared UI pieces ---------- */
  const badge = (t, tone) => `<span class="dv-badge ${tone}">${esc(t)}</span>`;
  const kpis = list => `<div class="dv-kpis">${list.map(([t, v, s, tone]) => `<div class="card dv-kpi"><span>${esc(t)}</span><b class="${tone || ''}">${esc(v)}</b>${s ? `<small>${esc(s)}</small>` : ''}</div>`).join('')}</div>`;
  const tabs = (id, list, on) => `<div class="dv-tabs" role="tablist" id="${id}">${list.map(([k, t, n]) => `<button type="button" role="tab" data-k="${esc(k)}" aria-selected="${k === on}">${esc(t)}${n != null ? `<span>${n}</span>` : ''}</button>`).join('')}</div>`;
  const search = (id, ph) => `<div class="search dv-search">${icon('search')}<input class="input" id="${id}" placeholder="${esc(ph)}" aria-label="${esc(ph)}"></div>`;
  const table = (cols, rows, opt) => `<div class="card dv-tbl"><div class="table-wrap"><table class="tbl"><thead><tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead>
    <tbody>${rows.length ? rows.map(r => `<tr${r.attrs ? ' ' + r.attrs : ''}>${r.cells.map(c => `<td>${c}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${cols.length}" class="dv-empty">${esc((opt && opt.empty) || 'Nothing to show.')}</td></tr>`}</tbody></table></div></div>`;
  /* Tabs + search over a row list; rows carry .k (tab key) and .q (search text). */
  function filterable(host, rowsAll, cols, opt) {
    let tab = opt.tab || 'all', q = '';
    const draw = () => {
      const rows = rowsAll.filter(r => (tab === 'all' || r.k === tab) && (!q || r.q.toLowerCase().includes(q)));
      $(host).innerHTML = table(cols, rows, { empty: q ? `No record matches "${q}".` : 'Nothing in this list.' });
      if (opt.after) opt.after();
    };
    if (opt.tabsId) $$('#' + opt.tabsId + ' button').forEach(b => b.addEventListener('click', () => { tab = b.dataset.k; $$('#' + opt.tabsId + ' button').forEach(x => x.setAttribute('aria-selected', String(x === b))); draw(); }));
    if (opt.searchId) $('#' + opt.searchId).addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); draw(); });
    draw();
  }

  /* ---------- views ---------- */
  const V = {};

  V.flow = () => {
    const st = ['Registered', 'Waiting', 'With doctor', 'Completed'];
    const rows = Array.from({ length: 28 }, (_, i) => { const s = st[i % 4], sp = pick(SPECS), n = name(), m = mrn();
      return { k: s, q: n + ' ' + m + ' ' + sp, cells: ['T-' + (101 + i), esc(n), `<span class="mono">${m}</span>`, esc(sp), esc(pick(DOCS)), tm(), badge(s, s === 'Completed' ? 'ok' : s === 'Waiting' ? 'warn' : s === 'With doctor' ? 'info' : 'mute')] }; });
    const on = st.includes(Q.get('status')) ? Q.get('status') : 'all';
    return { title: 'Patient flow today', sub: 'Every patient visit today, from registration to completion.',
      body: kpis(D.flow.steps.map(([t, v]) => [t, v])) + `<div class="dv-bar">${tabs('ft', [['all', 'All']].concat(st.map((s, i) => [s, s, D.flow.steps[i][1]])), on)}<span class="grow"></span>${search('fq', 'Search patient, MRN or department')}</div><div id="fl"></div>`,
      init: () => filterable('#fl', rows, ['Token', 'Patient', 'MRN', 'Department', 'Doctor', 'Arrived', 'Status'], { tab: on, tabsId: 'ft', searchId: 'fq' }) };
  };

  V.admissions = () => {
    const wards = D.beds.wards.map(w => w[0]);
    const rows = Array.from({ length: 22 }, (_, i) => { const k = i % 3 === 2 ? 'Discharge' : 'Admission', n = name(), w = pick(wards);
      return { k, q: n + ' ' + w, cells: [esc(n), `<span class="mono">${mrn()}</span>`, esc(w), w.slice(0, 1) + '-' + (100 + Math.floor(rnd() * 40)), esc(pick(DOCS)), tm(), badge(k, k === 'Admission' ? 'info' : 'ok')] }; });
    return { title: 'Admissions and discharges', sub: 'Patients admitted and discharged today.',
      body: kpis([['Admissions', '68'], ['Discharges', '56'], ['Pending discharge', '9', 'Discharge order written'], ['Transfers', '4', 'Between wards']]) +
        `<div class="dv-bar">${tabs('at', [['all', 'All', 124], ['Admission', 'Admissions', 68], ['Discharge', 'Discharges', 56]], 'all')}<span class="grow"></span>${search('aq', 'Search patient or ward')}</div><div id="al"></div>`,
      init: () => filterable('#al', rows, ['Patient', 'MRN', 'Ward', 'Bed', 'Doctor', 'Time', 'Type'], { tabsId: 'at', searchId: 'aq' }) };
  };

  V.beds = () => {
    const wards = D.beds.wards; const on = wards.some(w => w[0] === Q.get('ward')) ? Q.get('ward') : 'all';
    const board = w => { const [n, used, tot] = w; let html = '';
      for (let i = 0; i < tot; i++) { const s = i < used ? 'occ' : i < used + Math.ceil((tot - used) / 3) ? 'res' : i === tot - 1 ? 'cln' : 'avl';
        html += `<span class="dv-bed ${s}" title="${esc(n)} ${n.slice(0, 1)}-${101 + i}: ${s === 'occ' ? 'occupied' : s === 'res' ? 'reserved' : s === 'cln' ? 'being cleaned' : 'available'}">${n.slice(0, 1)}${101 + i}</span>`; }
      return `<div class="card dv-ward" data-w="${esc(n)}"><div class="dv-ward-h"><h3>${esc(n)}</h3><span>${used}/${tot} occupied · ${Math.round(used * 100 / tot)}%</span>${used / tot >= 0.9 ? badge('Above 90%', 'err') : ''}</div><div class="dv-beds">${html}</div></div>`; };
    return { title: 'Bed board', sub: `${D.beds.used} of ${D.beds.total} beds occupied (${D.beds.pct}%).`,
      body: kpis([['Occupied', String(D.beds.used)], ['Available', '52'], ['Reserved', '10'], ['Being cleaned', '8']]) +
        `<div class="dv-bar">${tabs('bt', [['all', 'All wards']].concat(wards.map(w => [w[0], w[0], w[1] + '/' + w[2]])), on)}<span class="grow"></span>
        <ul class="dc-leg"><li><i class="dv-l occ"></i>Occupied</li><li><i class="dv-l res"></i>Reserved</li><li><i class="dv-l cln"></i>Being cleaned</li><li><i class="dv-l avl"></i>Available</li></ul></div>
        <div id="bw">${wards.map(board).join('')}</div>`,
      init: () => { const show = k => $$('#bw .dv-ward').forEach(c => { c.hidden = k !== 'all' && c.dataset.w !== k; });
        $$('#bt button').forEach(b => b.addEventListener('click', () => { $$('#bt button').forEach(x => x.setAttribute('aria-selected', String(x === b))); show(b.dataset.k); })); show(on); } };
  };

  V.waiting = () => {
    const depts = ['Emergency', 'Outpatient', 'Laboratory', 'Radiology'], tgt = { Emergency: 30, Outpatient: 30, Laboratory: 120, Radiology: 180 };
    const rows = Array.from({ length: 20 }, (_, i) => { const d = depts[i % 4], w = Math.round(tgt[d] * (0.4 + rnd() * 1.1)), n = name();
      return { k: d, q: n + ' ' + d, cells: ['T-' + (201 + i), esc(n), esc(d), d === 'Emergency' ? badge(pick(['Triage 2', 'Triage 3', 'Triage 4']), 'mute') : '—', w + ' min', w > tgt[d] ? badge('Over target', 'err') : badge('Within target', 'ok')] }; });
    const on = depts.includes(Q.get('dept')) ? Q.get('dept') : 'all';
    return { title: 'Waiting and turnaround', sub: 'Patients waiting now, against each service target.',
      body: kpis([['Avg. waiting time', '24 min', '−8% vs last week'], ['Emergency wait', '46 min', 'Target ≤ 30 min', 'bad'], ['Outpatient wait', '18 min', 'Target ≤ 30 min'], ['Lab turnaround', '1.2 hrs', 'Target ≤ 2 hrs'], ['Radiology turnaround', '2.1 hrs', 'Target ≤ 3 hrs']]) +
        `<div class="dv-bar">${tabs('wt', [['all', 'All']].concat(depts.map(d => [d, d])), on)}<span class="grow"></span>${search('wq', 'Search patient')}</div><div id="wl"></div>`,
      init: () => filterable('#wl', rows, ['Token', 'Patient', 'Service', 'Triage', 'Waiting', 'Target'], { tab: on, tabsId: 'wt', searchId: 'wq' }) };
  };

  V.revenue = () => {
    const R = D.rev, k = v => (v * 1000).toLocaleString('en-US');
    const daily = R.days.map((d, i) => ({ k: 'all', q: d, cells: [d, k(R.cash[i]), k(R.ins[i]), `<b>${k(R.cash[i] + R.ins[i])}</b>`] }));
    const ins = ['Gulf Insurance', 'Warba Insurance', 'Kuwait Insurance', 'Allianz Care', 'Bupa Arabia'];
    const claims = Array.from({ length: 18 }, (_, i) => { const s = i % 9 === 4 ? 'Rejected' : i % 4 === 1 ? 'Pending' : 'Approved', n = name(), c = 'CLM-' + (5400 + i);
      return { k: s, q: c + ' ' + n + ' ' + s, cells: [`<span class="mono">${c}</span>`, esc(n), esc(pick(ins)), (100 + Math.floor(rnd() * 1900)).toLocaleString('en-US') + '.000', tm(), badge(s, s === 'Approved' ? 'ok' : s === 'Rejected' ? 'err' : 'warn')] }; });
    const claimsTab = Q.get('tab') === 'claims';
    return { title: 'Revenue and claims', sub: 'Last 7 days, in KWD. Cash and insurance revenue, and insurance claims.',
      body: kpis([['Revenue today', '48,750', '+7% vs last week'], ['Billed (7 days)', '278,000'], ['Collected (7 days)', '270,000'], ['Claims approved', '96%'], ['Claims rejected', '4%', '', 'bad']]) +
        `<div class="dv-bar">${tabs('rt', [['daily', 'Daily revenue'], ['claims', 'Insurance claims', claims.length]], claimsTab ? 'claims' : 'daily')}<span class="grow"></span><span id="rqw" ${claimsTab ? '' : 'hidden'}>${search('rq', 'Search claim or patient')}</span></div><div id="rl"></div>`,
      init: () => {
        let cur = claimsTab ? 'claims' : 'daily';
        const draw = () => { $('#rqw').hidden = cur !== 'claims';
          if (cur === 'daily') $('#rl').innerHTML = table(['Day', 'Cash', 'Insurance', 'Total'], daily);
          else filterable('#rl', claims, ['Claim', 'Patient', 'Insurer', 'Amount (KWD)', 'Submitted', 'Status'], { searchId: null }); };
        $$('#rt button').forEach(b => b.addEventListener('click', () => { cur = b.dataset.k; $$('#rt button').forEach(x => x.setAttribute('aria-selected', String(x === b))); draw(); }));
        $('#rq').addEventListener('input', e => { const q = e.target.value.trim().toLowerCase(); $('#rl').innerHTML = table(['Claim', 'Patient', 'Insurer', 'Amount (KWD)', 'Submitted', 'Status'], claims.filter(r => r.q.toLowerCase().includes(q)), { empty: `No claim matches "${q}".` }); });
        draw(); } };
  };

  V.staff = () => {
    const rows = [['Emergency', 38, 72, 30, 'Day + night'], ['Internal Medicine', 26, 58, 22, 'Day + night'], ['Surgery', 30, 54, 26, 'Day + night'], ['Cardiology', 18, 30, 14, 'Day'], ['Orthopaedics', 14, 24, 12, 'Day'], ['Paediatrics', 16, 34, 12, 'Day + night'], ['ICU', 12, 46, 10, 'Day + night'], ['Laboratory', 6, 0, 38, 'Day + night'], ['Radiology', 8, 0, 24, 'Day'], ['Pharmacy', 0, 0, 20, 'Day + night'], ['Administration', 18, 30, 0, 'Day']]
      .map(([d, a, b, c, s]) => ({ k: 'all', q: d, cells: [esc(d), a, b, c, `<b>${a + b + c}</b>`, esc(s)] }));
    return { title: 'Staff on duty', sub: 'Staff signed in for today’s shifts, by department.',
      body: kpis([['Staff on duty', '742', '+1% vs last week'], ['Doctors', '186'], ['Nurses', '348'], ['Allied and support', '208']]) + `<div class="dv-bar"><span class="grow"></span>${search('sq', 'Search department')}</div><div id="sl"></div>`,
      init: () => filterable('#sl', rows, ['Department', 'Doctors', 'Nurses', 'Allied and support', 'Total', 'Shift'], { searchId: 'sq' }) };
  };

  V.appointments = (sched) => {
    const st = ['Booked', 'Checked in', 'Completed', 'No-show'];
    const rows = Array.from({ length: 36 }, (_, i) => { const sp = SPECS[i % SPECS.length], s = i % 19 === 7 ? 'No-show' : st[i % 3], n = name();
      return { k: sp, t: hhmm(8 + Math.floor(i / 4), (i % 4) * 15), q: n + ' ' + sp, s, n, sp };
    }).sort((a, b) => (a.t < b.t ? -1 : 1)).map(r => ({ k: r.k, q: r.q, cells: [r.t, esc(r.n), `<span class="mono">${mrn()}</span>`, esc(r.sp), esc(pick(DOCS)), badge(r.s, r.s === 'Completed' ? 'ok' : r.s === 'No-show' ? 'err' : r.s === 'Checked in' ? 'info' : 'mute')] }));
    const on = SPECS.includes(Q.get('spec')) ? Q.get('spec') : 'all';
    return { title: sched ? "Today's schedule" : 'Appointments today', sub: 'Clinic appointments for today, in time order.',
      body: kpis([['Total', String(D.appts.total)], ['Checked in', '138'], ['Completed', '214'], ['No-show rate', D.appts.noShow]]) +
        `<div class="dv-bar">${tabs('pt', [['all', 'All', D.appts.total]].concat(D.appts.rows.map(([n, v]) => [n, n, v])), on)}<span class="grow"></span>${search('pq', 'Search patient')}</div><div id="pl"></div>`,
      init: () => filterable('#pl', rows, ['Time', 'Patient', 'MRN', 'Clinic', 'Doctor', 'Status'], { tab: on, tabsId: 'pt', searchId: 'pq' }) };
  };
  V.schedule = () => V.appointments(true);
  V.calendar = () => ({ title: 'Calendar', sub: 'Your schedule by day, week or month, based on your role.',
    body: '<section class="card hc hc-full" id="calHost" aria-label="Calendar"></section>',
    init: () => HomeCal.mount($('#calHost'), { full: true, date: Q.get('date'), view: Q.get('cv'), scope: Q.get('scope'), ev: Q.get('ev') }) });

  V.approvals = () => {
    const focus = Q.get('id');
    const draw = () => { const st = HomeDash.decState(), list = D.approvals;
      const open = list.filter(a => !st[a.id]).length;
      $('#apN').textContent = open ? `${open} waiting for your decision` : 'Nothing waiting for your decision';
      $('#apl').innerHTML = list.map(a => { const done = st[a.id];
        return `<div class="card dv-ap ${a.id === focus ? 'focus' : ''} ${done ? 'done' : ''}" id="ap-${esc(a.id)}">
          <i class="dd-ic ${a.tone}">${icon(a.icon)}</i>
          <div class="dv-ap-t"><b>${esc(a.title)}</b><span>${esc(a.detail)}</span><small>${esc(a.by)} · ${esc(a.ago)}</small></div>
          ${a.amount ? `<span class="dv-ap-amt">${esc(a.amount)}</span>` : '<span></span>'}
          <div class="dv-ap-act">${done ? `${badge(done, done === 'Approved' ? 'ok' : 'err')}<button class="btn sm ghost" data-undo="${esc(a.id)}">Undo</button>`
            : `<button class="btn sm" data-rej="${esc(a.id)}">Reject</button><button class="btn sm primary" data-ok="${esc(a.id)}">Approve</button>`}</div></div>`; }).join('');
      const set = (id, v) => { const s = HomeDash.decState(); if (v) s[id] = v; else delete s[id]; localStorage.setItem(HomeDash.DEC_KEY, JSON.stringify(s)); draw(); };
      $$('[data-ok]').forEach(b => b.addEventListener('click', () => { set(b.dataset.ok, 'Approved'); UI.toast(b.dataset.ok + ' approved.'); }));
      $$('[data-rej]').forEach(b => b.addEventListener('click', () => { set(b.dataset.rej, 'Rejected'); UI.toast(b.dataset.rej + ' rejected.'); }));
      $$('[data-undo]').forEach(b => b.addEventListener('click', () => set(b.dataset.undo, null)));
    };
    return { title: 'Approvals', sub: 'Requests that need your decision. Your decision also updates Home.',
      body: `<div class="dv-bar"><b id="apN"></b><span class="grow"></span></div><div id="apl" class="dv-aps"></div>`,
      init: () => { draw();
        const f = focus && document.getElementById('ap-' + focus); if (f) f.scrollIntoView({ block: 'center' }); } };
  };

  V.insights = () => {
    const list = [
      ['err', 'ICU near capacity (88%)', 'ICU has 42 of 48 beds occupied (88%) and 3 admissions are expected from Emergency. Above 90% the hospital may need to divert critical cases.', 'Open ICU bed board', 'beds', 'ward=ICU'],
      ['err', 'Emergency wait > 30 min', 'The average Emergency wait is 46 minutes against a 30-minute target, driven by Triage 3 and 4 patients since 6pm.', 'See who is waiting', 'waiting', 'dept=Emergency'],
      ['warn', '3 medicines low stock', 'Paracetamol 500 mg, amoxicillin 500 mg and normal saline 1 L are below their minimum level in the main pharmacy.', 'Open pharmacy stock', 'services', 's=pharmacy'],
      ['info', 'Radiology backlog', '48 studies are pending reporting. The average turnaround is 2.1 hours against a 3-hour target.', 'Open radiology worklist', 'services', 's=radiology'],
    ];
    return { title: 'Orbit Insights', sub: 'What needs attention now, and where to act on it.',
      body: `<div class="dv-ins">${list.map(([k, t, d, a, v, q]) => `<div class="card dv-in ${k}"><i class="di-ic ${k}">${icon(k === 'info' ? 'info' : 'triangle-alert')}</i><div><b>${esc(t)}</b><p>${esc(d)}</p><a class="btn sm" href="${link(v, q)}">${esc(a)} ${icon('arrow-right', 'flip-rtl')}</a></div></div>`).join('')}</div>`,
      init: () => {} };
  };

  V.departments = () => {
    const all = D.depts.concat([['Cardiology', 64, '22 min', '82%', 'On track', 'ok'], ['Orthopaedics', 52, '26 min', '76%', 'On track', 'ok'], ['Paediatrics', 71, '19 min', '68%', 'On track', 'ok'], ['ENT', 38, '15 min', '—', 'On track', 'ok'], ['Dermatology', 33, '14 min', '—', 'On track', 'ok'], ['ICU', 42, '—', '88%', 'Watch', 'warn']]);
    const focus = Q.get('d');
    const rows = all.map(([n, p, w, o, s, k]) => ({ k: 'all', q: n, attrs: n === focus ? 'class="dv-hl"' : '', cells: [`<b>${esc(n)}</b>`, p, w, o, `<span class="dt-st"><i class="dot-${k}"></i>${esc(s)}</span>`, `<a class="dc-link" href="${link('flow')}">Patients ${icon('arrow-right', 'flip-rtl')}</a>`] }));
    return { title: 'Departments today', sub: 'Patients, waiting time and bed occupancy for each department.',
      body: `<div class="dv-bar"><span class="grow"></span>${search('dq', 'Search department')}</div><div id="dl"></div>`,
      init: () => filterable('#dl', rows, ['Department', 'Patients', 'Avg wait', 'Occupancy', 'Status', ''], { searchId: 'dq' }) };
  };

  V.services = () => {
    const S = {
      lab: ['Laboratory', [['Pending tests', '24'], ['Urgent', '6', '', 'bad'], ['Avg. turnaround', '1.2 hrs', 'Target ≤ 2 hrs']], ['Order', 'Patient', 'Test', 'Priority', 'Ordered', 'Status'],
        () => Array.from({ length: 24 }, (_, i) => ['LAB-' + (7700 + i), esc(name()), pick(['CBC', 'Lipid profile', 'HbA1c', 'Liver function', 'Renal function', 'Troponin']), i % 4 === 0 ? badge('Urgent', 'err') : badge('Routine', 'mute'), tm(), badge(pick(['Sample awaited', 'In analysis', 'To verify']), 'warn')])],
      radiology: ['Radiology', [['Pending studies', '48'], ['To report', '31'], ['Avg. turnaround', '2.1 hrs', 'Target ≤ 3 hrs']], ['Study', 'Patient', 'Modality', 'Priority', 'Ordered', 'Status'],
        () => Array.from({ length: 20 }, (_, i) => ['RAD-' + (3300 + i), esc(name()), pick(['X-ray chest', 'CT head', 'MRI knee', 'Ultrasound abdomen', 'CT chest']), i % 5 === 0 ? badge('Urgent', 'err') : badge('Routine', 'mute'), tm(), badge(pick(['Scheduled', 'Acquired', 'To report']), 'warn')])],
      pharmacy: ['Pharmacy', [['Items below minimum', '3', '', 'bad'], ['Prescriptions to dispense', '57'], ['Dispensed today', '412']], ['Item', 'In stock', 'Minimum level', 'Store', 'Status', ''],
        () => [['Paracetamol 500 mg tablets', 180, 500], ['Amoxicillin 500 mg capsules', 95, 300], ['Normal saline 1 L', 40, 120], ['Omeprazole 20 mg capsules', 620, 300], ['Insulin glargine pen', 75, 50]]
          .map(([n, s, m]) => [esc(n), s, m, 'Main pharmacy', s < m ? badge('Below minimum', 'err') : badge('In stock', 'ok'), s < m ? `<a class="dc-link" href="${link('approvals', 'id=PO-679')}">Purchase order ${icon('arrow-right', 'flip-rtl')}</a>` : ''])],
      preauth: ['Pre-authorizations', [['Awaiting payer', '9'], ['Approved today', '14'], ['Rejected', '2', '', 'bad']], ['Request', 'Patient', 'Payer', 'Service', 'Sent', 'Status'],
        () => Array.from({ length: 14 }, (_, i) => ['PA-' + (5100 + i), esc(name()), pick(['GIG Kuwait', 'Warba Insurance', 'NLGIC', 'KIC']), pick(['MRI knee', 'CT chest', 'Admission (3 days)', 'Physiotherapy x10', 'Endoscopy']), tm(), i < 9 ? badge('Awaiting payer', 'warn') : i < 12 ? badge('Approved', 'ok') : badge('Rejected', 'err')])],
      inventory: ['Inventory', [['Items below minimum', '12', '', 'bad'], ['Open purchase orders', '7'], ['Stores', '4']], ['Item', 'Store', 'In stock', 'Minimum level', 'Status', ''],
        () => ['Surgical gloves (M)', 'Syringes 5 ml', 'IV cannula 20G', 'Gauze swabs', 'Face masks', 'Alcohol swabs', 'Urine containers', 'ECG electrodes', 'Suture 3-0', 'Blood bags', 'Bandage 10 cm', 'Exam gloves (L)']
          .map(n => { const m = 200 + Math.floor(rnd() * 400), s = Math.floor(m * (0.2 + rnd() * 0.7)); return [esc(n), pick(['Main store', 'Ward store', 'ER store']), s, m, badge('Below minimum', 'err'), `<a class="dc-link" href="${link('approvals', 'id=PO-682')}">Purchase order ${icon('arrow-right', 'flip-rtl')}</a>`]; })],
    };
    const on = S[Q.get('s')] ? Q.get('s') : 'lab';
    return { title: 'Key services', sub: 'Worklists for the hospital’s key services.',
      body: `<div class="dv-bar">${tabs('vt', Object.keys(S).map(k => [k, S[k][0]]), on)}</div><div id="vk"></div><div id="vl"></div>`,
      init: () => { const draw = k => { const [, kp, cols, rows] = S[k]; $('#vk').innerHTML = kpis(kp); $('#vl').innerHTML = table(cols, rows().map(c => ({ cells: c }))); history.replaceState(null, '', link('services', 's=' + k)); };
        $$('#vt button').forEach(b => b.addEventListener('click', () => { $$('#vt button').forEach(x => x.setAttribute('aria-selected', String(x === b))); draw(b.dataset.k); })); draw(on); } };
  };

  /* Patients: demo list plus registrations made on this device. */
  const PKEY = 'orbit.dash.patients';
  const myPatients = () => { try { return JSON.parse(localStorage.getItem(PKEY)) || []; } catch (e) { return []; } };
  const basePatients = (() => Array.from({ length: 30 }, () => ({ name: name(), mrn: mrn(), civil: String(2800000000 + Math.floor(rnd() * 99999999)) + Math.floor(rnd() * 9), mobile: '+965 ' + (50000000 + Math.floor(rnd() * 49999999)), dob: (1950 + Math.floor(rnd() * 70)) + '-0' + (1 + Math.floor(rnd() * 9)) + '-1' + Math.floor(rnd() * 9), gender: rnd() > .5 ? 'Male' : 'Female', last: pick(SPECS) })))();

  V.patients = () => {
    const all = () => myPatients().concat(basePatients);
    const rows = list => list.map(p => ({ q: [p.name, p.mrn, p.civil, p.mobile].join(' '), cells: [`<b>${esc(p.name)}</b>${p.isNew ? ' ' + badge('New', 'info') : ''}`, `<span class="mono">${esc(p.mrn)}</span>`, esc(p.civil), esc(p.mobile), esc(p.dob), esc(p.gender), esc(p.last || '—')] }));
    return { title: 'Find a patient', sub: 'Search by name, MRN, civil ID or mobile number.',
      body: `<div class="dv-bar">${search('xq', 'Name, MRN, civil ID or mobile')}<span class="grow"></span><a class="btn primary sm" href="${link('registration')}">${icon('user-plus')} New registration</a></div><div id="xl"></div>`,
      init: () => { const pre = Q.get('q') || ''; $('#xq').value = pre; const list = rows(all());
        const draw = q => { q = q.trim().toLowerCase(); const r = list.filter(x => !q || x.q.toLowerCase().includes(q));
          $('#xl').innerHTML = table(['Patient', 'MRN', 'Civil ID', 'Mobile', 'Date of birth', 'Gender', 'Last visit'], r, { empty: `No patient matches "${q}". Check the spelling, or register a new patient.` }); };
        $('#xq').addEventListener('input', e => draw(e.target.value)); draw(pre); $('#xq').focus(); } };
  };

  V.registration = () => ({
    title: 'New registration', sub: 'Register a patient and open today’s visit. Fields marked * are required.',
    body: `<form class="card dv-form" id="rg" novalidate>
      <h3>Patient details</h3>
      <div class="dv-grid">
        <div class="field"><label for="rgN">Full name<span class="req">*</span></label><input class="input" id="rgN" autocomplete="off"></div>
        <div class="field"><label for="rgC">Civil ID<span class="req">*</span></label><input class="input" id="rgC" inputmode="numeric" maxlength="12" placeholder="12 digits"></div>
        <div class="field"><label for="rgD">Date of birth<span class="req">*</span></label><input class="input" id="rgD" type="date"></div>
        <div class="field"><label for="rgG">Gender<span class="req">*</span></label><select class="input" id="rgG"><option value="">Select</option><option>Male</option><option>Female</option></select></div>
        <div class="field"><label for="rgM">Mobile<span class="req">*</span></label><input class="input" id="rgM" inputmode="tel" placeholder="+965 5XXX XXXX"></div>
        <div class="field"><label for="rgNa">Nationality</label><select class="input" id="rgNa"><option>Kuwaiti</option><option>Other GCC</option><option>Non-GCC</option></select></div>
      </div>
      <h3>Today’s visit</h3>
      <div class="dv-grid">
        <div class="field"><label for="rgT">Visit type<span class="req">*</span></label><select class="input" id="rgT"><option value="">Select</option><option>Outpatient</option><option>Emergency</option><option>Day care</option></select></div>
        <div class="field"><label for="rgS">Department<span class="req">*</span></label><select class="input" id="rgS"><option value="">Select</option>${SPECS.map(s => `<option>${esc(s)}</option>`).join('')}</select></div>
        <div class="field"><label for="rgDr">Doctor</label><select class="input" id="rgDr"><option value="">Any available doctor</option>${DOCS.map(d => `<option>${esc(d)}</option>`).join('')}</select></div>
        <div class="field"><label for="rgP">Payer</label><select class="input" id="rgP"><option>Cash</option><option>Insurance</option><option>Government</option></select></div>
      </div>
      <div class="callout err hidden" id="rgErr" role="alert">${icon('circle-alert')}<span>Fill in the required fields marked *. Civil ID must be 12 digits.</span></div>
      <div class="dv-form-f"><a class="btn" href="${UI.R('home.html')}">Cancel</a><button class="btn primary" type="submit">${icon('check')} Register patient</button></div>
    </form>`,
    init: () => $('#rg').addEventListener('submit', e => {
      e.preventDefault();
      const v = id => $('#' + id).value.trim(), req = ['rgN', 'rgC', 'rgD', 'rgG', 'rgM', 'rgT', 'rgS'];
      req.forEach(id => $('#' + id).classList.toggle('bad', !v(id)));
      const civilOk = /^\d{12}$/.test(v('rgC')); $('#rgC').classList.toggle('bad', !civilOk);
      if (req.some(id => !v(id)) || !civilOk) { $('#rgErr').classList.remove('hidden'); return; }
      const p = { name: v('rgN'), mrn: 'MRN-' + (900000 + Math.floor(Math.random() * 99999)), civil: v('rgC'), mobile: v('rgM'), dob: v('rgD'), gender: v('rgG'), last: v('rgS'), isNew: true };
      localStorage.setItem(PKEY, JSON.stringify([p].concat(myPatients())));
      UI.toast(`${p.name} registered. ${p.mrn}, ${v('rgT')} visit in ${v('rgS')}.`);
      setTimeout(() => { location.href = link('patients', 'q=' + encodeURIComponent(p.mrn)); }, 700);
    }),
  });

  const SK = { flow: 'flow', admissions: 'admissions', beds: 'beds', waiting: 'tat', revenue: 'revenue', staff: 'staff', appointments: 'appts', schedule: 'appts', approvals: 'decisions', insights: 'insights', departments: 'depts', services: 'services' };
  const srcTxt = SK[view] ? HomeDash.SRC[SK[view]] : (view === 'patients' || view === 'registration') ? 'Patient registration, MRN generation and duplicate check.' : '';
  const make = V[view] || V.flow;
  const def = make();
  document.title = def.title + ' · Tibbi Orbit';
  if (!UI.page({ active: 'home.html', title: def.title, body: '' })) return;
  const h1 = $('h1'); const ph = h1 && h1.closest('.page-head'); if (ph) ph.remove();
  $('#page').innerHTML = `<div class="dv">
    <a class="dv-back" href="${UI.R('home.html')}">${icon('arrow-left', 'flip-rtl')} Back to Home</a>
    <div class="dv-head"><div><h1>${esc(def.title)}</h1><p>${esc(def.sub)}</p></div></div>
    ${def.body}</div>`;
  def.init();
});
