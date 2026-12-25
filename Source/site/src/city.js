// The hillside of stacked cube houses behind the night scenes. Drawn once from a fixed seed, so it
// is the same on every visit and needs no picture file.
function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

function layer(seed, { width, base, rise, min, max, windows }) {
  const r = rng(seed);
  let body = '';
  const dark = [];
  const lit = [];
  for (let x = -20; x < width + 20;) {
    const w = Math.round(min + r() * (max - min));
    // The hill is higher towards both ends and low in the middle, where the words and the house stand.
    const slope = Math.abs((x + w / 2) / width - 0.5) * 2;
    const h = Math.round(rise * (0.42 + slope * 0.46) + r() * rise * 0.26);
    const top = base - h;
    body += `M${x} ${base}V${top}h${w}V${base}z`;
    if (r() > 0.55) body += `M${x + 6} ${top}v-${8 + Math.round(r() * 8)}h${Math.round(w * 0.34)}v20z`;
    if (r() > 0.7) body += `M${x + w - 14} ${top}v-14h8v14z`;
    if (windows) {
      for (let wy = top + 12; wy < base - 10; wy += 21) {
        for (let wx = x + 8; wx < x + w - 10; wx += 16) {
          const n = r();
          if (n > 0.86) lit.push([wx, wy]); else if (n > 0.42) dark.push([wx, wy]);
        }
      }
    }
    x += w - 1;
  }
  return { body, dark, lit };
}
const pane = ([x, y]) => `M${x} ${y}h6v8h-6z`;

let cache = '';
export function city() {
  if (cache) return cache;
  const far = layer(41, { width: 1600, base: 330, rise: 210, min: 34, max: 78, windows: false });
  const near = layer(97, { width: 1600, base: 330, rise: 150, min: 46, max: 104, windows: true });
  const twinkle = near.lit.filter((_, i) => i % 3 === 0);
  const steady = near.lit.filter((_, i) => i % 3 !== 0);
  cache = `<svg class="city" viewBox="0 0 1600 330" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
    <path class="city-far" d="${far.body}"/><path class="city-near" d="${near.body}"/><path class="city-dark" d="${near.dark.map(pane).join('')}"/><path class="city-lit" d="${steady.map(pane).join('')}"/>
    ${[0, 1, 2, 3].map((g) => `<path class="city-twinkle tw${g + 1}" d="${twinkle.filter((_, i) => i % 4 === g).map(pane).join('')}"/>`).join('')}</svg>`;
  return cache;
}
// The same roofs as a plain edge, where the day part of the page turns into the evening again.
let edge = '';
export function cityEdge() {
  if (!edge) edge = `<svg class="city-edge" viewBox="0 0 1600 120" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false"><path d="${layer(23, { width: 1600, base: 122, rise: 92, min: 40, max: 96, windows: false }).body}"/></svg>`;
  return edge;
}
