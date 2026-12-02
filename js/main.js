// Keplys landing: entrance motion, scroll reveals, counters,
// the countdown to 20 January 2027, and module init.
import { animate, inView, scroll } from 'motion';
import { initWitness } from './witness.js';
import { initExplodeScene } from './explode.js';
import { initPetri } from './petri.js';
import { initTamper } from './tamper.js';
import { initFallbackExplode } from './fallback-explode.js';

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- hero entrance safety ----------
function heroSafety() {
  setTimeout(() => {
    document.querySelectorAll('.hero h1, .hero-sub, .hero-ctas').forEach((el) => {
      const op = parseFloat(getComputedStyle(el).opacity);
      if (op < 0.99) {
        el.style.animation = 'none';
        el.style.opacity = '1';
        el.style.transform = 'none';
      }
    });
  }, 1600);
}

// ---------- scroll progress ----------
function progressBar() {
  if (REDUCED) return;
  scroll(animate('#progress', { scaleX: [0, 1], ease: 'linear' }));
}

// ---------- reveals ----------
function reveals() {
  if (REDUCED) return;
  const els = [...document.querySelectorAll(
    '.clause, .ledger-row, .tier, .stat, .fact, .quote-card, .demo-shell, .section-h, .road-step, .road-module'
  )];
  const shown = new Set();
  const show = (el) => {
    if (shown.has(el)) return;
    shown.add(el);
    el.style.transition = 'opacity 0.7s cubic-bezier(0.16,1,0.3,1), transform 0.7s cubic-bezier(0.16,1,0.3,1)';
    el.style.opacity = '1';
    el.style.transform = 'translateY(0)';
  };
  els.forEach((el) => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(24px)';
    inView(el, () => show(el), { amount: 0.25 });
  });
  // insurance: never leave content invisible if inView misses
  setTimeout(() => els.forEach(show), 3200);
}

// ---------- counters ----------
function counters() {
  const els = document.querySelectorAll('[data-count]');
  const run = (el) => {
    const target = +el.dataset.count;
    const prefix = el.dataset.prefix || '';
    const suffix = el.dataset.suffix ?? '%';
    if (REDUCED) { el.textContent = prefix + target + suffix; return; }
    const t0 = performance.now();
    const dur = 1400;
    function tick(now) {
      const t = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - t, 3);
      el.textContent = prefix + Math.round(target * e) + suffix;
      if (t < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  };
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { run(e.target); io.unobserve(e.target); }
    });
  }, { threshold: 0.6 });
  // real values ship in the HTML for crawlers; reset to zero only to animate
  els.forEach((el) => {
    if (!REDUCED) el.textContent = (el.dataset.prefix || '') + '0' + (el.dataset.suffix ?? '%');
    io.observe(el);
  });
}

// ---------- countdown ----------
const DEADLINE = new Date('2027-01-20T00:00:00+01:00').getTime();

function pad(n) { return String(n).padStart(2, '0'); }

function countdown() {
  const daysEl = document.getElementById('count-days');
  const clockEl = document.getElementById('count-clock');
  const ctaEl = document.getElementById('cta-count');
  function update() {
    const diff = Math.max(0, DEADLINE - Date.now());
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor(diff / 3600000) % 24;
    const mins = Math.floor(diff / 60000) % 60;
    const secs = Math.floor(diff / 1000) % 60;
    if (daysEl) daysEl.textContent = days;
    if (clockEl) clockEl.textContent = `${pad(days)} : ${pad(hours)} : ${pad(mins)} : ${pad(secs)}`;
    if (ctaEl) ctaEl.textContent = `${days} days to go`;
  }
  update();
  setInterval(update, 1000);
}

// ---------- magnetic buttons ----------
function magnetic() {
  if (REDUCED) return;
  const els = document.querySelectorAll('.magnetic');
  els.forEach((el) => {
    let raf = 0;
    let cx = 0, cy = 0, tx = 0, ty = 0;
    const strength = 0.18;
    function tick() {
      cx += (tx - cx) * 0.18;
      cy += (ty - cy) * 0.18;
      el.style.transform = `translate(${cx}px, ${cy}px)`;
      raf = requestAnimationFrame(tick);
    }
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      tx = (e.clientX - (r.left + r.width / 2)) * strength;
      ty = (e.clientY - (r.top + r.height / 2)) * strength;
      if (!raf) raf = requestAnimationFrame(tick);
    });
    el.addEventListener('pointerleave', () => {
      tx = 0; ty = 0;
      setTimeout(() => {
        if (Math.abs(cx) < 0.4 && Math.abs(cy) < 0.4) {
          cancelAnimationFrame(raf); raf = 0;
          el.style.transform = '';
          cx = cy = 0;
        }
      }, 350);
    });
  });
}

