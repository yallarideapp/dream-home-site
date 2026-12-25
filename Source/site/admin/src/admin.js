// Dream Home admin. Edits are a draft until "Publish" sends them to every visitor. Order status
// and private notes are saved at once. In the demo copy everything stays in this browser.
import { cleanContent, defaultContent, isSiteFile, LIMITS, postCode, postUrl, categoryImage, houseRooms } from '../../../shared/content.js';
import { toFils, jd, latinDigits, money, hasOffer, priced, savingPct, sized, sizesOf, lead, unitPrice, manyPrices, outOfStock, whatsappDigits, GOVERNORATES } from '../../../shared/pricing.js';
import { TEXT, IMPORTANT_TEXT, TEXT_AREAS } from '../../../shared/site-text.js';
import { trackingValueOk, trackingOn } from '../../../shared/tracking.js';
import { db, ownKey } from '../../src/store.js';
import { icon, logoMark, wordmark } from '../../src/icons.js';
import { backend, LIVE } from './backend.js';
import { AR } from './ar.js';
import { makeReach } from './reach.js';
import { mine } from '../../../shared/history.js';
import '../../../shared/shopper-rules.js';
import '../../src/shopper/shopper-admin.js';

if (__MODE__ !== 'live') require('../../src/shopper/shopper-demo.js');

const root = document.getElementById('admin');
let lang = db.get('adminLang', 'ar') === 'en' ? 'en' : 'ar';
let gate = 'wait';        // wait | setup | off | login | broken | open
let draft = null;
let baseline = '';
let version = 0;
let dirty = false;
let busy = false;
let tab = 'overview';
let sales = { orders: [], counts: {}, more: false, loaded: false };
let telegram = null;
const ui = { q: '', cat: 'all', edit: null, area: 'important', textQ: '', orders: 'all', orderQ: '', open: null, newCat: null, channel: '', modal: null, msg: null, chats: null, gateError: '' };

