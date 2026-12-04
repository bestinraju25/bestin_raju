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
        const hp = clamp(y / heroH);
        tx += (mx - tx) * 0.08;
        ty += (my - ty) * 0.08;
        stage.style.setProperty('--sry', `${(-18 + tx * 22 + hp * 30).toFixed(2)}deg`);
        stage.style.setProperty('--srx', `${(8 - ty * 14 + hp * 28).toFixed(2)}deg`);
        stage.style.setProperty('--sz', `${(-hp * 260).toFixed(1)}px`);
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

  measure();
})();
