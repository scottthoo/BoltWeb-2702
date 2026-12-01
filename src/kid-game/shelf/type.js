/*
 * Type for everything drawn on canvas (covers, spines, pages). The same faces
 * as the page's CSS, self-hosted through @fontsource and imported by main.js.
 */
export const SERIF = '"Fraunces Variable", Georgia, serif';
export const SANS = '"Inter Variable", -apple-system, "Helvetica Neue", Arial, sans-serif';

/** Canvas text uses whatever has loaded when it is drawn, so wait for both faces first. */
export function loadFonts(timeout = 4000) {
  if (!document.fonts?.load) return Promise.resolve();
  const faces = [
    `500 100px ${SERIF}`,
    `600 100px ${SERIF}`,
    `500 30px ${SANS}`,
    `600 30px ${SANS}`,
  ].map((font) => document.fonts.load(font));
  const late = new Promise((resolve) => setTimeout(resolve, timeout));
  return Promise.race([Promise.all(faces), late]).catch(() => {});
}
