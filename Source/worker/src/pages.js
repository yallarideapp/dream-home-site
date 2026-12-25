// Pages as search engines and link previews read them: a title, a description, share tags and the
// words themselves, written into index.html. The script then draws the full page over them.
import { shown, brandName, brandsOf, categoryImage, houseRooms, searchable } from '../../shared/content.js';
import { hasOffer, jd, lead, manyPrices, money, outOfStock, priced, saving, sized, unitPrice } from '../../shared/pricing.js';
import { trackingOn } from '../../shared/tracking.js';
import { textOf } from '../../shared/site-text.js';
import { PRIVACY, TERMS, trademarkNotice } from '../../shared/legal.js';
import { PAGE_HEADERS, MEASURED_CSP } from '../../shared/headers.js';
import { siteUrl } from './http.js';
import { publicContent } from './store.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const data = (value) => `<script type="application/ld+json">${JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)}</script>`;
const short = (s, n) => (s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, '')}…`);

// Decides what an address shows: { found, title, about, image, body, extra }.
function build(content, name, param, lang, base) {
  const ar = lang === 'ar';
  const pick = (o) => (ar ? o.ar : o.en) || o.ar || o.en;
  const text = (key) => textOf(content, key, lang);
  const shop = ar ? 'دريم هوم' : 'Dream Home';
  const prefix = ar ? '' : '/en';
  const at = (path) => `${prefix}${path === '/' ? '' : path}` || '/';
  const full = (path) => `${base}/${path}`;
  const all = shown(content);
  const s = content.settings;
  const priceLine = (p) => (priced(p) ? `${manyPrices(p) ? `${text('card.from')} ` : ''}${money(unitPrice(p), lang)}` : text('card.noprice'));
  const item = (p) => `<li><a href="${at(`/p/${p.id}`)}">${esc(pick(p))}</a> <span>${esc(priceLine(p))}</span></li>`;
  const list = (items) => `<ul>${items.map(item).join('')}</ul>`;
  const doors = `<ul>${content.categories.map((c) => `<li><a href="${at(`/shop/${c.id}`)}">${esc(pick(c))}</a></li>`).join('')}</ul>`;
  const trail = (...steps) => data({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: steps.map(([label, path], i) => ({ '@type': 'ListItem', position: i + 1, name: label, item: `${base}${at(path)}` })) });
  const h1 = (t) => `<h1>${esc(t)}</h1>`;
  const par = (t) => `<p>${esc(t)}</p>`;

  if (name === 'home') {
    const store = { '@context': 'https://schema.org', '@type': 'HomeGoodsStore', name: ar ? 'دريم هوم' : 'Dream Home', url: `${base}/`, image: full('assets/brand/share.jpg'), telephone: `+${s.whatsapp}`, address: s.branches.map((b) => ({ '@type': 'PostalAddress', streetAddress: ar ? b.addrAr : b.addrEn, addressCountry: 'JO' })), sameAs: [s.instagram, s.facebook, s.snapchat].filter(Boolean) };
    return { found: true, title: ar ? 'دريم هوم | أدوات منزلية' : 'Dream Home | Homeware', about: text('hero.text'), body: `${h1(text('hero.title'))}${par(text('hero.text'))}${doors}${list(houseRooms(content).map((room) => room.p).filter(Boolean))}`, extra: data(store) };
  }
  if (name === 'shop' && !param) return { found: true, title: `${text('shop.title')} | ${shop}`, about: text('hero.text'), body: `${h1(text('shop.title'))}${doors}${list(all)}`, extra: trail([shop, '/'], [text('shop.title'), '/shop']) };
  if (name === 'shop') {
    const cat = content.categories.find((c) => c.id === param);
    if (cat) {
      const items = all.filter((p) => p.cat === cat.id);
      return { found: true, title: `${pick(cat)} | ${shop}`, about: short(`${pick(cat)}: ${items.slice(0, 4).map(pick).join(ar ? '، ' : ', ')}`, 158), image: categoryImage(content, cat), body: `${h1(pick(cat))}${list(items)}`, extra: trail([shop, '/'], [text('shop.title'), '/shop'], [pick(cat), `/shop/${cat.id}`]) };
    }
  }
  if (name === 'offers') return { found: true, title: `${text('offers.title')} | ${shop}`, about: text('offers.text'), body: `${h1(text('offers.title'))}${par(text('offers.text'))}${list(all.filter(hasOffer).sort((a, b) => saving(b) - saving(a)))}` };
  if (name === 'branches') return { found: true, title: `${text('visit.title')} | ${shop}`, about: text('visit.text'), body: `${h1(text('visit.title'))}${par(text('visit.text'))}<ul>${s.branches.map((b) => `<li>${esc(pick(b))}: ${esc(ar ? b.addrAr : b.addrEn)} <bdi dir="ltr">${esc(b.phone)}</bdi></li>`).join('')}</ul>` };
  if (name === 'privacy' || name === 'terms') {
    const doc = name === 'privacy' ? PRIVACY : TERMS;
    const i = ar ? 0 : 1;
    const notice = trademarkNotice(lang, brandsOf(content));
    return { found: true, title: `${doc.title[i]} | ${shop}`, about: doc.intro[i], body: `${h1(doc.title[i])}${par(doc.intro[i])}${doc.sections.map((sec) => `<h2>${esc(sec[i])}</h2>${sec[2 + i].map((x) => par(x.replace('{notice}', () => notice))).join('')}`).join('')}` };
  }
  if (name === 'p') {
    const p = all.find((x) => x.id === param);
    if (p) {
      const cat = content.categories.find((c) => c.id === p.cat);
      const said = (ar ? p.noteAr : p.noteEn) || '';
      const about = short([priceLine(p), said, text('product.info.delivery')].filter(Boolean).join('. ').replace(/\.\.+/g, '.'), 158);
      const product = { '@context': 'https://schema.org', '@type': 'Product', name: pick(p), sku: p.id, image: p.img ? [full(p.img)] : undefined, description: said || undefined, category: cat ? pick(cat) : undefined, brand: p.brand ? { '@type': 'Brand', name: brandName(content, p.brand, lang) } : undefined };
      // Without a published price there is nothing to offer: no price is ever made up.
      const url = `${base}${at(`/p/${p.id}`)}`;
      const offer = (o) => ({ '@type': 'Offer', price: jd(unitPrice(o)), priceCurrency: 'JOD', availability: `https://schema.org/${p.soldOut || outOfStock(o) ? 'OutOfStock' : 'InStock'}`, url });
      const sizes = sized(p) ? p.sizes.filter(priced) : [];
      if (sizes.length) { const paid = sizes.map(unitPrice); product.offers = { '@type': 'AggregateOffer', lowPrice: jd(Math.min(...paid)), highPrice: jd(Math.max(...paid)), priceCurrency: 'JOD', offerCount: sizes.length, offers: sizes.map((o) => ({ ...offer(o), name: pick(o) })) }; } else if (priced(p)) product.offers = offer(p);
      const others = all.filter((x) => x.cat === p.cat && x.id !== p.id).slice(0, 8);
      return { found: true, title: `${pick(p)} | ${shop}`, about, image: p.img, product: p, body: `${p.img ? `<img src="/${esc(p.img)}" alt="${esc(pick(p))}" width="600" height="600">` : ''}${h1(pick(p))}<p><strong>${esc(priceLine(p))}</strong>${hasOffer(lead(p)) ? ` <s>${esc(money(lead(p).price, lang))}</s>` : ''}</p>${sized(p) ? `<ul>${p.sizes.map((o) => `<li>${esc(pick(o))} <span>${esc(priceLine(o))}</span></li>`).join('')}</ul>` : ''}${outOfStock(p) ? par(text('card.soldout')) : ''}${said ? par(said) : ''}${list(others)}`, extra: data(product) + trail([shop, '/'], [cat ? pick(cat) : text('shop.title'), cat ? `/shop/${cat.id}` : '/shop'], [pick(p), `/p/${p.id}`]) };
    }
  }
  return { found: false, title: `${text('product.missing.t')} | ${shop}`, about: text('hero.text'), body: `${h1(text('product.missing.t'))}${par(text('product.missing.s'))}${doors}` };
}

