/* Sign-in page design, saved system-wide in db.appSettings.signIn.
 * SigninDesign.panel() draws the orbit panel of the sign-in screens, SigninDesign.apply() puts the saved design on
 * them (login.html and modules.html); SigninDesign.editor() is the Settings > Sign-in page screen.
 * An empty value always means "the standard design", so nothing changes until an administrator saves.
 * Settings > Sign-in page > Custom HTML lays out the whole sign-in page around the same fields (see below). */
(function () {
  const TEXTS = [
    ['headline', 'Headline', 'Every department'],
    ['highlight', 'Headline, highlighted line', 'in one orbit.'],
    ['lede', 'Description', 'Patients, clinicians, labs, pharmacy and finance working from one live record.'],
    ['byline', 'Line at the bottom', 'A Tibbi Enterprise Solutions product'],
    ['title', 'Heading above the form', ''],
    ['userLabel', 'Username field label', 'Username or Email'],
    ['passLabel', 'Password field label', 'Password'],
    ['button', 'Button text', 'Sign In']
  ];
  /* The colours an administrator can set, each with the standard design's value. A colour not set stays standard. */
  const COLOURS = [
    ['panel', 'Background', '#16264A', 'panel'], ['cHead', 'Heading', '#FFFFFF', 'panel'],
    ['cHighlight', 'Highlighted line', '#62C6CA', 'panel'], ['cPanelText', 'Other text', '#B4BFD3', 'panel'],
    ['cForm', 'Background', '#FFFFFF', 'form'], ['cText', 'Text', '#2A2B2D', 'form'],
    ['cField', 'Field background', '#FFFFFF', 'form'], ['cBorder', 'Field border', '#CBD4DE', 'form'],
    ['cFieldText', 'Field text', '#2A2B2D', 'form'], ['cLink', 'Links', '#33817F', 'form'],
    ['button', 'Button', '#1F3566', 'form'], ['cButtonText', 'Button text', '#FFFFFF', 'form']
  ];
  /* The page styles: each is a look of its own on the same fields and texts (assets/signin-panel.css draws them).
   * The drawing is the small picture in the style picker. */
  const box = (x, y, w, h, fill, rx = 1) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
  const rows = (x, y, w, rx) => box(x, y, w, 5, '#E1E7EF', rx) + box(x, y + 8, w, 5, '#E1E7EF', rx) + box(x, y + 17, w, 6, '#1F3566', rx);
  const head = (x, y, w) => box(x, y, w, 4, '#FFFFFF') + box(x, y + 7, w * 0.75, 4, '#62C6CA');
  const STYLES = [
    ['split', 'Split', box(0, 0, 40, 60, '#16264A', 0) + head(6, 8, 24) + rows(52, 19, 32)],
    ['card', 'Floating card', box(0, 0, 96, 60, '#E4E9F2', 0) + box(8, 7, 80, 46, '#FFFFFF', 6) + box(8, 7, 34, 46, '#16264A', 6) + box(36, 7, 6, 46, '#16264A', 0) + head(13, 13, 20) + rows(50, 19, 30, 2.5)],
    ['full', 'Full screen', box(0, 0, 96, 60, '#16264A', 0) + head(8, 23, 32) + box(52, 9, 37, 42, '#FFFFFF', 5) + rows(57, 18, 27)],
    ['centre', 'Centred', box(0, 0, 96, 60, '#16264A', 0) + box(27, 8, 42, 44, '#FFFFFF', 5) + rows(33, 18, 30)],
    ['banner', 'Top banner', box(0, 0, 96, 60, '#E9EDF4', 0) + box(0, 0, 96, 29, '#16264A', 0) + box(33, 7, 30, 4, '#FFFFFF') + box(27, 17, 42, 38, '#FFFFFF', 5) + rows(33, 24, 30)],
    ['minimal', 'Minimal', box(0, 0, 96, 3, '#16264A', 0) + box(8, 22, 30, 4, '#2A2B2D') + box(8, 29, 22, 4, '#33817F') + box(46, 11, 1, 42, '#E1E7EF', 0) + box(56, 23, 30, 1, '#9EABBA', 0) + box(56, 32, 30, 1, '#9EABBA', 0) + box(56, 38, 30, 6, '#1F3566')],
    ['curve', 'Curved', '<path d="M0 0H32C46 16 46 44 32 60H0Z" fill="#16264A"/>' + head(6, 8, 20) + rows(54, 19, 32, 3)]
  ];
  /* A design saved before styles existed had "Centre" as a side of the form. */
  const styleOf = cfg => STYLES.some(s => s[0] === (cfg || {}).style) ? cfg.style : (cfg || {}).side === 'center' ? 'centre' : 'split';
  const image = v => /^data:image\/(png|jpeg|webp|svg\+xml);base64,[a-z0-9+/=]+$/i.test(v || '') ? v : '';
  const colour = v => /^#[0-9a-f]{6}$/i.test(v || '') ? v : '';
  const text = (cfg, key) => String(((cfg || {})[window.I18N && I18N.lang === 'ar' ? 'ar' : 'en'] || {})[key] || '').trim();
  /* How an own background reads: '' for white or not set, 'tint' for a light colour, 'dark'. It picks the logo and
   * the shade of the error and done marks. */
  const shade = c => {
    if (!colour(c) || c.toLowerCase() === '#ffffff') return '';
    const [r, g, b] = [1, 3, 5].map(i => { const x = parseInt(c.slice(i, i + 2), 16) / 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.18 ? 'dark' : 'tint';
  };

  /* ---------- the side panel of the sign-in screens: headline, department orbit, byline ---------- */
  const DEPT_ICONS = {
    emr: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8"/>',
    lab: '<path d="M9 3h6M10 3v6L4.5 18.5A2 2 0 0 0 6.2 21.5h11.6a2 2 0 0 0 1.7-3L14 9V3"/>',
    pha: '<path d="M10.5 20.5l-7-7a5 5 0 0 1 7-7l7 7a5 5 0 0 1-7 7z"/><path d="M8.5 8.5l7 7"/>',
    bil: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    war: '<path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9"/>',
    rad: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M8 12h8"/>'
  };
  const DEPTS_EN = [['emr', 'EMR'], ['lab', 'Laboratory'], ['pha', 'Pharmacy'], ['bil', 'Billing'], ['war', 'Wards'], ['rad', 'Radiology']];
  const DEPTS_AR = [['emr', 'السجل الطبي'], ['lab', 'المختبر'], ['pha', 'الصيدلية'], ['bil', 'الفوترة'], ['war', 'الأجنحة'], ['rad', 'الأشعة']];
  /* Six departments evenly spaced on one ring around the care core. */
  function orbitSvg(depts) {
    const R = 215, nodes = depts.map(([id, label], i) => {
      const a = -Math.PI / 2 + i * Math.PI / 3;
      return `<g class="to-node" transform="translate(${(R * Math.cos(a)).toFixed(1)} ${(R * Math.sin(a)).toFixed(1)})"><circle class="bg" r="30"/><g transform="translate(-12 -12)">${DEPT_ICONS[id]}</g><text y="54" translate="no">${label}</text></g>`;
    }).join('\n            ');
    return `<svg viewBox="0 0 640 560" role="img" aria-labelledby="orbitTitle">
          <title id="orbitTitle">Departments: EMR, Laboratory, Pharmacy, Billing, Wards, Radiology</title>
          <defs>
            <radialGradient id="toSphere" cx="38%" cy="32%" r="75%">
              <stop offset="0" stop-color="#5FA9B8" /><stop offset=".55" stop-color="#3B7F99" /><stop offset="1" stop-color="#2A4F86" />
            </radialGradient>
            <radialGradient id="toGlow"><stop offset="0" stop-color="#62C6CA" stop-opacity=".1" /><stop offset="1" stop-color="#62C6CA" stop-opacity="0" /></radialGradient>
          </defs>
          <g transform="translate(320 280)">
            <!-- outer ring that carries the departments -->
            <g class="to-spin to-spin-r"><circle r="215" fill="none" stroke="#62C6CA" stroke-opacity=".16" stroke-width="1.2" stroke-dasharray="2 7" /></g>
            <g class="to-spin to-spin-slow"><circle cx="215" r="4.5" fill="#62C6CA" opacity=".85" /><circle cx="-215" r="3" fill="#346EBA" opacity=".9" /><circle cy="-215" r="2.5" fill="#fff" opacity=".6" /></g>
            <!-- logo orbits -->
            <circle class="to-pulse" r="150" fill="url(#toGlow)" />
            <g class="to-spin"><ellipse rx="150" ry="56" transform="rotate(-30)" fill="none" stroke="#62C6CA" stroke-opacity=".28" stroke-width="1.3" /><ellipse rx="150" ry="56" transform="rotate(30)" fill="none" stroke="#346EBA" stroke-opacity=".45" stroke-width="1.3" /><circle cx="150" r="4" fill="#62C6CA" transform="rotate(-30)" /><circle cx="-150" r="3.5" fill="#346EBA" transform="rotate(30)" /></g>
            <circle r="58" fill="url(#toSphere)" opacity=".7" />
            <ellipse cx="-18" cy="-28" rx="26" ry="10" fill="#fff" fill-opacity=".08" />
            <path d="M0 -22V22M-22 0H22" stroke="#fff" stroke-opacity=".75" stroke-width="7" stroke-linecap="round" />
            ${nodes}
          </g>
        </svg>`;
  }
  function panel() {
    const box = document.querySelector('.to-brand'); if (!box) return;
    /* Labels as in the design, in English and Arabic (the page's own wording, so "EMR" elsewhere in the app keeps its translation). */
    const AR = window.I18N && I18N.lang === 'ar';
    box.innerHTML = `
      <h2 class="to-headline no-tc">Every department<br><span>in one orbit.</span></h2>
      <p class="to-lede">Patients, clinicians, labs, pharmacy and finance working from one live record.</p>
      <div class="to-orbit">
        ${orbitSvg(AR ? DEPTS_AR : DEPTS_EN)}
      </div>
      <p class="to-by">A Tibbi Enterprise Solutions product</p>`;
  }

  /* ---------- Their own HTML and CSS (Settings > Sign-in page > Custom HTML) ----------
   * It lays out the whole sign-in page around the system's own fields, which always stay:
   * - a page with <div data-form></div>, or with sign-in fields of its own, takes the page over: the real fields go
   *   there. Every field, button and account link of theirs is left out, wherever it is: only the design is kept;
   * - other content takes the side panel's place, and CSS alone restyles the standard page.
   * Nothing in it can run: only the elements and attributes below are kept, so it cannot read what is typed.
   * data-text takes the page's own words (both languages), data-photo the uploaded photo, data-logo the logo,
   * data-lang the language switch and data-footer the footer. */
  const HTML_TAGS = new Set('a abbr address article aside b bdi bdo blockquote br caption center cite code col colgroup data dd del details dfn div dl dt em figcaption figure font footer h1 h2 h3 h4 h5 h6 header hgroup hr i img ins kbd li main mark menu nav ol p picture pre q rp rt ruby s samp section small source span strong sub summary sup table tbody td tfoot th thead time tr u ul var video wbr'.split(' '));
  const SVG_TAGS = new Set(('svg g path circle ellipse rect line polyline polygon text tspan textPath defs linearGradient radialGradient stop clipPath mask pattern symbol use title desc image marker switch animate animateTransform animateMotion mpath set ' +
    'filter feBlend feColorMatrix feComponentTransfer feComposite feConvolveMatrix feDiffuseLighting feDisplacementMap feDistantLight feDropShadow feFlood feFuncA feFuncB feFuncG feFuncR feGaussianBlur feImage feMerge feMergeNode feMorphology feOffset fePointLight feSpecularLighting feSpotLight feTile feTurbulence').split(' '));
  /* Dropped with all they hold; any other element not listed keeps its content in a plain box. */
  const DROPPED = new Set('script style link meta base title noscript template iframe frame frameset object embed applet portal math input select textarea option optgroup datalist'.split(' '));
  const RETAG = new Map([['button', 'span'], ['label', 'span'], ['form', 'div']]);
  const SKIP_ATTR = /^on|^data-(lang-switch|eye|err|si-c|si-add)$|^(srcdoc|action|formaction|ping|autofocus|contenteditable|accesskey|form|name|is|nonce)$/i;
  const URL_ATTR = /^(href|xlink:href|src|srcset|poster|background|data|cite|longdesc)$/i;
  const BAD_URL = /^(javascript|vbscript|file):|^data:(?!image\/(png|jpe?g|gif|webp|svg\+xml)[;,])/i;
  /* Ids the sign-in screens use themselves; theirs of the same name are renamed. */
  const APP_IDS = new Set('again authErr authFoot authLang back back2 backIn c1 c2 caps card cxq defBroken devBack emBack emBack0 emErr emErrT emGo emR emergBtn f fid forgot fs go host mfaBack mfaHelp mfaHelpBox n1 n2 nodes onbLink orbitTitle otp otpBox otpErr out p1 p2 pw pwErr rules send set sharedWs si-page swTip toGlow toIn toSphere uid uidErr vf'.split(' '));
  const TYPED = 'input:not([type]), input[type=text i], input[type=email i], input[type=tel i], input[type=password i]';
  /* What is theirs to lose: anything typed into or ticked, its label, anything pressed that acts for a sign-in form,
   * and the lines that go with such a form. The sign-in page brings its own. */
  const FIELDS = 'input, select, textarea, label, legend, [role=textbox], [role=checkbox], [role=switch], [role=combobox], [contenteditable]:not([contenteditable=false])';
  const PRESS = 'button, [role=button], [class~=btn i], [class*=btn- i], [class*=-btn i], [class*=button i], [class*=submit i]';
  const ACTION = /\b(sign[ -]?in|log[ -]?in|log[ -]?on|sign[ -]?up|register|submit|create (an |your |new )?account|forgot|reset (your )?password|send (the )?(code|otp|link)|verify|continue with)\b|تسجيل|دخول|نسيت|إنشاء حساب/i;
  const ASIDE = /forgot|remember me|keep me (signed|logged) in|don.?t have (an )?account|no account\b|not (a )?(member|registered)|\bnew (user|here)\b|already (have an account|a member)|create (an |your |new )?account|(sign[ -]?up|register) (now|here|today)|(continue|sign[ -]?in|log[ -]?in) with|\bor (use|sign|log|continue|register)\b|^\W*(or|sign[ -]?up|register|أو)\W*$|نسيت|تذكرني|ليس لديك|إنشاء حساب/i;
  /* Never taken: headings, and boxes that hold design of their own. */
  const HEADS = 'h1, h2, h3, h4, h5, h6, [data-form]';
  const KEEP = HEADS + ', [data-logo], [data-photo], [data-text], [data-lang], [data-footer], img[alt*=logo i], [class*=logo i], video, table';
  const ownText = el => Array.from(el.childNodes).filter(n => n.nodeType === 3).map(n => n.nodeValue).join(' ').trim();

  /* A copy of one of their nodes that is safe to put in the page. */
  function safe(node) {
    if (node.nodeType === 3) return document.createTextNode(node.nodeValue);
    if (node.nodeType !== 1) return null;
    const svg = node.namespaceURI === 'http://www.w3.org/2000/svg', was = node.localName;
    if (svg ? !SVG_TAGS.has(was) : DROPPED.has(was)) return null;
    if ((was === 'animate' || was === 'set') && /href/i.test(node.getAttribute('attributeName') || '')) return null;
    const tag = svg ? was : RETAG.get(was) || (HTML_TAGS.has(was) ? was : 'div');
    const el = svg ? document.createElementNS(node.namespaceURI, tag) : document.createElement(tag);
    Array.from(node.attributes).forEach(a => {
      if (SKIP_ATTR.test(a.name)) return;
      if (URL_ATTR.test(a.name) && (a.name === 'srcset' ? a.value.split(',') : [a.value]).some(u => BAD_URL.test(u.replace(/[\x00-\x20]/g, '')))) return;
      try { if (a.namespaceURI) el.setAttributeNS(a.namespaceURI, a.name, a.value); else el.setAttribute(a.name, a.value); } catch (e) { /* not a name the browser takes */ }
    });
    if (was === 'form') el.setAttribute('data-si-form', '');
    if (!svg && tag === 'a') {
      const to = (el.getAttribute('href') || '').trim();
      if (/^(https?:)?\/\//i.test(to)) { el.target = '_blank'; el.rel = 'noopener noreferrer'; }
      else if (to && !/^(mailto:|tel:|#|(privacy|onboarding)\.html)/i.test(to)) el.setAttribute('href', '#');
    }
    if (tag === 'img') el.addEventListener('error', () => el.remove());   // a picture that was not copied along
    if (tag === 'video') { el.muted = true; ['muted', 'autoplay', 'loop', 'playsinline'].forEach(a => el.setAttribute(a, '')); }
    node.childNodes.forEach(c => { const copy = safe(c); if (copy) el.appendChild(copy); });
    return el;
  }

  function isTheirs(el, box) {
    if (el.matches(FIELDS)) return true;
    if (el.matches(HEADS) || el.querySelector(HEADS) || (box && el.contains(box))) return false;
    const text = [el.textContent, el.getAttribute('value'), el.getAttribute('aria-label')].join(' ').replace(/\s+/g, ' ').trim();
    const inForm = !!(el.closest('form') || (box && box.contains(el))), chrome = !!el.closest('nav, footer');   // their menu and footer links stay
    const link = el.localName === 'a', dead = link && /^\s*(#|javascript:|$)/i.test(el.getAttribute('href') || '') && !el.querySelector('img');
    const acts = !chrome && text.length < 40 && ACTION.test(text);
    if (el.matches(PRESS)) return acts || (inForm && (!link || dead));
    if (chrome) return false;
    if (link) return acts || (inForm && dead);
    if (inForm && el.matches('[class*=social i]')) return true;
    return /^(p|div|span|small|li|b|strong|em)$/.test(el.localName) && text.length < 90 && ASIDE.test(ownText(el));
  }
  /* A box left with nothing of the design once their field things are out of it (their input wrappers, button rows). */
  function emptied(p, gone, box) {
    if (p === box || /^(html|body|main|section|header|footer|nav|aside|article)$/.test(p.localName) || p.matches(KEEP) || p.querySelector(KEEP) || ownText(p).length > 40) return false;
    const field = !!p.querySelector(TYPED);
    return Array.from(p.children).every(c => gone.has(c) || (c !== box && !c.matches('a, img, video') && !c.querySelector('a, img, video, ' + TYPED) && c.textContent.trim().length < 60 && (field || !c.textContent.trim() || /^(i|svg|small|span|br|hr)$/.test(c.localName))));
  }
  /* Which of their typed boxes is the sign-in one: with a sign-up form beside it, the sign-in one is taken. */
  function findLogin(body) {
    const typed = Array.from(body.querySelectorAll(TYPED));
    const around = el => { const f = el.closest('form') || el.parentElement.parentElement || el.parentElement; return [f.textContent, f.className, f.parentElement ? f.parentElement.className : ''].join(' '); };
    const score = i => { const s = around(i), f = i.closest('form'); return (/sign[ -]?up|register|create (an )?account/i.test(s) ? -2 : 0) + (/sign[ -]?in|log[ -]?in/i.test(s) ? 2 : 0) - (f ? Math.max(0, f.querySelectorAll(TYPED).length - 2) : 0); };
    const best = list => list.reduce((a, b) => (!a || score(b) > score(a) ? b : a), null);
    const pass = best(typed.filter(i => i.type === 'password'));
    const hint = i => [i.type, i.name, i.id, i.placeholder, i.getAttribute('aria-label'), (i.closest('label') || i.parentElement).textContent].join(' ');
    const login = pass || best(typed.filter(i => !i.closest('nav, header, footer') && !/subscri|newsletter|search/i.test(around(i) + hint(i)) &&
      (i.closest('form') || /mail|user|login|phone|mobile|staff|employee|البريد|المستخدم|الهاتف|الجوال/i.test(hint(i)))));
    return { typed, pass, login };
  }

  /* Where the real fields go: their data-form element, else where their own sign-in fields were. All their field
   * things come out of the design. Returns whether there is a place for the form, the class names their fields had (so
   * the look carries over), their ids to read as ours, and their submit link or box when it was not a button (sub). */
  function formPlace(doc) {
    const body = doc.body, data = body.querySelector('[data-form]');
    const { typed, pass, login } = findLogin(body);
    let box = login && login.closest('form');
    if (login && !box) {   // no <form> around them: the smallest block with the fields and a button or heading
      const user = pass ? typed.filter(i => i.type !== 'password' && i.compareDocumentPosition(pass) & 4).pop() : null;
      box = login.parentElement;
      while (box !== body && !([user, login].every(i => !i || box.contains(i)) && box.querySelector(HEADS + ', button, input[type=submit i], input[type=button i], [class*=btn i], [class*=button i]'))) box = box.parentElement;
    }
    const worn = {}, ids = new Map();
    let sub = null;
    if (box) {
      const one = s => box.querySelector(s), names = el => (el ? Array.from(el.classList) : []);
      const user = Array.from(box.querySelectorAll(TYPED)).find(i => i.type !== 'password'), secret = one('input[type=password i]');
      const button = one('button[type=submit i], input[type=submit i]') || one('button:not([type=button i]), input[type=button i]') ||
        Array.from(box.querySelectorAll('a, ' + PRESS)).find(b => /sign[ -]?in|log[ -]?in|submit|continue|تسجيل|دخول/i.test(b.textContent));
      Object.assign(worn, { user: names(user), pass: names(secret), button: names(button), label: names(one('label')), link: names(Array.from(box.querySelectorAll('a, button')).find(a => /forgot/i.test(a.textContent))) });
      const input = secret || user, wrap = input && input.parentElement;
      if (wrap && wrap !== box && wrap.querySelectorAll(TYPED).length === 1) {
        if (wrap.localName === 'label' || wrap.querySelector('label')) worn.field = names(wrap);
        else {
          worn.control = names(wrap);
          const up = wrap.parentElement;
          if (up !== box && up.querySelectorAll(TYPED).length === 1 && up.querySelector('label')) worn.field = names(up);
        }
      }
      [[user, 'uid'], [secret, 'pw'], [button, 'go']].forEach(([el, to]) => { if (el && el.id) ids.set(el.id, to); });
      if (button && !/^(button|input)$/.test(button.localName)) { button.setAttribute('data-si-sub', ''); sub = doc.documentElement.cloneNode(true).querySelector('[data-si-sub]'); }   // a copy as written, to read their rules against
    }
    const keep = data ? null : box;   // the box of theirs that stays, for the real fields to go into
    const gone = new Set();
    body.querySelectorAll('*').forEach(el => { if (!(data && data.contains(el)) && isTheirs(el, keep)) gone.add(el); });
    gone.forEach(el => { const p = el.parentElement; if (p && !gone.has(p) && emptied(p, gone, keep)) gone.add(p); });   // also visits the boxes it adds
    let slot = data;
    if (!slot && login) {
      let at = typed.find(i => box.contains(i) && !i.closest('nav, header, footer')) || login;
      while (at.parentElement !== box && gone.has(at.parentElement)) at = at.parentElement;
      slot = doc.createElement('div');
      at.before(slot);
    }
    gone.forEach(el => { if (!gone.has(el.parentElement)) el.remove(); });
    if (slot) { slot.replaceChildren(); slot.setAttribute('data-si-slot', ''); }
    return { placed: !!slot, worn, ids, sub };
  }

  let appNames;   // class names the app's own style sheets use
  function appClasses() {
    if (appNames && appNames.size) return appNames;
    appNames = new Set();
    const walk = rules => Array.from(rules).forEach(r => { if (r.selectorText) (r.selectorText.match(/\.-?[A-Za-z_][\w-]*/g) || []).forEach(c => appNames.add(c.slice(1))); if (r.cssRules) walk(r.cssRules); });
    Array.from(document.styleSheets).forEach(s => { if (s.ownerNode && s.ownerNode.hasAttribute('data-si-own')) return; try { walk(s.cssRules); } catch (e) { /* not readable when opened from a file */ } });
    return appNames;
  }
  /* Their ids and class names that the app also uses are renamed (u-…), so app styles do not reach into their design.
   * With a style library of their own (a linked sheet) the class names stay, as the library needs them. */
  function keepApart(nodes, ids, library) {
    const all = [], moved = new Map(), renamed = new Set(), app = library ? new Set() : appClasses();
    nodes.forEach(n => { if (n.nodeType === 1) all.push(n, ...n.querySelectorAll('*')); });
    all.forEach(el => {
      if (APP_IDS.has(el.id)) { moved.set(el.id, 'u-' + el.id); el.id = 'u-' + el.id; }
      Array.from(el.classList).forEach(c => { if (app.has(c) && !/^(to|auth|cx|la|si)-/.test(c)) { el.classList.replace(c, 'u-' + c); renamed.add(c); } });
    });
    if (moved.size) all.forEach(el => Array.from(el.attributes).forEach(a => {
      let v = a.value.replace(/url\(\s*(["']?)#([^)"']+)\1\s*\)/g, (m, q, id) => (moved.has(id) ? `url(#${moved.get(id)})` : m));
      if (/href$/i.test(a.name) && v[0] === '#' && moved.has(v.slice(1))) v = '#' + moved.get(v.slice(1));
      if (v !== a.value) a.value = v;
    }));
    moved.forEach((to, id) => { if (!ids.has(id)) ids.set(id, to); });
    return renamed;
  }

  /* ----- their CSS, kept to the sign-in page ----- */
  function splitTop(s, sep) {   // split at sep, but not inside quotes or brackets
    const out = []; let depth = 0, quote = '', part = '';
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (quote) { part += c; if (c === '\\') part += s[++i] || ''; else if (c === quote) quote = ''; continue; }
      if (c === '"' || c === "'") quote = c;
      else if (c === '(' || c === '[') depth++;
      else if (c === ')' || c === ']') depth--;
      if (c === sep && !depth) { out.push(part); part = ''; } else part += c;
    }
    out.push(part);
    return out;
  }
  /* A bare "button" (or submit) is meant for the form's main button, not the eye, links, workspace cards, quick,
   * back and sign-out buttons. :where() keeps the weight their own rules had. */
  const MAIN = ':where(.to-btn, .btn.primary)';
  /* The system's own parts, which their resets and the browser defaults leave alone when placed inside their boxes. */
  const OURS = '.to-auth, .to-auth *, .to-lang, .to-lang *, .to-foot, .to-foot *';
  function paintsButton(selector, o) {
    const end = selector.split(/[\s>+~]+/).pop();
    return /^(button|input\[type=["']?(submit|button))/i.test(end) || (end.match(/[.#]-?[A-Za-z_][\w-]*/g) || []).some(t => {
      const name = t.slice(1);
      return t[0] === '#' ? o.ids.get(name) === 'go' : o.button.has(o.renamed.has(name) ? 'u-' + name : name);
    });
  }
  function scopeSelector(selector, o) {
    const s = selector.trim()
      .replace(/(^|[\s>+~(,])(?:html|:root)\s*(?:>\s*|\s+)(?=body(?![\w-]))/gi, '$1')
      .replace(/(^|[\s>+~(,])(?:body|html)(?![\w\-[])/gi, '$1:is(:where(#si-page), x-none)')   // body and :root mean the page,
      .replace(/(^|[\s>+~(,]):root(?![\w\-[])/gi, '$1:is(:where(#si-page), [data-si-none])')   // with the weight they had
      .replace(/(^|[\s>+~(,])form(?![\w-])/gi, '$1[data-si-form]')
      .replace(/(^|[\s>+~(,])(main|footer)(?![\w-])/gi, '$1$2:not(.to-auth, .to-foot)')   // their page's, not ours of the same name
      .replace(/input\[type\s*=\s*["']?(?:submit|button)["']?(?:\s+i)?\]/gi, 'button[type=submit]')
      .replace(/input\[type\s*=\s*["']?email["']?(?:\s+i)?\]/gi, 'input[id="uid"]')
      .replace(/#(-?[A-Za-z_][\w-]*)/g, (m, id) => (o.ids.has(id) ? '#' + o.ids.get(id) : m))
      .replace(/\.(-?[A-Za-z_][\w-]*)/g, (m, c) => { const n = o.renamed.has(c) ? 'u-' + c : c; return o.worn.has(n) ? `:is(.${n}, [data-si-c~="${n}"])` : '.' + n; });
    const at = s.search(/::|:(before|after|first-line|first-letter)(?![\w-])/i);
    let base = at < 0 ? s : s.slice(0, at);
    const pseudo = at < 0 ? '' : s.slice(at);
    if (!base || /[\s>+~]$/.test(base)) base += '*';
    /* Their resets (*) carry no weight on the system's fields, so the spacing there stays; on their parts they count. */
    if (base === '*') return { reset: true, list: [`:where(#si-page, #si-page *)${pseudo}`, `[data-si-user]:where(*)${pseudo}`, `[data-si-user] :where(*:not(${OURS}))${pseudo}`] };
    const bare = /(?:^|[\s>+~])(button(?:\[type=submit\])?|input)((?::[\w-]+(?:\((?:[^()]|\([^()]*\))*\))?)*)$/i.exec(base);
    if (bare) {
      const what = bare[1].toLowerCase();
      const meant = what === 'input' ? 'input:not(:where([type=checkbox], #otp))' : what === 'button' ? 'button' + MAIN : `button:is(${MAIN}, [data-si-none])`;
      base = base.slice(0, base.length - bare[1].length - bare[2].length) + meant + bare[2];
    }
    /* Twice the page's id: their rules then win over the sign-in screens' own, among themselves as they wrote them. */
    return { reset: false, list: [`${base}:is(#si-page#si-page, #si-page#si-page *)${pseudo}`] };
  }
  /* Their sizes, shapes and fonts win over the app's fixed control sizes. */
  const FIXED = /^(border-radius|border-(top|bottom)-(left|right)-radius|height|min-height|font|font-family|font-size|font-weight)$/i;
  const FIXED_FOCUS = /^(border|border-color|box-shadow|outline)$/i;
  const BUTTON_PAINT = /^(background|background-color|background-image|color|border|border-color)$/i;   // also while greyed out
  /* The page's font, text colour and background (set on body) also reach the form. */
  function pageRule(style) {
    const family = style.fontFamily, color = style.color, plain = /^(inherit|initial|unset|revert)/i;
    let out = '';
    if (family && !plain.test(family)) out += `#si-page.to-page { --lg-ui: ${family}, 'IBM Plex Sans Arabic', sans-serif; --lg-head: ${family}, 'IBM Plex Sans Arabic', sans-serif; }\n`;
    if (color && !plain.test(color)) out += `#si-page.to-page { --lg-ink: ${color}; }\n`;
    if (style.background || style.backgroundColor || style.backgroundImage) out += '.to-page.si-custom .to-auth { background: transparent; }\n';
    return out;
  }
  /* A rule of theirs written for a submit link or box of their own: its look goes to the real button instead. */
  function meantFor(selector, el) {
    const base = selector.replace(/::?[a-z-]+(\((?:[^()]|\([^()]*\))*\))?/gi, '').trim(), end = base.split(/[\s>+~]+/).pop() || '';
    const named = new RegExp(`^${el.localName}(?![\\w-])`, 'i').test(end) || Array.from(el.classList).some(c => end.includes('.' + c)) || (el.id && end.includes('#' + el.id));
    if (!named) return false;
    try { return el.matches(base) && !Array.from(el.getRootNode().querySelectorAll(el.localName)).some(x => x !== el && x.matches(base)); } catch (e) { return false; }
  }
  const LOOK = /^(color|background(-[\w-]+)?|border(-[\w-]+)?|box-shadow|font(-[\w-]+)?|text-(transform|decoration|shadow)|letter-spacing|transition(-[\w-]+)?|outline(-[\w-]+)?)$/i;
  function asButton(selectors, decls) {
    const list = selectors.filter(s => !/::?(before|after)/i.test(s));
    const look = decls.filter(d => LOOK.test(d.slice(0, d.indexOf(':')).trim())).map(d => (/!\s*important$/i.test(d) ? d : d + ' !important'));
    if (!list.length || !look.length) return '';
    const state = s => (s.match(/(:(hover|focus|focus-visible|active))+$/i) || [''])[0];
    if (list.some(s => !state(s)) && !look.some(d => /^background/i.test(d))) look.push('background: transparent !important');   // theirs was see-through
    return `${list.map(s => `#si-page#si-page ${MAIN}${state(s)}`).join(', ')} { ${look.join('; ')}; }\n`;
  }
  function scopeRules(rules, o) {
    return Array.from(rules).map(r => {
      if (r instanceof CSSStyleRule) {
        const all = splitTop(r.selectorText, ',').map(s => s.trim()).filter(Boolean), mine = o.sub ? all.filter(s => meantFor(s, o.sub)) : [];
        const list = all.filter(s => !mine.includes(s)), resets = [], own = [];
        list.forEach(s => { const x = scopeSelector(s, o); (x.reset ? resets : own).push(...x.list); });
        /* "safe": a centred step taller than the screen starts at the top instead of being cut off there. */
        const decls = splitTop(r.style.cssText, ';').map(d => d.trim().replace(/^(align-items|align-content|justify-content|place-items|place-content)\s*:\s*center/i, '$1: safe center')).filter(Boolean), focus = /:focus/i.test(r.selectorText);
        const paint = list.some(s => paintsButton(s, o));
        const firm = decls.map(d => { const name = d.slice(0, d.indexOf(':')).trim(); return !/!\s*important$/i.test(d) && (FIXED.test(name) || (focus && FIXED_FOCUS.test(name)) || (paint && BUTTON_PAINT.test(name))) ? d + ' !important' : d; });
        const nested = r.cssRules && r.cssRules.length ? ' ' + Array.from(r.cssRules, x => x.cssText).join(' ') : '';
        return (mine.length ? asButton(mine, decls) : '') +
          (resets.length ? `${resets.join(', ')} { ${decls.join('; ')};${nested} }\n` : '') +
          (own.length ? `${own.join(', ')} { ${firm.join('; ')};${nested} }\n` : '') +
          (list.some(s => /^(\*|html|body|:root)$/i.test(s)) ? pageRule(r.style) : '') +
          (r.style.fontSize && list.some(s => /^(html|:root)$/i.test(s)) ? `html { font-size: ${r.style.fontSize}; }\n` : '');   // their rem sizes
      }
      if (!r.cssRules || r instanceof CSSKeyframesRule) return r.cssText;
      const head = r.cssText.slice(0, r.cssText.indexOf('{')).trim(), inner = scopeRules(r.cssRules, o);
      return /^@layer/i.test(head) ? inner : `${head} {\n${inner}\n}`;   // layers would rank below the app's styles
    }).join('\n');
  }
  function scopeCss(css, o) {
    const s = document.createElement('style'); s.media = 'not all'; s.setAttribute('data-si-own', ''); s.textContent = css;
    document.head.appendChild(s);   // the browser reads the rules for us; "not all" keeps them from applying
    const out = scopeRules(s.sheet.cssRules, o);
    s.remove();
    return out;
  }

  /* Their code read into: the safe page parts, the scoped CSS, linked style sheets and the field's class names.
   * mode: 'page' (it has a place for the form), 'panel' (other content) or 'css' (styles only). */
  function readCode(code) {
    const doc = new DOMParser().parseFromString(/<[a-z!/]/i.test(code) ? code : `<style>${code}</style>`, 'text/html');
    const links = Array.from(doc.querySelectorAll('link[rel~="stylesheet" i][href]'), l => l.getAttribute('href').trim());
    const css = Array.from(doc.querySelectorAll('style'), s => s.textContent).join('\n')
      .replace(/@import\s+(?:url\(\s*)?["']?([^"')\s;]+)["']?\s*\)?[^;]*;/gi, (m, url) => { links.push(url); return ''; });
    const body = doc.body;
    body.querySelectorAll('script, style, link, meta, title, base, noscript, template').forEach(n => n.remove());
    const place = body.children.length ? formPlace(doc) : null;
    const nodes = Array.from(body.childNodes).map(safe).filter(n => n && (n.nodeType === 1 || n.nodeValue.trim()));
    const sheets = links.filter(u => /^https:\/\//i.test(u));
    const root = document.createElement('div');   // stands for their body, so its class names are treated the same
    root.className = body.getAttribute('class') || '';
    const ids = place ? place.ids : new Map(), renamed = keepApart([root, ...nodes], ids, sheets.length > 0);
    const worn = place ? place.worn : {};
    Object.keys(worn).forEach(k => { worn[k] = worn[k].map(c => (renamed.has(c) ? 'u-' + c : c)); });
    return { mode: place && place.placed ? 'page' : nodes.length ? 'panel' : 'css', nodes, sheets, worn, rootClass: Array.from(root.classList), rootStyle: body.getAttribute('style'),
      css: scopeCss(css, { ids, renamed, worn: new Set([].concat(...Object.values(worn))), button: new Set(worn.button || []), sub: place && place.sub }) };
  }

  /* ----- putting it on the page, and taking it back ----- */
  /* Their class names for the fields, button, labels and links, put on ours (data-si-c, which only their CSS reads). */
  function wear(card, worn, library) {
    [['user', '#uid, .input:not([type=password]):not(#otp)'], ['pass', '#pw, .input[type=password]'], ['button', '#go, .btn.primary'], ['label', '.to-field > label, .field > label'],
      ['link', '#forgot'], ['field', '.to-field, .field'], ['control', '.to-control, .input-wrap']].forEach(([key, selector]) => {
      const names = worn[key] || []; if (!names.length) return;
      card.querySelectorAll(selector).forEach(el => {
        if (el.hasAttribute('data-si-c')) return;
        el.setAttribute('data-si-c', names.join(' '));
        if (library) { const add = names.filter(c => !el.classList.contains(c)); el.classList.add(...add); el.setAttribute('data-si-add', add.join(' ')); }
      });
    });
  }
  /* On a dark design the form's words turn light, unless their own colours already made them so. */
  function fitInk(page) {
    const auth = page.querySelector('main.to-auth'); if (!auth) return;
    auth.classList.remove('si-dark');
    const parse = c => { const v = (c.match(/[\d.]+/g) || []).map(Number), k = c.startsWith('color(') ? 255 : 1; return v.length < 3 ? null : [v[0] * k, v[1] * k, v[2] * k, v.length > 3 ? v[3] : 1]; };
    const lum = c => (0.21 * c[0] + 0.72 * c[1] + 0.07 * c[2]) / 255;
    const layers = [];
    for (let n = auth; n && n !== document.documentElement; n = n.parentElement) {
      const st = getComputedStyle(n), stops = (st.backgroundImage.match(/(rgba?|color)\([^()]*\)/g) || []).map(parse).filter(Boolean);
      const c = stops.length ? [0, 1, 2, 3].map(i => stops.reduce((t, x) => t + x[i], 0) / stops.length) : parse(st.backgroundColor);   // a gradient: its average
      if (c && c[3] > 0) { layers.push(c); if (c[3] > .95) break; }
    }
    const back = layers.reverse().reduce((b, c) => [0, 1, 2].map(i => b[i] * (1 - c[3]) + c[i] * c[3]), [255, 255, 255]);
    const ink = parse(getComputedStyle(auth).color);
    if (ink && lum(back) < .45 && lum(ink) < .45) auth.classList.add('si-dark');
  }
  /* A design whose box has a fixed height would cut the longer form off: that box grows to fit it, else it scrolls. */
  function unclip(page) {
    const main = page.querySelector('main.to-auth'); if (!main) return;
    const chain = []; for (let n = main.parentElement; n && n !== document.body; n = n.parentElement) { chain.push(n); if (n === page) break; }
    chain.forEach(n => { if (n.hasAttribute('data-si-was')) { n.setAttribute('style', n.getAttribute('data-si-was')); n.removeAttribute('data-si-was'); } });
    const set = (n, prop, v) => { if (!n.hasAttribute('data-si-was')) n.setAttribute('data-si-was', n.getAttribute('style') || ''); n.style.setProperty(prop, v, 'important'); };
    const cut = () => chain.find(n => /hidden|clip/.test(getComputedStyle(n).overflowY) && main.getBoundingClientRect().bottom > n.getBoundingClientRect().bottom + 2);
    // made for a wide screen only: on a phone its columns go one under the other, so the fields are on the screen
    if (innerWidth <= 640 && document.documentElement.scrollWidth > innerWidth + 8) { set(page, 'grid-template-columns', 'minmax(0, 1fr)'); set(page, 'flex-direction', 'column'); }
    const box = cut(); if (!box) return;
    set(box, 'min-height', `${box.offsetHeight + Math.max(...chain.slice(0, chain.indexOf(box) + 1).map(n => n.scrollHeight - n.clientHeight))}px`);
    const tight = cut() && chain.find(n => n.clientHeight && n.scrollHeight > n.clientHeight + 2);
    if (tight) set(tight, 'overflow-y', 'auto');
  }
  /* The standard logo sits on a white box: on a coloured or dark design it takes the see-through one. */
  function fitLogo(card, page) {
    const img = card.querySelector('img.to-logo');
    if (!img || !/^assets\/brand\/logo-(login|primary|reversed)\.png$/.test(img.getAttribute('src'))) return;
    const light = c => { const [r, g, b] = (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number); return (0.21 * r + 0.72 * g + 0.07 * b) / (c.startsWith('color(') ? 1 : 255); };
    let back = '';
    for (let n = img.parentElement; n && n !== page.parentElement; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.backgroundImage !== 'none') break;
      if (s.backgroundColor !== 'rgba(0, 0, 0, 0)') { back = s.backgroundColor; break; }
    }
    const dark = back ? light(back) < .45 : light(getComputedStyle(img).color) > .6;   // no flat colour: go by the text
    const name = back === 'rgb(255, 255, 255)' ? 'logo-login' : dark ? 'logo-reversed' : 'logo-primary';
    if (!img.hasAttribute('data-si-src')) img.setAttribute('data-si-src', img.getAttribute('src'));
    img.setAttribute('src', `assets/brand/${name}.png`);
    img.classList.toggle('wide', name !== 'logo-login');
  }
  /* Never lock people out: is this field or button there to be seen and used? */
  function inView(el, page) {
    const r = el.getBoundingClientRect(), root = document.documentElement;
    if (r.width < 40 || r.height < 16) return false;
    if (r.right + scrollX <= 0 || r.bottom + scrollY <= 0 || r.left + scrollX >= root.scrollWidth || r.top + scrollY >= root.scrollHeight) return false;
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    let opacity = 1;
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.display === 'none' || s.visibility === 'hidden') return false;
      opacity *= Number(s.opacity);
      if (n !== el && /hidden|clip/.test(s.overflowX + s.overflowY)) { const b = n.getBoundingClientRect(); if (x < b.left || x > b.right || y < b.top || y > b.bottom) return false; }
    }
    if (opacity < .2 || (!el.disabled && getComputedStyle(el).pointerEvents === 'none')) return false;
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return true;   // below the fold: reached by scrolling
    const hit = document.elementFromPoint(x, y);
    return !hit || !page.contains(hit) || el.contains(hit) || !!hit.closest('.to-lang') || (!!el.disabled && hit.contains(el));   // not covered by something of theirs
  }
  function fieldsShown(page) {
    const card = page.querySelector('#card'); if (!card) return true;
    const list = Array.from(card.querySelectorAll('#uid, #pw, #go, #out, .input:not(#otp), .otp-box, .btn.primary')).filter(el => !el.closest('.hidden'));
    const choice = card.querySelector('.cx-card.on') || card.querySelector('.cx-card'); if (choice) list.push(choice);
    return list.every(el => inView(el, page));
  }

  let custom = null;   // what their code changed on this page, so it can be taken back
  function undoCustom() {
    const s = custom; if (!s) return;
    custom = null;
    if (s.watch) s.watch.disconnect();
    clearTimeout(s.timer); window.removeEventListener('resize', s.resize);
    const active = document.activeElement, { page, main } = s;
    const parts = ['authLang', 'card', 'authFoot'].map(id => document.getElementById(id)), card = parts[1];
    page.appendChild(main); parts.forEach(n => n && main.appendChild(n));
    main.classList.remove('si-dark');
    s.nodes.concat(s.head).forEach(n => n.remove());
    if (card) {
      card.querySelectorAll('[data-si-c]').forEach(el => { const add = el.getAttribute('data-si-add'); if (add) el.classList.remove(...add.split(' ')); el.removeAttribute('data-si-add'); el.removeAttribute('data-si-c'); });
      const img = card.querySelector('img[data-si-src]');
      if (img) { const src = img.getAttribute('data-si-src'); img.setAttribute('src', src); img.classList.toggle('wide', !/logo-login/.test(src)); img.removeAttribute('data-si-src'); }
    }
    page.classList.remove('si-custom', 'si-custom-page', 'si-custom-panel', 'si-custom-css', 'si-has-logo', ...s.cls);
    page.removeAttribute('id'); page.removeAttribute('data-si-was');
    if (s.style === null) page.removeAttribute('style'); else page.setAttribute('style', s.style);
    if (active && active !== document.activeElement && active.isConnected) active.focus();
  }
  function putCustom(cfg, page) {
    const code = String(cfg.html || '').trim(), main = page.querySelector(':scope > main.to-auth'), brand = page.querySelector(':scope > .to-brand');
    if (!code || !main || !brand) return;
    const read = readCode(code), card = main.querySelector('#card'), library = read.sheets.length > 0;
    const state = custom = { page, main, nodes: read.nodes, head: [], cls: [], style: page.getAttribute('style') };
    const tr = s => (window.I18N && I18N.t ? I18N.t(s) : s), val = n => (n ? tr(n.textContent.trim()) : '');
    const h = brand.querySelector('.to-headline');
    const words = { headline: val(h && h.firstChild), highlight: val(h && h.querySelector('span')), lede: val(brand.querySelector('.to-lede')), byline: val(brand.querySelector('.to-by')) };
    brand.querySelectorAll('.to-node text').forEach((n, i) => { words[DEPTS_EN[i][0]] = val(n); });

    /* Design's colours move from the element into a sheet, so their CSS can override them. */
    const vars = Array.from(page.style).filter(p => p.startsWith('--lg-'));
    const design = vars.map(p => `${p}: ${page.style.getPropertyValue(p)};`).join(' ');
    vars.forEach(p => page.style.removeProperty(p));
    read.sheets.forEach(url => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = url; l.setAttribute('data-si-own', ''); state.head.push(document.head.appendChild(l)); });
    const sheet = document.createElement('style'); sheet.setAttribute('data-si-own', '');
    sheet.textContent = [
      `.to-page.to-page.to-page { --lg-navy-hover: color-mix(in srgb, var(--lg-navy) 82%, #000); ${design} }`,
      ':where(#si-page) { --panel: var(--lg-panel); --head: var(--lg-head-ink, #fff); --highlight: var(--lg-hl, var(--lg-aqua)); --text: var(--lg-panel-ink, #B4BFD3); --by: var(--lg-by, #8E9BB5); --node: var(--lg-node, #1A2B54); --head-font: var(--lg-head); --ui: var(--lg-ui); }',
      /* their parts start from the browser's defaults, as on their own page */
      `:where(#si-page) [data-si-user], :where(#si-page) [data-si-user] :where(*:not(svg, svg *, [width], [height], ${OURS})) { all: revert; }`,
      read.css
    ].join('\n');
    state.head.push(document.head.appendChild(sheet));

    page.id = 'si-page';
    state.cls = read.rootClass.filter(c => !page.classList.contains(c));
    page.classList.add('si-custom', 'si-custom-' + read.mode, ...state.cls);
    if (read.rootStyle) page.style.cssText += ';' + read.rootStyle;
    read.nodes.forEach(n => { if (n.nodeType === 1) { n.setAttribute('data-si-user', ''); n.classList.add('no-tc'); } });
    const each = (selector, fn) => read.nodes.forEach(n => { if (n.nodeType !== 1) return; if (n.matches(selector)) fn(n); n.querySelectorAll(selector).forEach(fn); });
    const first = selector => { let found = null; each(selector, n => { found = found || n; }); return found; };
    const picture = (el, src) => { let img = el; if (el.localName !== 'img') { img = document.createElement('img'); el.replaceChildren(img); } img.src = src; return img; };
    each('[data-text]', n => { const v = words[n.getAttribute('data-text')]; if (v) n.textContent = v; });
    const photo = cfg.left === 'photo' ? image(cfg.photo) : '';
    each('[data-photo]', n => { if (!photo) n.remove(); else if (n.localName === 'img') n.src = photo; else n.style.backgroundImage = `url("${photo}")`; });
    each('[data-logo]', n => { picture(n, image(cfg.logo) || ((UI.db.appSettings || {}).theme || {}).logo || 'assets/brand/logo-primary.png').alt = UI.brandName(); page.classList.add('si-has-logo'); });

    if (read.mode === 'page') {
      page.classList.remove('si-left', 'si-solo', 'si-center', 'si-photo', 'si-s-card', 'si-s-full', 'si-s-banner', 'si-s-minimal', 'si-s-curve');
      page.style.backgroundImage = '';
      read.nodes.forEach(n => page.insertBefore(n, brand));
      const slot = page.querySelector('[data-si-slot]'); if (slot) slot.appendChild(main);
    } else read.nodes.forEach(n => brand.appendChild(n));
    const langBox = first('[data-lang]'), footBox = first('[data-footer]');
    const lang = document.getElementById('authLang'), foot = document.getElementById('authFoot');
    if (lang && langBox) langBox.replaceChildren(lang);
    else if (lang && read.mode === 'page') page.appendChild(lang);   // the page's corner, not the form's
    if (footBox && foot) footBox.replaceChildren(foot);

    /* The fields are checked once the design has settled; if any cannot be used, the standard page takes over. */
    const report = ok => { if (window.parent !== window) window.parent.postMessage({ type: 'signin-guard', ok }, '*'); };
    state.check = wait => {
      clearTimeout(state.timer);
      state.timer = setTimeout(() => {
        if (custom !== state) return;
        fitInk(page); unclip(page); if (card) fitLogo(card, page);
        if (fieldsShown(page)) { report(true); return; }
        state.timer = setTimeout(() => {   // once more: their design may still be animating in
          if (custom !== state) return;
          const ok = fieldsShown(page);
          if (!ok) apply(Object.assign({}, cfg, { html: '' }));
          report(ok);
        }, 1500);
      }, wait);
    };
    if (card) {
      const dress = () => { wear(card, read.worn, library); fitInk(page); fitLogo(card, page); unclip(page); };
      state.watch = new MutationObserver(() => { dress(); state.check(700); });
      state.watch.observe(card, { childList: true, subtree: true });
      dress();
    }
    state.resize = () => state.check(600);
    window.addEventListener('resize', state.resize);
    state.check(1200);
  }

  /* The code the box starts with: the chosen style as it stands, to change as wished. */
  function starter(cfg) {
    const style = styleOf(cfg), of = k => colour(cfg[k]) || COLOURS.find(c => c[0] === k)[2];
    const sided = style !== 'centre' && style !== 'banner';
    const [panelFr, formFr] = { narrow: ['34fr', '66fr'], wide: ['50fr', '50fr'] }[cfg.width] || ['42fr', '58fr'];
    const vars = [['panel', of('panel'), 'side panel and background']]
      .concat(style === 'minimal' ? [] : [['head-ink', of('cHead'), 'heading'], ['hl', of('cHighlight'), 'highlighted line'], ['panel-ink', of('cPanelText'), 'other text on the panel']])
      .concat([['form', of('cForm'), 'form background'], ['ink', of('cText'), 'form text'],
        ['field', colour(cfg.cField) || { card: '#F3F5F9', minimal: 'transparent' }[style] || '#FFFFFF', 'field background'], ['field-ink', of('cFieldText'), 'field text'],
        ['border', colour(cfg.cBorder) || { card: '#DFE5EE', minimal: '#B9C4D2' }[style] || '#CBD4DE', 'field border'], ['teal', of('cLink'), 'links and focus'],
        ['navy', of('button'), 'button'], ['btn-ink', of('cButtonText'), 'button text'],
        ['radius', { square: '2px', round: '18px' }[cfg.corners] || { minimal: '4px', curve: '999px' }[style] || '10px', 'corners']])
      .concat(sided ? [['panel-fr', panelFr, 'width of the side panel'], ['form-fr', formFr, 'width of the form side']] : []);
    const line = (selector, rule, note) => `  ${selector} { ${rule} }   /* ${note} */`;
    return [
      '<style>',
      '  /* The whole sign-in page: layout, position and colour. The sign-in fields always stay.',
      '     For a layout of your own, add HTML under this style: <div data-form></div> says where the fields go,',
      '     or a login form in it is replaced by them. Scripts are not run. */',
      '  .to-page {',
      ...vars.map(([name, value, note]) => `    --lg-${name}: ${value};   /* ${note} */`),
      '  }',
      line('.auth-card', `max-width: ${['centre', 'full', 'banner'].includes(style) ? 484 : 420}px;`, 'width of the form'),
      line('.to-input', 'height: 50px;', 'field height'),
      line('.to-btn', 'height: 52px;', 'button height'),
      '</style>',
      ''
    ].join('\n');
  }

  /* ---------- the sign-in page ---------- */
  const original = new Map();
  function swap(node, value) {
    if (!node) return;
    if (!original.has(node)) { if (!value) return; original.set(node, node.textContent); }
    node.textContent = value || original.get(node);
  }
  function apply(cfg) {
    undoCustom();
    const page = document.querySelector('.to-page'); if (!page) return;
    cfg = cfg || {};
    const style = styleOf(cfg), photo = cfg.left === 'photo' ? image(cfg.photo) : '';
    const sided = style !== 'centre' && style !== 'banner';   // styles with something beside the form
    page.classList.toggle('si-photo', !!photo);
    page.classList.toggle('si-solo', sided && cfg.left === 'none');
    page.classList.toggle('si-left', sided && cfg.side === 'left');
    page.classList.toggle('si-center', style === 'centre');
    ['card', 'full', 'banner', 'minimal', 'curve'].forEach(s => page.classList.toggle('si-s-' + s, style === s));
    /* The photo fills the page behind the form (Centred, Full screen), or the banner across the top. */
    page.style.backgroundImage = photo && (style === 'centre' || style === 'full') ? `url("${photo}")` : '';
    const brand = page.querySelector('.to-brand');
    brand.style.backgroundImage = photo && style === 'banner' ? `url("${photo}")` : '';
    const set = (name, v) => v ? page.style.setProperty(name, v) : page.style.removeProperty(name);
    const v = {}; COLOURS.forEach(([k]) => { v[k] = colour(cfg[k]); });
    const mix = (a, pct, b) => `color-mix(in srgb, ${a} ${pct}%, ${b})`;
    const onForm = pct => mix(v.cText || '#2A2B2D', pct, v.cForm || '#fff');
    const onField = pct => mix(v.cFieldText || '#2A2B2D', pct, v.cField || '#fff');
    const ownInk = v.cText || v.cForm, ownField = v.cField || v.cFieldText;
    set('--lg-panel', v.panel);
    set('--lg-node', v.panel && mix(v.panel, 90, '#fff'));
    set('--lg-head-ink', v.cHead);
    set('--lg-hl', v.cHighlight);
    set('--lg-panel-ink', v.cPanelText);
    set('--lg-by', v.cPanelText && mix(v.cPanelText, 80, 'transparent'));
    set('--lg-form', v.cForm);
    set('--lg-ink', v.cText);
    set('--lg-muted', ownInk && onForm(70));
    set('--lg-line', ownInk && onForm(12));
    set('--lg-field', v.cField);
    set('--lg-field-ink', v.cFieldText);
    set('--lg-field-muted', ownField && onField(70));
    set('--lg-ph', ownField && onField(60));
    set('--lg-border', v.cBorder);
    set('--lg-border-hover', v.cBorder && mix(v.cBorder, 70, v.cFieldText || '#2A2B2D'));
    set('--lg-teal', v.cLink);
    set('--lg-ring', v.cLink && mix(v.cLink, 22, 'transparent'));
    set('--lg-navy', v.button);
    set('--lg-navy-hover', v.button && mix(v.button, 82, '#000'));
    set('--lg-btn-ink', v.cButtonText);
    set('--lg-mist', (v.button || v.cField) && mix(v.button || '#1F3566', 7, v.cField || '#fff'));
    const radius = { square: '2px', round: '18px' }[cfg.corners];
    set('--lg-radius', radius);
    set('--lg-card-radius', radius);
    const split = { narrow: ['34fr', '66fr'], wide: ['50fr', '50fr'] }[cfg.width] || [];
    set('--lg-panel-fr', split[0]);
    set('--lg-form-fr', split[1]);
    page.classList.toggle('si-ink', !!ownInk);
    page.classList.toggle('si-field', !!(ownField || v.cBorder));
    page.classList.toggle('si-dark', shade(v.cForm) === 'dark');
    page.classList.toggle('si-dark-field', shade(v.cField) === 'dark');
    /* Their own photo takes the orbit's place; the panel keeps its colour and text. */
    const orbit = brand.querySelector('.to-orbit');
    let pic = orbit.querySelector('.to-photo');
    if (photo) { if (!pic) { pic = orbit.appendChild(document.createElement('img')); pic.className = 'to-photo'; pic.alt = ''; } pic.src = photo; }
    else if (pic) pic.remove();
    const h = brand.querySelector('.to-headline');
    swap(h.firstChild, text(cfg, 'headline'));
    swap(h.querySelector('span'), text(cfg, 'highlight'));
    swap(brand.querySelector('.to-lede'), text(cfg, 'lede'));
    swap(brand.querySelector('.to-by'), text(cfg, 'byline'));
    putCustom(cfg, page);
  }

  /* ---------- Settings > Sign-in page ---------- */
  const CSS = `
  .si-wrap { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 16px; align-items: start; }
  @media (max-width: 1200px) { .si-wrap { grid-template-columns: minmax(0, 1fr); } }
  .si-wrap .section-t { display: flex; margin: 18px 0 10px; }
  .si-wrap .section-t:first-of-type { margin-top: 0; }
  .si-tabs { margin: -8px 0 16px; }
  .si-code-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 10px; }
  .si-code-bar .grow { flex: 1; }
  /* min-height, not height: premium.css keeps every textarea at its own height */
  .si-wrap textarea.input.si-code { width: 100%; min-height: 460px; resize: none; margin-bottom: 8px; padding: 12px 14px; font-size: 13px; }
  .si-wrap .form-grid { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; align-items: end; }
  .si-styles { display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 10px; }
  .si-style { display: flex; flex-direction: column; align-items: center; gap: 6px; margin: 0; padding: 7px; border: 2px solid var(--line); border-radius: 10px; background: var(--card); color: var(--ink); font-family: inherit; font-size: 13px; font-weight: 600; line-height: 1.3; text-align: center; cursor: pointer; }
  .si-style svg { display: block; width: 100%; height: auto; border: 1px solid var(--line); border-radius: 5px; }
  [dir="rtl"] .si-style svg { transform: scaleX(-1); }
  .si-style:hover:not(:disabled) { border-color: var(--primary); }
  .si-style[aria-checked="true"] { border-color: var(--primary); background: var(--soft); color: var(--primary); }
  .si-style:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
  @media (max-width: 640px) { .si-wrap .form-grid { grid-template-columns: minmax(0, 1fr) !important; } }
  .si-img { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .si-thumb { width: 96px; height: 60px; border: 1px solid var(--line); border-radius: 8px; background: var(--soft) center / contain no-repeat; display: grid; place-items: center; color: var(--mute); flex: none; }
  .si-colour { display: flex; align-items: center; gap: 10px; }
  .si-colour input[type=color] { width: 56px; height: 40px; padding: 4px; flex: none; cursor: pointer; }
.si-colour .btn.si-std { width: 32px; padding: 0; flex: none; justify-content: center; }
.si-colour .btn.si-std.hidden { display: none; }
  .si-prev { position: sticky; top: 76px; }
  .si-frame { position: relative; overflow: hidden; border: 1px solid var(--line); border-radius: 10px; aspect-ratio: 1366 / 800; background: #fff; }
  .si-frame iframe { position: absolute; top: 0; left: 0; width: 1366px; height: 800px; border: 0; transform-origin: 0 0; pointer-events: none; }`;

  function shrink(file, max, type, done) {
    const rd = new FileReader();
    rd.onload = () => {
      if (file.type === 'image/svg+xml') { done(rd.result); return; }
      const im = new Image();
      im.onload = () => {
        const k = Math.min(1, max / Math.max(im.width, im.height));
        const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        done(c.toDataURL(type, 0.82));
      };
      im.onerror = () => done('');
      im.src = rd.result;
    };
    rd.readAsDataURL(file);
  }

  /* o: { host, canEdit, setDirty, redraw } */
  let tab = 'design';   // the open tab stays after a save or a discard
  function editor(o) {
    const { db, save, audit, me, nowStamp, fmtWhen, esc, icon, toast, confirm, $, $$ } = UI;
    if (!document.getElementById('si-css')) { const s = document.createElement('style'); s.id = 'si-css'; s.textContent = CSS; document.head.appendChild(s); }
    const app = db.appSettings = db.appSettings || {};
    const saved = app.signIn || {};
    const D = JSON.parse(JSON.stringify(saved)); D.en = D.en || {}; D.ar = D.ar || {};
    if (D.side === 'center') { D.style = styleOf(D); delete D.side; }
    const ro = o.canEdit ? '' : 'disabled';
    const opt = (v, label, cur) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${label}</option>`;
    const imgField = (key, label, hint) => `<div class="field full"><label>${label}</label><div class="si-img"><span class="si-thumb" data-thumb="${key}">${icon('image')}</span>
      ${o.canEdit ? `<label class="btn sm" style="margin:0">${icon('upload')} Upload<input type="file" data-file="${key}" accept="image/png,image/jpeg,image/webp${key === 'logo' ? ',image/svg+xml' : ''}" hidden></label><button type="button" class="btn sm" data-clear="${key}">${icon('trash-2')} Remove</button>` : ''}
      <span class="muted small">${hint}</span></div><div class="err hidden" data-err="si-${key}"></div></div>`;
    const std = key => COLOURS.find(c => c[0] === key)[2];
    const colField = ([key, label]) => `<div class="field"><label for="si-${key}">${label}</label><div class="si-colour"><input type="color" class="input" id="si-${key}" data-col="${key}" value="${colour(D[key]) || std(key)}" ${ro}><span class="mono small" data-code="${key}">${(colour(D[key]) || std(key)).toUpperCase()}</span>${o.canEdit ? `<button type="button" class="btn sm si-std${colour(D[key]) ? '' : ' hidden'}" data-std="${key}" title="Use the standard colour" aria-label="Use the standard colour">${icon('rotate-ccw')}</button>` : ''}</div></div>`;
    const colours = group => COLOURS.filter(c => c[3] === group).map(colField).join('');

    o.host.innerHTML = `<div class="si-wrap">
      <div class="card hs-card">
        <div class="tabs si-tabs" role="tablist">${[['design', 'palette', 'Design'], ['code', 'code-xml', 'Custom HTML']].map(([k, ic, label]) => `<button type="button" role="tab" data-si-tab="${k}" class="${tab === k ? 'on' : ''}" aria-selected="${tab === k}">${icon(ic)}${label}</button>`).join('')}</div>
        <div data-si-pane="design"${tab === 'design' ? '' : ' class="hidden"'}>
        <div class="section-t">Style</div>
        <div class="si-styles" role="radiogroup" aria-label="Style">${STYLES.map(([k, label, art]) => `
          <button type="button" class="si-style" role="radio" aria-checked="${styleOf(D) === k}" data-style="${k}" ${ro}><svg viewBox="0 0 96 60" aria-hidden="true">${box(0, 0, 96, 60, '#FFFFFF', 0)}${art}</svg><span>${label}</span></button>`).join('')}
        </div>
        <div class="section-t">Layout</div>
        <div class="form-grid c2">
          <div class="field"><label for="si-left">Beside the form</label><select class="input" id="si-left" data-sel="left" ${ro}>${opt('orbit', 'Department orbit', D.left || 'orbit')}${opt('photo', 'Your photo', D.left)}${opt('none', 'Nothing, form only', D.left)}</select></div>
          <div class="field" data-sided><label for="si-side">Sign-in form on</label><select class="input" id="si-side" data-sel="side" ${ro}>${opt('right', 'Right side', D.side || 'right')}${opt('left', 'Left side', D.side)}</select></div>
          <div class="field" data-sided><label for="si-width">Side panel width</label><select class="input" id="si-width" data-sel="width" ${ro}>${opt('standard', 'Standard', D.width || 'standard')}${opt('narrow', 'Narrow', D.width)}${opt('wide', 'Wide', D.width)}</select></div>
          <div class="field"><label for="si-corners">Corners</label><select class="input" id="si-corners" data-sel="corners" ${ro}>${opt('standard', 'As the style', D.corners || 'standard')}${opt('square', 'Square', D.corners)}${opt('round', 'Extra round', D.corners)}</select></div>
          ${imgField('photo', 'Photo', 'Shown in place of the department orbit. In the Full screen, Centred and Top banner styles it fills the background.')}
          ${imgField('logo', 'Logo', 'Replaces the logo on the sign-in page only.')}
        </div>
        <div class="section-t">Side panel colours</div>
        <div class="form-grid c2">${colours('panel')}</div>
        <div class="section-t">Form colours</div>
        <div class="form-grid c2">${colours('form')}</div>
        <div class="section-t">Text</div>
        <div class="form-grid c2">${TEXTS.map(([k, label, def]) => `
          <div class="field"><label for="si-en-${k}">${label}</label><input class="input" id="si-en-${k}" data-en="${k}" maxlength="160" value="${esc(D.en[k] || '')}" placeholder="${esc(def || 'None')}" ${ro}></div>
          <div class="field"><label for="si-ar-${k}">${label} (Arabic)</label><input class="input" id="si-ar-${k}" data-ar="${k}" dir="rtl" maxlength="160" value="${esc(D.ar[k] || '')}" placeholder="${def ? 'Standard' : 'None'}" ${ro}></div>`).join('')}
        </div>
        </div>
        <div data-si-pane="code"${tab === 'code' ? '' : ' class="hidden"'}>
          <div class="si-code-bar"><span class="tag" id="si-own"></span><span class="tag" title="Scripts in your code are removed, so it can never read the username or password. The sign-in fields are the system's own.">${icon('shield-check')} No scripts</span><span class="tag hidden" id="si-guard" style="color:var(--warning)" title="Your code hides or covers a sign-in field, so the standard page is shown instead.">${icon('triangle-alert')} Fields hidden: standard page shown</span><span class="grow"></span>${o.canEdit ? `<button type="button" class="btn sm" data-code-reset>${icon('rotate-ccw')} Reset code</button>` : ''}</div>
          <textarea class="input fb-code si-code" id="si-html" dir="ltr" spellcheck="false" autocomplete="off" maxlength="100000" aria-label="HTML" ${ro}></textarea>
          <div class="hint">HTML and CSS for the whole sign-in page. The sign-in fields are always the system's own: they go where your code has &lt;div data-form&gt;&lt;/div&gt;, or in place of its login form. Scripts are not run.</div>
        </div>
        <div class="hs-foot"><div class="hs-state"><span class="meta">${saved.updatedAt ? `<span>Last changed by</span> <bdi>${esc(saved.updatedBy)}</bdi> <span>on</span> <bdi dir="ltr">${esc(fmtWhen(saved.updatedAt))}</bdi>` : 'Using the standard design'}</span>
          <span class="dirty">${icon('circle-dot')} Unsaved changes</span></div>
          <div class="hs-acts">${o.canEdit ? `<button class="btn" type="button" id="si-reset">${icon('rotate-ccw')} Use standard design</button><button class="btn" type="button" data-undo>${icon('undo-2')} Discard</button><button class="btn primary" type="button" id="svSignin">${icon('check')} Save</button>` : ''}</div></div>
      </div>
      <div class="card hs-card si-prev"><h3>${icon('eye')} Preview</h3><p class="sub" id="si-prev-sub">Desktop view. On phones only the form is shown.</p>
        <div class="si-frame"><iframe id="si-frame" title="Sign-in page preview" tabindex="-1" src="login.html?preview=1"></iframe></div></div>
    </div>`;

    const frame = $('#si-frame', o.host);
    const send = () => { if (frame.contentWindow) frame.contentWindow.postMessage({ type: 'signin-design', cfg: D }, '*'); };
    const fit = () => { frame.style.transform = `scale(${frame.parentElement.clientWidth / 1366})`; };
    fit(); new ResizeObserver(fit).observe(frame.parentElement);
    const ready = e => {
      if (!frame.isConnected) { window.removeEventListener('message', ready); return; }
      if (e.source !== frame.contentWindow || !e.data) return;
      if (e.data.type === 'signin-ready') send();
      if (e.data.type === 'signin-guard') $('#si-guard', o.host).classList.toggle('hidden', !!e.data.ok);
    };
    window.addEventListener('message', ready);
    const thumbs = () => $$('[data-thumb]', o.host).forEach(t => { const v = image(D[t.dataset.thumb]); t.style.backgroundImage = v ? `url("${v}")` : ''; t.innerHTML = v ? '' : icon('image'); });
    const changed = () => { o.setDirty(); send(); };
    thumbs();

    /* Custom HTML: the box follows the design until it is changed. */
    const code = $('#si-html', o.host), resetCode = $('[data-code-reset]', o.host);
    const codeState = () => {
      $('#si-own', o.host).textContent = D.html ? 'Your code' : 'Follows Design';
      if (resetCode) resetCode.disabled = !D.html;
      $('#si-prev-sub', o.host).textContent = D.html ? 'Desktop view. Your code also decides how phones look.' : 'Desktop view. On phones only the form is shown.';
      if (!D.html) $('#si-guard', o.host).classList.add('hidden');
    };
    const fillCode = () => { code.value = D.html || starter(D); codeState(); };
    fillCode();
    $$('[data-si-tab]', o.host).forEach(b => b.addEventListener('click', () => {
      tab = b.dataset.siTab;
      $$('[data-si-tab]', o.host).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', String(x === b)); });
      $$('[data-si-pane]', o.host).forEach(p => p.classList.toggle('hidden', p.dataset.siPane !== tab));
      if (tab === 'code') fillCode();
    }));
    let typing;
    code.addEventListener('input', () => {
      const v = code.value;
      if (v.trim() && v !== starter(D)) D.html = v; else delete D.html;
      codeState(); o.setDirty(); clearTimeout(typing); typing = setTimeout(send, 400);
    });
    if (resetCode) resetCode.addEventListener('click', () => confirm({ title: 'Reset the code?', tone: 'primary', icon: 'rotate-ccw', body: 'Your code is replaced by the design as it stands, when you save.', confirm: 'Reset', onConfirm: () => { delete D.html; fillCode(); changed(); } }));

    $$('[data-sel]', o.host).forEach(x => x.addEventListener('change', () => { D[x.dataset.sel] = x.value; changed(); }));
    /* Centred and Top banner have nothing beside the form, so no side or panel width to set. */
    const sided = () => $$('[data-sided]', o.host).forEach(f => f.classList.toggle('hidden', ['centre', 'banner'].includes(styleOf(D))));
    sided();
    $$('[data-style]', o.host).forEach(b => b.addEventListener('click', () => {
      D.style = b.dataset.style;
      $$('[data-style]', o.host).forEach(x => x.setAttribute('aria-checked', String(x === b)));
      sided(); changed();
    }));
    const stdBtn = key => $(`[data-std="${key}"]`, o.host);
    $$('[data-col]', o.host).forEach(x => x.addEventListener('input', () => { D[x.dataset.col] = x.value; $(`[data-code="${x.dataset.col}"]`, o.host).textContent = x.value.toUpperCase(); const r = stdBtn(x.dataset.col); if (r) r.classList.remove('hidden'); changed(); }));
    $$('[data-std]', o.host).forEach(b => b.addEventListener('click', () => { const key = b.dataset.std, input = $(`[data-col="${key}"]`, o.host); delete D[key]; input.value = std(key); $(`[data-code="${key}"]`, o.host).textContent = std(key).toUpperCase(); b.classList.add('hidden'); changed(); }));
    $$('[data-en], [data-ar]', o.host).forEach(x => x.addEventListener('input', () => { const lang = x.dataset.en ? 'en' : 'ar'; D[lang][x.dataset[lang]] = x.value; changed(); }));
    $$('[data-file]', o.host).forEach(x => x.addEventListener('change', () => {
      const f = x.files[0], key = x.dataset.file, err = $(`[data-err="si-${key}"]`, o.host); if (!f) return;
      const bad = m => { err.textContent = m; err.classList.remove('hidden'); };
      err.classList.add('hidden');
      if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(f.type) || (key === 'photo' && f.type === 'image/svg+xml')) return bad(key === 'logo' ? 'Choose a PNG, JPG, SVG or WebP image.' : 'Choose a PNG, JPG or WebP image.');
      if (f.size > (f.type === 'image/svg+xml' ? 300 * 1024 : 8 * 1024 * 1024)) return bad('The file is too large. Use a smaller image.');
      /* A PNG or WebP photo keeps its see-through parts; a JPG stays a JPG (smaller to store). */
      shrink(f, key === 'photo' ? 1600 : 600, key !== 'photo' ? 'image/png' : f.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp', url => {
        if (!url) return bad('This image could not be read.');
        D[key] = url;
        if (key === 'photo') { D.left = 'photo'; const sel = $('#si-left', o.host); sel.value = 'photo'; sel.dispatchEvent(new Event('input', { bubbles: true })); }
        thumbs(); changed();
      });
      x.value = '';
    }));
    $$('[data-clear]', o.host).forEach(b => b.addEventListener('click', () => { if (!D[b.dataset.clear]) return; delete D[b.dataset.clear]; thumbs(); changed(); }));

    if (!o.canEdit) return;
    $('[data-undo]', o.host).addEventListener('click', () => { o.setDirty(false); o.redraw(); toast('Changes discarded'); });
    const store = (next, note, msg) => {
      const before = app.signIn;
      if (next) app.signIn = next; else delete app.signIn;
      try { save(); } catch (e) { app.signIn = before; toast('The browser storage is full. Use a smaller photo.', 'err'); return; }
      audit('Sign-in page changed', 'App settings', { id: 'signin', label: 'Sign-in page' }, [['Design', before ? 'Own design' : 'Standard', note]]);
      o.setDirty(false); o.redraw(); toast(msg);
    };
    $('#svSignin', o.host).addEventListener('click', () => {
      ['en', 'ar'].forEach(l => Object.keys(D[l]).forEach(k => { D[l][k] = D[l][k].trim(); if (!D[l][k]) delete D[l][k]; }));
      if (D.left === 'photo' && !image(D.photo)) { const err = $('[data-err="si-photo"]', o.host); err.textContent = 'Upload a photo, or choose something else beside the form.'; err.classList.remove('hidden'); return; }
      store(Object.assign({}, D, { updatedBy: me().displayName, updatedAt: nowStamp() }), 'Own design', 'Sign-in page saved');
    });
    $('#si-reset', o.host).addEventListener('click', () => confirm({ title: 'Use the standard sign-in page?', tone: 'primary', icon: 'rotate-ccw', body: 'Your layout, colours, photo, logo and text on the sign-in page are removed.', confirm: 'Use standard', onConfirm: () => store(null, 'Standard', 'Standard sign-in page restored') }));
  }

  window.SigninDesign = { panel, apply, editor, text, image, shade };
})();
