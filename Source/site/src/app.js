// Dream Home storefront. One page, Arabic and English.
// The live site has a real address for every page (/p/<id>, English under /en); the demo copy
// opens from a folder and keeps its addresses after the # sign.
import { shown, brandsOf, brandName, postUrl } from '../../shared/content.js';
import { money, hasOffer, unitPrice, priced, canBuy, saving, savingPct, sized, lead, sizeOf, mostOf, manyPrices, outOfStock, fullName, priceOrder, GOVERNORATES, normalMobile, MAX_QTY, MAX_LINES, latinDigits } from '../../shared/pricing.js';
import { textOf, fill } from '../../shared/site-text.js';
import { PRIVACY, TERMS, LAST_UPDATED, trademarkNotice } from '../../shared/legal.js';
import { db, ownKey, loadContent, sendOrder, newToken } from './store.js';
import { mine, STATUS_WORDS } from '../../shared/history.js';
import '../../shared/shopper-rules.js';
import './shopper/shopper.js';
import { icon, logoMark, wordmark, logoFull, roofLine } from './icons.js';
import { shopMap } from './map.js';
import { PER_PAGE, pageOf, pager } from './pager.js';
import { homePage, street } from './home.js';
import { house, startLights, stopLights, lightRoom, pauseLights, fitHouse } from './light.js';
import { city } from './city.js';
import { measurement } from './measurement.js';
import { WHOLE } from '../../shared/whole.js';

// Accounts: on the live site they are the server's, in the demo they stay in this browser.
if (__MODE__ === 'live') require('./shopper/shopper-live.js'); else require('./shopper/shopper-demo.js');

const LIVE = __MODE__ === 'live';
const app = document.getElementById('app');
let content = null;
let route = { name: 'home', param: '', q: {} };
let lang = 'ar';
let bag = [];
let saved = [];
let pageQty = 1;
let pageSize = '';      // the size picked on the product page
let form = { fulfil: 'delivery' };
let formErrors = {};
let formNote = '';
let sending = false;
let checkoutToken = '';
let menuOpen = false;
let noteTimer = 0;
const scrolls = new Map();

// ---------- opening screen ----------
// index.html carries it, so it shows before any script runs, and boot.js hides it for the rest of
// the visit. It leaves once the shop and the first pictures are ready and its light has finished
// (about two and a half seconds), at once on a tap or a key, and after five seconds at the latest.
const splashEl = document.getElementById('splash');
let splashLeave = () => {};
const splashDone = new Promise((done) => {
  if (!splashEl || document.documentElement.classList.contains('no-splash')) { splashEl?.remove(); done(); return; }
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let gone = false;
  const leave = () => {
    if (gone) return;
    gone = true;
    try { sessionStorage.setItem('dreamhome:splash', '1'); } catch { /* storage blocked: it shows again next time */ }
    splashEl.classList.add('is-out');
    document.removeEventListener('keydown', leave);
    setTimeout(done, calm ? 0 : 420);
    setTimeout(() => { splashEl.remove(); document.documentElement.classList.add('no-splash'); }, calm ? 0 : 1000);
  };
  // performance.now() counts from the moment the page started loading, when the lights began.
  splashLeave = () => setTimeout(leave, Math.max(0, (calm ? 500 : 2500) - performance.now()));
  setTimeout(leave, Math.max(0, 5000 - performance.now()));
  splashEl.addEventListener('pointerdown', leave);
  document.addEventListener('keydown', leave);
});

