// The one description of what the site's content is. The storefront, the admin
// (save, import) and the tests all pass content through cleanContent().
import { CATEGORIES, PRODUCTS, ARRIVALS, HERO } from './catalog.js';
import { SETTINGS } from './settings.js';
import { TEXT } from './site-text.js';
import { cleanTracking } from './tracking.js';
import { outOfStock, whatsappDigits } from './pricing.js';

export const LIMITS = { products: 400, categories: 16, arrivals: 24, branches: 6, hero: 6, brands: 4, sizes: 10, stock: 99999, photoBytes: 400000 };
const clone = (v) => JSON.parse(JSON.stringify(v));
// The six rooms of the house, always six: { product, photo }. Both empty = the site fills the room itself.
const rooms = (list) => Array.from({ length: LIMITS.hero }, (_, n) => (typeof list[n] === 'string' ? { product: list[n], photo: '' } : { product: list[n]?.product || '', photo: list[n]?.photo || '' }));
export const defaultContent = () => ({ v: 1, categories: clone(CATEGORIES), products: clone(PRODUCTS), arrivals: clone(ARRIVALS), hero: rooms(HERO), settings: clone(SETTINGS), text: {} });

const str = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max) : '');
const fils = (v) => (Number.isInteger(v) && v > 0 && v <= 999999000 ? v : null);
const count = (v) => (Number.isInteger(v) && v >= 0 && v <= LIMITS.stock ? v : null);
const idOk = (v) => typeof v === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(v);
export const httpsUrl = (v) => { const s = str(v, 300); try { const u = new URL(s); return u.protocol === 'https:' && !u.username && !u.password ? u.href : ''; } catch { return ''; } };
// A photo is a file shipped with the site, a picture uploaded in the admin (the server keeps it at
// api/photo/<id>), or, in the demo only, a picture kept inside the content.
export const imageOk = (v) => typeof v === 'string' && (/^api\/photo\/[a-f0-9]{32}$/.test(v) || /^assets\/[a-z0-9/_-]+\.(webp|jpg|png)$/.test(v) || (/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length <= LIMITS.photoBytes));
export const postCode = (v) => { const s = str(v, 200); const m = s.match(/instagram\.com\/(?:[^/]+\/)?(?:p|reel)\/([A-Za-z0-9_-]{5,20})/); if (m) return m[1]; return /^[A-Za-z0-9_-]{5,20}$/.test(s) ? s : ''; };
export const postUrl = (code) => (code ? `https://www.instagram.com/p/${code}/` : '');

// A site file is what the admin saves or downloads. Anything else is not read at all.
export const isSiteFile = (raw) => !!raw && typeof raw === 'object' && !Array.isArray(raw) && raw.v === 1 && Array.isArray(raw.products) && Array.isArray(raw.categories) && !!raw.settings && typeof raw.settings === 'object' && !Array.isArray(raw.settings);

