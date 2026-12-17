/* Tibbi Orbit - English/Arabic name suggestions and code hints for master forms.
 * Works offline in the browser: a medical/organisation word list, the app's Arabic dictionary and a simple
 * transliteration for proper names. The result is only a suggestion: it fills the other language field while
 * that field is empty or still holds an earlier suggestion, and the user can always edit it.
 * Code fields show the allowed format, a live "saved as" preview and a suggestion from the English name. */
(function () {
  'use strict';
  const T = s => (window.I18N && window.I18N.t ? window.I18N.t(s) : s);
  /* Head nouns come first in Arabic ("Main Hospital" -> "المستشفى الرئيسي"); adjectives follow the name. */
  const HEADS = { hospital: 'مستشفى', clinic: 'عيادة', clinics: 'عيادات', centre: 'مركز', center: 'مركز', company: 'شركة', group: 'مجموعة', holding: 'القابضة', pharmacy: 'صيدلية', laboratory: 'مختبر', lab: 'مختبر', store: 'مستودع', warehouse: 'مستودع', department: 'قسم', unit: 'وحدة', ward: 'جناح', branch: 'فرع', office: 'مكتب', partners: 'شركاء', care: 'رعاية' };
  const ADJ = { main: 'الرئيسي', general: 'العام', central: 'المركزي', new: 'الجديد', specialist: 'التخصصي', specialized: 'التخصصي', international: 'الدولي', royal: 'الملكي', national: 'الوطني', medical: 'الطبي', private: 'الخاص', north: 'الشمالي', south: 'الجنوبي', east: 'الشرقي', west: 'الغربي', day: 'النهاري', mobile: 'المتنقل', children: 'الأطفال', women: 'النساء', dental: 'الأسنان', eye: 'العيون', heart: 'القلب', health: 'الصحية', family: 'الأسرة', community: 'المجتمع' };
  const WORDS = { city: 'المدينة', cardiology: 'أمراض القلب', paediatrics: 'طب الأطفال', pediatrics: 'طب الأطفال', nursing: 'التمريض', pharmacy: 'الصيدلية', radiology: 'الأشعة', laboratory: 'المختبر', emergency: 'الطوارئ', administration: 'الإدارة', surgery: 'الجراحة', orthopaedics: 'جراحة العظام', orthopedics: 'جراحة العظام', dermatology: 'الأمراض الجلدية', neurology: 'الأعصاب', oncology: 'الأورام', ophthalmology: 'طب العيون', obstetrics: 'التوليد', gynaecology: 'أمراض النساء', gynecology: 'أمراض النساء', ent: 'الأنف والأذن والحنجرة', icu: 'العناية المركزة', physiotherapy: 'العلاج الطبيعي', dialysis: 'غسيل الكلى', reception: 'الاستقبال', finance: 'المالية', billing: 'الفوترة', records: 'السجلات', medical: 'الطبية', internal: 'الباطنية', medicine: 'الطب', outpatient: 'العيادات الخارجية', inpatient: 'التنويم', front: 'الأمامي', desk: 'المكتب', and: 'و', of: '', the: '', health: 'الصحة', care: 'الرعاية', kuwait: 'الكويت', salmiya: 'السالمية', hawalli: 'حولي', jahra: 'الجهراء', farwaniya: 'الفروانية', dubai: 'دبي', riyadh: 'الرياض', gulf: 'الخليج', noor: 'النور', al: 'ال' };
  /* Common Gulf place and hospital names, written the usual way */
  const NAMES = { salam: 'سلام', noor: 'نور', nour: 'نور', shifa: 'شفاء', rahma: 'رحمة', amal: 'أمل', hayat: 'حياة', sabah: 'صباح', ahmadi: 'أحمدي', jahra: 'جهراء', farwaniya: 'فروانية', farwaniyah: 'فروانية', adan: 'عدان', mubarak: 'مبارك', zahra: 'زهراء', razi: 'رازي', dar: 'دار', seef: 'سيف', mowasat: 'مواساة', hadi: 'هادي', taiba: 'طيبة', kuwait: 'الكويت', riyadh: 'الرياض', dubai: 'دبي', doha: 'الدوحة', amiri: 'أميري', hamad: 'حمد', zahraa: 'زهراء', jaber: 'جابر', adam: 'آدم', mohammed: 'محمد', muhammad: 'محمد', ahmed: 'أحمد', ali: 'علي', saud: 'سعود', khalid: 'خالد', fahad: 'فهد', sultan: 'سلطان', shaikh: 'شيخ', sheikh: 'شيخ', india: 'الهند', japan: 'اليابان', ahmedabad: 'أحمد آباد', gujarat: 'غوجارات', mumbai: 'مومباي', delhi: 'دلهي', surat: 'سورت', vadodara: 'فادودارا', rajkot: 'راجكوت', pune: 'بونه', bangalore: 'بنغالور', bengaluru: 'بنغالورو', chennai: 'تشيناي', hyderabad: 'حيدر آباد', kolkata: 'كولكاتا', jaipur: 'جايبور', apollo: 'أبولو', sharjah: 'الشارقة', abudhabi: 'أبوظبي', muscat: 'مسقط', manama: 'المنامة', jeddah: 'جدة', makkah: 'مكة', madinah: 'المدينة', dammam: 'الدمام', salmiya: 'السالمية', hawalli: 'حولي' };
  /* Feminine head nouns (and plurals of things) take the feminine adjective: "North Clinic" -> "العيادة الشمالية". */
  const FEM = new Set(['عيادة', 'عيادات', 'شركة', 'مجموعة', 'صيدلية', 'وحدة', 'رعاية']);
  const ADJ_F = { 'الرئيسي': 'الرئيسية', 'العام': 'العامة', 'المركزي': 'المركزية', 'الجديد': 'الجديدة', 'التخصصي': 'التخصصية', 'الدولي': 'الدولية', 'الملكي': 'الملكية', 'الوطني': 'الوطنية', 'الطبي': 'الطبية', 'الخاص': 'الخاصة', 'الشمالي': 'الشمالية', 'الجنوبي': 'الجنوبية', 'الشرقي': 'الشرقية', 'الغربي': 'الغربية', 'النهاري': 'النهارية', 'المتنقل': 'المتنقلة' };
  const AR_HEADS = Object.fromEntries(Object.entries(HEADS).map(([k, v]) => [v, k]));
  const AR_ADJ = Object.fromEntries(Object.entries(ADJ).map(([k, v]) => [v, k]).concat(Object.entries(ADJ).filter(([, v]) => ADJ_F[v]).map(([k, v]) => [ADJ_F[v], k])));
  const AR_WORDS = Object.fromEntries(Object.entries(WORDS).filter(([, v]) => v).map(([k, v]) => [v, k]));
  const cap = w => w ? w.charAt(0).toUpperCase() + w.slice(1) : w;
  const dict = () => window.I18N_AR || {};
  let revDict = null;
  const rev = () => { if (revDict) return revDict; revDict = {}; Object.entries(dict()).forEach(([k, v]) => { if (typeof v === 'string' && v.length < 40 && k.length < 40 && !/[{}]/.test(k) && !(v in revDict)) revDict[v] = k; }); return revDict; };

  /* ---------- English -> Arabic ---------- */
  function translitAr(w) {
    let s = w.toLowerCase().replace(/[^a-z]/g, ''); if (!s) return '';
    const out = []; let i = 0;
    const first = { aa: 'آ', a: 'أ', e: 'إ', i: 'إ', o: 'أو', u: 'أو' };
    if (s.startsWith('aa')) { out.push('آ'); i = 2; } else if (first[s[0]]) { out.push(first[s[0]]); i = 1; }
    const DI = { sh: 'ش', kh: 'خ', th: 'ث', gh: 'غ', ch: 'تش', ph: 'ف', oo: 'و', ee: 'ي', ou: 'و', ai: 'اي', ay: 'اي', ey: 'ي' };
    const ONE = { a: 'ا', b: 'ب', c: 'ك', d: 'د', e: '', f: 'ف', g: 'ج', h: 'ه', i: 'ي', j: 'ج', k: 'ك', l: 'ل', m: 'م', n: 'ن', o: 'و', p: 'ب', q: 'ق', r: 'ر', s: 'س', t: 'ت', u: 'و', v: 'ف', w: 'و', x: 'كس', y: 'ي', z: 'ز' };
    while (i < s.length) {
      const two = s.substr(i, 2);
      if (DI[two]) { out.push(DI[two]); i += 2; continue; }
      if (s[i] === s[i + 1] && !'aeiou'.includes(s[i])) { i++; continue; }   // double consonant
      let ch = ONE[s[i]] || '';
      if (s[i] === 'e' && i === s.length - 1) ch = '';                         // silent final e
      if (s[i] === 'a' && i === s.length - 1) ch = 'ا';
      if (s[i] === 's' && i === s.length - 1 && i > 2) ch = 'ز';
      out.push(ch); i++;
    }
    return out.join('').replace(/اا+/g, 'ا').replace(/يي+/g, 'ي').replace(/وو+/g, 'و');
  }
  /* ---------- Job titles ----------
   * "<field> <title>" is written in the Arabic construct order "<title> <definite field>":
   * "Store Keeper" -> "أمين المستودع", "Nurse Manager" -> "مدير التمريض", "Senior Nurse" -> "ممرض أول". */
  const TITLES = { manager: 'مدير', director: 'مدير', supervisor: 'مشرف', head: 'رئيس', keeper: 'أمين', storekeeper: 'أمين المستودع', clerk: 'كاتب', agent: 'موظف', officer: 'موظف', staff: 'موظف',
    administrator: 'مسؤول', admin: 'مسؤول', reviewer: 'مراجع', auditor: 'مدقق', technician: 'فني', technologist: 'أخصائي', specialist: 'أخصائي', assistant: 'مساعد', coordinator: 'منسق',
    analyst: 'محلل', consultant: 'استشاري', executive: 'تنفيذي', operator: 'مشغل', cashier: 'أمين الصندوق', receptionist: 'موظف الاستقبال', nurse: 'ممرض', doctor: 'طبيب', physician: 'طبيب',
    pharmacist: 'صيدلي', accountant: 'محاسب', engineer: 'مهندس', inspector: 'مفتش', controller: 'مراقب', trainee: 'متدرب', intern: 'متدرب', lead: 'قائد', leader: 'قائد', owner: 'مالك' };
  /* Work areas as nouns (several words first, so "front desk" wins over "front"). */
  const FIELDS = [['medical records', 'السجلات الطبية'], ['human resources', 'الموارد البشرية'], ['front desk', 'الاستقبال'], ['front office', 'الاستقبال'], ['quality assurance', 'الجودة'],
    ['nurse', 'التمريض'], ['nursing', 'التمريض'], ['reception', 'الاستقبال'], ['billing', 'الفوترة'], ['qa', 'الجودة'], ['quality', 'الجودة'], ['lab', 'المختبر'], ['laboratory', 'المختبر'],
    ['store', 'المستودع'], ['stores', 'المستودع'], ['warehouse', 'المستودع'], ['pharmacy', 'الصيدلية'], ['finance', 'المالية'], ['hr', 'الموارد البشرية'], ['it', 'تقنية المعلومات'],
    ['radiology', 'الأشعة'], ['insurance', 'التأمين'], ['purchase', 'المشتريات'], ['purchasing', 'المشتريات'], ['procurement', 'المشتريات'], ['admission', 'القبول'], ['admissions', 'القبول'],
    ['ward', 'الجناح'], ['emergency', 'الطوارئ'], ['opd', 'العيادات الخارجية'], ['ipd', 'التنويم'], ['medical', 'الطبي'], ['clinical', 'السريري'], ['security', 'الأمن'], ['maintenance', 'الصيانة'],
    ['housekeeping', 'التدبير المنزلي'], ['kitchen', 'المطبخ'], ['dietary', 'التغذية'], ['records', 'السجلات'], ['accounts', 'الحسابات'], ['audit', 'التدقيق'], ['operations', 'العمليات'], ['theatre', 'غرفة العمليات'], ['icu', 'العناية المركزة']]
    .sort((a, b) => b[0].split(' ').length - a[0].split(' ').length);
  /* "Head Nurse" -> "رئيس التمريض": the field a title itself stands for. */
  const TITLE_FIELD = { nurse: 'التمريض', pharmacist: 'الصيدلية', doctor: 'الأطباء', physician: 'الأطباء', cashier: 'الصندوق', accountant: 'الحسابات', technician: 'الفنيين', engineer: 'الهندسة' };
  const MODS = { senior: ['أول', 'الأول'], junior: ['مبتدئ', 'المبتدئ'], assistant: ['مساعد', 'المساعد'], deputy: ['مساعد', 'المساعد'], associate: ['مشارك', 'المشارك'] };
  function jobTitle(raw) {
    const ws = raw.replace(/[^A-Za-z\s&/-]/g, ' ').replace(/[&/-]/g, ' ').trim().toLowerCase().split(/\s+/).filter(w => w && w !== 'of' && w !== 'and' && w !== 'the');
    if (!ws.length || !TITLES[ws[ws.length - 1]]) return '';
    const last = ws[ws.length - 1]; let pre = ws.slice(0, -1);
    const mods = []; let head = false;
    while (pre.length && (MODS[pre[0]] || pre[0] === 'head' || pre[0] === 'chief')) { const w = pre.shift(); if (w === 'head' || w === 'chief') head = true; else mods.push(MODS[w]); }
    const fields = [];
    while (pre.length) {
      const hit = FIELDS.find(([k]) => { const kw = k.split(' '); return kw.every((x, i) => pre[i] === x); });
      if (!hit) return '';   // a word that is not a work area: not a job title (a name or a place)
      fields.push(hit[1]); pre = pre.slice(hit[0].split(' ').length);
    }
    if (head && !fields.length && TITLE_FIELD[last]) return ['رئيس', TITLE_FIELD[last]].concat(mods.map(m => m[1])).join(' ');
    const title = TITLES[last];
    if (!fields.length) return [head ? 'رئيس' : '', title].concat(mods.map(m => m[0])).filter(Boolean).join(' ');
    /* The title word already names its own area ("موظف الاستقبال"): the area is said once. */
    const fieldTxt = fields.filter(f => title.indexOf(f) < 0).join(' و');
    return [head ? 'رئيس' : '', title, fieldTxt].concat(mods.map(m => m[1])).filter(Boolean).join(' ').replace(/\s+/g, ' ');
  }
  function toArabic(en) {
    const raw = String(en || '').trim(); if (!raw) return '';
    const d = dict(); const one = raw.toLowerCase();
    if (WORDS[one]) return WORDS[one];
    if (HEADS[one]) return HEADS[one];
    if (d[raw]) return d[raw];
    const job = jobTitle(raw); if (job) return job;
    /* "Al Salam" / "Al-Salam" -> one word with the article: السلام */
    const words = raw.replace(/\b(al|el)[\s-]+(?=[A-Za-z])/gi, 'al~').split(/\s+/);
    let head = null; const names = [], adjs = [];
    /* The last head word ("... Care Clinic") names what it is; head words before it are part of the name. */
    let lastHead = -1; words.forEach((w, idx) => { if (HEADS[w.toLowerCase().replace(/[^a-z-]/g, '')]) lastHead = idx; });
    /* "Al Salam Hospital Main Branch" -> "مستشفى السلام - الفرع الرئيسي" */
    if (lastHead > 0 && /^branch$/i.test(words[lastHead].replace(/[^a-z]/gi, ''))) {
      let k = lastHead; const bAdj = [];
      while (k > 0 && ADJ[words[k - 1].toLowerCase().replace(/[^a-z-]/g, '')]) { k--; bAdj.unshift(ADJ[words[k].toLowerCase().replace(/[^a-z-]/g, '')]); }
      const rest = words.slice(0, k).join(' ').replace(/al~/gi, 'Al ');
      if (rest.trim()) return (toArabic(rest) + ' - الفرع' + (bAdj.length ? ' ' + bAdj.join(' ') : '')).trim();
    }
    words.forEach((w, idx) => {
      if (/^al~/i.test(w)) { const r = w.slice(3), lr = r.toLowerCase().replace(/[^a-z]/g, ''); let ar = NAMES[lr] || (d[cap(lr)] && !/\s/.test(d[cap(lr)]) ? d[cap(lr)] : translitAr(r)); ar = ar.replace(/^ال/, ''); names.push('ال' + ar); return; }
      const lw = w.toLowerCase().replace(/[^a-z-]/g, '');
      if (NAMES[lw]) { names.push(NAMES[lw]); return; }
      if (HEADS[lw] && idx === lastHead) { head = HEADS[lw]; return; }
      if (HEADS[lw]) { names.push(WORDS[lw] || HEADS[lw]); return; }
      if (ADJ[lw]) { adjs.push(ADJ[lw]); return; }
      if (lw in WORDS) { if (WORDS[lw]) names.push(WORDS[lw]); return; }
      if (d[w]) { names.push(d[w]); return; }
      if (d[cap(lw)]) { names.push(d[cap(lw)]); return; }
      /* Codes and acronyms stay as they are (KMC, ICU2, B12). A name typed in capitals (SAHIL) is still a name: it is spelled in Arabic. */
      if (/^[A-Z0-9]{2,}$/.test(w) && (/\d/.test(w) || w.length <= 3 || !/[AEIOUY]/.test(w))) { names.push(w); return; }
      names.push(translitAr(w));
    });
    /* An adjective with the article needs a definite noun: "Main Store" -> "المستودع الرئيسي". */
    const fem = head && FEM.has(head.replace(/^ال/, ''));
    if (head && !names.length && adjs.length && !/^ال/.test(head)) head = 'ال' + head;
    return [head].concat(names, fem ? adjs.map(a => ADJ_F[a] || a) : adjs).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  }

  /* ---------- Arabic -> English ---------- */
  function translitEn(w) {
    let s = w; let pre = '';
    if (s.startsWith('ال') && s.length > 3) { pre = 'Al-'; s = s.slice(2); }
    const M = { 'ا': 'a', 'أ': 'a', 'إ': 'i', 'آ': 'aa', 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'j', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'dh', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'ة': 'a', 'و': 'w', 'ي': 'y', 'ى': 'a', 'ء': '', 'ئ': 'e', 'ؤ': 'o' };
    let out = '';
    [...s].forEach((c, i, a) => {
      let m = M[c]; if (m === undefined) { out += c; return; }
      // between consonants و and ي read as long vowels
      const prevCons = i > 0 && !'اأإآوي'.includes(a[i - 1]);
      if (c === 'و' && prevCons) m = 'u'; if (c === 'ي' && prevCons) m = 'i';
      out += m;
    });
    return pre + cap(out);
  }
  function toEnglish(ar) {
    const raw = String(ar || '').trim(); if (!raw) return '';
    const r = rev(); if (r[raw]) return r[raw];
    const words = raw.split(/\s+/);
    let head = null; const names = [], adjs = [];
    words.forEach((w, idx) => {
      if (idx === 0 && (AR_HEADS[w] || (words.length > 1 && AR_HEADS[w.replace(/^ال/, '')]))) { head = cap(AR_HEADS[w] || AR_HEADS[w.replace(/^ال/, '')]); return; }   // "العيادة الشمالية" -> "North Clinic"
      if (AR_ADJ[w] && idx > 0) { adjs.push(cap(AR_ADJ[w])); return; }
      if (AR_HEADS[w] && idx === words.length - 1 && w === 'القابضة') { head = 'Holding'; return; }
      if (AR_WORDS[w]) { names.push(cap(AR_WORDS[w])); return; }
      if (r[w]) { names.push(r[w]); return; }
      if (/^[A-Z0-9]{2,}$/.test(w)) { names.push(w); return; }
      names.push(translitEn(w));
    });
    return names.concat(adjs, head ? [head] : []).join(' ').replace(/\s+/g, ' ').trim();
  }

  /* ---------- code suggestions and hints ---------- */
  const STOP = new Set(['of', 'and', 'the', 'for', 'hospital', 'clinic', 'company', 'centre', 'center', 'department', 'dr', 'dr.']);
  const SITE = new Set(['clinic', 'clinics', 'hospital', 'centre', 'center', 'medical', 'health', 'care', 'day', 'polyclinic', 'branch', 'site']);
  function suggestCode(name, style, drop) {
    const words = String(name || '').replace(/[^A-Za-z0-9 ]+/g, ' ').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return '';
    if (style === 'snake') return words.slice(0, 3).map(w => w.slice(0, 4).toUpperCase()).join('_');
    const skip = new Set((drop || []).map(x => x.toLowerCase()));
    let main = words.filter(w => !STOP.has(w.toLowerCase()) && !skip.has(w.toLowerCase()));
    if (style === 'branch') { const m2 = main.filter(w => !SITE.has(w.toLowerCase())); if (m2.length) main = m2; }
    const use = main.length ? main : words;
    if (use.length === 1) return use[0].slice(0, 4).toUpperCase();
    return use.slice(0, 4).map(w => w[0]).join('').toUpperCase();
  }
  const EXAMPLES = { company: 'HOSP01, ACME-MED', branch: 'MAIN, CITY-01, NORTH', department: 'CARDIO, ICU, OPD-01', warehouse: 'MAIN, PHA-STORE', role: 'CARDIO_DOC, HEAD_NURSE', account: '4100, 5100', clinic: 'CARDIO, GP' };   // neutral examples: no other hospital's codes

  /* ---------- wiring ---------- */
  function rootOf(el) { return el.closest('.drawer, .modal, form, #page') || document; }
  function bindPair(ar) {
    if (ar.dataset.bil) return; ar.dataset.bil = '1';
    const root = rootOf(ar); const en = root.querySelector('#fName'); if (!en) return;
    const hintOf = inp => { const f = inp.closest('.field'); let h = f && f.querySelector('.bil-hint'); if (!h && f) { h = document.createElement('div'); h.className = 'hint bil-hint'; const err = f.querySelector('.err'); f.insertBefore(h, err || null); } return h; };
    const mark = (inp, on, from) => { inp.dataset.auto = on ? '1' : ''; const h = hintOf(inp); if (h) { h.innerHTML = on ? `<span class="bil-tag">${T('Suggested')}</span> ${T(from === 'en' ? 'Filled from the English name. Check and edit it.' : 'Filled from the Arabic name. Check and edit it.')}` : ''; h.hidden = !on; } };
    const canFill = inp => !inp.readOnly && !inp.disabled && (!inp.value.trim() || inp.dataset.auto === '1');
    en.addEventListener('input', () => { if (en.dataset.auto === '1') mark(en, false); if (canFill(ar)) { ar.value = toArabic(en.value); mark(ar, !!ar.value, 'en'); ar.dispatchEvent(new Event('change', { bubbles: true })); } });
    ar.addEventListener('input', () => { if (ar.dataset.auto === '1') mark(ar, false); if (canFill(en) && !en.readOnly && /[\u0600-\u06FF]/.test(ar.value)) { en.value = toEnglish(ar.value); mark(en, !!en.value, 'ar'); en.dispatchEvent(new Event('change', { bubbles: true })); } });
  }
  function bindCode(code) {
    if (code.dataset.codehint) return; code.dataset.codehint = '1';
    const f = code.closest('.field'); if (!f) return;
    const label = (f.querySelector('label') || {}).textContent || '';
    /* The kind comes from the form itself (its fields), so an Arabic label gives the same example as the English one. */
    const r0 = rootOf(code), has = sel => !!r0.querySelector(sel);
    const kind = code.dataset.codeKind || (has('#fSite') && 'branch') || (has('#fLegal') && 'company') || (has('#fKind') && 'account') || ((has('#fCust') || has('#fCat')) && 'warehouse') || ((has('#fHod') || has('[data-set]')) && 'department')
      || (/company|شركة/i.test(label) && 'company') || (/branch|فرع/i.test(label) && 'branch') || (/department|قسم/i.test(label) && 'department') || (/warehouse|مستودع/i.test(label) && 'warehouse') || (/role|دور/i.test(label) && 'role') || (/account|حساب/i.test(label) && 'account') || (/clinic|عيادة/i.test(label) && 'clinic') || 'department';
    const max = Number(code.getAttribute('maxlength')) || 30;
    const style = kind === 'role' ? 'snake' : 'short';
    // One hint line: the field's own rule (for example "Unique within the company") and the format together.
    if (!code.placeholder) code.placeholder = T('e.g.') + ' ' + EXAMPLES[kind].split(',')[0];   // the example sits in the empty box, written "e.g." like the other placeholders
    const own = f.querySelector('.hint:not(.code-hint):not(.bil-hint)'); const ownText = own ? own.textContent.trim() : '';
    if (own) own.hidden = true;
    const h = document.createElement('div'); h.className = 'hint code-hint'; f.insertBefore(h, f.querySelector('.err') || null);
    const draw = () => {
      const v = code.value.trim(), up = v.toUpperCase();
      const bad = v && !/^[A-Za-z0-9_-]+$/.test(v);
      h.classList.toggle('bad', !!bad);
      const pre = ownText ? `${T(ownText).replace(/[.。]\s*$/, '').replace(/^Unique within the /, 'Unique in ')} · ` : '';
      h.innerHTML = bad ? `${T('Only letters, digits, hyphen and underscore.')}`
        : v ? `${pre}${T('Saved as')} <b class="mono">${up}</b> · ${up.length}/${max}${code.dataset.auto === '1' ? ` · <span class="bil-tag">${T('Suggested')}</span>` : ''}`
        : `${pre}A–Z, 0–9, - _ · ${T('max')} ${max}`;
    };
    code.addEventListener('input', () => { code.dataset.auto = ''; draw(); });
    const clean = t => String(t || '').trim().toUpperCase().replace(/\s+/g, '-').replace(/[^A-Z0-9_-]/g, '');   /* ADM-03: surrounding spaces are trimmed, never turned into hyphens */
    const flash = () => { h.classList.add('bad'); h.textContent = T('Only letters, digits, hyphen and underscore.'); setTimeout(draw, 1400); };
    code.addEventListener('beforeinput', e => {
      if (!e.data || !/^insert/.test(e.inputType)) return;
      const t = clean(e.data); if (t === e.data) return;
      e.preventDefault(); if (t) document.execCommand('insertText', false, t); else flash();
    });
    code.addEventListener('paste', e => { const t = (e.clipboardData || window.clipboardData).getData('text'); e.preventDefault(); const c = clean(t); if (c) document.execCommand('insertText', false, c); else flash(); });
    const root = rootOf(code); const en = root.querySelector('#fName');
    const coWords = () => { const c = root.querySelector('#fCo'); const o = c && c.options[c.selectedIndex]; return o && o.value ? o.text.split(/[^A-Za-z0-9]+/).filter(Boolean) : []; };
    if (en && !code.readOnly && !code.disabled) en.addEventListener('input', () => { if (code.value.trim() && code.dataset.auto !== '1') return; code.value = suggestCode(en.value, kind === 'branch' ? 'branch' : style, kind === 'branch' || kind === 'department' || kind === 'warehouse' ? coWords() : []).slice(0, max); code.dataset.auto = code.value ? '1' : ''; draw(); code.dispatchEvent(new Event('change', { bubbles: true })); });
    draw();
  }

  /* Any English box marked data-bil-en fills the Arabic box marked data-bil-ar in the same row,
     drawer or [data-bil-scope] block, as long as the Arabic box is empty or still holds a suggestion. */
  function bindGeneric(ar) {
    if (ar.dataset.bil) return; ar.dataset.bil = '1';
    const box = ar.closest('[data-bil-scope], tr, .drawer, .modal'); const en = box && box.querySelector('[data-bil-en]'); if (!en) return;
    const tip = T('Suggested from the English text. Check and edit it.');
    const mark = on => { ar.dataset.auto = on ? '1' : ''; ar.classList.toggle('bil-auto', !!on); if (on) ar.title = tip; else if (ar.title === tip) ar.title = ''; };
    let filling = false;
    en.addEventListener('input', () => {
      if (ar.readOnly || ar.disabled || (ar.value.trim() && ar.dataset.auto !== '1')) return;
      ar.value = en.value.trim() ? toArabic(en.value) : ''; mark(!!ar.value);
      filling = true; ar.dispatchEvent(new Event('input', { bubbles: true })); filling = false;
    });
    ar.addEventListener('input', () => { if (!filling) mark(false); });
  }
  /* Arabic boxes take Arabic. English words typed into one are written in Arabic when the box is left
     (codes such as ICU or KMC stay as they are), with a note to check the result. */
  const LATIN = /[A-Za-z]/;
  const toArabicText = v => v.replace(/[A-Za-z][A-Za-z'’.-]*(?:[ \t]+[A-Za-z][A-Za-z'’.-]*)*/g, m => toArabic(m) || m);
  function bindArabicOnly(ar) {
    if (ar.dataset.arOnly || ar.hasAttribute('data-allow-latin')) return; ar.dataset.arOnly = '1';
    ar.setAttribute('lang', 'ar');
    const fix = () => {
      if (ar.readOnly || ar.disabled || !LATIN.test(ar.value)) return;
      const next = toArabicText(ar.value).replace(/\s+/g, ' ').trim(); if (next === ar.value) return;
      ar.value = next; ar.dataset.auto = '';
      const f = ar.closest('.field, .ob-f, td') || ar.parentElement; let h = f && f.querySelector('.ar-note');
      if (!h && f) { h = document.createElement('div'); h.className = 'hint ar-note'; ar.insertAdjacentElement('afterend', h); }
      if (h) { h.innerHTML = `<span class="bil-tag">${T('Arabic')}</span> ${T('English letters were written in Arabic. Check it.')}`; clearTimeout(h._t); h._t = setTimeout(() => h.remove(), 6000); }
      ar.dispatchEvent(new Event('input', { bubbles: true })); ar.dispatchEvent(new Event('change', { bubbles: true }));
    };
    ar.addEventListener('blur', fix);
    /* While English letters are in the box, say so at once; the note goes when only Arabic is left. */
    ar.addEventListener('input', () => {
      const f = ar.closest('.field, .ob-f, td') || ar.parentElement; let h = f && f.querySelector('.ar-note');
      const v = ar.value.trim(), latin = LATIN.test(v), noAr = v && !/[\u0600-\u06FF]/.test(v);
      if (!latin && !noAr) { if (h && h.dataset.live) h.remove(); ar.classList.remove('ar-latin'); return; }
      ar.classList.add('ar-latin');
      if (!h && f) { h = document.createElement('div'); h.className = 'hint ar-note'; ar.insertAdjacentElement('afterend', h); }
      if (h) { h.dataset.live = '1'; clearTimeout(h._t); h.innerHTML = latin ? T('Type in Arabic. English letters are written in Arabic when you leave this box.') : T('Write this in Arabic letters.'); }
    });
  }
  function scan(root) {
    if (!root.querySelectorAll) return;
    root.querySelectorAll('input#fNameAr').forEach(bindPair);
    root.querySelectorAll('input[data-bil-ar]').forEach(bindGeneric);
    root.querySelectorAll('input#fCode:not([readonly]):not([disabled])').forEach(bindCode);
    root.querySelectorAll('input[dir="rtl"], textarea[dir="rtl"], input[data-bil-ar]').forEach(bindArabicOnly);
  }
  function boot() { scan(document.body); new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && scan(n)))).observe(document.body, { childList: true, subtree: true }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.Bilingual = { toArabic, toEnglish, toArabicText, suggestCode };
})();
