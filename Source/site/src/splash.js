// The opening screen: evening windows come on across the hill, then the store's own logo lights up
// piece by piece (window, house, ring, roof, name), and the light spreads over the page.
// index.html carries this markup, so it shows before any script runs.
import { logoFull } from './icons.js';
import { city } from './city.js';

export const splashHTML = () => `<div id="splash" class="splash" aria-hidden="true">${city()}<div class="splash-logo">${logoFull('is-dim')}${logoFull('is-lit')}</div><i class="splash-light"></i></div>`;