export function cleanContent(raw) {
  const base = defaultContent();
  if (!isSiteFile(raw)) return base;
  const out = { v: 1 };

  const cats = [];
  for (const c of Array.isArray(raw.categories) ? raw.categories.slice(0, LIMITS.categories) : []) {
    if (!c || !idOk(c.id) || cats.some((x) => x.id === c.id)) continue;
    const ar = str(c.ar, 60), en = str(c.en, 60);
    if (!ar && !en) continue;
    cats.push({ id: c.id, ar: ar || en, en: en || ar, img: imageOk(c.img) || idOk(c.img) ? c.img : '' });
  }
  out.categories = cats.length ? cats : base.categories;

  // What a product of one size, and each size of the others, is sold for.
  const sale = (o) => {
    const price = fils(o.price);
    const stock = count(o.stock);
    return { price, offer: price && fils(o.offer) && o.offer < price ? o.offer : null, ...(stock === null ? {} : { stock }), ...(o.soldOut === true ? { soldOut: true } : {}) };
  };
  const products = [];
  for (const p of Array.isArray(raw.products) ? raw.products.slice(0, LIMITS.products) : []) {
    if (!p || !idOk(p.id) || products.some((x) => x.id === p.id)) continue;
    const ar = str(p.ar, 120), en = str(p.en, 120);
    if (!ar && !en) continue;
    const sizes = [];
    for (const z of Array.isArray(p.sizes) ? p.sizes.slice(0, LIMITS.sizes) : []) {
      if (!z || !idOk(z.id) || sizes.some((x) => x.id === z.id)) continue;
      const zAr = str(z.ar, 40), zEn = str(z.en, 40);
      if (zAr || zEn) sizes.push({ id: z.id, ar: zAr || zEn, en: zEn || zAr, ...sale(z) });
    }
    // With sizes, the price lives in the sizes and nowhere else.
    const item = { id: p.id, cat: out.categories.some((c) => c.id === p.cat) ? p.cat : out.categories[0].id, ar: ar || en, en: en || ar, ...(sizes.length ? { price: null, offer: null } : sale(p)), img: imageOk(p.img) ? p.img : '', post: postCode(p.post), date: /^\d{4}-\d{2}-\d{2}$/.test(p.date) ? p.date : '' };
    if (sizes.length) item.sizes = sizes;
    const brand = str(p.brand, 40); if (brand) item.brand = brand;
    const warrantyAr = str(p.warrantyAr, 80), warrantyEn = str(p.warrantyEn, 80);
    if (warrantyAr || warrantyEn) { item.warrantyAr = warrantyAr || warrantyEn; item.warrantyEn = warrantyEn || warrantyAr; }
    const noteAr = str(p.noteAr, 600), noteEn = str(p.noteEn, 600);
    if (noteAr) item.noteAr = noteAr; if (noteEn) item.noteEn = noteEn;
    for (const flag of ['hidden', 'soldOut', 'isNew']) if (p[flag] === true) item[flag] = true;
    products.push(item);
  }
  out.products = products;

  out.arrivals = (Array.isArray(raw.arrivals) ? raw.arrivals.slice(0, LIMITS.arrivals) : []).filter((a) => a && imageOk(a.img)).map((a) => ({ img: a.img, post: postCode(a.post), date: /^\d{4}-\d{2}-\d{2}$/.test(a.date) ? a.date : '' }));
  // Sites saved before rooms had pictures of their own keep a plain list of product ids here.
  const used = new Set();
  out.hero = rooms(Array.isArray(raw.hero) ? raw.hero : []).map((room) => {
    const ok = products.some((p) => p.id === room.product && !p.hidden) && !used.has(room.product);
    if (ok) used.add(room.product);
    return { product: ok ? room.product : '', photo: imageOk(room.photo) ? room.photo : '' };
  });

  const s = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  const d = base.settings;
  const digits = (v, max) => str(String(v ?? ''), 40).replace(/[^\d]/g, '').slice(0, max);
  const two = (v, max) => ({ ar: str(v?.ar, max), en: str(v?.en, max) });
  const branches = (Array.isArray(s.branches) ? s.branches.slice(0, LIMITS.branches) : []).filter((b) => b && idOk(b.id) && (str(b.ar, 80) || str(b.en, 80))).map((b) => ({ id: b.id, ar: str(b.ar, 80) || str(b.en, 80), en: str(b.en, 80) || str(b.ar, 80), addrAr: str(b.addrAr, 200), addrEn: str(b.addrEn, 200), phone: digits(b.phone, 15), map: httpsUrl(b.map) }));
  out.settings = {
    // Orders are sent to the WhatsApp number, so the site is never left without one.
    phone: digits(s.phone, 15).length >= 6 ? digits(s.phone, 15) : d.phone, whatsapp: whatsappDigits(s.whatsapp).length >= 9 ? whatsappDigits(s.whatsapp) : d.whatsapp, instagram: httpsUrl(s.instagram), facebook: httpsUrl(s.facebook), snapchat: httpsUrl(s.snapchat), followers: str(s.followers, 12),
    hours: two(s.hours, 200), branches: branches.length ? branches : d.branches,
    delivery: { amman: fils(s.delivery?.amman), other: fils(s.delivery?.other), note: two(s.delivery?.note, 200) },
    concept: s.concept !== false, search: s.search === true, ordersOn: s.ordersOn !== false,
    heroAuto: s.heroAuto === true, tracking: cleanTracking(s.tracking),
    announce: { on: s.announce?.on === true, ...two(s.announce, 160) },
    feature: { on: s.feature?.on !== false, cat: out.categories.some((c) => c.id === s.feature?.cat) ? s.feature.cat : (out.categories.some((c) => c.id === d.feature.cat) ? d.feature.cat : out.categories[0].id) },
    brands: (Array.isArray(s.brands) ? s.brands : []).filter((b) => b && str(b.key, 40)).slice(0, LIMITS.brands).map((b) => ({ key: str(b.key, 40), ar: str(b.ar, 40) || str(b.key, 40), en: str(b.en, 40) || str(b.key, 40), product: products.some((p) => p.id === b.product) ? b.product : '' })),
  };

  // Text overrides are kept sparse: only keys that exist and differ from the shipped text.
  out.text = {};
  if (raw.text && typeof raw.text === 'object') {
    for (const key of Object.keys(TEXT)) {
      const o = raw.text[key]; if (!o || typeof o !== 'object') continue;
      const keep = {};
      for (const [lang, i] of [['ar', 0], ['en', 1]]) { const v = str(o[lang], 600); if (v && v !== TEXT[key][i]) keep[lang] = v; }
      if (Object.keys(keep).length) out.text[key] = keep;
    }
  }
  return out;
}

