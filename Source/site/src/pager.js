// The product lists in numbered pages. The numbers stand in one floor of the house,
// and the light is on in the page you are on.
import { icon } from './icons.js';

export const PER_PAGE = { shop: 18, offers: 24, saved: 24 };   // full rows in two, three and four columns

// "page" comes from the address, so anything may be in it.
export function pageOf(asked, count, per) {
  const pages = Math.max(1, Math.ceil(count / per));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(asked)) || 1));
  return { page, pages, from: (page - 1) * per, to: page * per };
}
// Six places at most, so that the row fits the narrowest phone. 0 stands for the pages left out:
// 1 2 3 4 … 9, then 1 … 5 … 9, then 1 … 6 7 8 9.
export function pageSteps(page, pages) {
  if (pages <= 6) return Array.from({ length: pages }, (_, i) => i + 1);
  if (page <= 3) return [1, 2, 3, 4, 0, pages];
  if (page >= pages - 2) return [1, 0, pages - 3, pages - 2, pages - 1, pages];
  return [1, 0, page, 0, pages];
}
// at(n) gives the address of page n.
export function pager({ t }, { page, pages }, at) {
  if (pages < 2) return '';
  const step = (n, side, label) => (n < 1 || n > pages
    ? `<span class="pg ${side} is-off" aria-hidden="true">${icon('chevron')}</span>`
    : `<a class="pg ${side}" href="${at(n)}" aria-label="${label}">${icon('chevron')}</a>`);
  const number = (n) => (n === 0
    ? '<span class="pg pg-gap" aria-hidden="true">…</span>'
    : `<a class="pg${n === page ? ' is-on" aria-current="page' : ''}" href="${at(n)}" aria-label="${t('shop.page', { n, all: pages })}">${n}</a>`);
  return `<nav class="pager" aria-label="${t('shop.pages')}">${step(page - 1, 'pg-back', t('shop.prev'))}${pageSteps(page, pages).map(number).join('')}${step(page + 1, 'pg-next', t('shop.next'))}</nav>`;
}
