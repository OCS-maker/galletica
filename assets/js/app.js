/* Galletica — interacciones */
(() => {
  'use strict';

  const D = window.GALLETICA;
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const IMG = (n) => `assets/img/3d/${n}.webp`;
  const money = (n) => `${D.currency}${Number(n).toLocaleString('es-MX')}`;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const byId = Object.fromEntries(D.products.map((p) => [p.id, p]));
  const IG_PROFILE = `https://www.instagram.com/${D.instagram}/`;
  const IG_DM = `https://ig.me/m/${D.instagram}`;
  // Natural sizes of the rendered cut-outs (keeps aspect ratios without layout shift).
  const SIZES = {
    'p-intro': [874, 795], 'p-chocolate': [820, 806], 'p-arandano': [758, 716], 'p-besitos': [1100, 752], 'p-abracitos': [854, 813],
    'p-roles': [1100, 717], 'p-bowl-galletica': [1100, 741], 'p-bowl-rolitos': [1100, 659], 'p-bowl-xoxo': [1100, 738],
    'f-chunk-a': [360, 277], 'f-chunk-b': [360, 306], 'f-white': [360, 258], 'f-cran-a': [360, 247], 'f-cran-b': [330, 360],
    'f-pecan': [360, 229], 'f-besito': [360, 352], 'f-orange': [342, 360], 'f-ring': [360, 330], 'f-cinnamon': [360, 333],
    'f-crumb-a': [360, 313], 'f-minicookie': [360, 360], 'f-minicran': [349, 359], 'f-miniroll': [360, 342], 'f-heart': [360, 348],
  };
  const ratio = (n) => (SIZES[n] ? SIZES[n][1] / SIZES[n][0] : 1);

  // Instagram links follow the configured handle.
  $$('[data-ig-profile]').forEach((a) => { a.href = IG_PROFILE; });
  $$('[data-ig-dm]').forEach((a) => { a.href = IG_DM; });
  $$('.card__handle, .ig-card__handle').forEach((el) => { el.textContent = '@' + D.instagram; });
  const yearEl = $('#year'); if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* =================================================================== cart */
  const KEY = 'gca-cart-v1';
  const Cart = {
    items: {},
    subs: [],
    load() {
      try { const raw = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k in raw) if (byId[k] && raw[k] > 0) this.items[k] = Math.min(99, raw[k] | 0); } catch (e) { /* ignore */ }
    },
    save() { try { localStorage.setItem(KEY, JSON.stringify(this.items)); } catch (e) { /* ignore */ } },
    qty(id) { return this.items[id] || 0; },
    set(id, q) {
      q = clamp(q | 0, 0, 99);
      if (q) this.items[id] = q; else delete this.items[id];
      this.save(); this.subs.forEach((f) => f(id));
    },
    add(id, n = 1) { this.set(id, this.qty(id) + n); },
    lines() { return D.products.filter((p) => this.items[p.id]).map((p) => ({ p, qty: this.items[p.id], sub: p.price * this.items[p.id] })); },
    count() { return Object.values(this.items).reduce((a, b) => a + b, 0); },
    total() { return this.lines().reduce((a, l) => a + l.sub, 0); },
    on(f) { this.subs.push(f); },
  };
  Cart.load();

  /* ============================================== pago, envío y horario */
  const PAY = Object.assign({ clabe: '', bank: '', holder: '' }, D.payment);
  const CLABE = String(PAY.clabe).replace(/\D/g, '');
  const CLABE_FMT = CLABE.length === 18 ? CLABE.replace(/^(\d{3})(\d{3})(\d{4})(\d{4})(\d{4})$/, '$1 $2 $3 $4 $5') : CLABE.replace(/(\d{4})(?=\d)/g, '$1 ');
  const DELIVERY = Object.assign({ origin: 'Coapa, CDMX', zones: [] }, D.delivery);
  const ZONES = DELIVERY.zones || [];
  const zoneById = (id) => ZONES.find((z) => z.id === id) || null;
  const feeText = (z) => (z.fee ? '+' + money(z.fee) : 'Sin costo extra');
  const SCH = Object.assign({ days: [2, 3, 4, 5, 6], open: '09:00', close: '19:00', stepMinutes: 30, sameDayNoticeMinutes: 60 }, D.schedule);
  const LARGE = Object.assign({ minTotal: 500, leadDays: 3 }, D.largeOrder);
  const isLarge = () => LARGE.minTotal > 0 && Cart.total() >= LARGE.minTotal;
  const DOW = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const DOW_S = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const MON = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const pad = (n) => String(n).padStart(2, '0');
  const toMin = (t) => { const [h, m] = String(t).split(':').map(Number); return (h || 0) * 60 + (m || 0); };
  const hhmm = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  const OPEN = toMin(SCH.open), CLOSE = toMin(SCH.close), STEP = Math.max(5, SCH.stepMinutes | 0);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function fmtTime(m, full) {
    const h = Math.floor(m / 60) % 24, mm = m % 60, h12 = h % 12 || 12;
    return `${mm || full ? `${h12}:${pad(mm)}` : h12} ${h < 12 ? 'am' : 'pm'}`;
  }
  const lasTime = (m) => `${Math.floor(m / 60) % 12 === 1 ? 'la' : 'las'} ${fmtTime(m)}`;
  // "Ahora" en Ciudad de México, sea cual sea la zona horaria del visitante.
  function nowMX() {
    const d = new Date();
    try {
      const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Mexico_City', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
      return { y: +p.year, mo: +p.month, d: +p.day, min: (+p.hour % 24) * 60 + +p.minute };
    } catch (e) {
      return { y: d.getFullYear(), mo: d.getMonth() + 1, d: d.getDate(), min: d.getHours() * 60 + d.getMinutes() };
    }
  }
  // Fechas de calendario (sin hora), guardadas como medianoche UTC.
  const civil = (y, mo, d) => new Date(Date.UTC(y, mo - 1, d));
  const addDays = (dt, n) => new Date(dt.getTime() + n * 864e5);
  const isoDate = (dt) => dt.toISOString().slice(0, 10);
  const parseISO = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? civil(+m[1], +m[2], +m[3]) : null; };
  const longDate = (dt) => `${DOW[dt.getUTCDay()]} ${dt.getUTCDate()} de ${MON[dt.getUTCMonth()]}`;
  function daysText() {
    const ds = [...SCH.days].sort((a, b) => a - b);
    if (ds.length > 2 && ds.every((d, i) => !i || d === ds[i - 1] + 1)) return `${DOW[ds[0]]} a ${DOW[ds[ds.length - 1]]}`;
    return ds.map((d) => DOW[d]).join(', ').replace(/, ([^,]*)$/, ' y $1');
  }
  const hoursText = () => `${fmtTime(OPEN)} a ${fmtTime(CLOSE)}`;
  function openStatus() {
    const n = nowMX(), dow = civil(n.y, n.mo, n.d).getUTCDay();
    if (SCH.days.includes(dow) && n.min >= OPEN && n.min < CLOSE) return { open: true, text: `Abierto ahora · hasta ${lasTime(CLOSE)}` };
    for (let i = 0; i < 8; i++) {
      const d = (dow + i) % 7;
      if (!SCH.days.includes(d) || (i === 0 && n.min >= OPEN)) continue;
      const when = i === 0 ? 'hoy' : i === 1 ? 'mañana' : `el ${DOW[d]}`;
      return { open: false, when, text: `Cerrado ahora · abrimos ${when} a ${lasTime(OPEN)}` };
    }
    return { open: false, when: '', text: 'Cerrado ahora' };
  }
  function kmBetween(a1, o1, a2, o2) {
    const r = Math.PI / 180, dA = (a2 - a1) * r, dO = (o2 - o1) * r;
    const h = Math.sin(dA / 2) ** 2 + Math.cos(a1 * r) * Math.cos(a2 * r) * Math.sin(dO / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  }

  const toastEl = $('#toast');
  let toastTimer;
  function toast(text, action) {
    toastEl.innerHTML = `<span>${esc(text)}</span>` + (action ? `<button type="button">${esc(action.label)}</button>` : '');
    if (action) toastEl.querySelector('button').addEventListener('click', () => { action.fn(); toastEl.classList.remove('is-on'); });
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), 3200);
  }

  function bumpCart() {
    $$('.cart-pill').forEach((b) => { b.classList.remove('is-bump'); void b.offsetWidth; b.classList.add('is-bump'); });
  }
  function flyToCart(img) {
    const target = $('.cart-pill');
    if (!img || !target || RM) { bumpCart(); return; }
    const r = img.getBoundingClientRect();
    if (!r.width) { bumpCart(); return; }
    const t = target.getBoundingClientRect();
    const fly = new Image();
    fly.src = img.currentSrc || img.src; fly.className = 'fly'; fly.alt = '';
    fly.style.width = r.width + 'px';
    document.body.appendChild(fly);
    const tx = t.left + t.width / 2 - r.width / 2, ty = t.top + t.height / 2 - (r.width * ratioOf(img)) / 2;
    const s = Math.max(0.08, 34 / r.width);
    const mx = (r.left + tx) / 2, my = Math.min(r.top, ty) - 140;
    const anim = fly.animate([
      { transform: `translate(${r.left}px, ${r.top}px) scale(1) rotate(0deg)`, opacity: 1 },
      { transform: `translate(${mx}px, ${my}px) scale(${(1 + s) / 2}) rotate(-24deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${tx}px, ${ty}px) scale(${s}) rotate(-50deg)`, opacity: 0.3 },
    ], { duration: 850, easing: 'cubic-bezier(.55,0,.3,1)' });
    anim.onfinish = () => { fly.remove(); bumpCart(); };
  }
  const ratioOf = (img) => (img.naturalWidth ? img.naturalHeight / img.naturalWidth : 1);

  /* ============================================================ slider data */
  const INTRO = {
    id: 'intro', intro: true, img: 'p-intro', look: { bg: '#8D191C', word: '#FFF6DB', ui: 'light' },
    kicker: '@' + D.instagram, title: 'Tu antojo, a domicilio.',
    desc: 'Besitos, abracitos, roles de canela y bowls. Arma tu pedido aquí y mándalo por Instagram.',
  };
  const SLIDES = [INTRO, ...D.products];
  const CAT = Object.fromEntries(D.categories.map((c) => [c.id, c.title.replace(/C/g, 'c').replace(/^g/, 'G')]));

  // Product placement in the 1440 × 900 design frame: [centre x, centre y, width]
  const PLACE = {
    intro: [770, 500, 610], besitos: [720, 545, 650], abracitos: [722, 492, 470], roles: [720, 550, 650],
    chocolate: [745, 492, 520], arandano: [724, 492, 525], 'galletica-bowl': [720, 545, 680],
    'rolitos-bowl': [720, 552, 690], 'xoxo-bowl': [720, 545, 680],
  };
  const FLOATING = { intro: 1, abracitos: 1, chocolate: 1, arandano: 1 };
  // Floating pieces: 5 sharp slots + 2 blurred corners. [x, y, width, rotation]
  const SLOTS = [[352, 150, 104, -12], [1000, 196, 118, 16], [232, 468, 124, 8], [1212, 436, 118, -18], [1006, 640, 110, 24], [-40, 236, 236, 0], [1262, 92, 196, 14]];
  const PIECES = {
    intro: ['f-crumb-a', 'f-chunk-a', 'f-cran-a', 'f-chunk-b', 'f-white', 'f-minicran', 'f-chunk-b'],
    besitos: ['f-pecan', 'f-besito', 'f-pecan', 'f-crumb-a', 'f-besito', 'f-besito', 'f-pecan'],
    abracitos: ['f-orange', 'f-ring', 'f-orange', 'f-crumb-a', 'f-ring', 'f-orange', 'f-ring'],
    roles: ['f-cinnamon', 'f-crumb-a', 'f-cinnamon', 'f-miniroll', 'f-crumb-a', 'f-cinnamon', 'f-miniroll'],
    chocolate: ['f-chunk-a', 'f-chunk-b', 'f-crumb-a', 'f-chunk-a', 'f-minicookie', 'f-chunk-b', 'f-minicookie'],
    arandano: ['f-cran-a', 'f-white', 'f-cran-b', 'f-white', 'f-minicran', 'f-cran-a', 'f-minicran'],
    'galletica-bowl': ['f-minicookie', 'f-minicran', 'f-chunk-a', 'f-crumb-a', 'f-minicookie', 'f-minicran', 'f-chunk-b'],
    'rolitos-bowl': ['f-miniroll', 'f-cinnamon', 'f-crumb-a', 'f-miniroll', 'f-cinnamon', 'f-miniroll', 'f-cinnamon'],
    'xoxo-bowl': ['f-heart', 'f-besito', 'f-ring', 'f-heart', 'f-besito', 'f-heart', 'f-ring'],
  };
  const CAP_Y = 335; // cap line of the giant word in design px
  const FACT = { word: 0.4, shadow: 0.3, product: 0.15, pieces: 0.55, corner: 0.75 };

  /* ================================================================ slider */
  const hero = $('#inicio');
  const stage = $('#stage');
  const info = $('#heroInfo');
  const bar = $('#heroBar');
  const slides = [];
  let cur = 0, busy = false, u = 1, mobile = false, fw = 1440;
  let lastInteract = -1e9, apProgress = 0, heroVisible = true;
  // <use> of a <symbol> needs a zero-origin viewBox with the symbol's size.
  const vb0 = (id) => { const el = $('#' + id); const v = el ? el.getAttribute('viewBox').trim().split(/\s+/) : [0, 0, 100, 30]; return `0 0 ${v[2]} ${v[3]}`; };
  const wordmarkVB = vb0('sym-wordmark');

  function srcAttr(name, eager) { return eager ? `src="${IMG(name)}"` : `data-src="${IMG(name)}"`; }

  function buildSlides() {
    stage.innerHTML = '';
    SLIDES.forEach((s, i) => {
      const [cx, cy, w] = PLACE[s.id];
      const h = w * ratio(s.img);
      const eager = i < 2;
      const el = document.createElement('section');
      el.className = 'slide' + (i === 0 ? ' is-active' : '');
      el.setAttribute('aria-hidden', i === 0 ? 'false' : 'true');
      el.style.setProperty('--bg', s.look.bg);
      el.style.setProperty('--word', s.look.word);
      const shadowY = FLOATING[s.id] ? cy + h * 0.5 + 70 : cy + h * 0.5 - 18;
      const shadowW = w * (FLOATING[s.id] ? 0.62 : 0.86);
      const pieces = (PIECES[s.id] || []).map((name, k) => {
        const [x, y, pw, rot] = SLOTS[k];
        const d = (3.4 + ((k * 0.73 + i * 0.37) % 1) * 1.8).toFixed(2), dl = (-((k * 1.31 + i) % 4)).toFixed(2);
        return `<div class="piece" style="left:calc(${x} * var(--u));top:calc(${y} * var(--u));width:calc(${pw} * var(--u))"><img ${srcAttr(name, eager)} alt="" width="${SIZES[name][0]}" height="${SIZES[name][1]}" decoding="async" draggable="false" style="--r:${rot}deg;--d:${d}s;--dl:${dl}s"></div>`;
      });
      const word = s.intro
        ? `<div class="word word--script" style="top:calc(${CAP_Y - 150} * var(--u));width:calc(1180 * var(--u))"><svg viewBox="${wordmarkVB}" aria-hidden="true"><use href="#sym-wordmark"/></svg></div>`
        : `<div class="word" data-word="${esc(s.word)}">${esc(s.word)}</div>`;
      el.innerHTML = `
        <div class="frame">
          <div class="layer l-word" data-l="word"><div class="px">${word}</div></div>
          <div class="layer l-shadow" data-l="shadow"><div class="px"><i class="shadow" style="left:calc(${cx - shadowW / 2} * var(--u));top:calc(${shadowY - 22} * var(--u));width:calc(${shadowW} * var(--u));height:calc(44 * var(--u))"></i></div></div>
          <div class="layer l-product" data-l="product"><div class="px"><div class="product" style="left:calc(${cx - w / 2} * var(--u));top:calc(${cy - h / 2} * var(--u));width:calc(${w} * var(--u))"><div class="product__tilt"><img ${srcAttr(s.img, eager)} alt="${esc(s.intro ? 'Galleticas Galletica' : s.name)}" width="${SIZES[s.img][0]}" height="${SIZES[s.img][1]}" decoding="async" draggable="false"></div></div></div></div>
          <div class="layer l-pieces" data-l="pieces"><div class="px">${pieces.slice(0, 5).join('')}</div></div>
          <div class="layer l-corner" data-l="corner"><div class="px">${pieces.slice(5).join('')}</div></div>
        </div>`;
      stage.appendChild(el);
      slides.push({ s, el, frame: $('.frame', el), layers: $$('.layer', el).map((L) => ({ el: L, name: L.dataset.l })), word: $('.word:not(.word--script)', el) });
    });
    $$('[data-count-tot]').forEach((e) => { e.textContent = String(SLIDES.length).padStart(2, '0'); });
  }

  function loadAllImages() {
    $$('img[data-src]', stage).forEach((img) => { img.src = img.dataset.src; img.removeAttribute('data-src'); });
  }
  function loadSlide(i) {
    const sl = slides[(i + slides.length) % slides.length];
    if (sl) $$('img[data-src]', sl.el).forEach((img) => { img.src = img.dataset.src; img.removeAttribute('data-src'); });
  }

  let capRatio = 0.73, baseRatio = 0.9;
  const measureCtx = document.createElement('canvas').getContext('2d');
  function fontMetrics() {
    measureCtx.font = '700 100px Unbounded';
    const h = measureCtx.measureText('H');
    if (h.actualBoundingBoxAscent) capRatio = h.actualBoundingBoxAscent / 100;
    if (h.fontBoundingBoxAscent) {
      const fa = h.fontBoundingBoxAscent / 100, fd = h.fontBoundingBoxDescent / 100;
      baseRatio = (1 - (fa + fd)) / 2 + fa;
    }
  }
  function fitWords() {
    measureCtx.font = '700 100px Unbounded';
    const visible = mobile ? Math.min(1440, hero.clientWidth / u) * 0.9 : 1320;
    slides.forEach((sl) => {
      if (!sl.word) return;
      const text = sl.word.dataset.word;
      const m = measureCtx.measureText(text);
      const ink = (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) || m.width;
      const per = ink / 100 - 0.035 * (text.length - 1);
      const F = Math.min(mobile ? 300 : 330, visible / per);
      const top = CAP_Y + (capRatio * F) / 2 - baseRatio * F;
      sl.word.style.fontSize = `calc(${F.toFixed(1)} * var(--u))`;
      sl.word.style.top = `calc(${top.toFixed(1)} * var(--u))`;
    });
  }

  function layout() {
    const W = hero.clientWidth, H = hero.clientHeight;
    mobile = W <= 820 || (H > W && W <= 1024);
    let fx, fy;
    if (!mobile) {
      u = Math.min(W / 1440, H / 900);
      fx = (W - 1440 * u) / 2; fy = (H - 900 * u) / 2;
    } else {
      const navH = 70;
      const infoTop = info.offsetTop || H * 0.6;
      const avail = Math.max(220, infoTop - navH - 6);
      u = Math.min(W / 720, avail / 560, 0.9);
      fx = W / 2 - 720 * u;
      fy = navH + avail / 2 - 470 * u;
    }
    fw = 1440 * u;
    stage.style.setProperty('--u', u + 'px');
    stage.style.setProperty('--fx', fx + 'px');
    stage.style.setProperty('--fy', fy + 'px');
    fitWords();
  }

  // measured coverage curve (slow start, rush, long soft settle)
  const CT = [0, 0.031, 0.134, 0.206, 0.278, 0.34, 0.412, 0.485, 0.546, 0.583, 0.62, 0.69, 0.79, 0.85, 0.93, 1];
  const CC = [0, 0.006, 0.012, 0.023, 0.047, 0.07, 0.105, 0.158, 0.246, 0.55, 0.825, 0.9, 0.94, 0.956, 0.975, 1];
  function cover(t) {
    if (t <= 0) return 0; if (t >= 1) return 1;
    let i = 0; while (CT[i + 1] < t) i++;
    const k = (t - CT[i]) / (CT[i + 1] - CT[i]), s = k * k * (3 - 2 * k);
    return CC[i] + (CC[i + 1] - CC[i]) * s;
  }
  const easeOutQuad = (x) => 1 - (1 - x) * (1 - x);

  function theme(i) {
    const s = SLIDES[i];
    root.dataset.ui = s.look.ui;
    root.style.setProperty('--bg-now', s.look.bg);
    root.style.setProperty('--nav-fg', s.look.bg);
    const meta = $('meta[name="theme-color"]'); if (meta && !navSolid) meta.content = s.look.bg;
  }

  function infoHTML(i) {
    const s = SLIDES[i];
    if (s.intro) {
      return {
        kicker: esc(s.kicker), title: esc(s.title), desc: esc(s.desc),
        ctas: `<a class="btn btn--solid" href="#menu" data-scroll>Ver el menú <span class="btn__dot"><svg aria-hidden="true"><use href="#i-arrow-down"/></svg></span></a>
               <a class="btn btn--outline" href="${IG_DM}" target="_blank" rel="noopener"><svg aria-hidden="true"><use href="#i-ig"/></svg>Pedir por DM</a>`,
      };
    }
    const n = String(i).padStart(2, '0');
    return {
      kicker: `${n} — ${esc(CAT[s.cat] || '')}`,
      title: esc(s.name),
      desc: esc(s.desc),
      ctas: `<span class="hero__price">${money(s.price)}${s.unit ? `<small>${esc(s.unit)}</small>` : ''}</span>
             <button class="btn btn--solid" type="button" data-hero-add="${s.id}">Agregar <span class="btn__dot"><svg aria-hidden="true"><use href="#i-plus"/></svg></span></button>`,
    };
  }
  function fillInfo(i) {
    const h = infoHTML(i);
    for (const k of ['kicker', 'title', 'desc', 'ctas']) { const el = $(`[data-f="${k}"]`, info); if (el) el.innerHTML = h[k]; }
    const title = $('[data-f="title"]', info);
    title.style.fontSize = SLIDES[i].name && SLIDES[i].name.length > 30 ? 'clamp(20px, 1.9vw, 28px)' : '';
    $$('[data-count-cur]').forEach((e) => { e.textContent = String(i + 1).padStart(2, '0'); });
    const live = $('#heroLive'); if (live) live.textContent = SLIDES[i].intro ? 'Galletica' : `${SLIDES[i].name}, ${money(SLIDES[i].price)}`;
  }
  let swapTimer, themeTimer;
  function swapInfo(i) {
    if (RM) { fillInfo(i); return; }
    info.classList.add('is-swapping');
    clearTimeout(swapTimer);
    swapTimer = setTimeout(() => { fillInfo(i); requestAnimationFrame(() => info.classList.remove('is-swapping')); }, 440);
  }

  function go(to, dir) {
    to = (to + slides.length) % slides.length;
    if (busy || to === cur) return;
    if (!dir) dir = to > cur ? 1 : -1;
    const A = slides[cur], B = slides[to];
    loadSlide(to); loadSlide(to + dir);
    // UI colours flip when the wipe passes the middle of the screen
    clearTimeout(themeTimer);
    if (RM) theme(to); else themeTimer = setTimeout(() => theme(to), 440);
    swapInfo(to);
    apProgress = 0;
    A.el.setAttribute('aria-hidden', 'true'); B.el.setAttribute('aria-hidden', 'false');
    if (RM) {
      A.el.classList.remove('is-active'); B.el.classList.add('is-active'); cur = to; return;
    }
    busy = true;
    B.el.classList.add('is-under');
    for (const L of B.layers) L.el.style.transform = `translate3d(${dir * FACT[L.name] * fw}px,0,0)`;
    const t0 = performance.now(), DUR = 970;
    const step = (now) => {
      const t = (now - t0) / DUR;
      const c = cover(t);
      if (t < 1) {
        A.el.style.clipPath = dir > 0 ? `inset(0 ${(c * 100).toFixed(3)}% 0 0)` : `inset(0 0 0 ${(c * 100).toFixed(3)}%)`;
        const ax = -dir * c * 0.14 * fw;
        for (const L of A.layers) L.el.style.transform = `translate3d(${ax.toFixed(2)}px,0,0)`;
      }
      const k = easeOutQuad(clamp((t - 0.5) / 0.42, 0, 1));
      for (const L of B.layers) L.el.style.transform = `translate3d(${(dir * (1 - k) * FACT[L.name] * fw).toFixed(2)}px,0,0)`;
      if (t < 1 || k < 1) requestAnimationFrame(step);
      else {
        A.el.classList.remove('is-active'); A.el.style.clipPath = '';
        for (const L of A.layers) L.el.style.transform = '';
        for (const L of B.layers) L.el.style.transform = '';
        B.el.classList.remove('is-under'); B.el.classList.add('is-active');
        cur = to; busy = false;
      }
    };
    requestAnimationFrame(step);
  }
  const next = () => go(cur + 1, 1);
  const prev = () => go(cur - 1, -1);
  const touch = () => { lastInteract = performance.now(); apProgress = 0; };

  function introAnimation() {
    const sl = slides[0];
    if (RM || !sl) return;
    const t0 = performance.now();
    const ease = (x) => 1 - Math.pow(1 - x, 3);
    const step = (now) => {
      const t = clamp((now - t0) / 1100, 0, 1), k = ease(t);
      for (const L of sl.layers) {
        L.el.style.transform = `translate3d(${((1 - k) * FACT[L.name] * fw).toFixed(2)}px,0,0)`;
        L.el.style.opacity = clamp(t * 2.2, 0, 1);
      }
      if (t < 1) requestAnimationFrame(step);
      else for (const L of sl.layers) { L.el.style.transform = ''; L.el.style.opacity = ''; }
    };
    requestAnimationFrame(step);
  }

  function setupSlider() {
    buildSlides();
    theme(0); fillInfo(0);
    layout();
    if (document.fonts && document.fonts.load) {
      document.fonts.load('700 100px Unbounded').then(() => { fontMetrics(); fitWords(); }).catch(() => {});
    }
    addEventListener('resize', () => { layout(); }, { passive: true });
    $('[data-next]', hero).addEventListener('click', () => { touch(); next(); });
    $('[data-prev]', hero).addEventListener('click', () => { touch(); prev(); });
    info.addEventListener('click', (e) => {
      const add = e.target.closest('[data-hero-add]');
      if (add) {
        touch();
        const id = add.dataset.heroAdd;
        Cart.add(id, 1);
        flyToCart($('.product img', slides[cur].el));
        toast(`${byId[id].name} agregado`, { label: 'Ver pedido', fn: openDrawer });
      }
    });
    // swipe / drag
    let sx = 0, sy = 0, down = false, moved = false;
    stage.addEventListener('pointerdown', (e) => { down = true; moved = false; sx = e.clientX; sy = e.clientY; dragCursor.classList.add('is-down'); });
    addEventListener('pointerup', (e) => {
      dragCursor.classList.remove('is-down');
      if (!down) return; down = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) { touch(); moved = true; dx < 0 ? next() : prev(); }
    });
    stage.addEventListener('click', () => { if (!moved && FINE) { touch(); next(); } });
    addEventListener('keydown', (e) => {
      if (!heroVisible || /input|textarea|select/i.test(document.activeElement.tagName) || drawer.classList.contains('is-open')) return;
      if (e.key === 'ArrowRight') { touch(); next(); }
      if (e.key === 'ArrowLeft') { touch(); prev(); }
    });
    new IntersectionObserver(([en]) => { heroVisible = en.isIntersecting; }, { threshold: 0.35 }).observe(hero);
    // autoplay with progress bar
    let last = performance.now();
    const AP = 5600;
    const loop = (now) => {
      const dt = Math.min(64, now - last); last = now;
      const allowed = !busy && heroVisible && !document.hidden && now - lastInteract > 9000 && !drawer.classList.contains('is-open') && !root.classList.contains('is-pre');
      if (allowed) {
        apProgress += dt / AP;
        if (apProgress >= 1) { apProgress = 0; next(); }
      }
      bar.style.transform = `scaleX(${clamp(apProgress, 0, 1).toFixed(4)})`;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    // pointer parallax
    if (FINE && !RM) {
      let tx = 0, ty = 0, px = 0, py = 0, running = false;
      const run = () => {
        px = lerp(px, tx, 0.08); py = lerp(py, ty, 0.08);
        stage.style.setProperty('--px', px.toFixed(3)); stage.style.setProperty('--py', py.toFixed(3));
        if (Math.abs(px - tx) > 0.01 || Math.abs(py - ty) > 0.01) requestAnimationFrame(run); else running = false;
      };
      hero.addEventListener('pointermove', (e) => {
        const r = hero.getBoundingClientRect();
        tx = ((e.clientX - r.left) / r.width - 0.5) * 2; ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
        if (!running) { running = true; requestAnimationFrame(run); }
      });
    }
    addEventListener('load', () => setTimeout(loadAllImages, 600));
  }

  /* drag cursor over the stage (desktop only) */
  const dragCursor = $('#dragCursor');
  if (FINE && !RM) {
    stage.classList.add('has-cursor');
    stage.addEventListener('pointermove', (e) => {
      dragCursor.style.setProperty('--cx', e.clientX + 'px'); dragCursor.style.setProperty('--cy', e.clientY + 'px');
      dragCursor.classList.add('is-on');
    });
    stage.addEventListener('pointerleave', () => dragCursor.classList.remove('is-on'));
  }

  /* ================================================================ ticker */
  function setupTicker() {
    const track = $('#ticker');
    const icons = { besitos: 'f-besito', abracitos: 'f-ring', roles: 'f-miniroll', chocolate: 'f-minicookie', arandano: 'f-minicran', 'galletica-bowl': 'f-minicookie', 'rolitos-bowl': 'f-miniroll', 'xoxo-bowl': 'f-heart' };
    const words = D.products.map((p, i) => `<span class="ticker__item">${i % 2 ? `<em>${esc(p.name)}</em>` : esc(p.name)}<img src="${IMG(icons[p.id] || 'f-crumb-a')}" alt="" width="66" height="66" loading="lazy"></span>`).join('');
    track.innerHTML = words + words;
    if (RM) return;
    let x = 0, last = performance.now(), dir = 1, vel = 0, lastY = scrollY, half = 0;
    const measure = () => { half = track.scrollWidth / 2; };
    measure(); addEventListener('resize', measure); addEventListener('load', measure);
    const visible = { v: true };
    new IntersectionObserver(([en]) => { visible.v = en.isIntersecting; }).observe(track);
    const loop = (now) => {
      const dt = Math.min(50, now - last); last = now;
      const dy = scrollY - lastY; lastY = scrollY;
      if (dy) dir = dy > 0 ? 1 : -1;
      vel = lerp(vel, Math.min(Math.abs(dy) * 0.8, 30), 0.1);
      if (visible.v && half) {
        x -= dir * (0.05 * dt + vel * 0.6);
        if (x <= -half) x += half; if (x > 0) x -= half;
        track.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /* ============================================================ menu card */
  function boldInitials(name) {
    return esc(name).split(' ').map((w) => {
      if (/^[A-ZÁÉÍÓÚÑ]{2,}$/.test(w)) return `<b>${w}</b>`;
      if (/^[A-ZÁÉÍÓÚÑ]/.test(w)) return `<b>${w[0]}</b>${w.slice(1)}`;
      return w;
    }).join(' ');
  }
  function renderMenu() {
    const list = $('#menuList');
    list.innerHTML = D.categories.map((c) => {
      const items = D.products.filter((p) => p.cat === c.id);
      const vb = vb0('sym-' + c.script);
      return `<section class="menu-cat">
        <h3 class="menu-cat__title"><svg viewBox="${vb}" role="img" aria-label="${esc(c.title)}"><use href="#sym-${c.script}"/></svg><span class="mono">${items.length} opciones</span></h3>
        ${items.map((p) => `
          <div class="item" data-id="${p.id}">
            <div class="item__thumb"><img src="${IMG(p.img)}" alt="" width="${SIZES[p.img][0]}" height="${SIZES[p.img][1]}" loading="lazy" decoding="async"></div>
            <div class="item__name">${boldInitials(p.name)}${p.unit ? `<span class="item__unit">${esc(p.unit)}</span>` : ''}<span class="item__meta">${esc(p.desc)}</span></div>
            <div class="item__price">${money(p.price)}</div>
            <div class="stepper" role="group" aria-label="Cantidad de ${esc(p.name)}">
              <button type="button" data-dec aria-label="Quitar ${esc(p.name)}"><svg aria-hidden="true"><use href="#i-minus"/></svg></button>
              <output aria-live="polite">0</output>
              <button type="button" data-inc aria-label="Agregar ${esc(p.name)}"><svg aria-hidden="true"><use href="#i-plus"/></svg></button>
            </div>
          </div>`).join('')}
      </section>`;
    }).join('');
    list.addEventListener('click', (e) => {
      const b = e.target.closest('[data-inc],[data-dec]'); if (!b) return;
      const item = b.closest('.item'), id = item.dataset.id;
      if (b.hasAttribute('data-inc')) {
        Cart.add(id, 1);
        flyToCart($('.item__thumb img', item));
      } else Cart.add(id, -1);
    });
    syncMenu();
  }
  function syncMenu(changed) {
    $$('#menuList .item').forEach((item) => {
      const q = Cart.qty(item.dataset.id);
      const out = $('output', item);
      if (out.textContent !== String(q)) { out.textContent = q; if (changed === item.dataset.id) { out.classList.remove('is-tick'); void out.offsetWidth; out.classList.add('is-tick'); } }
      item.classList.toggle('is-in', q > 0);
      $('[data-dec]', item).disabled = q === 0;
    });
  }
  function syncTotals() {
    const total = Cart.total(), count = Cart.count();
    $$('[data-cart-total]').forEach((e) => { e.textContent = money(total); });
    $$('[data-cart-count]').forEach((e) => { e.textContent = count; });
    $$('[data-cart-items]').forEach((e) => { e.textContent = count ? `${count} ${count === 1 ? 'producto' : 'productos'}` : 'Aún no agregas nada'; });
  }

  // Wavy (scalloped) outline, like the printed menu.
  function wavyRectPath(w, h, { amp = 9, wave = 104, r = 70, inset = 12, phase = 0, step = 5 } = {}) {
    const x0 = inset, y0 = inset, x1 = w - inset, y1 = h - inset;
    r = Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2);
    const segs = [
      { t: 'L', a: [x0 + r, y0], b: [x1 - r, y0], n: [0, -1] },
      { t: 'A', c: [x1 - r, y0 + r], a0: -Math.PI / 2, a1: 0 },
      { t: 'L', a: [x1, y0 + r], b: [x1, y1 - r], n: [1, 0] },
      { t: 'A', c: [x1 - r, y1 - r], a0: 0, a1: Math.PI / 2 },
      { t: 'L', a: [x1 - r, y1], b: [x0 + r, y1], n: [0, 1] },
      { t: 'A', c: [x0 + r, y1 - r], a0: Math.PI / 2, a1: Math.PI },
      { t: 'L', a: [x0, y1 - r], b: [x0, y0 + r], n: [-1, 0] },
      { t: 'A', c: [x0 + r, y0 + r], a0: Math.PI, a1: Math.PI * 1.5 },
    ];
    segs.forEach((s) => { s.len = s.t === 'L' ? Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) : r * (s.a1 - s.a0); });
    const L = segs.reduce((a, s) => a + s.len, 0);
    const n = Math.max(6, Math.round(L / wave)), lam = L / n;
    let d = '', acc = 0;
    for (const s of segs) {
      const cnt = Math.max(1, Math.ceil(s.len / step));
      for (let i = 0; i < cnt; i++) {
        const f = i / cnt, sPos = acc + f * s.len;
        let px, py, nx, ny;
        if (s.t === 'L') { px = s.a[0] + (s.b[0] - s.a[0]) * f; py = s.a[1] + (s.b[1] - s.a[1]) * f; nx = s.n[0]; ny = s.n[1]; }
        else { const a = s.a0 + (s.a1 - s.a0) * f; nx = Math.cos(a); ny = Math.sin(a); px = s.c[0] + nx * r; py = s.c[1] + ny * r; }
        const off = amp * Math.sin((sPos / lam) * Math.PI * 2 + phase) - amp * 0.2;
        d += (d ? 'L' : 'M') + (px + nx * off).toFixed(1) + ' ' + (py + ny * off).toFixed(1);
      }
      acc += s.len;
    }
    return d + 'Z';
  }
  function setupCardShape() {
    const card = $('#menuCard'), svg = $('#cardShape'), path = $('path', svg);
    let w = 0, h = 0, phase = 0, lastPhase = -1;
    const draw = () => {
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      const amp = w < 560 ? 7 : 10;
      path.setAttribute('d', wavyRectPath(w, h, { amp, wave: w < 560 ? 70 : 104, r: w < 560 ? 40 : 72, inset: amp + 2, phase }));
    };
    const ro = new ResizeObserver(() => { w = card.offsetWidth; h = card.offsetHeight; draw(); });
    ro.observe(card);
    if (!RM) {
      let visible = false;
      new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(card);
      const loop = () => {
        if (visible && w) {
          phase = (scrollY / 140) % (Math.PI * 2);
          if (Math.abs(phase - lastPhase) > 0.015) { lastPhase = phase; draw(); }
        }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
    // stripes drift and the floating renders parallax with scroll
    const stripes = $('#stripes'), menu = $('#menu');
    const floats = $$('.mf', menu).map((el) => ({ el, f: parseFloat(el.dataset.f) || 0, r: parseFloat(el.dataset.r) || 0 }));
    floats.forEach((m) => m.el.style.setProperty('--mr', m.r + 'deg'));
    if (!RM) {
      let lastTop = 1e9;
      const loop2 = () => {
        const r = menu.getBoundingClientRect();
        if (r.bottom > 0 && r.top < innerHeight && Math.abs(r.top - lastTop) > 0.5) {
          lastTop = r.top;
          stripes.style.setProperty('--sx', (-(r.top * 0.12) % 104).toFixed(1) + 'px');
          const mid = r.top + r.height / 2 - innerHeight / 2;
          for (const m of floats) {
            m.el.style.setProperty('--my', (mid * m.f).toFixed(1) + 'px');
            m.el.style.setProperty('--mr', (m.r + mid * m.f * 0.03).toFixed(2) + 'deg');
          }
        }
        requestAnimationFrame(loop2);
      };
      requestAnimationFrame(loop2);
    }
  }

  /* ========================================================== tarjeta 3D */
  function cardMarkup() {
    const edges = [-1.35, -0.9, -0.45, 0, 0.45, 0.9, 1.35].map((z) => `<i class="tcard__edge" style="--z:${z}px"></i>`).join('');
    return `<div class="tcard">${edges}
      <div class="tcard__face tcard__face--front">
        <svg class="tcard__logo" viewBox="${vb0('sym-logo')}"><use href="#sym-logo"/></svg>
        <svg class="tcard__brand" viewBox="${vb0('sym-wordmark')}"><use href="#sym-wordmark"/></svg>
        <span class="tcard__tag">Transferencia</span>
        <i class="tcard__chip"></i>
        <div class="tcard__num"><small>CLABE interbancaria</small><b>${esc(CLABE_FMT)}</b></div>
        <div class="tcard__row"><div><small>Titular</small><b>${esc(PAY.holder)}</b></div><div><small>Banco</small><b>${esc(PAY.bank)}</b></div></div>
        <i class="tcard__holo"></i><i class="tcard__shine"></i>
      </div>
      <div class="tcard__face tcard__face--back">
        <i class="tcard__stripe"></i>
        <div class="tcard__sign"><svg viewBox="${vb0('sym-galleticas')}"><use href="#sym-galleticas"/></svg></div>
        <svg class="tcard__ig" viewBox="0 0 24 24"><use href="#i-ig"/></svg>
        <div class="tcard__back-text"><b>@${esc(D.instagram)}</b><span>Mándanos tu comprobante por DM<br>${esc(cap(daysText()))} · ${esc(hoursText())}</span></div>
        <i class="tcard__shine"></i>
      </div>
    </div>`;
  }

  // Inclina con el cursor, gira al arrastrar (con inercia), voltea con un toque y flota en reposo.
  function setupCard(scene) {
    scene.innerHTML = cardMarkup();
    const card = $('.tcard', scene);
    const s = { ry: RM ? 0 : -200, v: 0, target: 0, rx: 0, oy: 0, hx: 0, hy: 0, hover: 0, hoverOn: false, drag: null, vis: false, raf: 0, last: 0, t0: performance.now() };
    const set = (k, v) => card.style.setProperty(k, v);
    function frame(now) {
      const dt = Math.min(0.033, Math.max(0.001, (now - s.last) / 1000)); s.last = now;
      const t = (now - s.t0) / 1000;
      if (!s.drag) {
        if (RM) { s.ry = s.target; s.v = 0; } else { s.v += (150 * (s.target - s.ry) - 17 * s.v) * dt; s.ry += s.v * dt; }
      }
      s.hover += ((s.hoverOn ? 1 : 0) - s.hover) * Math.min(1, dt * 6);
      const idle = RM ? 0 : 1 - s.hover;
      const k = Math.min(1, dt * 8);
      s.rx += (s.hover * -s.hy * 14 + idle * (Math.sin(t * 0.9) * 4 - 3) - s.rx) * k;
      s.oy += (s.hover * s.hx * 18 + idle * Math.sin(t * 0.55) * 9 - s.oy) * k;
      const ry = s.ry + s.oy;
      let rel = ((ry % 360) + 540) % 360 - 180; // −180…180 respecto al frente
      if (rel > 90) rel -= 180; else if (rel < -90) rel += 180; // respecto a la cara visible
      set('--rx', s.rx.toFixed(2) + 'deg');
      set('--ry', ry.toFixed(2) + 'deg');
      set('--fy', (idle * Math.sin(t * 1.2) * 6).toFixed(2) + 'px');
      set('--gx', (50 - rel * 1.6).toFixed(1) + '%');
      set('--gy', (38 + s.rx * 3).toFixed(1) + '%');
      set('--hx', (50 + rel * 1.3).toFixed(1) + '%');
      set('--hy', (50 + s.rx * 2.4).toFixed(1) + '%');
      const moving = Math.abs(s.v) > 0.3 || Math.abs(s.target - s.ry) > 0.3 || Math.abs(s.hover - (s.hoverOn ? 1 : 0)) > 0.01 || !!s.drag;
      s.raf = (s.vis && !RM) || moving ? requestAnimationFrame(frame) : 0;
    }
    const kick = () => { if (!s.raf) { s.last = performance.now(); s.raf = requestAnimationFrame(frame); } };
    const api = {
      flip() { s.target = Math.round(s.target / 180) * 180 + 180; kick(); },
      spin() { if (!RM) { s.ry = s.target - 200; s.v = 0; } kick(); },
    };
    scene.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const now = performance.now();
      s.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, ry: s.ry, lx: e.clientX, lt: now, vel: 0, moved: false };
    });
    scene.addEventListener('pointermove', (e) => {
      if (FINE && !RM && e.pointerType === 'mouse') {
        const r = scene.getBoundingClientRect();
        s.hx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
        s.hy = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
        s.hoverOn = true; kick();
      }
      const d = s.drag; if (!d || d.id !== e.pointerId) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.moved) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        if (Math.abs(dy) > Math.abs(dx)) { s.drag = null; return; } // vertical: deja que la página haga scroll
        d.moved = true; d.x = e.clientX; d.ry = s.ry;
        try { scene.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        scene.classList.add('is-drag');
      }
      const now = performance.now();
      d.vel = lerp(d.vel, (e.clientX - d.lx) / Math.max(1, now - d.lt), 0.5);
      d.lx = e.clientX; d.lt = now;
      s.ry = d.ry + (e.clientX - d.x) * 0.5; s.v = 0;
      kick();
    });
    const end = (e) => {
      const d = s.drag; if (!d || d.id !== e.pointerId) return;
      s.drag = null; scene.classList.remove('is-drag');
      if (!d.moved) { if (e.type === 'pointerup') api.flip(); return; }
      const fling = clamp(d.vel * 500, -1400, 1400); // grados por segundo
      s.target = Math.round((s.ry + fling * 0.16) / 180) * 180;
      s.v = fling;
      kick();
    };
    scene.addEventListener('pointerup', end);
    scene.addEventListener('pointercancel', end);
    scene.addEventListener('pointerleave', () => { s.hoverOn = false; kick(); });
    scene.addEventListener('dragstart', (e) => e.preventDefault());
    // Empieza de espaldas y gira al entrar en pantalla.
    set('--ry', s.ry + 'deg');
    new IntersectionObserver(([en]) => { s.vis = en.isIntersecting; if (s.vis) kick(); }).observe(scene);
    return api;
  }

  const cards = {};
  function setupPay() {
    $$('[data-pay="clabe-fmt"]').forEach((e) => { e.textContent = CLABE_FMT; });
    $$('[data-pay="bank"]').forEach((e) => { e.textContent = PAY.bank; });
    $$('[data-pay="holder"]').forEach((e) => { e.textContent = PAY.holder; });
    $$('[data-origin]').forEach((e) => { e.textContent = DELIVERY.origin; });
    $$('[data-fee-list]').forEach((e) => { e.innerHTML = ZONES.map((z) => `<li><span>${esc(z.label)}</span><b>${feeText(z)}</b></li>`).join(''); });
    $$('[data-schedule-days]').forEach((e) => { e.textContent = daysText(); });
    $$('[data-schedule-hours]').forEach((e) => { e.textContent = hoursText(); });
    $$('[data-schedule-text]').forEach((e) => { e.textContent = `${cap(daysText())} · ${hoursText()}`; });
    $$('[data-schedule-sentence]').forEach((e) => { e.textContent = `Entregamos de ${daysText()}, de ${hoursText()}.`; });
    $$('[data-lead-days]').forEach((e) => { e.textContent = LARGE.leadDays; });
    const week = () => {
      const n = nowMX(), today = civil(n.y, n.mo, n.d).getUTCDay();
      $$('[data-week]').forEach((e) => { e.innerHTML = [1, 2, 3, 4, 5, 6, 0].map((d) => `<li class="${SCH.days.includes(d) ? 'is-on' : ''}${d === today ? ' is-today' : ''}">${DOW_S[d].slice(0, 2)}</li>`).join(''); });
    };
    $$('[data-large-text]').forEach((e) => {
      e.textContent = LARGE.minTotal > 0 ? `Si tu pedido es de ${money(LARGE.minTotal)} o más, pídelo con mínimo ${LARGE.leadDays} días de anticipación.` : `Pídelos con mínimo ${LARGE.leadDays} días de anticipación.`;
    });
    const status = () => {
      const st = openStatus();
      $$('[data-open-status]').forEach((e) => { e.textContent = st.text; e.classList.toggle('is-closed', !st.open); e.hidden = false; });
      const note = $('.drawer__note');
      if (note) note.textContent = st.open ? 'Te confirmamos disponibilidad y entrega por mensaje.' : `Estamos fuera de horario: te respondemos ${st.when ? st.when + ' ' : ''}desde ${lasTime(OPEN)}.`;
    };
    week(); status();
    setInterval(() => { week(); status(); }, 60000);

    const main = $('.pay [data-tcard]'), mini = $('#viewSent [data-tcard]');
    if (main) cards.main = setupCard(main);
    if (mini) cards.mini = setupCard(mini);
    const flipBtn = $('[data-flip]');
    if (flipBtn && cards.main) flipBtn.addEventListener('click', () => cards.main.flip());

    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-copy-clabe]'); if (!b) return;
      copyText(CLABE);
      toast(`CLABE copiada: ${CLABE_FMT}`);
      if (!b.dataset.html) { b.dataset.html = b.innerHTML; b.style.minWidth = b.offsetWidth + 'px'; }
      b.innerHTML = '<svg aria-hidden="true"><use href="#i-check"/></svg> ¡Copiada!';
      clearTimeout(b._t);
      b._t = setTimeout(() => { b.innerHTML = b.dataset.html; b.style.minWidth = ''; delete b.dataset.html; }, 2000);
    });
  }

  /* =============================================================== drawer */
  const drawer = $('#drawer');
  const panel = $('.drawer__panel', drawer);
  const form = $('#orderForm');
  let lastFocus = null;
  const FKEY = 'gca-form-v1';
  const dayList = $('#dayList'), timeSel = $('#timeSelect');
  $('#zoneList').innerHTML = ZONES.map((z) => `<label class="zone"><input type="radio" name="zone" value="${esc(z.id)}"><span class="zone__box"><b>${esc(z.label)}</b><small>${feeText(z)}</small></span></label>`).join('');
  const zoneVal = () => { const c = $('input[name="zone"]:checked', form); return c ? c.value : ''; };
  const setZone = (id) => { const r = $$('input[name="zone"]', form).find((x) => x.value === id); if (r) r.checked = true; };
  let pendingTime = '';
  try {
    const saved = JSON.parse(localStorage.getItem(FKEY) || '{}');
    ['name', 'address', 'refs', 'notes', 'date'].forEach((k) => { if (typeof saved[k] === 'string' && form.elements[k]) form.elements[k].value = saved[k]; });
    if (saved.zone) setZone(saved.zone);
    pendingTime = typeof saved.time === 'string' ? saved.time : '';
  } catch (e) { /* ignore */ }
  function saveForm() {
    try { localStorage.setItem(FKEY, JSON.stringify(Object.fromEntries(new FormData(form)))); } catch (e) { /* ignore */ }
  }
  const clearError = (el) => { const f = el && el.closest('.field'); if (f) f.classList.remove('is-error'); };
  form.addEventListener('input', (e) => { clearError(e.target); saveForm(); });
  form.addEventListener('change', (e) => { clearError(e.target); if (e.target.name === 'zone') syncOrder(); saveForm(); });
  form.addEventListener('submit', (e) => e.preventDefault());

  // Horas de entrega de un día (hoy solo las que aún dan tiempo).
  function slotsFor(dt) {
    const n = nowMX(), today = isoDate(dt) === isoDate(civil(n.y, n.mo, n.d)), out = [];
    for (let m = OPEN; m <= CLOSE; m += STEP) if (!today || m >= n.min + (SCH.sameDayNoticeMinutes | 0)) out.push(m);
    return out;
  }
  // Próximos días de entrega (martes a sábado por defecto).
  function deliveryDays() {
    const n = nowMX(), today = civil(n.y, n.mo, n.d), out = [];
    for (let i = 0; out.length < 12 && i < 60; i++) {
      const dt = addDays(today, i);
      if (!SCH.days.includes(dt.getUTCDay()) || (i === 0 && !slotsFor(dt).length)) continue;
      out.push({ dt, i });
    }
    return out;
  }
  function renderDays() {
    const input = form.elements.date, min = isLarge() ? LARGE.leadDays : 0;
    const days = deliveryDays().map((d) => ({ ...d, iso: isoDate(d.dt), ok: d.i >= min }));
    if (input.value && !days.some((d) => d.ok && d.iso === input.value)) input.value = '';
    dayList.innerHTML = days.map((d) => {
      const top = d.i === 0 ? 'Hoy' : d.i === 1 ? 'Mañana' : DOW_S[d.dt.getUTCDay()];
      return `<button type="button" class="day" data-date="${d.iso}" aria-pressed="${d.iso === input.value}"${d.ok ? '' : ' disabled'} aria-label="${cap(longDate(d.dt))}${d.ok ? '' : ', no disponible para pedidos grandes'}"><small>${top}</small><b>${d.dt.getUTCDate()}</b><small>${MON[d.dt.getUTCMonth()].slice(0, 3)}</small></button>`;
    }).join('');
    const notice = $('#largeNotice');
    notice.hidden = !min;
    if (min) notice.textContent = `Tu pedido es de ${money(LARGE.minTotal)} o más, así que es un pedido grande: elige una fecha con mínimo ${LARGE.leadDays} días de anticipación.`;
    renderTimes();
  }
  function renderTimes() {
    const date = parseISO(form.elements.date.value), want = timeSel.value || pendingTime;
    if (!date) { timeSel.innerHTML = '<option value="">Primero elige el día</option>'; timeSel.disabled = true; return; }
    const slots = slotsFor(date).map(hhmm);
    timeSel.innerHTML = '<option value="">Elige una hora</option>' + slots.map((v) => `<option value="${v}">${fmtTime(toMin(v), true)}</option>`).join('');
    timeSel.disabled = false;
    if (want && slots.includes(want)) timeSel.value = want;
    pendingTime = '';
  }
  dayList.addEventListener('click', (e) => {
    const b = e.target.closest('.day'); if (!b || b.disabled) return;
    form.elements.date.value = b.dataset.date;
    $$('.day', dayList).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    clearError(b);
    renderTimes();
    saveForm();
  });
  let wasLarge = isLarge();
  function syncOrder() {
    const z = zoneById(zoneVal()), fee = z ? z.fee : 0, el = $('#shipFee');
    el.textContent = z ? (z.fee ? money(z.fee) : 'Sin costo extra') : 'Elige tu zona';
    el.classList.toggle('is-pending', !z);
    $('#grandTotal').textContent = money(Cart.total() + fee);
    if (isLarge() !== wasLarge) { wasLarge = !wasLarge; renderDays(); saveForm(); }
  }
  const grandTotal = () => { const z = zoneById(zoneVal()); return Cart.total() + (z ? z.fee : 0); };

  // "Calcular con mi ubicación": distancia en línea recta a Coapa, solo en el navegador.
  const geoBtn = $('#geoBtn'), geoOut = $('#geoOut');
  if (geoBtn && navigator.geolocation && Number.isFinite(+DELIVERY.lat) && Number.isFinite(+DELIVERY.lng) && ZONES.length > 1) {
    geoBtn.hidden = false;
    geoBtn.addEventListener('click', () => {
      geoBtn.setAttribute('aria-busy', 'true');
      geoOut.hidden = false; geoOut.textContent = 'Buscando tu ubicación…';
      navigator.geolocation.getCurrentPosition((pos) => {
        geoBtn.removeAttribute('aria-busy');
        const km = kmBetween(+DELIVERY.lat, +DELIVERY.lng, pos.coords.latitude, pos.coords.longitude);
        const z = ZONES.find((x) => Number.isFinite(x.maxKm) && km < x.maxKm) || ZONES[ZONES.length - 1];
        setZone(z.id); clearError(geoBtn); syncOrder(); saveForm();
        geoOut.innerHTML = `Estás a unos <b>${km.toLocaleString('es-MX', { maximumFractionDigits: 1 })} km</b> de ${esc(DELIVERY.origin.split(',')[0])} en línea recta. Elegimos tu zona; cámbiala si la entrega es en otro lugar.`;
      }, () => {
        geoBtn.removeAttribute('aria-busy');
        geoOut.textContent = 'No pudimos ver tu ubicación. Elige tu zona y te la confirmamos por mensaje.';
      }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 });
    });
  }

  function drawEdge() {
    const svg = $('#drawerEdge'), path = $('path', svg);
    const w = svg.clientWidth || panel.offsetWidth + 22, h = svg.clientHeight || panel.offsetHeight;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    let d = '';
    const lam = 92, amp = 9;
    const xAt = (y) => (13 + amp * Math.sin((y / lam) * Math.PI * 2)).toFixed(1);
    for (let y = 0; y < h; y += 6) d += (d ? 'L' : 'M') + xAt(y) + ' ' + y;
    d += `L${xAt(h)} ${h}L${w} ${h}L${w} 0Z`;
    path.setAttribute('d', d);
  }
  function renderLines() {
    const lines = Cart.lines();
    const ul = $('#cartLines');
    drawer.classList.toggle('is-empty', !lines.length);
    $('#cartEmpty').hidden = !!lines.length;
    ul.innerHTML = lines.map((l) => `
      <li class="line" data-id="${l.p.id}">
        <div class="line__img"><img src="${IMG(l.p.img)}" alt="" width="${SIZES[l.p.img][0]}" height="${SIZES[l.p.img][1]}" loading="lazy"></div>
        <div><span class="line__name">${esc(l.p.name)}</span><span class="line__sub">${money(l.p.price)}${l.p.unit ? ' · ' + esc(l.p.unit) : ''} · ${money(l.sub)}</span></div>
        <div class="stepper" role="group" aria-label="Cantidad de ${esc(l.p.name)}">
          <button type="button" data-dec aria-label="Quitar ${esc(l.p.name)}"><svg aria-hidden="true"><use href="#i-minus"/></svg></button>
          <output>${l.qty}</output>
          <button type="button" data-inc aria-label="Agregar ${esc(l.p.name)}"><svg aria-hidden="true"><use href="#i-plus"/></svg></button>
        </div>
      </li>`).join('');
    const wa = $('#sendWa');
    wa.hidden = !String(D.whatsapp || '').replace(/\D/g, '');
  }
  $('#cartLines').addEventListener('click', (e) => {
    const b = e.target.closest('[data-inc],[data-dec]'); if (!b) return;
    const id = b.closest('.line').dataset.id;
    Cart.add(id, b.hasAttribute('data-inc') ? 1 : -1);
  });

  function openDrawer() {
    lastFocus = document.activeElement;
    showView('cart');
    renderLines();
    renderDays();
    syncOrder();
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(drawEdge);
    lockScroll(true);
    setTimeout(() => { const f = $('[data-close-cart].icon-btn', drawer); if (f) f.focus({ preventScroll: true }); }, 60);
  }
  function closeDrawer() {
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    lockScroll(false);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  function showView(v) {
    $('#viewCart').hidden = v !== 'cart';
    $('#viewSent').hidden = v !== 'sent';
    drawer.classList.toggle('is-sent', v === 'sent');
  }
  document.addEventListener('click', (e) => {
    const o = e.target.closest('[data-open-cart]'); if (o) { e.preventDefault(); openDrawer(); return; }
    const c = e.target.closest('[data-close-cart]');
    if (c) { closeDrawer(); if (c.getAttribute('href') === '#menu') { e.preventDefault(); scrollToTarget('#menu'); } }
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (drawer.classList.contains('is-open')) closeDrawer(); if (mmenu.classList.contains('is-open')) toggleMenu(false); }
    if (e.key === 'Tab' && drawer.classList.contains('is-open')) {
      const f = $$('button:not([disabled]), a[href], input:not([type="hidden"]), select:not([disabled]), textarea, summary', panel).filter((el) => el.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  function buildMessage() {
    const v = (n) => (form.elements[n] ? String(form.elements[n].value).trim() : '');
    const z = zoneById(zoneVal()), date = parseISO(v('date')), time = timeSel.disabled ? '' : v('time');
    const lines = Cart.lines().map((l) => `• ${l.qty} × ${l.p.name}${l.p.unit ? ` (${l.p.unit})` : ''} — ${money(l.sub)}`);
    let m = `¡Hola Galletica! Quiero hacer un pedido:\n\n${lines.join('\n')}\n\nProductos: ${money(Cart.total())}`;
    if (z) m += `\nEnvío (${z.short || z.label}): ${z.fee ? money(z.fee) : 'sin costo extra'}`;
    m += `\nTotal: ${money(grandTotal())}`;
    const when = date ? cap(longDate(date)) + (time ? `, ${fmtTime(toMin(time), true)}` : '') : '';
    const extra = [['Entrega', when], ['Nombre', v('name')], ['Dirección', v('address')], ['Referencias', v('refs')], ['Notas', v('notes')]].filter((x) => x[1]);
    if (extra.length) m += '\n\n' + extra.map(([k, val]) => `${k}: ${val}`).join('\n');
    m += '\n\nPago: por transferencia. Te mando el comprobante por aquí.';
    return m;
  }
  function validate() {
    const checks = [
      ['name', () => form.elements.name.value.trim(), () => form.elements.name],
      ['address', () => form.elements.address.value.trim(), () => form.elements.address],
      ['zone', zoneVal, () => $('input[name="zone"]', form)],
      ['date', () => form.elements.date.value, () => $('.day:not(:disabled)', dayList)],
      ['time', () => !timeSel.disabled && timeSel.value, () => timeSel],
    ];
    let first = null;
    for (const [n, ok, target] of checks) {
      const bad = !ok();
      $(`[data-field="${n}"]`, form).classList.toggle('is-error', bad);
      if (bad && !first) first = target();
    }
    if (first) { first.focus({ preventScroll: true }); first.scrollIntoView({ block: 'center', behavior: RM ? 'auto' : 'smooth' }); return false; }
    return true;
  }
  function copyText(text) {
    let ok = false;
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
      ok = document.execCommand('copy'); ta.remove();
    } catch (e) { ok = false; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).catch(() => {});
    return ok;
  }
  $('#sendIg').addEventListener('click', () => {
    if (!Cart.count()) return;
    if (!validate()) return;
    const msg = buildMessage();
    copyText(msg);
    window.open(IG_DM, '_blank', 'noopener');
    $('#sentMsg').textContent = msg;
    $('#sentTotal').textContent = money(grandTotal());
    showView('sent');
    $('#drawerBody').scrollTop = 0;
    if (cards.mini) cards.mini.spin();
  });
  $('#sendWa').addEventListener('click', (e) => {
    if (!Cart.count() || !validate()) { e.preventDefault(); return; }
    const num = String(D.whatsapp).replace(/\D/g, '');
    e.currentTarget.href = `https://wa.me/${num}?text=${encodeURIComponent(buildMessage())}`;
  });
  $('#copyOrder').addEventListener('click', () => {
    if (!Cart.count()) return;
    copyText(buildMessage());
    toast('Pedido copiado. Pégalo en el chat de Instagram.');
  });
  $('#backToCart').addEventListener('click', () => showView('cart'));
  addEventListener('resize', () => { if (drawer.classList.contains('is-open')) drawEdge(); });

  /* ================================================================ phone */
  function setupPhone() {
    const text = $('#phoneText'), typing = $('#phoneTyping'), phone = $('#phone');
    let visible = false, timer = null, typed = '';
    const sample = () => {
      const lines = Cart.lines();
      const use = lines.length ? lines : [{ p: byId.besitos, qty: 2, sub: byId.besitos.price * 2 }, { p: byId['xoxo-bowl'], qty: 1, sub: byId['xoxo-bowl'].price }].filter((l) => l.p);
      const total = use.reduce((a, l) => a + l.sub, 0);
      return `¡Hola Galletica! Quiero hacer un pedido:\n${use.map((l) => `• ${l.qty} × ${l.p.name}`).join('\n')}\nTotal: ${money(total)}`;
    };
    const play = () => {
      clearInterval(timer);
      const full = sample();
      if (full === typed && text.textContent === full) return;
      typed = full; typing.classList.remove('is-on');
      if (RM) { text.textContent = full; typing.classList.add('is-on'); return; }
      let i = 0; text.textContent = '';
      timer = setInterval(() => {
        i += 2; text.textContent = full.slice(0, i);
        if (i >= full.length) { clearInterval(timer); setTimeout(() => typing.classList.add('is-on'), 700); }
      }, 28);
    };
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) play(); }, { threshold: 0.4 }).observe(phone);
    let deb;
    Cart.on(() => { clearTimeout(deb); deb = setTimeout(() => { if (visible) play(); else typed = ''; }, 500); });
  }

  /* ============================================================== reviews */
  function setupReviews() {
    const list = (D.reviews || []).filter((r) => r && r.text);
    if (!list.length) return;
    const track = $('#refsTrack');
    track.innerHTML = list.map((r) => `<blockquote class="ref"><p>${esc(r.text)}</p><footer><b>${esc(r.name || '')}</b>${r.product ? `<span>${esc(r.product)}</span>` : ''}</footer></blockquote>`).join('');
    track.hidden = false;
    $('#refsLede').textContent = 'Lo que nos escriben después de cada pedido. ¿Ya probaste? Mándanos tu reseña por DM.';
  }

  /* ========================================================== nav + scroll */
  const nav = $('#nav');
  const mmenu = $('#mmenu');
  const burger = $('#burger');
  let navSolid = false, lenis = null;

  function lockScroll(on) {
    if (lenis) on ? lenis.stop() : lenis.start();
    document.body.style.overflow = on ? 'hidden' : '';
  }
  function toggleMenu(open) {
    mmenu.classList.toggle('is-open', open);
    root.classList.toggle('mmenu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    mmenu.setAttribute('aria-hidden', String(!open));
    lockScroll(open);
  }
  burger.addEventListener('click', () => toggleMenu(!mmenu.classList.contains('is-open')));

  function scrollToTarget(sel) {
    const el = typeof sel === 'string' ? $(sel) : sel;
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset: sel === '#inicio' ? 0 : -10, duration: 1.4 });
    else el.scrollIntoView({ behavior: RM ? 'auto' : 'smooth' });
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.hasAttribute('data-close-cart')) return;
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const el = $(id); if (!el) return;
    e.preventDefault();
    if (mmenu.classList.contains('is-open')) { toggleMenu(false); setTimeout(() => scrollToTarget(id), 350); }
    else scrollToTarget(id);
  });

  function setupNav() {
    let lastY = scrollY;
    const onScroll = () => {
      const y = scrollY, hH = hero.offsetHeight;
      const solid = y > hH - 90;
      if (solid !== navSolid) {
        navSolid = solid; nav.classList.toggle('is-solid', solid);
        const meta = $('meta[name="theme-color"]'); if (meta) meta.content = solid ? '#FFFAEE' : SLIDES[cur].look.bg;
      }
      const hide = y > hH && y > lastY + 4 && !mmenu.classList.contains('is-open');
      if (y < lastY - 4 || y < hH) nav.classList.remove('is-hidden'); else if (hide) nav.classList.add('is-hidden');
      lastY = y;
    };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    const links = $$('.nav__links a');
    const map = new Map(links.map((a) => [a.getAttribute('href'), a]));
    const io = new IntersectionObserver((ens) => {
      ens.forEach((en) => { const a = map.get('#' + en.target.id); if (a) a.classList.toggle('is-active', en.isIntersecting); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    ['menu', 'como-pedir', 'pago', 'referencias'].forEach((id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }

  function setupReveal() {
    const els = $$('.reveal');
    if (RM || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('is-in')); return; }
    const io = new IntersectionObserver((ens) => {
      ens.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
    els.forEach((e) => io.observe(e));
  }

  function setupLenis() {
    if (RM || !window.Lenis) return;
    lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 1 });
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }

  /* =============================================================== loader */
  function entrance() {
    const seq = [[nav, 0], [$('[data-f="kicker"]', info), 0.15], [$('[data-f="title"]', info), 0.25], [$('[data-f="desc"]', info), 0.35], [$('[data-f="ctas"]', info), 0.45], [$('.hero__ctrl'), 0.55], [$('.hero__side'), 0.6]];
    seq.forEach(([el, d]) => { if (el) el.style.transitionDelay = d + 's'; });
    root.classList.remove('is-pre');
    introAnimation();
    setTimeout(() => seq.forEach(([el]) => { if (el) el.style.transitionDelay = ''; }), 1800);
  }
  function runLoader() {
    const loader = $('#loader');
    const full = root.classList.contains('is-loading');
    const quick = root.classList.contains('is-loading-quick');
    if (!full && !quick) { root.classList.remove('is-pre'); return; }
    const introImg = new Image(); introImg.src = IMG('p-intro');
    const ready = Promise.all([
      document.fonts ? document.fonts.ready : Promise.resolve(),
      introImg.decode ? introImg.decode().catch(() => {}) : Promise.resolve(),
    ]);
    const finish = () => {
      loader.classList.add('is-out');
      setTimeout(entrance, quick ? 150 : 420);
      setTimeout(() => { root.classList.remove('is-loading', 'is-loading-quick'); loader.classList.remove('is-out', 'is-drawing'); }, 1100);
      try { sessionStorage.setItem('gca-seen', '1'); } catch (e) { /* ignore */ }
    };
    if (quick) {
      Promise.race([ready, new Promise((r) => setTimeout(r, 1200))]).then(() => setTimeout(finish, 150));
      return;
    }
    const svg = $('#loaderLogo');
    svg.innerHTML = $('#sym-logo').innerHTML;
    const letters = $('.logo-letters', svg);
    try { const len = letters.getTotalLength(); letters.style.strokeDasharray = len; letters.style.strokeDashoffset = len; } catch (e) { /* ignore */ }
    requestAnimationFrame(() => requestAnimationFrame(() => loader.classList.add('is-drawing')));
    const count = $('#loaderCount'), t0 = performance.now(), MIN = 1700;
    let done = false;
    ready.then(() => { done = true; });
    const tick = (now) => {
      const t = clamp((now - t0) / MIN, 0, 1);
      const shown = done ? t : Math.min(t, 0.9);
      count.textContent = String(Math.round(shown * 100)).padStart(3, '0');
      if (shown < 1) requestAnimationFrame(tick); else finish();
    };
    requestAnimationFrame(tick);
    setTimeout(() => { done = true; }, 3200); // never wait forever
  }

  /* ================================================================= boot */
  setupSlider();
  setupTicker();
  renderMenu();
  setupCardShape();
  setupPhone();
  setupReviews();
  setupPay();
  renderDays();
  syncOrder();
  setupNav();
  setupReveal();
  setupLenis();
  syncTotals();
  Cart.on((id) => { syncMenu(id); syncTotals(); syncOrder(); if (drawer.classList.contains('is-open') && !drawer.classList.contains('is-sent')) renderLines(); });
  runLoader();
  window.__gcaReady = true;
})();
