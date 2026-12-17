/* Home operations dashboard, laid out as the client's reference mockup (Dec 2026).
 * Rows: welcome banner + actions · six KPI cards · Patient flow + Bed occupancy ·
 * Revenue and claims + Appointments + Waiting and turnaround ·
 * Needs your decision + Orbit Insights + Departments today + Key services at a glance.
 * Headline figures follow the hospital's live activity (live.js); the charts show the day's pattern.
 * Colours come from the existing Tibbi Orbit brand tokens (home-dash.css). */
(function () {
  const { icon, esc } = UI;
  const nf = n => Number(n).toLocaleString('en-US');
  const lv = (k, v) => (window.Live && Live.fmt(k)) || v;   // live figure when the hospital is running, else the reference value

  /* ---------- tiny SVG chart helpers (viewBox 0..100, stretched to the box) ---------- */
  const X = (i, n) => (n === 1 ? 50 : (i * 100) / (n - 1));
  const Y = (v, max) => 100 - (v * 100) / max;
  function smooth(pts) {               // Catmull-Rom to cubic Bézier
    if (pts.length < 2) return '';
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${c1[0].toFixed(2)},${c1[1].toFixed(2)} ${c2[0].toFixed(2)},${c2[1].toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`;
    }
    return d;
  }
  const ptsOf = (vals, max) => vals.map((v, i) => [X(i, vals.length), Y(v, max)]);
  const line = (vals, max, cls) => `<path class="${cls}" d="${smooth(ptsOf(vals, max))}" vector-effect="non-scaling-stroke"/>`;
  const area = (vals, max, cls) => `<path class="${cls}" d="${smooth(ptsOf(vals, max))} L100,100 L0,100 Z"/>`;
  const grid = n => Array.from({ length: n + 1 }, (_, i) => `<line class="dg-grid" x1="0" x2="100" y1="${(i * 100) / n}" y2="${(i * 100) / n}" vector-effect="non-scaling-stroke"/>`).join('');
  const spark = vals => { const mx = Math.max(...vals) * 1.15, mn = Math.min(...vals) * 0.85, sc = vals.map(v => v - mn);
    return `<svg class="dk-spark" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${area(sc, mx - mn, 'dk-sp-a')}${line(sc, mx - mn, 'dk-sp-l')}</svg>`; };

  /* ---------- demo figures (from the mockup) ---------- */
  const D = {
    kpis: [
      ['flow', 'Patients today', '682', 4, 'up', 'ok', 'On track', [40, 42, 41, 45, 44, 47, 46, 50, 52, 55]],
      ['admissions', 'Admissions and discharges', '124', 6, 'up', 'ok', 'On track', [30, 33, 31, 35, 34, 37, 36, 38, 41, 42]],
      ['beds', 'Bed occupancy', '87%', 2, 'up', 'warn', 'Watch', [70, 72, 71, 74, 76, 75, 78, 80, 82, 85]],
      ['waiting', 'Avg. waiting time', '24 min', 8, 'down', 'ok', 'On track', [36, 34, 35, 31, 32, 29, 30, 27, 26, 24]],
      ['revenue', 'Revenue today (KWD)', '48,750', 7, 'up', 'ok', 'On track', [40, 41, 43, 42, 45, 46, 45, 48, 50, 52]],
      ['staff', 'Staff on duty', '742', 1, 'up', 'ok', 'On track', [60, 61, 60, 62, 61, 63, 62, 63, 64, 64]],
    ],
    flow: {
      labels: ['6am', '9am', '12pm', '3pm', '6pm', '9pm'], at: [0, 3, 6, 9, 12, 15], n: 17, now: 14.6, max: 600,
      out: [300, 330, 340, 360, 400, 430, 445, 430, 410, 395, 380, 400, 430, 440, 455, 470, 480],
      er: [210, 225, 240, 250, 270, 290, 300, 295, 280, 265, 275, 295, 305, 300, 310, 320, 330],
      avg: [320, 335, 345, 370, 380, 395, 410, 420, 405, 390, 380, 395, 415, 425, 440, 450, 455],
      steps: [['Registered', '1,248', 'user'], ['Waiting', '212', 'hourglass'], ['With doctor', '624', 'stethoscope'], ['Completed', '1,182', 'check']],
    },
    beds: { pct: 87, used: 482, total: 552, wards: [['Medical', 120, 140, 'b1'], ['Surgical', 98, 120, 'b2'], ['Maternity', 62, 72, 'b3'], ['ICU', 42, 48, 'b4']] },
    rev: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], cash: [18, 22, 24, 27, 26, 25, 24], ins: [28, 33, 36, 40, 42, 40, 38], max: 100,
      foot: [['Billed', '278,000'], ['Collected', '270,000'], ['Claims approved', '96%'], ['Claims rejected', '4%']] },
    appts: { total: 452, noShow: '5%', rows: [['Cardiology', 120], ['Orthopaedics', 98], ['Paediatrics', 82], ['Internal Med.', 76], ['ENT', 62], ['Dermatology', 54]] },
    wait: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], er: [40, 44, 41, 46, 43, 39, 45, 47, 44, 46, 48, 45, 50, 46], max: 60, target: 30,
      tat: [['Outpatient wait', '18 min', '≤ 30', 60], ['Lab turnaround', '1.2 hrs', '≤ 2 hrs', 60], ['Radiology turnaround', '2.1 hrs', '≤ 3 hrs', 70]] },
    insights: [['ICU near capacity (88%)', 'err', 'beds', 'ward=ICU'], ['Emergency wait > 30 min', 'err', 'waiting', 'dept=Emergency'], ['3 medicines low stock', 'warn', 'services', 's=pharmacy']],
    depts: [['Emergency', 146, '32 min', '90%', 'Action', 'err'], ['Internal Medicine', 122, '20 min', '85%', 'On track', 'ok'], ['Surgery', 98, '18 min', '70%', 'On track', 'ok']],
    services: [['Laboratory', 'flask-conical', '24 pending', 'err', 'lab'], ['Radiology', 'scan-line', '48 pending', 'err', 'radiology'], ['Pharmacy', 'pill', 'Low stock', 'warn', 'pharmacy'], ['Pre-authorizations', 'shield-check', '9 awaiting', 'info', 'preauth'], ['Inventory', 'package', '12 below min', 'warn', 'inventory']],
    approvals: [
      { id: 'D-2042', title: 'Discount request #D-2042', type: 'Discount', icon: 'badge-percent', tone: 'd1', ago: '2h ago', by: 'Mona Al-Saleh · Billing', detail: '15% discount on invoice INV-88213 (KWD 420.000) for a long-stay patient', amount: 'KWD 63.000' },
      { id: 'PO-682', title: 'Purchase order #PO-682', type: 'Purchase order', icon: 'shopping-cart', tone: 'd2', ago: '3h ago', by: 'Yousef Karam · Supply', detail: 'Surgical gloves, syringes and IV sets for the main store', amount: 'KWD 3,240.000' },
      { id: 'L-2774', title: 'Leave request #L-2774', type: 'Leave', icon: 'calendar-days', tone: 'd3', ago: '4h ago', by: 'Nurse Aisha Rahman · ICU', detail: 'Annual leave 14–20 Dec (5 working days)', amount: '' },
      { id: 'D-2039', title: 'Discount request #D-2039', type: 'Discount', icon: 'badge-percent', tone: 'd1', ago: '6h ago', by: 'Mona Al-Saleh · Billing', detail: '10% staff-family discount on invoice INV-88190', amount: 'KWD 18.500' },
      { id: 'PO-679', title: 'Purchase order #PO-679', type: 'Purchase order', icon: 'shopping-cart', tone: 'd2', ago: 'Yesterday', by: 'Yousef Karam · Supply', detail: 'Paracetamol 500 mg and amoxicillin for the pharmacy (below minimum level)', amount: 'KWD 1,180.000' },
    ],
  };

  /* Where each figure comes from: the module that records it. */
  const SRC = {
    flow: 'Reception, registration and ADT: OPD, ER and IPD.',
    admissions: 'IPD admission, transfer and discharge.',
    beds: 'Bed management and bed board: occupied, vacant, cleaning, reserved.',
    waiting: 'Registration and ER times. Waits are measured from check-in to consultation.',
    revenue: 'Cashier and billing; claims from Insurance and e-claims.',
    staff: 'Shift roster and attendance from HR and payroll.',
    appts: 'Appointments and call centre. No-show = appointment marked not attended.',
    tat: 'Outpatient wait; Laboratory and Radiology order-to-report times against their targets.',
    decisions: 'Discount approval (cashier and discount schemes); PR/PO approval (Materials); leave (HR).',
    insights: 'Rule alerts: bed occupancy and ER wait, min/max reorder alerts from Pharmacy and Materials.',
    depts: 'OPD, ER and IPD activity per department.',
    services: 'Laboratory, Radiology and Pharmacy; pre-authorizations from Insurance; stock from Materials.',
  };
  const src = k => '' && `<span class="dc-src" tabindex="0" data-tip="Data source: ${esc(SRC[k])}" aria-label="Data source: ${esc(SRC[k])}">${icon('info')}</span>`;

  /* Every card, tile and link opens its detail screen (dashboard.html?view=...). */
  const go = (view, q) => `href="${UI.R('dashboard.html?view=' + view + (q ? '&' + q : ''))}"`;
  /* Decisions: shared with the Approvals screen, so approving there updates the count here. */
  const DEC_KEY = 'orbit.dash.decisions';
  const decState = () => { try { return JSON.parse(localStorage.getItem(DEC_KEY)) || {}; } catch (e) { return {}; } };
  const pendingDecisions = () => { const st = decState(); return D.approvals.filter(a => !st[a.id]).length; };

  function hero(o) {
    const acts = [['user-plus', 'New registration', go('registration')], ['search', 'Find a patient', go('patients')], ['bed-double', 'Bed board', go('beds')],
      ['calendar-days', "Today's schedule", go('calendar')], ['circle-check', 'Approvals', go('approvals')]];
    const pend = pendingDecisions();
    return `<section class="dh-hero">
      <div class="dh-hi"><h1>${esc(o.greet)}, ${esc(o.name)}</h1>
        <div class="dh-sub"><span>${esc(o.date)}</span><i></i><span translate="no">${esc(o.hospital)}</span></div>
        </div>
      <nav class="dh-acts" aria-label="Quick actions">${acts.map(([ic, t, attr]) => `<a class="dh-act" ${attr}>${icon(ic)}<span>${esc(t)}</span></a>`).join('')}</nav>
    </section>`;
  }

  function kpis() {
    return `<div class="dk-row" data-w="kpis">${D.kpis.map(([vw, t, v, d, dir, st, stT, sp]) => `
      <a class="card dk" ${go(vw)}><div class="dk-h"><span>${esc(t)}</span>${icon('chevron-right', 'flip-rtl')}</div>
        <b class="dk-v" data-live="${vw}">${esc(lv(vw, v))}</b>
        <div class="dk-d"><span class="dk-tri ${dir === 'down' ? 'down' : 'up'}" aria-hidden="true"></span><b>${dir === 'down' ? '−' : '+'}${d}%</b> vs last week</div>
        ${spark(sp)}
        <div class="dk-st"><i class="dot-${st}"></i>${esc(stT)}</div></a>`).join('')}</div>`;
  }

  function flow() {
    const F = D.flow, nowX = (F.now * 100) / (F.n - 1);
    return `<div class="card dc dc-flow" data-w="flow"><div class="dc-h"><h3>Patient flow today</h3>${src('flow')}
        <ul class="dc-leg"><li><i class="lg-out"></i>Outpatient</li><li><i class="lg-er"></i>Emergency</li><li><i class="lg-avg"></i>Avg. last week</li></ul>
        <span class="grow"></span><a class="dc-link" ${go('flow')}>View details ${icon('arrow-right', 'flip-rtl')}</a></div>
      <div class="dc-chart" role="img" aria-label="Patient flow today: outpatient and emergency patients per hour, compared with last week's average">
        <div class="dc-y"><span>600</span><span>400</span><span>200</span><span>0</span></div>
        <div class="dc-plot"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${grid(3)}${area(F.out, F.max, 'fa-out')}${area(F.er, F.max, 'fa-er')}${line(F.avg, F.max, 'fl-avg')}${line(F.er, F.max, 'fl-er')}${line(F.out, F.max, 'fl-out')}</svg>
          <span class="dc-now" style="left:${nowX}%"><em>Now</em></span></div>
        <div class="dc-x">${F.labels.map((l, k) => `<span style="left:${(F.at[k] * 100) / (F.n - 1)}%">${l}</span>`).join('')}</div>
      </div>
      <div class="dc-steps">${F.steps.map(([t, v, ic], i) => `${i ? `<span class="dc-arr">${icon('arrow-right', 'flip-rtl')}</span>` : ''}<a class="dc-step" ${go('flow', 'status=' + encodeURIComponent(t))}><i>${icon(ic)}</i><div><small>${esc(t)}</small><b>${v}</b></div></a>`).join('')}</div>
    </div>`;
  }

  function beds() {
    const B = D.beds, r = 40, c = 2 * Math.PI * r, on = (c * B.pct) / 100;
    return `<div class="card dc dc-beds" data-w="beds"><div class="dc-h"><h3>Bed occupancy</h3>${src('beds')}<span class="grow"></span><a class="dc-link" ${go('beds')}>Open bed board ${icon('arrow-right', 'flip-rtl')}</a></div>
      <div class="db-body">
        <div class="db-donut" role="img" aria-label="${B.pct}% of beds occupied, ${B.used} of ${B.total}">
          <svg viewBox="0 0 100 100"><circle class="db-track" cx="50" cy="50" r="${r}"/><circle class="db-arc" cx="50" cy="50" r="${r}" stroke-dasharray="${on} ${c}" transform="rotate(-90 50 50)"/></svg>
          <div class="db-c"><b>${B.pct}%</b><small>Beds</small><span>${B.used}/${B.total}</span></div></div>
        <ul class="db-list">${B.wards.map(([n, u, t, k]) => `<li><a ${go('beds', 'ward=' + encodeURIComponent(n))}><i class="db-dot ${k}"></i><span>${esc(n)}</span><em><i class="${k}" style="width:${(u * 100) / t}%"></i></em><b>${u}<small>/${t}</small></b></a></li>`).join('')}</ul>
      </div>
      <ul class="dc-leg db-leg"><li><i class="lg-occ"></i>Occupied</li><li><i class="lg-res"></i>Reserved</li><li><i class="lg-cln"></i>Being cleaned</li><li><i class="lg-avl"></i>Available</li></ul>
    </div>`;
  }

  function revenue() {
    const R = D.rev;
    return `<div class="card dc dc-rev" data-w="revenue"><div class="dc-h"><h3><a class="dc-tl" ${go('revenue')}>Revenue and claims</a></h3>${src('revenue')}<span class="grow"></span>
        <a class="dc-link" ${go('revenue')}>View details ${icon('arrow-right', 'flip-rtl')}</a></div>
      <ul class="dc-leg dc-leg-r"><li><i class="lg-cash"></i>Cash</li><li><i class="lg-ins"></i>Insurance</li></ul>
      <div class="dc-chart dc-bars-wrap" role="img" aria-label="Revenue per day for the last 7 days, cash and insurance">
        <div class="dc-y"><span>100K</span><span>50K</span><span>0K</span></div>
        <div class="dc-plot"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${grid(2)}</svg>
          <div class="dc-bars">${R.days.map((d, i) => `<span title="${d}: cash ${R.cash[i]}K, insurance ${R.ins[i]}K"><i class="bc-ins" style="height:${R.ins[i]}%"></i><i class="bc-cash" style="height:${R.cash[i]}%"></i></span>`).join('')}</div></div>
        <div class="dc-x dc-x-even">${R.days.map(d => `<span>${d}</span>`).join('')}</div>
      </div>
      <div class="dr-foot">${R.foot.map(([t, v], i) => `${i === 1 ? `<span class="dc-arr">${icon('arrow-right', 'flip-rtl')}</span>` : ''}<a ${go('revenue', i > 1 ? 'tab=claims' : '')}><small>${esc(t)}</small><b>${v}</b></a>`).join('')}</div>
    </div>`;
  }

  function appts() {
    const A = D.appts, mx = Math.max(...A.rows.map(r => r[1]));
    return `<div class="card dc dc-appt" data-w="appts"><div class="dc-h"><h3>Appointments today</h3>${src('appts')}</div>
      <div class="da-body">
        <div class="da-tot"><small>Total</small><b>${A.total}</b><small>No-show rate</small><b>${A.noShow}</b></div>
        <ul class="da-rows">${A.rows.map(([n, v]) => `<li><a ${go('appointments', 'spec=' + encodeURIComponent(n))}><span>${esc(n)}</span><em><i style="width:${(v * 100) / mx}%"></i></em><b>${v}</b></a></li>`).join('')}</ul>
      </div>
      <div class="dc-foot"><a class="dc-link" ${go('appointments')}>View details ${icon('arrow-right', 'flip-rtl')}</a></div>
    </div>`;
  }

  function waiting() {
    const W = D.wait;
    return `<div class="card dc dc-wait" data-w="waiting"><div class="dc-h"><h3>Waiting and turnaround</h3>${src('tat')}<span class="grow"></span><a class="dc-link" ${go('waiting')}>View details ${icon('arrow-right', 'flip-rtl')}</a></div>
      <div class="dw-body">
        <div class="dw-chart"><ul class="dc-leg"><li><i class="lg-er"></i>Emergency wait</li><li><i class="lg-avg"></i>Target (≤ ${W.target} min)</li></ul>
          <div class="dc-chart" role="img" aria-label="Emergency waiting time this week against the ${W.target}-minute target">
            <div class="dc-y"><span>60</span><span>30</span><span>0</span></div>
            <div class="dc-plot"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${grid(2)}<line class="fl-tgt" x1="0" x2="100" y1="${Y(W.target, W.max)}" y2="${Y(W.target, W.max)}" vector-effect="non-scaling-stroke"/>${line(W.er, W.max, 'fl-erw')}</svg>
              ${W.er.map((v, i) => `<i class="dw-pt" style="left:${X(i, W.er.length)}%;top:${Y(v, W.max)}%"></i>`).join('')}</div>
            <div class="dc-x dc-x-even">${W.days.map(d => `<span>${d}</span>`).join('')}</div></div></div>
        <ul class="dw-tat">${W.tat.map(([n, v, t, p]) => `<li><a ${go('waiting')}><span>${esc(n)}</span><div><em><i style="width:${p}%"></i></em><b>${v}<small> / ${t}</small></b></div></a></li>`).join('')}</ul>
      </div>
    </div>`;
  }

  function bottom() {
    return `<div class="dg-row4">
      <div class="card dc dc-dec" data-w="decisions"><div class="dc-h"><h3>Needs your decision</h3>${src('decisions')}<span class="grow"></span><a class="dc-link" ${go('approvals')}>View all ${icon('arrow-right', 'flip-rtl')}</a></div>
        ${(() => { const st = decState(), open = D.approvals.filter(a => !st[a.id]).slice(0, 3);
          return open.length ? `<ul class="dd-list">${open.map(a => `<li><i class="dd-ic ${a.tone}">${icon(a.icon)}</i><span>${esc(a.title)}</span><time>${esc(a.ago)}</time><a class="btn sm dd-btn" ${go('approvals', 'id=' + a.id)}>Review</a></li>`).join('')}</ul>`
            : `<div class="dd-none">${icon('circle-check')} Nothing waiting for you.</div>`; })()}</div>
      <div class="card dc dc-ins" data-w="insights"><div class="dc-h"><h3>Orbit Insights</h3>${src('insights')}<span class="grow"></span><a class="dc-link" ${go('insights')}>View all ${icon('arrow-right', 'flip-rtl')}</a></div>
        <ul class="di-list">${D.insights.map(([t, k, vw, q]) => `<li><a ${go(vw, q)}><i class="di-ic ${k}">${icon('triangle-alert')}</i><span>${esc(t)}</span>${icon('chevron-right', 'flip-rtl')}</a></li>`).join('')}</ul></div>
      <div class="card dc dc-dep" data-w="depts"><div class="dc-h"><h3>Departments today</h3>${src('depts')}<span class="grow"></span><a class="dc-link" ${go('departments')}>View all ${icon('arrow-right', 'flip-rtl')}</a></div>
        <table class="dt"><thead><tr><th>Department</th><th>Patients</th><th>Avg wait</th><th>Occupancy</th><th>Status</th></tr></thead>
          <tbody>${D.depts.map(([n, p, w, o, s, k]) => `<tr data-href="${UI.R('dashboard.html?view=departments&d=' + encodeURIComponent(n))}" tabindex="0"><td>${esc(n)}</td><td>${p}</td><td>${w}</td><td>${o}</td><td><span class="dt-st"><i class="dot-${k}"></i>${esc(s)}</span></td></tr>`).join('')}</tbody></table></div>
      <div class="card dc dc-svc" data-w="services"><div class="dc-h"><h3>Key services at a glance</h3>${src('services')}<span class="grow"></span><a class="dc-link" ${go('services')}>View all ${icon('arrow-right', 'flip-rtl')}</a></div>
        <div class="ds-grid">${D.services.map(([n, ic, t, k, key]) => `<a class="ds" ${go('services', 's=' + key)}>${icon(ic)}<b>${esc(n)}</b><small><i class="dot-${k}"></i><span${key === 'pharmacy' ? '' : ` data-live="${key}"`}>${esc(key === 'pharmacy' ? t : lv(key, t))}</span></small></a>`).join('')}</div></div>
    </div>`;
  }

  window.HomeDash = {
    /* Role views (role-dash.js) decide what Home shows; this is the hospital overview. */
    html(o) { return window.RoleDash ? RoleDash.html(o) : this.overview(o); },
    overview(o) {
      return `<div class="dh">${hero(o)}${kpis()}
        <section class="card dc hc" id="homeCal" data-w="calendar" aria-label="Calendar"></section>
        <div class="dg-row2">${flow()}${beds()}</div>
        <div class="dg-row3">${revenue()}${appts()}${waiting()}</div>
        ${bottom()}</div>`;
    },
    bind(root) {
      if (window.RoleDash) return RoleDash.bind(root);
      const cal = root.querySelector('#homeCal');
      if (cal && window.HomeCal) HomeCal.mount(cal);
      root.querySelectorAll('tr[data-href]').forEach(tr => {
        tr.addEventListener('click', () => { location.href = tr.dataset.href; });
        tr.addEventListener('keydown', e => { if (e.key === 'Enter') location.href = tr.dataset.href; });
      });
    },
    D, SRC, DEC_KEY, decState, pendingDecisions,
    H: { spark, line, area, grid, X, Y, go, hero },
  };
})();
