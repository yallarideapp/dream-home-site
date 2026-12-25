// The safe headers, shared by the build (static files) and the Worker (pages it writes itself).
// Pages carry no inline scripts or styles, so the policy allows none.
export const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'";
// Once the owner has typed Google IDs, the shop's pages (never the admin) may also reach Google's
// measuring hosts. The list is Google's own, for Analytics and for Ads conversions:
// developers.google.com/tag-platform/security/guides/csp (read 23 Dec 2026). Nothing is asked of them
// before the visitor agrees (site/src/measurement.js).
const TAGS = 'https://www.googletagmanager.com';
const ADS = 'https://www.googleadservices.com';
const REPORTS = `${TAGS} https://*.google-analytics.com https://*.analytics.google.com https://*.g.doubleclick.net https://*.google.com https://www.google.jo ${ADS} https://pagead2.googlesyndication.com`;
export const MEASURED_CSP = CSP
  .replace("script-src 'self'", `script-src 'self' ${TAGS} ${ADS} https://www.google.com`)
  .replace("img-src 'self' data: blob:", `img-src 'self' data: blob: ${REPORTS}`)
  .replace("connect-src 'self'", `connect-src 'self' ${REPORTS} https://ad.doubleclick.net`)
  .replace("; frame-ancestors", `; frame-src ${TAGS} https://td.doubleclick.net; frame-ancestors`);
export const PAGE_HEADERS = {
  'Content-Security-Policy': CSP,
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Strict-Transport-Security': 'max-age=31536000',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};
