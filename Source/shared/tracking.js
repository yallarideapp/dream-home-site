// Google measurement IDs, typed by the owner in the admin (Settings). Empty = off. The admin, the
// server and the storefront all read these rules.
const FORMS = { gaId: /^G-[A-Z0-9]{4,20}$/, adsId: /^AW-\d{5,20}$/, adsOrderLabel: /^[A-Za-z0-9_-]{4,64}$/, adsContactLabel: /^[A-Za-z0-9_-]{4,64}$/ };
export const TRACKING_KEYS = Object.keys(FORMS);
export const trackingValueOk = (key, value) => value === '' || (typeof value === 'string' && FORMS[key].test(value));
// Nothing at all is fine (an older copy of the site); a value that Google would not know is not.
export const trackingOk = (value) => value === undefined || value === null || (typeof value === 'object' && !Array.isArray(value) && TRACKING_KEYS.every((key) => value[key] === undefined || trackingValueOk(key, value[key])));
export const cleanTracking = (value) => Object.fromEntries(TRACKING_KEYS.map((key) => [key, value && trackingValueOk(key, value[key]) ? value[key] : '']));
export const trackingOn = (settings) => Boolean(settings?.tracking?.gaId || settings?.tracking?.adsId);
