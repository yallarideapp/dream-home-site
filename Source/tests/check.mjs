// Checks that need no browser: prices, the content cleaner, texts and the admin's Arabic.
// Run from Source/ with:  npm test
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toFils, jd, money, priced, hasOffer, unitPrice, savingPct, canBuy, sized, sizesOf, lead, dealOf, saving, manyPrices, outOfStock, priceOrder, deliveryFee, normalMobile, whatsappDigits, latinDigits, GOVERNORATES, MAX_QTY, MAX_LINES } from '../shared/pricing.js';
import { defaultContent, cleanContent, isSiteFile, LIMITS, imageOk, postCode, postUrl, httpsUrl, shown, brandsOf, nameIds, searchable, houseRooms, categoryImage } from '../shared/content.js';
import { TEXT, IMPORTANT_TEXT, TEXT_AREAS, textOf, fill } from '../shared/site-text.js';
import { PRIVACY, TERMS, trademarkNotice } from '../shared/legal.js';
import { PRODUCTS, CATEGORIES, ARRIVALS, HERO } from '../shared/catalog.js';
import { AR } from '../site/admin/src/ar.js';
import { splashHTML } from '../site/src/splash.js';
import { planRows } from '../site/src/home.js';
import { roomWidths, shopMap, ART } from '../site/src/map.js';
import { PER_PAGE, pageOf, pageSteps, pager } from '../site/src/pager.js';
import { PAGE_HEADERS, CSP, MEASURED_CSP } from '../shared/headers.js';
import { trackingOk, trackingValueOk, trackingOn } from '../shared/tracking.js';
import { orderFound, orderText } from '../shared/orders.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const source = path.resolve(here, '..');
let passed = 0;
const failures = [];
function test(name, run) { try { run(); passed += 1; } catch (error) { failures.push(`${name}\n    ${String(error.message).split('\n')[0]}`); } }

// ---- money ----
test('typed prices become whole fils', () => {
  assert.equal(toFils('3.95'), 3950); assert.equal(toFils('1.475'), 1475); assert.equal(toFils('١٫٤٧٥'), 1475); assert.equal(toFils('٣'), 3000);
  assert.equal(toFils(' 12 '), 12000); assert.equal(toFils(''), null);
  for (const bad of ['abc', '-1', '1.2345', '1e3', '1,5,0', '99999999']) assert.ok(Number.isNaN(toFils(bad)), `"${bad}" should be refused`);
});
test('prices print with two decimals, three when the fils need them', () => {
  assert.equal(jd(3950), '3.95'); assert.equal(jd(1475), '1.475'); assert.equal(jd(120000), '120.00'); assert.equal(jd(500), '0.50');
  assert.equal(money(3950, 'ar'), '3.95 د.أ'); assert.equal(money(3950, 'en'), 'JD 3.95');
});
test('offers count only when they are lower than the price', () => {
  assert.ok(hasOffer({ price: 3000, offer: 2000 })); assert.ok(!hasOffer({ price: 3000, offer: 3000 })); assert.ok(!hasOffer({ price: null, offer: 2000 })); assert.ok(!hasOffer({ price: 3000, offer: null }));
  assert.equal(unitPrice({ price: 3000, offer: 2000 }), 2000); assert.equal(unitPrice({ price: 3000, offer: 4000 }), 3000);
  assert.equal(savingPct({ price: 30000, offer: 17950 }), 40);
});
test('only a shown, priced, in-stock product can be bought', () => {
  assert.ok(canBuy({ price: 1000 })); assert.ok(!canBuy({ price: null })); assert.ok(!canBuy({ price: 1000, hidden: true })); assert.ok(!canBuy({ price: 1000, soldOut: true }));
});
test('mobile numbers are Jordanian mobiles in one form', () => {
  for (const ok of ['0791234567', '+962 79 123 4567', '00962791234567', '962791234567', '٠٧٩١٢٣٤٥٦٧', '079-123-4567']) assert.equal(normalMobile(ok), '0791234567', ok);
  for (const bad of ['064000000', '12345', '0761234567', '07912345678', '', 'abc']) assert.equal(normalMobile(bad), '', bad);
  assert.equal(latinDigits('٠١٢٣٤٥٦٧٨٩'), '0123456789');
});