// ---------- small helpers ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const raw = (key, values) => fill(textOf(content, key, lang), values || {});
const t = (key, values) => esc(raw(key, values));
// "3 products": Arabic changes the word with the number, so the count picks its sentence.
function countRaw(n) {
  let kind = 'other';
  if (n === 0) kind = 'zero';
  else if (lang === 'ar') { try { kind = new Intl.PluralRules('ar').select(n); } catch { kind = n === 1 ? 'one' : n === 2 ? 'two' : n % 100 >= 3 && n % 100 <= 10 ? 'few' : n % 100 >= 11 ? 'many' : 'other'; } } else if (n === 1) kind = 'one';
  return raw(`count.${kind}`, { n });
}
const countText = (n) => esc(countRaw(n));
const nm = (o) => (lang === 'ar' ? o.ar : o.en) || o.ar || o.en || '';
const price = (fils) => `<bdi>${esc(money(fils, lang))}</bdi>`;
const ltr = (s) => `<bdi dir="ltr">${esc(s)}</bdi>`;
const S = () => content.settings;
const waLink = (text) => `https://wa.me/${S().whatsapp}?text=${encodeURIComponent(text)}`;
const tel = (phone) => `tel:${phone.startsWith('0') ? `+962${phone.slice(1)}` : `+${phone}`}`;
const telText = (phone) => (phone.length === 10 ? phone.replace(/^(\d{4})(\d{3})(\d{3})$/, '$1 $2 $3') : phone);
const ext = 'target="_blank" rel="noopener"';
const dateText = (iso) => { try { return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-JO-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`)); } catch { return iso; } };
const product = (id) => content.products.find((p) => p.id === id && !p.hidden);
const category = (id) => content.categories.find((c) => c.id === id);
const handleOf = () => (S().instagram.match(/instagram\.com\/([A-Za-z0-9._]+)/) || [])[1] || '';
// Files are named without a leading slash. The live site needs one, because its pages live at different depths.
const whole = (s) => (typeof s === 'string' && s.startsWith('assets/products/') && route?.name !== 'home' && WHOLE.has(s.slice(16)) ? `assets/whole/${s.slice(16)}` : s); // the photo as the shop posted it, on every page but the home page
const srcOf = (path) => (LIVE && !path.startsWith('data:') ? `/${path}` : path);
const src = (s) => srcOf(whole(s));
const img = (path, alt, cls = '') => (path ? `<img class="${cls}" src="${esc(src(path))}" alt="${esc(alt)}" width="600" height="600" loading="lazy" decoding="async">` : `<span class="noimg ${cls}">${logoMark(56)}</span>`);
const bagCount = () => bag.reduce((n, l) => n + l.qty, 0);
const fold = (s) => latinDigits(String(s || '')).toLowerCase().replace(/[\u064b-\u065f\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
const adminLink = LIVE ? '/admin/' : 'admin/index.html';
// The demo shows its admin panel at the top. On the live site customers do not need it: the owner opens /admin/ or the footer link.
const adminButton = (cls) => (LIVE ? '' : `<a class="${cls}" href="${adminLink}">${icon('settings')}<span>${t('footer.admin')}</span></a>`);

function loadLocal() {
  const b = db.get('bag', []);
  bag = (Array.isArray(b) ? b : []).filter((l) => l && typeof l.id === 'string' && Number.isInteger(l.qty) && l.qty > 0).slice(0, MAX_LINES).map((l) => ({ id: l.id, size: typeof l.size === 'string' ? l.size : '', qty: l.qty }));
  const s = db.get('saved', []);
  saved = (Array.isArray(s) ? s : []).filter((id) => typeof id === 'string').slice(0, 200);
}
function setBag(next) { bag = next; db.set('bag', bag); checkoutToken = ''; }
function tidyBag() {
  const { lines, dropped } = priceOrder(content, bag);
  const next = lines.map(({ id, size, qty }) => ({ id, size, qty }));
  if (dropped.length) setBag(next); else bag = next;
  return dropped.length > 0;
}

// ---------- addresses ----------
const query = (q) => { const out = new URLSearchParams(); for (const [k, v] of Object.entries(q || {})) if (v && !(k === 'sort' && v === 'featured')) out.set(k, v); const s = out.toString(); return s ? `?${s}` : ''; };
const link = (path, q) => (LIVE ? `${lang === 'en' ? (path === '/' ? '/en' : `/en${path}`) : path}${query(q)}` : `#${path}${query(q)}`);
// The address of a product list. The category comes from the address bar, so it is encoded before it goes into any link.
const listPath = (kind) => (kind === 'shop' && route.param ? `/shop/${encodeURIComponent(route.param)}` : `/${kind}`);
const PAGE_NAMES = ['home', 'shop', 'offers', 'saved', 'p', 'bag', 'checkout', 'order', 'branches', 'privacy', 'terms', 'account', 'reset'];
function readAddress() {
  let path, search;
  if (LIVE) {
    path = location.pathname; search = location.search;
    lang = /^\/en(\/|$)/.test(path) ? 'en' : 'ar';
    path = path.replace(/^\/en(?=\/|$)/, '');
  } else {
    const hash = location.hash.replace(/^#/, '');
    const cut = hash.indexOf('?');
    path = cut < 0 ? hash : hash.slice(0, cut); search = cut < 0 ? '' : hash.slice(cut);
    lang = db.get('lang', 'ar') === 'en' ? 'en' : 'ar';
  }
  const q = Object.fromEntries(new URLSearchParams(search));
  let parts = [];
  try { parts = path.split('/').filter(Boolean).map(decodeURIComponent); } catch { /* a broken address opens the home page */ }
  const name = parts[0] || 'home';
  route = { name: PAGE_NAMES.includes(name) ? name : 'home', param: parts[1] || '', q };
}
function navigate(url, { replace = false, toList = false } = {}) {
  scrolls.set(location.href, window.scrollY);
  try { history[replace ? 'replaceState' : 'pushState'](null, '', url); } catch { location.href = url; return; }
  open(0);
  // On a phone the open house stands above the products: after "All" or page 1, go on to the products.
  const head = toList && route.name === 'shop' && app.querySelector('.shop > .map:not(.can-fold) ~ .shop-main') && app.querySelector('.shop .page-head');
  if (head && head.getBoundingClientRect().top > app.querySelector('.map').getBoundingClientRect().bottom) head.scrollIntoView({ block: 'start', behavior: 'instant' });
}
function open(top) {
  const before = route.name;
  readAddress();
  if (['account', 'reset'].includes(before) && !['account', 'reset'].includes(route.name)) { resetToken = ''; shopper.leavePage(); }
  closeMenu(false);
  pageQty = 1;
  pageSize = route.q.size || '';
  if (route.name !== 'checkout') { formErrors = {}; formNote = ''; }
  render(true);
  window.scrollTo(0, top);
}

// ---------- shared pieces ----------
const from = (p) => (manyPrices(p) ? `<small class="from">${t('card.from')}</small> ` : '');
function priceText(p) {
  const o = lead(p);
  if (!priced(o)) return `<span class="ask">${t('card.noprice')}</span>`;
  return `${from(p)}<strong>${price(unitPrice(o))}</strong>${hasOffer(o) ? ` <s>${price(o.price)}</s>` : ''}`;
}
const cut = (o) => `<span class="mark"><bdi dir="ltr">-${savingPct(o)}%</bdi></span>`;
function heart(p) {
  const on = saved.includes(p.id);
  return `<button class="heart${on ? ' is-on' : ''}" type="button" data-act="save" data-id="${esc(p.id)}" aria-pressed="${on}" aria-label="${t(on ? 'card.unsave' : 'card.save')}">${icon('heart')}</button>`;
}
function quickBuy(p) {
  if (outOfStock(p)) return '';
  if (sized(p) && p.sizes.length > 1) return `<a class="quick" href="${link(`/p/${p.id}`)}" aria-label="${t('card.sizes')}: ${esc(nm(p))}">${icon('plus')}</a>`;
  if (!priced(p)) return `<a class="quick quick-wa" href="${esc(waLink(raw('wa.askPrice', { name: p.ar })))}" ${ext} aria-label="${t('card.ask')}: ${esc(nm(p))}">${icon('whatsapp')}</a>`;
  return `<button class="quick" type="button" data-act="add" data-id="${esc(p.id)}" aria-label="${t('card.add')}: ${esc(nm(p))}">${icon('plus')}</button>`;
}
// A product as a window: the photo is the lit pane, the line under it is the sill.
function card(p) {
  const cat = category(p.cat);
  const mark = outOfStock(p) ? `<span class="mark mark-out">${t('card.soldout')}</span>` : hasOffer(lead(p)) ? cut(lead(p)) : hasOffer(p) ? `<span class="mark">${t('card.offer')}</span>` : p.isNew ? `<span class="mark mark-new">${t('card.new')}</span>` : '';
  return `<article class="win${outOfStock(p) ? ' is-out' : ''}">
    <a class="win-pane" href="${link(`/p/${p.id}`)}" tabindex="-1" aria-hidden="true">${img(p.img, '')}<i class="win-glow"></i></a>${mark}${heart(p)}
    <div class="win-sill"><div><h3><a href="${link(`/p/${p.id}`)}" dir="auto">${esc(nm(p))}</a></h3><p class="win-kind">${esc(p.brand ? brandName(content, p.brand, lang) : cat ? nm(cat) : '')}</p></div>
      <div class="win-buy"><span class="win-price">${priceText(p)}</span>${quickBuy(p)}</div></div>
  </article>`;
}
const grid = (list) => `<div class="wins">${list.map(card).join('')}</div>`;
const empty = (title, text, action = '') => `<div class="empty">${logoFull('empty-logo')}<h2>${title}</h2><p>${text}</p>${action}</div>`;

const LINKS = [['home', '/', 'nav.home'], ['shop', '/shop', 'nav.shop'], ['offers', '/offers', 'nav.offers'], ['branches', '/branches', 'nav.branches']];
const current = (name) => (route.name === name || (name === 'shop' && route.name === 'p') ? ' aria-current="page"' : '');
const brandLink = (cls) => `<a class="${cls}" href="${link('/')}" aria-label="دريم هوم Dream Home">${logoMark(44)}<span class="logo-type">${wordmark()}<span aria-hidden="true">دريم هوم</span></span></a>`;
function header() {
  const s = S();
  const notes = `${LIVE ? '' : `<span class="bar-note bar-demo">${t('demo.bar')}</span>`} ${s.concept ? `<span class="bar-note">${t('concept.bar')}</span>` : ''}`;
  return `${notes.trim() ? `<div class="notes" role="note"><p>${notes}</p>${adminButton('to-admin in-notes')}</div>` : ''}
  ${s.announce.on && nm(s.announce) ? `<div class="bar-note bar-shop">${esc(nm(s.announce))}</div>` : ''}
  <header class="top"><div class="wrap top-in">
      <button class="tool only-phone" type="button" data-act="menu" aria-label="${t('nav.menu')}" aria-expanded="false" aria-controls="sheet">${icon('menu')}</button>
      ${brandLink('logo')}
      <nav class="nav only-wide" aria-label="${t('nav.menu')}">${LINKS.map(([name, path, key]) => `<a href="${link(path)}"${current(name)}>${t(key)}</a>`).join('')}</nav>
      <form class="seek only-wide" data-form="search" role="search"><label class="sr" for="hq">${t('nav.search')}</label><input id="hq" name="q" type="search" placeholder="${t('shop.search')}" autocomplete="off"><button type="submit" aria-label="${t('nav.search')}">${icon('search')}</button></form>
      <div class="tools-end">
        <a class="tool only-phone" href="${link('/shop', { focus: 1 })}" aria-label="${t('nav.search')}">${icon('search')}</a>
        ${s.instagram ? `<a class="tool" href="${esc(s.instagram)}" ${ext} aria-label="${t('visit.ig')}">${icon('instagram')}</a>` : ''}
        <button class="tool tool-lang" type="button" data-act="lang" lang="${lang === 'ar' ? 'en' : 'ar'}" aria-label="${lang === 'ar' ? 'Switch to English' : 'التحويل إلى العربية'}">${lang === 'ar' ? 'EN' : 'ع'}</button>
        <a class="tool only-wide" href="${link('/account')}" data-account aria-label="${shopper.label()}"${current('account')}>${icon('user')}</a>
        <a class="tool only-wide" href="${link('/saved')}" aria-label="${t('nav.saved')}"${current('saved')}>${icon('heart')}${badge('saved', saved.length)}</a>
        <a class="tool only-wide" href="${link('/bag')}" data-lamp aria-label="${t('nav.bag')}"${current('bag')}>${icon('bag')}${badge('bag', bagCount())}</a>
        ${adminButton('to-admin in-top')}
      </div></div></header>`;
}
const badge = (name, n) => `<b class="count" data-count="${name}"${n ? '' : ' hidden'}>${n}</b>`;
function sheet() {
  const s = S();
  return `<div class="sheet" id="sheet" inert><div class="sheet-in">
      <div class="sheet-top">${logoFull('sheet-logo')}<button class="tool" type="button" data-act="menu-close" aria-label="${t('misc.close')}">${icon('close')}</button></div>
      <nav aria-label="${t('nav.menu')}">${[...LINKS, ['saved', '/saved', 'nav.saved']].map(([name, path, key]) => `<a class="sheet-link" href="${link(path)}"${current(name)}><i aria-hidden="true"></i>${t(key)}</a>`).join('')}<a class="sheet-link" href="${link('/account')}" data-account="words"${current('account')}><i aria-hidden="true"></i><span>${shopper.label()}</span></a></nav>
      <div class="sheet-cats">${content.categories.map((c) => `<a href="${link(`/shop/${c.id}`)}">${esc(nm(c))}</a>`).join('')}</div>
      <div class="sheet-end"><a class="btn btn-lamp" href="${esc(waLink(raw('wa.general')))}" ${ext}>${icon('whatsapp')}<span>${t('visit.wa')}</span></a>${s.instagram ? `<a class="btn btn-night" href="${esc(s.instagram)}" ${ext}>${icon('instagram')}<span>${t('ig.follow')}</span></a>` : ''}${adminButton('btn btn-night sheet-admin')}</div>
    </div></div>`;
}
function dock() {
  const items = [['home', '/', 'nav.home', 'home'], ['shop', '/shop', 'nav.shop', 'grid'], ['offers', '/offers', 'nav.offers', 'tag'], ['saved', '/saved', 'nav.saved', 'heart'], ['bag', '/bag', 'nav.bag', 'bag']];
  return `<nav class="dock only-phone" aria-label="${t('nav.menu')}">${items.map(([name, path, key, ic]) => `<a href="${link(path)}"${current(name)}${name === 'bag' ? ' data-lamp' : ''}>${icon(ic)}${name === 'bag' ? badge('bag', bagCount()) : name === 'saved' ? badge('saved', saved.length) : ''}<span>${t(key)}</span></a>`).join('')}</nav>`;
}
function footer() {
  const s = S();
  return `<footer class="foot"><div class="wrap">
      <div class="foot-roof">${roofLine()}<p>${t('hero.title')}</p></div>
      <div class="foot-cols">
        <div class="foot-who">${brandLink('logo')}<p>${t('footer.about')}</p>
          <div class="foot-social">${s.instagram ? `<a class="tool" href="${esc(s.instagram)}" ${ext} aria-label="${t('visit.ig')}">${icon('instagram')}</a>` : ''}${s.facebook ? `<a class="tool" href="${esc(s.facebook)}" ${ext} aria-label="${t('visit.fb')}">${icon('facebook')}</a>` : ''}${s.snapchat ? `<a class="tool" href="${esc(s.snapchat)}" ${ext} aria-label="${t('visit.sc')}">${icon('snapchat')}</a>` : ''}${s.whatsapp ? `<a class="tool" href="${esc(waLink(raw('wa.general')))}" ${ext} aria-label="${t('visit.wa')}">${icon('whatsapp')}</a>` : ''}</div></div>
        <div><h3>${t('footer.shop')}</h3><ul class="two">${content.categories.map((c) => `<li><a href="${link(`/shop/${c.id}`)}">${esc(nm(c))}</a></li>`).join('')}</ul></div>
        <div><h3>${t('footer.contact')}</h3><ul>${s.phone ? `<li><a href="${tel(s.phone)}">${ltr(telText(s.phone))}</a></li>` : ''}${s.branches.map((b) => `<li><a href="${b.map ? esc(b.map) : link('/branches')}"${b.map ? ` ${ext}` : ''}>${esc(nm(b))}</a></li>`).join('')}${nm(s.hours) ? `<li>${esc(nm(s.hours))}</li>` : ''}</ul></div>
        <div><h3>${t('footer.legal')}</h3><ul><li><a href="${link('/privacy')}">${t('footer.privacy')}</a></li><li><a href="${link('/terms')}">${t('footer.terms')}</a></li><li><a href="${link('/branches')}">${t('nav.branches')}</a></li><li data-measure hidden><button type="button" data-consent="ask">${t('footer.measure')}</button></li><li><a href="${adminLink}">${t('footer.admin')}</a></li></ul></div>
      </div>
      <div class="foot-end"><p>${esc(trademarkNotice(lang, brandsOf(content)))}</p><p>${t('footer.prices')} ${t('footer.rights', { year: new Date().getFullYear() })}</p></div>
    </div></footer>`;
}

// ---------- shop, offers, saved ----------
function shopList(kind) {
  let list = shown(content);
  const cat = kind === 'shop' ? category(route.param) : null;
  if (kind === 'offers') list = list.filter(hasOffer);
  if (kind === 'saved') list = list.filter((p) => saved.includes(p.id));
  if (cat) list = list.filter((p) => p.cat === cat.id);
  if (route.q.offers && kind === 'shop') list = list.filter(hasOffer);
  const words = fold(route.q.q || '').split(/\s+/).filter(Boolean);
  if (words.length) list = list.filter((p) => { const hay = fold(`${p.ar} ${p.en} ${p.brand || ''} ${brandName(content, p.brand, 'en')} ${(p.sizes || []).map((s) => `${s.ar} ${s.en}`).join(' ')}`); return words.every((w) => hay.includes(w)); });
  const sort = route.q.sort || (kind === 'offers' ? 'save' : 'featured');
  const amount = (p, none) => (priced(p) ? unitPrice(p) : none);
  if (sort === 'low') list = [...list].sort((a, b) => amount(a, Infinity) - amount(b, Infinity));
  if (sort === 'high') list = [...list].sort((a, b) => amount(b, -1) - amount(a, -1));
  if (sort === 'new') list = [...list].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  if (sort === 'save') list = [...list].sort((a, b) => saving(b) - saving(a));
  return { list, cat, sort };
}
function shopResults(kind) {
  const { list } = shopList(kind);
  const filtered = route.q.q || route.q.offers || (kind === 'shop' && route.param);
  if (!list.length) {
    if (kind === 'saved' && !route.q.q) return empty(t('saved.empty.t'), t('saved.empty.s'), `<a class="btn btn-red" href="${link('/shop')}">${t('hero.cta')}</a>`);
    return empty(t('shop.empty.t'), t('shop.empty.s'), filtered ? `<a class="btn btn-line" href="${link(`/${kind}`)}">${t('shop.reset')}</a>` : '');
  }
  const at = pageOf(route.q.page, list.length, PER_PAGE[kind]);
  const { q, sort, offers } = route.q;
  const address = (n) => link(listPath(kind), { q, sort, offers, page: n > 1 ? String(n) : '' });
  return `<p class="how-many" aria-live="polite">${countText(list.length)}${at.pages > 1 ? ` <span>${t('shop.page', { n: at.page, all: at.pages })}</span>` : ''}</p>${grid(list.slice(at.from, at.to))}${pager({ t }, at, address)}`;
}
function shopPage(kind) {
  const { cat, sort } = shopList(kind);
  const all = shown(content);
  const title = kind === 'offers' ? t('offers.title') : kind === 'saved' ? t('saved.title') : cat ? esc(nm(cat)) : t('shop.title');
  const at = cat ? cat.id : '';
  const room = (id, name, n) => ({ id, name, n, on: at === id, href: link(id ? `/shop/${id}` : '/shop', { q: route.q.q, sort: route.q.sort, offers: route.q.offers }) });
  const rooms = () => [room('', raw('shop.all'), all.length), ...content.categories.map((c) => room(c.id, nm(c), all.filter((p) => p.cat === c.id).length))];
  // Above the products the house stands open only at the shop's own door; further in, a phone sees it folded.
  const fold = Boolean(cat || route.q.q || pageOf(route.q.page, shopList(kind).list.length, PER_PAGE.shop).page > 1);
  const list = `<div id="results">${shopResults(kind)}</div>`;
  const filters = kind === 'saved' && !saved.length ? '' : `<div class="filters">
      <label class="find"><span class="sr">${t('nav.search')}</span>${icon('search')}<input id="shop-q" type="search" value="${esc(route.q.q || '')}" placeholder="${t('shop.search')}" autocomplete="off" data-input="q"></label>
      ${kind === 'shop' ? `<label class="switch"><input type="checkbox" data-input="offers"${route.q.offers ? ' checked' : ''}><i></i><span>${t('shop.offersOnly')}</span></label>` : ''}
      <label class="order-by"><span>${t('shop.sort')}</span><select data-input="sort">${['featured', 'low', 'high', 'new', 'save'].map((k) => `<option value="${k}"${k === sort ? ' selected' : ''}>${t(`sort.${k}`)}</option>`).join('')}</select></label>
    </div>`;
  return `<section class="page"><div class="wrap${kind === 'shop' ? ' shop' : ''}">
    <div class="page-head"><h1 tabindex="-1">${title}</h1>${kind === 'offers' ? `<p>${t('offers.text')}</p>` : ''}</div>
    ${kind === 'shop' ? `${shopMap({ t, esc }, rooms(), { fold })}<div class="shop-main">${filters}${list}</div>${shopMap({ t, esc }, rooms(), { end: true })}` : `${filters}${list}`}
  </div></section>`;
}

// ---------- product ----------
const picked = (p) => sizeOf(p, pageSize) || lead(p);
// Everything beside the photo. It is written again when another size is picked, and the photo stays.
function itemInfo(p) {
  const o = picked(p);
  const name = fullName(p, o, 'ar');
  const out = p.soldOut || outOfStock(o);
  const note = lang === 'ar' ? p.noteAr : p.noteEn;
  const warranty = lang === 'ar' ? p.warrantyAr : p.warrantyEn;
  const ask = `<a class="btn ${priced(o) ? 'btn-line' : 'btn-wa btn-lg grow'}" href="${esc(waLink(raw(priced(o) ? 'wa.ask' : 'wa.askPrice', { name })))}" ${ext}>${icon('whatsapp')}<span>${t(priced(o) ? 'product.wa' : 'card.ask')}</span></a>`;
  const buy = out ? `<button class="btn btn-soft btn-lg" type="button" disabled>${t('card.soldout')}</button>` : priced(o)
    ? `<div class="qty" role="group" aria-label="${t('product.qty')}"><button type="button" data-act="pq" data-d="-1" aria-label="${t('bag.less')}">${icon('minus')}</button><output id="pq" aria-live="polite">${pageQty}</output><button type="button" data-act="pq" data-d="1" aria-label="${t('bag.more')}">${icon('plus')}</button></div><button class="btn btn-red btn-lg grow" type="button" data-act="add" data-id="${esc(p.id)}" data-size="${sized(p) ? esc(o.id) : ''}" data-qty="page">${icon('bag')}<span>${t('card.add')}</span></button>` : ask;
  const size = (s) => `<label${outOfStock(s) ? ' class="is-out"' : ''}><input type="radio" name="size" value="${esc(s.id)}" data-input="size"${s === o ? ' checked' : ''}><span><b dir="auto">${esc(nm(s))}</b><i>${outOfStock(s) ? t('card.soldout') : priced(s) ? price(unitPrice(s)) : t('card.noprice')}</i></span></label>`;
  return `<h1 tabindex="-1" dir="auto">${esc(nm(p))}</h1>
        ${p.brand ? `<p class="item-brand">${t('product.brand')}: <a href="${link('/shop', { q: p.brand })}" dir="auto">${esc(brandName(content, p.brand, lang))}</a></p>` : ''}
        <div class="item-price">${priceText(o)}${hasOffer(o) ? `<span class="item-save">${t('product.youSave', { amount: money(saving(o), lang) })}</span>` : ''}</div>
        ${sized(p) ? `<fieldset class="sizes"><legend>${t('product.size')}</legend><div class="pick">${p.sizes.map(size).join('')}</div></fieldset>` : ''}
        ${note ? `<p class="item-note">${esc(note)}</p>` : ''}
        <div class="item-buy">${buy}</div><p class="item-most" id="most" aria-live="polite"></p>
        <div class="item-links">${priced(o) ? ask : ''}${p.post ? `<a class="btn btn-line" href="${esc(postUrl(p.post))}" ${ext}>${icon('instagram')}<span>${t('product.post')}</span></a>` : ''}</div>
        <p class="item-source">${priced(o) ? (p.date ? t('product.source', { date: dateText(p.date) }) : t('product.sourceNoDate')) : t('product.noprice')}</p>
        <ul class="item-facts">${warranty ? `<li>${icon('check')}<span>${t('product.warranty', { time: warranty })}</span></li>` : ''}<li>${icon('truck')}<span>${t('product.info.delivery')}</span></li><li>${icon('pin')}<span>${t('product.info.pickup')}</span></li><li>${icon('eye')}<span>${t('product.info.photo')}</span></li></ul>`;
}
const itemMark = (p) => (hasOffer(picked(p)) && !p.soldOut && !outOfStock(picked(p)) ? cut(picked(p)) : '');
function pickSize(id) {
  const p = product(route.param);
  if (!p || !sizeOf(p, id)) return;
  pageSize = id;
  pageQty = Math.max(1, Math.min(pageQty, mostOf(picked(p))));
  app.querySelector('.item-info').innerHTML = itemInfo(p);
  app.querySelector('.item-pane .mark')?.remove();
  app.querySelector('.item-pane')?.insertAdjacentHTML('beforeend', itemMark(p));
  app.querySelector('.sizes input:checked')?.focus({ preventScroll: true });
}
function productPage() {
  const p = product(route.param);
  if (!p) return `<section class="page"><div class="wrap">${empty(t('product.missing.t'), t('product.missing.s'), `<a class="btn btn-red" href="${link('/shop')}">${t('nav.shop')}</a>`)}</div></section>`;
  const cat = category(p.cat);
  const same = shown(content).filter((x) => x.cat === p.cat && x.id !== p.id);
  const at = same.findIndex((x) => content.products.indexOf(x) > content.products.indexOf(p));
  const related = [...same.slice(Math.max(0, at)), ...same.slice(0, Math.max(0, at))].slice(0, 4);
  return `<section class="page"><div class="wrap">
    <nav class="crumbs" aria-label="breadcrumb"><a href="${link('/shop')}">${t('nav.shop')}</a>${cat ? `${icon('chevron')}<a href="${link(`/shop/${cat.id}`)}">${esc(nm(cat))}</a>` : ''}</nav>
    <div class="item">
      <div class="item-pane">${img(p.img, nm(p)).replace('loading="lazy"', '')}${itemMark(p)}${heart(p)}</div>
      <div class="item-info">${itemInfo(p)}</div>
    </div>
    ${related.length ? `<div class="related"><h2>${t('product.related')}</h2>${grid(related)}</div>` : ''}
  </div></section>`;
}

// ---------- bag and checkout ----------
function totals(order, fulfil, withFees = true) {
  const d = S().delivery;
  let delivery;
  if (fulfil === 'pickup' && withFees) delivery = t('bag.delivery.free');
  else if (order.delivery) delivery = price(order.delivery);
  else if (!withFees && (d.amman || d.other)) delivery = t('bag.delivery.fees', { a: d.amman ? money(d.amman, lang) : raw('bag.delivery.confirm'), o: d.other ? money(d.other, lang) : raw('bag.delivery.confirm') });
  else delivery = t('bag.delivery.confirm');
  const open = !(order.delivery || (fulfil === 'pickup' && withFees));
  return `<dl class="sum"><div><dt>${t('bag.subtotal')}</dt><dd>${price(order.subtotal)}</dd></div>${order.savings ? `<div class="sum-save"><dt>${t('bag.savings')}</dt><dd>${price(order.savings)}</dd></div>` : ''}<div><dt>${t('bag.delivery')}</dt><dd>${delivery}</dd></div><div class="sum-total"><dt>${t('bag.total')}${open ? `<small>${t('bag.total.note')}</small>` : ''}</dt><dd>${price(order.total)}</dd></div></dl>`;
}
const deliveryNote = () => (nm(S().delivery.note) ? `<p class="fine">${esc(nm(S().delivery.note))}</p>` : '');
const miniLines = (lines) => `<ul class="mini">${lines.map((l) => `<li><span>${l.qty} × <span dir="auto">${esc(nm(l))}</span></span><b>${price(l.total)}</b></li>`).join('')}</ul>`;
function bagPage() {
  const dropped = tidyBag();
  const order = priceOrder(content, bag, 'delivery', '');
  if (!order.lines.length) return `<section class="page"><div class="wrap">${dropped ? `<p class="warn">${t('bag.dropped')}</p>` : ''}${empty(t('bag.empty.t'), t('bag.empty.s'), `<a class="btn btn-red" href="${link('/shop')}">${t('hero.cta')}</a>`)}</div></section>`;
  const listText = order.lines.map((l) => `• ${l.qty} × ${l.ar}`).join('\n');
  return `<section class="page"><div class="wrap">
    <div class="page-head"><h1 tabindex="-1">${t('bag.title')}</h1></div>${dropped ? `<p class="warn">${t('bag.dropped')}</p>` : ''}
    <div class="split">
      <ul class="lines">${order.lines.map((l) => `<li class="line"><a class="line-pic" href="${link(`/p/${l.id}`, { size: l.size })}" tabindex="-1" aria-hidden="true">${img(l.img, '')}</a><div class="line-main"><a class="line-name" href="${link(`/p/${l.id}`, { size: l.size })}" dir="auto">${esc(nm(l))}</a><span class="line-unit">${price(l.unit)}${l.was ? ` <s>${price(l.was)}</s>` : ''}</span>
        <div class="line-tools"><div class="qty qty-sm" role="group" aria-label="${t('product.qty')}"><button type="button" data-act="qty" data-id="${esc(l.id)}" data-size="${esc(l.size)}" data-d="-1" aria-label="${t('bag.less')}">${icon('minus')}</button><output>${l.qty}</output><button type="button" data-act="qty" data-id="${esc(l.id)}" data-size="${esc(l.size)}" data-d="1" aria-label="${t('bag.more')}"${l.qty >= l.most ? ' disabled' : ''}>${icon('plus')}</button></div><button class="text-btn" type="button" data-act="remove" data-id="${esc(l.id)}" data-size="${esc(l.size)}">${icon('trash')}<span>${t('bag.remove')}</span></button></div>${l.qty >= l.most && l.most < MAX_QTY ? `<small class="line-most">${t('bag.most', { n: l.most })}</small>` : ''}</div><strong class="line-total">${price(l.total)}</strong></li>`).join('')}</ul>
      <aside class="panel">${totals(order, 'delivery', false)}
        ${S().ordersOn ? `<a class="btn btn-red btn-lg btn-full" href="${link('/checkout')}">${t('bag.checkout')}</a>` : `<a class="btn btn-wa btn-lg btn-full" href="${esc(waLink(`${raw('wa.general')}\n${listText}`))}" ${ext}>${icon('whatsapp')}<span>${t('bag.waOnly')}</span></a>`}
        ${deliveryNote()}<p class="fine">${t('checkout.pay')}</p></aside>
    </div></div></section>`;
}
const field = (id, label, control, hint = '') => `<div class="f${formErrors[id] ? ' has-err' : ''}"><label for="f-${id}">${label}</label>${control}${hint ? `<small>${hint}</small>` : ''}${formErrors[id] ? `<p class="err" id="e-${id}">${t(`err.${id}`)}</p>` : ''}</div>`;
function checkoutPage() {
  if (tidyBag()) formNote = 'bag.dropped';
  const s = S();
  const order = priceOrder(content, bag, form.fulfil, form.gov);
  if (!s.ordersOn || !order.lines.length) return bagPage();
  fillForm();
  const v = (k) => esc(form[k] || '');
  const bad = (k) => (formErrors[k] ? ` aria-invalid="true" aria-describedby="e-${k}"` : '');
  return `<section class="page"><div class="wrap">
    <div class="page-head"><h1 tabindex="-1">${t('checkout.title')}</h1><p>${t('checkout.intro')}</p></div>
    <div class="split">
      <form class="form" data-form="checkout" novalidate>
        ${shopper.guestLine()}
        ${formNote ? `<p class="warn" role="alert">${t(formNote)}</p>` : ''}
        ${field('name', t('f.name'), `<input id="f-name" name="name" type="text" autocomplete="name" maxlength="80" value="${v('name')}"${bad('name')}>`)}
        ${field('mobile', t('f.mobile'), `<input id="f-mobile" name="mobile" type="tel" inputmode="tel" dir="ltr" autocomplete="tel" maxlength="20" value="${v('mobile')}"${bad('mobile')}>`, t('f.mobile.hint'))}
        <fieldset class="f"><legend>${t('f.fulfil')}</legend><div class="pick">
          <label><input type="radio" name="fulfil" value="delivery"${form.fulfil !== 'pickup' ? ' checked' : ''}><span>${icon('truck')}${t('f.delivery')}</span></label>
          <label><input type="radio" name="fulfil" value="pickup"${form.fulfil === 'pickup' ? ' checked' : ''}><span>${icon('pin')}${t('f.pickup')}</span></label></div></fieldset>
        ${form.fulfil === 'pickup'
    ? field('branch', t('f.branch'), `<select id="f-branch" name="branch">${s.branches.map((b) => `<option value="${esc(b.id)}"${form.branch === b.id ? ' selected' : ''}>${esc(nm(b))}</option>`).join('')}</select>`)
    : `${field('gov', t('f.gov'), `<select id="f-gov" name="gov"${bad('gov')}><option value="">${t('f.gov.pick')}</option>${GOVERNORATES.map(([id, ar, en]) => `<option value="${id}"${form.gov === id ? ' selected' : ''}>${esc(lang === 'ar' ? ar : en)}</option>`).join('')}</select>`)}
           ${field('address', t('f.address'), `<textarea id="f-address" name="address" rows="2" maxlength="300" autocomplete="street-address"${bad('address')}>${v('address')}</textarea>`, t('f.address.hint'))}`}
        ${field('notes', t('f.notes'), `<textarea id="f-notes" name="notes" rows="2" maxlength="400">${v('notes')}</textarea>`)}
        <p class="sr" aria-hidden="true"><label>Website<input name="website" type="text" tabindex="-1" autocomplete="off"></label></p>
        <div class="f consent${formErrors.consent ? ' has-err' : ''}"><label><input type="checkbox" name="consent" id="f-consent"${form.consent ? ' checked' : ''}${bad('consent')}><span>${t('f.consent.pre')} <a href="${link('/terms')}" ${ext}>${t('footer.terms')}</a> ${t('f.consent.and')}${lang === 'en' ? ' ' : ''}<a href="${link('/privacy')}" ${ext}>${t('footer.privacy')}</a></span></label>${formErrors.consent ? `<p class="err" id="e-consent">${t('err.consent')}</p>` : ''}</div>
        <button class="btn btn-red btn-lg btn-full" type="submit"${sending ? ' disabled' : ''}>${t(sending ? 'checkout.sending' : 'checkout.submit')}</button>
      </form>
      <aside class="panel"><h2>${t('checkout.summary')}</h2>${miniLines(order.lines)}${totals(order, form.fulfil)}${form.fulfil === 'pickup' ? '' : deliveryNote()}<p class="fine">${t('checkout.pay')}</p></aside>
    </div></div></section>`;
}

// The order message is always in Arabic: it is read by the shop.
function orderMessage(o) {
  const m = (fils) => money(fils, 'ar');
  const gov = GOVERNORATES.find((g) => g[0] === o.gov);
  const branch = S().branches.find((b) => b.id === o.branch);
  return [
    'طلب من موقع دريم هوم', ...(o.no ? [`رقم الطلب: ${o.no}`] : []), '',
    ...o.lines.map((l) => `• ${l.qty} × ${l.ar} = ${m(l.total)}`), '',
    `مجموع المنتجات: ${m(o.subtotal)}`,
    o.fulfil === 'pickup' ? `الاستلام من: ${branch ? branch.ar : 'الفرع'}` : `التوصيل: ${o.delivery ? m(o.delivery) : 'يؤكّده المتجر'}`,
    `الإجمالي${o.fulfil === 'pickup' || o.delivery ? '' : ' (بدون التوصيل)'}: ${m(o.total)}`, '',
    `الاسم: ${o.name}`, `الموبايل: ${o.mobile}`,
    ...(o.fulfil === 'pickup' ? [] : [`المحافظة: ${gov ? gov[1] : ''}`, `العنوان: ${o.address}`]),
    ...(o.notes ? [`ملاحظات: ${o.notes}`] : []),
  ].join('\n');
}
function orderPage() {
  const o = (db.get('orders', []) || []).find((x) => x && x.no === route.param);
  if (!o) return `<section class="page"><div class="wrap">${empty(t('order.missing'), '', `<a class="btn btn-red" href="${link('/shop')}">${t('order.keep')}</a>`)}</div></section>`;
  return `<section class="page"><div class="wrap narrow">
    <div class="done">${logoFull('done-logo')}<h1 tabindex="-1">${t(LIVE ? 'order.title' : 'order.demo.title')}</h1><p class="done-no">${t('order.number')} <b dir="ltr">${esc(o.no)}</b></p><p>${t(LIVE ? 'order.next' : 'order.demo.next')}</p>
      <div class="done-btns">${LIVE ? `<a class="btn btn-lamp" href="${esc(waLink(orderMessage(o)))}" ${ext}>${icon('whatsapp')}<span>${t('order.send')}</span></a>` : ''}${S().phone ? `<a class="btn btn-night" href="${tel(S().phone)}">${icon('phone')}<span>${t('order.call')}</span></a>` : ''}<a class="btn btn-night" href="${link('/shop')}">${t('order.keep')}</a></div></div>
    <div class="panel"><h2>${t('checkout.summary')}</h2>${miniLines(o.lines)}${totals(o, o.fulfil)}</div>
  </div></section>`;
}

// ---------- branches and legal ----------
function branchesPage() {
  const s = S();
  return `<section class="page page-night">${city()}<div class="wrap">
    <div class="page-head"><h1 tabindex="-1">${t('visit.title')}</h1><p>${t('visit.text')}</p></div>
    ${street(ui())}
    <div class="visit">
      <div><h2>${t('visit.hours')}</h2><p>${nm(s.hours) ? esc(nm(s.hours)) : t('visit.hours.ask')}</p></div>
      <div><h2>${t('visit.contact')}</h2><div class="visit-btns">
        ${s.whatsapp ? `<a class="btn btn-lamp" href="${esc(waLink(raw('wa.general')))}" ${ext}>${icon('whatsapp')}<span>${t('visit.wa')}</span></a>` : ''}
        ${s.phone ? `<a class="btn btn-night" href="${tel(s.phone)}">${icon('phone')}${ltr(telText(s.phone))}</a>` : ''}
        ${s.instagram ? `<a class="btn btn-night" href="${esc(s.instagram)}" ${ext}>${icon('instagram')}<span>${t('visit.ig')}</span></a>` : ''}
        ${s.facebook ? `<a class="btn btn-night" href="${esc(s.facebook)}" ${ext}>${icon('facebook')}<span>${t('visit.fb')}</span></a>` : ''}
        ${s.snapchat ? `<a class="btn btn-night" href="${esc(s.snapchat)}" ${ext}>${icon('snapchat')}<span>${t('visit.sc')}</span></a>` : ''}</div></div>
    </div></div></section>`;
}
function legalPage(doc) {
  const i = lang === 'ar' ? 0 : 1;
  const notice = trademarkNotice(lang, brandsOf(content));
  const para = (p) => { const text = esc(p.replace('{notice}', () => notice)); return text.startsWith('- ') ? `<li>${text.slice(2)}</li>` : `<p>${text}</p>`; };
  return `<section class="page"><div class="wrap narrow legal">
    <div class="page-head"><h1 tabindex="-1">${esc(doc.title[i])}</h1><p>${t('legal.updated', { date: dateText(LAST_UPDATED) })}</p></div>
    ${S().concept ? `<p class="warn">${t('legal.draft')}</p>` : ''}
    <p>${esc(doc.intro[i])}</p>
    ${doc.sections.map((sec) => `<h2>${esc(sec[i])}</h2>${sec[2 + i].map(para).join('')}`).join('')}
    ${doc === TERMS ? '' : `<p class="fine">${esc(notice)}</p>`}
  </div></section>`;
}

const PAGES = {
  account: [accountPage, ''], reset: [accountPage, ''],
  home: [() => homePage(ui()), ''], shop: [() => shopPage('shop'), 'nav.shop'], offers: [() => shopPage('offers'), 'offers.title'], saved: [() => shopPage('saved'), 'saved.title'],
  p: [productPage, ''], bag: [bagPage, 'bag.title'], checkout: [checkoutPage, 'checkout.title'], order: [orderPage, 'order.number'], branches: [branchesPage, 'visit.title'],
  privacy: [() => legalPage(PRIVACY), 'footer.privacy'], terms: [() => legalPage(TERMS), 'footer.terms'],
};
const ui = () => ({ t, raw, esc, nm, price, priceText, from, link, src, countText, countRaw, content, settings: S(), category, lang, handle: handleOf(), ext, tel, telText, ltr, waLink, plain: t });

// ---------- the shopper's account ----------
// Signed in, the order form is filled with the name and mobile, and the order is kept in the account.
const shopper = window.Shopper({
  api: LIVE ? window.ShopperApi : window.ShopperDemo('dreamhome:shoppers', () => db.get('orders', []), mine), flag: 'dreamhome:signed-in',
  lang: () => lang, mobile: normalMobile, status: STATUS_WORDS, date: (iso) => dateText(iso.slice(0, 10)),
  cls: { button: 'btn btn-red', ghost: 'btn btn-line', card: 'panel' },
  links: { terms: () => link('/terms'), privacy: () => link('/privacy'), account: () => link('/account'), reset: (token) => `#/reset/${token}`, next: () => (bagCount() && S().ordersOn ? [link('/checkout'), 'أكمل طلبك', 'Complete your order'] : null) },
  go() { resetToken = ''; navigate(link('/account'), { replace: true }); },
  changed(who) {
    if (!content || sending) return;
    const el = app.querySelector('[data-form="checkout"]'); if (el) readForm(el);
    if (who) fillForm(); else { form.name = ''; form.mobile = ''; }
    if (el || route.name === 'account' || route.name === 'reset') render(); else app.querySelectorAll('[data-account]').forEach((a) => { if (a.dataset.account === 'words') a.lastChild.textContent = shopper.label(); a.setAttribute('aria-label', shopper.label()); });
  },
});
let resetToken = '';
function fillForm() { const who = shopper.who(); if (who) { form.name ||= who.name; form.mobile ||= who.mobile; } }
function accountPage() { return '<section class="page"><div class="wrap"><div id="shopper"></div></div></section>'; }
// The one-time code of an email link leaves the address bar at once; the page keeps it until the password is set.
function mountAccount(place) {
  const code = LIVE ? /^#reset\/([a-f0-9]{64})$/.exec(location.hash)?.[1] : route.name === 'reset' ? route.param : '';
  if (code) { resetToken = code; try { history.replaceState(null, '', link('/account')); } catch { /* it stays until the next page */ } }
  shopper.mount(place, resetToken);
}

// ---------- drawing ----------
function setTitle() {
  const shop = lang === 'ar' ? 'دريم هوم' : 'Dream Home';
  let title = PAGES[route.name][1] ? raw(PAGES[route.name][1]) : '';
  if (route.name === 'p') { const p = product(route.param); title = p ? nm(p) : raw('product.missing.t'); }
  if (route.name === 'shop' && category(route.param)) title = nm(category(route.param));
  if (route.name === 'account' || route.name === 'reset') title = shopper.title();
  document.title = title ? `${title} | ${shop}` : (lang === 'ar' ? 'دريم هوم | أدوات منزلية' : 'Dream Home | Homeware');
}
function setLanguage() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
}
function render(focusHeading = false) {
  document.documentElement.dataset.at = route.name; // the style sheet shows photos whole on every page but the home page
  setLanguage();
  setTitle();
  stopLights();
  const home = route.name === 'home';
  document.documentElement.classList.toggle('on-home', home);
  const skip = document.querySelector('.skip'); if (skip) skip.textContent = raw('nav.skip');
  document.documentElement.classList.toggle('on-shop', route.name === 'shop');
  document.documentElement.classList.toggle('on-form', ['p', 'checkout', 'bag', 'branches', 'account', 'reset'].includes(route.name));
  app.innerHTML = `${header()}${sheet()}<main id="main">${PAGES[route.name][0]()}</main>${footer()}${dock()}
    <a class="wa-float" href="${esc(waLink(raw('wa.general')))}" ${ext} aria-label="${t('street.door.cta')}">${icon('whatsapp')}</a>
    <div class="lit-note" id="note" role="status" aria-live="polite"></div>`;
  startLights(splashDone, lang === 'ar');
  measurement.refresh(content.settings, raw);
  const desk = document.getElementById('shopper'); if (desk) mountAccount(desk);
  if (focusHeading) app.querySelector('main h1')?.focus({ preventScroll: true });
  if (route.name === 'shop' && route.q.focus) document.getElementById('shop-q')?.focus();
}
// The live shop could not be reached: say so, and leave WhatsApp and the phone open.
function renderOffline() {
  setLanguage();
  const text = (key) => esc(textOf(null, key, lang));
  app.innerHTML = `<main id="main" class="offline">${logoFull('offline-logo')}<h1 tabindex="-1">${text('misc.offline.t')}</h1><p>${text('misc.offline.s')}</p><div><button class="btn btn-red" type="button" data-act="retry">${text('misc.retry')}</button><a class="btn btn-night" href="https://wa.me/962798787348" ${ext}>${icon('whatsapp')}<span>${text('visit.wa')}</span></a></div></main>`;
}
function syncCounts() {
  app.querySelectorAll('[data-count="bag"]').forEach((el) => { el.textContent = bagCount(); el.hidden = !bagCount(); });
  app.querySelectorAll('[data-count="saved"]').forEach((el) => { el.textContent = saved.length; el.hidden = !saved.length; });
}
// "Added to your bag": the bag's lamp comes on and a small lit panel fades in beside it.
function note(text, { p = null, name = '', href = '', label = '' } = {}) {
  const el = document.getElementById('note');
  if (!el) return;
  el.innerHTML = `${p && p.img ? `<img src="${esc(src(p.img))}" alt="" width="600" height="600">` : ''}<span><b>${esc(text)}</b>${p ? `<i dir="auto">${esc(name || nm(p))}</i>` : ''}</span>${href ? `<a href="${href}">${esc(label)}</a>` : ''}`;
  el.classList.add('is-on');
  if (p) app.querySelectorAll('[data-lamp]').forEach((lamp) => lamp.classList.add('is-lamp'));
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => { el.classList.remove('is-on'); app.querySelectorAll('[data-lamp]').forEach((lamp) => lamp.classList.remove('is-lamp')); }, 3000);
}
function refreshResults() { const box = document.getElementById('results'); if (box) box.innerHTML = shopResults(route.name); }
function setQuery(patch) {
  const q = { q: route.q.q, sort: route.q.sort, offers: route.q.offers, ...patch };
  try { history.replaceState(null, '', link(listPath(route.name), q)); } catch { /* the filter still works on this page */ }
  route.q = q;
  refreshResults();
}
function openMenu() {
  const el = document.getElementById('sheet');
  if (!el) return;
  menuOpen = true; el.inert = false; el.classList.add('is-open');
  document.documentElement.classList.add('menu-open');
  app.querySelector('[data-act="menu"]')?.setAttribute('aria-expanded', 'true');
  app.querySelectorAll('.top, main, .foot, .dock, .wa-float').forEach((x) => { x.inert = true; });
  el.querySelector('[data-act="menu-close"]')?.focus({ preventScroll: true });
}
function closeMenu(refocus = true) {
  if (!menuOpen) return;
  menuOpen = false;
  document.documentElement.classList.remove('menu-open');
  const el = document.getElementById('sheet');
  if (el) { el.classList.remove('is-open'); el.inert = true; }
  app.querySelectorAll('[inert]').forEach((x) => { if (x !== el) x.inert = false; });
  const button = app.querySelector('[data-act="menu"]');
  button?.setAttribute('aria-expanded', 'false');
  if (refocus) button?.focus({ preventScroll: true });
}

// ---------- actions ----------
function readForm(el) {
  const data = new FormData(el);
  const before = JSON.stringify(form);
  for (const key of ['name', 'mobile', 'gov', 'address', 'notes', 'branch', 'website']) if (data.has(key)) form[key] = String(data.get(key)).trim();
  form.fulfil = data.get('fulfil') === 'pickup' ? 'pickup' : 'delivery';
  form.consent = data.get('consent') === 'on';
  if (JSON.stringify(form) !== before) checkoutToken = '';   // other details are another order
}
async function submitOrder(el) {
  if (sending) return;
  readForm(el);
  const mobile = normalMobile(form.mobile || '');
  formErrors = {}; formNote = '';
  if ((form.name || '').length < 3) formErrors.name = true;
  if (!mobile) formErrors.mobile = true;
  if (form.fulfil === 'delivery') {
    if (!GOVERNORATES.some((g) => g[0] === form.gov)) formErrors.gov = true;
    if ((form.address || '').length < 5) formErrors.address = true;
  }
  if (!form.consent) formErrors.consent = true;
  const order = priceOrder(content, bag, form.fulfil, form.gov);
  if (Object.keys(formErrors).length || !order.lines.length || order.dropped.length) {
    render();
    const first = ['name', 'mobile', 'gov', 'address', 'consent'].find((k) => formErrors[k]);
    if (first) document.getElementById(`f-${first}`)?.focus();
    return;
  }
  const pickup = form.fulfil === 'pickup';
  const branch = S().branches.find((b) => b.id === form.branch) || S().branches[0];
  const o = {
    at: new Date().toISOString(), status: 'new', customer: shopper.api?.id?.() || '', lang, name: form.name.slice(0, 80), mobile, fulfil: form.fulfil, website: form.website || '',
    branch: pickup && branch ? branch.id : '', gov: pickup ? '' : form.gov, address: pickup ? '' : form.address.slice(0, 300), notes: (form.notes || '').slice(0, 400),
    lines: order.lines.map(({ id, size, sizeAr, ar, en, qty, unit, total }) => ({ id, size, sizeAr, ar, en, qty, unit, total })), subtotal: order.subtotal, savings: order.savings, delivery: order.delivery, total: order.total,
  };
  if (!checkoutToken) checkoutToken = newToken();
  sending = true;
  const button = el.querySelector('[type="submit"]');
  if (button) { button.disabled = true; button.textContent = raw('checkout.sending'); }
  const answer = await sendOrder(o, checkoutToken, pickup && branch ? branch.ar : '');
  sending = false;
  if (!answer.ok) {
    if (['price-changed', 'not-available'].includes(answer.error)) {
      const fresh = await loadContent();
      if (fresh) content = fresh;
      checkoutToken = ''; formNote = 'bag.changed';
    } else if (answer.error === 'orders-off') formNote = 'err.off';
    else if (answer.error === 'locked') formNote = 'err.busy';
    else if (['name', 'mobile', 'gov', 'address', 'consent'].includes(answer.error)) formErrors[answer.error] = true;
    else formNote = 'err.send';
    if (route.name === 'checkout') { render(); app.querySelector('.warn, .err')?.scrollIntoView({ block: 'center' }); }
    return;
  }
  delete o.website;
  o.no = answer.no;
  measurement.order(o);
  const orders = db.get('orders', []);
  db.set('orders', [o, ...(Array.isArray(orders) ? orders : [])].slice(0, LIVE ? 20 : 200));
  setBag([]);
  form = shopper.who() ? { fulfil: 'delivery' } : { fulfil: 'delivery', name: form.name, mobile: form.mobile };
  navigate(link(`/order/${o.no}`), { replace: true });
}

document.addEventListener('click', (event) => {
  const el = event.target.closest('[data-act]');
  if (el) { act(el); return; }
  const a = event.target.closest('a[href]');
  if (!a || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || a.target || !content) return;
  const href = a.getAttribute('href');
  if (LIVE ? href.startsWith('/') && !href.startsWith('//') && !href.startsWith('/admin') : href.startsWith('#/')) { event.preventDefault(); navigate(href, { toList: a.matches('.nook,.pg') }); }
});
function act(el) {
  const { act: name, id } = el.dataset;
  if (name === 'add') {
    const p = product(id);
    if (!p || !canBuy(p)) return;
    const o = sized(p) ? sizeOf(p, el.dataset.size) || lead(p) : p;
    const size = o === p ? '' : o.id;
    const add = el.dataset.qty === 'page' ? pageQty : 1;
    const line = bag.find((l) => l.id === id && l.size === size);
    const full = line ? line.qty >= mostOf(o) : bag.length >= MAX_LINES;
    if (line) setBag(bag.map((l) => (l === line ? { ...l, qty: Math.min(mostOf(o), l.qty + add) } : l)));
    else if (!full) setBag([...bag, { id, size, qty: Math.min(mostOf(o), add) }]);
    syncCounts(); note(full && line ? raw('bag.most', { n: line.qty }) : raw('toast.added'), { p, name: fullName(p, o, lang), href: link('/bag'), label: raw('toast.view') });
  } else if (name === 'save') {
    const on = !saved.includes(id);
    saved = on ? [...saved, id] : saved.filter((x) => x !== id);
    db.set('saved', saved); syncCounts();
    if (route.name === 'saved' && !on) { render(); return; }
    app.querySelectorAll(`.heart[data-id="${CSS.escape(id)}"]`).forEach((b) => { b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', raw(on ? 'card.unsave' : 'card.save')); });
    note(raw(on ? 'toast.saved' : 'toast.unsaved'));
  } else if (name === 'pq') {
    const p = product(route.param);
    const most = p ? mostOf(picked(p)) : MAX_QTY;
    const asked = pageQty + Number(el.dataset.d);
    pageQty = Math.min(most, Math.max(1, asked));
    const out = document.getElementById('pq'); if (out) out.textContent = pageQty;
    const hint = document.getElementById('most'); if (hint) hint.textContent = asked > most && most < MAX_QTY ? raw('bag.most', { n: most }) : '';
  } else if (name === 'qty' || name === 'remove') {
    const line = bag.find((l) => l.id === id && l.size === el.dataset.size);
    if (!line) return;
    const qty = name === 'remove' ? 0 : line.qty + Number(el.dataset.d);
    setBag(qty < 1 ? bag.filter((l) => l !== line) : bag.map((l) => (l === line ? { ...l, qty } : l)));
    render();
  } else if (name === 'lang') {
    const formEl = app.querySelector('[data-form="checkout"]'); if (formEl) readForm(formEl);
    const y = window.scrollY;
    if (LIVE) {
      const path = location.pathname.replace(/^\/en(?=\/|$)/, '') || '/';
      lang = lang === 'ar' ? 'en' : 'ar';
      history.replaceState(null, '', `${link(path)}${location.search}`);
      readAddress();
    } else { lang = lang === 'ar' ? 'en' : 'ar'; }
    db.set('lang', lang);
    render(); window.scrollTo(0, y);
  } else if (name === 'menu') openMenu();
  else if (name === 'menu-close') closeMenu();
  else if (name === 'rooms') el.setAttribute('aria-expanded', String(el.closest('.map').classList.toggle('is-open')));
  else if (name === 'room') lightRoom(Number(el.dataset.i));
  else if (name === 'lights') {
    pauseLights(!house.paused);
    el.setAttribute('aria-label', raw(house.paused ? 'hero.house.play' : 'hero.house.pause'));
    el.innerHTML = icon(house.paused ? 'play' : 'pause');
  } else if (name === 'retry') start();
}
document.addEventListener('submit', (event) => {
  const el = event.target.closest('[data-form]');
  if (!el) return;
  event.preventDefault();
  if (el.dataset.form === 'search') navigate(link('/shop', { q: String(new FormData(el).get('q')).trim() }));
  if (el.dataset.form === 'checkout') submitOrder(el);
});
let typing = 0;
document.addEventListener('input', (event) => {
  const el = event.target;
  if (el.dataset?.input === 'q') { clearTimeout(typing); typing = setTimeout(() => setQuery({ q: el.value.trim() }), 180); }
});
document.addEventListener('change', (event) => {
  const el = event.target;
  if (el.dataset?.input === 'sort') setQuery({ sort: el.value });
  if (el.dataset?.input === 'size') pickSize(el.value);
  if (el.dataset?.input === 'offers') setQuery({ offers: el.checked ? '1' : '' });
  const formEl = el.closest('[data-form="checkout"]');
  if (formEl) {
    readForm(formEl);
    if (el.name === 'fulfil' || el.name === 'gov') { formErrors = {}; render(); document.querySelector(el.name === 'gov' ? '#f-gov' : `input[name="fulfil"][value="${form.fulfil}"]`)?.focus(); }
  }
});
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && menuOpen) closeMenu(); });
window.addEventListener('popstate', () => { if (content && location.hash !== '#main') open(scrolls.get(location.href) || 0); });
// A turned phone or a resized window changes the room the banner has. The address bar sliding away
// does not: the banner is measured against the screen with that bar showing.
window.addEventListener('resize', fitHouse);
document.fonts?.addEventListener?.('loadingdone', fitHouse);
// Another tab changed the bag, or the demo's admin saved a change: show it here too.
window.addEventListener('storage', async (event) => {
  const key = ownKey(event.key);
  if (!key || !content || sending) return;
  if (!LIVE && key === 'content') content = await loadContent();
  if (['bag', 'saved', 'content'].includes(key)) { loadLocal(); if (route.name === 'checkout') syncCounts(); else render(); }
});

async function start() {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  // Links shared before the site had real addresses (#/p/<id>) are sent to the new ones.
  if (LIVE && /^#\/(?!\/)/.test(location.hash)) history.replaceState(null, '', location.hash.slice(1));
  readAddress();
  loadLocal();
  content = await loadContent();
  if (!content) { splashLeave(); renderOffline(); return; }
  render();
  shopper.start();
  const pics = [...document.querySelectorAll('#house img')];
  await Promise.race([Promise.all(pics.map((im) => (im.decode ? im.decode().catch(() => {}) : null))), new Promise((done) => setTimeout(done, 2500))]);
  splashLeave();
}
start();
