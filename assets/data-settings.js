/* App Settings seed (Administration > System > App Settings): portal colours,
 * release versions for every channel, and maintenance mode. Dummy data only.
 * Loaded after data-core.js. Adds window.SEED.appSettings. */
(function () {
  const S = window.SEED;
  S.appSettings = {
    schema: 3,
    theme: { preset: 'navy', primary: '', rail: '', radius: 'default', updatedBy: 'Sara Al-Mutairi', updatedAt: '2026-11-02 10:15' },
    channels: [
      { id: 'web', name: 'Staff web portal', icon: 'monitor', current: '1.4.2', build: '2026.11.24.1', min: '', force: false, releasedAt: '2026-11-24', env: 'Production',
        live: true, store: 'https://his.tibbihealth.example', maint: false, msgEn: 'The staff portal is being updated. Please try again in a few minutes.', msgAr: 'يتم تحديث بوابة الموظفين. يرجى المحاولة مرة أخرى بعد بضع دقائق.' },
      { id: 'android', name: 'Patient app · Android', icon: 'smartphone', current: '1.3.0', build: '130', min: '1.2.0', force: false, releasedAt: '2026-11-18', env: 'Google Play',
        live: true, store: 'https://play.google.com/store/apps/details?id=com.tibbihealth.orbit', updateAvailable: false, maint: false, msgEn: "We're currently performing maintenance. Please check back shortly.", msgAr: 'نقوم حالياً بأعمال الصيانة. يرجى العودة بعد قليل.' },
      { id: 'ios', name: 'Patient app · iOS', icon: 'tablet-smartphone', current: '1.3.0', build: '130', min: '1.2.0', force: false, releasedAt: '2026-11-19', env: 'App Store',
        live: true, store: 'https://apps.apple.com/app/tibbi-orbit/id6741234567', updateAvailable: true, maint: false, msgEn: 'Back shortly — we are upgrading the app.', msgAr: '' },
      { id: 'api', name: 'Backend API', icon: 'server', current: '2.6.0', build: '2026.11.24.2', min: '', force: false, releasedAt: '2026-11-24', env: 'Production', store: 'https://api.tibbihealth.example' },
    ],
    releases: [
      { id: 'rl_12', channel: 'web', version: '1.5.0', date: '2026-12-08', status: 'Scheduled', notes: 'Insurance e-claims batch export and Arabic print layouts.', by: 'Sara Al-Mutairi' },
      { id: 'rl_11', channel: 'web', version: '1.4.2', date: '2026-11-24', status: 'Live', notes: 'Pharmacy dispense fixes and faster patient search.', by: 'Sara Al-Mutairi' },
      { id: 'rl_10', channel: 'api', version: '2.6.0', date: '2026-11-24', status: 'Live', notes: 'HL7 lab result interface and audit export.', by: 'Tibbi IT Governance' },
      { id: 'rl_09', channel: 'ios', version: '1.3.0', date: '2026-11-19', status: 'Live', notes: 'Lab results with trends, family profiles.', by: 'Tibbi IT Governance' },
      { id: 'rl_08', channel: 'android', version: '1.3.0', date: '2026-11-18', status: 'Live', notes: 'Lab results with trends, family profiles.', by: 'Tibbi IT Governance' },
      { id: 'rl_07', channel: 'web', version: '1.4.1', date: '2026-11-10', status: 'Replaced', notes: 'Duty roster approval flow.', by: 'Sara Al-Mutairi' },
      { id: 'rl_06', channel: 'web', version: '1.4.0', date: '2026-11-03', status: 'Rolled back', notes: 'New billing screen. Rolled back after a rounding issue; fixed in 1.4.1.', by: 'Sara Al-Mutairi' },
      { id: 'rl_05', channel: 'android', version: '1.2.0', date: '2026-10-20', status: 'Replaced', notes: 'Appointment booking and online payment.', by: 'Tibbi IT Governance' },
      { id: 'rl_04', channel: 'ios', version: '1.2.0', date: '2026-10-21', status: 'Replaced', notes: 'Appointment booking and online payment.', by: 'Tibbi IT Governance' },
    ],
    /* Patient app push notifications, last 7 days (shown on App control). */
    push: { phones: 1284, people: 1102, sent: 9620, delivered: 9410, failed: 38, notSent: 172,
      reasons: [[124, 'the person has not signed in to the app on any phone yet (or signed out). The message waits in their in-app list.'], [48, 'notifications are turned off on the phone.']] },
    maintenance: {
      on: false, scope: ['web', 'android', 'ios'], from: '', to: '',
      msgEn: 'Tibbi Orbit is under maintenance. We will be back shortly.',
      msgAr: 'نظام طبي أوربت تحت الصيانة. سنعود قريباً.',
      exemptRoles: ['ro_sys', 'ro_demo'], updatedBy: 'Sara Al-Mutairi', updatedAt: '2026-11-20 09:30',
    },
    /* Language defaults and translation overrides (operational configuration).
     * default: language a new browser opens in; arabic: show the EN / AR switch;
     * overrides: English text -> Arabic text that replaces the standard translation. */
    language: {
      default: 'en', arabic: true,
      overrides: { 'Tibbi Orbit': 'طبي أوربت' },
      updatedBy: 'Sara Al-Mutairi', updatedAt: '2026-11-20 09:30',
    },
  };
  /* ---------- Hospital settings (Administration > System > Hospital Settings) ----------
   * Each hospital (company) shapes the system to its own way of working without code changes:
   * branding, its own names for labels, which built-in features are on, form fields, print formats
   * for reports and bills, and plugins for customisation kept apart from the core.
   * Saved per company in db.hospitalSettings[companyId]; these are the catalogues and defaults. */

  /* Forms whose fields a hospital can rename, hide, make required, reorder and extend with its own fields.
   * live: the screen uses the settings now. Fields: [key (element id on the screen), standard label, locked (required)]. */
  S.formCatalog = [
    { key: 'department', name: 'Department', icon: 'layers', page: 'departments.html', live: true, fields: [
      ['fBr', 'Branch', true], ['fName', 'Department name (English)', true], ['fNameAr', 'Department name (Arabic)'], ['fCode', 'Department code', true], ['fType', 'Department type', true],
      ['fSet', 'Care setting'], ['fHod', 'Head of department'], ['fC', 'Flag C'], ['fDesc', 'Description']] },
    { key: 'warehouse', name: 'Warehouse', icon: 'warehouse', page: 'warehouses.html', live: true, fields: [
      ['fBr', 'Branch', true], ['fDp', 'Department'], ['fName', 'Warehouse name', true], ['fCode', 'Warehouse code', true], ['fType', 'Warehouse type', true], ['fCat', 'Warehouse category'],
      ['fLoc', 'Location'], ['fC', 'Flag C'], ['fDesc', 'Description']] },
    { key: 'employee', name: 'HR employee', icon: 'id-card', page: 'employees.html', live: true, fields: [
      ['fRef', 'Employee reference', true], ['fName', 'Full name', true], ['fJob', 'Job title', true], ['fBr', 'Branch', true],
      ['fDp', 'Department'], ['fHod', 'Head of department for'], ['fEdu', 'Education']] },
    { key: 'company', name: 'Company', icon: 'building-2', page: 'companies.html', live: true, fields: [
      ['fName', 'Company name (English)', true], ['fNameAr', 'Company name (Arabic)'], ['fCode', 'Company code', true], ['fLegal', 'Legal name'],
      ['fReg', 'Registration reference'], ['fContact', 'Contact person'], ['fDesc', 'Description']] },
    { key: 'branch', name: 'Branch', icon: 'hospital', page: 'companies.html', live: true, fields: [
      ['fName', 'Branch name (English)', true], ['fNameAr', 'Branch name (Arabic)'], ['fCode', 'Branch code', true], ['fSite', 'Site type', true],
      ['fReg', 'Registration reference'], ['fDesc', 'Description']] },
    { key: 'user', name: 'User', icon: 'user-round', page: 'users.html', live: true, fields: [
      ['fName', 'Display name', true], ['fNameAr', 'Display name (Arabic)'], ['fLogin', 'Username', true], ['fEmail', 'Email'], ['fMobile', 'Mobile'], ['fClass', 'Classification']] },
    { key: 'patient', name: 'Patient registration', icon: 'user-round-plus', module: 'reception', fields: [
      ['mrn', 'MRN', true], ['first', 'First name', true], ['middle', 'Middle name'], ['last', 'Family name', true], ['nameAr', 'Name in Arabic'],
      ['dob', 'Date of birth', true], ['gender', 'Gender', true], ['civil', 'Civil ID'], ['passport', 'Passport number'], ['nationality', 'Nationality'],
      ['mobile', 'Mobile', true], ['email', 'Email'], ['address', 'Address'], ['blood', 'Blood group'], ['marital', 'Marital status'],
      ['emergency', 'Emergency contact'], ['payer', 'Payer (cash or insurance)'], ['referral', 'Referral source']] },
    { key: 'appointment', name: 'Appointment booking', icon: 'calendar-plus', module: 'appointments', fields: [
      ['patient', 'Patient', true], ['clinic', 'Clinic', true], ['doctor', 'Doctor', true], ['slot', 'Date and time', true], ['type', 'Visit type'],
      ['reason', 'Reason for visit'], ['channel', 'Booked through'], ['notes', 'Notes']] },
  ];
  /* Common terms a hospital often calls by its own name. Changing one changes it on every screen. */
  S.labelSuggestions = ['Patient', 'Patients', 'Department', 'Departments', 'Branch', 'Branches', 'Employee', 'Employees', 'Doctor', 'Clinic', 'Clinics',
    'Warehouse', 'Warehouses', 'MRN', 'Invoice', 'Receipt', 'Ward', 'Head of department', 'Job title', 'Description', 'Location', 'Company', 'Company and Branch Master', 'Department Master', 'Warehouse Master', 'User Master', 'HR Employees'];

  /* Print formats. type: report | invoice | receipt | credit | estimate | label. Every hospital starts with these and edits them. */
  const PF = (o) => Object.assign({ status: 'Active', paper: 'A4', orient: 'portrait', logoPos: 'left', showLogo: true, showAddress: true, showContact: true, showReg: true,
    bilingual: false, color: '', font: 'Inter', fontSize: 11, header: '', footer: '', pageNo: true, printedBy: true, watermark: '', signatures: [], margins: 'normal' }, o);
  S.printFormats = [
    PF({ id: 'pf_report', type: 'report', name: 'Standard report', isDefault: true, orient: 'landscape', footer: 'Confidential. For internal use only.', signatures: ['Prepared by', 'Reviewed by'] }),
    PF({ id: 'pf_report_p', type: 'report', name: 'Report, portrait', orient: 'portrait', footer: 'Confidential. For internal use only.' }),
    PF({ id: 'pf_invoice', type: 'invoice', name: 'Tax invoice', isDefault: true, title: 'Tax invoice', bilingual: true, number: '{BR}-INV-{YYYY}-{#####}', nextNo: 1,
      columns: ['code', 'desc', 'qty', 'price', 'disc', 'tax', 'net'], taxLabel: 'VAT', taxRate: 0, currency: 'KWD', decimals: 3, showQr: true, showPayer: true, showPatientShare: true,
      amountWords: true, terms: 'Payment is due on receipt. Insurance claims are subject to payer approval.', footer: 'Thank you for choosing us.', signatures: ['Cashier'] }),
    PF({ id: 'pf_receipt', type: 'receipt', name: 'Cash receipt (thermal 80 mm)', isDefault: true, title: 'Receipt', paper: '80mm', number: '{BR}-RCT-{YYYY}-{#####}', nextNo: 1,
      columns: ['desc', 'qty', 'net'], currency: 'KWD', decimals: 3, showQr: true, amountWords: false, showAddress: false, footer: 'Keep this receipt for your records.' }),
    PF({ id: 'pf_credit', type: 'credit', name: 'Credit note', isDefault: true, title: 'Credit note', number: '{BR}-CN-{YYYY}-{#####}', nextNo: 1,
      columns: ['code', 'desc', 'qty', 'price', 'net'], currency: 'KWD', decimals: 3, terms: 'Issued against the original invoice shown.', signatures: ['Prepared by', 'Approved by'] }),
    PF({ id: 'pf_estimate', type: 'estimate', name: 'Treatment estimate', isDefault: true, title: 'Estimate', number: '{BR}-EST-{YYYY}-{####}', nextNo: 1,
      columns: ['desc', 'qty', 'price', 'net'], currency: 'KWD', decimals: 3, terms: 'This is an estimate. The final bill can differ with the treatment given. Valid for 30 days.' }),
  ];

  /* Plugins: customisation delivered apart from the core. A plugin declares what it extends (extension points)
   * and what data it needs (permissions); a hospital administrator reviews, installs, configures and enables it.
   * Turning a plugin off, or removing it, never changes the core screens or their data. */
  S.pluginCatalog = [
    { id: 'plg_whatsapp', name: 'WhatsApp appointment reminders', publisher: 'Tibbi Orbit', version: '1.2.0', icon: 'message-circle', category: 'Messaging', verified: true,
      desc: 'Sends booking confirmations and reminders on WhatsApp in English or Arabic.',
      points: ['Event: appointment booked', 'Event: appointment changed', 'Settings screen'], perms: ['Read appointment date, clinic and doctor', 'Read patient name and mobile', 'Send messages'],
      config: [['sender', 'Sender number', 'text', '+965 '], ['hours', 'Send reminder (hours before)', 'number', '24'], ['lang', 'Language', 'select', 'Patient preference', ['Patient preference', 'English', 'Arabic']]] },
    { id: 'plg_moh', name: 'Kuwait MOH statistics export', publisher: 'Tibbi Orbit', version: '2.0.1', icon: 'landmark', category: 'Regulatory', verified: true,
      desc: 'Builds the monthly activity statistics file in the Ministry of Health format.',
      points: ['Report: MOH monthly activity', 'Print format: MOH cover sheet'], perms: ['Read visit and admission counts', 'Read department list'],
      config: [['facility', 'Facility licence number', 'text', ''], ['day', 'Prepare on day of month', 'number', '3']],
      formats: [{ id: 'pf_moh_cover', type: 'report', name: 'MOH cover sheet', orient: 'portrait', footer: 'Submitted to the Ministry of Health.' }] },
    { id: 'plg_loyalty', name: 'Patient loyalty points', publisher: 'Tibbi Orbit', version: '1.0.4', icon: 'gift', category: 'Patient experience', verified: true,
      desc: 'Adds loyalty points on paid bills, with a points balance on the patient record.',
      points: ['Patient registration: adds 2 fields', 'Event: bill paid', 'Print format: points on receipt'], perms: ['Read bill totals', 'Write loyalty balance'],
      config: [['rate', 'Points per 1 KWD', 'number', '10'], ['expiry', 'Points expire after (months)', 'number', '12']],
      fields: { patient: [{ key: 'x_loyalty_no', label: 'Loyalty card number', type: 'text' }, { key: 'x_loyalty_tier', label: 'Loyalty tier', type: 'select', options: ['Silver', 'Gold', 'Platinum'] }] } },
    { id: 'plg_pacs', name: 'PACS image viewer link', publisher: 'Imaging Partner', version: '3.1.0', icon: 'scan', category: 'Integration', verified: false,
      desc: 'Opens radiology images in the hospital PACS viewer from the report screen.',
      points: ['Radiology report: adds a button', 'Settings screen'], perms: ['Read accession number', 'Open external address'],
      config: [['url', 'Viewer address', 'text', 'https://'], ['sso', 'Single sign-on', 'select', 'On', ['On', 'Off']]] },
    { id: 'plg_sms', name: 'SMS gateway (local operator)', publisher: 'Tibbi Orbit', version: '1.5.2', icon: 'smartphone', category: 'Messaging', verified: true,
      desc: 'Sends one-time codes, results-ready notices and reminders by SMS.',
      points: ['Event: result validated', 'Event: sign-in code', 'Settings screen'], perms: ['Read patient mobile', 'Send messages'],
      config: [['provider', 'Operator', 'select', 'Zain', ['Zain', 'Ooredoo', 'stc']], ['senderId', 'Sender name', 'text', '']] },
    { id: 'plg_dept_kpi', name: 'Department cost centre', publisher: 'Finance Tools', version: '0.9.0', icon: 'calculator', category: 'Finance', verified: false,
      desc: 'Adds a cost centre and budget owner to every department for finance reporting.',
      points: ['Department form: adds 2 fields', 'Report: cost by department'], perms: ['Read departments', 'Write department extra fields'],
      config: [['budgetYear', 'Budget year starts in', 'select', 'January', ['January', 'April', 'July']]],
      fields: { department: [{ key: 'x_cost_centre', label: 'Cost centre', type: 'text', req: false }, { key: 'x_budget_owner', label: 'Budget owner', type: 'text' }] } },
  ];
  /* Developer contract for plugins: what a plugin may extend. Shown on the Plugins tab. */
  S.pluginPoints = [
    ['Form fields', 'Add fields to a form listed under Forms and fields. Values are stored with the record, apart from core fields.'],
    ['Print formats', 'Add a report or billing format. It shows under Print formats and can be made the default.'],
    ['Events', 'React when something happens: patient registered, appointment booked, bill paid, result validated.'],
    ['Reports', 'Add a report to Reports. It follows the same report permissions.'],
    ['Buttons', 'Add an action button to a screen, for example open an external viewer.'],
    ['Settings screen', 'Its own settings, filled in here by the hospital administrator.'],
  ];
})();