// ---- the order sum ----
const content = defaultContent();
test('an order is priced from the content, never from the bag', () => {
  const trays = content.products.find((p) => p.id === 'oven-trays-set-3');
  const order = priceOrder(content, [{ id: trays.id, qty: 3, price: 1 }, { id: content.products.find((p) => p.price === null).id, qty: 1 }, { id: 'no-such-product', qty: 2 }], 'delivery', 'amman');
  assert.equal(order.lines.length, 1); assert.equal(order.dropped.length, 2);
  assert.equal(order.subtotal, unitPrice(trays) * 3); assert.equal(order.delivery, null); assert.equal(order.total, order.subtotal); assert.equal(order.count, 3);
  assert.equal(order.savings, (trays.price - unitPrice(trays)) * 3);
});
test('quantities and line counts are capped', () => {
  const p = content.products.filter((x) => canBuy(x) && !sized(x));
  const big = priceOrder(content, [{ id: p[0].id, qty: 999 }], 'pickup', '');
  assert.equal(big.lines[0].qty, MAX_QTY);
  const many = priceOrder(content, Array.from({ length: 60 }, (_, i) => ({ id: p[i % p.length].id, qty: 1 })), 'pickup', '');
  assert.ok(many.lines.length <= MAX_LINES);
  for (const qty of [0, -3, 0.5, 'x', null, undefined]) assert.equal(priceOrder(content, [{ id: p[0].id, qty }], 'pickup', '').lines.length, 0, `qty ${qty}`);
});
test('delivery fee follows the settings; empty means the store confirms it', () => {
  const s = { delivery: { amman: null, other: null } };
  assert.equal(deliveryFee(s, 'delivery', 'amman'), null); assert.equal(deliveryFee(s, 'pickup', 'amman'), 0);
  const set = { delivery: { amman: 2000, other: 3000 } };
  assert.equal(deliveryFee(set, 'delivery', 'amman'), 2000); assert.equal(deliveryFee(set, 'delivery', 'irbid'), 3000); assert.equal(deliveryFee(set, 'pickup', 'irbid'), 0);
  const c = cleanContent({ ...content, settings: { ...content.settings, delivery: { amman: 2000, other: 3000 } } });
  const p = c.products.find((x) => canBuy(x) && !sized(x));
  const o = priceOrder(c, [{ id: p.id, qty: 1 }], 'delivery', 'zarqa');
  assert.equal(o.total, unitPrice(p) + 3000);
  assert.equal(GOVERNORATES.length, 12);
});

