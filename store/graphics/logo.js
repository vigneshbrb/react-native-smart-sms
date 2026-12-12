/**
 * HushMS logo, the single source for the Android icon layers and the store graphics.
 * Mark: a privacy shield holding a stack of two conversation bubbles. All shapes are flat paths on a 108dp canvas,
 * inside the 66dp safe zone, so any launcher mask (circle, squircle, rounded square) keeps the whole mark.
 * `node store/graphics/render.js` rewrites android/app/src/main/res from these.
 */
const SHIELD = 'M54,23L78,32V52C78,68 67,79 54,85C41,79 30,68 30,52V32Z';
// The part of the back bubble that shows: it stops 3 units short of the front one, so the two read as a stack.
const BACK = 'M51,38H66A5,5 0 0 1 71,43V53A5,5 0 0 1 67,57.9V52A9,9 0 0 0 58,43H46A5,5 0 0 1 51,38Z';
const FRONT = 'M43,46H58A6,6 0 0 1 64,52V61A6,6 0 0 1 58,67H49L42,73V67A6,6 0 0 1 37,61V52A6,6 0 0 1 43,46Z';
const LINES = [
  'M44,52.5h14a1.5,1.5 0 0 1 0,3h-14a1.5,1.5 0 0 1 0,-3z',
  'M44,59h8a1.5,1.5 0 0 1 0,3h-8a1.5,1.5 0 0 1 0,-3z',
];

/** Shrinks the mark about the center, so a round launcher mask leaves air around it. */
const SCALE = 0.88;
const scaled = body => `<g transform="translate(54 54) scale(${SCALE}) translate(-54 -54)">${body}</g>`;

/** Light and dark (Android night mode). */
const THEMES = {
  light: {background: '#0E7C6F', shield: '#FFFFFF', back: '#F2A900', front: '#0E7C6F', line: '#FFFFFF'},
  dark: {background: '#0F1C22', shield: '#5FD3BC', back: '#FFC94D', front: '#0F1C22', line: '#EAFBF6'},
};

/** One-color mark with real holes: themed icons and the status bar use only its transparency. */
const MONO = [SHIELD, BACK, FRONT, ...LINES].join('');

const layers = c => [[SHIELD, c.shield], [BACK, c.back], [FRONT, c.front], ...LINES.map(d => [d, c.line])];

function iconSvg(size, {crop = false, mono = false, bg = true, dark = false, color = '#FFFFFF'} = {}) {
  const theme = THEMES[dark ? 'dark' : 'light'];
  const paths = mono
    ? `<path fill="${color}" fill-rule="evenodd" d="${MONO}"/>`
    : layers(theme).map(([d, fill]) => `<path fill="${fill}" d="${d}"/>`).join('');
  return `<svg width="${size}" height="${size}" viewBox="${crop ? '18 18 72 72' : '0 0 108 108'}" xmlns="http://www.w3.org/2000/svg">${
    bg ? `<rect width="108" height="108" fill="${theme.background}"/>` : ''}${scaled(paths)}</svg>`;
}

module.exports = {SCALE, SHIELD, BACK, FRONT, LINES, MONO, THEMES, layers, iconSvg};
