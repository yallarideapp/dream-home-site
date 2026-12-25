// The home page: a house at dusk, the season under a beam, the departments as a floor plan,
// offers as lit bars, the brands, Instagram, and the street of branches.
import { shown, categoryImage, houseRooms, postUrl } from '../../shared/content.js';
import { hasOffer, saving, priced, unitPrice, dealOf, fullName, outOfStock } from '../../shared/pricing.js';
import { icon, roofLine, wordmark, logoMark } from './icons.js';
import { city, cityEdge } from './city.js';
import { house, isLit } from './light.js';

// Rooms per floor, from the ground up, for each number of picked products.
const FLOORS = { 1: [1], 2: [1, 1], 3: [2, 1], 4: [2, 1, 1], 5: [2, 2, 1], 6: [3, 2, 1] };

function houseBlock(ui, items) {
  const { t, esc, nm, price, from, link, src } = ui;
  const n = items.length;
  if (!n) return '';
  // A picture the owner put up on its own opens the shop.
  const door = (room) => link(room.p ? `/p/${room.p.id}` : '/shop');
  const label = (room) => (room.p ? esc(nm(room.p)) : t('hero.cta'));
  let i = 0;
  const floors = FLOORS[n].map((count, f, all) => {
    const attic = f === all.length - 1;
    const rooms = Array.from({ length: count }, () => {
      const { p, img } = items[i];
      const room = `<a class="room${isLit(i) ? ' is-lit' : ''}" href="${door(items[i])}" data-i="${i}" draggable="false" aria-label="${label(items[i])}">
          ${img ? `<img src="${esc(src(img))}" alt="" width="600" height="600" decoding="async" draggable="false">` : `<span class="noimg">${logoMark(40)}</span>`}
          <span class="room-dark"></span><span class="room-glow"></span><span class="room-lamp"></span>
          ${p && priced(p) && !outOfStock(p) ? `<span class="room-price">${from(p)}${price(unitPrice(p))}</span>` : ''}</a>`;
      i += 1;
      return room;
    }).join('');
    return `<div class="floor floor-${count}${attic ? ' is-attic' : ''}">${rooms}</div>`;
  }).join('');
  const step = (idx, href, name, side, on) => `<a class="step-item${on ? ' is-on' : ''}" href="${href}" data-i="${idx}" tabindex="${on ? 0 : -1}" aria-hidden="${!on}"><b dir="auto">${name}</b><i>${side}</i>${icon('arrow')}</a>`;
  const names = items.map((room, k) => step(k, door(room), label(room), !room.p ? '' : priced(room.p) ? `${from(room.p)}${price(unitPrice(room.p))}` : t('card.noprice'), !house.all && !house.wake && house.started && k === house.at)).join('');
  return `<div class="house" id="house" role="group" aria-label="${t('hero.house.label')}">
      <div class="house-roof">${roofLine()}</div>
      <div class="house-body">${floors}</div>
      <div class="house-step">
        <div class="step-names">${names}${step('all', link('/shop'), t('hero.title'), '', house.all || !!house.wake || !house.started)}</div>
        ${n > 1 ? `<div class="house-ctl">${items.map((room, k) => `<button class="pane-btn${isLit(k) ? ' is-on' : ''}" type="button" data-act="room" data-i="${k}" aria-label="${label(room)}"><i></i></button>`).join('')}<button class="pane-pause" type="button" data-act="lights" aria-label="${t(house.paused ? 'hero.house.play' : 'hero.house.pause')}">${icon(house.paused ? 'play' : 'pause')}</button></div>` : ''}
      </div>
    </div>`;
}

function hero(ui) {
  const { t, link, content } = ui;
  return `<section class="dusk${house.started ? ' is-awake' : ''}${house.paused ? ' is-paused' : ''}"><div class="stars" aria-hidden="true"></div>${city()}
    <div class="wrap dusk-in">
      <div class="dusk-copy"><h1 tabindex="-1">${t('hero.title')}</h1>
        <div class="dusk-btns"><a class="btn btn-red btn-lg" href="${link('/shop')}">${t('hero.cta')}</a><a class="btn btn-night btn-lg" href="${link('/offers')}">${t('hero.cta2')}</a></div>
        <p class="dusk-text">${t('hero.text')}</p></div>
      ${houseBlock(ui, houseRooms(content))}
    </div></section>`;
}

