// Instrument_Card icons (Requirement 17.6): six abstract shapes on a 24x24 grid.
// Plain silhouettes only; no cultural symbols, faces or ritual imagery.
// TODO(cultural-review): shapes are generic stand-ins, not studied depictions.
import type { PickerId } from './picker';

export const ICON_VIEWBOX = '0 0 24 24';

export const ICONS: Readonly<Record<PickerId, string>> = Object.freeze({
  // Drum: a barrel body with a visible skin ellipse on top.
  drums:
    'M3 8c0-2 4-3.5 9-3.5S21 6 21 8v8c0 2-4 3.5-9 3.5S3 18 3 16zm2 0c0 .9 3 1.8 7 1.8s7-.9 7-1.8-3-1.8-7-1.8S5 7.1 5 8z',
  // Xylophone: three bars of falling length over a low rail.
  xylophone:
    'M3 4h4v13H3zm7 2h4v11h-4zm7 4h4v7h-4zM2 19h20v2H2z',
  // Flute: a slanted tube with three finger holes cut out.
  flute:
    'M2.6 17.4 17.4 2.6l4 4L6.6 21.4zm5.9-1.3a1 1 0 1 0 1.4 1.4 1 1 0 0 0-1.4-1.4zm3.5-3.5a1 1 0 1 0 1.4 1.4 1 1 0 0 0-1.4-1.4zm3.5-3.5a1 1 0 1 0 1.4 1.4 1 1 0 0 0-1.4-1.4z',
  // Adungu: an arched frame with a bowl at the base and a few strings.
  adungu:
    'M4 3c0 7 3 11 7 12v-1.6C8 12.4 6 9 6 3zm1 15h8l-1 3H6zM8 7h1.4v7H8zm3-1h1.4v8H11zm3-1h1.4v9H14z',
  // Akogo: a small box with a row of tines of different length.
  akogo:
    'M3 13h18v7H3zm2-10h2v8H5zm4-2h2v10H9zm4 1h2v9h-2zm4 3h2v6h-2z',
  // Enkwanzi: panpipe, tubes in steps of falling length bound by a bar.
  enkwanzi:
    'M3 3h3v14H3zm4 2h3v12H7zm4 4h3v8h-3zm4 6h3v2h-3zM2 17h17v2H2z',
  // Ensaasi: a round gourd on a short handle.
  ensaasi:
    'M12 7c-3.9 0-7 3-7 6.5S8.100 20 12 20s7-3 7-6.500S15.900 7 12 7zm-1-5h2v4h-2zm-.5 7.500h3v1.500h-3z',
  // Endingidi: a small tube body with a long neck and one string.
  endingidi:
    'M14.5 2h1.5v13.200a3.500 3.500 0 1 1-1.500 0zM6 12h5a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z',
});

/** Hue (degrees) per instrument for the glow on its card. Decorative only. */
export const CARD_HUES: Readonly<Record<PickerId, number>> = Object.freeze({
  drums: 28,
  xylophone: 145,
  flute: 195,
  adungu: 285,
  akogo: 335,
  enkwanzi: 55,
  ensaasi: 175,
  endingidi: 15,
});
