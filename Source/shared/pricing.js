// Money and order rules, shared by the storefront, the admin and the tests.
// Money is kept as whole fils (1 JD = 1000 fils) so sums never drift.
export const MAX_QTY = 20;
export const MAX_LINES = 30;

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const latinDigits = (s) => String(s ?? '').replace(/[٠-٩]/g, (d) => AR_DIGITS.indexOf(d));

// "3.95" / "٣٫٩٥" -> 3950. '' or null -> null. Anything else -> NaN.
export function toFils(value) {
  if (value === null || value === undefined) return null;
  const s = latinDigits(value).trim().replace(/[,٫]/g, '.');
  if (s === '') return null;
  if (!/^\d{1,6}(\.\d{1,3})?$/.test(s)) return NaN;
  const [whole, part = ''] = s.split('.');
  return Number(whole) * 1000 + Number((part + '000').slice(0, 3));
}

// 3950 -> "3.95", 1475 -> "1.475"
export function jd(fils) {
  const whole = Math.floor(fils / 1000);
  const part = String(fils % 1000).padStart(3, '0');
  return `${whole}.${part.endsWith('0') ? part.slice(0, 2) : part}`;
}
export const money = (fils, lang) => (lang === 'ar' ? `${jd(fils)} د.أ` : `JD ${jd(fils)}`);

// A product comes in one size, or in several that each have their own price, offer and quantity
// (p.sizes). A size has the same fields as a product of one size, so these rules take either.
export const sized = (p) => Array.isArray(p.sizes) && p.sizes.length > 0;
export const sizesOf = (p) => (sized(p) ? p.sizes : [p]);
// stock is what the shop says it has: missing = not counted, 0 = none left.
const inStock = (o) => o.soldOut !== true && o.stock !== 0;
const hasPrice = (o) => Number.isInteger(o.price) && o.price > 0;
const onOffer = (o) => hasPrice(o) && Number.isInteger(o.offer) && o.offer > 0 && o.offer < o.price;
const pays = (o) => (onOffer(o) ? o.offer : o.price);
const best = (list, score) => list.reduce((a, b) => (a && score(a) >= score(b) ? a : b), null);

// The size a card speaks for: the cheapest one that can be bought, then the cheapest with a price.
export function lead(p) {
  if (!sized(p)) return p;
  const list = p.sizes.filter(hasPrice);
  return best(list.filter(inStock), (o) => -pays(o)) || best(list, (o) => -pays(o)) || p.sizes[0];
}
// The size with the biggest saving, or null when nothing is on offer.
export function dealOf(p) {
  const list = sizesOf(p).filter(onOffer);
  const gain = (o) => o.price - o.offer;
  return best(list.filter(inStock), gain) || best(list, gain);
}
export const priced = (p) => hasPrice(lead(p));
export const hasOffer = (p) => dealOf(p) !== null;
export const unitPrice = (p) => pays(lead(p));
export const saving = (p) => { const d = dealOf(p); return d ? d.price - d.offer : 0; };
export const savingPct = (p) => { const d = dealOf(p); return d ? Math.round((1 - d.offer / d.price) * 100) : 0; };
// True when its sizes do not all cost the same, so a card says "from".
export const manyPrices = (p) => new Set(sizesOf(p).filter(hasPrice).map(pays)).size > 1;
export const outOfStock = (p) => p.soldOut === true || !sizesOf(p).some(inStock);
export const canBuy = (p) => !p.hidden && !outOfStock(p) && hasPrice(lead(p)) && inStock(lead(p));
export const sizeOf = (p, id) => (sized(p) ? p.sizes.find((s) => s.id === id) || null : id ? null : p);
export const mostOf = (o) => (Number.isInteger(o.stock) ? Math.min(MAX_QTY, o.stock) : MAX_QTY);
// "Thermos (1.9 L)": how a chosen size is named in the bag, the order and every message.
export const fullName = (p, size, lang) => (size && size !== p ? `${p[lang]} (${size[lang]})` : p[lang]);

export const GOVERNORATES = [
  ['amman', 'عمّان', 'Amman'], ['zarqa', 'الزرقاء', 'Zarqa'], ['irbid', 'إربد', 'Irbid'], ['balqa', 'البلقاء', 'Balqa'],
  ['madaba', 'مادبا', 'Madaba'], ['jerash', 'جرش', 'Jerash'], ['ajloun', 'عجلون', 'Ajloun'], ['mafraq', 'المفرق', 'Mafraq'],
  ['karak', 'الكرك', 'Karak'], ['tafilah', 'الطفيلة', 'Tafilah'], ['maan', 'معان', "Ma'an"], ['aqaba', 'العقبة', 'Aqaba'],
];

// Delivery fee in fils, or null when the shop has not set one (it confirms the fee itself).
export function deliveryFee(settings, fulfil, gov) {
  if (fulfil !== 'delivery') return 0;
  const d = settings.delivery || {};
  const fee = gov === 'amman' ? d.amman : d.other;
  return Number.isInteger(fee) && fee > 0 ? fee : null;
}

// Rebuilds an order from the bag using the current catalogue. Lines that can no longer
// be bought are dropped and reported, so a stale bag never keeps an old price. A bag line is
// { id, size, qty }: size is empty for a product that comes in one size.
export function priceOrder(content, bag, fulfil = 'delivery', gov = '') {
  const byId = new Map(content.products.map((p) => [p.id, p]));
  const lines = [];
  const dropped = [];
  for (const item of (bag || []).slice(0, MAX_LINES)) {
    const p = byId.get(item?.id);
    const o = p && !p.hidden && !p.soldOut ? sizeOf(p, item.size || '') : null;
    const asked = Math.floor(Number(item?.qty));
    if (!o || !hasPrice(o) || !inStock(o) || !(asked >= 1)) { dropped.push(item?.id); continue; }
    const most = mostOf(o);
    const qty = Math.min(most, asked);
    const unit = pays(o);
    lines.push({ id: p.id, size: o === p ? '' : o.id, sizeAr: o === p ? '' : o.ar, ar: fullName(p, o, 'ar'), en: fullName(p, o, 'en'), img: p.img, qty, most, unit, was: onOffer(o) ? o.price : null, total: unit * qty });
  }
  const subtotal = lines.reduce((sum, l) => sum + l.total, 0);
  const savings = lines.reduce((sum, l) => sum + (l.was ? (l.was - l.unit) * l.qty : 0), 0);
  const delivery = deliveryFee(content.settings, fulfil, gov);
  return { lines, dropped, subtotal, savings, delivery, total: subtotal + (delivery || 0), count: lines.reduce((n, l) => n + l.qty, 0) };
}

// A WhatsApp number with its country code. The owner may type it the way it is dialled in Jordan.
export function whatsappDigits(value) {
  let s = latinDigits(value).replace(/\D/g, '');
  if (s.startsWith('00')) s = s.slice(2);
  if (/^07\d{8}$/.test(s)) s = `962${s.slice(1)}`;
  return s.slice(0, 15);
}

// Jordanian mobile in any common form -> "07XXXXXXXX", or '' when it is not one.
export function normalMobile(value) {
  let s = latinDigits(value).replace(/[\s\-().]/g, '');
  if (s.startsWith('+')) s = s.slice(1);
  if (s.startsWith('00962')) s = s.slice(5);
  else if (s.startsWith('962')) s = s.slice(3);
  if (s.startsWith('7')) s = `0${s}`;
  return /^07[789]\d{7}$/.test(s) ? s : '';
}