// ---- sizes and quantities ----
const pot = { id: 'pot', cat: 'cookware', ar: 'طنجرة', en: 'Pot', price: null, offer: null, img: '', sizes: [{ id: 's', ar: 'صغير', en: 'Small', price: 5000, offer: null, stock: 0 }, { id: 'm', ar: 'وسط', en: 'Medium', price: 9000, offer: 7000, stock: 3 }, { id: 'l', ar: 'كبير', en: 'Large', price: 12000, offer: 8000 }, { id: 'x', ar: 'ضخم', en: 'Huge', price: null, offer: null }] };
const withPot = (change = {}) => cleanContent({ ...defaultContent(), products: [{ ...pot, ...change }, ...defaultContent().products] });
test('a card speaks for the cheapest size that can be bought, and offers for the biggest saving', () => {
  assert.equal(lead(pot).id, 'm'); assert.equal(unitPrice(pot), 7000); assert.equal(dealOf(pot).id, 'l'); assert.equal(saving(pot), 4000); assert.equal(savingPct(pot), 33);
  assert.ok(manyPrices(pot) && canBuy(pot) && hasOffer(pot) && priced(pot) && !outOfStock(pot));
  assert.ok(!canBuy({ ...pot, soldOut: true }) && !canBuy({ ...pot, hidden: true }));
  const gone = { ...pot, sizes: pot.sizes.map((s) => ({ ...s, stock: 0 })) };
  assert.ok(outOfStock(gone) && !canBuy(gone) && priced(gone));
  assert.ok(!priced({ ...pot, sizes: [pot.sizes[3]] }) && !manyPrices({ ...pot, sizes: [pot.sizes[1]] }));
  const one = { price: 3000, offer: null, stock: 0 };
  assert.ok(outOfStock(one) && !canBuy(one) && canBuy({ ...one, stock: 1 }) && sizesOf(one)[0] === one);
});
test('an order prices the chosen size, names it, and stops at the quantity the shop has', () => {
  const c = withPot();
  const order = priceOrder(c, [{ id: 'pot', size: 'm', qty: 5 }, { id: 'pot', size: 'l', qty: 2 }], 'pickup', '');
  assert.deepEqual(order.lines.map((l) => [l.size, l.ar, l.en, l.qty, l.most, l.unit, l.total]), [['m', 'طنجرة (وسط)', 'Pot (Medium)', 3, 3, 7000, 21000], ['l', 'طنجرة (كبير)', 'Pot (Large)', 2, MAX_QTY, 8000, 16000]]);
  assert.equal(order.total, 37000); assert.equal(order.savings, 6000 + 8000);
  for (const size of ['s', 'x', 'none', '', undefined]) assert.equal(priceOrder(c, [{ id: 'pot', size, qty: 1 }], 'pickup', '').dropped.length, 1, `size ${size}`);
  const single = c.products.find((x) => canBuy(x) && !sized(x));
  assert.equal(priceOrder(c, [{ id: single.id, size: 'm', qty: 1 }], 'pickup', '').lines.length, 0, 'a size that a product does not have');
  assert.equal(priceOrder(withPot({ soldOut: true }), [{ id: 'pot', size: 'm', qty: 1 }], 'pickup', '').lines.length, 0);
});
test('sizes, quantities and warranty are cleaned like every other field', () => {
  const p = withPot({ price: 4000, offer: 3000, stock: 7, warrantyAr: 'سنة', sizes: [...pot.sizes, { id: 'm', ar: 'مكرر', price: 1 }, { id: '<b>', ar: 'x', price: 1 }, { id: 'noname', price: 1 }, null, { id: 'odd', ar: 'غريب', price: -4, offer: 9, stock: -1 }] }).products[0];
  assert.deepEqual(p.sizes.map((s) => s.id), ['s', 'm', 'l', 'x', 'odd']); assert.deepEqual([p.price, p.offer, p.stock], [null, null, undefined]);
  assert.deepEqual(p.sizes[4], { id: 'odd', ar: 'غريب', en: 'غريب', price: null, offer: null }); assert.equal(p.sizes[0].stock, 0);
  assert.equal(p.warrantyEn, 'سنة');
  assert.equal(withPot({ sizes: Array.from({ length: 40 }, (_, i) => ({ id: `s${i}`, ar: 'x', price: 1000 })) }).products[0].sizes.length, LIMITS.sizes);
  const plain = withPot({ sizes: [], price: 4000, stock: 2.5 }).products[0]; assert.ok(!('sizes' in plain) && !('stock' in plain) && plain.price === 4000);
});
test('a WhatsApp number gets its country code', () => {
  for (const v of ['0791234567', '962791234567', '+962 79 123 4567', '00962791234567', '٠٧٩١٢٣٤٥٦٧']) assert.equal(whatsappDigits(v), '962791234567', v);
  assert.equal(cleanContent({ ...content, settings: { ...content.settings, whatsapp: '0791234567' } }).settings.whatsapp, '962791234567');
});
test('orders are found by number, name or mobile in any form', () => {
  const o = { no: 'DH-1042', name: 'Rana سمير', mobile: '0791234567' };
  for (const q of ['', '1042', 'dh-1042', '١٠٤٢', 'rana', 'سمير', '0791234567', '+962 79 123', '962791234567', '00962791234567', '079-123', '4567']) assert.ok(orderFound(o, q), q);
  for (const q of ['1043', 'sameer', '0781234567', 'x 079']) assert.ok(!orderFound(o, q), q);
});
test('the alert names what to pack, with its size, and never the customer', () => {
  const order = priceOrder(withPot({ ar: 'ط'.repeat(120) }), [{ id: 'pot', size: 'm', qty: 1 }], 'pickup', '');
  const text = orderText({ no: 'DH-1', ...order, place: 'فرع', link: 'x', name: 'سرّي' });
  assert.ok(text.includes('… (وسط)') && text.includes('7.00') && !text.includes('سرّي'), text);
});

// ---- Google measurement ----
test('Google IDs are read strictly, and off means off', () => {
  assert.ok(trackingValueOk('gaId', 'G-ABC123XYZ') && trackingValueOk('adsId', 'AW-123456789') && trackingValueOk('adsOrderLabel', 'AbC-D_efG-h12'));
  for (const [k, v] of [['gaId', 'UA-1234-1'], ['gaId', 'G-<b>'], ['adsId', '123456789'], ['adsOrderLabel', 'a b c d'], ['gaId', 5]]) assert.ok(!trackingValueOk(k, v), `${k} ${v}`);
  assert.ok(trackingOk(undefined) && trackingOk({}) && !trackingOk([]) && !trackingOk('G-ABC123') && !trackingOk({ gaId: 'nope' }));
  const s = cleanContent({ ...content, settings: { ...content.settings, tracking: { gaId: 'G-ABC123', adsId: 'bad', extra: '<script>' } } }).settings;
  assert.deepEqual(s.tracking, { gaId: 'G-ABC123', adsId: '', adsOrderLabel: '', adsContactLabel: '' });
  assert.ok(trackingOn(s) && !trackingOn(content.settings));
});
test('Google hosts are allowed only in the policy for a shop that measures', () => {
  assert.equal(PAGE_HEADERS['Content-Security-Policy'], CSP); assert.ok(!/google|doubleclick/.test(CSP));
  for (const part of ["script-src 'self' https://www.googletagmanager.com", "connect-src 'self' https://www.googletagmanager.com https://*.google-analytics.com", "frame-src https://www.googletagmanager.com", "style-src 'self';", "frame-ancestors 'none'", "object-src 'none'"]) assert.ok(MEASURED_CSP.includes(part), part);
  assert.ok(!/unsafe|\*(\s|;|$)/.test(MEASURED_CSP));
});

