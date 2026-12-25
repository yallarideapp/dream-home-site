// Google Analytics and Google Ads conversions, only after the visitor agrees.
// Nothing from Google loads before "Accept". Without IDs in the admin, after "No thanks", and
// always in the demo copy, the site asks nothing and sends nothing to Google. What is sent is the
// order number, the products and the total: never a name, a phone number or an address.
import { trackingOn } from '../../shared/tracking.js';
import { db } from './store.js';

const LIVE = __MODE__ === 'live';
const DENIED = { ad_storage: 'denied', analytics_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' };
const GRANTED = { ad_storage: 'granted', analytics_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'denied' };
let ids = null;       // the owner's IDs, while measuring is on
let raw = (key) => key;
let loaded = false;

function gtag() { window.dataLayer.push(arguments); } // Google's own script reads "arguments", not a list
function load() {
  if (loaded || !ids) return;
  loaded = true;
  window.dataLayer = window.dataLayer || [];
  gtag('consent', 'default', DENIED);
  gtag('consent', 'update', GRANTED);
  gtag('js', new Date());
  for (const id of [ids.gaId, ids.adsId]) if (id) gtag('config', id);
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ids.gaId || ids.adsId)}`;
  document.head.append(script);
}
function ask(on) {
  document.getElementById('consent')?.remove();
  if (!on) return;
  const box = document.createElement('section');
  box.id = 'consent'; box.className = 'measure-ask'; box.setAttribute('aria-label', raw('consent.label'));
  const text = document.createElement('p'); text.textContent = raw('consent.text');
  const row = document.createElement('div');
  for (const [value, key, look] of [['yes', 'consent.yes', 'btn-lamp'], ['no', 'consent.no', 'btn-night']]) {
    const button = document.createElement('button');
    button.type = 'button'; button.className = `btn ${look}`; button.dataset.consent = value; button.textContent = raw(key);
    row.append(button);
  }
  box.append(text, row);
  document.body.append(box);
}
// After each drawing of the page: the banner follows the language, and the footer link shows.
function refresh(settings, text) {
  raw = text;
  ids = LIVE && trackingOn(settings) ? settings.tracking : null;
  document.querySelectorAll('[data-measure]').forEach((el) => { el.hidden = !ids; });
  const choice = db.get('consent', '');
  if (ids && choice === 'yes') load();
  ask(Boolean(ids) && choice !== 'yes' && choice !== 'no');
}
function choose(value) {
  if (value === 'ask') { ask(Boolean(ids)); document.querySelector('#consent button')?.focus(); return; }
  db.set('consent', value);
  ask(false);
  if (value === 'yes') { if (loaded) gtag('consent', 'update', GRANTED); else load(); } else if (loaded) gtag('consent', 'update', DENIED);
}
const agreed = () => loaded && ids && db.get('consent', '') === 'yes';
function order(o) {
  if (!agreed()) return;
  const value = o.total / 1000;
  gtag('event', 'purchase', { transaction_id: o.no, value, currency: 'JOD', items: o.lines.map((l) => ({ item_id: l.id, item_name: l.en, item_variant: l.size || undefined, price: l.unit / 1000, quantity: l.qty })) });
  if (ids.adsId && ids.adsOrderLabel) gtag('event', 'conversion', { send_to: `${ids.adsId}/${ids.adsOrderLabel}`, value, currency: 'JOD', transaction_id: o.no });
}
function contact(href) {
  const method = href.startsWith('https://wa.me/') ? 'whatsapp' : href.startsWith('tel:') ? 'phone' : '';
  if (!method || !agreed()) return;
  gtag('event', 'generate_lead', { method });
  if (ids.adsId && ids.adsContactLabel) gtag('event', 'conversion', { send_to: `${ids.adsId}/${ids.adsContactLabel}` });
}
// Measuring must never get in the way of the shop.
const safe = (run) => (...args) => { try { run(...args); } catch (error) { console.error('measurement', error); } };
if (LIVE) document.addEventListener('click', safe((event) => {
  const button = event.target.closest('[data-consent]');
  if (button) { choose(button.dataset.consent); return; }
  const a = event.target.closest('a[href]');
  if (a) contact(a.getAttribute('href'));
}));
export const measurement = { refresh: safe(refresh), order: safe(order) };
