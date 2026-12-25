// Inline icons (drawn for this site) so nothing is fetched from outside.
const stroke = (d, extra = '') => `<svg class="ic" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"${extra}>${d}</svg>`;
const fill = (d) => `<svg class="ic" viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true" focusable="false">${d}</svg>`;
const ICONS = {
  user: stroke('<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20c.8-3.6 3.7-5.5 7.5-5.5s6.7 1.9 7.5 5.5"/>'),
  bag: stroke('<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>'),
  heart: stroke('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
  search: stroke('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>'),
  menu: stroke('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  close: stroke('<path d="M6 6l12 12M18 6 6 18"/>'),
  phone: stroke('<path d="M6.5 4h3l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16 16 0 0 1 4.5 6.2A2 2 0 0 1 6.5 4z"/>'),
  pin: stroke('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'),
  clock: stroke('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  truck: stroke('<path d="M3 6.5h10.5v9.5H3z"/><path d="M13.5 10h4l3 3v3h-7z"/><circle cx="7.5" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>'),
  arrow: stroke('<path d="M4.5 12h15M13.5 6l6 6-6 6"/>', ' data-flip'),
  chevron: stroke('<path d="m9 6 6 6-6 6"/>', ' data-flip'),
  plus: stroke('<path d="M12 6v12M6 12h12"/>'),
  minus: stroke('<path d="M6 12h12"/>'),
  trash: stroke('<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10 11v5M14 11v5"/>'),
  home: stroke('<path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>'),
  grid: stroke('<rect x="4.5" y="4.5" width="6" height="6" rx="1.5"/><rect x="13.5" y="4.5" width="6" height="6" rx="1.5"/><rect x="4.5" y="13.5" width="6" height="6" rx="1.5"/><rect x="13.5" y="13.5" width="6" height="6" rx="1.5"/>'),
  tag: stroke('<path d="M4 12.5V5h7.5l8.5 8.5-7.5 7.5z"/><circle cx="8.5" cy="9.5" r="1.3"/>'),
  edit: stroke('<path d="M4.5 19.5 5.6 15 15.8 4.8a1.8 1.8 0 0 1 2.5 0l.9.9a1.8 1.8 0 0 1 0 2.5L9 18.4z"/><path d="m14 6.6 3.4 3.4"/>'),
  copy: stroke('<rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M15.5 5.5v-.3A1.7 1.7 0 0 0 13.8 3.5H6.2A1.7 1.7 0 0 0 4.5 5.2v7.6a1.7 1.7 0 0 0 1.7 1.7h.3"/>'),
  eye: stroke('<path d="M2.8 12S6 5.8 12 5.8 21.2 12 21.2 12 18 18.2 12 18.2 2.8 12 2.8 12z"/><circle cx="12" cy="12" r="2.8"/>'),
  eyeOff: stroke('<path d="M4 4l16 16"/><path d="M9.6 6.2A8.3 8.3 0 0 1 12 5.8c6 0 9.2 6.2 9.2 6.2a15 15 0 0 1-2.9 3.6M14.8 17.7a8.4 8.4 0 0 1-2.8.5C6 18.2 2.8 12 2.8 12a15.2 15.2 0 0 1 3.9-4.4"/><path d="M10.1 10.1a2.8 2.8 0 0 0 3.8 3.8"/>'),
  bell: stroke('<path d="M6.5 16.5h11l-1.2-2v-4a4.3 4.3 0 0 0-8.6 0v4zM10.2 19.5a2 2 0 0 0 3.6 0"/>'),
  download: stroke('<path d="M12 4.5v10M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>'),
  settings: stroke('<path d="M5 7h9M18 7h1M5 12h2M11 12h8M5 17h7M16 17h3"/><circle cx="16" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="14" cy="17" r="2"/>'),
  pause: fill('<rect x="6.5" y="5" width="4" height="14" rx="1.3"/><rect x="13.5" y="5" width="4" height="14" rx="1.3"/>'),
  play: fill('<path d="M8 5.6v12.8a1 1 0 0 0 1.5.9l10.6-6.4a1 1 0 0 0 0-1.8L9.5 4.7A1 1 0 0 0 8 5.6z"/>'),
  check: stroke('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  globe: stroke('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.3 3.8 5.2 3.8 8.5s-1.3 6.2-3.8 8.5c-2.5-2.3-3.8-5.2-3.8-8.5s1.3-6.2 3.8-8.5z"/>'),
  send: stroke('<path d="M21 3 3.6 10.1l7.1 3.2 3.2 7.1z"/><path d="m21 3-10.3 10.3"/>'),
  instagram: stroke('<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.6"/><circle cx="16.7" cy="7.3" r=".6" fill="currentColor"/>'),
  snapchat: stroke('<path d="M12 3.6c2.9 0 4.6 2 4.6 4.8v2c.5.3 1.4 0 1.8.3.5.5-.2 1.2-1.3 1.7-.4.2-.4.6-.2 1 .7 1.5 1.8 2.4 3.2 2.8-.3.9-1.4 1.1-2.5 1.3-.2.4-.2.9-.6 1.1-.7.2-1.6-.3-2.6 0-.9.4-1.3 1.3-2.4 1.3s-1.5-.9-2.4-1.3c-1-.3-1.9.2-2.6 0-.4-.2-.4-.7-.6-1.1-1.1-.2-2.2-.4-2.5-1.3 1.4-.4 2.5-1.3 3.2-2.8.2-.4.2-.8-.2-1-1.1-.5-1.8-1.2-1.3-1.7.4-.3 1.3 0 1.8-.3v-2c0-2.8 1.7-4.8 4.6-4.8z"/>'),
  facebook: stroke('<path d="M14 8.5h2.5V5H14a3.5 3.5 0 0 0-3.5 3.5V11H8v3.5h2.5V20H14v-5.5h2.5L17 11h-3V8.9a.4.4 0 0 1 .4-.4z"/>'),
  // WhatsApp's own glyph (from the Simple Icons set, CC0), so people recognise the button at once.
  whatsapp: fill('<path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>'),
};
export const icon = (name) => ICONS[name] || '';

// The store's own logo, redrawn on the outline of the one printed on its photos (22 Dec 2026):
// a wide roof, an open ring, a small house with a lit window, and the name. Ask the store for
// the original file before going live.
const ROOF = 'M78 275L655 56Q663 52 671 56L1247 275L671 93Q663 90 655 93Z';
const RING = 'M634 179A240.5 240.5 0 1 0 634 660A242.6 242.6 0 0 1 634 179ZM447 455A221.1 221.1 0 0 0 887 415A223.1 223.1 0 0 1 447 455Z';
const HOUSE = 'M497 462L647 319Q653 313 659 319L735 390Q742 394 742 386V367H775V428L828 474L661 378Q655 374 649 378Z';
const PANES = 'M624 419h26v24h-26zM661 419h26v24h-26zM624 453h26v24h-26zM661 453h26v24h-26z';
const NAME = 'M44 689H94C140 689 162 712 162 755C162 802 136 826 90 826H44ZM66 704V811H90C121 811 139 792 139 756C139 721 122 704 92 704ZM186 689H234C259 689 272 702 272 723C272 742 262 755 246 761C254 765 259 772 264 781L288 826H263L243 786C236 773 230 769 219 769H207V826H186ZM207 704V755H224C241 755 250 745 250 728C250 712 242 704 226 704ZM307 689H387V703H329V748H378V762H329V811H390V826H307ZM447 689H472L523 826H499L484 786H434L419 826H397ZM459 715L439 772H479ZM543 689H573L611 787L651 689H674V826H653V720L620 813H599L563 720V826H543ZM768 689H790V746H853V689H875V826H853V760H790V826H768ZM966 687C1008 687 1032 714 1032 757C1032 800 1008 829 966 829C924 829 900 800 900 757C900 714 924 687 966 687ZM966 702C938 702 923 723 923 757C923 792 938 814 966 814C994 814 1009 792 1009 757C1009 723 994 702 966 702ZM1057 689H1087L1125 787L1165 689H1188V826H1167V720L1134 813H1113L1077 720V826H1057ZM1222 689H1302V703H1244V748H1293V762H1244V811H1305V826H1222Z';
export const LOGO = { ROOF, RING, HOUSE, PANES, NAME };
const svg = (box, w, h, body, cls = '') => `<svg class="${cls}" viewBox="${box}" width="${w}" height="${h}" fill="currentColor" aria-hidden="true" focusable="false">${body}</svg>`;
// The ring with the house in it: the small mark used beside the name.
export const logoMark = (size = 40) => svg('380 165 524 524', size, size, `<path d="${RING}"/><path d="${HOUSE}"/><path class="lm-panes" d="${PANES}"/>`, 'logo-mark');
export const wordmark = (cls = '') => svg('40 683 1270 150', 127, 15, `<path fill-rule="evenodd" d="${NAME}"/>`, `wordmark ${cls}`);
// The whole logo as the store prints it.
export const logoFull = (cls = '') => svg('40 40 1270 795', 254, 159, `<path class="lf-roof" d="${ROOF}"/><path class="lf-ring" d="${RING}"/><path class="lf-house" d="${HOUSE}"/><path class="lf-panes" d="${PANES}"/><path class="lf-name" fill-rule="evenodd" d="${NAME}"/>`, `logo-full ${cls}`);
export const roofLine = (cls = '') => svg('70 45 1186 236', 1186, 236, `<path d="${ROOF}"/>`, `roof-line ${cls}`);