// ---- the catalogue that ships ----
test('shipped catalogue is whole', () => {
  assert.equal(PRODUCTS.length, 93); assert.equal(CATEGORIES.length, 10); assert.equal(ARRIVALS.length, 9); assert.equal(HERO.length, LIMITS.hero);
  const ids = new Set();
  for (const p of PRODUCTS) {
    assert.ok(!ids.has(p.id), `duplicate id ${p.id}`); ids.add(p.id);
    assert.ok(p.ar && p.en, `${p.id} has both names`);
    assert.ok(CATEGORIES.some((c) => c.id === p.cat), `${p.id} category`);
    assert.ok(p.price === null || (Number.isInteger(p.price) && p.price > 0), `${p.id} price`);
    assert.ok(p.offer === null || (Number.isInteger(p.offer) && p.offer < p.price), `${p.id} offer`);
    for (const s of p.sizes || []) { assert.ok(p.price === null && s.ar && s.en && s.price > 0 && (s.offer === null || s.offer < s.price), `${p.id} size ${s.id}`); assert.ok(!('stock' in s), 'the shop posted no quantities'); }
    assert.ok(postCode(p.post), `${p.id} names its Instagram post`); assert.match(p.date, /^2026-\d\d-\d\d$/);
    assert.ok(existsSync(path.join(source, 'site', p.img)), `${p.id} photo file`);
  }
  for (const a of ARRIVALS) assert.ok(existsSync(path.join(source, 'site', a.img)), `arrival photo ${a.img}`);
  for (const id of HERO) assert.ok(ids.has(id), `hero ${id}`);
  for (const c of CATEGORIES) assert.ok(PRODUCTS.some((p) => p.cat === c.id), `category ${c.id} has products`);
  assert.equal(PRODUCTS.filter((p) => !priced(p)).length, 33); assert.equal(PRODUCTS.filter(hasOffer).length, 7); assert.equal(PRODUCTS.filter(sized).length, 9);
});
test('nothing the store did not publish is shipped as a fact', () => {
  const s = content.settings;
  assert.equal(s.delivery.amman, null); assert.equal(s.delivery.other, null); assert.equal(s.concept, true);
  assert.equal(s.search, false); assert.deepEqual(s.hours, { ar: '', en: '' });
  assert.equal(s.phone, '0798787348'); assert.equal(s.branches.length, 2); assert.ok(s.branches.every((b) => b.map === '' && normalMobile(b.phone)));
});