let shell = '';
async function template(request, env) {
  if (!shell) {
    const answer = await env.ASSETS.fetch(new Request(new URL('/', request.url)));
    if (!answer.ok) throw new Error(`index.html: ${answer.status}`);
    shell = await answer.text();
  }
  return shell;
}
const between = (html, name, inside) => html.replace(new RegExp(`<!-- ${name}:start -->[\\s\\S]*?<!-- ${name}:end -->`), () => `<!-- ${name}:start -->${inside}<!-- ${name}:end -->`);

export async function page(request, env) {
  const url = new URL(request.url);
  // One address per page: no slash at the end.
  if (url.pathname.length > 1 && url.pathname.endsWith('/')) return new Response(null, { status: 301, headers: { Location: `${url.pathname.replace(/^\/+/, '/').replace(/\/+$/, '') || '/'}${url.search}`, 'Cache-Control': 'no-cache' } });
  const lang = /^\/en(\/|$)/.test(url.pathname) ? 'en' : 'ar';
  const path = url.pathname.replace(/^\/en(?=\/|$)/, '') || '/';
  let parts = ['?'];
  try { parts = path.split('/').filter(Boolean).map(decodeURIComponent); } catch { /* a broken address is not found */ }
  const name = parts[0] || 'home';
  const [html, { content }] = await Promise.all([template(request, env), publicContent(env)]);
  // /en/bag, /en/checkout… belong to the visitor, not to search engines: the script draws them.
  const own = ['bag', 'checkout', 'order', 'saved', 'account'].includes(name);
  const base = siteUrl(request, env);
  const known = !own && parts.length <= (['shop', 'p'].includes(name) ? 2 : 1);
  const view = own ? { found: true, title: lang === 'ar' ? 'دريم هوم' : 'Dream Home', about: '', body: '' } : build(content, known ? name : '?', parts[1] || '', lang, base);
  const open = view.found && !own && !url.search && searchable(content);
  const arUrl = `${base}${path}`;
  const enUrl = `${base}/en${path === '/' ? '' : path}`;
  const here = lang === 'ar' ? arUrl : enUrl;
  const image = `${base}/${view.image && !view.image.startsWith('data:') ? view.image : 'assets/brand/share.jpg'}`;
  const p = view.product;
  const head = `
<title>${esc(view.title)}</title>
<meta name="description" content="${esc(view.about)}">
<meta name="robots" content="${open ? 'index, follow, max-image-preview:large' : 'noindex, nofollow'}">
${view.found && !own ? `<link rel="canonical" href="${esc(here)}">
<link rel="alternate" hreflang="ar" href="${esc(arUrl)}">
<link rel="alternate" hreflang="en" href="${esc(enUrl)}">
<link rel="alternate" hreflang="x-default" href="${esc(arUrl)}">
` : ''}<meta property="og:type" content="${p ? 'product' : 'website'}">
<meta property="og:site_name" content="Dream Home | دريم هوم">
<meta property="og:locale" content="${lang === 'ar' ? 'ar_JO' : 'en_US'}">
<meta property="og:title" content="${esc(view.title)}">
<meta property="og:description" content="${esc(view.about)}">
<meta property="og:url" content="${esc(here)}">
<meta property="og:image" content="${esc(image)}">
${p && priced(p) ? `<meta property="product:price:amount" content="${jd(unitPrice(p))}">
<meta property="product:price:currency" content="JOD">
` : ''}<meta name="twitter:card" content="summary_large_image">
${view.extra || ''}
`;
  let out = between(html, 'head', head);
  out = between(out, 'page', view.body ? `<main class="first">${view.body}</main>` : '<div class="boot" aria-hidden="true"></div>');
  if (lang === 'en') out = out.replace('<html lang="ar" dir="rtl"', '<html lang="en" dir="ltr"').replace('انتقل إلى المحتوى', 'Skip to the content');
  const headers = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', ...PAGE_HEADERS };
  if (trackingOn(content.settings)) headers['Content-Security-Policy'] = MEASURED_CSP;
  if (!open) headers['X-Robots-Tag'] = 'noindex, nofollow';
  return new Response(request.method === 'HEAD' ? null : out, { status: view.found ? 200 : 404, headers });
}

export async function sitemap(request, env) {
  const { content } = await publicContent(env);
  const base = siteUrl(request, env);
  const paths = searchable(content) ? ['/', '/shop', '/offers', '/branches', '/privacy', '/terms', ...content.categories.map((c) => `/shop/${c.id}`), ...shown(content).map((p) => `/p/${p.id}`)] : [];
  const urls = paths.map((path) => {
    const ar = `${base}${path}`, en = `${base}/en${path === '/' ? '' : path}`;
    const both = `<xhtml:link rel="alternate" hreflang="ar" href="${ar}"/><xhtml:link rel="alternate" hreflang="en" href="${en}"/>`;
    return `<url><loc>${ar}</loc>${both}</url><url><loc>${en}</loc>${both}</url>`;
  });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls.join('\n')}</urlset>\n`, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' } });
}
export async function robots(request, env) {
  const { content } = await publicContent(env);
  // While the shop is not listed, pages say "noindex" themselves; crawling stays open so that they are read.
  return new Response(`User-agent: *\nDisallow: /api/\nAllow: /api/photo/\nDisallow: /admin/\n${searchable(content) ? `\nSitemap: ${siteUrl(request, env)}/sitemap.xml\n` : ''}`, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' } });
}
