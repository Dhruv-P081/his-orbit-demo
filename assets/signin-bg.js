/* Sign-in background: ribbons of silk in the brand colours that slowly fold and turn behind the form (login and workspace screens).
 * Same artwork as the supplied login design: two wide silk bands (aqua, blue, teal, navy, with light folds), soft aqua/blue glows
 * in the corners, and a gentle lean towards the mouse. The ribbons sit behind the form card, so text and fields are never covered.
 * It is skipped when the design takes over the whole page (custom HTML, full-bleed, banner, centred card) and in the Settings
 * preview, it stands still (one frame) when the system asks for reduced motion, and it stops while the tab is hidden. */
(function () {
  'use strict';
  const page = document.querySelector('.to-page'), host = document.querySelector('.to-auth');
  if (!page || !host || /[?&]preview=1/.test(location.search)) return;
  const SKIP = /\bsi-(custom-page|custom|s-full|s-banner|center)\b/;
  let cv = null, ctx = null, raf = 0, W = 0, H = 0, dpr = 1, t0 = 0, lean = 0, mouse = null;
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  const _cc = {}; let _ct = 0; const css = n => { const now = performance.now(); if (now - _ct > 400) { for (const k in _cc) delete _cc[k]; _ct = now; } return n in _cc ? _cc[n] : (_cc[n] = (getComputedStyle(page).getPropertyValue(n) || '').trim()); };
  const rgbOf = (c, d) => { const m = /^#([0-9a-f]{6})$/i.exec(c || ''); if (!m) return d; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const mixc = (A, B, k) => A.map((v, i) => v + (B[i] - v) * k);

  function size() {
    const r = host.getBoundingClientRect(); dpr = 1;
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px';
  }

  function glow(x, y, r, rgb, a) {
    const k = ctx.createRadialGradient(x, y, 0, x, y, r);
    k.addColorStop(0, `rgba(${rgb},${a})`); k.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = k; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }

  function frame(now) {
    const t = still ? 5.2 : (now - t0) / 1000, w = W, h = H;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h); ctx.lineCap = ctx.lineJoin = 'round';
    const mx = mouse ? Math.max(-1, Math.min(1, (mouse.x / w - .5) * 2)) : 0; lean += (mx - lean) * .03;
    const AQ = rgbOf(css('--lg-aqua'), [98, 198, 202]), BL = [52, 110, 186], TE = [51, 129, 127], NV = rgbOf(css('--lg-navy'), [31, 53, 102]);
    glow(w * .02, h * .95, w * .75, AQ.join(','), .34);
    glow(w * 1, h * .06, w * .7, BL.join(','), .2);
    glow(w * .95, h * 1, w * .5, AQ.join(','), .16);

    const L = Math.hypot(w, h) * 1.16, steps = 44;
    const silk = o => {
      ctx.save(); ctx.translate(w * o.x, h * o.y); ctx.rotate(o.rot + lean * .03);
      const X = [], C = [], F = [];
      for (let i = 0; i <= steps; i++) {
        const u = i / steps; X.push((u - .5) * L);
        C.push(Math.sin(u * 4.2 + t * .21 + o.ph) * h * .105 + Math.sin(u * 8.1 - t * .16 + o.ph * 2) * h * .03);
        F.push(u * o.twist + t * .17 + o.ph + Math.sin(u * 5 + t * .13) * .55);
      }
      const Y = (i, v) => C[i] + (Math.cos(F[i]) * v + Math.sin(F[i] * .8 + v * 1.7) * .3) * o.wide * (.72 + .28 * Math.sin(X[i] / L * 5 + o.ph));
      const n = o.n;
      for (let k = 0; k < n; k++) {
        const v = k / n * 2 - 1, v2 = (k + 1.05) / n * 2 - 1, grad = ctx.createLinearGradient(-L / 2, 0, L / 2, 0);
        for (let q = 0; q <= 11; q++) {
          const i = Math.round(q / 11 * steps), lit = .5 + .5 * Math.sin(F[i] * 1.5 + v * 2.3), along = q / 11;
          const base = mixc(mixc(AQ, BL, Math.min(1, Math.max(0, along * 1.25 - .1 + v * .22))), lit < .35 ? (along > .55 ? NV : TE) : [242, 247, 248], lit < .35 ? (.35 - lit) * 1.1 : Math.pow(lit, 3) * .62);
          grad.addColorStop(along, `rgba(${base.map(Math.round).join(',')},${o.a * (.62 + .38 * (1 - Math.abs(v)))})`);
        }
        ctx.fillStyle = grad; ctx.beginPath(); ctx.moveTo(X[0], Y(0, v));
        for (let i = 1; i <= steps; i++) ctx.lineTo(X[i], Y(i, v));
        for (let i = steps; i >= 0; i--) ctx.lineTo(X[i], Y(i, v2));
        ctx.fill();
        if (k % 3 === 0) { ctx.lineWidth = .7; ctx.strokeStyle = `rgba(255,255,255,${o.line})`; ctx.beginPath(); for (let i = 0; i <= steps; i++) ctx.lineTo(X[i], Y(i, v)); ctx.stroke(); }
      }
      ctx.restore();
    };
    silk({ x: .55, y: .36, rot: -.62, ph: 2.1, twist: 5.2, wide: h * .17, n: 60, a: .3, line: .25 });
    silk({ x: .5, y: .66, rot: -.5, ph: .4, twist: 6.4, wide: h * .2, n: 84, a: .8, line: .32 });
    if (!still && !document.hidden) raf = requestAnimationFrame(frame); else raf = 0;
  }

  function start() { if (raf || still) return; raf = requestAnimationFrame(frame); }

  function init() {
    if (cv || SKIP.test(page.className)) return;
    cv = document.createElement('canvas'); cv.className = 'to-bg'; cv.setAttribute('aria-hidden', 'true'); ctx = cv.getContext('2d'); if (!ctx) return;
    host.insertBefore(cv, host.firstChild); size(); t0 = performance.now();
    if (still) frame(t0); else start();
    window.addEventListener('resize', () => { size(); if (still) frame(performance.now()); });
    window.addEventListener('pointermove', e => { const b = host.getBoundingClientRect(); mouse = { x: e.clientX - b.left, y: e.clientY - b.top }; });
    document.addEventListener('pointerleave', () => { mouse = null; });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
    if (window.ResizeObserver) new ResizeObserver(() => { const r = host.getBoundingClientRect(); if (Math.round(r.width) !== W || Math.round(r.height) !== H) { size(); if (still) frame(performance.now()); } }).observe(host);
  }
  /* The design (layout style, colours) is applied just after load: start once it has settled, and stop if it becomes a full-page style. */
  if (document.readyState === 'complete') setTimeout(init, 60); else window.addEventListener('load', () => setTimeout(init, 60));
  new MutationObserver(() => { if (SKIP.test(page.className) && cv) { cancelAnimationFrame(raf); raf = 0; cv.remove(); cv = null; } else if (!cv && !SKIP.test(page.className) && document.readyState === 'complete') init(); }).observe(page, { attributes: true, attributeFilter: ['class'] });
})();

