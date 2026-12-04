/* Bestin Raju — portfolio v3
   Scroll-linked 3D depth. All motion is transform/opacity, computed once per
   animation frame from cached layout positions (no layout thrash, no lerped
   scroll, so the page never lags behind the scrollbar). */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = t => t * t * (3 - 2 * t);

  /* ---------- extruded "BR" monogram ---------- */
  const mono = $('#mono');
  if (mono) {
    const LAYERS = 18;
    for (let i = LAYERS - 1; i >= 0; i--) {
      const s = document.createElement('span');
      s.textContent = 'BR';
      const t = i / (LAYERS - 1);
      s.style.transform = `translateZ(${40 - i * 3}px)`;
      if (i === 0) {
        s.style.color = '#141414';
      } else {
        // vermilion side walls getting darker toward the back
        const l = 58 - t * 26;
        s.style.color = `hsl(14 76% ${l}%)`;
      }
      mono.appendChild(s);
    }
  }

  /* ---------- cached layout ---------- */
  const progressBar = $('.progress span');
  const nav = $('.nav');
  const stage = $('#stage');
  const stageWrap = $('.stage-wrap');
  const heroCopy = $('.hero-copy');
  const hero = $('.hero');
  const timeline = $('#timeline');
  const speedEls = $$('[data-speed]').map(el => ({ el, k: +el.dataset.speed, top: 0, h: 0 }));
  const xEls = $$('[data-xspeed]').map(el => ({ el, k: +el.dataset.xspeed, top: 0, h: 0 }));
  const reveals = $$('.r3d').map(el => ({ el, top: 0, last: -1 }));
  let vh = innerHeight, docH = 0, tlTop = 0, tlH = 0, heroH = 0;

  const absTop = el => { let t = 0; while (el) { t += el.offsetTop; el = el.offsetParent; } return t; };

  function measure() {
    vh = innerHeight;
    docH = document.documentElement.scrollHeight;
    heroH = hero ? hero.offsetHeight : vh;
    for (const o of speedEls) { o.top = absTop(o.el); o.h = o.el.offsetHeight; }
    for (const o of xEls) { o.top = absTop(o.el.parentElement); o.h = o.el.parentElement.offsetHeight; }
    for (const o of reveals) o.top = absTop(o.el);
    if (timeline) { tlTop = absTop(timeline); tlH = timeline.offsetHeight; }
    requestScroll();
  }

  /* ---------- mouse state for the hero stage (eased) ---------- */
  let mx = 0, my = 0, tx = 0, ty = 0, scrollY0 = scrollY;
  let raf = 0;

  function frame() {
    raf = 0;
    const y = scrollY;
    scrollY0 = y;
    const mobile = innerWidth < 720;
    const mult = mobile ? 0.5 : 1;

    // progress + nav border
    if (progressBar) progressBar.style.transform = `scaleX(${clamp(y / Math.max(1, docH - vh))})`;
    if (nav) nav.classList.toggle('scrolled', y > 10);

    if (!reduce) {
      // vertical parallax
      for (const o of speedEls) {
        const center = o.top + o.h / 2 - y - vh / 2;
        if (center > vh * 1.5 || center < -vh * 1.5 - o.h) continue;
        o.el.style.transform = o.el.classList.contains('hero-grid-bg')
          ? `perspective(900px) rotateX(38deg) translate3d(0, ${(-6 + y * o.k * mult / 10).toFixed(2)}%, 0)`
          : `translate3d(0, ${(y * o.k * mult).toFixed(1)}px, 0)`;
      }
      // horizontal drift for the giant background words
      for (const o of xEls) {
        const rel = (o.top - y) - vh;            // section start relative to viewport bottom
        if (rel > vh || rel < -o.h - vh * 2) continue;
        o.el.style.transform = `translate3d(${(rel * o.k * mult).toFixed(1)}px, 0, 0)`;
      }
      // 3D reveal progress
      for (const o of reveals) {
        const fromBottom = vh - (o.top - y);      // px the element's top has risen into view
        const p = smooth(clamp(fromBottom / (vh * 0.55)));
        const q = Math.round(p * 1000) / 1000;
        if (q !== o.last) { o.el.style.setProperty('--p', q); o.last = q; }
      }
      // hero stage: mouse tilt + scroll push-back
      if (stage) {
        // fly-through: as the hero scrolls away the character comes toward you and fades
        const hp = clamp(y / (heroH * 0.85));
        tx += (mx - tx) * 0.08;
        ty += (my - ty) * 0.08;
        stage.style.setProperty('--sry', `${(tx * 14).toFixed(2)}deg`);
        stage.style.setProperty('--srx', `${(-ty * 9 + hp * 8).toFixed(2)}deg`);
        stage.style.setProperty('--sz', `${(hp * 240).toFixed(1)}px`);
        if (stageWrap) stageWrap.style.opacity = (1 - smooth(clamp(hp * 1.25))).toFixed(3);
        if (heroCopy) heroCopy.style.opacity = (1 - smooth(clamp(hp * 1.4))).toFixed(3);
        if (Math.abs(mx - tx) > 0.001 || Math.abs(my - ty) > 0.001) requestScroll();
      }
    }

    // timeline fill
    if (timeline) {
      const f = clamp((y + vh * 0.6 - tlTop) / tlH);
      timeline.style.setProperty('--fill', f.toFixed(3));
    }
  }

  function requestScroll() { if (!raf) raf = requestAnimationFrame(frame); }

  addEventListener('scroll', requestScroll, { passive: true });
  addEventListener('resize', measure);
  addEventListener('load', measure);
  if (document.fonts) document.fonts.ready.then(measure);
  if ('ResizeObserver' in window) new ResizeObserver(() => measure()).observe(document.body);

  if (finePointer && !reduce) {
    addEventListener('pointermove', e => {
      mx = e.clientX / innerWidth - 0.5;
      my = e.clientY / innerHeight - 0.5;
      if (scrollY0 < heroH) requestScroll();
    }, { passive: true });
  }

  /* ---------- tilt project mockups toward the pointer ---------- */
  if (finePointer && !reduce) {
    for (const host of $$('[data-tilt]')) {
      const target = $('.shot-in, .phone, .win', host);
      if (!target) continue;
      host.addEventListener('pointermove', e => {
        const r = host.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const yv = (e.clientY - r.top) / r.height - 0.5;
        target.style.setProperty('--ry', `${(x * 14).toFixed(2)}deg`);
        target.style.setProperty('--rx', `${(-yv * 10).toFixed(2)}deg`);
      });
      host.addEventListener('pointerleave', () => {
        target.style.setProperty('--ry', '0deg');
        target.style.setProperty('--rx', '0deg');
      });
    }
  }

  /* ---------- count-up stats ---------- */
  const nums = $$('[data-count]');
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver(entries => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        io.unobserve(en.target);
        const el = en.target, end = +el.dataset.count, suf = el.dataset.suffix || '';
        const dec = String(el.dataset.count).includes('.') ? 1 : 0;
        const t0 = performance.now(), dur = 1400;
        const tick = now => {
          const t = clamp((now - t0) / dur);
          const e = 1 - Math.pow(1 - t, 3);
          el.textContent = (end * e).toFixed(dec) + suf;
          if (t < 1) requestAnimationFrame(tick);
        };
        el.textContent = (0).toFixed(dec) + suf;
        requestAnimationFrame(tick);
      }
    }, { threshold: 0.6 });
    nums.forEach(n => io.observe(n));
  }

  /* ---------- active nav link ---------- */
  const links = $$('.nav nav a[href^="#"]');
  if ('IntersectionObserver' in window) {
    const map = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
    const so = new IntersectionObserver(entries => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        links.forEach(a => a.classList.remove('active'));
        const a = map.get(en.target.id);
        if (a && !a.classList.contains('nav-cta')) a.classList.add('active');
      }
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach(s => so.observe(s));
  }

  /* ================= WONDERLAND DEPTH FIELD =================
     A fixed canvas behind the page: soft colour orbs far away, sparkles,
     rings and confetti closer. Each shape has a depth z (0..1); nearer shapes
     move more with scroll and the mouse, which is what makes the page feel deep.
     The field wraps vertically, so it never runs out however long the page is. */
  const cv = $('#wonder');
  if (cv && cv.getContext) {
    const ctx = cv.getContext('2d');
    const COLORS = ['#e4572e', '#2b59c3', '#e9b44c', '#3bb39a', '#8e6cdf'];
    const DPR = Math.min(devicePixelRatio || 1, 1.5);
    let W = 0, H = 0, parts = [], sprites = {};
    let wmx = 0, wmy = 0, wtx = 0, wty = 0, spotX = -999, spotY = -999, sx = -999, sy = -999;
    const spot = $('.spot');

    const orbSprite = col => {
      if (sprites[col]) return sprites[col];
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      gr.addColorStop(0, col + '55'); gr.addColorStop(0.45, col + '22'); gr.addColorStop(1, col + '00');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
      return (sprites[col] = c);
    };
    const rnd = (a, b) => a + Math.random() * (b - a);
    const pick = arr => arr[(Math.random() * arr.length) | 0];

    function build() {
      W = innerWidth; H = innerHeight;
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
      cv.style.width = W + 'px'; cv.style.height = H + 'px';
      const small = W < 720;
      const n = Math.round(clamp((W * H) / (small ? 26000 : 19000), 24, 90));
      parts = [];
      for (let i = 0; i < (small ? 4 : 7); i++) {
        parts.push({ t: 'orb', x: rnd(0, W), y: rnd(0, H * 2), z: rnd(0.08, 0.3), r: rnd(160, small ? 220 : 340),
          c: pick(COLORS), ph: rnd(0, 6.3), sp: rnd(0.05, 0.12), amp: rnd(20, 60) });
      }
      const kinds = ['dot', 'dot', 'ring', 'plus', 'square', 'star', 'star', 'tri'];
      for (let i = 0; i < n; i++) {
        const z = rnd(0.25, 1);
        parts.push({ t: pick(kinds), x: rnd(0, W), y: rnd(0, H * 2), z, s: rnd(3, 9) * (0.55 + z * 0.7),
          c: pick(COLORS), a: rnd(0.25, 0.6) * (0.5 + z * 0.5), ph: rnd(0, 6.3), sp: rnd(0.2, 0.6),
          amp: rnd(6, 22), rot: rnd(0, 6.3), vr: rnd(-0.6, 0.6) });
      }
    }

    function shape(p, x, y, alpha, t) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = ctx.strokeStyle = p.c;
      const s = p.s, r = p.rot + t * p.vr;
      switch (p.t) {
        case 'dot': ctx.beginPath(); ctx.arc(x, y, s * 0.55, 0, 6.283); ctx.fill(); break;
        case 'ring': ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y, s, 0, 6.283); ctx.stroke(); break;
        case 'plus':
          ctx.save(); ctx.translate(x, y); ctx.rotate(r); ctx.lineWidth = 2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-s, 0); ctx.lineTo(s, 0); ctx.moveTo(0, -s); ctx.lineTo(0, s); ctx.stroke(); ctx.restore(); break;
        case 'square':
          ctx.save(); ctx.translate(x, y); ctx.rotate(r); ctx.fillRect(-s * 0.6, -s * 0.6, s * 1.2, s * 1.2); ctx.restore(); break;
        case 'tri':
          ctx.save(); ctx.translate(x, y); ctx.rotate(r); ctx.beginPath();
          ctx.moveTo(0, -s); ctx.lineTo(s * 0.87, s * 0.5); ctx.lineTo(-s * 0.87, s * 0.5); ctx.closePath(); ctx.fill(); ctx.restore(); break;
        case 'star': { // four-point sparkle that twinkles
          const k = 0.6 + 0.4 * Math.sin(t * 2.2 + p.ph);
          ctx.globalAlpha = alpha * k;
          ctx.save(); ctx.translate(x, y); ctx.rotate(r * 0.3); const L = s * 1.3 * (0.8 + 0.2 * k), w = s * 0.28;
          ctx.beginPath(); ctx.moveTo(0, -L); ctx.quadraticCurveTo(w, -w, L, 0); ctx.quadraticCurveTo(w, w, 0, L);
          ctx.quadraticCurveTo(-w, w, -L, 0); ctx.quadraticCurveTo(-w, -w, 0, -L); ctx.fill(); ctx.restore(); break;
        }
      }
    }

    function draw(now) {
      const t = now / 1000, scr = scrollY;
      wtx += (wmx - wtx) * 0.06; wty += (wmy - wty) * 0.06;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const span = H * 2, margin = 200;
      for (const p of parts) {
        const drift = reduce ? 0 : Math.sin(t * p.sp + p.ph) * p.amp;
        const depthScroll = scr * (0.15 + p.z * 0.75);
        let y = ((p.y - depthScroll + drift * 0.6) % span + span) % span - margin;
        if (y > H + margin) continue;
        const x = p.x + drift - wtx * 70 * p.z;
        y -= wty * 50 * p.z;
        if (p.t === 'orb') {
          ctx.globalAlpha = 1;
          const d = p.r * 2;
          ctx.drawImage(orbSprite(p.c), x - p.r, y - p.r, d, d);
        } else {
          shape(p, x, y, p.a, reduce ? 0 : t);
        }
      }
      ctx.globalAlpha = 1;
      if (spot && spotX > -999) {
        sx += (spotX - sx) * 0.12; sy += (spotY - sy) * 0.12;
        spot.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
      }
      if (!reduce && !document.hidden) requestAnimationFrame(draw); else running = false;
    }
    let running = false;
    const start = () => { if (!running) { running = true; requestAnimationFrame(draw); } };

    build();
    addEventListener('resize', () => { build(); if (reduce) requestAnimationFrame(draw); });
    if (reduce) {
      requestAnimationFrame(draw);
      addEventListener('scroll', () => requestAnimationFrame(draw), { passive: true });
    } else {
      start();
      document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
    }
    if (finePointer) {
      addEventListener('pointermove', e => {
        wmx = e.clientX / innerWidth - 0.5; wmy = e.clientY / innerHeight - 0.5;
        if (spotX === -999) { sx = e.clientX; sy = e.clientY; }
        spotX = e.clientX; spotY = e.clientY;
        if (spot) spot.classList.add('on');
      }, { passive: true });
    }
  }

  measure();
})();