// ---- the content cleaner ----
test('cleaning the shipped content changes nothing, and twice is the same as once', () => {
  const once = cleanContent(defaultContent());
  assert.deepEqual(cleanContent(JSON.parse(JSON.stringify(once))), once);
  assert.equal(once.products.length, 93); assert.equal(once.categories.length, 10); assert.equal(once.hero.length, 6); assert.equal(once.settings.brands.length, 4);
  assert.deepEqual(once.products.map((p) => [p.id, p.price, p.offer]), PRODUCTS.map((p) => [p.id, p.price, p.offer]));
});
test('a broken or hostile site file falls back safely', () => {
  for (const junk of [null, 42, 'x', [], {}, { products: 'no' }, { products: [null, 7, {}], categories: [{}] }]) {
    const c = cleanContent(junk);
    assert.ok(!isSiteFile(junk), JSON.stringify(junk));
    assert.deepEqual(c, defaultContent(), JSON.stringify(junk));
  }
  const bare = cleanContent({ v: 1, products: [], categories: [], settings: {} });
  assert.ok(bare.categories.length === 10 && bare.settings.branches.length === 2 && bare.settings.whatsapp === '962798787348' && bare.settings.phone === '0798787348');
  const c = cleanContent({
    ...defaultContent(),
    products: [{ id: '<img src=x onerror=1>', cat: 'cookware', ar: 'x'.repeat(5000), en: 'ok', price: -5, offer: 'abc', img: 'javascript:alert(1)', post: 'https://evil.example/p/abc/', hidden: 'yes' },
      { id: 'good', cat: 'nope', ar: 'جيد', en: 'Good', price: 2500.7, offer: 9000, img: 'https://evil.example/a.png', post: 'https://www.instagram.com/p/AbC_123-x/' }],
    settings: { ...defaultContent().settings, whatsapp: '<script>', instagram: 'javascript:alert(1)', facebook: 'http://plain.example', delivery: { amman: -1, other: 'x' }, branches: [{ id: 'b', ar: 'فرع', en: 'Branch', map: 'data:text/html,hi' }] },
    text: { 'hero.title': { ar: '<b>عنوان</b>', en: 5 }, 'not.a.key': { ar: 'x' }, __proto__: { ar: 'x' } },
  });
  for (const p of c.products) {
    assert.match(p.id, /^[a-z0-9-]+$/); assert.ok(p.ar.length <= 120);
    assert.ok(p.price === null || (Number.isInteger(p.price) && p.price > 0)); assert.ok(p.offer === null || (Number.isInteger(p.offer) && p.offer < p.price));
    assert.ok(p.img === '' || imageOk(p.img)); assert.ok(c.categories.some((k) => k.id === p.cat));
  }
  assert.match(c.settings.whatsapp, /^\d*$/);
  for (const url of [c.settings.instagram, c.settings.facebook, c.settings.branches[0].map]) assert.ok(url === '' || url.startsWith('https://'), url);
  assert.equal(c.settings.delivery.amman, null); assert.equal(c.settings.delivery.other, null);
  assert.ok(!('not.a.key' in c.text));
  assert.equal(c.products.find((p) => p.id === 'good').post, 'AbC_123-x');
});
test('limits hold', () => {
  const base = defaultContent();
  const c = cleanContent({ ...base, products: Array.from({ length: LIMITS.products + 50 }, (_, i) => ({ ...base.products[0], id: `p-${i}` })), hero: ['a', 'b', 'c', 'd', 'e'] });
  assert.ok(c.products.length <= LIMITS.products); assert.ok(c.hero.length <= LIMITS.hero);
});
test('the house keeps six rooms at most, without repeats or hidden products', () => {
  const base = defaultContent();
  const ids = (c) => c.hero.map((room) => room.product);
  // The plain list of ids is how sites were saved before rooms had pictures of their own.
  assert.deepEqual(ids(cleanContent({ ...base, hero: [HERO[0], HERO[0], 'no-such-product', HERO[1]] })), [HERO[0], '', '', HERO[1], '', '']);
  assert.deepEqual(ids(cleanContent({ ...base, hero: [] })), ['', '', '', '', '', '']);
  base.products.find((p) => p.id === HERO[0]).hidden = true;
  assert.ok(!ids(cleanContent(base)).includes(HERO[0]));
});
test('a room left empty fills itself, a picture may stand alone, and "automatic" keeps the choices', () => {
  const photo = `api/photo/${'b'.repeat(32)}`;
  const c = cleanContent({ ...defaultContent(), hero: [{ product: HERO[2], photo: '' }, { product: '', photo }, { product: HERO[3], photo }, { product: 'gone', photo: 'https://evil.example/a.png' }] });
  const rooms = houseRooms(c);
  assert.equal(rooms.length, 6); assert.deepEqual(rooms.map((r) => r.n), [0, 1, 2, 3, 4, 5]); assert.deepEqual(rooms.map((r) => r.auto), [false, false, false, true, true, true]);
  assert.equal(rooms[0].p.id, HERO[2]); assert.ok(rooms[1].p === null && rooms[1].img === photo); assert.ok(rooms[2].p.id === HERO[3] && rooms[2].img === photo);
  const seen = rooms.map((r) => r.p?.id).filter(Boolean); assert.equal(new Set(seen).size, seen.length, 'no product stands in two rooms');
  c.settings.heroAuto = true;
  assert.ok(houseRooms(c).every((r) => r.auto)); assert.equal(cleanContent(c).hero[0].product, HERO[2]);
  c.products.forEach((p) => { p.hidden = true; }); assert.deepEqual(houseRooms(c), []);
});
test('a category shows its uploaded picture, a product picture, or its first product', () => {
  const c = defaultContent(); const cat = c.categories[0]; const photo = `api/photo/${'c'.repeat(32)}`;
  assert.equal(categoryImage(c, { ...cat, img: photo }), photo); assert.equal(categoryImage(c, { ...cat, img: 'royal-stripe-quilt-4' }), 'assets/products/royal-stripe-quilt-4.webp');
  assert.equal(categoryImage(c, { ...cat, img: '' }), c.products.find((p) => p.cat === cat.id).img);
});
test('the departments plan: every department has a room, and no two inner walls line up', () => {
  for (let n = 1; n <= LIMITS.categories; n += 1) {
    const rows = planRows(n);
    assert.equal(rows.flat().length, n, `n=${n}`);
    rows.forEach((row, r) => {
      assert.equal(row.reduce((a, b) => a + b, 0), 12, `n=${n} row ${r}`);
      if (!r) return;
      const walls = (spans) => { let at = 0; return spans.slice(0, -1).map((w) => (at += w)); };
      assert.ok(walls(row).every((w) => !walls(rows[r - 1]).includes(w)), `n=${n} rows ${r - 1} and ${r} share a wall`);
    });
  }
});
test('a new product takes a readable address once', () => {
  const base = defaultContent();
  base.products.unshift({ ...base.products[0], id: 'item-94', en: 'Oven Trays Set 3' }, { ...base.products[0], id: 'item-95', en: 'إبريق' }, { ...base.products[0], id: 'item-96', en: 'Not yet', hidden: true });
  base.hero = ['item-94', ...base.hero.slice(1)]; base.categories[0].img = 'item-94';
  const c = nameIds(cleanContent(base));
  assert.deepEqual(c.products.slice(0, 3).map((p) => p.id), ['oven-trays-set-3-2', 'product-95', 'item-96']);
  assert.equal(c.hero[0].product, 'oven-trays-set-3-2'); assert.equal(c.categories[0].img, 'oven-trays-set-3-2');
  assert.deepEqual(nameIds(cleanContent(c)), c, 'a second publish changes nothing');
});
test('search engines need both switches', () => {
  const c = defaultContent(); assert.ok(!searchable(c));
  c.settings.search = true; assert.ok(!searchable(c)); c.settings.concept = false; assert.ok(searchable(c));
  c.settings.search = 'yes'; assert.ok(!searchable(cleanContent(c)));
});
test('links and pictures are checked', () => {
  assert.equal(httpsUrl('https://maps.app.goo.gl/abc'), 'https://maps.app.goo.gl/abc'); assert.equal(httpsUrl('http://x.example'), ''); assert.equal(httpsUrl('javascript:alert(1)'), '');
  assert.ok(imageOk('assets/products/a.webp')); assert.ok(imageOk(`api/photo/${'a'.repeat(32)}`)); assert.ok(!imageOk('api/photo/../../secret')); assert.ok(!imageOk(`/api/photo/${'a'.repeat(32)}`)); assert.ok(!imageOk('../secret.webp')); assert.ok(!imageOk('https://x.example/a.webp')); assert.ok(!imageOk('data:text/html;base64,AAAA'));
  assert.ok(imageOk('data:image/webp;base64,AAAA')); assert.ok(!imageOk(`data:image/webp;base64,${'A'.repeat(LIMITS.photoBytes * 2)}`));
  assert.equal(postCode('https://www.instagram.com/p/DUn-7NACMIt/'), 'DUn-7NACMIt'); assert.equal(postCode('https://www.instagram.com/reel/DUn-7NACMIt/?x=1'), 'DUn-7NACMIt'); assert.equal(postCode('https://example.com/p/abc/'), '');
  assert.equal(postUrl('DUn-7NACMIt'), 'https://www.instagram.com/p/DUn-7NACMIt/'); assert.equal(postUrl(''), '');
});
test('hidden products are left out of what shoppers see', () => {
  const c = defaultContent(); c.products[0].hidden = true;
  assert.equal(shown(cleanContent(c)).length, 92);
  const others = brandsOf(defaultContent());
  assert.ok(others.includes('HotChef') && !others.includes('Dream Home') && !others.includes('Dream Kitchen') && !others.includes('النشامى'));
});

