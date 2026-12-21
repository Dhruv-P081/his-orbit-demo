/* Role-based calendar for Home and the full calendar screen (dashboard.html?view=calendar).
 * The calendar shown follows the signed-in user's permissions (default deny), so every role sees the day it works:
 *   Doctor: ward rounds, clinic appointments, meetings, on-call (Appointments calendar, Module 2; EMR, Module 3)
 *   Nurse: roster shift with medication and vitals rounds, admissions, discharges, handovers (Modules 4 and 12)
 *   Front desk: clinic sessions, confirmation calls, pre-authorizations, cashier close (Modules 1, 2, 9)
 *   Finance: reconciliation, claim batches, vendor payments, payroll posting, month-end close (Modules 9, 11)
 *   HR: interviews, onboarding, licence renewals, payroll cut-off, roster, leave (Module 12)
 *   Laboratory, Pharmacy, Stores: QC, worklists, dispensing, deliveries, counts (Modules 5, 7, 10)
 *   Administration: huddles, access reviews, second approvals, ending accounts (Module 13)
 * Administrators also see team calendars (doctors' clinics, ward nursing shifts and every role above).
 * Schedules are generated per date until the source modules are connected; personal events are kept in this browser.
 * Week starts on Sunday; Friday and Saturday are the weekend. */