/* Sign-in side panel: the department orbit drawn as in the supplied design (replaces the old drawing; same labels).
 * A dotted ring with a travelling comet, six departments on it that light up as the comet passes, two tilted orbits (one passing
 * in front of the core, one behind) with fading trails, and a breathing core. Skipped when the panel shows the user's own photo or
 * the page style has no side panel; one still frame under reduced motion; stops while the tab is hidden. */
(function () {
  'use strict';
  const page = document.querySelector('.to-page'), brand = page && page.querySelector('.to-brand'), orbit = brand && brand.querySelector('.to-orbit');
  if (!orbit || /[?&]preview=1/.test(location.search)) return;
  const SKIP = /\bsi-(custom-page|custom|s-full|center|photo)\b/;
  const TAU = Math.PI * 2;
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ICONS = [
    'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6',
    'M10 2v7.500L4.200 19.500A1.700 1.700 0 0 0 5.700 22h12.600a1.700 1.700 0 0 0 1.500-2.500L14 9.500V2M8.500 2h7M7 16h10',
    'M10.500 20.500l10-10a4.950 4.950 0 1 0-7-7l-10 10a4.950 4.950 0 1 0 7 7zM8.500 8.500l7 7',
    'M5 2v20l2.500-1.500L10 22l2-1.500 2 1.500 2.500-1.500L19 22V2l-2.500 1.500L14 2l-2 1.500L10 2 7.500 3.500zM9 8h6M9 12h6M9 16h4',
    'M3 5v14M3 16h18M21 19V9H3v7M7 9v7',
    'M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M9 12h6'
  ].map(d => new Path2D(d));
  let cv = null, g = null, raf = 0, t0 = 0, W = 0, H = 0, dpr = 1, labels = [];
  const _cc = {}; let _ct = 0; const css = n => { const now = performance.now(); if (now - _ct > 400) { for (const k in _cc) delete _cc[k]; _ct = now; } return n in _cc ? _cc[n] : (_cc[n] = (getComputedStyle(page).getPropertyValue(n) || '').trim()); };

  function readLabels() {
    const t = Array.from(orbit.querySelectorAll('.to-node text')).map(x => (x.textContent || '').trim());
    labels = t.length >= 6 ? t.slice(0, 6) : ['EMR', 'Laboratory', 'Pharmacy', 'Billing', 'Wards', 'Radiology'];
  }
  function size() {
    const r = brand.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  }
  function glow(x, y, r, rgb, a) {
    const k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, `rgba(${rgb},${a})`); k.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = k; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  function icon(p, x, y, s, color, lw) {
    g.save(); g.translate(x, y); g.scale(s / 24, s / 24); g.translate(-12, -12); g.strokeStyle = color; g.lineWidth = lw * 24 / s; g.stroke(p); g.restore();
  }

  function frame(now) {
    const t = still ? 5.2 : (now - t0) / 1000, w = W, h = H;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round';
    const top = w < 460 ? 270 : 215, R = Math.max(100, Math.min(w * .27, (h - top - 190) / 2)), cx = w / 2, cy = (top + h) / 2 - 24, core = R * .27, breath = .5 + .5 * Math.sin(t * 1.05);
    const ui = css('--lg-ui') || 'Inter, sans-serif', navy = css('--lg-navy') || '#1F3566', panel = css('--lg-panel') || '#16264A';
    glow(cx, cy, R * 2.1, '51,129,127', .24 + breath * .06);
    glow(cx, cy, R * .95, '98,198,202', .13 + breath * .09);
    const comet = (t / 14 * TAU) % TAU - Math.PI / 2;
    g.setLineDash([1.5, 7]); g.lineWidth = 1.5; g.strokeStyle = 'rgba(98,198,202,.38)'; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke(); g.setLineDash([]);
    g.lineCap = 'butt';
    for (let i = 0; i < 60; i++) { const q = 1 - i / 60; g.lineWidth = .6 + q * 1.5; g.strokeStyle = `rgba(98,198,202,${.75 * q * q})`; g.beginPath(); g.arc(cx, cy, R, comet - (i + 1.15) * .017, comet - i * .017); g.stroke(); }
    const hx = cx + Math.cos(comet) * R, hy = cy + Math.sin(comet) * R;
    glow(hx, hy, 13, '98,198,202', .8); g.fillStyle = '#F2F7F8'; g.beginPath(); g.arc(hx, hy, 2.4, 0, 7); g.fill();
    for (let i = 0; i < 2; i++) { const q = (t / 5 + i / 2) % 1; g.lineWidth = 1; g.strokeStyle = `rgba(98,198,202,${.32 * Math.pow(1 - q, 1.6) * Math.min(1, q * 6)})`; g.beginPath(); g.arc(cx, cy, core + q * (R * .72 - core), 0, 7); g.stroke(); }
    const rx = R * .7, ry = R * .28;
    const at = (tilt, a) => { const x = Math.cos(a) * rx, y = Math.sin(a) * ry; return [cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)]; };
    const orbits = [[.56, .72, .4, '52,110,186', '98,198,202'], [-.56, -.6, 2.6, '82,150,149', '242,247,248']];
    const layer = front => orbits.forEach(([tilt, sp, ph, line, tip]) => {
      const a0 = front ? 0 : Math.PI;
      g.lineWidth = 1.4; g.strokeStyle = `rgba(${line},${front ? .95 : .6})`; g.beginPath(); g.ellipse(cx, cy, rx, ry, tilt, a0, a0 + Math.PI); g.stroke();
      const head = t * sp + ph, dir = Math.sign(sp);
      for (let i = 0; i < 44; i++) {
        const a = head - dir * i * .026; if ((Math.sin(a) >= 0) !== front) continue;
        const q = 1 - i / 44, A = at(tilt, a), B = at(tilt, a - dir * .03);
        g.lineWidth = .8 + q * 2; g.strokeStyle = `rgba(${tip},${.85 * q * q})`; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.stroke();
      }
      if ((Math.sin(head) >= 0) === front) { const P = at(tilt, head); glow(P[0], P[1], 13, '98,198,202', .75); g.fillStyle = `rgb(${tip})`; g.beginPath(); g.arc(P[0], P[1], 3.6, 0, 7); g.fill(); }
    });
    layer(false);
    const cr = core * (1 + breath * .025);
    g.fillStyle = panel; g.beginPath(); g.arc(cx, cy, cr, 0, 7); g.fill();
    const ball = g.createLinearGradient(cx - cr * .4, cy - cr, cx + cr * .4, cy + cr);
    ball.addColorStop(0, 'rgba(98,198,202,.86)'); ball.addColorStop(.5, 'rgba(82,150,149,.9)'); ball.addColorStop(1, 'rgba(52,110,186,.85)');
    g.fillStyle = ball; g.fill();
    g.fillStyle = 'rgba(242,247,248,.2)'; g.beginPath(); g.ellipse(cx - cr * .3, cy - cr * .5, cr * .45, cr * .18, 0, 0, 7); g.fill();
    g.lineCap = 'round'; g.strokeStyle = '#F2F7F8'; g.lineWidth = cr * .12; g.beginPath(); g.moveTo(cx, cy - cr * .4); g.lineTo(cx, cy + cr * .4); g.moveTo(cx - cr * .4, cy); g.lineTo(cx + cr * .4, cy); g.stroke();
    layer(true); g.lineCap = 'round';
    g.textAlign = 'center'; g.textBaseline = 'top'; g.font = `500 15px ${ui}`;
    labels.forEach((lb, i) => {
      const a = -Math.PI / 2 + i * TAU / 6, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R, r = Math.max(21, R * .14);
      const past = ((comet - a) % TAU + TAU) % TAU, on = past < 1.1 ? Math.pow(1 - past / 1.1, 1.4) : past > TAU - .22 ? (past - TAU + .22) / .22 : 0;
      if (on > .01) glow(x, y, r * 2, '98,198,202', .42 * on);
      g.fillStyle = navy; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.fillStyle = `rgba(51,129,127,${.12 + on * .7})`; g.fill();
      g.lineWidth = 1.2; g.strokeStyle = `rgba(98,198,202,${.38 + on * .62})`; g.stroke();
      icon(ICONS[i], x, y, r * .78, `rgba(242,247,248,${.82 + on * .18})`, 1.5);
      g.fillStyle = `rgba(242,247,248,${.76 + on * .24})`; g.fillText(lb, x, y + r + 8);
    });
    if (!still && !document.hidden) raf = requestAnimationFrame(frame); else raf = 0;
  }

  function start() { if (raf || still) return; raf = requestAnimationFrame(frame); }
  function stop() { cancelAnimationFrame(raf); raf = 0; if (cv) { cv.remove(); cv = null; } const s = orbit.querySelector('svg'); if (s) s.style.display = ''; }

  function init() {
    if (cv || SKIP.test(page.className) || !orbit.querySelector('svg')) return;
    readLabels();
    cv = document.createElement('canvas'); cv.className = 'to-orbit-cv'; cv.setAttribute('aria-hidden', 'true'); g = cv.getContext('2d'); if (!g) { cv = null; return; }
    cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none';
    brand.insertBefore(cv, brand.firstChild); orbit.querySelector('svg').style.display = 'none';
    size(); t0 = performance.now(); if (still) frame(t0); else start();
  }
  window.addEventListener('resize', () => { if (cv) { size(); if (still) frame(performance.now()); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
  if (window.ResizeObserver) new ResizeObserver(() => { if (!cv) return; const r = brand.getBoundingClientRect(); if (Math.round(r.width) !== W || Math.round(r.height) !== H) { size(); if (still) frame(performance.now()); } }).observe(brand);
  if (document.readyState === 'complete') setTimeout(init, 60); else window.addEventListener('load', () => setTimeout(init, 60));
  new MutationObserver(() => { if (SKIP.test(page.className)) { if (cv) stop(); } else if (!cv && document.readyState === 'complete') init(); }).observe(page, { attributes: true, attributeFilter: ['class'] });
})();
