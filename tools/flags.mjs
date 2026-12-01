/* Site switches. One line each, read by tools/citypages.mjs at build time.
 *
 * SHOW_CALCULATOR: the price calculator on the home page and every link to it.
 *   false  the section is hidden (its code stays in place), every "חשבו מחיר"
 *          link becomes the WhatsApp button "שלחו כתובות בוואטסאפ / מחיר תוך 2
 *          דקות", and /#calculator (the Google ad's landing URL) scrolls to the
 *          hero's WhatsApp button.
 *   true   everything back as it was.
 *
 * After changing it:  node tools/citypages.mjs && node tools/csp.mjs
 * then check, commit and push.
 */
export const SHOW_CALCULATOR = false;   // two-week test without the calculator, from 2026-12-01