(function () {
  const { icon, esc } = UI;
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const mins = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
  const fmtT = t => { const m = mins(t), h = Math.floor(m / 60) % 24, mm = m % 60; return `${((h + 11) % 12) + 1}:${pad(mm)} ${h < 12 ? 'AM' : 'PM'}`; };
  const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const dayNo = d => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  function rng(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  }
  const FIRST = ['Fatima', 'Khalid', 'Mona', 'Ahmed', 'Sara', 'Yousef', 'Noura', 'Hamad', 'Layla', 'Abdullah', 'Maryam', 'Fahad', 'Reem', 'Bader', 'Dana', 'Salem'];
  const LAST = ['Al-Sayed', 'Al-Harbi', 'Al-Faraj', 'Al-Kuwari', 'Al-Mutairi', 'Al-Otaibi', 'Al-Dosari', 'Al-Ajmi', 'Al-Shammari', 'Al-Kandari', 'Al-Azmi', 'Al-Hajri'];
  const DOCS = [['Dr. Khalid Al-Rashidi', 'Cardiology'], ['Dr. Noura Al-Enezi', 'Paediatrics'], ['Dr. Ahmed Fathy', 'Orthopaedics'], ['Dr. Priya Nair', 'Internal Med.'], ['Dr. Hassan Al-Bloushi', 'ENT'], ['Dr. Lina Saeed', 'Dermatology']];
  const WARDS = [['Medical', 7, 5, 4], ['Surgical', 6, 5, 3], ['Maternity', 5, 4, 3], ['ICU', 8, 8, 6]];

  /* Actions: a screen the event opens. A module screen is offered only when the user may open it. */
  const R = p => UI.R(p);
  const scr = (opt, label) => ({ label, href: R('module.html?m=' + opt.split('.')[0] + '&s=' + opt), opt });
  const dash = (view, q, label) => ({ label, href: R('dashboard.html?view=' + view + (q ? '&' + q : '')) });
  const page = (href, label, opt) => ({ label, href: R(href), opt });
  const allowed = a => a && (!a.opt || UI.can(a.opt, 'view'));

  /* ---------- calendars by role ---------- */
  const CAL = {
    doctor: { name: 'Doctor', cats: [['appt', 'Appointments', 'c1'], ['round', 'Ward rounds', 'c2'], ['meet', 'Meetings', 'c3'], ['oncall', 'On-call', 'c4']],
      gen(d, r, x) {
        const dw = d.getDay(), spec = x.spec, out = [];
        if (dw === 6) return out;
        if (dw === 5) return r() < 0.35 ? [ev('08:00', '20:00', 'oncall', 'On-call · Emergency', 'Weekend cover for ' + spec)] : out;
        const ward = WARDS[dayNo(d) % 4][0];
        out.push(ev('08:00', '08:45', 'round', `Ward round · ${ward} ward`, `${4 + Math.floor(r() * 5)} inpatients`, dash('beds', 'ward=' + encodeURIComponent(ward), 'Open bed board')));
        const slots = (from, to) => { for (let t = mins(from); t < mins(to); t += 30) if (r() < 0.82) { const n = pick(r, FIRST) + ' ' + pick(r, LAST), type = pick(r, ['Consultation', 'Follow-up', 'Follow-up', 'New patient']);
          out.push(ev(hm(t), hm(t + 30), 'appt', n, `${type} · ${spec}`, dash('patients', 'q=' + encodeURIComponent(n), 'Open patient'), { noShow: r() < 0.06 })); } };
        slots('09:00', '12:30');
        if (dw === 0) out.push(ev('13:00', '13:45', 'meet', 'MDT meeting · ' + spec, 'Conference room 2'));
        if (dw === 2) out.push(ev('13:00', '13:45', 'meet', 'Department meeting', spec + ' department'));
        if (dw === 3) out.push(ev('13:00', '14:00', 'meet', 'Morbidity and mortality review', 'Medical staff'));
        if (dw === 1 || dw === 3) slots('14:00', '16:00');
        if (dw === 4) out.push(ev('16:00', '23:59', 'oncall', 'On-call · ' + spec, 'Emergency and ward calls'));
        return out;
      } },
    nurse: { name: 'Nurse', cats: [['shift', 'Shift', 'c4'], ['med', 'Medication rounds', 'c1'], ['care', 'Patient care', 'c2'], ['meet', 'Handover and training', 'c3']],
      gen(d, r, x) {
        const k = ['M', 'M', 'E', 'E', 'N', 'O'][dayNo(d) % 6], ward = x.ward + ' ward', mar = dash('beds', 'ward=' + encodeURIComponent(x.ward), 'Open ward beds');
        const MARx = scr('nursing.ward.mar', 'Open medication administration'), VIT = scr('nursing.ward.vitals', 'Open vitals charting'), HO = scr('nursing.ward.handover', 'Open shift handover');
        const pt = () => pick(r, FIRST) + ' ' + pick(r, LAST), bed = () => 'Bed ' + (1 + Math.floor(r() * 24));
        if (k === 'O') return [ev('', '', 'shift', 'Day off', 'Duty roster', scr('hr.roster', 'Open duty roster'), { allDay: true })];
        if (k === 'M') return [ev('07:00', '15:00', 'shift', 'Morning shift · ' + ward, 'Duty roster', scr('hr.roster', 'Open duty roster'), { block: true }),
          ev('07:00', '07:15', 'meet', 'Handover from night shift', ward, HO), ev('08:00', '08:45', 'med', 'Medication round', `${12 + Math.floor(r() * 6)} patients`, MARx),
          ev('10:00', '10:30', 'care', 'Vitals round', ward, VIT), ev('11:00', '11:30', 'care', `Discharge · ${bed()}`, pt(), mar), ev('12:00', '12:45', 'med', 'Medication round', `${12 + Math.floor(r() * 6)} patients`, MARx)]
          .concat(d.getDay() === 2 ? [ev('13:00', '14:00', 'meet', 'BLS refresher training', 'Training room')] : [ev('13:30', '14:00', 'care', `Admission · ${bed()}`, pt(), mar)])
          .concat([ev('14:45', '15:00', 'meet', 'Handover to evening shift', ward, HO)]);
        if (k === 'E') return [ev('15:00', '23:00', 'shift', 'Evening shift · ' + ward, 'Duty roster', scr('hr.roster', 'Open duty roster'), { block: true }),
          ev('15:00', '15:15', 'meet', 'Handover from morning shift', ward, HO), ev('16:00', '16:45', 'med', 'Medication round', `${12 + Math.floor(r() * 6)} patients`, MARx),
          ev('17:30', '18:00', 'care', `Admission · ${bed()}`, pt(), mar), ev('18:00', '18:30', 'care', 'Vitals round', ward, VIT),
          ev('20:00', '20:45', 'med', 'Medication round', `${12 + Math.floor(r() * 6)} patients`, MARx), ev('22:45', '23:00', 'meet', 'Handover to night shift', ward, HO)];
        return [ev('23:00', '07:00', 'shift', 'Night shift · ' + ward, 'Ends 7:00 AM next day', scr('hr.roster', 'Open duty roster'), { block: true }),
          ev('23:00', '23:15', 'meet', 'Handover from evening shift', ward, HO)];
      } },
    frontdesk: { name: 'Front desk', cats: [['clinic', 'Clinic sessions', 'c1'], ['appt', 'Appointments', 'c2'], ['ins', 'Insurance', 'c3'], ['cash', 'Cashier', 'c4']],
      gen(d, r) {
        const dw = d.getDay(); if (dw === 5) return [];
        const out = [ev('07:30', '08:00', 'cash', 'Open counters and cash float', 'Main reception', scr('reception.cashier', 'Open cashier'))];
        out.push(ev('08:00', '08:30', 'appt', 'Confirmation calls for tomorrow', `${30 + Math.floor(r() * 20)} patients`, dash('appointments', '', 'Open appointments')));
        DOCS.slice(0, dw === 6 ? 2 : 4).forEach(([doc, spec], i) => out.push(ev(i % 2 ? '10:00' : '09:00', i % 2 ? '14:00' : '13:00', 'clinic', `${spec} clinic`, `${doc} · ${8 + Math.floor(r() * 10)} booked`, dash('appointments', 'spec=' + encodeURIComponent(spec), 'Open clinic list'))));
        out.push(ev('10:30', '11:00', 'ins', 'Pre-authorizations to follow up', `${5 + Math.floor(r() * 6)} awaiting payer`, dash('services', 's=preauth', 'Open pre-authorizations')));
        out.push(ev('15:00', '15:30', 'cash', 'Cashier shift close and cash count', 'Main reception', scr('reception.cashier', 'Open cashier')));
        return out;
      } },
    finance: { name: 'Finance', cats: [['recon', 'Reconciliation', 'c1'], ['claims', 'Claims', 'c2'], ['pay', 'Payments and payroll', 'c4'], ['close', 'Closing and reviews', 'c3']],
      gen(d, r) {
        const dw = d.getDay(), dom = d.getDate(), last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), out = [];
        if (dw === 5 || dw === 6) return out;
        if (dom >= last - 1) out.push(ev('', '', 'close', 'Month-end closing', `${MON[d.getMonth()]} books`, scr('finance.close', 'Open period closing'), { allDay: true }));
        if (dom <= 3) out.push(ev('', '', 'close', 'Previous month closing review', 'Statements and variances', scr('finance.statements', 'Open financial statements'), { allDay: true }));
        out.push(ev('09:00', '09:30', 'recon', 'Daily cash reconciliation', `Yesterday's receipts KWD ${(40 + r() * 12).toFixed(3).replace('.', ',')}`, scr('finance.bill.receipt', 'Open cash receipts')));
        if (dw === 0) out.push(ev('11:00', '11:30', 'claims', 'Claim batch submission · GIG Kuwait', `${60 + Math.floor(r() * 40)} claims`, scr('insurance.claims.sub', 'Open claim batches')));
        if (dw === 2) out.push(ev('11:00', '11:30', 'claims', 'Claim batch submission · Warba Insurance', `${40 + Math.floor(r() * 30)} claims`, scr('insurance.claims.sub', 'Open claim batches')));
        if (dw === 1) out.push(ev('12:00', '12:30', 'claims', 'Rejected claims follow-up', `${3 + Math.floor(r() * 6)} to resubmit`, scr('insurance.rejected', 'Open rejected claims')));
        if (dw === 3) out.push(ev('10:00', '11:00', 'pay', 'Vendor payment run', `${8 + Math.floor(r() * 8)} invoices due`, scr('finance.ap', 'Open accounts payable')));
        if (dom >= 25 && dom <= 27) out.push(ev('13:00', '13:30', 'pay', 'Payroll posting to ledger', 'From HR payroll run', scr('finance.journal', 'Open journal vouchers')));
        out.push(ev('14:00', '14:30', 'close', 'Discount and purchase approvals', 'Waiting for your decision', dash('approvals', '', 'Open approvals')));
        if (dw === 4) out.push(ev('12:00', '13:00', 'close', 'Weekly revenue review', 'Finance and department heads'));
        return out;
      } },
    hr: { name: 'HR', cats: [['hire', 'Hiring and onboarding', 'c1'], ['roster', 'Roster and leave', 'c2'], ['pay', 'Payroll', 'c4'], ['comp', 'Licences and compliance', 'c3']],
      gen(d, r) {
        const dw = d.getDay(), dom = d.getDate(), out = [];
        if (dw === 5 || dw === 6) return out;
        if (dom === 20) out.push(ev('', '', 'pay', 'Payroll cut-off', 'Attendance and overtime close today', scr('hr.payroll', 'Open payroll run'), { allDay: true }));
        if (dom === 24) out.push(ev('', '', 'pay', 'Monthly payroll run', 'Run, check and approve', scr('hr.payroll', 'Open payroll run'), { allDay: true }));
        if (dw === 0) out.push(ev('08:30', '10:00', 'hire', 'New joiner orientation', `${2 + Math.floor(r() * 4)} staff`, scr('hr.emp.master', 'Open employees')));
        if (dw === 0 || dw === 2) { out.push(ev('10:30', '11:15', 'hire', 'Interview · Staff Nurse candidate', pick(r, FIRST) + ' ' + pick(r, LAST), scr('hr.emp.master', 'Open employees')));
          out.push(ev('11:30', '12:15', 'hire', 'Interview · Pharmacist candidate', pick(r, FIRST) + ' ' + pick(r, LAST), scr('hr.emp.master', 'Open employees'))); }
        if (dw === 1) out.push(ev('10:00', '10:30', 'comp', 'Licence renewals due this month', `${3 + Math.floor(r() * 6)} staff`, scr('hr.cred', 'Open licences and credentials')));
        out.push(ev('13:00', '13:30', 'roster', 'Leave requests to approve', `${1 + Math.floor(r() * 4)} waiting`, dash('approvals', 'id=L-2774', 'Open approvals')));
        if (dw === 4) out.push(ev('12:00', '12:30', 'roster', "Publish next week's duty roster", 'All wards and departments', scr('hr.roster', 'Open duty roster')));
        return out;
      } },
    lab: { name: 'Laboratory', cats: [['qc', 'Quality control', 'c3'], ['work', 'Worklists', 'c1'], ['crit', 'Critical results', 'c4'], ['stock', 'Stock', 'c2']],
      gen(d, r) {
        const dw = d.getDay(), out = [ev('07:00', '07:30', 'qc', 'Daily QC run', 'Chemistry and haematology', scr('lab.masters', 'Open lab setup')),
          ev('08:00', '10:00', 'work', 'Morning sample collection · wards', `${40 + Math.floor(r() * 30)} samples`, scr('lab.work.sample', 'Open sample collection')),
          ev('11:00', '12:00', 'work', 'Result validation queue', `${15 + Math.floor(r() * 15)} results`, scr('lab.work.result', 'Open result validation')),
          ev('12:00', '12:15', 'crit', 'Critical results to call', `${1 + Math.floor(r() * 3)} results`, scr('lab.critical', 'Open critical results'))];
        if (dw === 3) out.push(ev('14:00', '15:00', 'qc', 'Analyzer calibration', 'Chemistry analyzer 2'));
        if (dw === 1) out.push(ev('15:00', '15:30', 'stock', 'Reagent stock check', 'Main lab store', scr('material.stock.view', 'Open stock')));
        return dw === 5 ? out.slice(0, 2) : out;
      } },
    pharmacy: { name: 'Pharmacy', cats: [['disp', 'Dispensing', 'c1'], ['cd', 'Controlled drugs', 'c4'], ['stock', 'Stock and expiry', 'c2']],
      gen(d, r) {
        const dw = d.getDay(), out = [ev('08:00', '08:30', 'disp', 'IPD medication orders · morning batch', `${20 + Math.floor(r() * 15)} orders`, scr('pharmacy.ipd', 'Open IPD medication orders')),
          ev('09:00', '13:00', 'disp', 'OPD dispensing peak', `${50 + Math.floor(r() * 40)} prescriptions expected`, scr('pharmacy.disp.op', 'Open prescription queue')),
          ev('13:00', '13:30', 'cd', 'Controlled drug register check', 'Count and sign', scr('pharmacy.cd', 'Open controlled drug register')),
          ev('16:00', '16:30', 'stock', 'Reorder: items below minimum', '3 items', dash('services', 's=pharmacy', 'Open pharmacy stock'))];
        if (dw === 0) out.push(ev('15:00', '16:00', 'stock', 'Expiry check (next 90 days)', 'All pharmacy stores', scr('pharmacy.stock', 'Open stock and expiry')));
        return out;
      } },
    stores: { name: 'Stores', cats: [['recv', 'Deliveries', 'c1'], ['issue', 'Issues to wards', 'c2'], ['count', 'Stock counts', 'c3'], ['appr', 'Requisitions and reorder', 'c4']],
      gen(d, r) {
        const dw = d.getDay(); if (dw === 5 || dw === 6) return [];
        const out = [ev('08:30', '09:30', 'recv', 'Supplier delivery · ' + pick(r, ['Al-Mulla Medical', 'Gulf Pharma Supplies', 'Boubyan Medical']), 'Against PO-682', scr('material.grn', 'Open goods receipt')),
          ev('10:00', '11:00', 'issue', 'Ward material requests to issue', `${5 + Math.floor(r() * 8)} requests`, scr('material.stock.issue', 'Open transfers and issues')),
          ev('11:30', '12:00', 'appr', 'Purchase requisitions to approve', `${2 + Math.floor(r() * 4)} waiting`, scr('material.pr', 'Open purchase requisitions')),
          ev('14:00', '14:15', 'appr', 'Reorder alerts', '12 items below minimum', dash('services', 's=inventory', 'Open stock levels'))];
        if (dw === 4) out.push(ev('13:00', '15:00', 'count', 'Cycle count · Main store', 'Aisles A to C', scr('material.count', 'Open stock count')));
        return out;
      } },
    admin: { name: 'Administration', cats: [['meet', 'Meetings', 'c3'], ['review', 'Reviews and approvals', 'c1'], ['access', 'Users and access', 'c2'], ['system', 'System', 'c4']],
      gen(d, r) {
        const dw = d.getDay(), dom = d.getDate(), out = [];
        if (dw === 5 || dw === 6) return out;
        out.push(ev('08:30', '09:00', 'meet', 'Daily operations huddle', 'Bed status, staffing and escalations', dash('beds', '', 'Open bed board')));
        if (dw === 0) out.push(ev('11:00', '12:00', 'meet', 'Department heads meeting', 'Board room'));
        if (dom <= 7 && dw === 1) out.push(ev('10:00', '11:00', 'review', 'Quarterly access review due', 'Managers confirm their staff access', page('access-reviews.html', 'Open access reviews', 'admin.security.reviews')));
        out.push(ev('14:00', '14:30', 'review', 'Changes waiting for second approval', 'Role and access changes', page('admin.html', 'Open approvals', 'admin.security.roles')));
        if (dw === 3) out.push(ev('10:00', '10:30', 'access', 'Accounts ending this week', `${1 + Math.floor(r() * 4)} users`, page('users.html', 'Open user master', 'admin.security.users')));
        if (dw === 2) out.push(ev('15:00', '15:45', 'system', 'IT change review', 'Planned changes and releases'));
        const ms = UI.maintState ? UI.maintState('web') : null;
        if (ms && ms.m && ms.status !== 'none' && ms.m.from && ms.m.from.slice(0, 10) === iso(d)) out.push(ev(ms.m.from.slice(11, 16), (ms.m.to || '').slice(0, 10) === iso(d) ? ms.m.to.slice(11, 16) : '23:59', 'system', 'Planned maintenance', 'Users see the maintenance screen'));
        return out;
      } },
    /* Team calendars for administrators and managers. */
    tdoctors: { name: "Doctors' clinics", team: true, cats: [['clinic', 'Clinics', 'c1'], ['oncall', 'On-call', 'c4'], ['leave', 'Leave', 'c3']],
      gen(d, r) {
        const dw = d.getDay(), out = [];
        DOCS.forEach(([doc, spec], i) => {
          if (dw === 6 || (dw === 5 && i !== dayNo(d) % 6)) return;
          if (dw === 5) { out.push(ev('08:00', '20:00', 'oncall', doc, 'Weekend on-call · ' + spec)); return; }
          if (r() < 0.08) { out.push(ev('', '', 'leave', doc, 'Annual leave', null, { allDay: true })); return; }
          const am = r() < 0.65;
          out.push(ev(am ? '09:00' : '14:00', am ? '13:00' : '17:00', 'clinic', doc, `${spec} clinic · ${6 + Math.floor(r() * 12)} booked`, dash('appointments', 'spec=' + encodeURIComponent(spec), 'Open clinic list')));
          if (i === dayNo(d) % 6) out.push(ev('16:00', '23:59', 'oncall', doc, 'On-call · ' + spec));
        });
        return out;
      } },
    tnurses: { name: 'Ward nursing shifts', team: true, cats: [['morning', 'Morning', 'c1'], ['evening', 'Evening', 'c2'], ['night', 'Night', 'c4']],
      gen(d, r) {
        const out = [];
        WARDS.forEach(([ward, m, e, n]) => [['morning', '07:00', '15:00', m], ['evening', '15:00', '23:00', e], ['night', '23:00', '07:00', n]].forEach(([k, s, t, need]) => {
          const have = need - (r() < 0.15 ? 1 : 0);
          out.push(ev(s, t, k, `${ward} ward · ${k[0].toUpperCase() + k.slice(1)} shift`, `${have} of ${need} nurses`, scr('hr.roster', 'Open duty roster'), { short: need - have }));
        }));
        return out;
      } },
  };
  const ORDER = ['doctor', 'nurse', 'frontdesk', 'lab', 'pharmacy', 'finance', 'hr', 'stores', 'admin'];
  const TEAM = ['tdoctors', 'tnurses', 'doctor', 'nurse', 'frontdesk', 'finance', 'hr', 'lab', 'pharmacy', 'stores'];
  /* The user's own items: events, tasks, reminders and other entries (one colour, told apart by icon). */
  const MINE = ['mine', 'My events', 'c5', 'calendar-plus'];
  const MY = [MINE, ['task', 'My tasks', 'c5', 'square-check'], ['rem', 'Reminders', 'c5', 'bell'], ['other', 'Other entries', 'c5', 'bookmark']];
  const KIND_CAT = { event: 'mine', task: 'task', reminder: 'rem', other: 'other' };
  const KIND_NAME = { event: 'Event', task: 'Task', reminder: 'Reminder', other: 'Other' };
  const ALERTS = [['', 'No alert'], ['0', 'At the time'], ['5', '5 minutes before'], ['15', '15 minutes before'], ['30', '30 minutes before'], ['60', '1 hour before'], ['1440', '1 day before']];
  const REPEATS = [['', 'Does not repeat'], ['daily', 'Every day'], ['weekly', 'Every week'], ['monthly', 'Every month']];

  function pick(r, a) { return a[Math.floor(r() * a.length)]; }
  function hm(m) { return pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60); }
  function ev(start, end, cat, title, sub, act, extra) { return Object.assign({ start, end, cat, title, sub: sub || '', act: act || null }, extra || {}); }

  /* Which calendars the signed-in user works in, from permissions (a role created by the hospital works the same way). */
  function rolesOfUser() {
    const c = (id, a) => UI.can(id, a || 'view');
    const has = {
      doctor: c('emr.consult.note', 'add'), nurse: c('nursing.ward.mar', 'add'),
      frontdesk: c('reception.reg.patient', 'add') || c('appointments.book.slot', 'add'),
      lab: c('lab.work.result', 'add'), pharmacy: c('pharmacy.verify', 'verify'),
      finance: c('finance.journal', 'add') || c('finance.bill.invoice', 'add'),
      hr: c('hr.roster', 'add') || c('hr.emp.master', 'add'),
      stores: c('material.po', 'add') || c('material.stock.issue', 'add'),
      admin: UI.hasAnyAdmin && UI.hasAnyAdmin(),
    };
    return ORDER.filter(k => has[k]);
  }
  function scopesFor() {
    const mine = rolesOfUser();
    const list = mine.length ? mine.map(k => ({ id: k, label: mine.length > 1 ? `My calendar · ${CAL[k].name}` : 'My calendar' })) : [{ id: 'admin', label: 'My calendar' }];
    if (mine.includes('admin')) TEAM.filter(k => !mine.includes(k)).forEach(k => list.push({ id: k, label: CAL[k].team ? CAL[k].name : CAL[k].name + ' calendar', team: true }));
    return list;
  }

  /* Context used by the generators: the doctor's speciality and the nurse's ward. */
  function ctxInfo() {
    const s = UI.session() || {}, ctx = s.ctx || {};
    const dept = (UI.L && UI.L.dName && UI.L.dName(ctx.deptId)) || '';
    const spec = DOCS.map(x => x[1]).find(x => dept && dept.toLowerCase().includes(x.toLowerCase().slice(0, 5))) || (/admin/i.test(dept) || !dept ? 'General Medicine' : dept);
    const ward = WARDS.map(w => w[0]).find(w => dept.toLowerCase().includes(w.toLowerCase())) || 'Medical';
    return { spec, ward, user: s.userId || 'anon' };
  }

  /* Personal events (meetings, reminders, leave) added by the user. */
  const mineKey = () => 'orbit.cal.mine.' + ((UI.session() || {}).userId || 'anon');
  const mineAll = () => { try { return JSON.parse(localStorage.getItem(mineKey())) || []; } catch (e) { return []; } };
  const mineSave = list => localStorage.setItem(mineKey(), JSON.stringify(list));
  /* Schedule items the user dragged to another day or time: kept per user, the original slot is left empty. */
  const movedKey = () => 'orbit.cal.moved.' + ((UI.session() || {}).userId || 'anon');
  const movedAll = () => { try { return JSON.parse(localStorage.getItem(movedKey())) || {}; } catch (e) { return {}; } };
  const movedSave = o => localStorage.setItem(movedKey(), JSON.stringify(o));
  /* Does a personal item fall on this date (repeating reminders and events included)? */
  function occurs(m, k) {
    if (m.date === k) return true;
    if (!m.repeat || k < m.date) return false;
    const a = parse(m.date), b = parse(k);
    return m.repeat === 'daily' || (m.repeat === 'weekly' && a.getDay() === b.getDay()) || (m.repeat === 'monthly' && a.getDate() === b.getDate());
  }
  function mineSub(m) {
    const k = m.kind || 'event', rep = (REPEATS.find(x => x[0] === m.repeat) || [])[1];
    if (k === 'task') return 'Task' + (m.priority && m.priority !== 'Normal' ? ' · ' + m.priority + ' priority' : '') + (m.notes ? ' · ' + m.notes : '');
    if (k === 'reminder') return 'Reminder' + (m.repeat ? ' · ' + rep.toLowerCase() : '') + (m.notes ? ' · ' + m.notes : '');
    return (k === 'other' ? (m.type || 'Other') : (m.sub && !KIND_NAME[String(m.sub).toLowerCase()] ? m.sub : 'Event')) + (m.location ? ' · ' + m.location : '') + (m.repeat ? ' · ' + rep.toLowerCase() : '');
  }
  const mineEv = (m, k, scope) => Object.assign({ mine: true, scope }, m, { kind: m.kind || 'event', cat: KIND_CAT[m.kind || 'event'] || 'mine', date: k, sub: mineSub(m) });

  /* Alerts: a reminder pops up at its time, other items at the alert time chosen; each one once. */
  let alertTimer = null;
  function startAlerts() {
    if (alertTimer) return;
    const firedKey = () => 'orbit.cal.fired.' + ((UI.session() || {}).userId || 'anon');
    const run = () => {
      if (!UI.session()) return;
      const now = new Date(), k = iso(now); let fired = {}; try { fired = JSON.parse(localStorage.getItem(firedKey())) || {}; } catch (e) { fired = {}; }
      let changed = false;
      [iso(addDays(now, -1)), k, iso(addDays(now, 1))].forEach(day => mineAll().filter(m => occurs(m, day) && !m.done).forEach(m => {
        const kind = m.kind || 'event', off = kind === 'reminder' ? 0 : m.alert === '' || m.alert == null ? null : Number(m.alert);
        if (off == null) return;
        const at = parse(day).getTime() + mins(m.start || '09:00') * 60000 - off * 60000, key = m.id + '@' + day;
        const startAt = parse(day).getTime() + mins(m.start || '09:00') * 60000, late = (kind === 'event' || kind === 'other') && now.getTime() > startAt;
        if (now.getTime() >= at && now.getTime() - at < 6 * 3600000 && !late && !fired[key]) {
          fired[key] = 1; changed = true;
          UI.toast(`${kind === 'task' ? 'Task due' : kind === 'reminder' ? 'Reminder' : 'Coming up'}: ${m.title}${m.start ? ' · ' + fmtT(m.start) : ''}`);
        }
      }));
      if (changed) try { localStorage.setItem(firedKey(), JSON.stringify(fired)); } catch (e) { /* ignore */ }
    };
    run(); alertTimer = setInterval(run, 30000);
  }

  function eventsOn(scope, d, x) {
    const C = CAL[scope]; if (!C) return [];
    const r = rng(scope + '|' + iso(d) + '|' + x.user);
    let list = C.gen(d, r, x).map((e, i) => Object.assign(e, { id: scope + '-' + iso(d) + '-' + i, date: iso(d), scope }));
    const mv = movedAll();
    list = list.filter(e => !mv[e.id]).concat(Object.values(mv).filter(e => e.scope === scope && e.date === iso(d)));
    const own = rolesOfUser();
    if (!C.team && (own.includes(scope) || !own.length)) list = list.concat(mineAll().filter(m => occurs(m, iso(d))).map(m => mineEv(m, iso(d), scope)));
    return list.sort((a, b) => (b.allDay ? 1 : 0) - (a.allDay ? 1 : 0) || mins(a.start || '00:00') - mins(b.start || '00:00') || (b.block ? 1 : 0) - (a.block ? 1 : 0));
  }
  /* Status from the clock: what is done, under way and coming. */
  function statusOf(e, now) {
    if (e.short) return ['Short by ' + e.short, 'warn'];
    if (e.kind === 'task') { if (e.done) return ['Done', 'ok']; const due = parse(e.date).getTime() + (e.start ? mins(e.start) : 1440) * 60000; return now.getTime() > due ? ['Overdue', 'err'] : ['To do', 'info']; }
    if (e.kind === 'reminder') return now.getTime() >= parse(e.date).getTime() + mins(e.start || '00:00') * 60000 ? ['Reminded', 'ok'] : ['Upcoming', 'mute'];
    const d = parse(e.date), today = iso(now);
    if (e.allDay) return e.date < today ? ['Done', 'ok'] : e.date === today ? ['Today', 'info'] : ['Upcoming', 'mute'];
    const s = d.getTime() + mins(e.start) * 60000; let en = d.getTime() + mins(e.end) * 60000; if (mins(e.end) <= mins(e.start)) en += 86400000;
    const t = now.getTime();
    if (t >= en) return e.noShow ? ['No-show', 'err'] : [e.cat === 'appt' ? 'Completed' : 'Done', 'ok'];
    if (t >= s) return [e.block ? 'On duty' : 'In progress', 'info'];
    return ['Upcoming', 'mute'];
  }

  /* ---------- component ---------- */
  function mount(host, opt) {
    opt = opt || {};
    const x = ctxInfo(), now = new Date(), scopes = scopesFor();
    const prefKey = 'orbit.cal.pref.' + x.user;
    let pref = {}; try { pref = JSON.parse(localStorage.getItem(prefKey)) || {}; } catch (e) { pref = {}; }
    const st = {
      scope: scopes.some(s => s.id === opt.scope) ? opt.scope : scopes.some(s => s.id === pref.scope) ? pref.scope : scopes[0].id,
      view: ['day', 'week', 'month'].includes(opt.view) ? opt.view : ['day', 'week', 'month'].includes(pref.view) ? pref.view : 'day',
      sel: parse(opt.date) || new Date(now.getFullYear(), now.getMonth(), now.getDate()),
      hide: new Set(pref.hide || []), ev: opt.ev || null, form: false,
    };
    st.mon = new Date(st.sel.getFullYear(), st.sel.getMonth(), 1);
    const savePref = () => { try { localStorage.setItem(prefKey, JSON.stringify({ scope: st.scope, view: st.view, hide: [...st.hide] })); } catch (e) { /* ignore */ } };
    const cats = () => CAL[st.scope].cats.concat(CAL[st.scope].team ? [] : MY);
    const catOf = k => cats().find(c => c[0] === k) || MINE;
    const visible = list => list.filter(e => !st.hide.has(e.cat));
    const dayEvents = d => visible(eventsOn(st.scope, d, x));
    const evHref = e => R('dashboard.html?view=calendar&date=' + e.date + '&cv=day&scope=' + st.scope + '&ev=' + encodeURIComponent(e.id));
    const timeTxt = e => e.allDay ? (e.kind === 'task' ? 'Due today' : 'All day') : e.kind === 'task' ? 'Due ' + fmtT(e.start) : (e.kind === 'reminder' || !e.end) ? fmtT(e.start) : `${fmtT(e.start)} – ${fmtT(e.end)}${mins(e.end) <= mins(e.start) ? ' (next day)' : ''}`;
    const kIcon = e => { const c = catOf(e.cat); return e.mine && c[3] ? icon(c[3], 'hc-ki') : ''; };
    startAlerts();
    const pill = e => { const [t, k] = statusOf(e, now); return `<span class="hc-st ${k}">${esc(t)}</span>`; };
    const movable = e => !CAL[st.scope].team && !e.block;
    const evAttrs = e => (opt.full ? `data-act="ev" data-id="${esc(e.id)}"` : `href="${evHref(e)}"`) + (movable(e) ? ` draggable="true" data-drag="${esc(e.id)}"` : '');
    const evTag = opt.full ? 'button type="button"' : 'a';
    const evEnd = opt.full ? 'button' : 'a';

    function title() {
      const d = st.sel;
      if (st.view === 'day') return `${DOW[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
      if (st.view === 'week') { const a = addDays(d, -d.getDay()), b = addDays(a, 6); return `${a.getDate()} ${MON[a.getMonth()].slice(0, 3)} – ${b.getDate()} ${MON[b.getMonth()].slice(0, 3)} ${b.getFullYear()}`; }
      return `${MON[d.getMonth()]} ${d.getFullYear()}`;
    }
    function mini() {
      const m = st.mon, start = addDays(m, -m.getDay()), today = iso(now), sel = iso(st.sel);
      const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
      const rows = cells.slice(35).every(c => c.getMonth() !== m.getMonth()) ? cells.slice(0, 35) : cells;
      return `<div class="hc-mini"><div class="hc-mh"><button type="button" class="hc-ib" data-act="mprev" aria-label="Previous month">${icon('chevron-left', 'flip-rtl')}</button><b>${MON[m.getMonth()]} ${m.getFullYear()}</b><button type="button" class="hc-ib" data-act="mnext" aria-label="Next month">${icon('chevron-right', 'flip-rtl')}</button></div>
        <div class="hc-mg" role="grid" aria-label="${MON[m.getMonth()]} ${m.getFullYear()}">${['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(w => `<span class="hc-wd">${w}</span>`).join('')}
        ${rows.map(c => { const k = iso(c), evs = dayEvents(c), cs = [...new Set(evs.map(e => catOf(e.cat)[2]))].slice(0, 3);
          return `<button type="button" data-drop-d="${k}" class="hc-md${c.getMonth() !== m.getMonth() ? ' out' : ''}${k === today ? ' today' : ''}${k === sel ? ' sel' : ''}" data-act="pick" data-d="${k}" aria-label="${c.getDate()} ${MON[c.getMonth()]}${evs.length ? ', ' + evs.length + ' events' : ''}"${k === sel ? ' aria-current="date"' : ''}><span>${c.getDate()}</span><i>${cs.map(cc => `<em class="${cc}"></em>`).join('')}</i></button>`; }).join('')}</div>
        <div class="hc-leg" aria-label="Show or hide event types">${cats().map(([k, n, c]) => `<button type="button" class="hc-lg${st.hide.has(k) ? ' off' : ''}" data-act="cat" data-c="${k}" aria-pressed="${!st.hide.has(k)}">${cats().find(x => x[0] === k)[3] ? `<span class="hc-li ${c}">${icon(cats().find(x => x[0] === k)[3])}</span>` : `<em class="${c}"></em>`}${esc(n)}</button>`).join('')}</div></div>`;
    }
    function dayView() {
      const list = dayEvents(st.sel), isToday = iso(st.sel) === iso(now), nowM = now.getHours() * 60 + now.getMinutes();
      if (!list.length) return `<div class="hc-empty">${icon('calendar-check')}<b>Nothing scheduled</b><span>${CAL[st.scope].team ? 'No sessions on this day.' : 'Enjoy a lighter day.'}${!CAL[st.scope].team ? ' Use Add to put in an event, task or reminder.' : ''}</span></div>`;
      let nowDone = !isToday, html = '';
      list.forEach(e => {
        if (!nowDone && !e.allDay && mins(e.start) > nowM) { html += `<div class="hc-now" aria-label="Now"><span>${fmtT(hm(nowM))}</span></div>`; nowDone = true; }
        const c = catOf(e.cat)[2];
        const tick = e.kind === 'task' ? `<button type="button" class="hc-tick${e.done ? ' on' : ''}" data-act="done" data-id="${esc(e.id)}" aria-pressed="${!!e.done}" title="${e.done ? 'Mark as not done' : 'Mark as done'}" aria-label="${e.done ? 'Mark as not done' : 'Mark as done'}: ${esc(e.title)}">${icon(e.done ? 'circle-check' : 'circle')}</button>` : '';
        html += `<div class="hc-row"${e.allDay || !e.start ? '' : ` data-drop-t="${e.start}"`}><span class="hc-time">${tick}${e.allDay ? (e.kind === 'task' ? 'Today' : 'All day') : fmtT(e.start)}</span><${evTag} class="hc-ev ${c}${e.block ? ' block' : ''}${e.done ? ' done' : ''}${st.ev === e.id ? ' on' : ''}" ${evAttrs(e)}><span class="hc-et"><b>${kIcon(e)}${esc(e.title)}</b><small>${esc(e.sub)}${e.allDay ? '' : ' · ' + esc(timeTxt(e))}</small></span>${pill(e)}</${evEnd}></div>`;
      });
      if (!nowDone) html += `<div class="hc-now" aria-label="Now"><span>${fmtT(hm(nowM))}</span></div>`;
      return `<div class="hc-day">${html}</div>`;
    }
    function weekView() {
      const a = addDays(st.sel, -st.sel.getDay()), today = iso(now);
      return `<div class="hc-week">${Array.from({ length: 7 }, (_, i) => { const d = addDays(a, i), list = dayEvents(d), k = iso(d);
        return `<div class="hc-wc${k === today ? ' today' : ''}${k === iso(st.sel) ? ' sel' : ''}" data-drop-d="${k}"><button type="button" class="hc-wh" data-act="open-day" data-d="${k}"><span>${DOW[d.getDay()].slice(0, 3)}</span><b>${d.getDate()}</b></button>
          ${list.slice(0, 5).map(e => `<${evTag} class="hc-chip ${catOf(e.cat)[2]}" ${evAttrs(e)} title="${esc(e.title + ' · ' + timeTxt(e))}"><small>${kIcon(e)}${e.allDay ? 'All day' : fmtT(e.start)}</small><span>${esc(e.title.replace(/^Dr\. /, ''))}</span></${evEnd}>`).join('')}
          ${list.length > 5 ? `<button type="button" class="hc-more" data-act="open-day" data-d="${k}">+${list.length - 5} more</button>` : ''}${list.length ? '' : '<span class="hc-none">—</span>'}</div>`; }).join('')}</div>`;
    }
    function monthView() {
      const m = new Date(st.sel.getFullYear(), st.sel.getMonth(), 1), start = addDays(m, -m.getDay()), today = iso(now);
      const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i)), rows = cells.slice(35).every(c => c.getMonth() !== m.getMonth()) ? cells.slice(0, 35) : cells;
      return `<div class="hc-month">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(w => `<span class="hc-mwd">${w}</span>`).join('')}
        ${rows.map(d => { const k = iso(d), list = dayEvents(d);
          return `<div class="hc-mc${d.getMonth() !== m.getMonth() ? ' out' : ''}${k === today ? ' today' : ''}${k === iso(st.sel) ? ' sel' : ''}" data-drop-d="${k}"><button type="button" class="hc-mcd" data-act="open-day" data-d="${k}" aria-label="${d.getDate()} ${MON[d.getMonth()]}, ${list.length} events">${d.getDate()}</button>
            ${list.slice(0, 2).map(e => `<${evTag} class="hc-chip sm ${catOf(e.cat)[2]}" ${evAttrs(e)} title="${esc(e.title + ' · ' + timeTxt(e))}">${kIcon(e)}${esc(e.title.replace(/^Dr\. /, ''))}</${evEnd}>`).join('')}
            ${list.length > 2 ? `<button type="button" class="hc-more" data-act="open-day" data-d="${k}">+${list.length - 2} more</button>` : ''}</div>`; }).join('')}</div>`;
    }
    /* Side panel: event details (full calendar), new event form, or the next item and today's counts. */
    function side() {
      if (st.form) return formHtml();
      const all = eventsOn(st.scope, st.sel, x);
      const e = opt.full && st.ev ? findEv(st.ev) : null;
      if (e) {
        const c = catOf(e.cat), a = e.act && allowed(e.act) ? e.act : null;
        return `<div class="hc-side hc-det"><div class="hc-sh"><span class="hc-cat ${c[2]}">${esc(c[1])}</span><button type="button" class="hc-ib" data-act="close" aria-label="Close details">${icon('x')}</button></div>
          <h4>${esc(e.title)}</h4><p class="hc-sub">${esc(e.sub)}</p>
          <dl><dt>${e.kind === 'task' ? 'Due' : 'Date'}</dt><dd>${esc(DOW[parse(e.date).getDay()])}, ${parse(e.date).getDate()} ${MON[parse(e.date).getMonth()]} ${parse(e.date).getFullYear()}</dd><dt>Time</dt><dd>${esc(timeTxt(e))}</dd><dt>Status</dt><dd>${pill(e)}</dd>
            ${e.mine && e.priority ? `<dt>Priority</dt><dd>${esc(e.priority)}</dd>` : ''}${e.mine && e.repeat ? `<dt>Repeats</dt><dd>${esc((REPEATS.find(x => x[0] === e.repeat) || [])[1] || '')}</dd>` : ''}
            ${e.mine && e.location ? `<dt>Location</dt><dd>${esc(e.location)}</dd>` : ''}${e.mine && e.alert != null && e.alert !== '' && e.kind !== 'reminder' ? `<dt>Alert</dt><dd>${esc((ALERTS.find(x => x[0] === String(e.alert)) || [])[1] || '')}</dd>` : ''}
            ${e.notes ? `<dt>Notes</dt><dd>${esc(e.notes)}</dd>` : ''}${e.movedFrom ? `<dt>Moved from</dt><dd>${esc(e.movedFrom)}</dd>` : ''}</dl>
          <div class="hc-acts">${a ? `<a class="btn primary sm" href="${a.href}">${esc(a.label)} ${icon('arrow-right', 'flip-rtl')}</a>` : ''}
            ${e.kind === 'task' ? `<button type="button" class="btn ${e.done ? '' : 'primary '}sm" data-act="done" data-id="${esc(e.id)}">${icon(e.done ? 'rotate-ccw' : 'check')} ${e.done ? 'Mark as not done' : 'Mark as done'}</button>` : ''}
            ${e.movedFrom ? `<button type="button" class="btn sm" data-act="unmove" data-id="${esc(e.id)}">${icon('rotate-ccw')} Move back</button>` : ''}
            ${e.mine ? `<button type="button" class="btn sm" data-act="edit" data-id="${esc(e.id)}">${icon('pencil')} Edit</button><button type="button" class="btn sm" data-act="del" data-id="${esc(e.id)}">${icon('trash-2')} Delete</button>` : ''}</div></div>`;
      }
      const today = iso(st.sel) === iso(now), nowM = now.getHours() * 60 + now.getMinutes();
      const timed = visible(all).filter(v => !v.allDay && !v.block);
      const next = today ? timed.find(v => mins(v.start) >= nowM) || timed.find(v => statusOf(v, now)[0] === 'In progress') : timed[0];
      const counts = cats().map(([k, n, c]) => [n, c, all.filter(v => v.cat === k).length]).filter(v => v[2]);
      const done = today ? all.filter(v => statusOf(v, now)[1] === 'ok').length : 0;
      return `<div class="hc-side"><div class="hc-nl">${today ? 'Next up' : 'First item'}</div>
        ${next ? `<${evTag} class="hc-next ${catOf(next.cat)[2]}" ${evAttrs(next)}><small>${esc(timeTxt(next))}${today && mins(next.start) > nowM ? ` · in ${inTxt(mins(next.start) - nowM)}` : ''}</small><b>${esc(next.title)}</b><span>${esc(next.sub)}</span></${evEnd}>` : `<div class="hc-next none"><b>${all.length ? 'Nothing more today' : 'Free day'}</b><span>${all.length ? 'Everything on your list has started or finished.' : 'No items on this day.'}</span></div>`}
        <div class="hc-nl">${today ? 'Today' : 'This day'} at a glance</div>
        <ul class="hc-cnt">${counts.map(([n, c, k]) => `<li><em class="${c}"></em><span>${esc(n)}</span><b>${k}</b></li>`).join('') || '<li class="mute"><span>No items</span></li>'}${today && all.length ? `<li class="tot"><span>Done so far</span><b>${done} of ${all.length}</b></li>` : ''}</ul></div>`;
    }
    const inTxt = m => m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '');
    function findEv(id) {
      const mv = movedAll()[id]; if (mv) return mv;
      const m = mineAll().find(v => v.id === id); if (m) return mineEv(m, occurs(m, iso(st.sel)) ? iso(st.sel) : m.date, st.scope);
      const d = parse(String(id).split('-').slice(1, 4).join('-')) || st.sel; return eventsOn(st.scope, d, x).find(e => e.id === id) || null;
    }
    /* Add or edit: an event, a task, a reminder or another entry. Fields follow the kind chosen. */
    function formHtml() {
      const m = st.form && st.form.id ? mineAll().find(v => v.id === st.form.id) : null, k = (m && m.kind) || (st.form && st.form.kind) || 'event';
      const v = (f, d) => esc(m && m[f] != null ? String(m[f]) : d);
      const opts = (list, cur) => list.map(([val, t]) => `<option value="${val}"${String(cur == null ? '' : cur) === val ? ' selected' : ''}>${esc(t)}</option>`).join('');
      const only = ks => `data-k="${ks}"${ks.split(' ').includes(k) ? '' : ' hidden'}`;
      return `<form class="hc-side hc-form" id="hcForm" novalidate data-kind="${k}"><div class="hc-sh"><b>${m ? 'Edit' : 'Add to calendar'}</b><button type="button" class="hc-ib" data-act="close" aria-label="Close">${icon('x')}</button></div>
        <div class="hc-kinds" role="radiogroup" aria-label="What to add">${[['event', 'Event', 'calendar-plus'], ['task', 'Task', 'square-check'], ['reminder', 'Reminder', 'bell'], ['other', 'Other', 'bookmark']].map(([kk, t, ic]) =>
          `<label class="hc-kind"><input type="radio" name="hfKind" value="${kk}"${kk === k ? ' checked' : ''}>${icon(ic)}<span>${t}</span></label>`).join('')}</div>
        <div class="field"><label for="hfT">Title<span class="req">*</span></label><input class="input" id="hfT" maxlength="80" value="${v('title', '')}" placeholder="For example: Department meeting"><div class="err hidden" data-err="hfT">Enter a title.</div></div>
        <div class="field" ${only('other')}><label for="hfY">Type</label><input class="input" id="hfY" maxlength="40" value="${v('type', '')}" placeholder="For example: Training, Leave, Conference"></div>
        <div class="field"><label for="hfD"><span ${only('event reminder other')}>Date</span><span ${only('task')}>Due date</span><span class="req">*</span></label><input class="input" type="date" id="hfD" value="${v('date', iso(st.sel))}"></div>
        <div class="hc-two" ${only('event other')}><div class="field"><label for="hfS">Start</label><input class="input" type="time" id="hfS" value="${v('start', '09:00')}"></div><div class="field"><label for="hfE">End</label><input class="input" type="time" id="hfE" value="${v('end', '09:30')}"></div></div>
        <div class="err hidden" data-err="hfE">The end time must be after the start time.</div>
        <label class="hc-chk" ${only('event other')}><input type="checkbox" id="hfA"${m && m.allDay ? ' checked' : ''}> All day</label>
        <div class="field" ${only('task reminder')}><label for="hfS2"><span ${only('task')}>Due time (optional)</span><span ${only('reminder')}>Time<span class="req">*</span></span></label><input class="input" type="time" id="hfS2" value="${v('start', k === 'reminder' ? '09:00' : '')}"><div class="err hidden" data-err="hfS2">Choose a time for the reminder.</div></div>
        <div class="field" ${only('task')}><label for="hfP">Priority</label><select class="input" id="hfP">${opts([['Low', 'Low'], ['Normal', 'Normal'], ['High', 'High']], m ? m.priority : 'Normal')}</select></div>
        <div class="field" ${only('event reminder other')}><label for="hfR">Repeat</label><select class="input" id="hfR">${opts(REPEATS, m ? m.repeat : '')}</select></div>
        <div class="field" ${only('event other')}><label for="hfL">Location</label><input class="input" id="hfL" maxlength="60" value="${v('location', '')}" placeholder="Room, ward or online"></div>
        <div class="field" ${only('event task other')}><label for="hfAl">Alert</label><select class="input" id="hfAl">${opts(ALERTS, m ? m.alert : '15')}</select></div>
        <div class="field"><label for="hfN">Notes</label><textarea class="input" id="hfN" rows="2" maxlength="300">${v('notes', '')}</textarea></div>
        <div class="hc-acts"><button class="btn primary sm" type="submit">${icon('check')} ${m ? 'Save changes' : 'Add'}</button><button class="btn sm" type="button" data-act="close">Cancel</button></div></form>`;
    }
    function render() {
      const sc = scopes.length > 1 ? `<label class="hc-scope"><span>Showing</span><select class="input" data-act="scope" aria-label="Calendar to show">${scopes.map(s => `<option value="${s.id}"${s.id === st.scope ? ' selected' : ''}>${esc(s.label)}</option>`).join('')}</select></label>` : '';
      const add = CAL[st.scope].team ? '' : `<button type="button" class="btn primary sm hc-add" data-act="new">${icon('plus')} Add</button>`;
      host.innerHTML = `<div class="hc-h"><h3>${opt.full ? 'Schedule' : 'Calendar'}</h3>${sc}<span class="grow"></span>
          <div class="hc-nav"><button type="button" class="hc-ib" data-act="prev" aria-label="Previous">${icon('chevron-left', 'flip-rtl')}</button><button type="button" class="hc-today" data-act="today">Today</button><button type="button" class="hc-ib" data-act="next" aria-label="Next">${icon('chevron-right', 'flip-rtl')}</button><b class="hc-title" aria-live="polite">${esc(title())}</b></div>
          <div class="hc-views" role="tablist" aria-label="Calendar view">${[['day', 'Day'], ['week', 'Week'], ['month', 'Month']].map(([k, t]) => `<button type="button" role="tab" data-act="view" data-v="${k}" aria-selected="${st.view === k}">${t}</button>`).join('')}</div>
          ${add}${opt.full ? '' : `<a class="dc-link" title="View full calendar" href="${R('dashboard.html?view=calendar&cv=' + st.view + '&date=' + iso(st.sel) + '&scope=' + st.scope)}">View full calendar ${icon('arrow-right', 'flip-rtl')}</a>`}</div>
        <div class="hc-body ${st.view}${st.form ? ' has-form' : ''}">${mini()}<div class="hc-main">${st.view === 'day' ? dayView() : st.view === 'week' ? weekView() : monthView()}</div>${side()}</div>`;
      if (opt.full) { const q = new URLSearchParams(location.search); q.set('date', iso(st.sel)); q.set('cv', st.view); q.set('scope', st.scope); if (st.ev) q.set('ev', st.ev); else q.delete('ev'); history.replaceState(null, '', '?' + q.toString()); }
      if (st.view === 'day') { const n = host.querySelector('.hc-now') || host.querySelector('.hc-ev.on'); const box = host.querySelector('.hc-day'); if (n && box) box.scrollTop = Math.max(0, n.offsetTop - box.offsetTop - 60); }
      const f = host.querySelector('#hcForm'); if (f) bindForm(f);
    }
    function bindForm(f) {
      const $f = q => f.querySelector(q), all = $f('#hfA'), s = $f('#hfS'), e = $f('#hfE');
      const kind = () => (f.querySelector('input[name="hfKind"]:checked') || {}).value || 'event';
      const sync = () => { const k = kind(); f.dataset.kind = k; f.querySelectorAll('[data-k]').forEach(el => { el.hidden = !el.dataset.k.split(' ').includes(k); }); s.disabled = e.disabled = all.checked; };
      f.querySelectorAll('input[name="hfKind"]').forEach(r0 => r0.addEventListener('change', () => { if (kind() === 'reminder' && !$f('#hfS2').value) $f('#hfS2').value = '09:00'; sync(); }));
      all.addEventListener('change', sync); sync();
      $f('#hfT').focus();
      f.addEventListener('submit', ev2 => {
        ev2.preventDefault();
        const k = kind(), t = $f('#hfT').value.trim(), d = $f('#hfD').value, timed = k === 'event' || k === 'other', t2 = $f('#hfS2').value;
        const bad = !t, badT = timed && !all.checked && (!s.value || !e.value || mins(e.value) <= mins(s.value)), badR = k === 'reminder' && !t2;
        $f('[data-err=hfT]').classList.toggle('hidden', !bad); $f('#hfT').classList.toggle('bad', bad);
        $f('[data-err=hfE]').classList.toggle('hidden', !badT); $f('[data-err=hfS2]').classList.toggle('hidden', !badR);
        if (bad || badT || badR || !parse(d)) return;
        const old = st.form && st.form.id ? mineAll().find(v => v.id === st.form.id) : null;
        const item = { id: old ? old.id : 'mine-' + d + '-' + Date.now().toString(36), kind: k, date: d, title: t, notes: $f('#hfN').value.trim(),
          start: timed ? (all.checked ? '' : s.value) : t2, end: timed && !all.checked ? e.value : '', allDay: timed ? all.checked : (k === 'task' && !t2),
          priority: k === 'task' ? $f('#hfP').value : '', repeat: k === 'task' ? '' : $f('#hfR').value, location: timed ? $f('#hfL').value.trim() : '',
          type: k === 'other' ? $f('#hfY').value.trim() : '', alert: k === 'reminder' ? '0' : $f('#hfAl').value, done: old ? !!old.done : false };
        mineSave(old ? mineAll().map(v => v.id === old.id ? item : v) : mineAll().concat([item]));
        st.form = false; st.sel = parse(d); st.mon = new Date(st.sel.getFullYear(), st.sel.getMonth(), 1); st.ev = opt.full ? item.id : null; st.view = 'day'; st.hide.delete(KIND_CAT[k]);
        render(); UI.toast(old ? `"${t}" updated.` : `${KIND_NAME[k]} "${t}" added to your calendar.`);
      });
    }
    function shift(n) {
      const d = st.sel;
      st.sel = st.view === 'day' ? addDays(d, n) : st.view === 'week' ? addDays(d, 7 * n) : new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), 28));
      st.mon = new Date(st.sel.getFullYear(), st.sel.getMonth(), 1); st.ev = null;
    }
    host.addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b || !host.contains(b) || b.tagName === 'SELECT') return;
      const a = b.dataset.act;
      if (a === 'prev') shift(-1); else if (a === 'next') shift(1);
      else if (a === 'today') { st.sel = new Date(now.getFullYear(), now.getMonth(), now.getDate()); st.mon = new Date(st.sel.getFullYear(), st.sel.getMonth(), 1); st.ev = null; }
      else if (a === 'view') { st.view = b.dataset.v; savePref(); }
      else if (a === 'mprev' || a === 'mnext') st.mon = new Date(st.mon.getFullYear(), st.mon.getMonth() + (a === 'mprev' ? -1 : 1), 1);
      else if (a === 'pick') { st.sel = parse(b.dataset.d); st.mon = new Date(st.sel.getFullYear(), st.sel.getMonth(), 1); st.ev = null; }
      else if (a === 'open-day') { st.sel = parse(b.dataset.d); st.mon = new Date(st.sel.getFullYear(), st.sel.getMonth(), 1); st.view = 'day'; st.ev = null; savePref(); }
      else if (a === 'cat') { const k = b.dataset.c; if (st.hide.has(k)) st.hide.delete(k); else st.hide.add(k); savePref(); }
      else if (a === 'ev') { st.ev = b.dataset.id; st.form = false; }
      else if (a === 'close') { st.ev = null; st.form = false; }
      else if (a === 'new') { st.form = { kind: 'event' }; st.ev = null; }
      else if (a === 'edit') { st.form = { id: b.dataset.id }; }
      else if (a === 'unmove') { const mv = movedAll(), o = mv[b.dataset.id]; delete mv[b.dataset.id]; movedSave(mv); st.ev = null; render(); UI.toast(`"${o ? o.title : 'Item'}" is back at its original time.`); return; }
      else if (a === 'done') { const id = b.dataset.id; let nowDone = false; mineSave(mineAll().map(m => m.id === id ? Object.assign({}, m, { done: (nowDone = !m.done) }) : m)); render();
        UI.toast(nowDone ? 'Task marked as done.' : 'Task marked as not done.'); const f = host.querySelector(`[data-act="done"][data-id="${id}"]`); if (f) f.focus(); return; }
      else if (a === 'del') { const id = b.dataset.id; const it = mineAll().find(m => m.id === id);
        const kn = KIND_NAME[(it && it.kind) || 'event'].toLowerCase();
        UI.confirm({ title: `Delete this ${kn}?`, body: it ? `"${esc(it.title)}" is removed from your calendar${it.repeat ? ', including every repeat' : ''}.` : '', confirm: 'Delete', tone: 'danger', onConfirm: () => { mineSave(mineAll().filter(m => m.id !== id)); st.ev = null; render(); UI.toast(`${kn.charAt(0).toUpperCase() + kn.slice(1)} deleted.`); } }); return; }
      else return;
      render();
      const f = host.querySelector(`[data-act="${a}"]${b.dataset.v ? `[data-v="${b.dataset.v}"]` : ''}${b.dataset.d ? `[data-d="${b.dataset.d}"]` : ''}${b.dataset.c ? `[data-c="${b.dataset.c}"]` : ''}`);
      if (f && a !== 'ev' && a !== 'new' && a !== 'edit') f.focus();
    });
    /* Drag and drop: drop on a day (week, month or mini month) to change the date, or on a row of the day view to take its time. */
    let dragging = null;
    const dayLabel = k => { const d = parse(k); return `${DOW[d.getDay()].slice(0, 3)} ${d.getDate()} ${MON[d.getMonth()].slice(0, 3)}`; };
    const clearDrop = () => { host.classList.remove('hc-dragging'); host.querySelectorAll('.hc-drop-on, .hc-drag-src').forEach(el => el.classList.remove('hc-drop-on', 'hc-drag-src')); };
    host.addEventListener('dragstart', e => {
      const el = e.target.closest && e.target.closest('[data-drag]'); if (!el || !host.contains(el)) return;
      dragging = el.dataset.drag; e.stopPropagation(); e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', 'calendar:' + dragging); } catch (x) { /* older browsers */ }
      requestAnimationFrame(() => { el.classList.add('hc-drag-src'); host.classList.add('hc-dragging'); });
    });
    host.addEventListener('dragend', () => { dragging = null; clearDrop(); });
    host.addEventListener('dragover', e => {
      if (!dragging) return; const t = e.target.closest('[data-drop-d], [data-drop-t]'); if (!t || !host.contains(t)) return;
      e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'move';
      host.querySelectorAll('.hc-drop-on').forEach(el => { if (el !== t) el.classList.remove('hc-drop-on'); }); t.classList.add('hc-drop-on');
    });
    host.addEventListener('drop', e => {
      if (!dragging) return; const t = e.target.closest('[data-drop-d], [data-drop-t]'); if (!t || !host.contains(t)) return;
      e.preventDefault(); e.stopPropagation();
      const id = dragging; dragging = null; clearDrop();
      const ev0 = findEv(id); if (!ev0) return;
      const date = t.dataset.dropD || iso(st.sel), start = t.dataset.dropT || ev0.start || '';
      if (date === ev0.date && start === (ev0.start || '')) return;
      const dur = ev0.end && ev0.start ? ((mins(ev0.end) - mins(ev0.start)) + 1440) % 1440 : 0, end = ev0.end ? hm(mins(start) + dur) : '';
      const when = `${dayLabel(date)}${start && !ev0.allDay ? ', ' + fmtT(start) : ''}`;
      if (ev0.mine) mineSave(mineAll().map(m => m.id === id ? Object.assign({}, m, { date, start: ev0.allDay ? m.start : start, end: ev0.allDay ? m.end : (m.end ? end : '') }) : m));
      else { const mv = movedAll(), orig = mv[id] ? mv[id].movedFrom : `${dayLabel(ev0.date)}${ev0.start ? ', ' + fmtT(ev0.start) : ''}`;
        mv[id] = Object.assign({}, ev0, { date, start: ev0.allDay ? ev0.start : start, end: ev0.allDay ? ev0.end : end, movedFrom: orig }); delete mv[id].status; delete mv[id].href; movedSave(mv); }
      render(); UI.toast(`"${ev0.title}" moved to ${when}.`);
    });
    host.addEventListener('change', e => { if (e.target.matches('select[data-act="scope"]')) { st.scope = e.target.value; st.ev = null; st.form = false; savePref(); render(); const s = host.querySelector('select[data-act="scope"]'); if (s) s.focus(); } });
    host.addEventListener('keydown', e => {
      if (e.target.closest('input,select,textarea')) return;
      if (e.key === 'ArrowLeft' && e.altKey) { shift(-1); render(); }
      if (e.key === 'ArrowRight' && e.altKey) { shift(1); render(); }
    });
    render();
  }

  /* Today's events for a calendar, with their status: the role dashboards count from these so both agree. */
  function dayEvents(scope, date) {
    const now = new Date(), d = date || new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return eventsOn(scope, d, ctxInfo()).map(e => Object.assign({}, e, { status: statusOf(e, now), href: allowed(e.act) ? e.act.href : '' }));
  }
  window.HomeCal = { mount, rolesOfUser, dayEvents, ctxInfo, CAL };
})();
