/* Hospital workspace: the working lists behind every module screen (Reception, EMR, Lab, Pharmacy, ...).
 * Everything is driven by the hospital's own masters (catalogues): wards and beds, clinics, doctors, clinic
 * sessions and leave, tests, exams, drugs, payers, items, suppliers, services, shifts and more. A hospital
 * changes its masters and every screen follows: new beds appear on the bed board, a new doctor session opens
 * booking slots in the calendar, a new test can be ordered, a deactivated drug can no longer be chosen.
 * - Each screen has a record type (kind), a status flow and the actions the signed-in role may take
 *   (New needs "add"; moving a record on needs add, edit, verify or approve; Cancel needs "cancel").
 * - Records are kept per hospital in this browser, so work done on one screen is there on the next visit.
 * - Screens are connected: checking in an appointment opens the OPD visit, completing a consultation raises
 *   the bill, admitting fills a bed and creates the admission, discharging frees the bed for cleaning.
 * - Live activity (live.js) uses the same functions, so lists, overviews, Home and notifications agree. */
(function () {
  const { esc } = UI;

  /* ---------- seed values (each hospital starts with these and changes them in its masters) ---------- */
  const FIRST_M = ['Ahmad', 'Mohammed', 'Abdullah', 'Khaled', 'Yousef', 'Fahad', 'Omar', 'Ali', 'Hamad', 'Saad', 'Faisal', 'Bader', 'Nasser', 'Rakesh', 'Joseph', 'Imran', 'Tariq', 'Sami', 'Hussain', 'Mishal'];
  const FIRST_F = ['Fatima', 'Noura', 'Maryam', 'Aisha', 'Sara', 'Dana', 'Hessa', 'Latifa', 'Reem', 'Asma', 'Priya', 'Mary', 'Zainab', 'Shaikha', 'Lulwa', 'Amna', 'Huda', 'Rana', 'Anjali', 'Grace'];
  const LAST = ['Al-Mutairi', 'Al-Azmi', 'Al-Rashidi', 'Al-Enezi', 'Al-Ajmi', 'Al-Shammari', 'Al-Kandari', 'Al-Hajri', 'Al-Otaibi', 'Al-Saleh', 'Karam', 'Haddad', 'Nair', 'Thomas', 'Khan', 'Hussain', 'Al-Fadhli', 'Al-Dosari', 'Mathew', 'Al-Shatti'];
  const NAT = ['Kuwaiti', 'Kuwaiti', 'Kuwaiti', 'Kuwaiti', 'Egyptian', 'Indian', 'Filipino', 'Syrian', 'Jordanian', 'Saudi', 'Pakistani', 'Lebanese'];
  const NURSES = ['Aisha Rahman', 'Mary Joseph', 'Grace Thomas', 'Noura Al-Enezi', 'Anjali Nair', 'Huda Saleh', 'Liza Fernandes', 'Maha Al-Otaibi'];
  const STAFF = ['Mona Al-Saleh', 'Yousef Karam', 'Rakesh Pillai', 'Dana Al-Hajri', 'Imran Khan', 'Latifa Al-Azmi', 'George Varghese', 'Asma Al-Dosari'];
  const DEPTS = ['Emergency', 'Internal Medicine', 'Surgery', 'ICU', 'Radiology', 'Laboratory', 'Pharmacy', 'Nursing', 'Finance', 'Front office', 'Stores', 'HR'];
  const NURSE_TASKS = ['IV antibiotic due', 'Blood glucose check', 'Wound dressing', 'Catheter care', 'Turn patient (2-hourly)', 'Pre-operative checklist', 'Sample collection', 'Fluid balance review'];
  const COMPLAINTS = ['Chest pain', 'Shortness of breath', 'Abdominal pain', 'Fever', 'Road traffic accident', 'Fall injury', 'Headache', 'Allergic reaction', 'Fracture suspected', 'Dizziness'];
  const LAB_CRIT = [['Potassium', '6.8 mmol/L'], ['Haemoglobin', '5.9 g/dL'], ['Glucose', '2.1 mmol/L'], ['Troponin I', '2.4 ng/mL'], ['Sodium', '118 mmol/L'], ['Platelets', '18 x10⁹/L'], ['INR', '6.1']];
  const RAD_CRIT = [['CT head', 'Acute subdural haematoma'], ['Chest X-ray', 'Tension pneumothorax'], ['CT chest', 'Pulmonary embolism'], ['Ultrasound abdomen', 'Free fluid, suspected rupture']];
  const LOCS = ['Medical ward', 'Surgical ward', 'ICU', 'Emergency', 'OPD Cardiology', 'Pharmacy', 'Laboratory', 'Radiology'];
  const GROUPS = ['All', 'Consultation', 'Lab', 'Radiology', 'Pharmacy', 'Bed', 'Services'];
  const LABFLOW = ['Ordered', 'Collected', 'Received', 'Resulted', 'Validated', 'Sent'];
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const REPORTS = {
    reception: ['Daily registrations', 'OPD visits by clinic', 'ER arrivals and triage', 'Admissions and discharges', 'Cashier shift summary'],
    appointments: ['Appointments by doctor', 'No-show analysis', 'Call centre performance', 'Slot utilisation'],
    emr: ['Consultations by doctor', 'Orders by type', 'Prescriptions issued', 'Referral tracking'],
    nursing: ['Nursing workload by ward', 'Medication administration compliance', 'Falls and pressure injury risk', 'Handover completion'],
    lab: ['Tests by department', 'Turnaround time', 'Critical results log', 'Rejected samples'],
    radiology: ['Exams by modality', 'Reporting turnaround', 'Critical findings log', 'Radiologist workload'],
    pharmacy: ['Dispensing summary', 'Controlled drug balance', 'Near-expiry stock', 'Counter sales'],
    incident: ['Incidents by category', 'Open investigations', 'Severity trend'],
    insurance: ['Claims by payer', 'Rejection reasons', 'Pre-authorization turnaround', 'Outstanding remittance'],
    material: ['Stock valuation', 'Purchase orders by supplier', 'Below minimum level', 'Consumption by department'],
    finance: ['Revenue by department', 'Collections by mode', 'Receivables ageing', 'Cost center profitability', 'Trial balance'],
    hr: ['Headcount by department', 'Attendance exceptions', 'Leave balance', 'Payroll summary', 'Licence expiry'],
    experience: ['Satisfaction score trend', 'Feedback by topic', 'Survey responses'],
  };

  /* ---------- seeded random numbers: the same hospital always opens with the same records ---------- */
  function rng(seed) { let a = 0; for (const ch of String(seed)) a = (Math.imul(a, 31) + ch.charCodeAt(0)) | 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  let R0 = Math.random;
  const pick = (a, r) => a.length ? a[Math.floor((r || R0)() * a.length)] : '';
  const int = (lo, hi, r) => lo + Math.floor((r || R0)() * (hi - lo + 1));
  const kwd = n => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  const two = n => String(n).padStart(2, '0');
  const ds = d => d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  const today = () => ds(new Date());
  const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return ds(d); };
  const mins = t => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
  const hhmm = m => two(Math.floor(m / 60)) + ':' + two(m % 60);
  const atOf = (date, time) => new Date(date + 'T' + time + ':00').getTime();

  /* ---------- store (per hospital) ---------- */
  const coId = () => { const s = UI.session(); return (s && s.ctx && s.ctx.companyId) || 'none'; };
  const KEY = () => 'orbit.ws.v1.' + coId();
  let ST = null, stCo = null;
  function load() {
    if (ST && stCo === coId()) return ST;
    stCo = coId();
    try { ST = JSON.parse(localStorage.getItem(KEY())); } catch (e) { ST = null; }
    if (!ST || !ST.v) ST = { v: 1, day: '', patients: [], s: {}, seq: {} };
    ST.cat = ST.cat || {};
    /* v2: lab, pharmacy and billing work from shared, connected records (order stream, stock batches, charges). */
    if (ST.v < 2) { Object.keys(ST.s).forEach(k => { if (/^(lab\.|pharmacy\.|finance\.bill|reception\.cashier|emr\.consult\.(rx|orders)|insurance\.claims|radiology\.orders)/.test(k)) delete ST.s[k]; }); delete ST.stock; ST.charges = []; ST.v = 2; }
    const d = today();
    if (ST.day !== d) { ST.day = d; Object.keys(ST.s).forEach(k => { ST.s[k] = ST.s[k].filter(x => x.keep); }); }
    if (!ST.patients.length) { const r = rng('pt' + stCo); for (let i = 0; i < 80; i++) ST.patients.push(person(r, 100231 + i * 37)); }
    return ST;
  }
  function save() { try { localStorage.setItem(KEY(), JSON.stringify(ST)); } catch (e) { /* storage full: keep the newest records */ Object.keys(ST.s).forEach(k => { ST.s[k] = ST.s[k].slice(0, 25); }); if (ST.appts) ST.appts = ST.appts.filter(a => a.date >= addDays(today(), -2)); try { localStorage.setItem(KEY(), JSON.stringify(ST)); } catch (e2) {} } }
  function person(r, mrnNo) {
    const f = r() < 0.5, nm = pick(f ? FIRST_F : FIRST_M, r) + ' ' + pick(LAST, r);
    return { mrn: 'MRN' + String(mrnNo || int(100000, 999999, r)), name: nm, sex: f ? 'F' : 'M', age: int(1, 86, r), mobile: '+965 ' + int(5, 9, r) + String(int(1000000, 9999999, r)), nat: pick(NAT, r), payer: r() < 0.55 ? 'SELF' : pick(['GIG', 'WARBA', 'KIC', 'AXA', 'WETHAQ', 'AHLEIA'], r) };
  }
  function nextNo(pre) { load(); ST.seq[pre] = (ST.seq[pre] || int(1200, 4800)) + 1; return pre + '-' + ST.seq[pre]; }
  const who = () => { const u = UI.session() ? UI.L.user(UI.session().userId) : null; return u ? u.displayName : 'System'; };

  /* =====================================================================
   * MASTERS (catalogues). Field: [key, label, type, options]
   * type: code | text | num | money | sel | cat (code of a row in another catalogue) | bool | time | date | days
   * ===================================================================== */
  const CATS = {};
  const CODE = ['code', 'Code', 'code'], NAME = ['name', 'Name', 'text'];
  function C_(id, o) { CATS[id] = Object.assign({ id, mod: id.split('.')[0], icon: 'list', noun: 'entry' }, o); }
  C_('reception.clinics', { name: 'Clinics', icon: 'stethoscope', noun: 'clinic', f: [CODE, NAME, ['floor', 'Floor', 'text'], ['ext', 'Extension', 'text']],
    rows: [['CARD', 'Cardiology', '1', '1101'], ['ORTH', 'Orthopaedics', '1', '1102'], ['PAED', 'Paediatrics', 'G', '1001'], ['IM', 'Internal Medicine', '2', '1201'], ['ENT', 'ENT', '2', '1202'], ['DERM', 'Dermatology', '2', '1203'], ['OBG', 'Obstetrics and Gynaecology', '3', '1301'], ['OPH', 'Ophthalmology', '3', '1302'], ['SURG', 'General Surgery', '1', '1103'], ['NEUR', 'Neurology', '2', '1204']] });
  C_('reception.wards', { name: 'Wards', icon: 'door-open', noun: 'ward', f: [CODE, NAME, ['type', 'Type', 'sel', ['General', 'ICU', 'Maternity', 'Paediatric', 'Private', 'Day care']], ['floor', 'Floor', 'text'], ['gender', 'Gender', 'sel', ['Mixed', 'Male', 'Female']], ['rate', 'Bed charge per day (KWD)', 'money']],
    rows: [['M', 'Medical ward', 'General', '2', 'Mixed', 25], ['S', 'Surgical ward', 'General', '3', 'Mixed', 30], ['MT', 'Maternity', 'Maternity', '4', 'Female', 35], ['ICU', 'ICU', 'ICU', '1', 'Mixed', 120], ['P', 'Paediatric ward', 'Paediatric', '2', 'Mixed', 28]] });
  C_('reception.beds', { name: 'Beds', icon: 'bed', noun: 'bed', bulk: true, f: [['code', 'Bed code', 'code'], ['ward', 'Ward', 'cat', 'reception.wards'], ['room', 'Room', 'text'], ['cls', 'Bed class', 'sel', ['Standard', 'Semi-private', 'Private', 'ICU', 'Isolation']], ['oxygen', 'Oxygen point', 'bool']],
    rows: () => [['M', 16], ['S', 14], ['MT', 10], ['ICU', 8], ['P', 10]].reduce((l, [w, n]) => l.concat(Array.from({ length: n }, (_, i) => [w + '-' + (i + 1), w, w + (200 + Math.ceil((i + 1) / 2)), w === 'ICU' ? 'ICU' : w === 'MT' ? (i < 4 ? 'Private' : 'Semi-private') : i % 5 === 4 ? 'Isolation' : i % 3 === 0 ? 'Semi-private' : 'Standard', true])), []) });
  C_('reception.visittypes', { name: 'Visit types', icon: 'clipboard-list', noun: 'visit type', f: [CODE, NAME, ['mins', 'Minutes', 'num'], ['fee', 'Fee (KWD)', 'money']],
    rows: [['GEN', 'General consultation', 15, 15], ['FUP', 'Follow-up', 10, 10], ['ER', 'Emergency', 30, 25], ['DC', 'Day care', 120, 60], ['HC', 'Health check', 45, 40], ['VAC', 'Vaccination', 10, 5]] });
  C_('appointments.doctors', { name: 'Doctors', icon: 'user-round', noun: 'doctor', f: [CODE, NAME, ['clinic', 'Clinic', 'cat', 'reception.clinics'], ['fee', 'Consultation fee (KWD)', 'money'], ['lic', 'Licence number', 'text']],
    rows: [['DR01', 'Dr. Faisal Al-Rashidi', 'CARD', 25, 'MOH-11842'], ['DR02', 'Dr. Mona Haddad', 'PAED', 20, 'MOH-12093'], ['DR03', 'Dr. Suresh Nair', 'ORTH', 25, 'MOH-10457'], ['DR04', 'Dr. Hessa Al-Mutairi', 'OBG', 25, 'MOH-13310'], ['DR05', 'Dr. Omar Karam', 'IM', 20, 'MOH-10982'],
      ['DR06', 'Dr. Leila Mansour', 'DERM', 20, 'MOH-14211'], ['DR07', 'Dr. Ahmed Fathy', 'ENT', 20, 'MOH-12776'], ['DR08', 'Dr. Reem Al-Kandari', 'OPH', 25, 'MOH-15024'], ['DR09', 'Dr. Joseph Mathew', 'SURG', 30, 'MOH-11368'], ['DR10', 'Dr. Sara Al-Ajmi', 'NEUR', 30, 'MOH-16540']] });
  C_('appointments.types', { name: 'Appointment types', icon: 'calendar-plus', noun: 'appointment type', f: [CODE, NAME, ['color', 'Colour', 'sel', ['Blue', 'Teal', 'Aqua', 'Sage', 'Navy']]],
    rows: [['NEW', 'New consultation', 'Blue'], ['FUP', 'Follow-up', 'Teal'], ['RES', 'Review of results', 'Aqua'], ['PROC', 'Procedure', 'Navy'], ['TELE', 'Teleconsultation', 'Sage']] });
  C_('appointments.sessions', { name: 'Clinic sessions', icon: 'calendar-range', noun: 'session', hide: true, f: [['doctor', 'Doctor', 'cat', 'appointments.doctors'], ['days', 'Days', 'days'], ['start', 'Starts', 'time'], ['end', 'Ends', 'time'], ['slot', 'Slot (minutes)', 'num'], ['room', 'Room', 'text']],
    rows: () => { const out = []; for (let i = 1; i <= 10; i++) { const dc = 'DR' + two(i);
      out.push([dc, i % 3 === 0 ? 'Sun,Mon,Tue' : i % 3 === 1 ? 'Sun,Tue,Wed,Thu' : 'Mon,Wed,Thu', i % 2 ? '08:00' : '09:00', i % 2 ? '12:00' : '13:00', i % 4 === 0 ? 20 : 15, 'Room ' + (100 + i)]);
      out.push([dc, i % 2 ? 'Mon,Wed,Fri' : 'Sat,Tue,Thu,Fri', '16:00', i % 2 ? '19:00' : '20:00', 15, 'Room ' + (100 + i)]); } return out; } });
  C_('appointments.leaves', { name: 'Doctor leave', icon: 'plane', noun: 'leave', hide: true, f: [['doctor', 'Doctor', 'cat', 'appointments.doctors'], ['from', 'From', 'date'], ['to', 'To', 'date'], ['reason', 'Reason', 'text']],
    rows: () => [['DR06', addDays(today(), 4), addDays(today(), 6), 'Conference']] });
  C_('emr.templates', { name: 'Clinical templates', icon: 'file-heart', noun: 'template', f: [CODE, NAME, ['clinic', 'Clinic', 'cat', 'reception.clinics']],
    rows: [['GEN', 'General consultation', 'IM'], ['DM', 'Diabetes follow-up', 'IM'], ['ANC', 'Antenatal visit', 'OBG'], ['PREOP', 'Pre-operative assessment', 'SURG'], ['GROW', 'Paediatric growth check', 'PAED'], ['CHEST', 'Chest pain assessment', 'CARD']] });
  C_('emr.diagnoses', { name: 'Diagnosis favourites', icon: 'list-checks', noun: 'diagnosis', f: [['code', 'ICD-10 code', 'code'], NAME],
    rows: [['I10', 'Essential hypertension'], ['E11.9', 'Type 2 diabetes mellitus'], ['J06.9', 'Upper respiratory infection'], ['M54.5', 'Low back pain'], ['K21.9', 'Gastro-oesophageal reflux'], ['N39.0', 'Urinary tract infection'], ['J45.9', 'Asthma'], ['R51', 'Headache']] });
  C_('nursing.assessments', { name: 'Assessment types', icon: 'clipboard-check', noun: 'assessment type', f: [CODE, NAME, ['freq', 'Frequency', 'sel', ['On admission', 'Every shift', 'Daily', 'Weekly']]],
    rows: [['ADM', 'Admission assessment', 'On admission'], ['MORSE', 'Fall risk (Morse)', 'Every shift'], ['BRADEN', 'Pressure ulcer (Braden)', 'Daily'], ['PAIN', 'Pain assessment', 'Every shift'], ['NUTR', 'Nutrition screening', 'Weekly']] });
  C_('nursing.careplans', { name: 'Care plans', icon: 'heart-pulse', noun: 'care plan', f: [CODE, NAME],
    rows: [['FALL', 'Falls prevention'], ['PRES', 'Pressure care'], ['DFOOT', 'Diabetic foot care'], ['POSTOP', 'Post-operative care'], ['PAINM', 'Pain management']] });
  C_('lab.samples', { name: 'Sample types', icon: 'test-tube', noun: 'sample type', f: [CODE, NAME, ['container', 'Container', 'text']],
    rows: [['EDTA', 'Whole blood (EDTA)', 'Purple top'], ['SER', 'Serum', 'Yellow top'], ['CIT', 'Citrate plasma', 'Blue top'], ['URN', 'Urine', 'Sterile cup'], ['BC', 'Blood culture', 'Culture bottle']] });
  C_('lab.tests', { name: 'Tests', icon: 'flask-conical', noun: 'test', f: [CODE, NAME, ['section', 'Section', 'sel', ['Haematology', 'Biochemistry', 'Microbiology', 'Immunology', 'Clinical pathology']], ['sample', 'Sample', 'cat', 'lab.samples'], ['tat', 'Turnaround (hours)', 'num'], ['price', 'Price (KWD)', 'money']],
    rows: [['CBC', 'Complete blood count', 'Haematology', 'EDTA', 2, 6], ['BMP', 'Basic metabolic panel', 'Biochemistry', 'SER', 2, 9], ['LFT', 'Liver function test', 'Biochemistry', 'SER', 4, 10], ['HBA1C', 'HbA1c', 'Biochemistry', 'EDTA', 6, 8], ['LIPID', 'Lipid profile', 'Biochemistry', 'SER', 4, 9],
      ['TSH', 'Thyroid stimulating hormone', 'Immunology', 'SER', 6, 12], ['UA', 'Urinalysis', 'Clinical pathology', 'URN', 1, 4], ['CRP', 'C-reactive protein', 'Immunology', 'SER', 2, 7], ['TROP', 'Troponin I', 'Biochemistry', 'SER', 1, 15], ['PTINR', 'PT / INR', 'Haematology', 'CIT', 2, 8],
      ['BCULT', 'Blood culture', 'Microbiology', 'BC', 72, 18], ['VITD', 'Vitamin D', 'Immunology', 'SER', 24, 14], ['LYTES', 'Serum electrolytes', 'Biochemistry', 'SER', 2, 7], ['RFT', 'Renal function test', 'Biochemistry', 'SER', 4, 9]] });
  /* Result parameters: what is entered for each test, with unit, normal range and critical limits. */
  C_('lab.params', { name: 'Result parameters', icon: 'ruler', noun: 'parameter', f: [CODE, ['test', 'Test', 'cat', 'lab.tests'], NAME, ['unit', 'Unit', 'text'], ['low', 'Normal from', 'num'], ['high', 'Normal to', 'num'], ['critLow', 'Critical below', 'num'], ['critHigh', 'Critical above', 'num']],
    rows: [['CBC-WBC', 'CBC', 'White cell count', 'x10⁹/L', 4, 11, 1.5, 30], ['CBC-HB', 'CBC', 'Haemoglobin', 'g/dL', 12, 16.5, 7, 20], ['CBC-PLT', 'CBC', 'Platelets', 'x10⁹/L', 150, 400, 20, 1000],
      ['BMP-NA', 'BMP', 'Sodium', 'mmol/L', 135, 145, 120, 160], ['BMP-K', 'BMP', 'Potassium', 'mmol/L', 3.5, 5.1, 2.8, 6.2], ['BMP-GLU', 'BMP', 'Glucose', 'mmol/L', 3.9, 6.1, 2.5, 25], ['BMP-CREA', 'BMP', 'Creatinine', 'µmol/L', 60, 110, '', 600],
      ['LFT-ALT', 'LFT', 'ALT', 'U/L', 7, 56, '', 1000], ['LFT-AST', 'LFT', 'AST', 'U/L', 10, 40, '', 1000], ['LFT-BILI', 'LFT', 'Total bilirubin', 'µmol/L', 5, 21, '', 300],
      ['HBA1C', 'HBA1C', 'HbA1c', '%', 4, 5.6, '', ''], ['LIP-CHOL', 'LIPID', 'Total cholesterol', 'mmol/L', 0, 5.2, '', ''], ['LIP-LDL', 'LIPID', 'LDL cholesterol', 'mmol/L', 0, 3.4, '', ''], ['LIP-HDL', 'LIPID', 'HDL cholesterol', 'mmol/L', 1, 2.5, '', ''], ['LIP-TG', 'LIPID', 'Triglycerides', 'mmol/L', 0, 1.7, '', ''],
      ['TSH', 'TSH', 'TSH', 'mIU/L', 0.4, 4, '', ''], ['UA-R', 'UA', 'Findings', '', '', '', '', ''], ['CRP', 'CRP', 'C-reactive protein', 'mg/L', 0, 5, '', ''], ['TROP', 'TROP', 'Troponin I', 'ng/mL', 0, 0.04, '', 0.5],
      ['PT', 'PTINR', 'Prothrombin time', 'sec', 11, 13.5, '', ''], ['INR', 'PTINR', 'INR', '', 0.8, 1.2, '', 5], ['BC-R', 'BCULT', 'Culture result', '', '', '', '', ''], ['VITD', 'VITD', 'Vitamin D', 'ng/mL', 30, 100, '', ''],
      ['LY-NA', 'LYTES', 'Sodium', 'mmol/L', 135, 145, 120, 160], ['LY-K', 'LYTES', 'Potassium', 'mmol/L', 3.5, 5.1, 2.8, 6.2], ['LY-CL', 'LYTES', 'Chloride', 'mmol/L', 98, 107, '', ''],
      ['RFT-UREA', 'RFT', 'Urea', 'mmol/L', 2.5, 7.1, '', 35], ['RFT-CREA', 'RFT', 'Creatinine', 'µmol/L', 60, 110, '', 600]] });
  C_('radiology.modalities', { name: 'Modalities and rooms', icon: 'scan-line', noun: 'modality', f: [CODE, NAME, ['room', 'Room', 'text']],
    rows: [['XR', 'X-ray', 'R1'], ['US', 'Ultrasound', 'R2'], ['CT', 'CT scanner', 'R3'], ['MRI', 'MRI', 'R4'], ['MG', 'Mammography', 'R5'], ['ECHO', 'Echocardiography', 'C2']] });
  C_('radiology.exams', { name: 'Exams', icon: 'scan-line', noun: 'exam', f: [CODE, NAME, ['modality', 'Modality', 'cat', 'radiology.modalities'], ['mins', 'Duration (minutes)', 'num'], ['price', 'Price (KWD)', 'money']],
    rows: [['XRCH', 'Chest X-ray', 'XR', 10, 12], ['USAB', 'Ultrasound abdomen', 'US', 20, 25], ['CTHD', 'CT head', 'CT', 15, 60], ['MRKN', 'MRI knee', 'MRI', 40, 120], ['CTCH', 'CT chest with contrast', 'CT', 20, 80], ['MAMMO', 'Mammography', 'MG', 20, 35],
      ['XRKN', 'X-ray knee', 'XR', 10, 12], ['USOB', 'Obstetric ultrasound', 'US', 30, 25], ['MRLS', 'MRI lumbar spine', 'MRI', 45, 130], ['ECHO', 'Echocardiogram', 'ECHO', 30, 40]] });
  C_('pharmacy.drugs', { name: 'Drugs', icon: 'pill', noun: 'drug', f: [CODE, NAME, ['form', 'Form', 'sel', ['Tablet', 'Capsule', 'Injection', 'Inhaler', 'Syrup', 'Cream']], ['controlled', 'Controlled drug', 'bool'], ['price', 'Unit price (KWD)', 'money'], ['min', 'Minimum stock (each store)', 'num']],
    rows: [['PARA500', 'Paracetamol 500 mg tablet', 'Tablet', false, 0.05, 500], ['AMOX500', 'Amoxicillin 500 mg capsule', 'Capsule', false, 0.12, 300], ['METF850', 'Metformin 850 mg tablet', 'Tablet', false, 0.08, 400], ['ATOR20', 'Atorvastatin 20 mg tablet', 'Tablet', false, 0.15, 300],
      ['OMEP20', 'Omeprazole 20 mg capsule', 'Capsule', false, 0.1, 300], ['AMLO5', 'Amlodipine 5 mg tablet', 'Tablet', false, 0.07, 300], ['SALB', 'Salbutamol inhaler 100 mcg', 'Inhaler', false, 2.5, 40], ['CEFT1G', 'Ceftriaxone 1 g injection', 'Injection', false, 1.2, 120],
      ['INSG', 'Insulin glargine 100 IU/mL', 'Injection', false, 9.5, 30], ['ENOX40', 'Enoxaparin 40 mg injection', 'Injection', false, 3.2, 80], ['IBU400', 'Ibuprofen 400 mg tablet', 'Tablet', false, 0.06, 400], ['PANT40', 'Pantoprazole 40 mg injection', 'Injection', false, 1.6, 80],
      ['MORPH10', 'Morphine 10 mg injection', 'Injection', true, 1.8, 40], ['FENT100', 'Fentanyl 100 mcg injection', 'Injection', true, 2.4, 30], ['TRAM50', 'Tramadol 50 mg capsule', 'Capsule', true, 0.3, 100], ['MIDAZ5', 'Midazolam 5 mg injection', 'Injection', true, 1.1, 40]] });
  C_('pharmacy.stores', { name: 'Pharmacy stores', icon: 'warehouse', noun: 'store', f: [CODE, NAME, ['loc', 'Location', 'text'], ['use', 'Dispenses for', 'sel', ['Outpatients', 'Inpatients', 'Emergency', 'Bulk store']]],
    rows: [['MAINPH', 'Main pharmacy', 'Ground floor', 'Outpatients'], ['IPDPH', 'IPD pharmacy', 'Floor 2', 'Inpatients'], ['ERPH', 'ER pharmacy', 'Emergency', 'Emergency']] });
  C_('incident.categories', { name: 'Incident categories', icon: 'triangle-alert', noun: 'category', f: [CODE, NAME, ['sev', 'Default severity', 'sel', ['Near miss', 'Minor', 'Moderate', 'Major']], ['notify', 'Notify', 'sel', ['Unit head', 'Quality office', 'Medical director']]],
    rows: [['FALL', 'Patient fall', 'Minor', 'Unit head'], ['MED', 'Medication error', 'Moderate', 'Quality office'], ['NSI', 'Needle-stick injury', 'Minor', 'Unit head'], ['EQP', 'Equipment failure', 'Minor', 'Unit head'], ['ID', 'Wrong patient identification', 'Major', 'Medical director'],
      ['PI', 'Pressure injury', 'Moderate', 'Quality office'], ['VIO', 'Violence against staff', 'Major', 'Medical director'], ['DELAY', 'Delay in treatment', 'Moderate', 'Quality office']] });
  C_('insurance.payers', { name: 'Payers', icon: 'badge-check', noun: 'payer', f: [CODE, NAME, ['type', 'Type', 'sel', ['Insurance', 'Corporate', 'Government', 'Self pay']], ['cover', 'Coverage %', 'num'], ['preauth', 'Pre-authorization above (KWD)', 'money']],
    rows: [['GIG', 'Gulf Insurance (GIG)', 'Insurance', 90, 100], ['WARBA', 'Warba Insurance', 'Insurance', 85, 150], ['KIC', 'Kuwait Insurance Co.', 'Insurance', 90, 100], ['AXA', 'AXA Gulf', 'Insurance', 80, 200], ['WETHAQ', 'Wethaq Takaful', 'Insurance', 85, 150], ['AHLEIA', 'Al-Ahleia Insurance', 'Insurance', 90, 100], ['SELF', 'Self pay', 'Self pay', 0, 0]] });
  C_('material.items', { name: 'Items', icon: 'package', noun: 'item', f: [CODE, NAME, ['unit', 'Unit', 'sel', ['Each', 'Box', 'Pack', 'Roll']], ['min', 'Minimum stock', 'num'], ['price', 'Unit price (KWD)', 'money']],
    rows: [['GLV', 'Examination gloves (box of 100)', 'Box', 80, 2.4], ['SYR5', 'Syringe 5 mL', 'Each', 1000, 0.04], ['IVSET', 'IV administration set', 'Each', 300, 0.35], ['GAUZE', 'Sterile gauze 10x10', 'Pack', 400, 0.2], ['MASK', 'Surgical mask', 'Box', 120, 1.5], ['CAN20', 'IV cannula 20G', 'Each', 500, 0.3],
      ['CATH16', 'Urinary catheter 16Fr', 'Each', 100, 0.9], ['SUT3', 'Suture 3-0 nylon', 'Each', 150, 1.1], ['SWAB', 'Alcohol swabs', 'Box', 200, 0.6], ['BAND10', 'Bandage crepe 10 cm', 'Roll', 150, 0.45], ['O2MASK', 'Oxygen mask adult', 'Each', 80, 0.8], ['SPEC', 'Specimen container', 'Each', 600, 0.1]] });
  C_('material.suppliers', { name: 'Suppliers', icon: 'truck', noun: 'supplier', f: [CODE, NAME, ['phone', 'Phone', 'text'], ['email', 'Email', 'text']],
    rows: [['GMS', 'Gulf Medical Supplies', '+965 2245 1100', 'orders@gms.example'], ['MULLA', 'Al-Mulla Pharma', '+965 2240 3300', 'sales@mullapharma.example'], ['KHT', 'Kuwait Healthcare Trading', '+965 2481 2200', 'po@kht.example'], ['BOU', 'Boushahri Medical', '+965 2471 9900', 'orders@boushahri.example'],
      ['MDC', 'Medical Dimensions Co.', '+965 2290 7700', 'sales@mdc.example'], ['HILAL', 'Al-Hilal Medical Stores', '+965 2253 6600', 'orders@hilal.example']] });
  C_('material.stores', { name: 'Stores', icon: 'warehouse', noun: 'store', f: [CODE, NAME, ['loc', 'Location', 'text']],
    rows: [['MAIN', 'Main store', 'Basement'], ['OT', 'OT store', 'Floor 1'], ['WARD', 'Ward sub-store', 'Floor 2']] });
  C_('finance.services', { name: 'Service prices', icon: 'receipt-text', noun: 'service', f: [CODE, NAME, ['dept', 'Department', 'sel', DEPTS], ['price', 'Price (KWD)', 'money'], ['vat', 'Taxable', 'bool']],
    rows: [['CONS-S', 'Consultation · Specialist', 'Internal Medicine', 20, false], ['CONS-C', 'Consultation · Consultant', 'Internal Medicine', 30, false], ['ER-VISIT', 'Emergency visit', 'Emergency', 25, false], ['BED-W', 'Bed charge · Ward', 'Nursing', 25, false], ['BED-ICU', 'Bed charge · ICU', 'ICU', 120, false], ['DRESS', 'Wound dressing', 'Nursing', 6, false]] });
  C_('finance.schemes', { name: 'Discount schemes', icon: 'percent', noun: 'scheme', f: [CODE, NAME, ['pct', 'Discount %', 'num'], ['approval', 'Approval', 'sel', ['None', 'Supervisor', 'Finance manager']]],
    rows: [['STAFF', 'Staff and family', 10, 'Supervisor'], ['SENIOR', 'Senior citizen', 15, 'None'], ['CHARITY', 'Charity case', 50, 'Finance manager'], ['CORP', 'Corporate agreement', 12, 'Supervisor']] });
  /* Payer price lists: a payer pays the hospital's price changed by a percentage, for everything or one group. */
  C_('finance.pricelists', { name: 'Payer price lists', icon: 'tags', noun: 'price list', f: [CODE, NAME, ['payer', 'Payer', 'cat', 'insurance.payers'], ['applies', 'Applies to', 'sel', GROUPS], ['adj', 'Price change %', 'num']],
    rows: [['GIG-ALL', 'Gulf Insurance · all services', 'GIG', 'All', 10], ['AXA-LAB', 'AXA Gulf · laboratory', 'AXA', 'Lab', 15], ['WARBA-RAD', 'Warba · radiology', 'WARBA', 'Radiology', 5], ['KIC-PH', 'KIC · pharmacy', 'KIC', 'Pharmacy', -5]] });
  C_('hr.designations', { name: 'Designations', icon: 'id-card', noun: 'designation', f: [CODE, NAME, ['grade', 'Grade', 'text']],
    rows: [['SN', 'Staff Nurse', 'N2'], ['LT', 'Lab Technologist', 'T2'], ['PH', 'Pharmacist', 'P2'], ['REC', 'Receptionist', 'A2'], ['RAD', 'Radiographer', 'T2'], ['ACC', 'Accountant', 'A1'], ['CONS', 'Consultant', 'G1'], ['SPEC', 'Specialist', 'G2'], ['STK', 'Storekeeper', 'A2'], ['CSH', 'Cashier', 'A2']] });
  C_('hr.shifts', { name: 'Shifts', icon: 'clock', noun: 'shift', f: [CODE, NAME, ['start', 'Starts', 'time'], ['end', 'Ends', 'time']],
    rows: [['MOR', 'Morning', '07:00', '15:00'], ['EVE', 'Evening', '15:00', '23:00'], ['NGT', 'Night', '23:00', '07:00'], ['GEN', 'General', '08:00', '16:00']] });
  C_('experience.topics', { name: 'Feedback topics', icon: 'message-square', noun: 'topic', f: [CODE, NAME],
    rows: [['WAIT', 'Waiting time'], ['STAFF', 'Staff courtesy'], ['CLEAN', 'Cleanliness'], ['BILL', 'Billing query'], ['DOC', 'Doctor communication'], ['PARK', 'Parking'], ['FOOD', 'Food quality'], ['APPT', 'Appointment booking']] });
  C_('experience.questions', { name: 'Survey questions', icon: 'clipboard-check', noun: 'question', f: [CODE, ['name', 'Question', 'text']],
    rows: [['Q1', 'How was your overall experience?'], ['Q2', 'How long did you wait?'], ['Q3', 'Did the doctor explain clearly?'], ['Q4', 'Would you recommend us?'], ['Q5', 'How clean was the hospital?']] });

  const catLabel = (c, r) => r ? (r.name || (c.id === 'appointments.sessions' ? `${catName('appointments.doctors', r.doctor)} · ${r.days} ${r.start}–${r.end}` : c.id === 'appointments.leaves' ? `${catName('appointments.doctors', r.doctor)} · ${r.from} to ${r.to}` : r.code) || r.id) : '';
  function cat(id) {
    const S = load(), c = CATS[id]; if (!c) return [];
    if (!S.cat[id]) {
      const rows = typeof c.rows === 'function' ? c.rows() : (c.rows || []);
      S.cat[id] = rows.map((a, i) => { const o = { id: 'c' + i.toString(36) + Math.floor(Math.random() * 1e6).toString(36), active: true, updatedBy: 'System Setup', updatedAt: Date.now() - 864e5 * 30 }; c.f.forEach((f, j) => { o[f[0]] = a[j]; }); return o; });
      save();
    }
    return S.cat[id];
  }
  const catActive = id => cat(id).filter(r => r.active !== false);
  const catRow = (id, code) => cat(id).find(r => r.code === code || r.id === code);
  function catName(id, code) { const r = catRow(id, code); return r ? (r.name || r.code) : (code || ''); }
  const names = id => catActive(id).map(r => r.name || r.code);
  /* Who uses this master row: rows of other masters that point at it, and live records. */
  function catUsage(id, row) {
    const out = [];
    Object.values(CATS).forEach(c => c.f.forEach(f => { if (f[2] === 'cat' && f[3] === id) { const n = cat(c.id).filter(r => r[f[0]] === row.code).length; if (n) out.push(`${n} ${c.name.toLowerCase()}`); } }));
    if (id === 'reception.beds') { const s = bedState()[row.code]; if (s && (s.st === 'Occupied' || s.st === 'Reserved')) out.push('a patient in this bed'); }
    if (id === 'appointments.doctors') { const n = appts().filter(a => a.docCode === row.code && a.date >= today() && !/Cancelled|Completed|No-show/.test(a.status)).length; if (n) out.push(`${n} upcoming appointments`); }
    return out;
  }
  function catSave(id, row, before) {
    const list = cat(id), i = list.findIndex(r => r.id === row.id);
    row.updatedBy = who(); row.updatedAt = Date.now();
    if (i >= 0) list[i] = row; else { row.id = row.id || 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1e4); if (row.active == null) row.active = true; list.push(row); }
    save(); return row;
  }
  function catDelete(id, rowId) { const S = load(); S.cat[id] = cat(id).filter(r => r.id !== rowId); save(); }

  /* Lists every screen draws from: always the hospital's active master rows. */
  const DOCS = () => names('appointments.doctors');
  const CLINICS = () => names('reception.clinics');
  const LABS = () => names('lab.tests');
  const RADS = () => names('radiology.exams');
  const DRUGS = () => catActive('pharmacy.drugs').filter(r => !r.controlled).map(r => r.name);
  const CDRUGS = () => catActive('pharmacy.drugs').filter(r => r.controlled).map(r => r.name);
  const SUPPLIES = () => names('material.items');
  const SUPPLIERS = () => names('material.suppliers');
  const PAYERS = () => catActive('insurance.payers').filter(r => r.type !== 'Self pay').map(r => r.name);
  const PAYERS_ALL = () => names('insurance.payers');
  const INC_TYPES = () => names('incident.categories');
  const TOPICS = () => names('experience.topics');
  const DESIG = () => names('hr.designations');
  const docClinic = name => { const d = catActive('appointments.doctors').find(r => r.name === name); return d ? catName('reception.clinics', d.clinic) : pick(CLINICS()); };
  const docFee = name => { const d = catActive('appointments.doctors').find(r => r.name === name); return d ? Number(d.fee) || 20 : 20; };

  /* =====================================================================
   * BEDS: the bed master (wards and beds) plus each bed's state now.
   * ===================================================================== */
  const BED_ST = ['Occupied', 'Vacant', 'Cleaning', 'Reserved', 'Blocked'];
  function bedState() {
    const S = load();
    if (!S.bedState) {
      S.bedState = {};
      const old = {}; (S.beds || []).forEach(b => { old[b.id] = b; }); delete S.beds;
      const r = rng('beds' + stCo), pool = S.patients.slice(), take = () => pool.splice(Math.floor(r() * pool.length), 1)[0];
      cat('reception.beds').forEach(b => { const o = old[b.code]; if (o) { S.bedState[b.code] = { st: o.st, pt: o.pt, since: o.since }; return; }
        const x = r(), st = x < 0.78 ? 'Occupied' : x < 0.88 ? 'Vacant' : x < 0.95 ? 'Cleaning' : 'Reserved';
        S.bedState[b.code] = { st, pt: st === 'Occupied' ? take() : null, since: Date.now() - (st === 'Occupied' ? int(2, 200, r) * 3600e3 : int(5, 300, r) * 60e3) }; });
      save();
    }
    return S.bedState;
  }
  /* Active beds of active wards, joined with their state. A new bed in the master starts Vacant. */
  function beds() {
    const st = bedState(), wards = catActive('reception.wards').map(w => w.code);
    return catActive('reception.beds').filter(b => wards.includes(b.ward)).map(b => { const s = st[b.code] || (st[b.code] = { st: 'Vacant', pt: null, since: Date.now() });
      return { id: b.code, code: b.code, ward: catName('reception.wards', b.ward), wardCode: b.ward, room: b.room, cls: b.cls, oxygen: b.oxygen, st: s.st, pt: s.pt, since: s.since, fresh: s.fresh, note: s.note, doctor: s.doctor }; });
  }
  const wards = () => catActive('reception.wards');
  function freePatients() { const inBed = new Set(beds().filter(b => b.pt).map(b => b.pt.mrn)); return load().patients.filter(p => !inBed.has(p.mrn)); }
  function bedSet(id, st, pt, extra) { const S = bedState(); const s = S[id] || (S[id] = {}); s.st = st; s.pt = st === 'Occupied' || (st === 'Reserved' && pt) ? pt : null; s.since = Date.now(); s.fresh = Date.now(); s.note = (extra || {}).note || ''; s.doctor = (extra || {}).doctor || ''; save(); return s; }
  const bedLabel = b => `${b.ward} · ${b.code}`;
  /* Admission: fills the bed and opens the admission record. */
  function admit(code, pt, doctor, by) {
    const b = beds().find(x => x.code === code); if (!b || !(b.st === 'Vacant' || b.st === 'Reserved')) return null;
    bedSet(code, 'Occupied', pt, { doctor });
    return add('reception.visit.adm', 'bed-double', { pt, bed: bedLabel(b), bedCode: code, doctor, los: 1 }, by, true);
  }
  function admissionOf(code, mrn) { return records('reception.visit.adm', 'bed-double').find(a => (a.bedCode === code || (a.pt && a.pt.mrn === mrn)) && a.status !== 'Discharged' && a.status !== 'Cancelled'); }
  function transfer(from, to, by) {
    const a = beds().find(x => x.code === from), b = beds().find(x => x.code === to); if (!a || !b || a.st !== 'Occupied' || b.st !== 'Vacant') return null;
    const pt = a.pt; bedSet(to, 'Occupied', pt, { doctor: a.doctor }); bedSet(from, 'Cleaning');
    const adm = admissionOf(from, pt && pt.mrn); if (adm) { adm.bed = bedLabel(b); adm.bedCode = to; adm.hist.push(['Transferred to ' + b.code, Date.now(), by || who()]); adm.fresh = Date.now(); save(); }
    return pt;
  }
  function discharge(code, by) {
    const b = beds().find(x => x.code === code); if (!b || b.st !== 'Occupied') return null;
    const pt = b.pt, adm = admissionOf(code, pt && pt.mrn); bedCharge(adm || { pt, bedCode: code, id: 'bed' + code }, b.since, by); bedSet(code, 'Cleaning');
    if (adm) { adm.status = 'Discharged'; adm.hist.push(['Discharged', Date.now(), by || who()]); adm.fresh = Date.now(); save(); }
    return pt;
  }

  /* =====================================================================
   * APPOINTMENTS: slots come from clinic sessions minus leave; bookings are kept per hospital.
   * ===================================================================== */
  const dayName = date => DAYS[new Date(date + 'T12:00:00').getDay()];
  function onLeave(doc, date) { return catActive('appointments.leaves').some(l => l.doctor === doc && l.from <= date && l.to >= date); }
  function sessionsOn(date, doc) { const dn = dayName(date); return catActive('appointments.sessions').filter(s => (!doc || s.doctor === doc) && String(s.days || '').split(',').map(x => x.trim()).includes(dn) && catRow('appointments.doctors', s.doctor) && catRow('appointments.doctors', s.doctor).active !== false); }
  function slotsFor(date, doc) {
    if (onLeave(doc, date)) return [];
    const out = [];
    sessionsOn(date, doc).forEach(s => { const st = Number(s.slot) || 15; for (let m = mins(s.start); m + st <= mins(s.end); m += st) out.push({ time: hhmm(m), mins: st, room: s.room }); });
    return out.sort((a, b) => a.time < b.time ? -1 : 1);
  }
  function appts() {
    const S = load();
    if (!S.appts) { S.appts = []; S.apptTo = addDays(today(), -8); }
    const horizon = addDays(today(), 14);
    if (S.apptTo < horizon) { seedAppts(S.apptTo < addDays(today(), -8) ? addDays(today(), -7) : addDays(S.apptTo, 1), horizon); S.apptTo = horizon; save(); }
    return S.appts;
  }
  function seedAppts(from, to) {
    const S = load(), r = rng('appt' + stCo + from), now = Date.now(), tdy = today();
    const types = names('appointments.types');
    for (let d = from; d <= to; d = addDays(d, 1)) {
      const off = Math.round((new Date(d + 'T12:00:00') - new Date(tdy + 'T12:00:00')) / 864e5);
      catActive('appointments.doctors').forEach(doc => slotsFor(d, doc.code).forEach(sl => {
        const p = off < 0 ? 0.8 : off === 0 ? 0.72 : Math.max(0.12, 0.66 - off * 0.04); if (r() > p) return;
        const at = atOf(d, sl.time); let status = 'Booked';
        if (at < now - 3600e3) status = r() < 0.07 ? 'No-show' : 'Completed';
        else if (at < now) status = pick(['With doctor', 'Checked in', 'Completed'], r);
        else if (off <= 1) status = r() < 0.55 ? 'Confirmed' : 'Booked';
        const pt = pick(S.patients, r);
        S.appts.push({ id: 'ap' + d.replace(/-/g, '') + doc.code + sl.time.replace(':', ''), no: 'APT-' + int(10000, 99999, r), pt, doctor: doc.name, docCode: doc.code, clinic: catName('reception.clinics', doc.clinic), type: pick(types, r), date: d, time: sl.time, mins: sl.mins, room: sl.room, at, status, hist: [['Booked', at - int(1, 9, r) * 864e5, pick(['Call centre', 'Patient app', 'Front desk'], r)]].concat(status !== 'Booked' ? [[status, Math.min(at, now), 'Front desk']] : []) });
      }));
    }
  }
  const apptsOn = (date, doc) => appts().filter(a => a.date === date && (!doc || a.docCode === doc));
  const taken = (date, doc, time) => appts().some(a => a.date === date && a.docCode === doc && a.time === time && a.status !== 'Cancelled');
  function book(o, by) {
    const doc = catRow('appointments.doctors', o.doc); if (!doc || taken(o.date, o.doc, o.time)) return null;
    const sl = slotsFor(o.date, o.doc).find(s => s.time === o.time) || { mins: 15 };
    const a = { id: 'ap' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), no: nextNo('APT'), pt: o.pt, doctor: doc.name, docCode: doc.code, clinic: catName('reception.clinics', doc.clinic), type: o.type || 'New consultation', date: o.date, time: o.time, mins: sl.mins, room: sl.room, at: atOf(o.date, o.time), status: 'Booked', note: o.note || '', fresh: Date.now(), hist: [['Booked', Date.now(), by || who()]] };
    appts().push(a); save(); return a;
  }
  function reschedule(a, date, time, by) { if (taken(date, a.docCode, time)) return null; const was = a.date + ' ' + a.time; a.date = date; a.time = time; a.at = atOf(date, time); a.status = 'Booked'; a.fresh = Date.now(); a.hist.push(['Rescheduled from ' + was, Date.now(), by || who()]); save(); return a; }
  function apptStatus(a, st, by, reason) { a.status = st; a.fresh = Date.now(); if (reason) a.reason = reason; a.hist.push([st, Date.now(), by || who()].concat(reason ? [reason] : [])); save(); after(conf('appointments.track', 'list-checks'), a, by); return a; }
  function nextFree(doc, fromDate) { for (let i = 0; i < 21; i++) { const d = addDays(fromDate || today(), i), now = Date.now(); const s = slotsFor(d, doc).find(x => atOf(d, x.time) > now && !taken(d, doc, x.time)); if (s) return { date: d, time: s.time }; } return null; }

  /* =====================================================================
   * RECORD KINDS (work lists)
   * col: [key, label, type]  type: pt | money | time | date | pri | num | text
   * ===================================================================== */
  const ptOf = r => pick(load().patients, r);
  const K = {
    patient: { noun: 'patient', pre: 'MRN', flow: ['Registered', 'ID verified'], acts: { Registered: 'Verify civil ID' },
      cols: [['pt', 'Patient', 'pt'], ['ageSex', 'Age / sex'], ['mobile', 'Mobile'], ['nat', 'Nationality'], ['at', 'Registered', 'time']],
      gen: r => { const p = person(r); load().patients.unshift(p); return { pt: p, ageSex: p.age + ' / ' + p.sex, mobile: p.mobile, nat: p.nat }; } },
    visit: { noun: 'visit', pre: 'OPD', flow: ['Booked', 'Checked in', 'With doctor', 'Completed'], acts: { Booked: 'Check in', 'Checked in': 'Call in', 'With doctor': 'Complete' }, cancel: 'No-show',
      cols: [['pt', 'Patient', 'pt'], ['clinic', 'Clinic'], ['doctor', 'Doctor'], ['at', 'Time', 'time']], opts: () => ({ clinic: CLINICS(), doctor: DOCS() }),
      gen: r => { const d = pick(DOCS(), r); return { pt: ptOf(r), clinic: docClinic(d), doctor: d }; } },
    er: { noun: 'ER arrival', pre: 'ER', flow: ['Arrived', 'Triaged', 'In treatment', 'Discharged'], acts: { Arrived: 'Triage', Triaged: 'Start treatment', 'In treatment': 'Discharge' }, cancel: 'Left without being seen',
      cols: [['pt', 'Patient', 'pt'], ['esi', 'Triage', 'pri'], ['complaint', 'Complaint'], ['doctor', 'Doctor'], ['at', 'Arrived', 'time']], opts: () => ({ esi: ['ESI 1', 'ESI 2', 'ESI 3', 'ESI 4', 'ESI 5'], complaint: COMPLAINTS, doctor: DOCS() }),
      gen: r => ({ pt: ptOf(r), esi: pick(['ESI 2', 'ESI 3', 'ESI 3', 'ESI 4', 'ESI 4', 'ESI 5', 'ESI 1'], r), complaint: pick(COMPLAINTS, r), doctor: pick(DOCS(), r) }) },
    adm: { noun: 'admission', pre: 'ADM', flow: ['Admitted', 'Discharge planned', 'Discharged'], acts: { Admitted: 'Plan discharge', 'Discharge planned': 'Discharge' }, cancel: 'Cancelled',
      cols: [['pt', 'Patient', 'pt'], ['bed', 'Ward / bed'], ['doctor', 'Consultant'], ['los', 'Day of stay', 'num'], ['at', 'Admitted', 'time']], opts: () => ({ doctor: DOCS(), bed: beds().filter(b => b.st === 'Vacant').map(bedLabel) }),
      gen: r => { const b = pick(beds().filter(x => x.st === 'Occupied'), r); return { pt: b ? b.pt : ptOf(r), bed: b ? bedLabel(b) : '', bedCode: b ? b.code : '', doctor: pick(DOCS(), r), los: int(1, 9, r) }; } },
    bill: { noun: 'invoice', pre: 'INV', flow: ['Open', 'Billed', 'Paid'], acts: { Open: 'Finalise bill', Billed: 'Record payment' }, cancel: 'Cancelled',
      cols: [['pt', 'Patient', 'pt'], ['svc', 'Services'], ['payer', 'Payer'], ['amt', 'Total (KWD)', 'money'], ['ptAmt', 'Patient pays (KWD)', 'money'], ['at', 'Time', 'time']], opts: c => ({ svc: c.id === 'pharmacy.sale' ? DRUGS() : names('finance.services'), payer: PAYERS_ALL() }),
      gen: (r, c) => { const pt = ptOf(r);
        if (c.id === 'pharmacy.sale') { const d = pick(catActive('pharmacy.drugs').filter(x => !x.controlled), r) || {}, q = qtyFor(d.form, r); return { pt, svc: d.name, payer: 'Self pay', amt: r3((Number(d.price) || 1) * q) }; }
        if (c.pool !== 'finance.bill.invoice') { const sv = pick(catActive('finance.services'), r) || {}; return { pt, svc: sv.name || 'Consultation', payer: pick(PAYERS_ALL(), r), amt: (Number(sv.price) || 20) * int(1, 3, r) }; }
        return invFields(calc(sampleItems(r), payerOf(pt), r() < 0.12 ? (pick(catActive('finance.schemes'), r) || {}).code : ''), pt); } },
    party: { noun: 'document', pre: 'AP', flow: ['Open', 'Approved', 'Paid'], acts: { Open: 'Approve', Approved: 'Pay' }, cancel: 'Cancelled',
      cols: [['party', 'Party'], ['ref', 'Reference'], ['amt', 'Amount (KWD)', 'money'], ['due', 'Due', 'date'], ['at', 'Raised', 'time']], opts: () => ({ party: SUPPLIERS() }),
      gen: r => ({ party: pick(SUPPLIERS(), r), ref: 'INV-' + int(10000, 99999, r), amt: int(200, 9000, r) + int(0, 999, r) / 1000, due: Date.now() + int(-5, 30, r) * 864e5 }) },
    order: { noun: 'order', pre: 'ORD', flow: ['Ordered', 'In progress', 'Completed'], acts: {}, cancel: 'Cancelled',
      cols: [['pt', 'Patient', 'pt'], ['item', 'Test / exam'], ['pri', 'Priority', 'pri'], ['by', 'Ordered by'], ['at', 'Ordered', 'time']],
      opts: c => ({ item: c.cat === 'rad' ? RADS() : c.cat === 'nurse' ? NURSE_TASKS : c.cat === 'mix' ? LABS().concat(RADS()) : LABS(), pri: ['Routine', 'Urgent', 'STAT'], by: c.cat === 'nurse' ? NURSES : DOCS() }),
      gen: (r, c) => { const pri = pick(['Routine', 'Routine', 'Routine', 'Urgent', 'STAT'], r);
        if (c.cat === 'lab') { const t = pick(catActive('lab.tests'), r) || {}; return { pt: ptOf(r), item: t.name, testCode: t.code, sample: sampleTxt(t), tat: Number(t.tat) || 2, pri, by: pick(DOCS(), r) }; }
        if (c.cat === 'rad') { const x = pick(catActive('radiology.exams'), r) || {}; return { pt: ptOf(r), item: x.name, examCode: x.code, pri, by: pick(DOCS(), r) }; }
        return { pt: ptOf(r), item: pick(c.cat === 'nurse' ? NURSE_TASKS : c.cat === 'mix' ? LABS().concat(RADS()) : LABS(), r), pri, by: c.cat === 'nurse' ? pick(NURSES, r) : pick(DOCS(), r) }; } },
    critical: { noun: 'critical result', pre: 'CRT', flow: ['New', 'Doctor notified', 'Acknowledged'], acts: { New: 'Notify doctor', 'Doctor notified': 'Record read-back' }, alert: true,
      cols: [['pt', 'Patient', 'pt'], ['item', 'Finding'], ['val', 'Value'], ['loc', 'Location'], ['doctor', 'Doctor'], ['at', 'Reported', 'time']], opts: () => ({ doctor: DOCS(), loc: LOCS }),
      gen: (r, c) => { const x = pick(c.cat === 'rad' ? RAD_CRIT : LAB_CRIT, r); return { pt: ptOf(r), item: x[0], val: x[1], loc: pick(LOCS, r), doctor: pick(DOCS(), r) }; } },
    rx: { noun: 'prescription', pre: 'RX', flow: ['New', 'Verified', 'Dispensed'], acts: { New: 'Verify', Verified: 'Dispense' }, cancel: 'Cancelled',
      cols: [['pt', 'Patient', 'pt'], ['item', 'Medicine'], ['dose', 'Dose'], ['qty', 'Quantity', 'num'], ['by', 'Prescriber'], ['at', 'Time', 'time']], opts: c => ({ item: c.cat === 'cd' ? CDRUGS() : c.cat === 'nurse' && c.pre === 'CON' ? SUPPLIES() : c.mod === 'pharmacy' || c.mod === 'emr' ? DRUGS().concat(CDRUGS()) : DRUGS(), by: c.cat === 'nurse' ? NURSES : DOCS() }),
      gen: (r, c) => { const item = pick(c.cat === 'cd' ? CDRUGS() : c.cat === 'nurse' && c.pre === 'CON' ? SUPPLIES() : DRUGS(), r), d = drugByName(item);
        return { pt: ptOf(r), item, drugCode: d ? d.code : '', qty: d ? qtyFor(d.form, r) : int(1, 5, r), dose: pick(['1 tab twice daily x 5 days', '1 cap three times daily x 7 days', '1 g IV once daily', '10 units at night', '2 puffs as needed', '1 tab once daily x 30 days'], r), by: c.cat === 'nurse' ? pick(NURSES, r) : pick(DOCS(), r) }; } },
    stock: { noun: 'item', pre: 'ITM', flow: ['In stock', 'Low stock', 'Reorder raised'], acts: { 'Low stock': 'Raise reorder', 'Near expiry': 'Move to quarantine' }, noNew: true,
      cols: [['item', 'Item'], ['store', 'Store'], ['qty', 'On hand', 'num'], ['min', 'Minimum', 'num'], ['exp', 'Expiry', 'date']],
      gen: (r, c) => { const row = pick(catActive(c.cat === 'drug' ? 'pharmacy.drugs' : 'material.items'), r) || {}, min = Number(row.min) || int(20, 200, r), q = r() < 0.25 ? int(0, min - 1, r) : int(min, min * 4, r);
        return { item: row.name, store: pick(names(c.cat === 'drug' ? 'pharmacy.stores' : 'material.stores'), r), qty: q, min, exp: Date.now() + int(10, 700, r) * 864e5 }; },
      status: x => x.qty < x.min ? 'Low stock' : x.exp - Date.now() < 60 * 864e5 ? 'Near expiry' : 'In stock' },
    proc: { noun: 'document', pre: 'PR', flow: ['Draft', 'Submitted', 'Approved', 'Closed'], acts: { Draft: 'Submit', Submitted: 'Approve', Approved: 'Close' }, cancel: 'Cancelled',
      cols: [['party', 'Supplier / store'], ['item', 'Main item'], ['lines', 'Lines', 'num'], ['amt', 'Value (KWD)', 'money'], ['at', 'Date', 'time']], opts: c => ({ party: c.store ? names('material.stores').concat(LOCS) : SUPPLIERS(), item: SUPPLIES().concat(DRUGS()) }),
      gen: (r, c) => ({ party: c.store ? pick(names('material.stores').concat(['Medical ward', 'Surgical ward', 'ICU', 'Emergency']), r) : pick(SUPPLIERS(), r), item: pick(SUPPLIES().concat(DRUGS()), r), lines: int(1, 14, r), amt: int(80, 6500, r) + int(0, 999, r) / 1000 }) },
    claim: { noun: 'claim', pre: 'CLM', flow: ['Draft', 'Submitted', 'Approved', 'Paid'], acts: { Draft: 'Submit', Submitted: 'Record approval', Approved: 'Record payment' }, cancel: 'Rejected',
      cols: [['pt', 'Patient', 'pt'], ['payer', 'Payer'], ['svc', 'Service'], ['amt', 'Amount (KWD)', 'money'], ['at', 'Date', 'time']], opts: () => ({ payer: PAYERS(), svc: RADS().concat(names('finance.services')) }),
      gen: r => ({ pt: ptOf(r), payer: pick(PAYERS(), r), svc: pick(RADS().concat(['Admission 3 days', 'Day care surgery', 'Physiotherapy x 6', 'Maternity package', 'Consultation and lab']), r), amt: int(40, 4200, r) + int(0, 999, r) / 1000 }) },
    staff: { noun: 'record', pre: 'EMP', flow: ['Requested', 'Approved'], acts: { Requested: 'Approve' }, cancel: 'Rejected',
      cols: [['emp', 'Employee'], ['dept', 'Department'], ['detail', 'Detail'], ['at', 'Date', 'time']], opts: c => ({ dept: DEPTS, detail: c.detailsFn ? c.detailsFn() : c.details || DESIG() }),
      gen: (r, c) => ({ emp: pick(FIRST_F.concat(FIRST_M), r) + ' ' + pick(LAST, r), dept: pick(DEPTS, r), detail: pick(c.detailsFn ? c.detailsFn() : c.details || DESIG(), r) }) },
    incident: { noun: 'incident', pre: 'INC', flow: ['Reported', 'Under review', 'Investigation', 'Closed'], acts: { Reported: 'Start review', 'Under review': 'Open investigation', Investigation: 'Close' }, cancel: 'Withdrawn',
      cols: [['type', 'Type'], ['sev', 'Severity', 'pri'], ['loc', 'Location'], ['by', 'Reported by'], ['at', 'Reported', 'time']], opts: () => ({ type: INC_TYPES(), sev: ['Near miss', 'Minor', 'Moderate', 'Major'], loc: LOCS }),
      gen: r => { const ct = pick(catActive('incident.categories'), r) || {}; return { type: ct.name, sev: r() < 0.5 ? ct.sev : pick(['Near miss', 'Minor', 'Moderate', 'Major'], r), loc: pick(LOCS, r), by: pick(NURSES.concat(STAFF), r) }; } },
    feedback: { noun: 'feedback', pre: 'FB', flow: ['New', 'In progress', 'Resolved'], acts: { New: 'Assign', 'In progress': 'Resolve' },
      cols: [['pt', 'Patient', 'pt'], ['channel', 'Channel'], ['rating', 'Rating'], ['topic', 'Topic'], ['at', 'Received', 'time']], opts: () => ({ channel: ['Patient app', 'Kiosk', 'Call centre', 'Email', 'SMS survey'], topic: TOPICS(), rating: ['★', '★★', '★★★', '★★★★', '★★★★★'] }),
      gen: r => ({ pt: ptOf(r), channel: pick(['Patient app', 'Kiosk', 'Call centre', 'Email', 'SMS survey'], r), rating: pick(['★★', '★★★', '★★★★', '★★★★', '★★★★★', '★★★★★', '★'], r), topic: pick(TOPICS(), r) }) },
    doc: { noun: 'document', pre: 'DOC', flow: ['Draft', 'Signed'], acts: { Draft: 'Sign' }, cancel: 'Withdrawn',
      cols: [['pt', 'Patient', 'pt'], ['type', 'Type'], ['by', 'Author'], ['at', 'Time', 'time']], opts: c => ({ type: c.typesFn ? c.typesFn() : c.types || ['Clinical note'], by: c.who === 'nurse' ? NURSES : c.who === 'staff' ? STAFF : DOCS() }),
      gen: (r, c) => ({ pt: ptOf(r), type: pick(c.typesFn ? c.typesFn() : c.types || ['Clinical note'], r), by: c.who === 'nurse' ? pick(NURSES, r) : c.who === 'staff' ? pick(STAFF, r) : pick(DOCS(), r) }) },
    vitals: { noun: 'observation', pre: 'OBS', flow: ['Due', 'Recorded'], acts: { Due: 'Record vitals' },
      cols: [['pt', 'Patient', 'pt'], ['bed', 'Bed'], ['bp', 'BP'], ['pulse', 'Pulse', 'num'], ['spo2', 'SpO₂ %', 'num'], ['ews', 'Early warning', 'pri'], ['at', 'Due', 'time']],
      gen: r => { const b = pick(beds().filter(x => x.st === 'Occupied'), r), e = pick([0, 1, 1, 2, 3, 3, 4, 5, 7], r); return { pt: b ? b.pt : ptOf(r), bed: b ? b.code : '', bp: int(95, 165, r) + '/' + int(55, 100, r), pulse: int(58, 128, r), spo2: int(88, 100, r), ews: e }; } },
    call: { noun: 'call', pre: 'CALL', flow: ['In queue', 'In call', 'Completed'], acts: { 'In queue': 'Answer', 'In call': 'Complete' }, cancel: 'Abandoned',
      cols: [['pt', 'Caller', 'pt'], ['purpose', 'Purpose'], ['agent', 'Agent'], ['dur', 'Duration'], ['at', 'Time', 'time']], opts: () => ({ purpose: ['Book appointment', 'Reschedule', 'Cancel appointment', 'Report enquiry', 'Billing question', 'Directions'], agent: STAFF }),
      gen: r => ({ pt: ptOf(r), purpose: pick(['Book appointment', 'Book appointment', 'Reschedule', 'Cancel appointment', 'Report enquiry', 'Billing question'], r), agent: pick(STAFF, r), dur: int(1, 9, r) + ':' + two(int(0, 59, r)) }) },
    gl: { noun: 'journal', pre: 'JV', flow: ['Draft', 'Posted'], acts: { Draft: 'Post' }, cancel: 'Reversed',
      cols: [['narr', 'Narration'], ['acct', 'Account'], ['amt', 'Amount (KWD)', 'money'], ['by', 'Prepared by'], ['at', 'Date', 'time']], opts: () => ({ acct: ['4100 OPD revenue', '4200 IPD revenue', '5100 Medical supplies', '5200 Salaries', '1200 Receivables', '2100 Payables'] }),
      gen: (r, c) => ({ narr: pick(c.narr || ['Daily revenue posting', 'Supplier accrual', 'Payroll accrual', 'Depreciation', 'Insurance remittance', 'Petty cash reimbursement'], r), acct: pick(['4100 OPD revenue', '4200 IPD revenue', '5100 Medical supplies', '5200 Salaries', '1200 Receivables', '2100 Payables'], r), amt: int(100, 25000, r) + int(0, 999, r) / 1000, by: pick(STAFF, r) }) },
  };

  /* ---------- each screen: its kind, flow and wording ---------- */
  const MCATS = mod => Object.values(CATS).filter(c => c.mod === mod && !c.hide).map(c => c.id);
  const LABC = { cat: 'lab', pool: 'lab.orders', pre: 'LAB', cancel: 'Rejected', cols: [['pt', 'Patient', 'pt'], ['item', 'Test'], ['sample', 'Sample'], ['pri', 'Priority', 'pri'], ['due', 'Due', 'due'], ['at', 'Ordered', 'time']] };
  const SC = {
    'reception.reg.patient': ['patient'],
    'reception.reg.merge': ['doc', { flow: ['Requested', 'Reviewed', 'Merged'], acts: { Requested: 'Review', Reviewed: 'Merge records' }, types: ['Duplicate MRN', 'Same civil ID, two files', 'Newborn record linkage'], who: 'staff', pre: 'MRG', noun: 'merge request' }],
    'reception.visit.opd': ['visit', { onDone: 'bill' }], 'reception.er': ['er'], 'reception.visit.adm': ['adm', { onAdd: 'admit' }], 'reception.beds': ['beds'],
    'reception.cashier': ['bill', { pool: 'finance.bill.invoice', pre: 'INV' }],
    'appointments.book.slot': ['calendar'],
    'appointments.track': ['visit', { src: 'appts', flow: ['Booked', 'Confirmed', 'Checked in', 'With doctor', 'Completed'], acts: { Booked: 'Confirm', Confirmed: 'Check in', 'Checked in': 'Call in', 'With doctor': 'Complete' }, pre: 'APT', noun: 'walk-in appointment', onDone: 'bill', onCheckin: 'opd' }],
    'appointments.book.cc': ['call'], 'appointments.sched.roster': ['sessions'],
    'emr.consult.note': ['visit', { flow: ['Waiting', 'In consultation', 'Signed'], acts: { Waiting: 'Start consultation', 'In consultation': 'Sign note' }, pre: 'ENC', noun: 'encounter' }],
    'emr.summary': ['doc', { types: ['Clinical summary', 'Discharge summary', 'Problem list review'], pre: 'SUM', noun: 'summary' }],
    'emr.consult.orders': ['order', { cat: 'mix', flow: ['Ordered', 'In progress', 'Completed'], acts: { Ordered: 'Start', 'In progress': 'Complete' } }],
    'emr.consult.rx': ['rx', { flow: ['Prescribed', 'Sent to pharmacy', 'Dispensed'], acts: { Prescribed: 'Send to pharmacy', 'Sent to pharmacy': 'Mark dispensed' } }],
    'emr.referral': ['doc', { flow: ['Requested', 'Accepted', 'Completed'], acts: { Requested: 'Accept', Accepted: 'Complete' }, typesFn: () => CLINICS().map(c => 'Referral to ' + c).concat(['Transfer to ICU', 'External referral']), pre: 'REF', noun: 'referral' }],
    'emr.inpatient': ['adm', { flow: ['Round due', 'Rounded', 'Discharge planned'], acts: { 'Round due': 'Record round', Rounded: 'Plan discharge' }, pre: 'IPD', noun: 'round', noNew: true }],
    'nursing.assess': ['doc', { typesFn: () => names('nursing.assessments'), who: 'nurse', pre: 'NAS', noun: 'assessment' }],
    'nursing.ward.vitals': ['vitals'],
    'nursing.orders': ['order', { cat: 'nurse', flow: ['Due', 'Done', 'Verified'], acts: { Due: 'Mark done', Done: 'Verify' }, pre: 'NOR', noun: 'task' }],
    'nursing.ward.mar': ['rx', { cat: 'nurse', flow: ['Due', 'Given'], acts: { Due: 'Record as given' }, cancel: 'Withheld', pre: 'MAR', noun: 'dose' }],
    'nursing.notes': ['doc', { types: ['Progress note', 'Nursing note', 'Wound care note'], who: 'nurse', pre: 'NTE', noun: 'note' }],
    'nursing.ward.handover': ['doc', { typesFn: () => { const s = catActive('hr.shifts'); return s.map((x, i) => x.name + ' to ' + (s[(i + 1) % s.length] || x).name.toLowerCase()); }, who: 'nurse', flow: ['Draft', 'Handed over', 'Accepted'], acts: { Draft: 'Hand over', 'Handed over': 'Accept' }, pre: 'HND', noun: 'handover' }],
    'nursing.discharge': ['adm', { flow: ['Planning', 'Education done', 'Ready to go'], acts: { Planning: 'Record education', 'Education done': 'Mark ready' }, pre: 'DSP', noun: 'discharge plan', noNew: true }],
    'nursing.consume': ['rx', { cat: 'nurse', flow: ['Recorded', 'Charged'], acts: { Recorded: 'Charge to bill' }, pre: 'CON', noun: 'consumption' }],
    /* One lab order stream: each lab screen shows the orders at its own steps. */
    'lab.orders': ['order', Object.assign({ flow: LABFLOW, acts: { Ordered: 'Collect sample', Collected: 'Receive', Received: 'Enter result', Resulted: 'Validate', Validated: 'Send report' } }, LABC)],
    'lab.work.sample': ['order', Object.assign({ flow: ['Ordered', 'Collected'], acts: { Ordered: 'Collect sample' }, noun: 'collection', noNew: true }, LABC)],
    'lab.accession': ['order', Object.assign({ flow: ['Collected', 'Received'], acts: { Collected: 'Receive sample' }, noun: 'sample', noNew: true }, LABC)],
    'lab.work.result': ['order', Object.assign({ flow: ['Received', 'Resulted', 'Validated'], acts: { Received: 'Enter result', Resulted: 'Validate' }, noun: 'result', noNew: true }, LABC)],
    'lab.out': ['order', Object.assign({ flow: ['Validated', 'Sent'], acts: { Validated: 'Send report' }, noun: 'report', noNew: true }, LABC)],
    'lab.critical': ['critical', { cat: 'lab' }],
    'radiology.orders': ['order', { cat: 'rad', flow: ['Ordered', 'Scheduled', 'Performed', 'Reported'], acts: { Ordered: 'Schedule', Scheduled: 'Mark performed', Performed: 'Report' }, pre: 'RAD' }],
    'radiology.exam.report': ['order', { cat: 'rad', flow: ['Performed', 'Draft report', 'Approved'], acts: { Performed: 'Draft report', 'Draft report': 'Approve' }, pre: 'RAD', noun: 'report' }],
    'radiology.out': ['order', { cat: 'rad', flow: ['Approved', 'Sent'], acts: { Approved: 'Send report' }, pre: 'RAD', noun: 'report' }],
    'radiology.critical': ['critical', { cat: 'rad', pre: 'RCF', noun: 'critical finding' }],
    'pharmacy.disp.op': ['rx', { flow: ['In queue', 'Verified', 'Dispensed'], acts: { 'In queue': 'Verify', Verified: 'Dispense' } }],
    'pharmacy.ipd': ['rx', { flow: ['New order', 'Verified', 'Sent to ward'], acts: { 'New order': 'Verify', Verified: 'Send to ward' }, pre: 'IPRX', noun: 'medication order' }],
    'pharmacy.verify': ['rx', { flow: ['Awaiting review', 'Reviewed', 'Dispensed'], acts: { 'Awaiting review': 'Review', Reviewed: 'Dispense' } }],
    'pharmacy.sale': ['bill', { flow: ['Open', 'Paid'], acts: { Open: 'Take payment' }, pre: 'CS', noun: 'sale' }],
    'pharmacy.disp.ret': ['rx', { flow: ['Requested', 'Approved', 'Refunded'], acts: { Requested: 'Approve', Approved: 'Refund' }, pre: 'RET', noun: 'return' }],
    'pharmacy.cd': ['rx', { cat: 'cd', flow: ['Issued', 'Witnessed'], acts: { Issued: 'Record witness' }, pre: 'CD', noun: 'register entry' }],
    'pharmacy.stock': ['stock', { cat: 'drug', src: 'pstock', cols: [['item', 'Drug'], ['store', 'Store'], ['qty', 'On hand', 'num'], ['min', 'Minimum', 'num'], ['exp', 'Earliest expiry', 'date']] }],
    'incident.rep.new': ['incident', { openNew: true }], 'incident.register': ['incident'], 'incident.case': ['incident', { flow: ['Investigation', 'Action plan', 'Closed'], acts: { Investigation: 'Agree action plan', 'Action plan': 'Close case' }, noun: 'case' }],
    'insurance.contracts': ['claim', { flow: ['Active', 'Renewal due'], acts: {}, pre: 'CTR', noun: 'contract' }],
    'insurance.claims.pre': ['claim', { flow: ['Requested', 'Approved'], acts: { Requested: 'Record approval' }, pre: 'PA', noun: 'pre-authorization' }],
    'insurance.claims.sub': ['claim', { pre: 'BAT', noun: 'claim' }],
    'insurance.remit': ['claim', { flow: ['Received', 'Reconciled'], acts: { Received: 'Reconcile' }, pre: 'REM', noun: 'remittance' }],
    'insurance.rejected': ['claim', { flow: ['Rejected', 'Corrected', 'Resubmitted'], acts: { Rejected: 'Correct', Corrected: 'Resubmit' }, cancel: 'Written off', pre: 'RJ', noun: 'rejection' }],
    'material.pr': ['proc', { store: true, pre: 'PR', noun: 'requisition' }],
    'material.po': ['proc', { flow: ['Draft', 'Approved', 'Sent to supplier', 'Received'], acts: { Draft: 'Approve', Approved: 'Send to supplier', 'Sent to supplier': 'Mark received' }, pre: 'PO', noun: 'purchase order' }],
    'material.grn': ['proc', { flow: ['Pending inspection', 'Accepted'], acts: { 'Pending inspection': 'Accept goods' }, cancel: 'Rejected', pre: 'GRN', noun: 'goods receipt' }],
    'material.match': ['proc', { flow: ['Unmatched', 'Matched', 'Approved for payment'], acts: { Unmatched: 'Match', Matched: 'Approve for payment' }, pre: 'VIM', noun: 'invoice' }],
    'material.returns': ['proc', { flow: ['Draft', 'Approved', 'Returned'], acts: { Draft: 'Approve', Approved: 'Mark returned' }, pre: 'PRT', noun: 'return' }],
    'material.stock.req': ['proc', { store: true, flow: ['Requested', 'Approved', 'Issued'], acts: { Requested: 'Approve', Approved: 'Issue' }, pre: 'MR', noun: 'material request' }],
    'material.stock.issue': ['proc', { store: true, flow: ['In transit', 'Received'], acts: { 'In transit': 'Confirm receipt' }, pre: 'TRF', noun: 'transfer' }],
    'material.count': ['stock', { cat: 'supply' }], 'material.stock.view': ['stock', { cat: 'supply' }],
    'finance.bill.invoice': ['bill', { pool: 'finance.bill.invoice' }], 'finance.bill.receipt': ['bill', { flow: ['Open', 'Received'], acts: { Open: 'Record receipt' }, pre: 'RV', noun: 'receipt' }],
    'finance.ar': ['claim', { flow: ['Outstanding', 'Part paid', 'Settled'], acts: { Outstanding: 'Record part payment', 'Part paid': 'Settle' }, pre: 'AR', noun: 'receivable' }],
    'finance.schemes': ['masters', { cats: ['finance.schemes'] }],
    'finance.journal': ['gl'], 'finance.posting': ['gl', { flow: ['Queued', 'Posted'], acts: { Queued: 'Post now' }, cancel: 'Failed', narr: ['Cashier shift CS-12', 'OPD invoices batch', 'Pharmacy sales batch', 'GRN accrual', 'Payroll journal'], pre: 'AP', noun: 'posting' }],
    'finance.ap': ['party'], 'finance.close': ['gl', { flow: ['Open', 'Soft closed', 'Closed'], acts: { Open: 'Soft close', 'Soft closed': 'Close period' }, narr: ['Period checklist: bank reconciliation', 'Period checklist: stock valuation', 'Period checklist: accruals', 'Period checklist: depreciation'], pre: 'PC', noun: 'checklist item' }],
    'finance.statements': ['report'], 'finance.costcenter': ['report'],
    'hr.emp.master': ['staff', { flow: ['Active', 'On leave'], acts: {}, pre: 'EMP', noun: 'employee' }],
    'hr.cred': ['staff', { flow: ['Valid', 'Expiring', 'Renewed'], acts: { Expiring: 'Record renewal' }, details: ['MOH practice licence', 'BLS certificate', 'ACLS certificate', 'Nursing council licence'], pre: 'LIC', noun: 'licence' }],
    'hr.roster': ['staff', { flow: ['Draft', 'Published'], acts: { Draft: 'Publish' }, detailsFn: () => catActive('hr.shifts').map(s => `${s.name} ${s.start}–${s.end}`).concat(['Day off']), pre: 'ROS', noun: 'roster entry' }],
    'hr.attendance': ['staff', { flow: ['Checked in', 'Checked out'], acts: { 'Checked in': 'Check out' }, cancel: 'Absent', details: ['Biometric · Gate 1', 'Biometric · Gate 2', 'Mobile check-in', 'Late by 12 min'], pre: 'ATT', noun: 'attendance' }],
    'hr.emp.leave': ['staff', { details: ['Annual leave 5 days', 'Sick leave 2 days', 'Overtime 6 hours', 'Emergency leave 1 day'], pre: 'LV', noun: 'request' }],
    'hr.payroll': ['staff', { flow: ['Calculated', 'Approved', 'Paid'], acts: { Calculated: 'Approve', Approved: 'Mark paid' }, details: ['December payroll · KWD 1,240.000', 'December payroll · KWD 890.500', 'December payroll · KWD 2,310.000', 'December payroll · KWD 640.250'], pre: 'PAY', noun: 'payroll line' }],
    'hr.eosb': ['staff', { flow: ['Calculated', 'Approved', 'Paid'], acts: { Calculated: 'Approve', Approved: 'Mark paid' }, details: ['Resignation · 6 years', 'Retirement · 22 years', 'Contract end · 3 years'], pre: 'EOS', noun: 'settlement' }],
    'hr.loans': ['staff', { flow: ['Requested', 'Approved', 'Repaying'], acts: { Requested: 'Approve', Approved: 'Start deduction' }, details: ['KWD 600 over 6 months', 'KWD 1,200 over 12 months', 'KWD 300 over 3 months'], pre: 'LN', noun: 'loan' }],
    'hr.payslips': ['staff', { flow: ['Generated', 'Sent'], acts: { Generated: 'Send payslip' }, details: ['December payslip', 'Bank file line · NBK', 'Bank file line · KFH'], pre: 'PS', noun: 'payslip' }],
    'experience.feedback': ['feedback'],
    'experience.surveys': ['feedback', { flow: ['Draft', 'Live', 'Closed'], acts: { Draft: 'Publish', Live: 'Close' }, pre: 'SRV', noun: 'survey response' }],
    'experience.app.content': ['doc', { types: ['Clinic timing notice', 'Ramadan hours', 'Flu vaccine campaign', 'New specialist joined', 'Parking update'], who: 'staff', flow: ['Draft', 'Published'], acts: { Draft: 'Publish' }, pre: 'APP', noun: 'notice' }],
  };
  function conf(optId, icon) {
    let c = SC[optId];
    if (!c) c = /\.masters$/.test(optId) || icon === 'settings-2' ? ['masters'] : icon === 'chart-column' ? ['report'] : ['doc'];
    const k = c[0], base = K[k] || {}, o = Object.assign({}, c[1] || {});
    const cfg = Object.assign({ kind: k, mod: optId.split('.')[0], id: optId }, base, o);
    cfg.flow = o.flow || base.flow || []; cfg.acts = o.acts || base.acts || {};
    if (k === 'masters') cfg.cats = o.cats || MCATS(cfg.mod);
    cfg.optsNow = () => typeof cfg.opts === 'function' ? cfg.opts(cfg) : (cfg.opts || {});
    return cfg;
  }
  const VIEWS = ['report', 'beds', 'calendar', 'sessions', 'masters'];

  /* ---------- records ---------- */
  function records(optId, ic) {
    const S = load(), c = conf(optId, ic);
    if (VIEWS.includes(c.kind)) return [];
    if (c.src === 'appts') return apptsOn(today()).sort((a, b) => a.time < b.time ? -1 : 1);
    if (c.src === 'pstock') return stockRows();
    if (c.pool && c.pool !== optId) return records(c.pool).filter(x => c.flow.includes(x.status) || (c.cancel && x.status === c.cancel));
    if (!S.s[optId]) {
      const r = rng(optId + stCo), n = c.pool ? int(30, 40, r) : int(14, 24, r);
      R0 = r;
      const list = [];
      for (let i = 0; i < n; i++) {
        const rec = make(c, r);
        rec.at = Date.now() - (Math.floor((i + 1) * (420 / n)) + int(0, 12, r)) * 60000;
        if (c.kind === 'stock') rec.status = c.status(rec);
        else { const w = c.flow.length; const st = Math.min(w - 1, Math.floor(Math.pow(r(), 0.9) * w + (i / n) * 1.3)); rec.status = c.cancel && r() < 0.05 ? c.cancel : c.flow[st]; }
        rec.hist = [[rec.status, rec.at, rec.by || pick(STAFF, r)]];
        finish(c, rec, r);
        list.push(rec);
      }
      R0 = Math.random;
      S.s[optId] = list; save();
    }
    return S.s[optId];
  }
  function make(c, r) {
    const f = c.gen ? c.gen(r || Math.random, c) : {};
    const no = c.kind === 'patient' ? f.pt.mrn : (c.pre || 'DOC') + '-' + (r ? int(10000, 99999, r) : nextNo(c.pre || 'DOC').split('-')[1]);
    return Object.assign({ id: 'w' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), no }, f);
  }
  /* A new record created now (New button, activity elsewhere in the hospital, or a connected screen). */
  function add(optId, ic, fields, by, quiet) {
    const c = conf(optId, ic);
    if (c.src === 'appts') {   // a walk-in booked into the first doctor slot now
      const doc = catActive('appointments.doctors').find(d => d.name === (fields || {}).doctor) || catActive('appointments.doctors')[0];
      const now = new Date(), t = hhmm(Math.floor((now.getHours() * 60 + now.getMinutes()) / 5) * 5);
      const a = { id: 'ap' + Date.now().toString(36), no: nextNo('APT'), pt: (fields || {}).pt || pick(load().patients), doctor: doc.name, docCode: doc.code, clinic: catName('reception.clinics', doc.clinic), type: 'Walk-in', date: today(), time: t, mins: 15, at: Date.now(), status: 'Booked', fresh: Date.now(), hist: [['Booked', Date.now(), by || who()]] };
      appts().push(a); save(); return a;
    }
    const list = c.pool ? records(c.pool) : records(optId, ic);
    if (c.onAdd === 'admit' && !quiet && fields && fields.bed) {   // New admission from the list: the chosen bed is filled
      const code = String(fields.bed).split(' · ').pop(); return admit(code, fields.pt, fields.doctor, by);
    }
    const rec = make(c, null);
    if (fields && fields.item) ['testCode', 'examCode', 'drugCode', 'sample', 'tat', 'due'].forEach(k => { if (!(k in fields)) delete rec[k]; });   // the chosen item decides its codes, from the masters
    Object.assign(rec, fields || {});
    rec.at = Date.now(); rec.fresh = Date.now();
    rec.status = c.kind === 'stock' ? c.status(rec) : c.flow[0];
    rec.hist = [[rec.status, rec.at, by || who()]];
    finish(c, rec);
    list.unshift(rec); if (list.length > 60) list.length = 60;
    onAdded(c, rec, by, quiet);
    save();
    return rec;
  }
  /* Fill in what a record needs from the masters (test turnaround, drug code, results for finished tests). */
  function finish(c, rec, r) {
    if (c.pool === 'lab.orders') {
      const t = testOf(rec); if (t) { rec.testCode = t.code; rec.tat = Number(t.tat) || 2; rec.sample = rec.sample || sampleTxt(t); }
      if (rec.due == null) rec.due = rec.at + (rec.tat || 2) * 3600e3;
      if (LABFLOW.indexOf(rec.status) >= 3 && !rec.results) { rec.results = autoResults(rec.testCode, r); rec.due = tatTxt(rec, rec.at + (rec.tat || 2) * 3600e3 * (r && r() < 0.15 ? 1.4 : 0.7)); }
    }
    if (c.kind === 'rx' && !rec.drugCode) { const d = drugByName(rec.item); if (d) rec.drugCode = d.code; }
    if (c.kind === 'rx' && !rec.qty) rec.qty = 1;
    if (c.pool === 'finance.bill.invoice') rec.keep = rec.status !== 'Paid' && rec.status !== c.cancel;
  }
  /* What a new record sets off: charges, orders routed to the lab and radiology. */
  function onAdded(c, rec, by, quiet) {
    if (c.pool === 'lab.orders') { const t = testOf(rec); if (t) addCharge({ pt: rec.pt, grp: 'Lab', code: t.code, name: t.name, price: t.price, ref: rec.id, by }); }
    if (c.id === 'radiology.orders') { const x = catActive('radiology.exams').find(e => e.code === rec.examCode || e.name === rec.item); if (x) { rec.examCode = x.code; addCharge({ pt: rec.pt, grp: 'Radiology', code: x.code, name: x.name, price: x.price, ref: rec.id, by }); } }
    if (c.id === 'emr.consult.orders' && rec.pt) {
      if (LABS().includes(rec.item)) { const l = add('lab.orders', 'clipboard-list', { pt: rec.pt, item: rec.item, pri: rec.pri, by: rec.by }, by, true); rec.ref = l.no; rec.status = 'In progress'; rec.hist.push(['Sent to laboratory · ' + l.no, Date.now(), by || who()]); }
      else if (RADS().includes(rec.item)) { const x = add('radiology.orders', 'clipboard-list', { pt: rec.pt, item: rec.item, pri: rec.pri, by: rec.by }, by, true); rec.ref = x.no; rec.status = 'In progress'; rec.hist.push(['Sent to radiology · ' + x.no, Date.now(), by || who()]); }
    }
  }
  function next(c, rec) { const i = c.flow.indexOf(rec.status); return i >= 0 && i < c.flow.length - 1 ? c.flow[i + 1] : c.kind === 'stock' && rec.status === 'Near expiry' ? 'Quarantined' : null; }
  const actOf = (c, x) => (c.acts[x.status] && next(c, x) && x.status !== c.cancel) ? c.acts[x.status] : null;
  /* What a step sets off on other screens. */
  function after(c, rec, by) {
    if (c.onCheckin === 'opd' && rec.status === 'Checked in') add('reception.visit.opd', 'clipboard-list', { pt: rec.pt, clinic: rec.clinic, doctor: rec.doctor }, by, true).status = 'Checked in';
    if (c.onDone === 'bill' && rec.status === 'Completed' && !rec.billed) {   // consultation charge, then the patient's bill with everything not yet billed
      const d = catActive('appointments.doctors').find(x => x.name === rec.doctor);
      addCharge({ pt: rec.pt, grp: 'Consultation', code: d ? d.code : '', name: 'Consultation · ' + rec.doctor, price: docFee(rec.doctor), ref: rec.id, by }); rec.billed = true;
      billPatient(rec.pt, by);
    }
    if (c.id === 'reception.visit.adm' && rec.status === 'Discharged' && rec.bedCode) { const b = bedState()[rec.bedCode]; if (b && b.st === 'Occupied') { bedCharge(rec, b.since, by); bedSet(rec.bedCode, 'Cleaning'); } }
    if (c.id === 'emr.consult.rx' && rec.status === 'Sent to pharmacy') { const q = add('pharmacy.disp.op', 'list-ordered', { pt: rec.pt, item: rec.item, drugCode: rec.drugCode, qty: rec.qty, dose: rec.dose, by: rec.by }, by, true); rec.ref = q.no; }
    if (c.pool === 'lab.orders' && rec.status === 'Resulted') { const x = (rec.results || []).find(v => /^Critical/.test(v.flag)); if (x && !rec.crit) { rec.crit = true; add('lab.critical', 'bell-ring', { pt: rec.pt, item: x.name + ' (' + rec.item + ')', val: x.val + (x.unit ? ' ' + x.unit : ''), loc: 'Laboratory', doctor: rec.by }, 'Laboratory', true); } }
    if (c.pool === 'finance.bill.invoice') {
      if (rec.status === 'Billed' && rec.payerAmt > 0 && !rec.claim) { const cl = add('insurance.claims.sub', 'layers', { pt: rec.pt, payer: rec.payer, svc: rec.svc, amt: rec.payerAmt }, by, true); rec.claim = cl.no; }
      if (rec.status === 'Paid') { rec.keep = false; const rv = add('finance.bill.receipt', 'banknote', { pt: rec.pt, svc: 'Payment for ' + rec.no, payer: rec.mode || 'Cash', amt: rec.ptAmt || 0 }, by, true); rv.status = 'Received'; rv.hist.push(['Received', Date.now(), by || who()]); rec.receipt = rv.no; }
    }
    if (c.id === 'pharmacy.disp.ret' && rec.status === 'Refunded') { const d = drugOf(rec), st = storeFor('pharmacy.disp.op'); if (d && st) { stockReceive(st.code, d.code, rec.qty, 'RET-' + rec.no, Date.now() + 365 * 864e5, by); addCharge({ pt: rec.pt, grp: 'Pharmacy', code: d.code, name: 'Return · ' + d.name, qty: -rec.qty, price: d.price, ref: rec.id, by }); } }
    save();
  }
  function advance(optId, ic, recId, by) {
    const list = records(optId, ic), c = conf(optId, ic), rec = list.find(x => x.id === recId); if (!rec) return null;
    if (c.src === 'pstock') return stockStep(c, rec, by);
    const n = next(c, rec); if (!n) return null;
    if (isDispense(c, n) && !dispense(c, rec, by)) return null;
    if (c.pool === 'lab.orders' && n === 'Resulted') { if (!rec.results) rec.results = autoResults(rec.testCode); rec.due = tatTxt(rec, Date.now()); }
    rec.status = n; rec.fresh = Date.now(); rec.hist.push([n, Date.now(), by || who()]); save();
    after(c, rec, by);
    return rec;
  }
  function cancel(optId, ic, recId, reason) {
    const list = records(optId, ic), c = conf(optId, ic), rec = list.find(x => x.id === recId); if (!rec || !c.cancel) return null;
    rec.status = c.cancel; rec.reason = reason; rec.hist.push([c.cancel, Date.now(), who(), reason]);
    const S = load(); S.charges = charges().filter(ch => !(ch.ref === rec.id && !ch.inv));   // an unbilled charge goes with the cancelled order
    if (c.pool === 'finance.bill.invoice') { rec.keep = false; charges().forEach(ch => { if (ch.inv === rec.no) ch.inv = null; }); }   // its charges can be billed again
    save(); return rec;
  }
  function advanceAny(optId, ic, by) {
    const list = records(optId, ic), c = conf(optId, ic);
    const open = list.filter(x => actOf(c, x) && (c.src !== 'appts' || x.at < Date.now() + 1800e3));
    if (!open.length) return null;
    const rec = open[Math.floor(Math.random() * Math.min(open.length, 8))];
    return advance(optId, ic, rec.id, by);
  }
  const isOpen = (c, x) => !!actOf(c, x);
  function openCount(optId, ic) {
    const c = conf(optId, ic);
    if (c.kind === 'report' || c.kind === 'masters' || c.kind === 'sessions') return null;
    if (c.kind === 'beds') return beds().filter(x => x.st === 'Vacant').length;
    if (c.kind === 'calendar') return apptsOn(today()).filter(a => a.status === 'Booked' || a.status === 'Confirmed').length;
    return records(optId, ic).filter(x => isOpen(c, x)).length;
  }

  /* =====================================================================
   * LAB: tests and their result parameters come from the masters.
   * ===================================================================== */
  const testOf = rec => catRow('lab.tests', rec.testCode) || catActive('lab.tests').find(t => t.name === rec.item) || null;
  const sampleTxt = t => { const sm = catRow('lab.samples', t.sample); return sm ? sm.name + (sm.container ? ' · ' + sm.container : '') : ''; };
  const labParams = code => catActive('lab.params').filter(p => p.test === code);
  const isNum = v => v !== '' && v != null && !isNaN(Number(v));
  function flagOf(p, v) {
    if (!isNum(v) || !isNum(p.low) && !isNum(p.high) && !isNum(p.critLow) && !isNum(p.critHigh)) return '';
    v = Number(v);
    if (isNum(p.critLow) && v < Number(p.critLow)) return 'Critical low';
    if (isNum(p.critHigh) && v > Number(p.critHigh)) return 'Critical high';
    if (isNum(p.low) && v < Number(p.low)) return 'Low';
    if (isNum(p.high) && v > Number(p.high)) return 'High';
    return '';
  }
  const rangeTxt = p => isNum(p.low) || isNum(p.high) ? `${isNum(p.low) ? p.low : ''}–${isNum(p.high) ? p.high : ''}` : '';
  function autoResults(code, r) {
    r = r || Math.random;
    const ps = labParams(code);
    if (!ps.length) return [{ code: 'RES', name: 'Result', unit: '', range: '', val: 'Reported', flag: '' }];
    return ps.map(p => {
      let val;
      if (!isNum(p.low) && !isNum(p.high)) val = /cult/i.test(p.name) ? pick(['No growth after 48 hours', 'No growth after 48 hours', 'E. coli isolated, sensitivity to follow'], r) : pick(['Within normal limits', 'Within normal limits', 'Protein trace, leucocytes ++'], r);
      else { const lo = isNum(p.low) ? Number(p.low) : 0, hi = isNum(p.high) ? Number(p.high) : lo * 2 || 1, span = hi - lo || 1, x = r();
        const v = x < 0.015 && isNum(p.critHigh) ? Number(p.critHigh) * 1.1 : x < 0.03 && isNum(p.critLow) ? Number(p.critLow) * 0.9 : x < 0.14 ? hi + span * (0.05 + r() * 0.3) : x < 0.22 ? Math.max(0, lo - span * (0.05 + r() * 0.2)) : lo + span * (0.1 + r() * 0.8);
        val = Math.round(v * (span < 2 ? 100 : 10)) / (span < 2 ? 100 : 10); }
      return { code: p.code, name: p.name, unit: p.unit || '', range: rangeTxt(p), val, flag: flagOf(p, val) };
    });
  }
  function tatTxt(rec, doneAt) { const late = doneAt - (rec.due || doneAt); if (typeof rec.due !== 'number' || late <= 0) return 'On time'; const m = Math.round(late / 60e3); return 'Late by ' + (m < 60 ? m + ' min' : Math.round(m / 60) + ' h'); }
  function setResults(rec, results) { rec.results = results; save(); }

  /* =====================================================================
   * PHARMACY STOCK: batches per store and drug, issued earliest expiry first.
   * ===================================================================== */
  const pstores = () => catActive('pharmacy.stores');
  const drugByName = n => catActive('pharmacy.drugs').find(d => d.name === n) || cat('pharmacy.drugs').find(d => d.name === n) || null;
  const drugOf = rec => catRow('pharmacy.drugs', rec.drugCode) || drugByName(rec.item);
  const qtyFor = (form, r) => /Tablet|Capsule/.test(form || '') ? int(2, 6, r) * 5 : /Injection/.test(form || '') ? int(1, 4, r) : 1;
  function storeFor(optId) {
    const want = optId === 'pharmacy.ipd' ? 'Inpatients' : 'Outpatients', l = pstores();
    return l.find(s => s.use === want) || l[optId === 'pharmacy.ipd' && l.length > 1 ? 1 : 0] || null;
  }
  function stock() {
    const S = load();
    if (!S.stock) {
      S.stock = {}; S.sflag = {}; S.shist = {}; S.quar = [];
      const r = rng('stock' + stCo);
      pstores().forEach(s => { S.stock[s.code] = {}; catActive('pharmacy.drugs').forEach(d => { const min = Number(d.min) || 50, x = r(), q = x < 0.12 ? int(0, Math.max(1, min - 1), r) : int(min, min * 3, r), part = Math.round(q * 0.35), lots = [];
        if (q - part > 0) lots.push({ b: 'B' + int(10000, 99999, r), q: q - part, e: Date.now() + (x > 0.93 ? int(15, 55, r) : int(90, 400, r)) * 864e5 });
        if (part > 0) lots.push({ b: 'B' + int(10000, 99999, r), q: part, e: Date.now() + int(300, 900, r) * 864e5 });
        S.stock[s.code][d.code] = lots; }); });
      save();
    }
    S.sflag = S.sflag || {}; S.shist = S.shist || {}; S.quar = S.quar || [];
    return S.stock;
  }
  function lots(store, code) { const st = stock(); st[store] = st[store] || {}; return (st[store][code] = st[store][code] || []); }
  const onHand = (store, code) => lots(store, code).reduce((n, l) => n + l.q, 0);
  function stockUse(store, code, qty) {
    if (onHand(store, code) < qty) return false;
    const l = lots(store, code).sort((a, b) => a.e - b.e); let left = qty;
    l.forEach(x => { const t = Math.min(x.q, left); x.q -= t; left -= t; });
    stock()[store][code] = l.filter(x => x.q > 0); save(); return true;
  }
  function stockReceive(store, code, qty, batch, exp, by) {
    lots(store, code).push({ b: batch, q: Number(qty), e: exp }); const S = load(), id = store + '|' + code;
    delete S.sflag[id]; (S.shist[id] = S.shist[id] || []).push(['Received ' + qty + ' · batch ' + batch, Date.now(), by || who()]); save();
  }
  function stockRow(s, d) {
    const S = load(); stock(); const id = s.code + '|' + d.code, l = lots(s.code, d.code), qty = l.reduce((n, x) => n + x.q, 0), min = Number(d.min) || 0, exp = l.length ? Math.min.apply(null, l.map(x => x.e)) : null;
    if (qty >= min && S.sflag[id] === 'Reorder raised') delete S.sflag[id];
    const status = qty < min ? (S.sflag[id] === 'Reorder raised' ? 'Reorder raised' : 'Low stock') : exp && exp - Date.now() < 60 * 864e5 ? 'Near expiry' : 'In stock';
    return { id, no: d.code, code: d.code, item: d.name, store: s.name, storeCode: s.code, qty, min, exp, status, controlled: !!d.controlled, lots: l, hist: (S.shist[id] || []).length ? S.shist[id] : [['Stock count', Date.now() - 864e5, 'Pharmacy']] };
  }
  function stockRows() { const out = []; pstores().forEach(s => catActive('pharmacy.drugs').forEach(d => out.push(stockRow(s, d)))); return out; }
  function stockStep(c, rec, by) {
    const S = load(), h = S.shist[rec.id] = S.shist[rec.id] || [];
    if (rec.status === 'Low stock') {
      S.sflag[rec.id] = 'Reorder raised';
      const d = catRow('pharmacy.drugs', rec.code), q = Math.max(rec.min * 2 - rec.qty, rec.min);
      const po = add('material.po', 'shopping-bag', { party: pick(SUPPLIERS()), item: rec.item, lines: 1, amt: r3((Number(d && d.price) || 1) * q) }, by, true);
      h.push(['Reorder raised · ' + po.no + ' for ' + q, Date.now(), by || who()]);
    } else if (rec.status === 'Near expiry') {
      const l = lots(rec.storeCode, rec.code), out = l.filter(x => x.e - Date.now() < 60 * 864e5);
      stock()[rec.storeCode][rec.code] = l.filter(x => !out.includes(x)); out.forEach(x => S.quar.push(Object.assign({ store: rec.storeCode, code: rec.code, at: Date.now() }, x)));
      h.push(['Quarantined ' + out.reduce((n, x) => n + x.q, 0) + ' (batch ' + out.map(x => x.b).join(', ') + ')', Date.now(), by || who()]);
    } else return null;
    save();
    const row = stockRow(catRow('pharmacy.stores', rec.storeCode), catRow('pharmacy.drugs', rec.code)); row.fresh = Date.now(); return row;
  }
  const isDispense = (c, n) => c.mod === 'pharmacy' && c.kind === 'rx' && c.id !== 'pharmacy.disp.ret' && c.id !== 'pharmacy.cd' && (n === 'Dispensed' || n === 'Sent to ward');
  /* A step that cannot be done yet, and why (for example not enough stock to dispense). */
  function preStep(optId, ic, recId) {
    const c = conf(optId, ic), rec = records(optId, ic).find(x => x.id === recId); if (!rec) return null;
    const n = next(c, rec);
    if (isDispense(c, n)) {
      const d = drugOf(rec), st = storeFor(optId);
      if (!d) return `${rec.item} is not in the formulary.`;
      if (!st) return 'No pharmacy store is set up.';
      const have = onHand(st.code, d.code);
      if (have < rec.qty) return `Not enough ${d.name} in ${st.name}: ${have} on hand, ${rec.qty} needed. Receive stock first.`;
    }
    return null;
  }
  function dispense(c, rec, by) {
    const d = drugOf(rec), st = storeFor(c.id); if (!d || !st || !stockUse(st.code, d.code, rec.qty)) return false;
    rec.store = st.name; rec.drugCode = d.code;
    addCharge({ pt: rec.pt, grp: 'Pharmacy', code: d.code, name: d.name, qty: rec.qty, price: d.price, ref: rec.id, by });
    if (d.controlled) add('pharmacy.cd', 'lock-keyhole', { pt: rec.pt, item: d.name, drugCode: d.code, qty: rec.qty, dose: rec.dose, by: rec.by }, by, true);
    return true;
  }

  /* =====================================================================
   * BILLING: every service a patient receives becomes a charge; invoices price the charges for the payer
   * (payer price lists), apply a discount scheme and split the amount between payer and patient.
   * ===================================================================== */
  const r3 = n => Math.round(Number(n || 0) * 1000) / 1000;
  function charges() { const S = load(); return S.charges || (S.charges = []); }
  function addCharge(o) {
    if (!o.pt) return null;
    const ch = { id: 'ch' + Date.now().toString(36) + Math.floor(Math.random() * 1e5), mrn: o.pt.mrn, pt: o.pt, at: Date.now(), grp: o.grp, code: o.code || '', name: o.name, qty: Number(o.qty) || 1, price: r3(o.price), ref: o.ref || '', by: o.by || who(), inv: null };
    const l = charges(); l.unshift(ch); if (l.length > 600) l.length = 600; save(); return ch;
  }
  const unbilled = mrn => charges().filter(c => c.mrn === mrn && !c.inv);
  function payerOf(pt) {
    const ps = catActive('insurance.payers'), self = ps.find(p => p.type === 'Self pay') || ps[0] || {};
    const code = pt && pt.payer ? pt.payer : (pt && parseInt(String(pt.mrn).replace(/\D/g, ''), 10) % 5 < 3 ? self.code : (ps.filter(p => p.type !== 'Self pay')[(parseInt(String(pt && pt.mrn).replace(/\D/g, ''), 10) || 0) % Math.max(1, ps.length - 1)] || self).code);
    return ps.some(p => p.code === code) ? code : self.code;
  }
  function priceFor(grp, base, payer) {
    const pl = catActive('finance.pricelists').filter(p => p.payer === payer);
    const p = pl.find(x => x.applies === grp) || pl.find(x => x.applies === 'All');
    return r3(Number(base || 0) * (1 + (p ? Number(p.adj) || 0 : 0) / 100));
  }
  function calc(items, payer, scheme) {
    const py = catRow('insurance.payers', payer) || {}, sc = scheme ? catRow('finance.schemes', scheme) : null;
    const lines = items.map(i => { const unit = priceFor(i.grp, i.price, py.code); return { cid: i.id || '', grp: i.grp, code: i.code || '', name: i.name, qty: Number(i.qty) || 1, base: r3(i.price), unit, amt: r3(unit * (Number(i.qty) || 1)) }; });
    const gross = r3(lines.reduce((n, l) => n + l.amt, 0)), disc = sc ? r3(gross * (Number(sc.pct) || 0) / 100) : 0, net = r3(gross - disc);
    const cover = py.type === 'Self pay' || !py.code ? 0 : Number(py.cover) || 0, payerAmt = r3(net * cover / 100), ptAmt = r3(net - payerAmt);
    return { lines, gross, disc, net, payerAmt, ptAmt, cover, payer: py.code || '', payerName: py.name || 'Self pay', scheme: sc ? sc.code : '', schemeName: sc ? sc.name : '', pct: sc ? Number(sc.pct) || 0 : 0, approval: sc ? sc.approval : '', preauth: cover > 0 && Number(py.preauth) > 0 && payerAmt > Number(py.preauth) };
  }
  const invFields = (v, pt) => ({ pt, svc: v.lines.length ? v.lines[0].name + (v.lines.length > 1 ? ' + ' + (v.lines.length - 1) + ' more' : '') : 'Services', payer: v.payerName, payerCode: v.payer, scheme: v.schemeName, lines: v.lines, gross: v.gross, disc: v.disc, payerAmt: v.payerAmt, ptAmt: v.ptAmt, amt: v.net });
  function sampleItems(r) {
    const d = pick(catActive('appointments.doctors'), r) || {}, out = [{ grp: 'Consultation', code: d.code, name: 'Consultation · ' + d.name, qty: 1, price: Number(d.fee) || 20 }];
    if (r() < 0.6) { const t = pick(catActive('lab.tests'), r); if (t) out.push({ grp: 'Lab', code: t.code, name: t.name, qty: 1, price: t.price }); }
    if (r() < 0.25) { const x = pick(catActive('radiology.exams'), r); if (x) out.push({ grp: 'Radiology', code: x.code, name: x.name, qty: 1, price: x.price }); }
    if (r() < 0.5) { const g = pick(catActive('pharmacy.drugs').filter(z => !z.controlled), r); if (g) { const q = qtyFor(g.form, r); out.push({ grp: 'Pharmacy', code: g.code, name: g.name, qty: q, price: g.price }); } }
    return out;
  }
  /* Raise an invoice for chosen charges and services. */
  function invoice(pt, items, payer, scheme, by, quiet) {
    const v = calc(items, payer, scheme), rec = add('finance.bill.invoice', 'receipt-text', invFields(v, pt), by, quiet);
    items.forEach(i => { if (i.id) { const ch = charges().find(c => c.id === i.id); if (ch) ch.inv = rec.no; } });
    if (v.preauth) { const pa = add('insurance.claims.pre', 'shield-question-mark', { pt, payer: v.payerName, svc: rec.svc, amt: v.payerAmt }, by, true); rec.preauth = pa.no; }
    save(); return rec;
  }
  function billPatient(pt, by) { const items = unbilled(pt.mrn); return items.length ? invoice(pt, items, payerOf(pt), '', by, true) : null; }
  function bedCharge(adm, since, by) {
    if (!adm || adm.bedBilled || !adm.bedCode) return;
    const bed = catRow('reception.beds', adm.bedCode), w = bed ? catRow('reception.wards', bed.ward) : null; if (!w) return;
    const days = Math.max(1, Math.ceil((Date.now() - (since || Date.now())) / 864e5));
    addCharge({ pt: adm.pt, grp: 'Bed', code: w.code, name: 'Bed charge · ' + w.name, qty: days, price: w.rate, ref: adm.id, by }); adm.bedBilled = true;
  }

  /* ---------- one patient across the hospital (F4) ---------- */
  function patientFind(q) { q = String(q || '').toLowerCase().trim(); if (!q) return load().patients.slice(0, 12); return load().patients.filter(p => (p.name + ' ' + p.mrn + ' ' + p.mobile).toLowerCase().includes(q)).slice(0, 30); }
  function patientRecords(mrn) {
    const S = load(), out = [];
    Object.keys(S.s).forEach(k => S.s[k].forEach(x => { if (x.pt && x.pt.mrn === mrn) out.push({ ws: k, rec: x }); }));
    const ap = appts().filter(a => a.pt && a.pt.mrn === mrn).sort((a, b) => a.at - b.at);
    const bed = beds().find(b => b.pt && b.pt.mrn === mrn);
    return { lists: out, appts: ap, bed };
  }

  /* ---------- formatting ---------- */
  const fmtTime = ms => { const d = new Date(ms), t = new Date(); return d.toDateString() === t.toDateString() ? two(d.getHours()) + ':' + two(d.getMinutes()) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
  const fmtDay = ms => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const ago = ms => { const s = Math.max(0, Math.round((Date.now() - ms) / 1000)); return s < 45 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : fmtDay(ms); };
  const DONE = /^(Completed|Discharged|Paid|Validated|Sent|Approved|Closed|Resolved|Signed|Posted|Dispensed|Given|Received|Reconciled|Acknowledged|Published|Active|ID verified|Verified|Refunded|Witnessed|Checked out|Renewed|Valid|In stock|Merged|Accepted|Charged|Settled|Matched|Approved for payment|Returned|Issued|Reported|Ready to go|Sent to ward|Resubmitted|Checked in|Repaying|Quarantined|Sent to supplier)$/;
  function tone(c, st) {
    if (st === c.cancel || /^(Rejected|Failed|Low stock|No-show|Abandoned|Absent|Left without being seen|Cancelled)$/.test(st)) return 'err';
    if (c.kind === 'critical' && st === 'New') return 'err';
    if (st === 'In stock') return 'ok';
    if (/^(Near expiry|Expiring|Renewal due|Reorder raised|Unmatched|Outstanding)$/.test(st)) return 'warn';
    if (st === 'Inactive' || st === 'On leave') return 'neutral';
    const i = c.flow.indexOf(st);
    if (i === c.flow.length - 1 || (DONE.test(st) && i !== 0)) return 'ok';
    return i <= 0 ? 'warn' : 'info';
  }
  const priTone = v => /^(STAT|ESI 1|ESI 2|Major)$/.test(v) || (typeof v === 'number' && v >= 5) ? 'err' : /^(Urgent|ESI 3|Moderate)$/.test(v) || (typeof v === 'number' && v >= 3) ? 'warn' : 'neutral';
  function cell(t, v) {
    if (v == null || v === '') return '<span class="mute">—</span>';
    if (t === 'pt') return `<b>${esc(v.name)}</b><div class="small muted mono">${esc(v.mrn)} · ${esc(v.age + ' ' + v.sex)}</div>`;
    if (t === 'money') return `<span class="mono">${kwd(v)}</span>`;
    if (t === 'time') return `<span class="mono">${fmtTime(v)}</span>`;
    if (t === 'date') return `<span class="mono">${fmtDay(v)}</span>`;
    if (t === 'pri') return `<span class="badge b-${priTone(v)}">${esc(v)}</span>`;
    if (t === 'num') return `<span class="mono">${esc(v)}</span>`;
    if (t === 'due') return typeof v === 'string' ? `<span class="badge b-${/^On time/.test(v) ? 'ok' : 'warn'}">${esc(v)}</span>` : v < Date.now() ? `<span class="badge b-err">Overdue · ${fmtTime(v)}</span>` : `<span class="mono">${fmtTime(v)}</span>`;
    return esc(v);
  }
  const text = (t, v) => v == null ? '' : t === 'pt' ? v.name + ' (' + v.mrn + ')' : t === 'money' ? 'KWD ' + kwd(v) : t === 'time' || t === 'date' ? fmtDay(v) + ' ' + fmtTime(v) : t === 'due' && typeof v === 'number' ? fmtTime(v) : String(v);

  const WS = { K, SC, CATS, conf, records, add, advance, advanceAny, cancel, next, actOf, isOpen, openCount,
    cat, catActive, catRow, catName, catLabel, catSave, catDelete, catUsage, names,
    beds, wards, bedSet, bedLabel, freePatients, admit, transfer, discharge, admissionOf, BED_ST,
    appts, apptsOn, apptStatus, slotsFor, sessionsOn, onLeave, book, reschedule, nextFree, taken, DAYS,
    patientFind, patientRecords, load, save, person, pick, int, kwd, fmtTime, fmtDay, ago, tone, cell, text, REPORTS, NURSES, DEPTS, LAB_CRIT, RAD_CRIT, LOCS, rng,
    today, addDays, mins, hhmm, atOf, docFee, GROUPS, LABFLOW,
    testOf, labParams, flagOf, rangeTxt, autoResults, setResults,
    pstores, storeFor, lots, onHand, stockUse, stockReceive, drugOf, preStep,
    charges, addCharge, unbilled, payerOf, priceFor, calc, invoice, r3 };
  /* Lists that follow the masters (read live every time). */
  [['DOCS', DOCS], ['CLINICS', CLINICS], ['LABS', LABS], ['RADS', RADS], ['DRUGS', DRUGS], ['SUPPLIES', SUPPLIES], ['SUPPLIERS', SUPPLIERS], ['PAYERS', PAYERS], ['INC_TYPES', INC_TYPES], ['TOPICS', TOPICS], ['WARDS', () => wards().map(w => [w.name, w.code])]].forEach(([k, f]) => Object.defineProperty(WS, k, { get: f, enumerable: true }));
  window.WS = WS;
})();
