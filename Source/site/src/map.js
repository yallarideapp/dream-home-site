// The shop page's way into the departments: the house from the home page, drawn small.
// One room per department, each with its own line drawing; the room you are in has its light on.
import { LOGO } from './icons.js';

const line = (d) => `<svg class="nook-art" viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
// Every piece stands on the same floor, y = 45.
export const ART = {
  cookware: line('<path d="M12 22v18a5 5 0 0 0 5 5h14a5 5 0 0 0 5-5V22zM10 22h28M14 22c0-5 4-8 10-8s10 3 10 8"/><circle cx="24" cy="11.4" r="2.2"/><path d="M12 28H7.500a2.4 2.4 0 0 0 0 4.800H12M36 28h4.500a2.4 2.4 0 0 1 0 4.800H36"/>'),
  serving: line('<circle cx="24" cy="31" r="14"/><circle cx="24" cy="31" r="8.5"/><path d="M3 15v6.500a3 3 0 0 0 6 0V15M6 15v30M45 45V15c-3 2-4.2 8-4 15h4"/>'),
  coffee: line('<path d="M18 45h14M18 45c-5-4-6-11-1.5-16 2-2.3 2.8-5 2.8-8h11c0 3 .8 5.7 2.8 8 4.5 5 3.5 12-1.5 16M19.3 21c.2-5 2.2-8 5.5-9 3.3 1 5.3 4 5.5 9M24.8 12V7.8"/><circle cx="24.8" cy="6" r="1.5"/><path d="M19.5 24C14 23 11 18 5 16.500c.8 6.5 4.5 11.5 11.2 13.400M31 23.500c7-3 12.5.5 11.5 7-.8 5-4.2 8-8 9"/>'),
  kitchen: line('<rect x="6" y="19" width="16" height="26" rx="2.5"/><path d="M5 19v-5.500h18V19zM6 31h16"/><rect x="27" y="27" width="15" height="18" rx="2.5"/><path d="M26 27v-5h17v5zM27 36h15"/>'),
  appliances: line('<rect x="9" y="7" width="30" height="38" rx="8"/><path d="M9 26h30"/><circle cx="24" cy="16.5" r="4.5"/><path d="m24 16.5 2-2.2"/><rect x="18" y="30.5" width="12" height="5" rx="2.5"/>'),
  heating: line('<circle cx="24" cy="20" r="15"/><circle cx="24" cy="20" r="9.5"/><circle cx="24" cy="20" r="3.5"/><path d="M24 35v5M13 45c0-3 3-5 11-5s11 2 11 5z"/>'),
  furniture: line('<path d="M12 27V16a6 6 0 0 1 6-6h12a6 6 0 0 1 6 6v11M12 33v-5a4.5 4.5 0 1 0-6 4.200V41h36v-8.800A4.5 4.5 0 1 0 36 28v5zM11 41v4M37 41v4"/>'),
  trees: line('<path d="M16 35h16l-2 10H18zM24 35V17M24 23C16 24 11 20 10 14c7-1 13 2 14 9zM24 23c8 1 13-3 14-9-7-1-13 2-14 9zM24 17c-4-4-4-9 0-13 4 4 4 9 0 13zM24 31c-5 .5-8.5-1.5-10-5.5 5-1 9 1 10 5.500zM24 31c5 .5 8.5-1.5 10-5.5-5-1-9 1-10 5.500z"/>'),
  homecare: line('<path d="M21 7a3 3 0 1 1 4.5 2.600c-1 .6-1.5 1.2-1.5 2.400v3"/><path d="m17 15-10.5 6.5 4 7L15 26v19h18V26l4.5 2.5 4-7L31 15c-1.2 3-3.8 4.5-7 4.500S18.2 18 17 15z"/>'),
  ramadan: line('<circle cx="24" cy="5" r="2"/><path d="M17 14c0-4.5 3-7 7-7s7 2.5 7 7M14 14h20M17 14l-4 8v13l4 6h14l4-6V22l-4-8M17 41l-2 4h18l-2-4"/><path d="M27.5 22.500a6.5 6.5 0 1 0 0 11 8 8 0 0 1 0-11z"/>'),
};
// The same roof as on the home page, free to be drawn lower on a phone.
const roof = `<svg viewBox="70 45 1186 236" preserveAspectRatio="none" fill="currentColor" focusable="false"><path d="${LOGO.ROOF}"/></svg>`;
const DOWN = '<svg class="map-more" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg>';
const DOOR = line('<path d="M13 45V9h22v36M8 45h32M18 14h12v10H18z"/><circle cx="30.5" cy="29.5" r="1.2"/>');

// Two rooms on a floor, the longer name in the wider one; an odd room out takes the whole floor.
export function roomWidths(names) {
  const out = [];
  for (let i = 0; i < names.length; i += 2) {
    if (i === names.length - 1) { out.push(20); break; }
    const gap = names[i].length - names[i + 1].length;
    const first = gap > 2 ? 11 : gap < -2 ? 9 : i % 4 === 0 ? 11 : 9;
    out.push(first, 20 - first);
  }
  return out;
}

// rooms: [{ id, name, n, href, on }]; the first is the attic, which holds the whole shop.
// fold: on a phone only the roof and one line stand above the products, and a tap opens the rooms.
// end: the second house, under the products, for phones only.
export function shopMap(ui, [attic, ...rooms], { fold = false, end = false } = {}) {
  const { t, esc } = ui;
  const wide = roomWidths(rooms.map((r) => r.name));
  const state = (r) => `${r.on ? ' is-on' : ''}" href="${r.href}"${r.on ? ' aria-current="true"' : ''}`;
  const now = rooms.find((r) => r.on);
  const line = fold ? `<button class="map-now" type="button" data-act="rooms" aria-expanded="false"><span class="map-lit">${(now && ART[now.id]) || DOOR}</span><b>${t('shop.cats')}</b>${DOWN}</button>` : '';
  return `<nav class="map f${Math.min(9, Math.ceil(rooms.length / 2))}${fold ? ' can-fold' : ''}${end ? ' map-end' : ''}" aria-label="${t('shop.cats')}">
      <div class="map-roof" aria-hidden="true">${roof}</div>
      <div class="map-body">${line}<a class="nook nook-attic${state(attic)}><b>${esc(attic.name)}</b><i>${attic.n}</i></a>${rooms.map((r, k) => `<a class="nook s${wide[k]}${state(r)}><b>${esc(r.name)}</b><i>${r.n}</i>${ART[r.id] || DOOR}</a>`).join('')}</div>
    </nav>`;
}