function season(ui, all) {
  const { t, esc, nm, link, src, settings, priceText, category } = ui;
  const cat = settings.feature.on ? category(settings.feature.cat) : null;
  if (!cat) return '';
  const items = all.filter((p) => p.cat === cat.id && p.img && !outOfStock(p)).slice(0, 6);
  if (!items.length) return '';
  return `<section class="season" data-light="season"><div class="beam" aria-hidden="true"></div><div class="season-in">
      <div class="season-copy"><h2>${esc(nm(cat))}</h2><p>${t('season.text')}</p><a class="btn btn-lamp" href="${link(`/shop/${cat.id}`)}">${t('season.cta')}</a></div>
      <div class="hang">${items.map((p) => `<a class="lantern" href="${link(`/p/${p.id}`)}"><span class="cord" aria-hidden="true"></span><span class="lantern-pic"><img src="${esc(src(p.img))}" alt="" width="600" height="600" loading="lazy" decoding="async"><i class="shade"></i></span><b dir="auto">${esc(nm(p))}</b><span class="lantern-price">${priceText(p)}</span></a>`).join('')}</div>
    </div></section>`;
}

// Splits the departments into rows of rooms whose inner walls do not line up, like a real plan.
export function planRows(n) {
  const wide = { 1: [[12]], 2: [[7, 5], [5, 7]], 3: [[5, 4, 3], [4, 3, 5], [3, 5, 4]], 4: [[3, 3, 2, 4], [2, 3, 4, 3], [4, 3, 3, 2]] };
  const rows = [];
  let left = n;
  while (left > 0) {
    let take = left <= 4 ? left : rows.length % 2 === 0 ? 3 : 4;
    if (left > 4 && left - take === 1) take = take === 4 ? 3 : 4;
    rows.push(take);
    left -= take;
  }
  const walls = (spans) => { let at = 0; return spans.slice(0, -1).map((w) => (at += w)); };
  const used = {};
  let above = [];
  return rows.map((take) => {
    const ways = wide[take];
    const first = used[take] || 0; used[take] = first + 1;
    const spans = ways.map((_, k) => ways[(first + k) % ways.length]).find((way) => !walls(way).some((w) => above.includes(w))) || ways[first % ways.length];
    above = walls(spans);
    return spans;
  });
}
function plan(ui, all) {
  const { t, esc, nm, link, src, content, countText } = ui;
  const cats = content.categories;
  let i = 0;
  const small = [7, 5, 5, 7, 6, 6];
  const rows = planRows(cats.length).map((spans, r) => `<div class="plan-row">${spans.map((span) => {
    const c = cats[i];
    const image = categoryImage(content, c);
    const last = i === cats.length - 1 && cats.length % 2 === 1;
    const html = `<a class="unit w${span} m${last ? 12 : small[i % 6]} d${(i + r) % 3}" href="${link(`/shop/${c.id}`)}"><span class="unit-light"></span><span class="unit-name"><b>${esc(nm(c))}</b><i>${countText(all.filter((p) => p.cat === c.id).length)}</i></span>${image ? `<span class="unit-pic"><img src="${esc(src(image))}" alt="" width="600" height="600" loading="lazy" decoding="async"><i class="shade"></i></span>` : ''}<span class="unit-door" aria-hidden="true"></span></a>`;
    i += 1;
    return html;
  }).join('')}</div>`).join('');
  return `<section class="block plan" data-light="plan"><div class="wrap">
      <div class="head"><h2>${t('plan.title')}</h2><p>${t('plan.text')}</p></div>
      <div class="plan-total" aria-hidden="true"><span>${ui.plain('plan.total', { count: ui.countRaw(all.length) })}</span></div>
      <div class="plan-walls">${rows}<span class="plan-entry" aria-hidden="true"></span></div>
    </div></section>`;
}

