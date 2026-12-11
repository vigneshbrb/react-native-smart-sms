/**
 * Smart SMS logo, single source for the store graphics. The Android adaptive-icon vectors in
 * android/app/src/main/res/drawable/ic_launcher_*.xml use the same paths on the same 108dp canvas.
 * Mark: a message bubble holding three "sorted" bars in the Personal / OTP / Transactions
 * category colors, plus a spark for "smart". Everything sits inside the 66dp safe zone.
 */
const BUBBLE = 'M38,37h18a11,11 0 0 1 11,11v10a11,11 0 0 1 -11,11h-8l-9,9v-9h-1a11,11 0 0 1 -11,-11v-10a11,11 0 0 1 11,-11z';
const BARS = [
  ['M37.5,42h20a2.5,2.5 0 0 1 0,5h-20a2.5,2.5 0 0 1 0,-5z', '#2F6FDB'], // Personal blue
  ['M37.5,50.5h14a2.5,2.5 0 0 1 0,5h-14a2.5,2.5 0 0 1 0,-5z', '#1F9D55'], // OTP green
  ['M37.5,59h7a2.5,2.5 0 0 1 0,5h-7a2.5,2.5 0 0 1 0,-5z', '#E39B00'], // Transactions amber
];
const SPARK = 'M73.5,27.5Q74.5,33.5 80.5,34.5Q74.5,35.5 73.5,41.5Q72.5,35.5 66.5,34.5Q72.5,33.5 73.5,27.5z';
const BG_FROM = '#22A55B';
const BG_TO = '#0B7340';

/** Full-bleed square icon. viewBox crops the 108 canvas to the visible 72dp+ area when crop=true. */
function iconSvg(size, {crop = false, mono = false, bg = true} = {}) {
  const vb = crop ? '18 18 72 72' : '0 0 108 108';
  const fg = mono ? '#FFFFFF' : '#FFFFFF';
  return `<svg width="${size}" height="${size}" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${BG_FROM}"/><stop offset="1" stop-color="${BG_TO}"/></linearGradient></defs>
  ${bg ? '<rect x="0" y="0" width="108" height="108" fill="url(#g)"/>' : ''}
  ${mono
    ? `<path fill="${fg}" fill-rule="evenodd" d="${BUBBLE} ${BARS.map(b => b[0]).join(' ')}"/>`
    : `<path fill="${fg}" d="${BUBBLE}"/>${BARS.map(([d, c]) => `<path fill="${c}" d="${d}"/>`).join('')}`}
  <path fill="${fg}" d="${SPARK}"/>
</svg>`;
}

module.exports = {BUBBLE, BARS, SPARK, BG_FROM, BG_TO, iconSvg};
