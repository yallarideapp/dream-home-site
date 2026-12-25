// Light is the site's one movement: brightness passes from piece to piece and nothing changes place.
// This file runs the house at the top of the home page and lights the sections as they are reached.
const calm = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const STEP = 3400;      // how long one room stays lit
const ALL = 3400;       // how long the whole house stays lit
const WAKE = 420;       // on arrival the rooms come on this far apart, from the ground floor up

// Kept outside the page, because the page is drawn again when the language or the bag changes.
// `wake` counts the rooms already on while the house is lighting up for the first time.
export const house = { at: 0, all: false, wake: 0, paused: false, started: false };
export const isLit = (i) => house.started && (house.wake ? i < house.wake : house.all || i === house.at);
const reached = new Set();

let timer = 0;
let watchers = [];
let root = null;
let away = false;

export function stopLights() { clearTimeout(timer); watchers.forEach((w) => w.disconnect()); watchers = []; root = null; }

function paint() {
  if (!root) return;
  const rooms = [...root.querySelectorAll('.room')];
  root.classList.toggle('is-all', house.all);
  rooms.forEach((el) => el.classList.toggle('is-lit', isLit(Number(el.dataset.i))));
  root.querySelectorAll('.pane-btn').forEach((el) => {
    const i = Number(el.dataset.i);
    const on = !house.all && !house.wake && i === house.at;
    el.classList.toggle('is-on', isLit(i));
    if (on) el.setAttribute('aria-current', 'true'); else el.removeAttribute('aria-current');
  });
  root.querySelectorAll('.step-item').forEach((el) => {
    const on = house.all || house.wake ? el.dataset.i === 'all' : Number(el.dataset.i) === house.at;
    el.classList.toggle('is-on', on);
    el.tabIndex = on ? 0 : -1;
    el.setAttribute('aria-hidden', String(!on));
  });
}
function plan() {
  clearTimeout(timer);
  if (!root || house.paused || away || !house.started || document.hidden || calm()) return;
  if (house.wake) {
    timer = setTimeout(() => {
      house.wake += 1;
      if (house.wake >= root.querySelectorAll('.room').length) { house.wake = 0; house.all = true; }
      paint(); plan();
    }, WAKE);
    return;
  }
  timer = setTimeout(() => { next(1); }, house.all ? ALL : STEP);
}
function next(dir) {
  if (!root) return;
  const n = root.querySelectorAll('.room').length;
  if (n < 2) return;
  house.wake = 0;
  if (house.all) { house.all = false; house.at = dir > 0 ? 0 : n - 1; } else if (dir > 0 && house.at === n - 1) house.all = true; else if (dir < 0 && house.at === 0) house.all = true; else house.at += dir;
  paint(); plan();
}
export const stepLight = (dir) => next(dir);
export function lightRoom(i) { house.at = i; house.all = false; house.wake = 0; paint(); plan(); }
export function pauseLights(on) { house.paused = on; if (on && house.wake) { house.wake = 0; house.all = true; paint(); } root?.closest('.dusk')?.classList.toggle('is-paused', on); plan(); }

// On a phone the whole banner is one screen: the words, the house and its controls all end above
// the bottom bar. The stylesheet gives the banner that height (from --start and --keep); what the
// words leave of it goes to the house as --free. On a very short screen the sentence moves under
// the house, so that the house never gets too small to see.
const HOUSE_MIN = 166;
export function fitHouse() {
  const el = document.getElementById('house');
  const scene = el?.closest('.dusk');
  if (!scene) return;
  const box = scene.querySelector('.dusk-in');
  const bar = document.querySelector('.dock')?.getBoundingClientRect();
  scene.style.setProperty('--start', `${Math.round(scene.getBoundingClientRect().top + window.scrollY)}px`);
  scene.style.setProperty('--keep', `${bar && bar.height ? Math.round(window.innerHeight - bar.top) : 0}px`);
  if (!bar || !bar.height) return;
  const left = (low) => {
    scene.classList.toggle('is-low', low);
    const style = getComputedStyle(box);
    const tall = (q) => scene.querySelector(q).getBoundingClientRect().height;
    const words = ['h1', '.dusk-btns', ...(low ? [] : ['.dusk-text'])];
    return words.reduce((sum, q) => sum - tall(q) - parseFloat(style.rowGap), parseFloat(style.minHeight) - parseFloat(style.paddingTop) - tall('.house-step'));
  };
  let free = left(false);
  if (free < HOUSE_MIN) free = Math.max(HOUSE_MIN, left(true));
  scene.style.setProperty('--free', `${Math.floor(free)}px`);
}

export function startLights(ready, rtl) {
  stopLights();
  const el = document.getElementById('house');
  if (el) {
    root = el;
    const scene = el.closest('.dusk');
    fitHouse();
    const n = el.querySelectorAll('.room').length;
    if (house.at >= n) house.at = 0;
    if (calm()) house.all = n > 1;   // no motion: the whole house is simply lit
    if (house.started) paint();
    const pictures = Promise.race([Promise.all([...el.querySelectorAll('img')].map((im) => (im.decode ? im.decode().catch(() => {}) : null))), new Promise((done) => setTimeout(done, 2500))]);
    Promise.all([pictures, ready]).then(() => { if (root !== el) return; if (!house.started && !house.all && n > 1) house.wake = 1; house.started = true; scene?.classList.add('is-awake'); paint(); plan(); });
    if ('IntersectionObserver' in window) {
      const w = new IntersectionObserver(([entry]) => {
        away = !entry.isIntersecting;
        scene?.classList.toggle('is-away', away);
        document.documentElement.classList.toggle('past-house', away);
        plan();
      }, { threshold: 0.15 });
      w.observe(el); watchers.push(w);
    }
    // A sideways swipe on the house passes the light on; an up-and-down one still scrolls the page.
    let x0 = 0, y0 = 0, down = false, swiped = false;
    el.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; down = true; swiped = false; });
    el.addEventListener('pointerup', (e) => {
      if (!down) return;
      down = false;
      const dx = e.clientX - x0, dy = e.clientY - y0;
      if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      swiped = true; next((dx < 0 ? 1 : -1) * (rtl ? -1 : 1));
    });
    el.addEventListener('pointercancel', () => { down = false; });
    el.addEventListener('click', (e) => { if (swiped) { e.preventDefault(); e.stopPropagation(); swiped = false; } }, true);
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); next((e.key === 'ArrowRight' ? 1 : -1) * (rtl ? -1 : 1));
    });
  } else document.documentElement.classList.remove('past-house');

  // Sections: the photos wait in the half-dark and come on one after another when the section is
  // reached. Only below the first screen, only once, and never with "reduce motion".
  if (calm() || !('IntersectionObserver' in window)) return;
  const waiting = [...document.querySelectorAll('[data-light]')].filter((s) => !reached.has(s.dataset.light) && s.getBoundingClientRect().top > window.innerHeight * 0.8);
  document.querySelectorAll('[data-light]').forEach((s) => { if (!waiting.includes(s)) reached.add(s.dataset.light); });
  const seen = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      reached.add(entry.target.dataset.light);
      entry.target.classList.add('is-on');
      seen.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -22% 0px', threshold: 0.05 });
  waiting.forEach((s) => { s.classList.add('is-dim'); seen.observe(s); });
  watchers.push(seen);
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', plan);