function offers(ui, all) {
  const { t, esc, link, src, price, lang } = ui;
  const list = all.filter((p) => hasOffer(p) && !outOfStock(p)).sort((a, b) => saving(b) - saving(a)).slice(0, 7);
  if (!list.length) return '';
  return `<section class="block dimmer" data-light="offers"><div class="wrap dimmer-in">
      <div class="head"><h2>${t('offers.home.title')}</h2><p>${t('offers.home.text')}</p><a class="btn btn-line" href="${link('/offers')}">${t('offers.home.all')}</a></div>
      <ul class="bars">${list.map((p) => [p, dealOf(p)]).map(([p, o]) => `<li><a class="bar-row" href="${link(`/p/${p.id}`, { size: o === p ? '' : o.id })}"><span class="bar-pic"><img src="${esc(src(p.img))}" alt="" width="600" height="600" loading="lazy" decoding="async"></span><span class="bar-name" dir="auto">${esc(fullName(p, o, lang))}</span><svg class="bar" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect class="bar-all" width="100" height="4"/><rect class="bar-lit" width="${((o.offer / o.price) * 100).toFixed(1)}" height="4"/><rect class="bar-full" width="100" height="4"/></svg><span class="bar-now">${price(o.offer)}</span><s class="bar-was">${price(o.price)}</s></a></li>`).join('')}</ul>
    </div></section>`;
}

function brands(ui, all) {
  const { t, esc, link, src, settings, lang, countText } = ui;
  const list = settings.brands.map((b) => {
    const items = all.filter((p) => p.brand === b.key);
    const pic = items.find((p) => p.id === b.product && p.img) || items.find((p) => p.img);
    return { b, n: items.length, pic };
  }).filter((x) => x.n && x.pic);
  if (!list.length) return '';
  return `<section class="brands" data-light="brands"><div class="wrap"><div class="head"><h2>${t('brands.title')}</h2><p>${t('brands.text')}</p></div></div>
      <div class="storeys n${list.length}">${list.map(({ b, n, pic }) => `<a class="storey" href="${link('/shop', { q: b.key })}"><img src="${esc(src(pic.img))}" alt="" width="600" height="600" loading="lazy" decoding="async"><i class="shade"></i><span class="storey-name"><b>${esc(b[lang])}</b><i>${countText(n)}</i></span></a>`).join('')}</div></section>`;
}

function instagram(ui) {
  const { t, esc, settings, content, handle, ext, src } = ui;
  const posts = content.arrivals.slice(0, 7);
  if (!handle && !posts.length) return '';
  const tile = (a, k) => { const pic = `<img src="${esc(src(a.img))}" alt="${k ? '' : t('ig.open')}" width="600" height="600" loading="lazy" decoding="async"><i class="shade"></i>`; return a.post ? `<a class="shot" href="${esc(postUrl(a.post))}" ${ext} aria-label="${t('ig.open')}">${pic}</a>` : `<span class="shot">${pic}</span>`; };
  return `<section class="block insta" data-light="insta" id="instagram"><div class="wrap">
      <div class="insta-head"><div class="head"><h2>${t('ig.title')}</h2><p>${t('ig.text')}</p></div>
        ${handle ? `<div class="insta-who">${settings.followers ? `<p class="insta-num"><b dir="ltr">${esc(settings.followers)}</b> <span>${t('ig.followers')}</span></p>` : ''}<p class="insta-handle"><bdi dir="ltr">@${esc(handle)}</bdi></p><div class="insta-btns"><a class="btn btn-red" href="${esc(settings.instagram)}" ${ext}>${icon('instagram')}<span>${t('ig.follow')}</span></a><a class="btn btn-line" href="https://ig.me/m/${esc(handle)}" ${ext}>${icon('send')}<span>${t('ig.message')}</span></a></div></div>` : ''}</div>
      ${posts.length ? `<div class="shots">${posts.map(tile).join('')}</div>` : ''}
    </div></section>`;
}