// ---------- scene boot: witness hero (2D, universal) + WebGL pipeline with fallback ----------
let using2D = false;
let explodeHandle = null;

function switchTo2D(reason) {
  if (using2D) return;
  using2D = true;
  console.warn('[keplys] 2D renderer active:', reason);
  document.documentElement.setAttribute('data-renderer', '2d');
  try { if (explodeHandle) explodeHandle.dispose(); } catch {}
  try {
    initFallbackExplode(
      document.querySelector('.pipeline'),
      document.getElementById('explode-canvas'),
      document.getElementById('layer-chips')
    );
  } catch (e) { console.error('[keplys] fallback explode', e); }
}

function bootScenes() {
  // the hero is a Canvas2D software renderer: identical in every browser
  safe('witness', () => initWitness(document.getElementById('hero-canvas')));

  const force2D = new URLSearchParams(location.search).get('renderer') === '2d';
  if (force2D || !webglAvailable()) {
    if (!force2D) console.warn('[keplys] webgl unavailable');
    switchTo2D(force2D ? 'forced by URL' : 'webgl unavailable');
    return;
  }
  try {
    explodeHandle = initExplodeScene(
      document.querySelector('.pipeline'),
      document.getElementById('explode-canvas'),
      document.getElementById('leader-lines'),
      document.getElementById('layer-chips')
    );
    document.documentElement.setAttribute('data-renderer', 'webgl');
  } catch (e) {
    console.error('[keplys] webgl init failed', e);
    switchTo2D('webgl init failed');
  }
}

// ---------- boot ----------
function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

// ---------- giant footer wordmark ----------
// fit KEPLYS to the full width; the crimson extrusion grows in on reveal and
// leans away from the cursor, as if the pointer were the light source
function giantWordmark() {
  const wrap = document.getElementById('foot-giant');
  if (!wrap) return;
  const word = wrap.firstElementChild;
  const fit = () => {
    wrap.style.fontSize = '100px';
    const target = wrap.clientWidth * 0.97;
    wrap.style.fontSize = `${(100 * target) / word.getBoundingClientRect().width}px`;
  };
  fit();
  document.fonts?.ready.then(fit);
  new ResizeObserver(fit).observe(wrap.parentElement);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) { wrap.style.setProperty('--grow', '1'); return; }
  let grow = 0, growT = 0, sx = 0.9, sy = 0.9, tsx = 0.9, tsy = 0.9, visible = false, raf = 0;
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) { growT = 1; tick(); }
  }, { threshold: 0.15 }).observe(wrap);
  addEventListener('pointermove', (e) => {
    if (!visible) return;
    const r = word.getBoundingClientRect();
    const dx = r.left + r.width / 2 - e.clientX, dy = r.top + r.height / 2 - e.clientY;
    const len = Math.hypot(dx, dy) || 1;
    tsx = (dx / len) * 1.3; tsy = (dy / len) * 1.3;
    tick();
  }, { passive: true });
  function tick() {
    if (raf) return;
    raf = requestAnimationFrame(function step() {
      grow += (growT - grow) * 0.06;
      sx += (tsx - sx) * 0.1; sy += (tsy - sy) * 0.1;
      wrap.style.setProperty('--grow', grow.toFixed(3));
      wrap.style.setProperty('--sx', `${sx.toFixed(3)}px`);
      wrap.style.setProperty('--sy', `${sy.toFixed(3)}px`);
      const settled = Math.abs(growT - grow) < 0.002 && Math.abs(tsx - sx) < 0.002 && Math.abs(tsy - sy) < 0.002;
      raf = settled || !visible ? 0 : requestAnimationFrame(step);
    });
  }
}

function safe(label, fn) {
  try { fn(); } catch (e) { console.error('[keplys]', label, e); }
}

function boot() {
  window.__keplysBooted = true;
  safe('progress', () => progressBar());
  safe('reveals', () => reveals());
  safe('heroSafety', () => heroSafety());
  safe('counters', () => counters());
  safe('countdown', () => countdown());
  safe('magnetic', () => magnetic());
  safe('giantWordmark', () => giantWordmark());

  safe('scenes', () => bootScenes());

  safe('petri', () => initPetri(document.getElementById('petri-canvas'), document.getElementById('deviation-feed')));
  safe('tamper', () => initTamper());
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
