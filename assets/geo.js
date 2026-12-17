/* Tibbi Orbit - addresses: Country > State > City, and the postal code (PIN) look-up.
 * The six Gulf countries use the built-in list below, so they work offline. Other countries load
 * their states and cities from the free countriesnow.space service and keep them in this browser.
 * A postal code fills the state and the city: India through api.postalpincode.in, other countries
 * through api.zippopotam.us. When a service cannot be reached, staff choose or type the values.
 * States and cities added with "+ Add" are kept in the shared data (db.geoCustom) for every user. */
(function () {
  'use strict';
  /* Built-in: country > state (region) > cities. */
  const GCC = {
    Kuwait: { 'Capital': ['Kuwait City', 'Sharq', 'Dasman', 'Shuwaikh', 'Kaifan', 'Shamiya', 'Qadsiya', 'Surra'], 'Hawalli': ['Hawalli', 'Salmiya', 'Jabriya', 'Rumaithiya', 'Mishref', 'Bayan', 'Salwa'], 'Farwaniya': ['Farwaniya', 'Khaitan', 'Jleeb Al-Shuyoukh', 'Ardiya', 'Abdullah Al-Mubarak', 'Rabia'], 'Mubarak Al-Kabeer': ['Mubarak Al-Kabeer', 'Sabah Al-Salem', 'Qurain', 'Adan', 'Messila', 'Abu Fatira'], 'Ahmadi': ['Ahmadi', 'Fahaheel', 'Mangaf', 'Abu Halifa', 'Fintas', 'Sabahiya', 'Wafra'], 'Jahra': ['Jahra', 'Saad Al-Abdullah', 'Sulaibiya', 'Qasr', 'Naeem', 'Abdali'] },
    'Saudi Arabia': { 'Riyadh': ['Riyadh', 'Al Kharj', 'Ad Diriyah', 'Al Majmaah'], 'Makkah': ['Makkah', 'Jeddah', 'Taif'], 'Madinah': ['Madinah', 'Yanbu'], 'Eastern Province': ['Dammam', 'Khobar', 'Dhahran', 'Jubail', 'Al Ahsa', 'Hafar Al-Batin'], 'Qassim': ['Buraidah', 'Unaizah'], 'Asir': ['Abha', 'Khamis Mushait'], 'Tabuk': ['Tabuk'], 'Hail': ['Hail'], 'Jazan': ['Jazan'], 'Najran': ['Najran'], 'Al Bahah': ['Al Bahah'], 'Al Jouf': ['Sakaka'], 'Northern Borders': ['Arar'] },
    'United Arab Emirates': { 'Abu Dhabi': ['Abu Dhabi', 'Al Ain', 'Al Dhafra'], 'Dubai': ['Dubai'], 'Sharjah': ['Sharjah', 'Khor Fakkan', 'Kalba'], 'Ajman': ['Ajman'], 'Umm Al Quwain': ['Umm Al Quwain'], 'Ras Al Khaimah': ['Ras Al Khaimah'], 'Fujairah': ['Fujairah'] },
    Qatar: { 'Doha': ['Doha', 'West Bay', 'Al Sadd'], 'Al Rayyan': ['Al Rayyan', 'Education City', 'Muaither'], 'Al Wakrah': ['Al Wakrah', 'Mesaieed'], 'Al Khor': ['Al Khor', 'Ras Laffan'], 'Umm Salal': ['Umm Salal'], 'Al Daayen': ['Lusail', 'Al Daayen'], 'Al Shamal': ['Madinat Al Shamal'], 'Al Shahaniya': ['Al Shahaniya'] },
    Bahrain: { 'Capital': ['Manama', 'Juffair', 'Seef'], 'Muharraq': ['Muharraq', 'Amwaj', 'Busaiteen'], 'Northern': ['Budaiya', 'Hamad Town', 'Saar'], 'Southern': ['Riffa', 'Isa Town', 'Awali', 'Zallaq'] },
    Oman: { 'Muscat': ['Muscat', 'Muttrah', 'Seeb', 'Bawshar', 'Amerat', 'Qurayyat'], 'Dhofar': ['Salalah'], 'Musandam': ['Khasab'], 'Al Batinah North': ['Sohar', 'Shinas'], 'Al Batinah South': ['Rustaq', 'Barka'], 'Ad Dakhiliyah': ['Nizwa', 'Bahla'], 'Ash Sharqiyah North': ['Ibra'], 'Ash Sharqiyah South': ['Sur'], 'Ad Dhahirah': ['Ibri'], 'Al Buraimi': ['Buraimi'], 'Al Wusta': ['Haima'] },
  };
  /* Postal code format by country; null = the country does not use postal codes. */
  const POSTAL = { Kuwait: [/^\d{5}$/, '5 digits, for example 13001'], 'Saudi Arabia': [/^\d{5}(-\d{4})?$/, '5 digits, for example 12211'], Bahrain: [/^\d{3,4}$/, '3 or 4 digits, for example 317'], Oman: [/^\d{3}$/, '3 digits, for example 112'], 'United Arab Emirates': null, Qatar: null, India: [/^\d{6}$/, '6 digits, for example 380015'] };

  const CKEY = 'orbit.geo.cache.v1';
  let cache = {};
  try { cache = JSON.parse(localStorage.getItem(CKEY) || '{}') || {}; } catch (e) { cache = {}; }
  cache.states = cache.states || {}; cache.cities = cache.cities || {}; cache.pins = cache.pins || {};
  const keep = () => { try { localStorage.setItem(CKEY, JSON.stringify(cache)); } catch (e) { /* storage full: the lists load again next time */ } };
  const db = () => (window.UI && UI.db) || {};
  const custom = () => { const d = db(); d.geoCustom = d.geoCustom || {}; return d.geoCustom; };
  const uniq = list => { const seen = new Set(); return list.filter(x => { const k = String(x).trim().toLowerCase(); if (!k || seen.has(k)) return false; seen.add(k); return true; }); };
  const sortAZ = list => list.slice().sort((a, b) => String(a).localeCompare(String(b)));
  const isoOf = country => { const c = ((window.Combo && Combo.countries) || []).find(x => x.n === country); return c ? c.iso : ''; };

  /* Listeners are told when a list finishes loading, so the open form can show it. */
  const subs = new Set();
  const tell = what => subs.forEach(fn => { try { fn(what); } catch (e) { /* ignore */ } });
  const busy = {}, failed = {};
  const API = 'https://countriesnow.space/api/v0.1/countries/';
  /* One request per list. "Not found" is kept as an empty list; a network error is not retried in this page. */
  function load(key, url, pick, store) {
    if (busy[key] || failed[key] || !navigator.onLine) return false;
    busy[key] = true;
    fetch(url).then(r => r.status === 404 ? { error: true } : r.ok ? r.json() : Promise.reject(r.status)).then(j => { store(j && !j.error ? pick(j) : []); })
      .catch(() => { failed[key] = true; })
      .finally(() => { busy[key] = false; keep(); tell(key); });
    return true;
  }

  /* States of a country: an array, or null while it is loading (or when no list exists). */
  function states(country) {
    if (!country) return [];
    const own = (custom()[country] || {}).states || [];
    let base = GCC[country] ? Object.keys(GCC[country]) : cache.states[country];
    if (base === undefined) {
      load('s:' + country, API + 'states/q?country=' + encodeURIComponent(country), j => ((j.data || {}).states || []).map(s => s.name),
        list => { cache.states[country] = list; });
      base = busy['s:' + country] ? null : [];
    }
    if (base === null && !own.length) return null;
    return sortAZ(uniq((base || []).concat(own)));
  }
  function cities(country, state) {
    if (!country || !state) return [];
    const own = (((custom()[country] || {}).cities) || {})[state] || [];
    const k = country + '|' + state;
    let base = GCC[country] ? (GCC[country][state] || []) : cache.cities[k];
    /* Ask the service only for a state it listed itself: a state added here (or a list not loaded) would come back "not found". */
    if (base === undefined && !(cache.states[country] || []).includes(state)) base = [];
    if (base === undefined) {
      load('c:' + k, API + 'state/cities/q?country=' + encodeURIComponent(country) + '&state=' + encodeURIComponent(state), j => Array.isArray(j.data) ? j.data : [],
        list => { cache.cities[k] = list; });
      base = busy['c:' + k] ? null : [];
    }
    if (base === null && !own.length) return null;
    return sortAZ(uniq((base || []).concat(own)));
  }
  const loading = (country, state) => !!(busy['s:' + country] || (state && busy['c:' + country + '|' + state]));

  function addState(country, name) {
    name = String(name || '').trim(); if (!country || !name) return '';
    const have = (states(country) || []).find(x => x.toLowerCase() === name.toLowerCase()); if (have) return have;
    const c = custom()[country] = custom()[country] || {}; (c.states = c.states || []).push(name);
    window.UI && UI.save(); return name;
  }
  function addCity(country, state, name) {
    name = String(name || '').trim(); if (!country || !state || !name) return '';
    const have = (cities(country, state) || []).find(x => x.toLowerCase() === name.toLowerCase()); if (have) return have;
    const c = custom()[country] = custom()[country] || {}; c.cities = c.cities || {}; (c.cities[state] = c.cities[state] || []).push(name);
    window.UI && UI.save(); return name;
  }

  /* Postal code -> { state, city, areas[] }, or null when it is not found. Results are kept in this browser. */
  function lookup(country, code) {
    code = String(code || '').trim().toUpperCase();
    const iso = isoOf(country), key = iso + ':' + code;
    if (!iso || code.length < 3) return Promise.resolve(null);
    if (cache.pins[key] !== undefined) return Promise.resolve(cache.pins[key]);
    const done = v => { cache.pins[key] = v; keep(); return v; };
    if (iso === 'IN') {
      if (!/^\d{6}$/.test(code)) return Promise.resolve(null);
      return fetch('https://api.postalpincode.in/pincode/' + code).then(r => r.json()).then(j => {
        const po = (((j || [])[0] || {}).PostOffice) || [];
        if (!po.length) return done(null);
        return done({ state: po[0].State, city: po[0].District, areas: uniq(po.map(p => p.Name)) });
      }).catch(() => null);
    }
    return fetch('https://api.zippopotam.us/' + iso.toLowerCase() + '/' + encodeURIComponent(code)).then(r => r.status === 404 ? {} : r.ok ? r.json() : Promise.reject(r.status)).then(j => {
      const pl = (j && j.places) || [];
      if (!pl.length) return done(null);
      return done({ state: pl[0].state || '', city: pl[0]['place name'] || '', areas: uniq(pl.map(p => p['place name'])) });
    }).catch(() => null);
  }
  /* Make sure a looked-up state or city is in the list (names from the postal services may differ). */
  function ensure(country, state, city) {
    let st = state, ci = city;
    const sl = states(country);
    /* While a list is still loading (null) the name is used as it is; it is added to the shared list only when the list does not have it. */
    if (st) { const m = (sl || []).find(x => x.toLowerCase() === st.toLowerCase()) || (sl || []).find(x => x.toLowerCase().startsWith(st.toLowerCase()) || st.toLowerCase().startsWith(x.toLowerCase())); st = m || (sl === null ? st : addState(country, st)); }
    if (st && ci) { const cl = cities(country, st); const m = (cl || []).find(x => x.toLowerCase() === ci.toLowerCase()); ci = m || (cl === null ? ci : addCity(country, st, ci)); }
    return { state: st, city: ci };
  }
  function pinRule(country) { return POSTAL[country]; }

  /* "+ Add" in the State and City dropdowns (see UI.addOption). */
  function register() {
    if (!window.UI || !UI.addKinds) return;
    UI.addKinds['geo-state'] = (sel, text) => addState(sel.dataset.country, text);
    UI.addKinds['geo-city'] = (sel, text) => addCity(sel.dataset.country, sel.dataset.state, text);
    /* States and cities added with "+ Add" can be taken out again (addresses already saved keep their text). */
    const lc = x => String(x || '').trim().toLowerCase();
    UI.addKinds['geo-state'].removable = (v, arg, sel) => ((((custom()[sel.dataset.country] || {}).states) || []).some(x => lc(x) === lc(v)));
    UI.addKinds['geo-state'].remove = (v, arg, sel) => { const c = custom()[sel.dataset.country]; if (!c || !c.states) return false; c.states = c.states.filter(x => lc(x) !== lc(v)); UI.save(); return true; };
    UI.addKinds['geo-city'].removable = (v, arg, sel) => (((((custom()[sel.dataset.country] || {}).cities) || {})[sel.dataset.state]) || []).some(x => lc(x) === lc(v));
    UI.addKinds['geo-city'].remove = (v, arg, sel) => { const c = custom()[sel.dataset.country]; const l = c && c.cities && c.cities[sel.dataset.state]; if (!l) return false; c.cities[sel.dataset.state] = l.filter(x => lc(x) !== lc(v)); UI.save(); return true; };
  }
  register();

  /* ---------- form helper: Country > State > City and Postal code with look-up ----------
   * Geo.fields({ ids: { country, state, city, postal }, addr, req: { country, state, city } , countryLocked })
   * returns the four .field blocks; Geo.bind(root, ids) wires them. The selects keep their ids and plain values,
   * so the page reads them as before. */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = n => (window.UI && UI.icon ? UI.icon(n) : '');
  function optsHtml(list, cur, ph) {
    const l = (list || []).slice(); if (cur && !l.some(x => x === cur)) l.unshift(cur);
    return `<option value="">${esc(ph)}</option>` + l.map(x => `<option value="${esc(x)}"${x === cur ? ' selected' : ''}>${esc(x)}</option>`).join('');
  }
  function statePh(country, list) { return !country ? 'Choose the country first' : list === null ? (navigator.onLine ? 'Loading states…' : 'Type to add a state') : list.length ? 'Select state' : 'Type to add a state'; }
  function cityPh(country, state, list) { return !state ? 'Choose the state first' : list === null ? (navigator.onLine ? 'Loading cities…' : 'Type to add a city') : list.length ? 'Select city' : 'Type to add a city'; }
  function fields(o) {
    const a = o.addr || {}, id = o.ids, rq = o.req || {}, r = k => rq[k] ? `<span class="req"${typeof rq[k] === 'string' ? ` data-rq="${esc(rq[k])}"` : ''}>${typeof rq[k] === 'string' ? '' : '*'}</span>` : '';
    const countries = ((window.Combo && Combo.countries) || []).map(c => c.n);
    if (a.country && !countries.includes(a.country)) countries.push(a.country);
    const sl = a.country ? states(a.country) : [], cl = a.country && a.region ? cities(a.country, a.region) : [];
    const pc = POSTAL[a.country];
    const err = k => `<div class="err hidden" data-err="${id[k]}"></div>`;
    return `<div class="field"><label for="${id.country}">Country${r('country')}</label><select class="input" id="${id.country}" data-country data-geo="country"><option value="">Select country</option>${countries.map(x => `<option${x === a.country ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>${err('country')}</div>
      <div class="field"><label for="${id.postal}">${a.country === 'India' ? 'PIN code' : 'Postal code'}</label><input class="input" id="${id.postal}" data-geo="postal" value="${esc(a.postal || '')}" maxlength="12" autocomplete="off" inputmode="${pc ? 'numeric' : 'text'}" placeholder="${esc(pc ? pc[1].replace(/^.*for example /, '') : pc === null ? 'Not used in this country' : 'Enter postal code')}">
        <div class="geo-st" data-geo-st>${ic('wand-sparkles')}<span>Fills the state and city.</span></div>${err('postal')}</div>
      <div class="field"><label for="${id.state}">State / Region${r('state')}</label><select class="input" id="${id.state}" data-geo="state" data-addable="geo-state" data-add-label="state" data-country="${esc(a.country || '')}" ${a.country ? '' : 'disabled'}>${optsHtml(sl, a.region, statePh(a.country, sl))}</select>${err('state')}</div>
      <div class="field"><label for="${id.city}">City${r('city')}</label><select class="input" id="${id.city}" data-geo="city" data-addable="geo-city" data-add-label="city" data-country="${esc(a.country || '')}" data-state="${esc(a.region || '')}" ${a.region ? '' : 'disabled'}>${optsHtml(cl, a.city, cityPh(a.country, a.region, cl))}</select>${err('city')}</div>`;
  }
  function bind(root, ids, o) {
    o = o || {};
    const $ = id => root.querySelector('#' + CSS.escape(id));
    const C = $(ids.country), S = $(ids.state), T = $(ids.city), P = $(ids.postal); if (!C || !S || !T) return;
    const st = P && P.parentElement.querySelector('[data-geo-st]');
    const say = (html, cls) => { if (!st) return; st.className = 'geo-st' + (cls ? ' ' + cls : ''); st.innerHTML = html; };
    const fire = el => { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
    function fillStates(keep) {
      const c = C.value, cur = keep ? S.value : ''; const l = states(c);
      S.dataset.country = c; T.dataset.country = c;
      S.innerHTML = optsHtml(l, cur, statePh(c, l)); S.disabled = !c;   // a chosen value stays, even when the list does not have it
      if (P) { const pc = POSTAL[c]; P.placeholder = pc ? pc[1].replace(/^.*for example /, '') : pc === null ? 'Not used in this country' : 'Enter postal code'; P.inputMode = pc ? 'numeric' : 'text';
        const lab = root.querySelector(`label[for="${CSS.escape(ids.postal)}"]`); if (lab && lab.firstChild) lab.firstChild.nodeValue = c === 'India' ? 'PIN code' : 'Postal code'; }
    }
    function fillCities(keep) {
      const c = C.value, s = S.value, cur = keep ? T.value : ''; const l = s ? cities(c, s) : [];
      T.dataset.country = c; T.dataset.state = s;
      T.innerHTML = optsHtml(l, cur, cityPh(c, s, l)); T.disabled = !s;
    }
    C.addEventListener('change', () => { fillStates(false); fillCities(false); if (P && P.value) lookupNow(); o.onChange && o.onChange(); });
    S.addEventListener('change', () => { fillCities(T.dataset.state === S.value); o.onChange && o.onChange(); });
    T.addEventListener('change', () => { o.onChange && o.onChange(); });
    /* When a list finishes loading, show it and keep what is chosen. */
    const onLoad = () => { if (!root.isConnected) { subs.delete(onLoad); return; } fillStates(true); fillCities(true); };
    subs.add(onLoad);
    let tmr = 0, seq = 0;
    function lookupNow() {
      const c = C.value, code = P.value.trim(); clearTimeout(tmr);
      if (!code) { say(`${ic('wand-sparkles')}<span>Fills the state and city.</span>`); return; }
      if (!c) { say(`${ic('info')}<span>Choose the country first.</span>`, 'warn'); return; }
      const pc = POSTAL[c]; if (pc && !pc[0].test(code)) { say(`${ic('info')}<span>Use ${esc(pc[1])}.</span>`); return; }
      const my = ++seq;
      say(`<i class="geo-load" aria-hidden="true"></i><span>Looking up ${esc(code)}…</span>`);
      lookup(c, code).then(r => {
        if (my !== seq || !root.isConnected) return;
        if (!r) { say(`${ic('circle-help')}<span>${navigator.onLine ? 'Not found. Choose the state and city.' : 'Offline. Choose the state and city.'}</span>`, 'warn'); return; }
        const m = ensure(c, r.state, r.city);
        const put = (sel, v) => { if (!v) return; if (!Array.from(sel.options).some(o => o.value === v)) { const o = document.createElement('option'); o.value = v; o.textContent = v; sel.appendChild(o); } sel.value = v; };
        fillStates(false); put(S, m.state); fire(S);
        fillCities(false); put(T, m.city); fire(T);
        say(`${ic('circle-check')}<span>${esc([m.city, m.state].filter(Boolean).join(', '))}${r.areas && r.areas.length > 1 ? ` · ${r.areas.length} areas, for example ${esc(r.areas.slice(0, 2).join(', '))}` : r.areas && r.areas[0] && r.areas[0] !== m.city ? ' · ' + esc(r.areas[0]) : ''}</span>`, 'ok');
        o.onChange && o.onChange();
      });
    }
    if (P) { P.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(lookupNow, 450); }); P.addEventListener('change', lookupNow); }
    return { refresh: () => { fillStates(true); fillCities(true); }, lookup: lookupNow };
  }

  window.Geo = { fields, bind, GCC, POSTAL, states, cities, loading, addState, addCity, lookup, ensure, pinRule, isoOf, onLoad: fn => subs.add(fn), offLoad: fn => subs.delete(fn), register };
})();
