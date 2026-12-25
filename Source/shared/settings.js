// Shipped store details. Every value below was read from instagram.com/dream.home.jo on
// 22 Dec 2026 (bio, link sheet, post captions). See Documents/SOURCES.md.
// Not published by the store, so they ship empty: opening hours, map links, delivery fees and
// payment terms. The store lists 0798787348 for orders; which number has WhatsApp is to be confirmed.
export const SETTINGS = {
  phone: '0798787348',
  whatsapp: '962798787348',
  instagram: 'https://www.instagram.com/dream.home.jo/',
  facebook: 'https://www.facebook.com/profile.php?id=61596334064499',
  snapchat: 'https://t.snapchat.com/tm1sbMS3',
  followers: '595K',
  hours: { ar: '', en: '' },
  branches: [
    { id: 'zarqa', ar: 'فرع الزرقاء الجديدة', en: 'New Zarqa branch', addrAr: 'الزرقاء الجديدة، شارع 36', addrEn: 'New Zarqa, 36 Street', phone: '0791915940', map: '' },
    { id: 'madina', ar: 'فرع شارع المدينة المنورة', en: 'Al-Madina Al-Munawara Street branch', addrAr: 'شارع المدينة المنورة', addrEn: 'Al-Madina Al-Munawara Street', phone: '0798421819', map: '' },
  ],
  // Fils. null = the store confirms the fee with the customer.
  delivery: { amman: null, other: null, note: { ar: '', en: '' } },
  heroAuto: false,    // true = the first products stand in the house, whatever was picked
  // Google measurement. Empty = off: nothing from Google loads and no visitor is asked.
  tracking: { gaId: '', adsId: '', adsOrderLabel: '', adsContactLabel: '' },
  concept: true,      // shows the "concept preview" bar and keeps search engines out
  search: false,      // show on Google: works only once the concept bar is off
  ordersOn: true,     // the checkout form; off = WhatsApp buttons only
  announce: { on: false, ar: '', en: '' },
  // The season on the home page: products hang under a beam and light up in turn.
  feature: { on: true, cat: 'ramadan' },
  // The brands shown on the home page (to confirm with the store: which of them are its own). key is the brand as written on the products; product gives the photo.
  brands: [
    { key: 'Dream Kitchen', ar: 'Dream Kitchen', en: 'Dream Kitchen', product: 'dream-kitchen-set-grey' },
    { key: 'Dream Electric', ar: 'Dream Electric', en: 'Dream Electric', product: 'dream-electric-fire-column' },
    { key: 'النشامى', ar: 'النشامى', en: 'Al-Nashama', product: 'nashama-dallah-model-1' },
    { key: 'العنود', ar: 'العنود', en: 'Al-Anoud', product: 'al-anoud-dinner-set-blue' },
  ],
};