// A branch as it looks after sunset: glass floors, a dark band with the name in red, lit doors.
function facade(kind) {
  let panes = '';
  let n = 0;
  if (kind === 'home') {
    return `<svg class="facade" viewBox="0 0 360 250" aria-hidden="true" focusable="false"><path class="fc-wall" d="M96 250V118L180 86l84 32v132z"/><path class="fc-roof" d="M74 126 180 82l106 44-106-31z"/><g class="fc-panes"><rect class="pn" x="112" y="140" width="34" height="38"/><rect class="pn" x="214" y="140" width="34" height="38"/><rect class="pn pn-door" x="158" y="166" width="44" height="84"/></g><path class="fc-line" d="M129 140v38M112 159h34M231 140v38M214 159h34"/><circle class="fc-knob" cx="194" cy="210" r="2.6"/><path class="fc-box" d="M214 226h34v24h-34z"/><path class="fc-tape" d="M228 226h6v24h-6z"/></svg>`;
  }
  const cols = kind % 2 ? 6 : 5;
  const w = 264 / cols;
  for (let row = 0; row < 3; row += 1) for (let c = 0; c < cols; c += 1) { panes += `<rect class="pn" x="${(48 + c * w + 3).toFixed(1)}" y="${26 + row * 40}" width="${(w - 6).toFixed(1)}" height="33"/>`; n += 1; }
  const ground = [0, 1, 2, 3].map((c) => `<rect class="pn pn-ground" x="${54 + c * 64}" y="188" width="58" height="62"/>`).join('');
  return `<svg class="facade" viewBox="0 0 360 250" aria-hidden="true" focusable="false"><path class="fc-wall" d="M40 250V${kind % 2 ? 14 : 20}h280v${kind % 2 ? 236 : 230}z"/><g class="fc-panes">${ground}${panes}</g><path class="fc-band" d="M30 150h300v30H30z"/><svg x="110" y="156" width="140" height="18" viewBox="40 683 1270 150" class="fc-sign">${wordmark().replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg><path class="fc-line" d="M182 188v62"/></svg>`;
}
// "Al-Madina" stays on one line.
const whole = (html) => html.replace(/[A-Za-z]+-[A-Za-z]+/g, '<span class="nb">$&</span>');
export function street(ui, full = false) {
  const { t, esc, nm, settings, lang, ext, tel, telText, ltr, waLink, raw } = ui;
  const cards = settings.branches.map((b, k) => `<article class="plot">${facade(k)}<div class="plot-info"><h3>${whole(esc(nm(b)))}</h3><p>${esc(lang === 'ar' ? b.addrAr : b.addrEn)}</p>
      <div class="plot-btns">${b.phone ? `<a class="btn btn-night" href="${tel(b.phone)}">${icon('phone')}${ltr(telText(b.phone))}</a>` : ''}${b.map ? `<a class="btn btn-night" href="${esc(b.map)}" ${ext}>${icon('pin')}<span>${t('visit.map')}</span></a>` : ''}</div></div></article>`).join('');
  return `<div class="street-row n${Math.min(3, settings.branches.length + 1)}">${cards}<article class="plot plot-home">${facade('home')}<div class="plot-info"><h3>${t('street.door.title')}</h3><p>${t('street.door.text')}</p><div class="plot-btns"><a class="btn btn-lamp" href="${esc(waLink(raw('wa.general')))}" ${ext}>${icon('whatsapp')}<span>${t('street.door.cta')}</span></a></div></div></article></div>`;
}

export function homePage(ui) {
  const all = shown(ui.content);
  return `${hero(ui)}${season(ui, all)}${plan(ui, all)}${offers(ui, all)}${brands(ui, all)}${instagram(ui)}
    <section class="street" data-light="street">${cityEdge()}<div class="wrap"><div class="head"><h2>${ui.t('street.title')}</h2><p>${ui.t('street.text')}</p></div>${street(ui)}</div></section>`;
}
