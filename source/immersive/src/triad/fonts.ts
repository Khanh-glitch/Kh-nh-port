import vi from '../assets/fonts/manrope-vietnamese.woff2';
import latinExt from '../assets/fonts/manrope-latin-ext.woff2';
import latin from '../assets/fonts/manrope-latin.woff2';

// Manrope (SIL OFL), self-hosted Latin / Vietnamese subsets, inlined in the build.
const FACES: [string, string][] = [
  [vi, 'U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB'],
  [latinExt, 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF'],
  [latin, 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD'],
];

let pending: Promise<void> | null = null;

export function ensureFonts(): Promise<void> {
  if (pending) return pending;
  pending = (async () => {
    try {
      const faces = FACES.map(([src, range]) => new FontFace('Manrope', `url(${src}) format('woff2')`, {
        weight: '400 800', style: 'normal', unicodeRange: range, display: 'block',
      }));
      await Promise.all(faces.map((f) => f.load()));
      faces.forEach((f) => document.fonts.add(f));
      await Promise.all([
        document.fonts.load('800 40px Manrope', 'Lê Quốc Khánh ẤỞỮ'),
        document.fonts.load('500 20px Manrope', 'Tiếng Việt · —'),
      ]);
    } catch {
      /* fall back to system sans */
    }
  })();
  return pending;
}