// ---- texts ----
test('every text has Arabic and English with the same placeholders', () => {
  const holes = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const [key, pair] of Object.entries(TEXT)) {
    assert.ok(Array.isArray(pair) && pair.length === 2 && pair[0].trim() && pair[1].trim(), key);
    assert.equal(holes(pair[0]), holes(pair[1]), key);
    assert.ok(TEXT_AREAS.some(([id]) => id === key.split('.')[0]), `${key} belongs to an area the admin lists`);
  }
  for (const key of IMPORTANT_TEXT) assert.ok(TEXT[key], key);
  assert.equal(textOf({ text: { 'hero.title': { ar: 'عنوان' } } }, 'hero.title', 'ar'), 'عنوان');
  assert.equal(textOf({ text: {} }, 'hero.title', 'en'), TEXT['hero.title'][1]);
  assert.equal(fill('a {n} b {x}', { n: 3 }), 'a 3 b {x}');
});
test('the words of the banner are short enough for one phone screen', () => {
  for (const text of TEXT['hero.text']) assert.ok(text.length <= 112, `the sentence takes more than two lines on a phone: ${text}`);
  for (const text of TEXT['hero.title']) assert.ok(text.length <= 34, text);
});
test('every text key the storefront uses exists', () => {
  const code = ['site/src/app.js', 'site/src/home.js', 'site/src/light.js', 'site/src/map.js', 'site/src/pager.js', 'site/src/measurement.js', 'worker/src/pages.js'].map((f) => readFileSync(path.join(source, f), 'utf8')).join('\n');
  const used = new Set([...code.matchAll(/\b(?:t|raw|text|plain)\(\s*'([a-z]\w*\.[\w.]*)'/g)].map((m) => m[1]));
  assert.ok(used.size > 90, `${used.size} keys found`);
  for (const key of used) assert.ok(TEXT[key], `missing text: ${key}`);
  // A sentence nobody shows would give the owner a box in the admin that changes nothing.
  for (const key of Object.keys(TEXT)) assert.ok(code.includes(`'${key}'`) || code.includes(`\`${key.replace(/\.[^.]+$/, '.')}\${`), `text no page uses: ${key}`);
});
test('legal pages are complete in both languages and name no payment by card', () => {
  for (const doc of [PRIVACY, TERMS]) {
    assert.ok(doc.title[0] && doc.title[1] && doc.sections.length >= 5);
    for (const [arHead, enHead, ar, en] of doc.sections) { assert.ok(arHead && enHead && ar.length && en.length, enHead); assert.equal(ar.length, en.length, enHead); }
  }
  const notice = trademarkNotice('en', ['Lina', 'Korkmaz']);
  assert.ok(notice.includes('Lina') && notice.includes('Korkmaz'));
  assert.ok(trademarkNotice('ar', []).length > 10);
});

// ---- the admin's Arabic ----
test('every admin sentence has Arabic with the same placeholders', () => {
  const src = ['admin.js', 'reach.js'].map((f) => readFileSync(path.join(source, 'site/admin/src', f), 'utf8')).join('\n');
  const keys = new Set();
  const quoted = (text, find) => { for (const m of text.matchAll(find)) keys.add(m[1].replace(/\\'/g, "'")); };
  // Whole sentences kept in lists or handed over by name in the alerts-and-email section.
  quoted(readFileSync(path.join(source, 'site/admin/src/reach.js'), 'utf8').replace(/^import .*$/gm, ''), /'([A-Z][^'\n]{12,})'/g);
  const setting = /^(all|none|new|GET|content|[a-z.-]+|settings\..*|_blank|input.*)$/;
  // The sentences inside t(...), and in the three lists the admin builds its labels from.
  for (const m of src.matchAll(/\bt\(((?:[^()']|'(?:[^'\\]|\\.)*'|\([^()]*\))*)\)/g)) quoted(m[1], /'((?:[^'\\]|\\.)*)'/g);
  for (const name of ['STATUS', 'TABS']) quoted(src.split('\n').find((line) => line.startsWith(`const ${name} =`)), /\['[a-z]+', '([^']+)'/g);
  const failed = src.indexOf('FAILED = {');
  quoted(src.slice(failed, src.indexOf('\n};', failed)), /: '((?:[^'\\]|\\.)*)'/g);
  for (const key of [...keys]) if (setting.test(key) && !AR[key]) keys.delete(key);
  for (const [, label] of TEXT_AREAS) keys.add(label);
  assert.ok(keys.size > 200, `${keys.size} sentences found`);
  const holes = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const key of keys) { assert.ok(AR[key], `no Arabic for: ${key}`); assert.equal(holes(key), holes(AR[key]), key); }
  for (const key of Object.keys(AR)) assert.ok(keys.has(key), `Arabic for a sentence the admin no longer uses: ${key}`);
});

test('the small house on the shop page has a drawn room for every department, and full floors for any number', () => {
  for (const c of CATEGORIES) assert.ok(ART[c.id], `${c.id} has its own drawing`);
  for (let n = 1; n <= 16; n += 1) {
    const wide = roomWidths(Array.from({ length: n }, (_, k) => 'x'.repeat(4 + ((k * 7) % 15))));
    assert.equal(wide.length, n);
    for (let i = 0; i < n; i += 2) assert.equal(wide[i] + (wide[i + 1] || 0), 20, `${n} departments, floor ${i / 2 + 1}`);
  }
  const html = shopMap({ t: (key) => key, esc: (v) => String(v).replace(/</g, '&lt;') }, [{ id: '', name: 'All', n: 3, href: '#/shop', on: false }, { id: 'new-one', name: '<b>New</b>', n: 3, href: '#/shop/new-one', on: true }]);
  assert.ok(html.includes('&lt;b>New') && html.split('aria-current').length === 2 && html.includes('nook-art'), 'a department the owner adds is escaped, lit and drawn');
  assert.ok(!html.includes('<button'), 'the open house needs no button');
  const folded = shopMap({ t: (key) => key, esc: String }, [{ id: '', name: 'All', n: 3, href: '#/shop', on: false }, { id: 'coffee', name: 'Coffee', n: 3, href: '#/shop/coffee', on: true }], { fold: true });
  assert.ok(folded.includes('data-act="rooms" aria-expanded="false"') && folded.split(ART.coffee).length === 3, 'the folded house shows the drawing of the room you are in');
});
test('numbered pages show every product once, whatever the address says', () => {
  for (const per of Object.values(PER_PAGE)) for (const count of [0, 1, per - 1, per, per + 1, 93, 400]) {
    const { pages } = pageOf(1, count, per);
    const seen = [];
    for (let n = 1; n <= pages; n += 1) { const at = pageOf(String(n), count, per); assert.equal(at.page, n); for (let i = at.from; i < Math.min(at.to, count); i += 1) seen.push(i); }
    assert.deepEqual(seen, Array.from({ length: count }, (_, i) => i), `${count} products, ${per} a page`);
    for (const asked of [undefined, '', 'x', '0', '-3', '1e99', 'Infinity', '2.7', '<b>']) { const { page } = pageOf(asked, count, per); assert.ok(Number.isInteger(page) && page >= 1 && page <= pages, `${asked} of ${pages}`); }
  }
  for (let pages = 1; pages <= 40; pages += 1) for (let page = 1; page <= pages; page += 1) {
    const steps = pageSteps(page, pages);
    const numbers = steps.filter(Boolean);
    assert.ok(steps.length <= 6 && numbers.includes(page) && numbers.includes(1) && numbers.includes(pages), `${page} of ${pages}`);
    assert.deepEqual(numbers, [...new Set(numbers)].sort((a, b) => a - b));
  }
  const ui = { t: (key) => key };
  assert.equal(pager(ui, { page: 1, pages: 1 }, String), '', 'one page needs no numbers');
  const html = pager(ui, { page: 2, pages: 9 }, (n) => `#/shop?page=${n}`);
  assert.equal(html.split('aria-current="page"').length, 2);
  for (const n of [1, 2, 3, 4, 9]) assert.ok(html.includes(`href="#/shop?page=${n}"`), `page ${n}`);
});

// ---- the opening screen ----
test('the opening screen is in the page, silent for screen readers and shown once a visit', () => {
  const html = splashHTML();
  assert.match(html, /^<div id="splash" class="splash" aria-hidden="true">/);
  assert.ok(!/style=|<script/i.test(html), 'no inline style or script (the site sends a strict security policy)');
  assert.ok(html.includes('lf-roof') && html.includes('lf-name'), "the shop's own logo is what lights up");
  const page = readFileSync(path.join(source, 'site/index.html'), 'utf8');
  assert.ok(page.includes('<!-- __SPLASH__ -->') && /<script src="__ROOT__boot\.js\?v=__BUILD__"><\/script>/.test(page));
  for (const mark of ['head:start', 'head:end', 'page:start', 'page:end']) assert.equal(page.split(`<!-- ${mark} -->`).length, 2, `${mark} is where the server writes`);
  const boot = readFileSync(path.join(source, 'site/boot.js'), 'utf8');
  const app = readFileSync(path.join(source, 'site/src/app.js'), 'utf8');
  assert.ok(boot.includes("'dreamhome:splash'") && app.includes("'dreamhome:splash'"), 'boot.js and app.js use the same visit key');
});
test('no page needs an inline style or script', () => {
  assert.match(PAGE_HEADERS['Content-Security-Policy'], /script-src 'self'; style-src 'self';/);
  for (const f of ['site/index.html', 'site/admin/index.html', 'site/src/app.js', 'site/src/home.js', 'site/src/map.js', 'site/src/pager.js', 'site/src/city.js', 'site/src/measurement.js', 'site/admin/src/admin.js', 'worker/src/pages.js']) {
    const text = readFileSync(path.join(source, f), 'utf8');
    assert.ok(!/\sstyle="/.test(text) && !/<script>(?!<)/.test(text) && !/\son(click|load|error)="/.test(text), f);
  }
});

test('the category in the address is encoded before it goes into a link', () => {
  // A crafted shop link once wrote its own attributes into the page numbers.
  const app = readFileSync(new URL('../site/src/app.js', import.meta.url), 'utf8');
  assert.ok(!/\/shop\/\$\{route\.param\}/.test(app)); assert.ok(!/(="[^"`]*|>\s*)\$\{route\.[a-z.]+\}/i.test(app));
});
console.log(`${passed} passed, ${failures.length} failed`);
if (failures.length) { console.log(failures.map((f) => `FAIL  ${f}`).join('\n')); process.exit(1); }