// A product added in the admin starts as item-46. The first time it is published in sight of
// shoppers it takes a readable id from its English name, and keeps it: the id is its address.
export function nameIds(content) {
  const taken = new Set(content.products.map((p) => p.id));
  const renamed = new Map();
  for (const p of content.products) {
    if (p.hidden || !/^item-\d+$/.test(p.id)) continue;
    const base = p.en.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 54).replace(/-+$/, '') || 'product';
    let id = base === 'product' || /^item-\d+$/.test(base) ? `product-${p.id.slice(5)}` : base;
    for (let n = 2; taken.has(id); n += 1) id = `${base}-${n}`;
    taken.add(id); renamed.set(p.id, id); p.id = id;
  }
  if (renamed.size) {
    const now = (id) => renamed.get(id) || id;
    content.hero.forEach((room) => { room.product = now(room.product); });
    content.categories.forEach((c) => { c.img = now(c.img); });
    content.settings.brands.forEach((b) => { b.product = now(b.product); });
  }
  return content;
}
// Search engines are let in only when the shop has adopted the site and asked for it.
export const searchable = (content) => content.settings.concept === false && content.settings.search === true;

export const shown = (content) => content.products.filter((p) => !p.hidden);
// What stands in each room of the house: { n, p, img, auto }. The owner's product or picture first; a
// room left empty takes the next product that has a photo. A picture may stand there without a product.
export function houseRooms(content) {
  const all = shown(content);
  const slots = content.settings.heroAuto ? [] : content.hero;
  const spare = all.filter((p) => p.img && !outOfStock(p) && !slots.some((s) => s.product === p.id));
  return Array.from({ length: LIMITS.hero }, (_, n) => {
    const p = all.find((x) => x.id === slots[n]?.product) || null;
    if (p || slots[n]?.photo) return { n, p, img: slots[n].photo || p.img, auto: false };
    const next = spare.shift();
    return next ? { n, p: next, img: next.img, auto: true } : null;
  }).filter(Boolean);
}
export const categoryImage = (content, cat) => {
  if (imageOk(cat.img)) return cat.img;
  const pick = content.products.find((p) => p.id === cat.img && p.img) || content.products.find((p) => p.cat === cat.id && !p.hidden && p.img);
  return pick ? pick.img : '';
};
// Other makers' brands named on the shown products, for the trademark notice. The store's own are left out.
export const brandsOf = (content) => { const own = [...content.settings.brands.map((b) => b.key), 'Dream Home']; return [...new Set(shown(content).map((p) => p.brand).filter((b) => b && !own.includes(b)))]; };
// A brand in the visitor's language: the store's own brands carry both spellings.
export const brandName = (content, key, lang) => { const own = content.settings.brands.find((b) => b.key === key); return own ? own[lang] || own.key : key || ''; };