window.__adminMissing = new Set();
// The English sentence is the key. "##" separates two meanings of the same words.
function t(en, values) {
  let s = en;
  if (lang === 'ar') { if (AR[en]) s = AR[en]; else window.__adminMissing.add(en); }
  s = s.split('##')[0];
  return esc(values ? s.replace(/\{(\w+)\}/g, (m, k) => (k in values ? `\u2068${values[k]}\u2069` : m)) : s);
}
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nm = (o) => (lang === 'ar' ? o.ar : o.en) || o.ar || o.en || '';
const img = (src, cls = '') => (src ? `<img class="${cls}" src="${src.startsWith('data:') ? src : `../${esc(src)}`}" alt="" loading="lazy" decoding="async">` : `<span class="noimg ${cls}">${logoMark(36)}</span>`);
const STATUS = [['new', 'New'], ['confirmed', 'Confirmed'], ['out', 'Out for delivery'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled']];
const statusName = (id) => t((STATUS.find((s) => s[0] === id) || STATUS[0])[1]);
const TABS = [['overview', 'Overview', 'home'], ['orders', 'Orders', 'bag'], ['customers', 'Customers', 'user'], ['products', 'Products & prices', 'tag'], ['categories', 'Categories', 'grid'], ['home', 'Home page', 'heart'], ['texts', 'Website texts', 'globe'], ['contact', 'Contact & delivery', 'phone'], ['alerts', 'Alerts & email', 'bell'], ['settings', 'Settings', 'settings']];
const dateTime = (iso) => { try { return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-JO-u-nu-latn' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso)); } catch { return iso; } };
const siteHome = LIVE ? '/' : '../index.html';

// What the server answers, in the owner's words.
const FAILED = {
  network: 'No connection to the site. Check the internet and try again.', server: 'The site could not finish this. Try again in a minute.', locked: 'Too many tries. Wait 15 minutes, then try again.',
  'bad-password': 'The password is not right.', 'bad-code': 'The setup code is not right.', 'password-short': 'Use a password of 10 characters or more.', 'password-letter': 'Add at least one letter to the password.', 'password-common': 'This password is easy to guess: it is common, or it is only the store’s name. Choose another.', 'already-setup': 'A password was already made. Sign in with it.',
  'not-configured': 'The setup code has not been added on the server yet. See the guide.', 'photo-inline': 'This file carries photos inside it. Upload them again from the panel.', 'too-big': 'This is too large to publish.',
  'bad-token': 'The bot token is not right. Copy it again from BotFather.', 'bad-chat': 'The bot cannot write to this chat. Open the bot, press Start, then try again.', busy: 'Telegram asks to wait a little. Try again in a minute.',
  'other-reader': 'Another program reads this bot. Type the chat number yourself.', unreachable: 'Telegram did not answer. Try again in a minute.', conflict: 'This was changed in another window. Reload the page.',
  full: 'This browser has no room left. Remove some uploaded photos.', tracking: 'One of the Google IDs is not written as Google writes it. Copy it again.',
  'bad-phone': 'Write the WhatsApp number as 07 and eight digits, or with its country code.', 'bad-key': 'The CallMeBot key is not right. Copy it again from its message.',
  'push-service': 'This browser gave an address its alert service does not accept. Try Chrome, Edge, Firefox or Safari.', 'push-full': 'Five devices already receive alerts. Remove one first.', 'push-gone': 'This device is no longer on the list. Turn the alerts on again.', 'push-asked': 'The device did not allow alerts. Press the button again and choose Allow.', 'push-blocked': 'Alerts from this site are blocked on this device. Allow them in its settings.', 'push-down': 'The alert service did not answer. Try again in a minute.', 'push-refused': 'The alert service refused the alert. Turn the alerts off and on again.',
  'mail-key': 'The Resend key is not right. Copy it again.', 'mail-sender': 'Write the sender as an email address.', 'mail-owner': 'Write the owner’s email address.', 'mail-domain': 'This sender’s domain is not verified in Resend yet.', 'mail-site': 'Open the panel from the site’s https address, then save.', 'mail-quota': 'The emails of this Resend plan are used up for now.', 'mail-down': 'Resend did not answer. Try again in a minute.', 'changed-elsewhere': 'This was changed in another window. Reload the page.',
};
const failure = (r) => t(FAILED[r.error] || FAILED.server);

// A path names a place in the draft; "new.…" is the category being written, before it is added.
const isNew = (path) => path.startsWith('new.');
const rootOf = (path) => (isNew(path) ? { new: ui.newCat } : draft);
function getPath(path) { return path.split('.').reduce((o, k) => (o == null ? o : o[k]), rootOf(path)); }
function setPath(path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  const target = keys.reduce((o, k) => o[k], rootOf(path));
  if (value === undefined) delete target[last]; else target[last] = value;
  if (!isNew(path)) markDirty();
}
function markDirty() {
  dirty = true;
  root.querySelector('.state')?.classList.add('is-dirty');
  root.querySelectorAll('[data-needs-dirty]').forEach((b) => { b.disabled = false; });
}

// What must be fixed before the draft can be published.
function problems() {
  const list = [];
  draft.products.forEach((p) => {
    const label = p.ar || p.en || p.id;
    if (!p.ar.trim() && !p.en.trim()) list.push(t('A product has no name.'));
    if (sizesOf(p).some((o) => o.offer != null && !(Number.isInteger(o.price) && o.offer < o.price))) list.push(t('{name}: the offer price must be lower than the price, or left empty.', { name: label }));
    if (sized(p) && p.sizes.some((s) => !s.ar.trim() && !s.en.trim())) list.push(t('{name}: write a name for every size.', { name: label }));
    if (!draft.categories.some((c) => c.id === p.cat)) list.push(t('{name}: choose a category.', { name: label }));
  });
  draft.categories.forEach((c) => { if (!c.ar.trim() && !c.en.trim()) list.push(t('A category has no name.')); });
  if (!/^\d{9,15}$/.test(draft.settings.whatsapp)) list.push(t('The WhatsApp number needs its country code, digits only.'));
  if (!/^\d{6,15}$/.test(draft.settings.phone)) list.push(t('The phone number is missing.'));
  if (root.querySelector('.bad')) list.push(t('A highlighted field holds a value that cannot be used.'));
  return [...new Set(list)];
}

// ---------- signing in ----------
const brandBlock = () => `${logoMark(40)}<span class="brand-text">${wordmark()}<i>${t('Admin panel')}</i></span>`;
const langButton = () => `<button class="btn btn-lang" type="button" data-act="lang" aria-label="${lang === 'ar' ? 'Switch to English' : 'التحويل إلى العربية'}">${lang === 'ar' ? 'EN' : 'ع'}</button>`;
function gateView() {
  const secret = (name, label, auto, hint = '') => `<label class="f"><span>${label}</span><input type="password" name="${name}" dir="ltr" maxlength="200" autocomplete="${auto}" required>${hint ? `<small>${hint}</small>` : ''}</label>`;
  const error = ui.gateError ? `<p class="gate-error" role="alert">${ui.gateError}</p>` : '';
  let body = `<p class="muted">${t('One moment…')}</p>`;
  if (gate === 'login') body = `<h1>${t('Sign in')}</h1>${draft && dirty ? `<p class="muted">${t('Your sign-in ended. Your unpublished changes are still here.')}</p>` : ''}<form data-gate="login"><input type="text" name="username" value="admin" autocomplete="username" hidden>${secret('password', t('Password'), 'current-password')}<label class="tick"><input type="checkbox" name="keep"${reach.installed() ? ' checked' : ''}><span>${t('Keep me signed in on this device for 30 days')}</span></label>${error}<button class="btn btn-main" type="submit"${busy ? ' disabled' : ''}>${t('Sign in')}</button></form>`;
  if (gate === 'setup') body = `<h1>${t('Make the admin password')}</h1><p class="muted">${t('Type the setup code that was added on the server, then choose the password you will use from now on.')}</p><form data-gate="setup"><input type="text" name="username" value="admin" autocomplete="username" hidden>${secret('code', t('Setup code'), 'off')}${secret('password', t('New password'), 'new-password', t('10 characters or more. Let the phone save it.'))}${secret('again', t('The same password again'), 'new-password')}${error}<button class="btn btn-main" type="submit"${busy ? ' disabled' : ''}>${t('Save and enter')}</button></form>`;
  if (gate === 'off') body = `<h1>${t('Not ready yet')}</h1><p class="muted">${t('The setup code has not been added on the server yet. See the guide.')}</p><button class="btn btn-main" type="button" data-act="again">${t('Try again')}</button>`;
  if (gate === 'broken') body = `<h1>${t('The panel could not open')}</h1><p class="muted">${ui.gateError || t(FAILED.network)}</p><button class="btn btn-main" type="button" data-act="again">${t('Try again')}</button>`;
  return `<div class="gate"><div class="gate-top"><a class="brand" href="${siteHome}">${brandBlock()}</a>${langButton()}</div><main class="gate-card">${body}</main></div>`;
}

// ---------- views ----------
function shell(body) {
  const fresh = sales.counts.new || 0;
  return `<header class="bar">
      <a class="brand" href="#overview">${brandBlock()}</a>
      <span class="state${dirty ? ' is-dirty' : ''}"><b class="s-dirty">${t('Changes not published yet')}</b><b class="s-clean">${t(LIVE ? 'Everything is published' : 'Saved in this browser')}</b></span>
      <div class="bar-tools">
        <button class="btn btn-main" type="button" data-act="publish" data-needs-dirty${dirty && !busy ? '' : ' disabled'}>${t(busy ? 'Publishing…' : 'Publish')}</button>
        <button class="btn" type="button" data-act="discard" data-needs-dirty${dirty && !busy ? '' : ' disabled'}>${t('Discard')}</button>
        <a class="btn" href="${siteHome}" target="_blank" rel="noopener">${t('View the site')}</a>
        ${LIVE ? `<button class="btn" type="button" data-act="logout">${t('Sign out')}</button>` : ''}${langButton()}
      </div>
    </header>
    <div class="layout">
      <nav class="side" aria-label="${t('Sections')}">${TABS.map(([id, label, ic]) => `<a href="#${id}"${tab === id ? ' aria-current="page"' : ''}>${icon(ic)}<span>${t(label)}</span>${id === 'orders' && fresh ? `<b class="pill">${fresh}</b>` : ''}</a>`).join('')}</nav>
      <main class="main" id="main">
        ${ui.msg ? `<div class="msg msg-${ui.msg.kind}" role="status">${ui.msg.html}<button type="button" class="x" data-act="msg-close" aria-label="${t('Close')}">${icon('close')}</button></div>` : ''}
        ${LIVE ? '' : `<p class="notice">${icon('globe')}<span>${t('Demo copy: no password, and every change and order stays in this browser. On the live site the panel opens with a password and publishes to every visitor.')}</span></p>`}
        ${body}
      </main>
    </div>${ui.modal ? modal() : ''}`;
}
const head = (title, text = '', tools = '') => `<div class="head"><div><h1>${title}</h1>${text ? `<p>${text}</p>` : ''}</div>${tools ? `<div class="head-tools">${tools}</div>` : ''}</div>`;
const field = (label, control, hint = '') => `<label class="f"><span>${label}</span>${control}${hint ? `<small>${hint}</small>` : ''}</label>`;
const input = (path, extra = '') => `<input type="text" data-path="${path}" value="${esc(getPath(path) ?? '')}" ${extra}>`;
const area = (path, extra = '') => `<textarea rows="2" data-path="${path}" ${extra}>${esc(getPath(path) ?? '')}</textarea>`;
const moneyInput = (path, extra = '') => { const v = getPath(path); return `<input type="text" inputmode="decimal" dir="ltr" data-path="${path}" data-kind="money" value="${Number.isInteger(v) ? jd(v) : ''}" ${extra}>`; };
const countInput = (path, extra = '') => `<input type="text" inputmode="numeric" dir="ltr" data-path="${path}" data-kind="count" maxlength="5" value="${getPath(path) ?? ''}" placeholder="—" ${extra}>`;
const upload = (path, label, small = true) => `<label class="btn${small ? ' btn-sm' : ''}">${small ? '' : icon('plus')}<span>${label}</span><input type="file" accept="image/*" data-upload="${path}" hidden></label>`;
const check = (path, label, invert = false) => `<label class="tick"><input type="checkbox" data-path="${path}" data-kind="${invert ? 'not' : 'bool'}"${(invert ? !getPath(path) : getPath(path)) ? ' checked' : ''}><span>${label}</span></label>`;

function overview() {
  const p = draft.products;
  const s = draft.settings;
  const stats = [[t('New orders'), sales.counts.new || 0, '#orders'], [t('Products shown'), p.filter((x) => !x.hidden).length, '#products'], [t('On offer'), p.filter((x) => !x.hidden && hasOffer(x)).length, '#products'], [t('Hidden or sold out'), p.filter((x) => x.hidden || outOfStock(x)).length, '#products']];
  const noPrice = p.filter((x) => !x.hidden && !priced(x)).length;
  const noPhoto = p.filter((x) => !x.hidden && !/^(api|data)/.test(x.img)).length;
  const steps = [
    [null, t('Check every price and offer against the store today'), t('The shipped prices come from the store’s Instagram posts, read on 22 Dec 2026.'), '#products'],
    [noPrice === 0, t('Add prices for the products marked "price on request"'), t('{n} products were posted without a price.', { n: noPrice }), '#products'],
    [noPhoto === 0, t('Put the shop’s own photos on the products'), t('{n} products still show a picture cut from an Instagram post, or none.', { n: noPhoto }), '#products'],
    [!!(s.delivery.amman || s.delivery.other), t('Set the delivery fees'), t('Until they are set, the site says the store confirms the fee.'), '#contact'],
    [!!(s.hours.ar || s.hours.en), t('Add the opening hours'), t('The store does not publish them, so the site asks shoppers to call.'), '#contact'],
    [s.branches.every((b) => b.map), t('Add a map link for each branch'), t('Copy it from Google Maps: Share, then Copy link.'), '#contact'],
    ...(LIVE ? [[reach.ready() === null ? null : reach.ready() || !!telegram?.enabled, t('Turn on order alerts'), t('On your phone, on Telegram or by email, so no order is missed.'), '#alerts']] : []),
    [null, t('Have the owner review the Privacy Policy and the Terms'), t('They were drafted from what the site does. Returns, warranty and payment terms are left for the store.'), ''],
    [null, t('Replace the redrawn logo with the store’s original file'), t('The logo on the site was redrawn from the one printed on the store’s photos.'), ''],
    [!s.concept, t('Turn off the concept notice'), t('Only when the store adopts the site.'), '#settings'],
    [s.search && !s.concept, t('Show the site on Google'), t('After the concept notice is off.'), '#settings'],
  ];
  return `${head(t('Overview'), t('A quick look at the shop and what is left before going live.'))}
    <div class="stats">${stats.map(([label, n, href]) => `<a class="stat" href="${href}"><b>${n}</b><span>${label}</span></a>`).join('')}</div>
    <section class="card"><div class="card-head"><h2>${t('Latest orders')}</h2><a href="#orders">${t('All orders')}</a></div>
      ${sales.orders.length ? `<ul class="rows">${sales.orders.slice(0, 5).map((o) => `<li><b dir="ltr">${esc(o.no)}</b><span>${esc(o.name)}</span><span>${esc(money(o.total, lang))}</span><i class="chip st-${esc(o.status)}">${statusName(o.status)}</i></li>`).join('')}</ul>` : `<p class="muted">${t(LIVE ? 'No orders yet. They appear here by themselves.' : 'No orders yet in this browser. Place a test order from the storefront to see it here.')}</p>`}</section>
    <section class="card"><div class="card-head"><h2>${t('Before the site goes live')}</h2></div>
      <ul class="steps">${steps.map(([done, title, text, href]) => `<li class="${done === true ? 'is-done' : done === false ? 'is-todo' : ''}"><span class="step-ic">${done === true ? icon('check') : ''}</span><div><b>${title}</b><p>${text}</p></div>${href ? `<a class="btn btn-sm" href="${href}">${t('Open')}</a>` : ''}</li>`).join('')}</ul></section>`;
}

function orderCard(o) {
  const open = ui.open === o.no;
  const gov = GOVERNORATES.find((g) => g[0] === o.gov);
  const branch = draft.settings.branches.find((b) => b.id === o.branch);
  return `<article class="order${open ? ' is-open' : ''}">
      <button class="order-top" type="button" data-act="open-order" data-no="${esc(o.no)}" aria-expanded="${open}"><b dir="ltr">${esc(o.no)}</b><span class="who">${esc(o.name)}<small dir="ltr">${esc(o.mobile)}</small></span><span class="muted">${esc(dateTime(o.at))}</span><strong>${esc(money(o.total, lang))}</strong><i class="chip st-${esc(o.status)}">${statusName(o.status)}</i></button>
      ${open ? `<div class="order-body">
        <dl class="facts"><div><dt>${t('Customer')}</dt><dd>${esc(o.name)}</dd></div><div><dt>${t('Mobile')}</dt><dd><a href="tel:+962${esc(o.mobile.slice(1))}" dir="ltr">${esc(o.mobile)}</a></dd></div>
          <div><dt>${t('Receiving')}</dt><dd>${o.fulfil === 'pickup' ? `${t('Pickup')}: ${esc(branch ? nm(branch) : o.branch)}` : `${t('Delivery')}: ${esc(gov ? (lang === 'ar' ? gov[1] : gov[2]) : '')}`}</dd></div>
          ${o.address ? `<div><dt>${t('Address')}</dt><dd>${esc(o.address)}</dd></div>` : ''}${o.notes ? `<div><dt>${t('Customer notes')}</dt><dd>${esc(o.notes)}</dd></div>` : ''}</dl>
        <ul class="rows">${o.lines.map((l) => `<li><span>${l.qty} × <span dir="auto">${esc(nm(l))}</span></span><span>${esc(money(l.total, lang))}</span></li>`).join('')}
          <li class="sumrow"><span>${t('Products total')}</span><span>${esc(money(o.subtotal, lang))}</span></li>
          <li class="sumrow"><span>${t('Delivery fee')}</span><span>${o.fulfil === 'pickup' ? t('Pickup') : o.delivery ? esc(money(o.delivery, lang)) : t('The store confirms it with the customer')}</span></li>
          <li class="sumrow total"><span>${t('Total')}</span><span>${esc(money(o.total, lang))}</span></li></ul>
        <div class="order-tools">${field(t('Status'), `<select data-order="${esc(o.no)}" data-field="status">${STATUS.map(([id, label]) => `<option value="${id}"${o.status === id ? ' selected' : ''}>${t(label)}</option>`).join('')}</select>`)}
          ${field(t('Private note'), `<input type="text" maxlength="300" data-order="${esc(o.no)}" data-field="note" value="${esc(o.note)}">`)}
          <a class="btn" href="https://wa.me/962${esc(o.mobile.slice(1))}" target="_blank" rel="noopener">${icon('whatsapp')}<span>${t('WhatsApp the customer')}</span></a>
          <button class="btn btn-danger" type="button" data-act="ask-delete-order" data-no="${esc(o.no)}">${icon('trash')}<span>${t('Delete')}</span></button></div>
      </div>` : ''}</article>`;
}
function ordersView() {
  const all = Object.values(sales.counts).reduce((n, x) => n + x, 0);
  return `${head(t('Orders'), t(LIVE ? 'New orders appear here by themselves. Status and notes are saved at once.' : 'Orders placed in this browser. On the live site every order arrives here by itself.'), LIVE ? `<button class="btn" type="button" data-act="refresh">${t('Refresh')}</button>` : '')}
    <div class="tabs"><button type="button" data-act="orders" data-v="all" class="${ui.orders === 'all' ? 'is-on' : ''}">${t('All')} <i>${all}</i></button>${STATUS.map(([id, label]) => `<button type="button" data-act="orders" data-v="${id}" class="${ui.orders === id ? 'is-on' : ''}">${t(label)} <i>${sales.counts[id] || 0}</i></button>`).join('')}</div>
    <div class="filters"><input type="search" data-ui="orderQ" value="${esc(ui.orderQ)}" placeholder="${t('Search by order number, name or mobile')}" aria-label="${t('Search by order number, name or mobile')}"></div>
    <div class="olist" id="olist">${sales.orders.length ? sales.orders.map(orderCard).join('') : `<p class="empty">${t(!sales.loaded ? 'One moment…' : ui.orderQ.trim() ? 'No orders match.' : 'No orders here.')}</p>`}
    ${sales.more ? `<div class="btn-row"><button class="btn" type="button" data-act="older">${t('Older orders')}</button></div>` : ''}</div>`;
}

function productsView() {
  if (ui.edit !== null && draft.products[ui.edit]) return productForm(ui.edit);
  const words = ui.q.trim().toLowerCase();
  const list = draft.products.map((p, i) => [p, i]).filter(([p]) => (ui.cat === 'all' || p.cat === ui.cat) && (!words || `${p.ar} ${p.en} ${p.brand || ''}`.toLowerCase().includes(words)));
  return `${head(t('Products & prices'), t('{n} products. Prices are in Jordanian dinars.', { n: draft.products.length }), `<button class="btn btn-brand" type="button" data-act="add-product">${icon('plus')}<span>${t('Add product')}</span></button>`)}
    <div class="filters"><input type="search" data-ui="q" value="${esc(ui.q)}" placeholder="${t('Search products')}" aria-label="${t('Search products')}">
      <select data-ui="cat" aria-label="${t('Category')}"><option value="all">${t('All categories')}</option>${draft.categories.map((c) => `<option value="${esc(c.id)}"${ui.cat === c.id ? ' selected' : ''}>${esc(nm(c))}</option>`).join('')}</select></div>
    <div class="plist" id="plist">${list.length ? list.map(([p, i]) => productRow(p, i)).join('') : `<p class="empty">${t('No products match.')}</p>`}</div>`;
}
// How many the shop has. Tapping it opens the quantities, without opening the whole product.
function stockBadge(p, i) {
  const all = sizesOf(p);
  const left = (o) => (outOfStock(o) ? 0 : o.stock);
  const out = outOfStock(p);
  const known = all.every((o) => Number.isInteger(left(o)));
  const n = known ? all.reduce((sum, o) => sum + left(o), 0) : 0;
  return `<button class="chip stock${out ? ' chip-dark' : known ? ' st-delivered' : ''}" type="button" data-act="stock" data-i="${i}" title="${t('Change the quantity')}">${icon('edit')}${out ? t('Out of stock') : known ? t('In stock: {n}', { n }) : t('Quantity not set')}</button>`;
}
function productRow(p, i) {
  const o = lead(p);
  const cat = draft.categories.find((c) => c.id === p.cat);
  return `<article class="pcard${p.hidden ? ' is-hidden' : ''}">
    <button class="pimg" type="button" data-act="edit" data-i="${i}" aria-label="${t('Edit')}">${img(p.img)}</button>
    <div class="pmain"><b dir="auto">${esc(nm(p) || t('New product'))}</b><span class="muted">${esc(cat ? nm(cat) : '')}${p.brand ? ` · ${esc(p.brand)}` : ''}</span>
      <div class="pflags">${priced(o) ? `<strong>${manyPrices(p) ? `<small>${t('From')}</small> ` : ''}${esc(money(unitPrice(o), lang))}</strong>${hasOffer(o) ? `<s>${esc(money(o.price, lang))}</s><i class="chip chip-offer" dir="ltr">-${savingPct(o)}%</i>` : hasOffer(p) ? `<i class="chip chip-offer">${t('On offer')}</i>` : ''}` : `<i class="chip">${t('Price on request')}</i>`}${sized(p) ? `<i class="chip">${t('Sizes: {n}', { n: p.sizes.length })}</i>` : ''}${stockBadge(p, i)}${p.hidden ? `<i class="chip chip-dark">${t('Hidden')}</i>` : ''}${p.isNew ? `<i class="chip">${t('New')}</i>` : ''}</div></div>
    <div class="ptools">
      <button type="button" class="tool" data-act="edit" data-i="${i}" title="${t('Edit')}" aria-label="${t('Edit')}">${icon('edit')}</button>
      <button type="button" class="tool" data-act="toggle" data-i="${i}" data-flag="hidden" title="${t(p.hidden ? 'Show on the site' : 'Hide from the site')}" aria-label="${t(p.hidden ? 'Show on the site' : 'Hide from the site')}" aria-pressed="${!p.hidden}">${icon(p.hidden ? 'eyeOff' : 'eye')}</button>
      <button type="button" class="tool" data-act="copy" data-i="${i}" title="${t('Duplicate')}" aria-label="${t('Duplicate')}">${icon('copy')}</button>
      <button type="button" class="tool" data-act="move" data-i="${i}" data-d="-1" title="${t('Move up')}" aria-label="${t('Move up')}"${i === 0 ? ' disabled' : ''}><span class="up">${icon('chevron')}</span></button>
      <button type="button" class="tool" data-act="move" data-i="${i}" data-d="1" title="${t('Move down')}" aria-label="${t('Move down')}"${i === draft.products.length - 1 ? ' disabled' : ''}><span class="down">${icon('chevron')}</span></button>
      <button type="button" class="tool tool-danger" data-act="ask-delete" data-i="${i}" title="${t('Delete')}" aria-label="${t('Delete')}">${icon('trash')}</button>
    </div></article>`;
}
// One price for a product of one size, or a row for each size with its own price, offer and quantity.
function pricesBlock(p, b, i) {
  const boxes = (at) => `${field(t('Price (JD)'), moneyInput(`${at}.price`, 'placeholder="0.00"'), sized(p) ? '' : t('Leave empty for "price on request".'))}
        ${field(t('Offer price (JD)'), moneyInput(`${at}.offer`, 'placeholder="0.00"'), sized(p) ? '' : t('Lower than the price. The old price is shown crossed out.'))}
        ${field(t('Quantity (optional)'), countInput(`${at}.stock`), sized(p) ? '' : t('Empty = not counted. 0 = out of stock. Change it yourself as you sell.'))}`;
  if (!sized(p)) return `<div class="three">${boxes(b)}</div><div class="btn-row"><button class="btn btn-sm" type="button" data-act="add-size" data-i="${i}">${icon('plus')}<span>${t('This product comes in several sizes')}</span></button></div>`;
  return `<div class="szs"><div class="card-head"><h2>${t('Sizes and prices')}</h2><button class="btn btn-sm" type="button" data-act="add-size" data-i="${i}"${p.sizes.length >= LIMITS.sizes ? ' disabled' : ''}>${icon('plus')}<span>${t('Add a size')}</span></button></div>
      <p class="muted">${t('Leave a price empty for "price on request". A quantity is optional: empty = not counted, 0 = out of stock.')}</p>
      ${p.sizes.map((s, k) => `<div class="branch"><div class="two">${field(t('Size (Arabic)'), input(`${b}.sizes.${k}.ar`, `dir="rtl" maxlength="40" placeholder="${lang === 'ar' ? 'مثال: 26 سم' : '26 سم'}"`))}${field(t('Size (English)'), input(`${b}.sizes.${k}.en`, 'dir="ltr" maxlength="40" placeholder="26 cm"'))}</div>
        <div class="three">${boxes(`${b}.sizes.${k}`)}</div>
        <div class="ticks">${check(`${b}.sizes.${k}.soldOut`, t('Out of stock'))}<span class="sz-tools"><button type="button" class="tool" data-act="move-size" data-i="${i}" data-k="${k}" data-d="-1" aria-label="${t('Move up')}"${k === 0 ? ' disabled' : ''}><span class="up">${icon('chevron')}</span></button><button type="button" class="tool" data-act="move-size" data-i="${i}" data-k="${k}" data-d="1" aria-label="${t('Move down')}"${k === p.sizes.length - 1 ? ' disabled' : ''}><span class="down">${icon('chevron')}</span></button><button type="button" class="tool tool-danger" data-act="del-size" data-i="${i}" data-k="${k}" title="${t('Remove this size')}" aria-label="${t('Remove this size')}">${icon('trash')}</button></span></div></div>`).join('')}</div>`;
}
function productForm(i) {
  const p = draft.products[i];
  const b = `products.${i}`;
  return `${head(esc(nm(p) || t('New product')), '', `<button class="btn" type="button" data-act="back">${t('Back to the list')}</button>`)}
    <section class="card form">
      <div class="photo"><div class="photo-box">${img(p.img)}</div><div>${upload(`${b}.img`, t(p.img ? 'Replace the photo' : 'Upload a photo'), false)}<small>${t('Square photos look best. The photo is resized in the browser before it is saved.')}</small></div></div>
      <div class="two">${field(t('Name (Arabic)'), input(`${b}.ar`, 'dir="rtl" maxlength="120"'))}${field(t('Name (English)'), input(`${b}.en`, 'dir="ltr" maxlength="120"'))}</div>
      <div class="two">${field(t('Category'), `<select data-path="${b}.cat">${draft.categories.map((c) => `<option value="${esc(c.id)}"${p.cat === c.id ? ' selected' : ''}>${esc(nm(c))}</option>`).join('')}</select>`)}${field(t('Brand (optional)'), input(`${b}.brand`, 'maxlength="40" dir="auto"'), t('Named in the trademark notice in the footer.'))}</div>
      ${pricesBlock(p, b, i)}
      <div class="three">${field(t('Warranty (Arabic, optional)'), input(`${b}.warrantyAr`, 'dir="rtl" maxlength="80"'), t('How long, for example: a year. It shows on the product page.'))}${field(t('Warranty (English, optional)'), input(`${b}.warrantyEn`, 'dir="ltr" maxlength="80"'))}${field(t('Instagram post (optional)'), `<input type="text" dir="ltr" data-path="${b}.post" data-kind="post" value="${esc(postUrl(p.post))}" placeholder="https://www.instagram.com/p/...">`)}</div>
      <div class="two">${field(t('Description (Arabic, optional)'), area(`${b}.noteAr`, 'dir="rtl" maxlength="600"'))}${field(t('Description (English, optional)'), area(`${b}.noteEn`, 'dir="ltr" maxlength="600"'))}</div>
      ${LIVE ? `<p class="addr">${/^item-\d+$/.test(p.id) ? t('This product gets its own address the first time it is published in sight of shoppers.') : `<span>${t('Its address')}</span> <code dir="ltr">${esc(location.origin)}/p/${esc(p.id)}</code> <button class="btn btn-sm" type="button" data-act="copy-link" data-id="${esc(p.id)}">${icon('copy')}<span>${t('Copy')}</span></button>`}</p>` : ''}
      <div class="ticks">${check(`${b}.hidden`, t('Show on the site'), true)}${check(`${b}.soldOut`, t(sized(p) ? 'Out of stock in every size' : 'Out of stock'))}${check(`${b}.isNew`, t('Mark as new'))}</div>
      <div class="form-end"><button class="btn btn-brand" type="button" data-act="back">${t('Done')}</button><button class="btn btn-danger" type="button" data-act="ask-delete" data-i="${i}">${icon('trash')}<span>${t('Delete')}</span></button></div>
    </section>`;
}

// The picture a category came with, or none for one the owner added.
const firstImage = (id) => defaultContent().categories.find((c) => c.id === id)?.img || '';
function categoriesView() {
  return `${head(t('Categories'), t('Rename, reorder or add the sections shoppers browse.'), `<button class="btn btn-brand" type="button" data-act="new-cat"${draft.categories.length >= LIMITS.categories || ui.newCat ? ' disabled' : ''}>${icon('plus')}<span>${t('Add category')}</span></button>`)}
    ${ui.newCat ? `<section class="card form" id="new-cat"><div class="card-head"><h2>${t('New category')}</h2></div>
      <div class="photo"><div class="photo-box">${img(categoryImage(draft, { id: '', img: ui.newCat.img }))}</div><div><div class="btn-row">${upload('new.img', t(ui.newCat.img ? 'Replace the picture' : 'Upload a picture'))}<button class="btn btn-sm" type="button" data-act="pick" data-for="new.img">${t('Picture from a product')}</button>${ui.newCat.img ? `<button class="btn btn-sm btn-danger" type="button" data-act="new-cat-clear">${t('Remove the picture')}</button>` : ''}</div><small>${t('Without a picture, the first product in the category gives it one.')}</small></div></div>
      <div class="two">${field(t('Name (Arabic)'), input('new.ar', 'dir="rtl" maxlength="60"'))}${field(t('Name (English)'), input('new.en', 'dir="ltr" maxlength="60"'))}</div>
      <div class="btn-row"><button class="btn btn-main" type="button" data-act="add-cat">${t('Add')}</button><button class="btn" type="button" data-act="new-cat-cancel">${t('Cancel')}</button></div></section>` : ''}
    ${draft.categories.map((c, i) => {
    const n = draft.products.filter((p) => p.cat === c.id).length;
    return `<section class="card crow"><div class="cpic">${img(categoryImage(draft, c))}</div>
        <div class="two grow">${field(t('Name (Arabic)'), input(`categories.${i}.ar`, 'dir="rtl" maxlength="60"'))}${field(t('Name (English)'), input(`categories.${i}.en`, 'dir="ltr" maxlength="60"'))}</div>
        <div class="ctools"><span class="muted">${t('{n} products', { n })}</span>
          ${upload(`categories.${i}.img`, t('Upload a picture'))}
          <button class="btn btn-sm" type="button" data-act="pick" data-for="categories.${i}.img">${t('Picture from a product')}</button>
          ${c.img !== firstImage(c.id) ? `<button class="btn btn-sm" type="button" data-act="reset-cat-img" data-i="${i}">${t('Reset the picture')}</button>` : ''}
          <button type="button" class="tool" data-act="move-cat" data-i="${i}" data-d="-1" aria-label="${t('Move up')}"${i === 0 ? ' disabled' : ''}><span class="up">${icon('chevron')}</span></button>
          <button type="button" class="tool" data-act="move-cat" data-i="${i}" data-d="1" aria-label="${t('Move down')}"${i === draft.categories.length - 1 ? ' disabled' : ''}><span class="down">${icon('chevron')}</span></button>
          <button type="button" class="tool tool-danger" data-act="ask-delete-cat" data-i="${i}" aria-label="${t('Delete')}" title="${n ? t('Move its products to another category first.') : t('Delete')}"${n || draft.categories.length < 2 ? ' disabled' : ''}>${icon('trash')}</button></div></section>`;
  }).join('')}`;
}

function roomCard(slot, n, room) {
  const mine = !draft.settings.heroAuto && (slot.product || slot.photo);
  return `<div class="slot${mine ? '' : ' is-auto'}"><div class="slot-img">${room?.img ? img(room.img) : `<span class="noimg">${logoMark(36)}</span>`}<i class="slot-n">${n + 1}</i></div><b dir="auto">${room?.p ? esc(nm(room.p)) : t(room ? 'A picture that opens the shop' : 'Empty')}</b><i class="chip${mine ? ' chip-offer' : ''}">${t(!mine ? 'Automatic' : slot.photo ? 'My picture' : 'My choice')}</i>
        <div class="slot-btns"><button class="btn btn-sm" type="button" data-act="pick" data-for="hero.${n}.product">${t('Choose a product')}</button>${upload(`hero.${n}.photo`, t(slot.photo ? 'Replace the picture' : 'Upload a picture'))}${slot.photo ? `<button class="btn btn-sm btn-danger" type="button" data-act="hero-photo-off" data-n="${n}">${t('Remove the picture')}</button>` : ''}${mine ? `<button class="btn btn-sm" type="button" data-act="hero-auto" data-n="${n}">${t('Make it automatic')}</button>` : ''}</div></div>`;
}
function homeView() {
  const s = draft.settings;
  const rooms = houseRooms(draft);
  const names = [...new Set(draft.products.map((p) => p.brand).filter(Boolean))].sort();
  return `${head(t('Home page'), t('What the home page shows, from top to bottom.'))}
    <section class="card"><div class="card-head"><h2>${t('The house: products in its rooms')}</h2></div>
      <p class="muted">${t('Six rooms light up one after another. Rooms 1 to 3 are the ground floor, 4 and 5 the first floor, 6 is under the roof. Choose a product for a room, put up a picture of your own, or both. A room left automatic takes the next product in the shop.')}</p>
      ${s.heroAuto ? `<p class="notice"><span>${t('The whole house is automatic now, as chosen in Settings. Your own choices are kept.')}</span><button class="btn btn-sm" type="button" data-act="hero-mode" data-v="mine">${t('Use my choices')}</button></p>` : ''}
      <div class="slots">${draft.hero.map((slot, n) => roomCard(slot, n, rooms.find((r) => r.n === n))).join('')}</div></section>
    <section class="card"><div class="card-head"><h2>${t('The season')}</h2></div>
      <p class="muted">${t('Six products of one category hang like lanterns under the house. Change the category with the season.')}</p>
      <div class="two">${field(t('Category shown'), `<select data-path="settings.feature.cat">${draft.categories.map((c) => `<option value="${esc(c.id)}"${s.feature.cat === c.id ? ' selected' : ''}>${esc(nm(c))}</option>`).join('')}</select>`)}<div class="ticks">${check('settings.feature.on', t('Show this section on the home page'))}</div></div></section>
    <section class="card"><div class="card-head"><h2>${t('Brands on the home page')}</h2><button class="btn btn-sm" type="button" data-act="add-brand"${s.brands.length >= LIMITS.brands || !names.some((x) => !s.brands.some((b) => b.key === x)) ? ' disabled' : ''}>${icon('plus')}<span>${t('Add')}</span></button></div>
      <p class="muted">${t('Up to four large pictures. A brand shows only while it has products, and it is left out of the trademark notice.')}</p>
      ${s.brands.map((b, i) => `<div class="brow"><button class="pimg" type="button" data-act="pick" data-for="settings.brands.${i}.product" aria-label="${t('Choose its picture')}">${img(draft.products.find((p) => p.id === b.product)?.img || '')}</button><div class="three grow">${field(t('Brand on the products'), `<select data-path="settings.brands.${i}.key">${[...new Set([b.key, ...names])].map((x) => `<option value="${esc(x)}"${x === b.key ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>`)}${field(t('Name (Arabic)'), input(`settings.brands.${i}.ar`, 'dir="auto" maxlength="40"'))}${field(t('Name (English)'), input(`settings.brands.${i}.en`, 'dir="ltr" maxlength="40"'))}</div><button type="button" class="tool tool-danger" data-act="del-brand" data-i="${i}" aria-label="${t('Remove')}" title="${t('Remove')}">${icon('trash')}</button></div>`).join('')}</section>
    <section class="card"><div class="card-head"><h2>${t('Instagram photos')}</h2><label class="btn btn-sm">${icon('plus')}<span>${t('Add a photo')}</span><input type="file" accept="image/*" data-upload="arrivals.new" hidden${draft.arrivals.length >= LIMITS.arrivals ? ' disabled' : ''}></label></div>
      <p class="muted">${t('The first photo is large and the next six are small. Each one opens its post.')}</p>
      <div class="arr">${draft.arrivals.map((a, i) => `<div class="arr-item"><div class="arr-img">${img(a.img)}</div><input type="text" dir="ltr" data-path="arrivals.${i}.post" data-kind="post" value="${esc(postUrl(a.post))}" placeholder="https://www.instagram.com/p/..." aria-label="${t('Instagram post (optional)')}"><button type="button" class="tool tool-danger" data-act="del-arrival" data-i="${i}" aria-label="${t('Delete')}">${icon('trash')}</button></div>`).join('')}</div></section>`;
}

const textPair = (k) => `<div class="two"><label class="f"><span>${t('Arabic')}</span><textarea rows="2" dir="rtl" maxlength="600" data-text="${esc(k)}" data-lang="ar">${esc(draft.text[k]?.ar || TEXT[k][0])}</textarea></label><label class="f"><span>${t('English')}</span><textarea rows="2" dir="ltr" maxlength="600" data-text="${esc(k)}" data-lang="en">${esc(draft.text[k]?.en || TEXT[k][1])}</textarea></label></div>`;
function textsView() {
  const q = ui.textQ.trim().toLowerCase();
  let keys = Object.keys(TEXT);
  if (q) keys = keys.filter((k) => `${k} ${TEXT[k][0]} ${TEXT[k][1]} ${draft.text[k]?.ar || ''} ${draft.text[k]?.en || ''}`.toLowerCase().includes(q));
  else if (ui.area === 'important') keys = IMPORTANT_TEXT;
  else if (ui.area === 'edited') keys = keys.filter((k) => draft.text[k]);
  else keys = keys.filter((k) => k.split('.')[0] === ui.area);
  const edited = Object.keys(draft.text).length;
  return `${head(t('Website texts'), t('Every sentence of the storefront in Arabic and English. Empty a box to bring back the shipped text.'), edited ? `<button class="btn" type="button" data-act="ask-restore-texts">${t('Restore all texts')}</button>` : '')}
    <div class="filters"><select data-ui="area" aria-label="${t('Page or area')}"><option value="important"${ui.area === 'important' ? ' selected' : ''}>${t('The main texts')}</option><option value="edited"${ui.area === 'edited' ? ' selected' : ''}>${t('Edited texts')} (${edited})</option>${TEXT_AREAS.map(([id, label]) => `<option value="${id}"${ui.area === id ? ' selected' : ''}>${t(label)}</option>`).join('')}</select>
      <input type="search" data-ui="textQ" value="${esc(ui.textQ)}" placeholder="${t('Search the texts')}" aria-label="${t('Search the texts')}"></div>
    <div id="tlist">${keys.length ? keys.map((k) => `<section class="card trow"><div class="trow-head"><code>${esc(k)}</code>${draft.text[k] ? `<i class="chip chip-offer">${t('Edited')}</i><button class="btn btn-sm" type="button" data-act="restore-text" data-key="${esc(k)}">${t('Restore')}</button>` : `<i class="chip">${t('Shipped text')}</i>`}</div>
      ${textPair(k)}</section>`).join('') : `<p class="empty">${t('No texts match.')}</p>`}</div>`;
}

// Order alerts. The live site sends them from its server; the demo copy sends them from this browser.
function alertsCard() {
  const g = telegram;
  const top = `<div class="card-head"><h2>${t('Order alerts')}</h2>${g?.configured ? `<i class="chip ${g.enabled ? 'st-delivered' : ''}">${t(g.enabled ? 'On' : 'Off')}</i>` : ''}</div>
    <p class="muted">${t('Each new order sends a message with its number, products and total. The customer’s name, number and address stay here in the panel.')}</p>`;
  if (!g) return `<section class="card form">${top}<p class="muted">${t('One moment…')}</p></section>`;
  const channel = LIVE ? 'telegram' : ui.channel || g.channel || 'telegram';
  const here = g.configured && (LIVE || g.channel === channel);
  const state = !here ? '' : g.failure ? `<p class="msg msg-bad">${t('The last alert was not delivered')} (${esc(dateTime(g.failedAt))}). ${t(FAILED[g.failure] || FAILED.unreachable)}</p>` : channel === 'whatsapp' ? `<p class="muted">${t('Connected to WhatsApp number')} <bdi dir="ltr">+${esc(g.phone)}</bdi></p>` : `<p class="muted">${t('Connected to the bot')} <bdi dir="ltr">@${esc(g.bot)}</bdi>${g.okAt ? `. ${t('Last message sent:')} ${esc(dateTime(g.okAt))}` : ''}</p>`;
  const demo = LIVE ? '' : `<p class="notice">${icon('globe')}<span>${t('Demo copy: the alert leaves from this browser, for test orders placed in it. The token stays in this browser and is never in a backup copy. On the live site the alerts are sent by the server.')}</span></p>
    <div class="tabs"><button type="button" data-act="channel" data-v="telegram" class="${channel === 'telegram' ? 'is-on' : ''}">${t('Telegram')}</button><button type="button" data-act="channel" data-v="whatsapp" class="${channel === 'whatsapp' ? 'is-on' : ''}">${t('WhatsApp')}</button></div>`;
  const boxes = channel === 'whatsapp' ? `<ol class="how"><li>${t('Open callmebot.com, choose the free WhatsApp API, and send its message from your WhatsApp.')}</li><li>${t('It answers with a key. Write your number and the key here, then Save.')}</li></ol>
      <div class="two">${field(t('Your WhatsApp number'), `<input type="text" name="phone" dir="ltr" inputmode="tel" maxlength="20" value="${here ? esc(g.phone) : ''}">`)}${field(t('CallMeBot key'), `<input type="password" name="key" dir="ltr" maxlength="64" autocomplete="off" placeholder="${here ? t('Saved. Leave empty to keep it.') : ''}">`, t('CallMeBot is an outside service: the order’s number, products and total pass through it.'))}</div>`
    : `<ol class="how"><li>${t('In Telegram open @BotFather, send /newbot, choose a name, and copy the token it gives you.')}</li><li>${t('Open your new bot and press Start.')}</li><li>${t('Paste the token here, press "Find my chat", choose it, then Save.')}</li></ol>
      <div class="two">${field(t('Bot token'), `<input type="password" name="token" dir="ltr" maxlength="100" autocomplete="off" placeholder="${here ? t('Saved. Leave empty to keep it.') : ''}">`, t('Never send the token to anyone.'))}
        ${field(t('Chat number'), `<input type="text" name="chat" dir="ltr" inputmode="numeric" maxlength="24" value="${here ? esc(g.chat) : ''}">`)}</div>
      ${ui.chats ? `<div class="chats">${ui.chats.length ? ui.chats.map((c) => `<button class="btn btn-sm" type="button" data-act="use-chat" data-id="${esc(c.id)}"><bdi>${esc(c.name || c.id)}</bdi></button>`).join('') : `<p class="muted">${t('No messages yet. Open the bot, press Start, send it any word, then search again.')}</p>`}</div>` : ''}`;
  return `<section class="card form" id="telegram">${top}${demo}${state}
    <form data-gate="telegram" autocomplete="off"><input type="hidden" name="channel" value="${channel}">${boxes}
      <label class="tick"><input type="checkbox" name="enabled"${g.enabled || !here ? ' checked' : ''}><span>${t('Send an alert for every new order')}</span></label>
      <div class="btn-row"><button class="btn btn-main" type="submit"${busy ? ' disabled' : ''}>${t('Save')}</button>${channel === 'telegram' ? `<button class="btn" type="button" data-act="find-chat"${busy ? ' disabled' : ''}>${t('Find my chat')}</button>` : ''}${here ? `<button class="btn" type="button" data-act="test-telegram"${busy ? ' disabled' : ''}>${t('Send a test message')}</button><button class="btn btn-danger" type="button" data-act="ask-remove-telegram"${busy ? ' disabled' : ''}>${t('Disconnect')}</button>` : ''}</div></form></section>`;
}
function contactView() {
  const s = draft.settings;
  return `${head(t('Contact & delivery'), t('What customers see on the site.'))}
    <section class="card form"><div class="card-head"><h2>${t('Contact')}</h2></div>
      <div class="two">${field(t('Phone'), input('settings.phone', 'dir="ltr" inputmode="tel" data-kind="digits" maxlength="15"'))}${field(t('WhatsApp number with country code'), input('settings.whatsapp', 'dir="ltr" inputmode="tel" data-kind="wa" maxlength="20"'), t('Example: 962791234567. A number that starts with 07 gets its country code by itself.'))}</div>
      <div class="three">${field(t('Instagram link'), input('settings.instagram', 'dir="ltr" data-kind="url"'))}${field(t('Facebook link'), input('settings.facebook', 'dir="ltr" data-kind="url"'))}${field(t('Snapchat link'), input('settings.snapchat', 'dir="ltr" data-kind="url"'))}</div>
      <div class="two">${field(t('Opening hours (Arabic)'), input('settings.hours.ar', 'dir="rtl" maxlength="200"'))}${field(t('Opening hours (English)'), input('settings.hours.en', 'dir="ltr" maxlength="200"'))}</div>
      ${field(t('Instagram followers (shown on the home page)'), input('settings.followers', 'dir="ltr" maxlength="12"'), t('Leave empty to hide the number.'))}</section>
    <section class="card form"><div class="card-head"><h2>${t('Branches')}</h2><button class="btn btn-sm" type="button" data-act="add-branch"${s.branches.length >= LIMITS.branches ? ' disabled' : ''}>${icon('plus')}<span>${t('Add branch')}</span></button></div>
      ${s.branches.map((b, i) => `<div class="branch"><div class="two">${field(t('Name (Arabic)'), input(`settings.branches.${i}.ar`, 'dir="rtl" maxlength="80"'))}${field(t('Name (English)'), input(`settings.branches.${i}.en`, 'dir="ltr" maxlength="80"'))}</div>
        <div class="two">${field(t('Address (Arabic)'), input(`settings.branches.${i}.addrAr`, 'dir="rtl" maxlength="200"'))}${field(t('Address (English)'), input(`settings.branches.${i}.addrEn`, 'dir="ltr" maxlength="200"'))}</div>
        <div class="two">${field(t('Branch phone'), input(`settings.branches.${i}.phone`, 'dir="ltr" inputmode="tel" data-kind="digits" maxlength="15"'))}${field(t('Map link'), input(`settings.branches.${i}.map`, 'dir="ltr" data-kind="url" placeholder="https://maps.app.goo.gl/..."'))}</div>
        <div class="ticks end"><button class="btn btn-danger btn-sm" type="button" data-act="del-branch" data-i="${i}"${s.branches.length < 2 ? ' disabled' : ''}>${icon('trash')}<span>${t('Remove branch')}</span></button></div></div>`).join('')}</section>
    <section class="card form"><div class="card-head"><h2>${t('Delivery fees')}</h2></div>
      <p class="muted">${t('The store has not published its delivery fee, so both are empty. While a fee is empty, the site says the store confirms it.')}</p>
      <div class="two">${field(t('Amman (JD)'), moneyInput('settings.delivery.amman', 'placeholder="—"'))}${field(t('Other governorates (JD)'), moneyInput('settings.delivery.other', 'placeholder="—"'))}</div>
      <div class="two">${field(t('Delivery note (Arabic, optional)'), input('settings.delivery.note.ar', 'dir="rtl" maxlength="200"'), t('Shown in the bag and at checkout, for example how long delivery takes.'))}${field(t('Delivery note (English, optional)'), input('settings.delivery.note.en', 'dir="ltr" maxlength="200"'))}</div>
      <div class="ticks">${check('settings.ordersOn', t('Take orders through the checkout form (off: WhatsApp button only)'))}</div></section>`;
}

// ---------- alerts and email ----------
const reach = makeReach({
  live: LIVE, t, esc, icon, dateTime, lang: () => lang, failure: (r) => failure(r), lost: (r) => signedOut(r), ask: (...a) => ask(...a), draw: () => render(), visible: () => gate === 'open' && ['alerts', 'overview'].includes(tab) && !root.querySelector('.main :focus') && !ui.modal,
  say: (kind, html) => { say(kind, html); window.scrollTo(0, 0); }, send: (method, path, body) => backend.send(method, path, body), open: (no) => openOrder(no),
  sample: () => (lang === 'ar' ? '<b>طلب جديد DH-1042</b><p>عدد القطع: 2 · 14.50 د.أ · توصيل</p>' : '<b>New order DH-1042</b><p>2 pieces · JD 14.50 · Delivery</p>'),
});
// An alert opens its own order: #orders/DH-1042
function openOrder(no) { tab = 'orders'; Object.assign(ui, { orders: 'all', open: no || null, edit: null, msg: null, modal: null }); if ('orderQ' in ui) ui.orderQ = ''; history.replaceState(null, '', '#orders'); render(); loadOrders(true); }
const tabOf = () => { const [next, no] = location.hash.slice(1).split('/'); if (next === 'orders' && /^[A-Z]+-\d+$/.test(no || '')) { ui.open = no; history.replaceState(null, '', '#orders'); } return VIEWS[next] ? next : 'overview'; };
function alertsView() { return `${head(t('Alerts & email'), t('Three ways to hear about a new order. Use one or all of them: the Orders page always has the full list.'))}${reach.appCard()}${alertsCard()}${reach.mailCard()}`; }

function settingsView() {
  const s = draft.settings;
  const backup = `<section class="card form"><div class="card-head"><h2>${t('Backup')}</h2></div>
      <p class="muted">${t('Download a copy of the products, prices and texts now and then. Opening a copy puts it in the draft: nothing changes for shoppers until you publish. Orders are not in it.')}</p>
      <div class="btn-row"><button class="btn" type="button" data-act="export">${icon('download')}<span>${t('Download a copy')}</span></button><label class="btn"><span>${t('Open a copy')}</span><input type="file" accept="application/json,.json" data-import hidden></label>${LIVE ? '' : `<button class="btn btn-danger" type="button" data-act="ask-reset">${t('Put the demo back as it was')}</button>`}</div></section>`;
  const google = (key, label, hint, example) => field(label, input(`settings.tracking.${key}`, `dir="ltr" data-kind="google" maxlength="64" autocomplete="off" placeholder="${example}"`), hint);
  return `${head(t('Settings'), t('Set once, then leave.'))}
    ${LIVE ? '' : backup}
    <section class="card form"><div class="card-head"><h2>${t('The house on the home page')}</h2></div>
      <div class="tabs"><button type="button" data-act="hero-mode" data-v="auto" class="${s.heroAuto ? 'is-on' : ''}" aria-pressed="${s.heroAuto}">${t('Automatic')}</button><button type="button" data-act="hero-mode" data-v="mine" class="${s.heroAuto ? '' : 'is-on'}" aria-pressed="${!s.heroAuto}">${t('My choices')}</button></div>
      <p class="muted">${t(s.heroAuto ? 'The first products of the shop stand in the six rooms. Your own choices are kept for later.' : 'The products and pictures chosen in "Home page" stand in the six rooms.')} <a class="more" href="#home">${t('Open "Home page"')}</a></p></section>
    <section class="card form"><div class="card-head"><h2>${t('Google measurement')}</h2>${trackingOn(s) ? `<i class="chip st-delivered">${t('On')}</i>` : `<i class="chip">${t('Off')}</i>`}</div>
      <p class="muted">${t('Leave the boxes empty to measure nothing. Once an ID is here, each visitor is asked first, and nothing from Google loads before they accept. Names, numbers and addresses are never sent.')}${LIVE ? '' : ` ${t('It works on the live site only: the demo copy never measures.')}`}</p>
      <div class="two">${google('gaId', t('Google Analytics ID'), t('Begins with G-'), 'G-XXXXXXXXXX')}${google('adsId', t('Google Ads ID (optional)'), t('Begins with AW-'), 'AW-123456789')}</div>
      <div class="two">${google('adsOrderLabel', t('Ads label for orders (optional)'), t('The part after the slash in the conversion Google Ads gives you.'), 'AbC-D_efG-h12')}${google('adsContactLabel', t('Ads label for contact taps (optional)'), t('Counts taps on WhatsApp and on the phone number.'), 'AbC-D_efG-h12')}</div></section>
    <section class="card form"><div class="card-head"><h2>${t('Note about prices')}</h2>${draft.text['footer.prices'] ? `<button class="btn btn-sm" type="button" data-act="restore-text" data-key="footer.prices">${t('Restore')}</button>` : ''}</div>
      <p class="muted">${t('The line at the foot of every page.')}</p>${textPair('footer.prices')}</section>
    <section class="card form"><div class="card-head"><h2>${t('Going public')}</h2></div>
      <div class="ticks">${check('settings.concept', t('Show the "concept preview" bar at the top of every page'))}</div>
      <p class="muted">${t('Turn it off only when the store adopts the site.')}</p>
      <div class="ticks">${check('settings.search', t('Show the site on Google'))}</div>
      <p class="muted">${t(s.concept ? 'Works only after the concept preview bar is off.' : 'Search engines need days or weeks to list a new site.')}</p></section>
    <section class="card form"><div class="card-head"><h2>${t('Announcement bar')}</h2></div>
      <div class="ticks">${check('settings.announce.on', t('Show an announcement above the header'))}</div>
      <div class="two">${field(t('Text (Arabic)'), input('settings.announce.ar', 'dir="rtl" maxlength="160"'))}${field(t('Text (English)'), input('settings.announce.en', 'dir="ltr" maxlength="160"'))}</div></section>
    ${LIVE ? backup : ''}
    ${LIVE ? `<section class="card form"><div class="card-head"><h2>${t('Change the password')}</h2></div>
      <form data-gate="password"><input type="text" name="username" value="admin" autocomplete="username" hidden><div class="three">${field(t('Current password'), '<input type="password" name="current" dir="ltr" maxlength="200" autocomplete="current-password" required>')}${field(t('New password'), '<input type="password" name="password" dir="ltr" maxlength="200" autocomplete="new-password" required>', t('10 characters or more. Let the phone save it.'))}${field(t('The same password again'), '<input type="password" name="again" dir="ltr" maxlength="200" autocomplete="new-password" required>')}</div>
      <div class="btn-row"><button class="btn" type="submit"${busy ? ' disabled' : ''}>${t('Change the password')}</button></div></form><p class="muted">${t('Other phones and computers are signed out when it changes.')}</p></section>` : ''}`;
}

function modal() {
  const m = ui.modal;
  if (m.kind === 'pick') {
    // By category; for a category's own picture, its own products come first.
    const own = m.for.startsWith('categories.') ? draft.categories[Number(m.for.split('.')[1])]?.id : '';
    const groups = [...draft.categories].sort((a, b) => (b.id === own) - (a.id === own)).map((c) => [c, draft.products.filter((p) => p.cat === c.id && p.img && !(m.for.startsWith('hero') && p.hidden))]).filter(([, list]) => list.length);
    return `<div class="modal" role="dialog" aria-modal="true" aria-label="${t('Choose a product')}"><div class="modal-box wide"><div class="card-head"><h2>${t('Choose a product')}</h2><button type="button" class="tool" data-act="modal-close" aria-label="${t('Close')}">${icon('close')}</button></div>
      ${groups.map(([c, list]) => `<h3 class="pick-cat">${esc(nm(c))}</h3><div class="pickgrid">${list.map((p) => `<button type="button" data-act="pick-set" data-id="${esc(p.id)}">${img(p.img)}<span dir="auto">${esc(nm(p))}</span></button>`).join('')}</div>`).join('')}</div></div>`;
  }
  if (m.kind === 'stock') {
    const p = draft.products[m.i];
    const at = (k) => `products.${m.i}${sized(p) ? `.sizes.${k}` : ''}`;
    return `<div class="modal" role="dialog" aria-modal="true" aria-label="${t('Change the quantity')}"><div class="modal-box"><div class="card-head"><h2 dir="auto">${esc(nm(p))}</h2><button type="button" class="tool" data-act="modal-close" aria-label="${t('Close')}">${icon('close')}</button></div>
      <p>${t('Empty = not counted. 0 = out of stock. Change it yourself as you sell.')}</p>
      ${sizesOf(p).map((o, k) => `<div class="stock-row">${field(sized(p) ? esc(nm(o) || t('Size')) : t('Quantity'), countInput(`${at(k)}.stock`))}${check(`${at(k)}.soldOut`, t('Out of stock'))}</div>`).join('')}
      <div class="btn-row end"><button class="btn btn-main" type="button" data-act="modal-close">${t('Done')}</button></div></div></div>`;
  }
  return `<div class="modal" role="alertdialog" aria-modal="true" aria-label="${m.title}"><div class="modal-box"><h2>${m.title}</h2><p>${m.text}</p><div class="btn-row end"><button class="btn" type="button" data-act="modal-close">${t('Cancel')}</button><button class="btn btn-danger" type="button" data-act="modal-yes">${m.yes}</button></div></div></div>`;
}

// The accounts customers made. The live site asks its server; the demo shows this browser's own.
const customers = { api: LIVE ? window.ShopperAdmin.live : window.ShopperDemo('dreamhome:shoppers', () => db.get('orders', []), mine), lang: () => lang, date: dateTime, cls: { button: 'btn btn-danger', ghost: 'btn' }, signedOut: () => signedOut({ status: 401 }) };
const VIEWS = { overview, orders: ordersView, customers: () => '<div id="customers"></div>', products: productsView, categories: categoriesView, home: homeView, texts: textsView, contact: contactView, alerts: alertsView, settings: settingsView };
function render() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = lang === 'ar' ? 'لوحة التحكم | دريم هوم' : 'Admin panel | Dream Home';
  root.innerHTML = gate === 'open' ? shell((VIEWS[tab] || overview)()) : gateView();
  if (gate === 'open' && tab === 'customers') window.ShopperAdmin.place(document.getElementById('customers'), customers); else window.ShopperAdmin.forget();
  root.querySelector('.side [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}
function say(kind, html) { ui.msg = { kind, html }; }
function tell(kind, html) { say(kind, html); render(); window.scrollTo(0, 0); }
const ask = (title, text, yes, run) => { ui.modal = { kind: 'ask', title, text, yes, run }; render(); root.querySelector('.modal .btn')?.focus(); };
// An ended sign-in shows the sign-in card and keeps the draft in memory.
function signedOut(r) { if (r.status !== 401) return false; gate = 'login'; ui.gateError = ''; ui.modal = null; busy = false; render(); return true; }

// ---------- orders ----------
const ordersKey = () => JSON.stringify([sales.orders, sales.counts, sales.more]);
async function loadOrders(quiet = false) {
  const view = ui.orders, q = ui.orderQ;
  const r = await backend.orders(view === 'all' ? '' : view, 0, q);
  if (gate !== 'open' || view !== ui.orders || q !== ui.orderQ || signedOut(r)) return;
  if (!r.ok) { if (!quiet) tell('bad', failure(r)); return; }
  const before = `${sales.loaded}${ordersKey()}`;
  // Older orders that were already opened stay on the page when the newest ones are read again.
  const last = r.orders.at(-1)?.seq;
  const older = r.more && last ? sales.orders.filter((o) => o.seq < last) : [];
  sales = { orders: [...r.orders, ...older], counts: r.counts, more: older.length ? sales.more : r.more, loaded: true };
  if (LIVE) reach.count(r.counts.new || 0);
  const typing = root.querySelector('[data-order]:focus');
  if (before === `true${ordersKey()}` || !['overview', 'orders'].includes(tab) || ui.modal || typing) return;
  // While the owner types in the search box only the list under it is drawn again.
  if (root.querySelector('[data-ui="orderQ"]:focus')) redraw('olist', ordersView); else render();
}
function redraw(id, view) {
  const box = document.getElementById(id);
  if (!box) return;
  const fresh = document.createElement('div'); fresh.innerHTML = view();
  const next = fresh.querySelector(`#${id}`); if (next) box.innerHTML = next.innerHTML;
}
async function olderOrders() {
  const r = await backend.orders(ui.orders === 'all' ? '' : ui.orders, sales.orders.at(-1)?.seq || 0, ui.orderQ);
  if (signedOut(r)) return;
  if (!r.ok) { tell('bad', failure(r)); return; }
  sales.orders.push(...r.orders.filter((o) => !sales.orders.some((x) => x.no === o.no))); sales.more = r.more; render();
}
async function changeOrder(no, change) {
  const r = await backend.changeOrder(no, change);
  if (signedOut(r)) return;
  if (!r.ok) { tell('bad', failure(r)); return; }
  const o = sales.orders.find((x) => x.no === no);
  if (o) Object.assign(o, change);
  if (change.status) await loadOrders(true).then(render);
}
if (LIVE) setInterval(() => { if (gate === 'open' && !document.hidden && ['overview', 'orders'].includes(tab)) loadOrders(true); }, 20000);

// ---------- photos ----------
// The browser makes the picture smaller before it is sent, so the site stays quick.
async function shrink(file) {
  const link = URL.createObjectURL(file);
  try {
    const picture = await new Promise((resolve, reject) => { const im = new Image(); im.onload = () => resolve(im); im.onerror = reject; im.src = link; });
    for (const [side, quality] of [[1000, 0.84], [900, 0.8], [720, 0.76], [560, 0.72]]) {
      const scale = Math.min(1, side / Math.max(picture.naturalWidth, picture.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(picture.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(picture.naturalHeight * scale));
      canvas.getContext('2d').drawImage(picture, 0, 0, canvas.width, canvas.height);
      const blobOf = (type) => new Promise((resolve) => { canvas.toBlob(resolve, type, quality); });
      let blob = await blobOf('image/webp');
      if (!blob || blob.type !== 'image/webp') blob = await blobOf('image/jpeg');
      if (blob && blob.size <= (LIVE ? 700000 : LIMITS.photoBytes * 0.72)) return blob;
    }
  } finally { URL.revokeObjectURL(link); }
  throw new Error('too-big');
}

// ---------- events ----------
function newId(prefix, list) { let n = list.length + 1; while (list.some((x) => x.id === `${prefix}-${n}`)) n += 1; return `${prefix}-${n}`; }
const swap = (list, i, j) => { if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; markDirty(); render(); };
function saveFile() {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(cleanContent(draft))], { type: 'application/json' }));
  link.download = `dream-home-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 4000);
}
async function publish() {
  if (busy) return;
  const list = problems();
  if (list.length) { tell('bad', `<b>${t('Fix these before publishing:')}</b><ul>${list.map((x) => `<li>${x}</li>`).join('')}</ul>`); return; }
  const editing = ui.edit !== null ? draft.products[ui.edit]?.id : '';
  busy = true; render();
  const r = await backend.publish(cleanContent(draft), version);
  busy = false;
  if (signedOut(r)) return;
  if (r.error === 'conflict') { tell('bad', `<b>${t('Someone published from another device after you opened this page.')}</b> ${t('Download a copy of your changes, then load the published version.')} <span class="btn-row"><button class="btn btn-sm" type="button" data-act="export">${t('Download a copy')}</button><button class="btn btn-sm" type="button" data-act="reload">${t('Load the published version')}</button></span>`); return; }
  if (!r.ok) { tell('bad', failure(r)); return; }
  draft = r.content; version = r.version; baseline = JSON.stringify(draft); dirty = false;
  if (editing && !draft.products.some((p) => p.id === editing)) ui.edit = null;
  tell('ok', `${t(LIVE ? 'Published. Every visitor sees it now.' : 'Saved. The storefront in this browser now shows these changes.')} <a href="${siteHome}" target="_blank" rel="noopener">${t('View the site')}</a>`);
}
// The Telegram form keeps what was typed while an answer is on its way.
async function telegramCall(run, done) {
  const form = root.querySelector('[data-gate="telegram"]');
  const boxes = (f) => [...f.elements].filter((el) => el.name);
  const typed = form ? Object.fromEntries(boxes(form).map((el) => [el.name, el.type === 'checkbox' ? el.checked : el.value.trim()])) : null;
  if (busy || !typed) return;
  busy = true;
  form.querySelectorAll('button,input').forEach((el) => { el.disabled = true; });
  const r = await run(typed);
  busy = false;
  if (signedOut(r)) return;
  if (r.telegram) telegram = r.telegram;
  if (r.ok) done(r); else say('bad', failure(r));
  render();
  const again = root.querySelector('[data-gate="telegram"]');
  if (again && !(r.ok && r.telegram)) boxes(again).forEach((el) => { if (el.type === 'checkbox') el.checked = typed[el.name]; else el.value = typed[el.name]; });
  (r.ok ? again : root.querySelector('.msg'))?.scrollIntoView({ block: 'center' });
}
const ACTIONS = {
  ...reach.actions,
  publish, again: () => start(), lang() { lang = lang === 'ar' ? 'en' : 'ar'; db.set('adminLang', lang); render(); },
  async logout() { if (dirty) { ask(t('Sign out without publishing?'), t('Your unpublished changes will be lost.'), t('Sign out'), leave); return; } await leave(); },
  discard() { draft = JSON.parse(baseline); dirty = false; ui.edit = null; ui.newCat = null; ui.msg = null; render(); },
  async reload() { await loadContent(); ui.edit = null; ui.msg = null; render(); },
  'msg-close'() { ui.msg = null; render(); }, 'modal-close'() { ui.modal = null; render(); },
  'modal-yes'() { const run = ui.modal.run; ui.modal = null; run(); render(); },
  orders(el) { ui.orders = el.dataset.v; ui.open = null; sales.orders = []; sales.loaded = false; render(); loadOrders(); },
  refresh: () => loadOrders(), older: () => olderOrders(),
  'open-order'(el) { ui.open = ui.open === el.dataset.no ? null : el.dataset.no; render(); },
  'ask-delete-order'(el) { const no = el.dataset.no; ask(t('Delete this order?'), t('Order {no} will be removed for good. This cannot be undone.', { no }), t('Delete'), async () => { const r = await backend.deleteOrder(no); if (signedOut(r)) return; if (!r.ok) { tell('bad', failure(r)); return; } sales.orders = sales.orders.filter((o) => o.no !== no); ui.open = null; render(); loadOrders(true); }); },
  edit(el) { ui.edit = Number(el.dataset.i); render(); window.scrollTo(0, 0); }, back() { ui.edit = null; render(); },
  async 'copy-link'(el) { const link = `${location.origin}/p/${el.dataset.id}`; try { await navigator.clipboard.writeText(link); el.querySelector('span').textContent = lang === 'ar' ? 'نُسخ' : 'Copied'; } catch { /* the address is on the page to copy by hand */ } },
  'add-product'() {
    if (draft.products.length >= LIMITS.products) return;
    const cat = ui.cat !== 'all' ? ui.cat : draft.categories[0].id;
    draft.products.unshift({ id: newId('item', draft.products), cat, ar: '', en: '', price: null, offer: null, img: '', post: '', date: '', hidden: true });
    ui.edit = 0; ui.q = ''; markDirty(); render(); window.scrollTo(0, 0);
  },
  copy(el) { const i = Number(el.dataset.i); if (draft.products.length >= LIMITS.products) return; const c = JSON.parse(JSON.stringify(draft.products[i])); c.id = newId('item', draft.products); c.hidden = true; draft.products.splice(i + 1, 0, c); markDirty(); render(); },
  toggle(el) { const p = draft.products[Number(el.dataset.i)]; if (p[el.dataset.flag]) delete p[el.dataset.flag]; else p[el.dataset.flag] = true; markDirty(); render(); },
  move(el) { const i = Number(el.dataset.i); swap(draft.products, i, i + Number(el.dataset.d)); },
  'ask-delete'(el) { const i = Number(el.dataset.i); const p = draft.products[i]; ask(t('Delete this product?'), t('{name} will be removed from the draft.', { name: nm(p) || t('New product') }), t('Delete'), () => { draft.products.splice(i, 1); draft.hero.forEach((room) => { if (room.product === p.id) room.product = ''; }); ui.edit = null; markDirty(); }); },
  stock(el) { ui.modal = { kind: 'stock', i: Number(el.dataset.i) }; render(); root.querySelector('.modal input')?.focus(); },
  // The first size takes over the price the product had, and the last one removed gives it back.
  'add-size'(el) {
    const p = draft.products[Number(el.dataset.i)];
    const blank = (id) => ({ id, ar: '', en: '', price: null, offer: null });
    if (sized(p)) p.sizes.push(blank(newId('size', p.sizes)));
    else { p.sizes = [{ ...blank('size-1'), price: p.price, offer: p.offer, ...(Number.isInteger(p.stock) ? { stock: p.stock } : {}) }, blank('size-2')]; p.price = null; p.offer = null; delete p.stock; }
    markDirty(); render();
    root.querySelectorAll('.szs .branch')[el.closest('.szs') ? p.sizes.length - 1 : 0]?.querySelector('input')?.focus();
  },
  'del-size'(el) {
    const p = draft.products[Number(el.dataset.i)];
    const [gone] = p.sizes.splice(Number(el.dataset.k), 1);
    if (!p.sizes.length) { p.price = gone.price; p.offer = gone.offer; if (Number.isInteger(gone.stock)) p.stock = gone.stock; delete p.sizes; }
    markDirty(); render();
  },
  'move-size'(el) { const k = Number(el.dataset.k); swap(draft.products[Number(el.dataset.i)].sizes, k, k + Number(el.dataset.d)); },
  'new-cat'() { ui.newCat = { ar: '', en: '', img: '' }; render(); root.querySelector('#new-cat input[type=text]')?.focus(); },
  'new-cat-clear'() { ui.newCat.img = ''; render(); }, 'new-cat-cancel'() { ui.newCat = null; render(); },
  'add-cat'() {
    const c = ui.newCat, ar = c.ar.trim(), en = c.en.trim();
    if (!ar && !en) { tell('bad', t('A category has no name.')); return; }
    draft.categories.push({ id: newId('cat', draft.categories), ar: ar || en, en: en || ar, img: c.img });
    ui.newCat = null; markDirty(); tell('ok', t('The category was added to the draft. It shows in the shop once it has products.'));
  },
  'reset-cat-img'(el) { const c = draft.categories[Number(el.dataset.i)]; c.img = firstImage(c.id); markDirty(); render(); },
  'move-cat'(el) { const i = Number(el.dataset.i); swap(draft.categories, i, i + Number(el.dataset.d)); },
  'ask-delete-cat'(el) { const i = Number(el.dataset.i); const c = draft.categories[i]; ask(t('Delete this category?'), t('{name} will be removed from the draft.', { name: nm(c) }), t('Delete'), () => { draft.categories.splice(i, 1); if (draft.settings.feature.cat === c.id) draft.settings.feature.cat = draft.categories[0].id; markDirty(); }); },
  pick(el) { ui.modal = { kind: 'pick', for: el.dataset.for }; render(); },
  'pick-set'(el) {
    const target = ui.modal.for; ui.modal = null;
    // A product stands in one room only, and choosing one turns the automatic house off.
    if (target.startsWith('hero.')) { draft.hero.forEach((room) => { if (room.product === el.dataset.id) room.product = ''; }); draft.settings.heroAuto = false; }
    setPath(target, el.dataset.id);
    render();
  },
  'hero-auto'(el) { draft.hero[Number(el.dataset.n)] = { product: '', photo: '' }; markDirty(); render(); },
  'hero-photo-off'(el) { draft.hero[Number(el.dataset.n)].photo = ''; markDirty(); render(); },
  'hero-mode'(el) { draft.settings.heroAuto = el.dataset.v === 'auto'; markDirty(); render(); },
  channel(el) { ui.channel = el.dataset.v; ui.chats = null; render(); document.getElementById('telegram')?.scrollIntoView({ block: 'nearest' }); },
  'add-brand'() { const used = draft.settings.brands.map((b) => b.key); const p = draft.products.find((x) => x.brand && !used.includes(x.brand)); if (!p) return; draft.settings.brands.push({ key: p.brand, ar: p.brand, en: p.brand, product: p.id }); markDirty(); render(); },
  'del-brand'(el) { draft.settings.brands.splice(Number(el.dataset.i), 1); markDirty(); render(); },
  'del-arrival'(el) { draft.arrivals.splice(Number(el.dataset.i), 1); markDirty(); render(); },
  'restore-text'(el) { delete draft.text[el.dataset.key]; markDirty(); render(); },
  'ask-restore-texts'() { ask(t('Restore all texts?'), t('Every edited text goes back to the shipped wording.'), t('Restore'), () => { draft.text = {}; markDirty(); }); },
  'add-branch'() { draft.settings.branches.push({ id: newId('branch', draft.settings.branches), ar: 'فرع جديد', en: 'New branch', addrAr: '', addrEn: '', phone: '', map: '' }); markDirty(); render(); },
  'del-branch'(el) { draft.settings.branches.splice(Number(el.dataset.i), 1); markDirty(); render(); },
  export: saveFile,
  'ask-reset'() { ask(t('Put the demo back as it was?'), t('Your changes in this browser are removed. Test orders stay.'), t('Remove'), async () => { db.del('content'); await loadContent(); tell('ok', t('The demo is back as it was.')); }); },
  'find-chat': () => telegramCall((x) => backend.findChats(x.token), (r) => { ui.chats = r.chats; ui.msg = null; }),
  'use-chat'(el) { const f = root.querySelector('[data-gate="telegram"]'); f.chat.value = el.dataset.id; },
  'test-telegram': () => telegramCall(() => backend.testTelegram(), () => say('ok', t(telegram.channel === 'whatsapp' ? 'Sent to CallMeBot. The message reaches WhatsApp within a minute if the number and the key are right.' : 'Sent. Check Telegram on the phone.'))),
  'ask-remove-telegram'() { ask(t('Disconnect the alerts?'), t(LIVE ? 'Orders keep arriving in the panel. The token is erased from the site.' : 'Orders keep arriving in the panel. The token is erased from this browser.'), t('Disconnect'), async () => { const r = await backend.removeTelegram(telegram.revision); if (signedOut(r)) return; if (r.telegram) telegram = r.telegram; ui.chats = null; ui.channel = ''; if (r.ok) tell('ok', t('The alerts are disconnected.')); else tell('bad', failure(r)); }); },
};
async function leave() { await reach.leave(); await backend.logout(); draft = null; dirty = false; telegram = null; sales = { orders: [], counts: {}, more: false, loaded: false }; Object.assign(ui, { edit: null, open: null, modal: null, msg: null, chats: null, gateError: '' }); gate = 'login'; render(); }

const FORMS = {
  async login(form) { const r = await backend.login(form.password.value, form.keep.checked); if (r.ok) { await enter(); return; } if (r.error === 'needs-setup') { start(); return; } ui.gateError = failure(r); },
  async setup(form) {
    if (form.password.value !== form.again.value) { ui.gateError = t('The two passwords are not the same.'); return; }
    if ([...form.password.value].length < 10) { ui.gateError = t(FAILED['password-short']); return; }
    const r = await backend.setup(form.code.value.trim(), form.password.value);
    if (r.ok) { await enter(); return; }
    if (r.error === 'already-setup') gate = 'login';
    ui.gateError = failure(r);
  },
  async password(form) {
    if (form.password.value !== form.again.value) { say('bad', t('The two passwords are not the same.')); return; }
    if ([...form.password.value].length < 10) { say('bad', t(FAILED['password-short'])); return; }
    const r = await backend.password(form.current.value, form.password.value);
    if (r.status === 401) { gate = 'login'; return; }
    say(r.ok ? 'ok' : 'bad', r.ok ? t('The password was changed.') : failure(r)); window.scrollTo(0, 0);
  },
};
root.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  const name = form.dataset.gate;
  if (form.dataset.reach === 'mail') { reach.submit(form); return; }
  if (name === 'telegram') { telegramCall((x) => backend.saveTelegram({ ...x, revision: telegram.revision }), () => { ui.chats = null; ui.channel = ''; say('ok', t('Saved.')); }); return; }
  if (busy || !FORMS[name]) return;
  busy = true; ui.gateError = '';
  form.querySelectorAll('button').forEach((b) => { b.disabled = true; });
  try { await FORMS[name](form); } finally { busy = false; }
  render();
  if (gate !== 'open') root.querySelector('.gate input:not([hidden])')?.focus();
});
root.addEventListener('click', (event) => {
  const el = event.target.closest('[data-act]');
  if (!el || el.disabled) return;
  ACTIONS[el.dataset.act]?.(el);
});
let finding = 0;
function onField(el) {
  if (el.dataset.ui) {
    ui[el.dataset.ui] = el.value;
    if (el.tagName === 'SELECT') { render(); return; }
    if (el.dataset.ui === 'orderQ') { clearTimeout(finding); finding = setTimeout(() => { sales.orders = []; sales.loaded = false; loadOrders(); }, 250); return; }
    if (tab === 'texts') redraw('tlist', textsView); else redraw('plist', productsView);
    return;
  }
  if (el.dataset.text) {
    const key = el.dataset.text, l = el.dataset.lang, value = el.value.trim();
    const o = { ...(draft.text[key] || {}) };
    if (!value || value === TEXT[key][l === 'ar' ? 0 : 1]) delete o[l]; else o[l] = value;
    if (Object.keys(o).length) draft.text[key] = o; else delete draft.text[key];
    markDirty(); return;
  }
  const path = el.dataset.path;
  if (!path) return;
  const kind = el.dataset.kind || 'text';
  el.classList.remove('bad');
  if (kind === 'bool') setPath(path, el.checked ? true : (path.startsWith('settings.') ? false : undefined));
  else if (kind === 'not') setPath(path, el.checked ? undefined : true);
  else if (kind === 'money') { const v = toFils(el.value); if (Number.isNaN(v) || v === 0) { el.classList.add('bad'); markDirty(); } else setPath(path, v); }
  else if (kind === 'count') { const v = latinDigits(el.value).trim(); if (v && !/^\d{1,5}$/.test(v)) { el.classList.add('bad'); markDirty(); } else setPath(path, v === '' ? undefined : Number(v)); }
  else if (kind === 'wa') setPath(path, whatsappDigits(el.value));
  else if (kind === 'google') { const key = path.split('.').pop(); const v = key.endsWith('Id') ? el.value.trim().toUpperCase() : el.value.trim(); if (!trackingValueOk(key, v)) { el.classList.add('bad'); markDirty(); } else setPath(path, v); }
  else if (kind === 'digits') setPath(path, el.value.replace(/[^\d]/g, ''));
  else if (kind === 'url') { const v = el.value.trim(); if (v && !/^https:\/\/[^\s]+$/.test(v)) { el.classList.add('bad'); markDirty(); } else setPath(path, v); }
  else if (kind === 'post') { const v = el.value.trim(); const code = postCode(v); if (v && !code) { el.classList.add('bad'); markDirty(); } else setPath(path, code); }
  else setPath(path, el.value);
}
root.addEventListener('input', (event) => { const el = event.target; if (el.matches('input[type=text],input[type=search],textarea') && !el.dataset.order) onField(el); });
root.addEventListener('change', async (event) => {
  const el = event.target;
  if (el.dataset.order) { changeOrder(el.dataset.order, { [el.dataset.field]: el.value.trim().slice(0, 300) }); return; }
  if (el.dataset.upload !== undefined) {
    const file = el.files?.[0]; if (!file) return;
    // The place is remembered as the product itself, so a quick change of page cannot misplace the photo.
    const where = el.dataset.upload;
    const product = where.startsWith('products.') ? draft.products[Number(where.split('.')[1])] : null;
    try {
      const src = await backend.photo(await shrink(file));
      if (where === 'arrivals.new') draft.arrivals.unshift({ img: src, post: '', date: '' }); else if (product) product.img = src; else setPath(where, src);
      if (where.startsWith('hero.')) draft.settings.heroAuto = false;
      if (!isNew(where)) markDirty();
    } catch (error) { if (error?.message === 'signed-out') { signedOut({ status: 401 }); return; } say('bad', t('This picture could not be used. Try a JPG, PNG or WebP photo.')); }
    render(); return;
  }
  if (el.dataset.import !== undefined) {
    const file = el.files?.[0]; if (!file) return;
    try { const raw = JSON.parse(await file.text()); if (!isSiteFile(raw)) throw new Error('not-a-site-file'); draft = cleanContent(raw); dirty = true; ui.edit = null; say('ok', t('The copy was opened as a draft. Review it, then publish.')); } catch { say('bad', t('This file is not a copy of this site.')); }
    render(); return;
  }
  // The number is saved with its country code, so the box shows it that way too.
  if (el.dataset.kind === 'wa') { el.value = getPath(el.dataset.path); return; }
  if (el.matches('select,input[type=checkbox]')) { onField(el); if (el.dataset.path) render(); }
});
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && ui.modal) { ui.modal = null; render(); } });
window.addEventListener('hashchange', () => { if (gate !== 'open') return; Object.assign(ui, { edit: null, msg: null, modal: null, newCat: null, orders: 'all', orderQ: '' }); tab = tabOf(); render(); window.scrollTo(0, 0); if (['overview', 'orders'].includes(tab)) loadOrders(true); });
window.addEventListener('beforeunload', (event) => { if (dirty) { event.preventDefault(); event.returnValue = ''; } });
// In the demo an order placed in another tab shows here at once.
if (!LIVE) window.addEventListener('storage', (event) => { if (ownKey(event.key) === 'orders' && gate === 'open') loadOrders(true); });

async function loadContent() {
  const r = await backend.load();
  if (signedOut(r)) return false;
  if (!r.ok) { if (draft) tell('bad', failure(r)); else { gate = 'broken'; ui.gateError = failure(r); render(); } return false; }
  draft = r.content; version = r.version; baseline = JSON.stringify(draft); dirty = false;
  return true;
}
// After signing in. A draft from before the sign-in ended is kept as it was.
async function enter() {
  gate = 'open';
  if (!draft && !(await loadContent())) return;
  tab = tabOf();
  render();
  loadOrders(true);
  backend.telegram().then((r) => { if (r.ok) { telegram = r.telegram; if (['overview', 'alerts'].includes(tab) && !root.querySelector('.main :focus')) render(); } });
  reach.enter(() => loadOrders(true));
}
async function start() {
  gate = 'wait'; ui.gateError = ''; render();
  const r = await backend.status();
  if (!r.ok) { gate = 'broken'; ui.gateError = failure(r); render(); return; }
  if (r.signedIn) { await enter(); return; }
  gate = r.setup ? (r.configured ? 'setup' : 'off') : 'login';
  render();
}
start();
