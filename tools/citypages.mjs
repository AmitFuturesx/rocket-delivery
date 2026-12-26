/* Generates one page per city we actually serve.
 *
 * The competitor has 325 of these and they are worth nothing: every one of them
 * ships the same empty HTML with the same title. The whole point of ours is the
 * opposite — each page carries the real quote for real routes out of that town,
 * taken from the same measured table the calculator uses, plus the towns around
 * it that we actually cover. That is content no competitor can copy without
 * having the prices.
 *
 * Pages are written as <slug>/index.html so the URL is /משלוחים-ב<עיר> with no
 * extension, which works with cleanUrls:false.
 *
 *   node tools/citypages.mjs           build
 *   node tools/citypages.mjs --dry     list what it would build, write nothing
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import EXTRA_SERVICES from './services-extra.mjs';
import renderLegalLanding from './legal-landing.mjs';
import renderBusinessLanding from './business-landing.mjs';
import { SHOW_CALCULATOR, SHOW_PRICES } from './flags.mjs';

/* fileURLToPath, not url.pathname — this machine's home directory is Hebrew and
   pathname hands back the percent-encoded form, which fs cannot open. */
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP  = path.join(ROOT, 'assets/js/app.js');
const SITE = 'https://rocket-deliveries.com';
const WA   = '972537232057';
const TEL  = '053-7232057';
const DRY  = process.argv.includes('--dry');

/* ── the calculator switch (tools/flags.mjs). With it off, every price link
      becomes the same WhatsApp button the hero carries, two lines, no dot ── */
const WA_ADDR = `https://wa.me/${WA}?text=` + encodeURIComponent('היי, אני רוצה לשלוח משלוח.\n\nכתובת איסוף:\nכתובת מסירה:\nמה שולחים:\n');
const waAddr = (start) => `https://wa.me/${WA}?text=` + encodeURIComponent(start + '\n\nכתובת איסוף:\nכתובת מסירה:\nמה שולחים:\n');
const waDuo = (href = WA_ADDR) => `<a class="btn btn--primary btn--lg btn--duo" href="${href}" target="_blank" rel="noopener">
        <svg width="20" height="20" aria-hidden="true"><use href="#i-whatsapp"></use></svg><span class="btn__duo"><span>שלחו כתובות בוואטסאפ</span><span class="btn__tail">מחיר תוך 2 דקות</span></span></a>`;
const callDuo = () => `<a class="btn btn--ghost btn--lg btn--duo btn--call" href="tel:+${WA}" aria-label="התקשרו ושליח יוצא אליכם: ${TEL}">
        <svg width="20" height="20" aria-hidden="true"><use href="#i-phone"></use></svg><span class="btn__duo"><span>התקשרו ושליח יוצא אליכם</span><span class="btn__tail"><span class="nowrap" dir="ltr">${TEL}</span></span></span></a>`;
const HDR_WA = `<a class="btn btn--primary hdr-wa" href="${WA_ADDR}" target="_blank" rel="noopener" aria-label="שלחו הודעה בוואטסאפ"><svg width="18" height="18" aria-hidden="true"><use href="#i-whatsapp"></use></svg><span class="hdr-wa__t">שלחו הודעה בוואטסאפ</span></a>`;
/* Hand-written pages (home, 404, privacy) carry both wordings in this list:
   the build swaps one for the other, so the switch works in both directions. */
const CALC_SWAPS = [
  ['<html lang="he" dir="rtl" class="no-js">', '<html lang="he" dir="rtl" class="no-js" data-calc="off">'],
  ['במחשבון שבאתר תקבלו הערכת מחיר מפורטת כולל מע\\"מ תוך פחות מדקה.', 'שלחו לנו בוואטסאפ את כתובת האיסוף וכתובת המסירה ותקבלו מחיר תוך 2 דקות.'],
  ['<p>במחשבון שבאתר תקבלו הערכת מחיר מפורטת כולל מע"מ תוך פחות מדקה, ולאישור סופי אפשר לשלוח לנו את הפרטים בוואטסאפ.</p>', '<p>שלחו לנו בוואטסאפ את כתובת האיסוף וכתובת המסירה, ותקבלו מחיר תוך 2 דקות.</p>'],
  ['בוחרים את הרכב המתאים, והמחשבון כבר מכוון לגודל המשלוח שלכם.</p>', 'בוחרים את הרכב המתאים ושולחים לנו כתובות בוואטסאפ.</p>'],
  ['<a href="#calculator">מחשבון מחיר משלוח</a>', `<a href="${WA_ADDR}" target="_blank" rel="noopener">מחיר בוואטסאפ</a>`],
  ['<a class="btn btn--primary" href="/#calculator">חשבו מחיר משלוח</a>', HDR_WA],
  ['<a class="btn btn--primary" href="index.html#calculator">חשבו מחיר משלוח</a>', HDR_WA.replace('hdr-wa"', 'hdr-wa hdr-wa--p"')],
  /* sentences that send the reader to the calculator, on every page */
  ['מחשבון מחיר באתר נותן הערכת עלות תוך 30 שניות.', 'שלחו כתובות בוואטסאפ וקבלו מחיר תוך 2 דקות.'],
  ['סמנו את התיבה המתאימה במחשבון — נשלח שליח', 'ספרו לנו מראש, ונשלח שליח'],
  ['בחרו במחשבון \\"גדול\\" וספרו לנו במדויק', 'פרטו לנו במדויק'],
  ['בחרו במחשבון "גדול" וספרו לנו במדויק', 'ספרו לנו בפירוט'],
  ['במחשבון שבאתר תקבלו הערכה מדויקת תוך פחות מדקה.', 'בוואטסאפ תקבלו מחיר מדויק תוך 2 דקות.'],
  ['סמנו את התיבה במחשבון ונשלח', 'ספרו לנו בוואטסאפ ונשלח'],
  ['גודל גדול במחשבון מכסה את רוב ההזמנות', 'רכב רגיל מכסה את רוב ההזמנות'],
  ['עד גודל גדול במחשבון מטופל ברכב רגיל.', 'חבילה עד גודל גדול מטופלת ברכב רגיל.'],
  ['סמנו במחשבון תכולה שברירית ונשלח', 'ספרו לנו שהתכולה שברירית ונשלח'],
  ['סמנו תכולה שברירית במחשבון ונשלח', 'ספרו לנו שהתכולה שברירית ונשלח'],
  ['סמנו תכולה שברירית במחשבון — רכב וטיפול מוגן', 'ספרו לנו שהתכולה שברירית ונשלח רכב וטיפול מוגן'],
  ['או שנו את הפרטים במחשבון אם המשלוח שונה.', 'ומשלוח אחר? שלחו לנו את הפרטים בוואטסאפ.'],
  ['המחשבון ייתן לכם זמן נסיעה משוער למסלול המדויק.', 'בוואטסאפ נגיד לכם זמן נסיעה משוער למסלול המדויק.'],
  ['לא. סימון התיבה במחשבון משנה את סוג הרכב והטיפול', 'לא. תכולה שברירית משנה את סוג הרכב והטיפול'],
  ['והמחשבון נותן תשובה לכל צירוף אחר.', 'ולכל צירוף אחר תקבלו מחיר בוואטסאפ תוך 2 דקות.'],
  ['המחשבון נותן מחיר תוך פחות מדקה, ואתם מאשרים בוואטסאפ אם זה מתאים.', 'שולחים אותם בוואטסאפ, מקבלים מחיר תוך 2 דקות ומאשרים אם זה מתאים.'],
  ['המחשבון נותן מספר לפני שאתם מתחייבים למשהו', 'המחיר מגיע אליכם בוואטסאפ לפני שאתם מתחייבים למשהו'],
];
/* every generated page goes through the same swap on its way to disk */
const writePage = (p, html) => fs.writeFileSync(p, calcSwap(html));
/* the same two-way swap for the price switch: the home page's own price range in its Google data */
const PRICE_SWAPS = [
  ['"priceRange": "₪110-₪450",', '"priceRange": "₪₪",'],
];
const calcSwap = (html) => {
  const nl = html.includes('\r\n') ? '\r\n' : '\n';
  const swap = (pairs, show) => {
    for (const [on, off] of pairs) {
      const [from, to] = show ? [off, on] : [on, off];
      html = html.split(from.split('\n').join(nl)).join(to.split('\n').join(nl));
    }
  };
  swap(CALC_SWAPS, SHOW_CALCULATOR);
  swap(PRICE_SWAPS, SHOW_PRICES);
  return html;
};

/* ── pull the live data out of app.js so the pages can never drift from the
      calculator: one source of truth, read at build time ─────────────────── */
const src = fs.readFileSync(APP, 'utf8');

const grab = (re, what) => {
  const m = src.match(re);
  if (!m) { console.error('לא נמצא ב-app.js: ' + what); process.exit(1); }
  return m[1];
};

const CITIES = [...grab(/var CITIES = \[([\s\S]*?)\n {2}\];/, 'CITIES')
  .matchAll(/\['([^']+)',\s*([\d.]+),\s*([\d.]+)/g)]
  .map((m, i) => ({ i, name: m[1], lat: +m[2], lon: +m[3] }));

const DIST_N = +grab(/var DIST_N = (\d+);/, 'DIST_N');
const DIST = grab(/var DIST =\n([\s\S]*?);\n/, 'DIST')
  .split('\n').filter(l => /^\s+'/.test(l))
  .map(l => l.match(/'([^']*)'/)[1]).join('');

const ALUF = (() => {
  const blk = grab(/var ALUF_NET = \{([\s\S]*?)\n {2}\};/, 'ALUF_NET');
  const origin = blk.match(/'([^']+)':/)[1];
  const flat = blk.split('\n')
    .filter(l => /^\s+'/.test(l) && !/':\s*$/.test(l))
    .map(l => l.match(/'([^']*)'/)[1]).join('');
  const out = {};
  for (const p of flat.split(',')) {
    const [city, net] = p.split(':');
    if (!city || !net) continue;
    out[origin + '|' + city] = +net;
    out[city + '|' + origin] = +net;
  }
  return out;
})();

/* Routes the client prices himself, read from the same ROUTE_OVERRIDE block the
   calculator uses so a page can never quote a figure the calculator would not —
   which is the whole reason this generator reads app.js rather than holding its
   own copy of the numbers. Keyed by size, because an override may apply to one
   size and leave the rest on the matched price. */
const OVERRIDE = (() => {
  const out = {};
  const m = src.match(/var ROUTE_PRICES = \[([\s\S]*?)\n {2}\];/);
  if (!m) { console.error('לא נמצא ROUTE_PRICES ב-app.js'); process.exit(1); }
  /* strip comments first — a Hebrew note between blocks would otherwise be
     swept into the from/to lists by the bracket match below */
  const body = m[1].replace(/\/\*[\s\S]*?\*\//g, '');
  for (const blk of body.matchAll(/\{([\s\S]*?)\}/g)) {
    const b = blk[1];
    const list = key => {
      const g = b.match(new RegExp(key + ":\\s*\\[([^\\]]*)\\]"));
      return g ? [...g[1].matchAll(/'([^']+)'/g)].map(x => x[1]) : [];
    };
    const sizes = {};
    for (const s of ['small', 'medium', 'large']) {
      const g = b.match(new RegExp("\\b" + s + ":\\s*(\\d+(?:\\.\\d+)?)"));
      if (g) sizes[s] = +g[1];
    }
    for (const f of list('from')) for (const t of list('to')) {
      if (f === t) continue;
      out[f + '|' + t] = sizes;
      out[t + '|' + f] = sizes;
    }
  }
  return out;
})();

const PRICING = { perKm: 4, minCharge: 120, inCityKm: 12, vat: 0.18,
                  size: { small: 1, medium: 1.1, large: 1.21 } };

const byName = Object.fromEntries(CITIES.map(c => [c.name, c]));

function roadKm(a, b) {
  let i = byName[a]?.i, j = byName[b]?.i;
  if (i == null || j == null || i === j) return 0;
  if (i > j) { const t = i; i = j; j = t; }
  const k = i * DIST_N - i * (i + 1) / 2 + (j - i - 1);
  return parseInt(DIST.substr(k * 2, 2), 36);
}

/* the calculator's own precedence: a measured competitor price beats the model */
function quote(a, b, size = 'small') {
  const own = (OVERRIDE[a + '|' + b] || {})[size];
  if (typeof own === 'number') {
    return { net: Math.round(own), gross: Math.round(own * (1 + PRICING.vat)),
             km: roadKm(a, b), measured: true };
  }
  const measured = ALUF[a + '|' + b];
  const f = PRICING.size[size];
  if (typeof measured === 'number') {
    const net = measured * f;
    return { net: Math.round(net), gross: Math.round(net * (1 + PRICING.vat)),
             km: roadKm(a, b), measured: true };
  }
  const km = roadKm(a, b);
  const raw = km * PRICING.perKm;
  const net = (km <= PRICING.inCityKm || raw < PRICING.minCharge ? PRICING.minCharge : raw) * f;
  return { net: Math.round(net), gross: Math.round(net * (1 + PRICING.vat)), km, measured: false };
}

/* ── regions, so 78 pages do not read as 78 copies ───────────────────────── */
const REGIONS = {
  dan:       { label: 'גוש דן',        hub: 'תל אביב' },
  sharon:    { label: 'השרון',          hub: 'נתניה' },
  shfela:    { label: 'השפלה',          hub: 'ראשון לציון' },
  jerusalem: { label: 'ירושלים והסביבה', hub: 'ירושלים' },
  south:     { label: 'הדרום',          hub: 'באר שבע' },
  north:     { label: 'הצפון',          hub: 'חיפה' },
};

function regionOf(c) {
  const { lat, lon } = c;
  if (lat >= 32.60) return 'north';
  if (lat <= 31.30) return 'south';
  if (lon >= 34.95 && lat >= 31.60 && lat <= 32.00) return 'jerusalem';
  if (lat >= 32.20) return 'sharon';
  if (lat >= 31.95) return 'dan';
  return 'shfela';
}

/* towns within 15 km — the "we also collect from" list, computed not invented */
function neighbours(name, max = 8) {
  return CITIES
    .filter(c => c.name !== name)
    .map(c => ({ name: c.name, km: roadKm(name, c.name) }))
    .filter(c => c.km > 0 && c.km <= 15)
    .sort((a, b) => a.km - b.km)
    .slice(0, max);
}

/* the destinations worth showing a price for, from this town */
function routesFrom(name) {
  const targets = ['תל אביב', 'ירושלים', 'חיפה', 'באר שבע', 'נתניה', 'פתח תקווה',
                   'ראשון לציון', 'אשדוד', 'רחובות', 'מודיעין'];
  return targets
    .filter(t => t !== name && byName[t])
    .map(t => ({ to: t, ...quote(name, t) }))
    .filter(r => r.km > 0)
    .sort((a, b) => a.km - b.km)
    .slice(0, 6);
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = name => 'משלוחים-ב' + name.replace(/\s+/g, '-').replace(/["']/g, '');
const nis = n => n.toLocaleString('he-IL') + ' ₪';

/* ── the areas mega-menu ──────────────────────────────────────────────────
   The competitor's header carries the same idea and gets nothing for it: their
   menu is built in JavaScript, so a crawler fetching the page sees none of it.
   Ours is plain markup inside <details>, which means it works with no script,
   opens with the keyboard, and — the point — is a real link on every page.

   Curated rather than all 150: past roughly a hundred links on a page each one
   carries less, so this is the towns worth spending that on, with the hub
   catching the rest. */
let BUILT = new Set();

const MENU_CITIES = {
  dan:       ['תל אביב', 'רמת גן', 'גבעתיים', 'בני ברק', 'פתח תקווה', 'גבעת שמואל',
              'קריית אונו', 'אור יהודה', 'יהוד', 'גני תקווה', 'ראש העין', 'אלעד'],
  sharon:    ['נתניה', 'הרצליה', 'רעננה', 'כפר סבא', 'הוד השרון', 'רמת השרון',
              'כפר יונה', 'תל מונד', 'קדימה', 'אבן יהודה'],
  shfela:    ['ראשון לציון', 'חולון', 'בת ים', 'רחובות', 'נס ציונה', 'רמלה', 'לוד',
              'באר יעקב', 'יבנה', 'גדרה', 'מודיעין', 'שוהם', 'אשדוד', 'אשקלון'],
  jerusalem: ['ירושלים', 'בית שמש', 'מבשרת ציון', 'מעלה אדומים', 'גבעת זאב'],
  south:     ['באר שבע', 'קריית גת', 'אילת', 'דימונה', 'נתיבות', 'שדרות'],
  north:     ['חיפה', 'חדרה', 'קריית אתא', 'נהריה', 'עכו', 'טבריה', 'צפת',
              'כרמיאל', 'עפולה', 'נצרת', 'זכרון יעקב'],
};

const SERVICE_LABEL = {
  "מסירה-משפטית": "מסירה משפטית",
  "משלוחים-דחופים": "משלוחים דחופים",
  "שליח-עד-הבית": "שליח עד הבית",
  "משלוחים-לעסקים": "שליחויות לעסקים",
  "משלוח-מדלת-לדלת": "מדלת לדלת",
  "משלוחים-תוך-24-שעות": "תוך 24 שעות",
  "משלוחים-בין-עירוניים": "בין־עירוני",
  "משלוח-חד-פעמי": "משלוח חד פעמי",
  "משלוחים-לאנשים-פרטיים": "לאנשים פרטיים",
  "משלוחים-לעורכי-דין": "לעורכי דין",
  "משלוחים-לרואי-חשבון": "לרואי חשבון",
  "משלוחים-לבתי-דפוס": "לבתי דפוס",
  "משלוחים-למרפאות": "למרפאות וקליניקות",
  "משלוחים-לחנויות": "לחנויות וקמעונאות",
  "משלוחים-לעסקי-מזון": "לעסקי מזון",
  "משלוחים-לבתי-מרקחת": "לבתי מרקחת",
  "משלוחים-למגזר-החרדי": "למגזר החרדי",
  "משלוח-מסמכים": "מסמכים וחוזים",
  "משלוח-פרחים": "זרי פרחים",
  "משלוח-יין-ואלכוהול": "יין ואלכוהול",
  "משלוחים-בקירור": "בקירור",
  "משלוחי-ציוד-רפואי": "ציוד רפואי",
  "משלוח-חלקי-חילוף": "חלקי חילוף",
  "משלוח-מתנות": "מתנות ומארזים",
  "שליח-קונה-ומביא": "שליח קונה ומביא",
  "איסוף-מהחנות": "איסוף מהחנות",
  "פתק-לכותל": "פתק לכותל"
};

const SERVICE_MENU = [
  {
    "label": "שירותי משלוח",
    "items": [
      "מסירה-משפטית",
      "משלוחים-דחופים",
      "משלוחים-תוך-24-שעות",
      "משלוחים-בין-עירוניים",
      "משלוח-מדלת-לדלת",
      "שליח-עד-הבית",
      "משלוח-חד-פעמי"
    ]
  },
  {
    "label": "לפי תחום",
    "items": [
      "משלוחים-לעסקים",
      "משלוחים-לעורכי-דין",
      "משלוחים-לרואי-חשבון",
      "משלוחים-לבתי-דפוס",
      "משלוחים-למרפאות",
      "משלוחים-לחנויות",
      "משלוחים-לעסקי-מזון"
    ]
  },
  {
    "label": "לפי סוג תכולה",
    "items": [
      "משלוח-מסמכים",
      "משלוח-פרחים",
      "משלוח-יין-ואלכוהול",
      "משלוחים-בקירור",
      "משלוחי-ציוד-רפואי",
      "משלוח-חלקי-חילוף",
      "משלוח-מתנות"
    ]
  },
  {
    "label": "שירותים מיוחדים",
    "items": [
      "שליח-קונה-ומביא",
      "איסוף-מהחנות",
      "משלוחים-לבתי-מרקחת",
      "משלוחים-למגזר-החרדי",
      "משלוחים-לאנשים-פרטיים",
      "פתק-לכותל"
    ]
  }
];

function servicesMenu() {
  const NL = String.fromCharCode(10);
  /* Menu labels are their own thing. Printing each page's h1 here put
     "שליחויות לעסקים עם חשבונית אחת" in a 130px column, where it wrapped over
     the item beside it. A headline is not a menu item. */
  const name = s => SERVICE_LABEL[s] || s;
  const cols = SERVICE_MENU.map(g => `          <div class="mega__col">
            <p class="mega__region">${esc(g.label)}</p>
            <ul>
${g.items.map(i => `              <li><a href="/${i}">${esc(name(i))}</a></li>`).join(NL)}
            </ul>
          </div>`).join(NL);
  return `<details class="mega mega--svc">
        <summary aria-label="שירותים — פתיחת רשימת השירותים">שירותים</summary>
        <div class="mega__panel mega__panel--svc">
          <div class="mega__grid">
${cols}
          </div>
          ${SHOW_CALCULATOR ? '<a class="mega__all" href="/#calculator">חשבו מחיר לכל שירות ←</a>' : `<a class="mega__all" href="${WA_ADDR}" target="_blank" rel="noopener">מחיר תוך 2 דקות בוואטסאפ ←</a>`}
        </div>
      </details>`;
}

function megaMenu(built) {
  const order = ['dan', 'sharon', 'shfela', 'jerusalem', 'south', 'north'];
  const cols = order.map(k => {
    const list = MENU_CITIES[k].filter(c => built.has(c));
    if (!list.length) return '';
    return `          <div class="mega__col">
            <p class="mega__region">${esc(REGIONS[k].label)}</p>
            <ul>
${list.map(c => `              <li><a href="/${slug(c)}">${esc(c)}</a></li>`).join('\n')}
            </ul>
          </div>`;
  }).filter(Boolean).join('\n');

  return `<details class="mega">
        <summary aria-label="אזורי שירות — פתיחת רשימת יישובים">אזורי שירות</summary>
        <div class="mega__panel">
          <div class="mega__grid">
${cols}
          </div>
          <a class="mega__all" href="/אזורי-שירות">כל ${built.size} אזורי השירות ←</a>
        </div>
      </details>`;
}

/* ── the footer link block ────────────────────────────────────────────────
   The competitor's footer carries 566 links and earns nothing from a single
   one of them: it is assembled in JavaScript, so a crawler fetching the page
   never sees it. Copying that scale would be copying something that does not
   work — and past roughly a hundred links on a page each one carries less
   weight anyway, so 566 scattered links pass less than ninety aimed ones.

   What was actually wrong on our side was the opposite problem: the generated
   pages shipped a footer with ONE link in it. 176 pages with no way out. That
   is what this fixes. */
function footerLinks() {
  const col = (label, rows) => `        <div class="fnav__col">
          <h3>${esc(label)}</h3>
          <ul>
${rows.map(([href, text]) => `            <li><a href="${href}">${esc(text)}</a></li>`).join('\n')}
          </ul>
        </div>`;

  const svc = k => SERVICE_MENU.find(g => g.label === k).items
    .map(i => ['/' + i, SERVICE_LABEL[i] || i]);

  const cities = ['תל אביב', 'ירושלים', 'חיפה', 'ראשון לציון', 'פתח תקווה', 'אשדוד',
                  'נתניה', 'באר שבע', 'רמת גן', 'בני ברק', 'חולון', 'רחובות']
    .filter(c => BUILT.has(c)).map(c => ['/' + slug(c), 'שליחויות ב' + c]);

  /* the routes people search for, priced — the pages worth surfacing */
  const routes = [['תל אביב', 'ירושלים'], ['תל אביב', 'חיפה'], ['תל אביב', 'באר שבע'],
                  ['תל אביב', 'אילת'], ['ירושלים', 'תל אביב'], ['חיפה', 'תל אביב'],
                  ['ראשון לציון', 'ירושלים'], ['פתח תקווה', 'חיפה'],
                  ['נתניה', 'ירושלים'], ['אשדוד', 'תל אביב']]
    .map(([a, b]) => {
      const hit = routePairsRef.find(([x, y]) =>
        (x === a && y === b) || (x === b && y === a));
      return hit ? ['/' + routeSlug(hit[0], hit[1]), `מ${hit[0]} ל${hit[1]}`] : null;
    }).filter(Boolean);

  const legal = LEGAL_BUILT.slice(0, 10).map(c => ['/' + legalSlug(c), 'מסירה משפטית ב' + c]);

  return `<nav class="fnav" aria-label="מפת האתר">
      <div class="fnav__grid">
${col('שירותי משלוח', svc('שירותי משלוח'))}
${col('לפי תחום', svc('לפי תחום'))}
${col('לפי סוג תכולה', svc('לפי סוג תכולה'))}
${col('שירותים מיוחדים', svc('שירותים מיוחדים'))}
${col('ערים מובילות', cities)}
${routes.length ? col('מסלולים מבוקשים', routes) : ''}
${legal.length ? col('מסירה משפטית לפי עיר', legal) : ''}
      </div>
      <a class="fnav__all" href="/אזורי-שירות">כל ${BUILT.size} אזורי השירות ←</a>
    </nav>`;
}

/* filled in by the build so footerLinks can name real route pages */
let routePairsRef = [];

/* ── shared page shell ───────────────────────────────────────────────────
   Head, icon defs, header and footer live here once. Both the city pages
   and the service-area hub render through it, so a change to the header
   cannot land on one and miss the other. */
function shell({ title, desc, url, ver, schema, body, icons = '', headerCta = null, bodyClass = '' }) {
  return `<!DOCTYPE html>
<html lang="he" dir="rtl" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="theme-color" content="#0B1023">
<meta property="og:type" content="website">
<meta property="og:locale" content="he_IL">
<meta property="og:site_name" content="רוקט משלוחים">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/assets/images/brand/og-cover.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="/assets/css/style.css?v=${ver}">
<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=AW-18291568679"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'AW-18291568679');
</script>
<script src="/assets/js/track.js?v=${ver}" defer></script>
<script>document.documentElement.className='js';</script>
<script type="application/ld+json">
${JSON.stringify(schema, null, 2)}
</script>
</head>
<body${bodyClass ? ` class="${bodyClass}"` : ''}>

<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
  <symbol id="i-rocket" viewBox="0 0 40 40"><g transform="rotate(-45 20 20)">
    <path d="M20 3.6c4.4 4.9 6.5 10.9 6.5 17.1 0 3.4-.7 6.7-2 9.7h-9c-1.3-3-2-6.3-2-9.7 0-6.2 2.1-12.2 6.5-17.1Z" fill="currentColor"/>
    <circle cx="20" cy="14.6" r="3" fill="#F04800"/>
    <path d="M13.6 20.8 8.2 27v5.4l5.4-3.3Zm12.8 0 5.4 6.2v5.4l-5.4-3.3Z" fill="#F04800"/>
    <path d="M17.2 31.6h5.6L20 37.4Z" fill="#F04800"/></g></symbol>
  <symbol id="i-phone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M7.6 3.5H4.9A1.9 1.9 0 0 0 3 5.4C3 14.6 9.4 21 18.6 21a1.9 1.9 0 0 0 1.9-1.9v-2.7l-4.4-1.8-1.9 2.3a13.7 13.7 0 0 1-5.1-5.1l2.3-1.9L7.6 3.5Z"/></symbol>
  <symbol id="i-user" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.2" r="3.7"/><path d="M4.6 20.2c.9-3.6 3.9-5.7 7.4-5.7s6.5 2.1 7.4 5.7"/></symbol>
  <symbol id="i-whatsapp" viewBox="0 0 24 24"><path fill="currentColor" d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.47-2.4-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.44-.53.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.87 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.62.71.23 1.36.2 1.87.12.57-.09 1.75-.72 2-1.41.25-.7.25-1.29.18-1.41-.08-.13-.28-.2-.57-.35M12.05 21.8a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.89 9.89-9.89 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.89 6.99c0 5.45-4.43 9.89-9.89 9.89m8.42-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.9c0 2.09.55 4.14 1.59 5.94L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.69 1.45c6.55 0 11.89-5.34 11.89-11.9 0-3.17-1.24-6.16-3.48-8.4Z"/></symbol>
${icons ? '\n  ' + icons : ''}
</defs></svg>

<header class="header is-stuck" id="site-header">
  <div class="container container--wide">
    <div class="header__bar">
      <a class="logo" href="/" aria-label="רוקט משלוחים — לדף הבית">
        <svg class="logo__mark" viewBox="0 0 40 40" aria-hidden="true"><use href="#i-rocket"></use></svg>
        <span class="logo__type"><b>ROCKET</b><span>DELIVERY</span></span>
      </a>
      <nav class="nav" aria-label="ניווט ראשי">
        <a href="/">ראשי</a>
        ${servicesMenu()}
        <a href="/legal"${url === SITE + '/legal' ? ' class="is-active" aria-current="page"' : ''}>מסירה משפטית</a>
        <a href="/business"${url === SITE + '/business' ? ' class="is-active" aria-current="page"' : ''}>חשבון עסקי</a>
        ${megaMenu(BUILT)}
      </nav>

      <div class="header__actions">
        <a class="icon-btn hdr-login" href="/account/login" rel="nofollow" aria-label="כניסת לקוחות עסקיים"><svg width="20" height="20" aria-hidden="true"><use href="#i-user"></use></svg><span class="hdr-login__t">כניסת לקוחות</span></a>
        ${headerCta
          ? `<a class="btn btn--primary" href="${headerCta.href}"${headerCta.wa ? ' target="_blank" rel="noopener"' : ''}>${esc(headerCta.label)}</a>`
          : SHOW_CALCULATOR ? '<a class="btn btn--primary" href="/#calculator">חשבו מחיר משלוח</a>' : HDR_WA}
        <a class="icon-btn" href="tel:+${WA}" aria-label="התקשרו אלינו: ${TEL}">
          <svg width="21" height="21" aria-hidden="true"><use href="#i-phone"></use></svg>
        </a>
      </div>
    </div>
  </div>
</header>
${body}

<footer class="footer">
  <div class="container">
    ${footerLinks()}

    <div class="footer__bottom">
      <span>© <span id="year">2026</span> רוקט משלוחים. כל הזכויות שמורות.</span>
      <span>נבנה ע"י <a href="https://amitzur.digital" target="_blank" rel="noopener">Amitzur Digital</a></span>
    </div>
  </div>
</footer>

<script>document.getElementById('year').textContent=new Date().getFullYear();</script>
</body>
</html>
`;
}

/* ── the page ─────────────────────────────────────────────────────────────── */
function render(city, ver) {
  const reg = REGIONS[regionOf(city)];
  const nb = neighbours(city.name);
  const routes = routesFrom(city.name);
  const cheapest = routes.length ? Math.min(...routes.map(r => r.gross)) : 142;
  const url = SITE + '/' + slug(city.name);

  const title = `משלוחים ב${city.name} — מהיום להיום | רוקט משלוחים`;
  const desc = SHOW_PRICES
    ? `שירות שליחויות ב${city.name} ובכל ${reg.label}. איסוף באותו יום, מסירה מתועדת, מחיר ידוע מראש מ־${nis(cheapest)} כולל מע"מ. מסירה משפטית ומשלוחים לעסקים.`
    : `שירות שליחויות ב${city.name} ובכל ${reg.label}. איסוף באותו יום, מסירה מתועדת, מחיר בוואטסאפ תוך 2 דקות. מסירה משפטית ומשלוחים לעסקים.`;

  const routeRows = routes.map(r => `
        <tr>
          <td>${esc(city.name)} ← ${esc(r.to)}</td>
          <td class="num">${r.km} ק״מ</td>${SHOW_PRICES ? `
          <td class="num">${nis(r.net)}</td>
          <td class="num strong">${nis(r.gross)}</td>` : ''}
        </tr>`).join('');

  const nbList = nb.length
    ? `<p class="city-nb">אנחנו אוספים גם מ${nb.map(n => esc(n.name)).join('، ')} — כל היישובים האלה נמצאים בטווח של ${Math.max(...nb.map(n => n.km))} ק״מ מ${esc(city.name)} ומשויכים לאותו שליח.</p>`
    : '';

  const faq = [
    { q: `כמה עולה משלוח מ${city.name}?`,
      a: SHOW_PRICES
        ? `משלוח קטן מ${city.name} מתחיל ב־${nis(cheapest)} כולל מע"מ. המחיר נקבע לפי מרחק הנסיעה בפועל וגודל החבילה — במחשבון שבאתר תקבלו הערכה מדויקת תוך פחות מדקה.`
        : `המחיר נקבע לפי מרחק הנסיעה וגודל החבילה. שלחו לנו בוואטסאפ את כתובת האיסוף וכתובת המסירה, ותקבלו מחיר מדויק תוך 2 דקות.` },
    { q: `תוך כמה זמן אוספים חבילה ב${city.name}?`,
      a: `בשירות מהיום להיום אנחנו יוצאים לאיסוף ב${city.name} בסמוך לאישור ההזמנה, בהתאם לזמינות השליחים ב${reg.label}. אחרי האישור בוואטסאפ נעדכן אתכם בזמן האיסוף המשוער.` },
    { q: `אתם מבצעים מסירה משפטית ב${city.name}?`,
      a: `כן. מסירת כתבי בי־דין ב${city.name} כוללת עד שלוש הגעות בימים ובשעות שונות, תיעוד מלא של כל הגעה, ואישור מסירה חתום. מסירה משפטית מתומחרת לגופו של תיק — דברו איתנו.` },
  ];

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Service',
        '@id': url + '#service',
        name: `משלוחים ושליחויות ב${city.name}`,
        serviceType: 'שירותי שליחויות',
        provider: { '@id': SITE + '/#business' },
        areaServed: { '@type': 'City', name: city.name,
                      geo: { '@type': 'GeoCoordinates', latitude: city.lat, longitude: city.lon } },
        url,
        ...(SHOW_PRICES ? { offers: { '@type': 'Offer', priceCurrency: 'ILS', price: String(cheapest),
                  availability: 'https://schema.org/InStock' } } : {}) },
      { '@type': 'FAQPage',
        '@id': url + '#faq',
        mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
      { '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'ראשי', item: SITE + '/' },
          { '@type': 'ListItem', position: 2, name: 'אזורי שירות', item: SITE + '/אזורי-שירות' },
          { '@type': 'ListItem', position: 3, name: `משלוחים ב${city.name}`, item: url },
        ] },
    ],
  };

  return shell({ title, desc, url, ver, schema, body: `
<main class="city">
  <div class="container">

    <nav class="crumbs" aria-label="מיקום בתוך האתר">
      <a href="/">ראשי</a><span aria-hidden="true">›</span>
      <a href="/אזורי-שירות">אזורי שירות</a><span aria-hidden="true">›</span>
      <span aria-current="page">${esc(city.name)}</span>
    </nav>

    <h1 class="city__h1">משלוחים ב${esc(city.name)}<br><em>מהיום להיום.</em></h1>

    <p class="city__lead">
      רוקט משלוחים מפעילה שליחים ב${esc(city.name)} ובכל ${esc(reg.label)}. איסוף מהעסק
      או מהבית, נסיעה ישירה בלי תחנות ביניים, ומסירה עם אישור — עם מחיר שאתם יודעים
      מראש ולא אחרי המשלוח.${SHOW_PRICES ? ` משלוח קטן מ${esc(city.name)} מתחיל ב־<strong>${nis(cheapest)}</strong>
      כולל מע״מ.` : ' שולחים כתובות בוואטסאפ ומקבלים מחיר תוך 2 דקות.'}
    </p>

    <div class="city__cta">
      ${SHOW_CALCULATOR ? `<a class="btn btn--primary btn--lg" href="/#calculator">חשבו מחיר מ${esc(city.name)}</a>
      <a class="btn btn--wa btn--lg" href="https://wa.me/${WA}?text=${encodeURIComponent('היי, אני צריך משלוח מ' + city.name)}" target="_blank" rel="noopener">
        <svg width="20" height="20" aria-hidden="true"><use href="#i-whatsapp"></use></svg>דברו איתנו בוואטסאפ</a>` : `${waDuo(waAddr('היי, אני צריך משלוח מ' + city.name + '.'))}
      ${callDuo()}`}
    </div>

    <section class="city__block" aria-labelledby="prices-${esc(slug(city.name))}">
      <h2 id="prices-${esc(slug(city.name))}">${SHOW_PRICES ? `מחירי משלוח מ${esc(city.name)}` : `משלוחים מ${esc(city.name)} ליעדים נפוצים`}</h2>
      <p class="city__sub">${SHOW_PRICES ? 'חבילה קטנה, מהיום להיום. מחירי בינוני וגדול גבוהים ב־10% וב־21% בהתאמה.' : 'נסיעה ישירה מהאיסוף ועד הדלת, בלי תחנות ביניים.'}</p>
      <div class="city__scroll">
        <table class="city__table">
          <thead>
            <tr><th>מסלול</th><th>מרחק</th>${SHOW_PRICES ? '<th>לפני מע״מ</th><th>כולל מע״מ</th>' : ''}</tr>
          </thead>
          <tbody>${routeRows}
          </tbody>
        </table>
      </div>
      <p class="city__note">${SHOW_PRICES ? `
        המחירים מחושבים לפי מרחק הנסיעה בפועל. שעות לילה, סופי שבוע, המתנה בכתובת
        או טיפול חריג עשויים לשנות אותם — לאישור סופי דברו איתנו.
      ` : `
        המחיר לכל מסלול נקבע לפי המרחק וגודל החבילה. שלחו לנו את הכתובות בוואטסאפ
        ותקבלו מחיר מדויק תוך 2 דקות.
      `}</p>
    </section>

    <section class="city__block">
      <h2>מה אנחנו עושים ב${esc(city.name)}</h2>
      <div class="city__grid">
        <article><h3>מהיום להיום</h3><p>איסוף ומסירה באותו יום עסקים ב${esc(city.name)} ובכל הארץ. השירות המבוקש ביותר, ומה שרוב הלקוחות מזמינים.</p></article>
        <article><h3>מהיום למחר</h3><p>איסוף היום, מסירה ביום העסקים הבא — <strong>באותו מחיר בדיוק</strong> כמו מהיום להיום. בלי תוספת על דחיפות.</p></article>
        <article><h3>מסירה משפטית</h3><p>מסירת כתבי בי־דין ב${esc(city.name)} עם עד שלוש הגעות, תיעוד כל ניסיון ואישור מסירה חתום. מתומחרת לגופו של תיק.${
          LEGAL_CITIES.includes(city.name)
            ? ` <a href="/${legalSlug(city.name)}">מסירה משפטית ב${esc(city.name)} ←</a>`
            : ''}</p></article>
        <article><h3>משלוחים לעסקים</h3><p>איסוף קבוע מחנות, מחסן או משרד ב${esc(city.name)}. חשבונית מרוכזת, שליח מוכר ומחיר סגור מראש.</p></article>
      </div>
    </section>

    ${nbList ? `<section class="city__block"><h2>יישובים נוספים באזור</h2>${nbList}</section>` : ''}

    <section class="city__block">
      <h2>שאלות נפוצות — ${esc(city.name)}</h2>
      ${faq.map(f => `<details class="fq">
        <summary>${esc(f.q)}</summary>
        <div class="faq__answer"><p>${esc(f.a)}</p></div>
      </details>`).join('\n      ')}
    </section>

    <section class="city__end">
      <h2>צריכים משלוח מ${esc(city.name)} עכשיו?</h2>
      ${SHOW_CALCULATOR ? `<p>מחשבון המחיר באתר ייתן לכם הערכה תוך פחות מדקה, בלי להשאיר פרטים ובלי התחייבות.</p>
      <div class="city__cta">
        <a class="btn btn--primary btn--lg" href="/#calculator">למחשבון המחיר</a>
        <a class="btn btn--ghost btn--lg" href="tel:+${WA}">
          <svg width="18" height="18" aria-hidden="true"><use href="#i-phone"></use></svg>${TEL}</a>
      </div>` : `<p>שלחו לנו כתובת איסוף וכתובת מסירה בוואטסאפ, ותקבלו מחיר תוך 2 דקות, בלי התחייבות.</p>
      <div class="city__cta">
        ${waDuo(waAddr('היי, אני צריך משלוח מ' + city.name + '.'))}
        ${callDuo()}
      </div>`}
    </section>

  </div>
</main>
` });
}

/* ── legal-delivery pages ─────────────────────────────────────────────────
   The client's highest-margin work, and the competitor's biggest bet: 67 pages
   under /legal-service plus 36 under /lawyer-couriers. Nobody spends 103 pages
   on a category that does not pay.

   These carry no price on purpose — he quotes process serving per case, so the
   page collects the details and hands them to a person, exactly like the
   calculator does.

   Only the towns where a person plausibly searches this. A kibbutz in the Negev
   does not need a process-serving page, and building one would be the thin
   filler this whole approach is meant to avoid. */
const LEGAL_CITIES = [
  'תל אביב', 'ירושלים', 'חיפה', 'ראשון לציון', 'פתח תקווה', 'אשדוד', 'נתניה',
  'באר שבע', 'בני ברק', 'חולון', 'רמת גן', 'אשקלון', 'רחובות', 'בת ים',
  'בית שמש', 'כפר סבא', 'הרצליה', 'חדרה', 'מודיעין', 'רמלה', 'רעננה', 'לוד',
  'גבעתיים', 'הוד השרון', 'קריית גת', 'נס ציונה',
];

const legalSlug = name => 'מסירה-משפטית-ב' + name.replace(/\s+/g, '-').replace(/["']/g, '');

/* The generic explanation of process serving belongs on /מסירה-משפטית, not on
   twenty-six near-identical copies of itself — measured at 0.699 similarity
   when it lived here, which is the competitor's own number. What stays on a
   city page is what is actually local to it: how far the driver travels, what
   a normal delivery to the same address costs as a reference point, and which
   towns share the run. */
function legalAngle(city) {
  const hub = 'תל אביב';
  const km = roadKm(hub, city.name);
  const ref = quote(hub, city.name, 'small');
  const reg = REGIONS[regionOf(city)];

  if (km <= 25) return {
    h: `כמה זמן זה לוקח ב${city.name}`,
    p: `${city.name} נמצאת ${km} ק״מ ממרכז הפעילות שלנו, ולכן הגעה נוספת עולה לנו מעט מאוד — וזה מתבטא במחיר. בפועל זה אומר ששלוש ההגעות מתפרסות בקלות על פני יומיים־שלושה בשעות שונות, בלי שנצטרך לגבות עליהן כמו על נסיעה לפריפריה.`,
  };

  if (km <= 60) return {
    h: `מה שכדאי לדעת על מסירה ב${city.name}`,
    p: `${city.name} נמצאת ${km} ק״מ ממרכז הפעילות שלנו — טווח שבו כל הגעה היא נסיעה בפני עצמה. ${SHOW_PRICES ? `לשם השוואה, משלוח רגיל לאותה כתובת ב${city.name} עולה ${nis(ref.gross)}; מסירה משפטית עולה יותר כי היא כוללת` : 'מסירה משפטית עולה יותר ממשלוח רגיל לאותה כתובת, כי היא כוללת'} עד שלוש נסיעות כאלה ואת התיעוד שמלווה אותן. לכן גם כדאי לומר לנו מראש אם ידוע לכם שהנמען נמצא בשעות מסוימות — זה חוסך הגעה שלמה.`,
  };

  return {
    h: `מסירה ב${city.name} — מה שונה כאן`,
    p: `${city.name} נמצאת ${km} ק״מ ממרכז הפעילות שלנו, ב${reg.label}. בטווח הזה כל הגעה היא נסיעה ארוכה, ולכן אנחנו מתאמים את המסירה אחרת: במקום שלוש יציאות נפרדות, אנחנו מנסים לתזמן אותן סביב מידע שיש לכם על הנמען. ${SHOW_PRICES ? `משלוח רגיל לאותה כתובת עולה ${nis(ref.gross)}, וזה נותן מושג למה מסירה שדורשת שלוש הגעות מתומחרת לגופה ולא לפי טבלה.` : 'לכן מסירה שדורשת שלוש הגעות מתומחרת לגופה ולא לפי טבלה.'}`,
  };
}

function renderLegal(city, ver) {
  const reg = REGIONS[regionOf(city)];
  const nb = neighbours(city.name, 6);
  const url = SITE + '/' + legalSlug(city.name);
  const wa = `https://wa.me/${WA}?text=` + encodeURIComponent(
    `שלום, אבקש הצעת מחיר למסירה משפטית ב${city.name}. אשמח לפרט את סוג המסמך וכתובת הנמען.`);

  const title = `מסירה משפטית ב${city.name} — מסירת כתבי בי־דין | רוקט משלוחים`;
  const desc = `מסירת כתבי בי־דין ומסמכים משפטיים ב${city.name}. עד שלוש הגעות בימים ובשעות שונות כולל ערב, תיעוד כל ניסיון ואישור מסירה חתום. מענה אנושי תוך 5 דקות.`;

  const faq = [
    { q: `כמה עולה מסירה משפטית ב${city.name}?`,
      a: `מסירה משפטית מתומחרת לגופו של תיק ולא לפי טבלה — המחיר נגזר ממספר ההגעות הנדרשות, מדחיפות התיק ומהאזור בתוך ${city.name}. שלחו לנו את פרטי המסירה ותקבלו הצעה מסודרת, בדרך כלל תוך חמש דקות.` },
    { q: `מה קורה אם הנמען לא נמצא בכתובת?`,
      a: `אנחנו מגיעים עד שלוש פעמים, בימים ובשעות שונות כולל שעות ערב, ומתעדים כל הגעה בנפרד. אם לא ניתן למסור לידי הנמען, מבצעים הדבקה על הדלת עם תיעוד מלא של מקום ההדבקה ושעתה — כך שהתיעוד עומד בדרישות בית המשפט.` },
    { q: `אילו מסמכים אתם מוסרים?`,
      a: `כתבי תביעה, הזמנות לדין, צווים, התראות לפני נקיטת הליכים, הודעות פינוי ומסמכים משפטיים אחרים. אם אתם לא בטוחים שהמסמך שלכם מתאים — שאלו אותנו לפני שאתם מזמינים.` },
    { q: `תוך כמה זמן מתבצעת המסירה?`,
      a: `ההגעה הראשונה ל${city.name} מתבצעת בדרך כלל תוך יום עסקים אחד מרגע אישור ההזמנה. בתיקים דחופים אפשר לצאת באותו יום — ציינו זאת כשאתם פונים אלינו.` },
  ];

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Service', '@id': url + '#service',
        name: `מסירה משפטית ב${city.name}`,
        serviceType: 'מסירת כתבי בי־דין',
        provider: { '@id': SITE + '/#business' },
        areaServed: { '@type': 'City', name: city.name,
          geo: { '@type': 'GeoCoordinates', latitude: city.lat, longitude: city.lon } },
        url,
        description: `מסירת כתבי בי־דין ומסמכים משפטיים ב${city.name} עם עד שלוש הגעות, תיעוד מלא ואישור מסירה חתום.` },
      { '@type': 'FAQPage', '@id': url + '#faq',
        mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'ראשי', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: `משלוחים ב${city.name}`, item: SITE + '/' + slug(city.name) },
        { '@type': 'ListItem', position: 3, name: `מסירה משפטית ב${city.name}`, item: url } ] },
    ],
  };

  return shell({ title, desc, url, ver, schema, body: `
<main class="city legal-page">
  <div class="container">

    <nav class="crumbs" aria-label="מיקום בתוך האתר">
      <a href="/">ראשי</a><span aria-hidden="true">›</span>
      <a href="/${slug(city.name)}">משלוחים ב${esc(city.name)}</a><span aria-hidden="true">›</span>
      <span aria-current="page">מסירה משפטית</span>
    </nav>

    <h1 class="city__h1">מסירה משפטית<br><em>ב${esc(city.name)}.</em></h1>

    <p class="city__lead">
      מסירת כתבי בי־דין ומסמכים משפטיים לנמען ב${esc(city.name)}, בהליך מתועד כחוק.
      עד <strong>שלוש הגעות</strong> בימים ובשעות שונות כולל שעות ערב, תיעוד נפרד של כל
      ניסיון, ובסיום אישור מסירה חתום שאפשר להגיש לבית המשפט.
    </p>

    <div class="city__cta">
      <a class="btn btn--wa btn--lg" href="${wa}" target="_blank" rel="noopener">
        <svg width="20" height="20" aria-hidden="true"><use href="#i-whatsapp"></use></svg>לקבלת הצעה למסירה ב${esc(city.name)}</a>
      <a class="btn btn--ghost btn--lg" href="tel:+${WA}">
        <svg width="18" height="18" aria-hidden="true"><use href="#i-phone"></use></svg>${TEL}</a>
    </div>
    <p class="legal-page__resp"><span class="price__dot" aria-hidden="true"></span>מענה אנושי תוך 5 דקות</p>


    <section class="city__block">
      <h2>${esc(legalAngle(city).h)}</h2>
      <p class="city__nb">${legalAngle(city).p}</p>
      <p class="city__nb" style="margin-block-start:.9rem">
        <a href="/מסירה-משפטית">אילו מסמכים אנחנו מוסרים ואיך התהליך עובד ←</a>
      </p>
    </section>

    ${nb.length ? `<section class="city__block">
      <h2>גם באזור ${esc(reg.label)}</h2>
      <p class="city__nb">אותו שליח מטפל במסירות גם ב${nb.map(n => esc(n.name)).join('، ')} — כל היישובים האלה בטווח של ${Math.max(...nb.map(n => n.km))} ק״מ מ${esc(city.name)}, כך שאפשר לשלב כמה מסירות באותה יציאה.</p>
    </section>` : ''}

    <section class="city__block">
      <h2>למה אין כאן מחיר</h2>
      <p class="city__nb">
        מסירה משפטית לא מתומחרת לפי טבלה. שתי מסירות באותה כתובת ב${esc(city.name)} יכולות
        להיות שונות לגמרי במחיר — אחת נמסרת בהגעה הראשונה, השנייה דורשת שלוש הגעות בשעות
        ערב ותיעוד מורחב. לכן אנחנו מעדיפים לשמוע את פרטי התיק ולתת מחיר שנעמוד בו,
        במקום להציג מספר שישתנה אחר כך.
      </p>
    </section>

    <section class="city__block">
      <h2>שאלות נפוצות</h2>
      ${faq.map(f => `<details class="fq">
        <summary>${esc(f.q)}</summary>
        <div class="faq__answer"><p>${esc(f.a)}</p></div>
      </details>`).join('\n      ')}
    </section>

    <section class="city__end">
      <h2>יש לכם מסירה ב${esc(city.name)}?</h2>
      <p>שלחו את פרטי המסירה ונחזור אליכם עם הצעת מחיר מסודרת — בדרך כלל תוך חמש דקות.</p>
      <div class="city__cta">
        <a class="btn btn--wa btn--lg" href="${wa}" target="_blank" rel="noopener">
          <svg width="20" height="20" aria-hidden="true"><use href="#i-whatsapp"></use></svg>שלחו פרטים בוואטסאפ</a>
        <a class="btn btn--ghost btn--lg" href="/${slug(city.name)}">משלוחים רגילים ב${esc(city.name)}</a>
      </div>
    </section>

  </div>
</main>` });
}

/* ── service pages ────────────────────────────────────────────────────────
   Twelve pages, each written rather than generated from a noun. A template
   with the trade swapped out is exactly the thin content the competitor is
   full of; what makes a page about print shops worth having is knowing what a
   print shop actually ships and what goes wrong when it arrives late. */
const SERVICES = [
  {
    s: 'מסירה-משפטית', hub: true,
    h1: ['מסירה משפטית', 'בכל הארץ.'],
    kw: 'מסירת כתבי בי־דין',
    desc: 'מסירת כתבי בי־דין ומסמכים משפטיים בפריסה ארצית. עד שלוש הגעות בימים ובשעות שונות, תיעוד כל ניסיון ואישור מסירה חתום. מענה אנושי תוך 5 דקות.',
    lead: 'מסירה משפטית היא לא משלוח. מה שנמסר שם הוא לא החבילה אלא <strong>ההוכחה שהמסירה בוצעה</strong> — ובית המשפט בודק את התיעוד לא פחות מאשר את עצם ההגעה. לכן אנחנו מתעדים כל ניסיון בנפרד, גם כשהנמען לא נמצא.',
    blocks: [
      { h: 'מה שמבדיל מסירה משפטית ממשלוח', p: 'במשלוח רגיל מה שחשוב הוא שהחבילה תגיע. במסירה משפטית חשוב באותה מידה מה קרה בכל ניסיון שלא הצליח: באיזו שעה, באיזה יום, מה נמצא בכתובת. תיעוד חלקי הוא הסיבה הנפוצה ביותר שמסירה נדחית, ובשלב הזה כבר בזבזתם שבועיים.' },
      { h: 'למה אין כאן מחיר', p: 'שתי מסירות באותה כתובת יכולות להיות שונות לחלוטין. אחת נמסרת בהגעה הראשונה בעשר בבוקר; השנייה דורשת שלוש הגעות, אחת מהן בשמונה בערב, והדבקה מתועדת. תמחור לפי טבלה היה אומר שאחד מכם משלם על עבודה שלא נעשתה — לכן אנחנו שומעים את פרטי התיק ונותנים מחיר שנעמוד בו.' },
    ],
    steps: [
      ['קבלת המסמך', 'שולחים לנו את כתב בי־הדין, שם הנמען וכתובתו. אם יש חלון זמן שחשוב לעמוד בו — מציינים אותו כאן ולא אחרי שהשליח יצא.'],
      ['הגעה ראשונה', 'בדרך כלל תוך יום עסקים אחד. השליח מתעד את מועד ההגעה ואת מה שקרה בה, גם אם הנמען לא נמצא.'],
      ['הגעות נוספות', 'עד שלוש בסך הכול, במכוון בימים ובשעות שונות — כולל ערב — כדי שלא ייטען שכל הניסיונות נעשו באותה שעה.'],
      ['הדבקה, אם צריך', 'כשלא ניתן למסור לידי הנמען, מבצעים הדבקה על הדלת ומתעדים את מקום ההדבקה ואת שעתה.'],
      ['אישור מסירה', 'בסיום מקבלים טופס מפורט עם חתימה דיגיטלית ותיעוד כל ההגעות, מוכן להגשה.'],
    ],
    docs: [
      ['כתבי תביעה והזמנות לדין', 'מסירה אישית לנמען עם תיעוד מלא, כנדרש בתקנות סדר הדין האזרחי.'],
      ['צווים והחלטות', 'צווי מניעה, עיקול והחלטות בית משפט — כולל תיקים דחופים שיוצאים באותו יום.'],
      ['התראות לפני הליכים', 'מכתבי התראה של עורכי דין, שבהם התיעוד של המסירה חשוב לא פחות מהמסמך עצמו.'],
      ['הודעות פינוי ודרישות', 'מסמכים שבהם מועד המסירה המדויק הוא זה שמפעיל את השעון — ולכן הוא מתועד לדקה.'],
    ],
    faq: [
      { q: 'כמה הגעות כלולות?', a: 'עד שלוש, בימים ובשעות שונות — כולל שעות ערב. הפיזור הזה מכוון: מסירה שכל שלושת הניסיונות בה נעשו באותה שעה ביום קלה יותר לתקוף.' },
      { q: 'מה קורה אם הנמען מסרב לקבל?', a: 'סירוב הוא בעצמו אירוע שמתועד — מתי, איפה, ומה נאמר. ברוב המקרים סירוב מתועד נחשב מסירה לכל דבר, אבל זו החלטה של עורך הדין שלכם ולא שלנו.' },
      { q: 'מקבלים אישור מסירה?', a: 'כן. טופס מפורט עם חתימה דיגיטלית שמתעד את כל ההגעות, כולל אלה שלא הסתיימו במסירה, מוכן להגשה.' },
    ],
  },
  {
    s: 'משלוחים-דחופים',
    h1: ['משלוחים דחופים', 'יוצאים עכשיו.'],
    kw: 'משלוח דחוף',
    desc: SHOW_PRICES ? 'משלוח דחוף בישראל — שליח יוצא לאיסוף בסמוך לאישור ההזמנה, נסיעה ישירה בלי תחנות ביניים. מחיר ידוע מראש מ־142 ₪ כולל מע"מ.' : 'משלוח דחוף בישראל: שליח יוצא לאיסוף בסמוך לאישור ההזמנה, נסיעה ישירה בלי תחנות ביניים. מחיר בוואטסאפ תוך 2 דקות.',
    lead: 'משלוח דחוף אצלנו הוא לא רמת שירות שאפשר לשלם עליה יותר — <strong>זו הדרך שבה כל משלוח מהיום להיום עובד ממילא</strong>. השליח נוסע ישירות מכתובת האיסוף לכתובת המסירה, בלי לאסוף עוד חמש חבילות בדרך.',
    blocks: [
      { h: 'למה זה מהיר יותר מחברת שילוח', p: 'חברת שילוח גדולה אוספת למרכז מיון, ממיינת, ומחלקת למחרת לפי קווים. שלושה שלבים, ולפחות יום. אצלנו יש שלב אחד: מהדלת שלכם לדלת שלהם. בגלל זה מסלול של 90 ק״מ נסגר בשעתיים ולא ביומיים.' },
      { h: 'מה נחשב דחוף', p: 'מסמך שצריך להיות חתום היום, חלק חילוף שעוצר קו ייצור, דגימה שצריכה להגיע למעבדה בזמן, טופס שהמועד להגשתו נגמר בסוף היום. בכל המקרים האלה מה שקובע הוא שעה, לא יום.' },
    ],
    faq: [
      { q: 'תוך כמה זמן שליח יוצא?', a: 'בסמוך לאישור ההזמנה, בהתאם לזמינות באזור. אחרי שאתם מאשרים בוואטסאפ אנחנו מעדכנים אתכם בזמן האיסוף המשוער — ואם אנחנו לא יכולים לעמוד בחלון הזמן שלכם, אומרים את זה מראש ולא אחרי.' },
      { q: 'כמה עולה משלוח דחוף?', a: SHOW_PRICES ? 'אותו מחיר כמו כל משלוח מהיום להיום — לפי מרחק הנסיעה בפועל, החל מ־142 ₪ כולל מע"מ. אנחנו לא גובים תוספת על דחיפות.' : 'אותו מחיר כמו כל משלוח מהיום להיום, לפי מרחק הנסיעה בפועל. אנחנו לא גובים תוספת על דחיפות. שלחו כתובות בוואטסאפ ותקבלו מחיר תוך 2 דקות.' },
    ],
  },
  {
    s: 'שליח-עד-הבית',
    h1: ['שליח עד הבית', 'בלי לצאת מהדלת.'],
    kw: 'שליח עד הבית',
    desc: SHOW_PRICES ? 'שליח שאוסף מהבית ומוסר עד הדלת, בכל הארץ. מתאים למסמכים, חבילות אישיות ומשלוחים בין בני משפחה. מחיר מראש מ־142 ₪ כולל מע"מ.' : 'שליח שאוסף מהבית ומוסר עד הדלת, בכל הארץ. מתאים למסמכים, חבילות אישיות ומשלוחים בין בני משפחה. מחיר בוואטסאפ תוך 2 דקות.',
    lead: 'לא כל משלוח הוא עסקי. הרבה מהנסיעות שלנו הן חבילה שנשארה אצל ההורים, מסמך שצריך להגיע לאח בצפון, או מפתח שמישהו שכח. <strong>אותו שירות בדיוק, בלי מינימום הזמנות ובלי חשבונית חודשית.</strong>',
    blocks: [
      { h: 'איך זה עובד', p: 'אתם אומרים לנו מאיפה ולאן, אנחנו נותנים מחיר לפני שאתם מתחייבים, ואם זה מתאים — שליח יוצא. אין צורך בחשבון, בהרשמה או בפרטי אשראי מראש.' },
      { h: 'מה כדאי לדעת מראש', p: 'אם אין מי שיקבל בכתובת, עדיף לומר את זה מראש ולא לגלות בשטח: אפשר לתאם השארה עם שכן, המתנה קצרה, או מועד אחר. נסיעה חוזרת עולה כסף, ואנחנו מעדיפים לחסוך לכם אותה.' },
    ],
    faq: [
      { q: 'צריך להיות בבית בזמן האיסוף?', a: 'עדיף, אבל לא חובה. אפשר לתאם השארה עם שכן או במקום מוסכם — רק תגידו לנו מראש כדי שהשליח יידע.' },
      { q: 'אפשר לשלוח משהו שביר?', a: 'כן. סמנו את התיבה במחשבון ונשלח שליח עם רכב וטיפול מוגן. אין על זה תוספת מחיר.' },
    ],
  },
  {
    s: 'משלוחים-לעסקים',
    h1: ['שליחויות לעסקים', 'עם חשבונית אחת.'],
    kw: 'שליחויות לעסקים',
    desc: 'שירות שליחויות לעסקים: איסוף קבוע מהחנות, המשרד או המחסן, מחיר סגור מראש לכל מסלול וחשבונית מרוכזת בסוף החודש.',
    lead: 'עסק ששולח כמה משלוחים בשבוע לא צריך לקבל הצעת מחיר בכל פעם מחדש. <strong>אנחנו סוגרים מחיר לכל מסלול, ואתם מזמינים בהודעה אחת.</strong> חשבונית אחת מרוכזת בסוף החודש במקום עשרים קבלות.',
    blocks: [
      { h: 'איסוף קבוע', p: 'אם יש לכם שעה קבועה שבה החבילות מוכנות — נגיע בה. השליח לומד את הכתובת, את מי לחפש ואיפה החבילות מחכות, וזה חוסך את חמש הדקות של הסבר בכל פעם.' },
      { h: 'אותו איש קשר', p: 'לא מוקד. אותו מספר טלפון שדיברתם איתו בפעם הראשונה הוא זה שיענה גם בפעם העשרים, וגם כשמשהו משתבש. זה נשמע קטן עד שמשלוח נתקע.' },
      { h: 'מחיר שלא זז', p: 'אחרי שסגרנו מחיר למסלול, הוא לא משתנה בגלל שהיום עמוס. אתם יכולים לתמחר את המשלוח ללקוח שלכם בלי לחשוש שתפסידו עליו.' },
    ],
    faq: [
      { q: 'יש מינימום משלוחים?', a: 'לא. גם עסק ששולח שלוש פעמים בחודש מקבל את אותו מחיר ואותו שירות.' },
      { q: 'איך מתבצע התשלום?', a: 'חשבונית מרוכזת בסוף החודש עם פירוט כל המשלוחים — תאריך, מסלול וסכום — כך שאפשר להצליב מול הרישומים שלכם.' },
    ],
  },
  {
    s: 'משלוחים-לעורכי-דין',
    h1: ['שליחויות', 'לעורכי דין.'],
    kw: 'שליח לעורכי דין',
    desc: 'שירות שליחויות למשרדי עורכי דין: מסירת כתבי בי־דין, הגשות לבית משפט, העברת מסמכים בין משרדים וללקוחות. תיעוד מלא ואישור מסירה.',
    lead: 'משרד עורכי דין שולח שני סוגי דברים: מסמכים שצריכים להגיע, ומסמכים שצריכים <strong>להוכיח</strong> שהגיעו. אנחנו מטפלים בשניהם, ויודעים מתי מדובר בשני.',
    blocks: [
      { h: 'מסירת כתבי בי־דין', p: 'עד שלוש הגעות בימים ובשעות שונות, תיעוד נפרד של כל ניסיון, הדבקה מתועדת אם לא ניתן למסור, ואישור מסירה חתום בסיום. מתומחר לגופו של תיק.' },
      { h: 'הגשות ומסמכים דחופים', p: 'כשמועד ההגשה נגמר היום, נסיעה ישירה בלי תחנות ביניים היא ההבדל בין להגיש לבין לבקש הארכה. הזמן המשוער נמסר לכם מראש, לא אחרי.' },
      { h: 'חומר רגיש', p: 'תיקים, מקור של חוזה, מסמכי זיהוי — לא עוברים דרך מרכז מיון ולא יושבים במחסן. אותו שליח מרגע האיסוף ועד המסירה.' },
    ],
    faq: [
      { q: 'אתם מבצעים מסירות בכל הארץ?', a: 'כן, ולערים המרכזיות יש דף ייעודי עם פרטי השירות. מסירות מחוץ לאזורי הליבה מתואמות מראש.' },
      { q: 'אפשר הסדר חודשי למשרד?', a: 'כן — מחיר סגור לכל סוג מסירה וחשבונית מרוכזת בסוף החודש, במקום הצעה נפרדת לכל תיק.' },
    ],
  },
  {
    s: 'משלוחים-לבתי-דפוס',
    h1: ['שליחויות', 'לבתי דפוס.'],
    kw: 'משלוחים לבתי דפוס',
    desc: 'שירות שליחויות לבתי דפוס: איסוף פרוּפים לאישור, מסירת עבודות מודפסות ללקוח והעברת חומרים בין בית הדפוס למגמרה.',
    lead: 'בבית דפוס כמעט כל נסיעה היא נסיעה שממתינים לה. <strong>פרוּף שלא חוזר חתום עוצר את המכונה</strong>, ועבודה שלא מגיעה ללקוח בזמן הופכת אירוע שלם לבעיה.',
    blocks: [
      { h: 'פרוּפים הלוך ושוב', p: 'איסוף הפרוּף ללקוח, המתנה קצרה לאישור אם צריך, וחזרה עם החתימה. במקום שני משלוחים נפרדים ביומיים — יציאה אחת.' },
      { h: 'עבודות גמורות', p: 'קרטונים של הזמנות מודפסות מגיעים ללקוח הסופי ישירות מבית הדפוס. גודל גדול במחשבון מכסה את רוב ההזמנות; לכמויות חריגות דברו איתנו מראש.' },
      { h: 'מועדים שלא זזים', p: 'הזמנה לאירוע לא יכולה להגיע יום אחרי. כשיש תאריך אמיתי — תגידו לנו אותו, ואם אנחנו לא יכולים לעמוד בו נאמר את זה לפני שתתחייבו ללקוח שלכם.' },
    ],
    faq: [
      { q: 'אתם אוספים ישירות מהמגמרה?', a: 'כן. איסוף ומסירה בין בית הדפוס, המגמרה והלקוח — כולל שלוש נקודות באותה יציאה כשהמסלול מאפשר.' },
      { q: 'מה עם הזמנות כבדות?', a: 'עד גודל גדול במחשבון מטופל ברכב רגיל. לכמויות שדורשות רכב מסחרי — שלחו לנו את הפרטים ונחזור עם מחיר.' },
    ],
  },
  {
    s: 'משלוחים-למרפאות',
    h1: ['שליחויות', 'למרפאות וקליניקות.'],
    kw: 'משלוחים למרפאות',
    desc: 'שירות שליחויות למרפאות וקליניקות: העברת דגימות למעבדה, ציוד רפואי, מסמכי מטופלים ותיאומים בין סניפים.',
    lead: 'במרפאה יש דברים שאי אפשר לשלוח שוב מחר. <strong>דגימה שלא הגיעה למעבדה בזמן היא בדיקה שצריך לחזור עליה</strong>, והמטופל הוא זה שמשלם על זה בזמן.',
    blocks: [
      { h: 'דגימות למעבדה', p: 'נסיעה ישירה בלי תחנות ביניים, עם זמן הגעה ידוע מראש. כשיש חלון זמן שהמעבדה עומדת בו — תגידו לנו אותו כשאתם מזמינים ולא אחרי שהשליח יצא.' },
      { h: 'מסמכים ותיקי מטופלים', p: 'חומר רפואי לא עובר דרך מרכז מיון ולא נשאר במחסן. אותו שליח מרגע האיסוף ועד המסירה, ואישור על המסירה עצמה.' },
      { h: 'ציוד בין סניפים', p: 'מכשור שצריך לעבור בין קליניקות באותו יום. סמנו במחשבון תכולה שברירית ונשלח רכב וטיפול מוגן, בלי תוספת מחיר.' },
    ],
    faq: [
      { q: 'יש טיפול מיוחד בדגימות?', a: 'אנחנו מעבירים דגימות באריזה שאתם מספקים ובנסיעה ישירה. אם נדרש קירור — אמרו לנו מראש כדי שנבדוק שאנחנו הכתובת הנכונה, ואם לא, נגיד את זה.' },
      { q: 'אפשר איסוף קבוע בשעה קבועה?', a: 'כן. הרבה מרפאות עובדות איתנו בשעה קבועה בסוף היום, וזה גם המחיר הזול ביותר כי המסלול ידוע מראש.' },
    ],
  },
  {
    s: 'משלוחים-לחנויות',
    h1: ['שליחויות', 'לחנויות וקמעונאות.'],
    kw: 'משלוחים לחנויות',
    desc: 'שירות שליחויות לחנויות: משלוח הזמנות ללקוח הסופי באותו יום, העברת מלאי בין סניפים ואיסוף החזרות.',
    lead: 'לקוח שקנה בחנות ורוצה שזה יגיע היום לא ישווה אתכם לחנות ברחוב — הוא ישווה אתכם לאתר שמבטיח משלוח מהיר. <strong>משלוח באותו יום הוא מה שסוגר את הפער הזה.</strong>',
    blocks: [
      { h: 'הזמנות ללקוח הסופי', p: 'איסוף מהחנות ומסירה ללקוח באותו יום עסקים, עם מחיר שאתם יודעים מראש ויכולים לגלגל או לספוג — בלי הפתעות אחרי המשלוח.' },
      { h: 'מלאי בין סניפים', p: 'פריט שנגמר בסניף אחד ויש בשני לא צריך לחכות לספק. העברה ישירה באותו יום, לרוב בפחות מהמחיר של מכירה שלא נסגרה.' },
      { h: 'איסוף החזרות', p: 'החזרה שנאספת מהלקוח במקום שהוא יגיע לחנות היא לקוח שנשאר. אותו מסלול, כיוון הפוך.' },
    ],
    faq: [
      { q: 'אפשר לגבות את דמי המשלוח מהלקוח?', a: 'זה עניין שלכם מולו — אנחנו נותנים לכם מחיר קבוע וידוע לכל מסלול, כך שתוכלו לתמחר אותו ללקוח בלי לנחש.' },
      { q: 'מה עם כמה משלוחים באותו יום?', a: 'אפשר. כשכמה כתובות נמצאות באותו אזור נסגור מחיר ליציאה ולא לכל משלוח בנפרד.' },
    ],
  },
  {
    s: 'משלוחים-לרואי-חשבון',
    h1: ['שליחויות', 'לרואי חשבון.'],
    kw: 'שליח לרואי חשבון',
    desc: 'שירות שליחויות למשרדי רואי חשבון והנהלת חשבונות: איסוף חומר מלקוחות, הגשות לרשויות והעברת מסמכים חתומים.',
    lead: 'משרד רואי חשבון מנהל חודש שנגמר בתאריך קבוע, וכל שנה אותם שבועיים לחוצים. <strong>החומר שלא הגיע מהלקוח בזמן הוא הצוואר של כל התהליך.</strong>',
    blocks: [
      { h: 'איסוף חומר מלקוחות', p: 'במקום להתקשר ללקוח שלוש פעמים ולבקש שיביא — שליח אוסף ממנו ישירות. במיוחד לפני מועדי הדיווח, כשכמה לקוחות מתעכבים באותו שבוע.' },
      { h: 'הגשות ומסמכים חתומים', p: 'מסמכים שדורשים חתימה מקורית, הגשות פיזיות לרשויות, ותיקים שצריך להעביר בין משרדים. נסיעה ישירה עם אישור מסירה.' },
      { h: 'שבועות עומס', p: 'בסוף חודש ולקראת מועדי דיווח אפשר לסגור מראש מחיר וכמות, כך שלא תחפשו שליח ביום שבו כולם מחפשים.' },
    ],
    faq: [
      { q: 'אפשר איסוף מכמה לקוחות באותה יציאה?', a: 'כן, כשהכתובות באותו אזור. זה גם זול יותר מכמה משלוחים נפרדים — שלחו לנו את הרשימה ונחזור עם מחיר ליציאה.' },
      { q: 'החומר מגיע חתום ומאובטח?', a: 'החומר לא עובר דרך מרכז מיון. אותו שליח מרגע האיסוף ועד המסירה, ואישור מסירה בסיום.' },
    ],
  },
];

/* the second wave lives in its own file — the array had outgrown this one */
SERVICES.push(...EXTRA_SERVICES);

let LEGAL_BUILT = [];

function renderService(sv, ver) {
  const url = SITE + '/' + sv.s;
  const wa = `https://wa.me/${WA}?text=` + encodeURIComponent(`היי, אשמח לפרטים על ${sv.h1[0].trim()}`);

  const title = `${sv.h1.join(' ').replace(/\.$/, '')} | רוקט משלוחים`;

  const hubList = sv.hub
    ? `<section class="city__block">
      <h2>מסירה משפטית לפי עיר</h2>
      <p class="city__sub">לכל אחת מהערים האלה יש דף עם פרטי השירות באזור.</p>
      <div class="areas__list" style="margin-block-start:.6rem">
${LEGAL_BUILT.map(n => `        <div><a href="/${legalSlug(n)}">מסירה משפטית ב${esc(n)}</a></div>`).join('\n')}
      </div>
    </section>`
    : '';

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Service', '@id': url + '#service', name: sv.h1.join(' ').replace(/\.$/, ''),
        serviceType: sv.kw, provider: { '@id': SITE + '/#business' },
        areaServed: { '@type': 'Country', name: 'IL' }, url, description: sv.desc },
      { '@type': 'FAQPage', '@id': url + '#faq',
        mainEntity: sv.faq.map(f => ({ '@type': 'Question', name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'ראשי', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: sv.h1.join(' ').replace(/\.$/, ''), item: url } ] },
    ],
  };

  return shell({ title, desc: sv.desc, url, ver, schema, body: `
<main class="city">
  <div class="container">

    <nav class="crumbs" aria-label="מיקום בתוך האתר">
      <a href="/">ראשי</a><span aria-hidden="true">›</span>
      <span aria-current="page">${esc(sv.h1.join(' ').replace(/\.$/, ''))}</span>
    </nav>

    <h1 class="city__h1">${esc(sv.h1[0])}<br><em>${esc(sv.h1[1])}</em></h1>

    <p class="city__lead">${sv.lead}</p>

    <div class="city__cta">
      ${SHOW_CALCULATOR ? `<a class="btn btn--primary btn--lg" href="/#calculator">חשבו מחיר משלוח</a>
      <a class="btn btn--wa btn--lg" href="${wa}" target="_blank" rel="noopener">
        <svg width="20" height="20" aria-hidden="true"><use href="#i-whatsapp"></use></svg>דברו איתנו בוואטסאפ</a>` : `${waDuo(waAddr(`היי, אשמח לפרטים על ${sv.h1[0].trim()}.`))}
      ${callDuo()}`}
    </div>

${sv.blocks.map(b => `    <section class="city__block">
      <h2>${esc(b.h)}</h2>
      <p class="city__nb">${esc(b.p)}</p>
    </section>`).join('\n')}

${sv.steps ? `    <section class="city__block">
      <h2>איך המסירה מתבצעת</h2>
      <ol class="legal-steps">
${sv.steps.map(([t, d]) => `        <li><b>${esc(t)}</b><span>${esc(d)}</span></li>`).join('\n')}
      </ol>
    </section>` : ''}

${sv.docs ? `    <section class="city__block">
      <h2>מה אנחנו מוסרים</h2>
      <div class="city__grid">
${sv.docs.map(([t, d]) => `        <article><h3>${esc(t)}</h3><p>${esc(d)}</p></article>`).join('\n')}
      </div>
    </section>` : ''}

${hubList}

    <section class="city__block">
      <h2>שאלות נפוצות</h2>
      ${sv.faq.map(f => `<details class="fq">
        <summary>${esc(f.q)}</summary>
        <div class="faq__answer"><p>${esc(f.a)}</p></div>
      </details>`).join('\n      ')}
    </section>

    <section class="city__end">
      <h2>נתחיל?</h2>
      ${SHOW_CALCULATOR ? `<p>מחשבון המחיר ייתן לכם הערכה תוך פחות מדקה, בלי להשאיר פרטים ובלי התחייבות.</p>
      <div class="city__cta">
        <a class="btn btn--primary btn--lg" href="/#calculator">למחשבון המחיר</a>` : `<p>שלחו לנו כתובת איסוף וכתובת מסירה בוואטסאפ, ותקבלו מחיר תוך 2 דקות, בלי התחייבות.</p>
      <div class="city__cta">
        ${waDuo(waAddr(`היי, אשמח לפרטים על ${sv.h1[0].trim()}.`))}`}
        <a class="btn btn--ghost btn--lg" href="/אזורי-שירות">אזורי השירות שלנו</a>
      </div>
    </section>

  </div>
</main>` });
}

/* ── route pages ──────────────────────────────────────────────────────────
   "משלוח מתל אביב לחיפה" is typed by somebody who has already decided to send
   something and wants to know what it costs. That is the most valuable query
   on the site, and the one page type where we can answer it outright — the
   competitor's equivalent pages cannot show a price at all.

   One page per unordered PAIR, not per direction. The price and the distance
   are identical both ways, so two pages would be the same page twice; each one
   says in its own words that it covers the return leg too. */
const ROUTE_CITIES = [
  'תל אביב', 'ירושלים', 'חיפה', 'ראשון לציון', 'פתח תקווה', 'אשדוד', 'נתניה',
  'באר שבע', 'בני ברק', 'חולון', 'רמת גן', 'אשקלון', 'רחובות', 'בת ים',
  'הרצליה', 'כפר סבא', 'מודיעין', 'אילת',
];

const routeSlug = (a, b) =>
  'משלוח-מ' + a.replace(/\s+/g, '-') + '-ל' + b.replace(/\s+/g, '-');

/* rough driving time, stated as a range and labelled as one. Under 25 km the
   variable is traffic, not distance, so the range widens rather than narrows. */
function driveWindow(km) {
  if (km <= 12) return 'כ־15–30 דקות';
  if (km <= 25) return 'כ־25–45 דקות';
  if (km <= 60) return `כ־${Math.round(km / 60 * 60)}–${Math.round(km / 45 * 60)} דקות`;
  const lo = Math.round(km / 85 * 60), hi = Math.round(km / 60 * 60);
  return lo >= 90
    ? `כ־${(lo / 60).toFixed(1).replace('.0', '')}–${(hi / 60).toFixed(1).replace('.0', '')} שעות`
    : `כ־${lo}–${hi} דקות`;
}

/* What actually differs between one route and the next is the kind of journey
   it is — a hop inside Dan is a different job from a run to Eilat, and the
   people booking them are sending different things. Keyed on real attributes
   (distance band and the two regions), so the variation tracks something true
   rather than rotating text to look different. */
function routeAngle(a, b, km) {
  const ra = regionOf(byName[a]), rb = regionOf(byName[b]);
  const cross = ra !== rb;

  if (km <= 20) return {
    h: `מסלול קצר, ולכן צפוי`,
    p: `${a} ו${b} כמעט נוגעות זו בזו — ${km} ק״מ ביניהן. במסלול כזה מה שקובע את זמן ההגעה הוא התנועה ולא המרחק, ולכן שעת ההזמנה משנה יותר מהכתובת. רוב מה שעובר כאן הוא מסמכים, מפתחות וחבילות קטנות שצריכות להיות בצד השני תוך שעה־שעתיים.`,
  };

  if (km <= 45) return {
    h: `מה עובר במסלול הזה`,
    p: `${km} ק״מ בין ${a} ל${b} הוא הטווח הקלאסי של משלוח עסקי יומי: הזמנה שנאספת מהחנות ומגיעה ללקוח באותו יום, מסמך חתום שחוזר למשרד, או פריט שעובר בין שני סניפים. הנסיעה ישירה, בלי מרכז מיון ובלי לחכות לקו חלוקה.`,
  };

  if (km <= 100) return {
    h: cross ? `בין ${REGIONS[ra].label} ל${REGIONS[rb].label}` : `מסלול בינעירוני`,
    p: `${km} ק״מ ${cross ? `בין ${REGIONS[ra].label} ל${REGIONS[rb].label}` : `בין שתי ערים באותו אזור`} הם המרחק שבו ההבדל בין שליחות לחברת שילוח מתחיל להיות מורגש. חברת שילוח תאסוף למרכז מיון ותחלק למחרת; אצלנו זו נסיעה אחת רציפה, ולכן מה שנאסף ב${a} בבוקר נמסר ב${b} עוד באותו יום.`,
  };

  return {
    h: `מסלול ארוך — ומה שכדאי לדעת עליו`,
    p: `${km} ק״מ בין ${a} ל${b} הם נסיעה של שעות, ולכן שני דברים חשובים כאן יותר מאשר במסלול קצר. הראשון: שעת האיסוף קובעת אם המשלוח נמסר היום או מחר, אז כדאי להזמין מוקדם ככל האפשר. השני: זו נסיעה ייעודית ולא קו קבוע — החבילה שלכם היא מה שברכב, והיא לא ממתינה למילוי משאית.`,
  };
}

function renderRoute(a, b, ver) {
  const km = roadKm(a, b);
  const s = quote(a, b, 'small'), m = quote(a, b, 'medium'), l = quote(a, b, 'large');
  const url = SITE + '/' + routeSlug(a, b);
  const minPriced = s.net <= PRICING.minCharge;
  const wa = `https://wa.me/${WA}?text=` + encodeURIComponent(`היי, אני צריך משלוח מ${a} ל${b}`);

  const title = SHOW_PRICES ? `משלוח מ${a} ל${b} — ${nis(s.gross)} | רוקט משלוחים` : `משלוח מ${a} ל${b} מהיום להיום | רוקט משלוחים`;
  const desc = SHOW_PRICES
    ? `משלוח מ${a} ל${b}: ${km} ק״מ, ${nis(s.gross)} כולל מע"מ לחבילה קטנה מהיום להיום. מחיר ידוע מראש, נסיעה ישירה, מסירה עם אישור.`
    : `משלוח מ${a} ל${b}: ${km} ק״מ, נסיעה ישירה מהיום להיום, מסירה עם אישור. שלחו כתובות בוואטסאפ ותקבלו מחיר תוך 2 דקות.`;

  const faq = [
    { q: `כמה עולה משלוח מ${a} ל${b}?`,
      a: !SHOW_PRICES ? `המחיר נקבע לפי ${km} ק״מ של נסיעה בפועל וגודל החבילה. שלחו לנו בוואטסאפ את כתובת האיסוף וכתובת המסירה, ותקבלו מחיר מדויק תוך 2 דקות.` : `${nis(s.gross)} כולל מע"מ לחבילה קטנה. בינונית ${nis(m.gross)}, גדולה ${nis(l.gross)}. ${
        minPriced
          ? 'המסלול קצר מהמרחק שממנו מתחיל החיוב לפי קילומטר, ולכן הוא מתומחר במינימום החיוב.'
          : `המחיר מחושב לפי ${km} ק״מ של נסיעה בפועל.`}` },
    { q: `כמה זמן לוקח המשלוח?`,
      a: `הנסיעה עצמה היא ${driveWindow(km)} בתנאי דרך רגילים. בשירות מהיום להיום השליח יוצא לאיסוף ב${a} בסמוך לאישור ההזמנה, כך שברוב המקרים המשלוח נמסר ב${b} באותו יום עסקים.` },
    { q: `המחיר זהה גם בכיוון ההפוך?`,
      a: `כן. משלוח מ${b} ל${a} עולה בדיוק אותו דבר — אותו מרחק, אותו מחיר. אין הבדל בין הכיוונים.` },
    { q: `מהיום למחר זול יותר?`,
      a: SHOW_PRICES ? `לא, ואנחנו לא גובים תוספת על דחיפות. מהיום להיום ומהיום למחר עולים אותו דבר במסלול הזה: ${nis(s.gross)} לחבילה קטנה.` : 'לא, ואנחנו לא גובים תוספת על דחיפות. מהיום להיום ומהיום למחר עולים אותו דבר במסלול הזה.' },
  ];

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Service', '@id': url + '#service',
        name: `משלוח מ${a} ל${b}`, serviceType: 'שליחות בין־עירונית',
        provider: { '@id': SITE + '/#business' }, url, description: desc,
        areaServed: [{ '@type': 'City', name: a }, { '@type': 'City', name: b }],
        ...(SHOW_PRICES ? { offers: { '@type': 'Offer', priceCurrency: 'ILS', price: String(s.gross),
                  availability: 'https://schema.org/InStock',
                  priceSpecification: { '@type': 'PriceSpecification', priceCurrency: 'ILS',
                    price: String(s.net), valueAddedTaxIncluded: false } } } : {}) },
      { '@type': 'FAQPage', '@id': url + '#faq',
        mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'ראשי', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: `משלוחים ב${a}`, item: SITE + '/' + slug(a) },
        { '@type': 'ListItem', position: 3, name: `משלוח מ${a} ל${b}`, item: url } ] },
    ],
  };

  const row = (label, q) => `        <tr>
          <td>${label}</td>
          <td class="num">${nis(q.net)}</td>
          <td class="num strong">${nis(q.gross)}</td>
        </tr>`;

  return shell({ title, desc, url, ver, schema, body: `
<main class="city route">
  <div class="container">

    <nav class="crumbs" aria-label="מיקום בתוך האתר">
      <a href="/">ראשי</a><span aria-hidden="true">›</span>
      <a href="/${slug(a)}">משלוחים ב${esc(a)}</a><span aria-hidden="true">›</span>
      <span aria-current="page">ל${esc(b)}</span>
    </nav>

    <h1 class="city__h1">משלוח מ${esc(a)}<br><em>ל${esc(b)}.</em></h1>

    <div class="route__figures">
${SHOW_PRICES ? `      <div><b>${nis(s.gross)}</b><span>חבילה קטנה, כולל מע״מ</span></div>
` : ''}      <div><b>${km} ק״מ</b><span>מרחק נסיעה בפועל</span></div>
      <div><b>${driveWindow(km)}</b><span>זמן נסיעה משוער</span></div>
    </div>

    <p class="city__lead">
      ${!SHOW_PRICES
        ? `נסיעה ישירה של ${km} ק״מ מ${esc(a)} ל${esc(b)}, בלי תחנות ביניים ובלי מרכז מיון. שולחים כתובות בוואטסאפ ומקבלים מחיר תוך 2 דקות, לפני שמתחייבים למשהו.`
        : minPriced
        ? `המסלול מ${esc(a)} ל${esc(b)} קצר יחסית — ${km} ק״מ — ולכן הוא מתומחר במינימום החיוב ולא לפי קילומטר. <strong>${nis(s.gross)} כולל מע״מ</strong>, בלי קשר לשעה שבה תזמינו.`
        : `נסיעה ישירה של ${km} ק״מ מ${esc(a)} ל${esc(b)}, בלי תחנות ביניים ובלי מרכז מיון. <strong>${nis(s.gross)} כולל מע״מ</strong> לחבילה קטנה — מחיר שאתם יודעים לפני שאתם מתחייבים.`}
    </p>

    <div class="city__cta">
      <a class="btn btn--wa btn--lg" href="${wa}" target="_blank" rel="noopener">
        <svg width="20" height="20" aria-hidden="true"><use href="#i-whatsapp"></use></svg>הזמינו משלוח מ${esc(a)} ל${esc(b)}</a>
      ${SHOW_CALCULATOR ? '<a class="btn btn--ghost btn--lg" href="/#calculator">שנו גודל או יעד במחשבון</a>' : callDuo()}
    </div>

${SHOW_PRICES ? `    <section class="city__block">
      <h2>מחירים מלאים למסלול</h2>
      <p class="city__sub">מהיום להיום ומהיום למחר — אותו מחיר. אנחנו לא גובים תוספת על דחיפות.</p>
      <div class="city__scroll">
        <table class="city__table">
          <thead><tr><th>גודל חבילה</th><th>לפני מע״מ</th><th>כולל מע״מ</th></tr></thead>
          <tbody>
${row('קטנה — מעטפה, מסמכים, קופסה קטנה', s)}
${row('בינונית — קרטון בינוני', m)}
${row('גדולה — קרטון גדול או כמה קרטונים', l)}
          </tbody>
        </table>
      </div>
      <p class="city__note">
        המחירים מחושבים לפי מרחק הנסיעה בפועל. שעות לילה, סופי שבוע, המתנה בכתובת
        או טיפול חריג עשויים לשנות אותם — לאישור סופי דברו איתנו.
      </p>
    </section>` : ''}

    <section class="city__block">
      <h2>${esc(routeAngle(a, b, km).h)}</h2>
      <p class="city__nb">${routeAngle(a, b, km).p}</p>
    </section>

    <section class="city__block">
      <h2>גם בכיוון ההפוך</h2>
      <p class="city__nb">
        משלוח מ${esc(b)} ל${esc(a)} עולה בדיוק אותו דבר${SHOW_PRICES ? ` — ${nis(s.gross)} לחבילה קטנה` : ''}.
        אותו מרחק, אותו מחיר, ואותו שליח מרגע האיסוף ועד המסירה. אם אתם צריכים
        הלוך ושוב באותו יום, אמרו לנו כשאתם מזמינים ונתאם יציאה אחת.
      </p>
    </section>

    <section class="city__block">
      <h2>שאלות נפוצות</h2>
      ${faq.map(f => `<details class="fq">
        <summary>${esc(f.q)}</summary>
        <div class="faq__answer"><p>${esc(f.a)}</p></div>
      </details>`).join('\n      ')}
    </section>

    <section class="city__end">
      <h2>מוכנים לשלוח?</h2>
      <p>${SHOW_PRICES ? 'המחיר כאן הוא המחיר. שלחו הודעה ונצא לדרך — או שנו את הפרטים במחשבון אם המשלוח שונה.' : 'שלחו את הכתובות בוואטסאפ, תקבלו מחיר תוך 2 דקות, ונצא לדרך.'}</p>
      <div class="city__cta">
        <a class="btn btn--wa btn--lg" href="${wa}" target="_blank" rel="noopener">
          <svg width="20" height="20" aria-hidden="true"><use href="#i-whatsapp"></use></svg>הזמינו בוואטסאפ</a>
        <a class="btn btn--ghost btn--lg" href="/${slug(b)}">משלוחים ב${esc(b)}</a>
      </div>
    </section>

  </div>
</main>` });
}

/* ── build ────────────────────────────────────────────────────────────────── */
const ver = (fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')
  .match(/style\.css\?v=(\d+)/) || [, '1'])[1];

/* every town the client priced, plus every town we measured a price for */
const zoneBlk = src.match(/var ZONE_RATES = \[([\s\S]*?)\n {2}\];/)[1];
const priced = new Set();
for (const m of zoneBlk.matchAll(/'([^']+)'/g)) if (byName[m[1]]) priced.add(m[1]);
const measured = new Set(Object.keys(ALUF).map(k => k.split('|')[1]).filter(c => byName[c]));
const REGION_ALIASES = new Set(['גוש דן', 'השרון', 'השפלה', 'הגליל', 'הנגב', 'הצפון']);
const targets = [...new Set([...priced, ...measured])]
  .filter(n => !REGION_ALIASES.has(n))
  .sort((a, b) => a.localeCompare(b, 'he'));

BUILT = new Set(targets);

console.log(`ערים לבנייה: ${targets.length}  (גרסת CSS: v=${ver})`);
if (DRY) { targets.forEach((t, i) => console.log(`  ${String(i + 1).padStart(3)}. ${t} → /${slug(t)}`)); process.exit(0); }

/* Everything the footer names has to be known before the first page renders,
   or the pages built earliest ship a footer missing half its columns. */
const legalTargets = LEGAL_CITIES.filter(n => byName[n] && BUILT.has(n));
LEGAL_BUILT = legalTargets;

const routePairs = [];
for (let i = 0; i < ROUTE_CITIES.length; i++) {
  for (let j = i + 1; j < ROUTE_CITIES.length; j++) {
    const a = ROUTE_CITIES[i], b = ROUTE_CITIES[j];
    if (!byName[a] || !byName[b] || !BUILT.has(a) || !BUILT.has(b)) continue;
    routePairs.push([a, b]);
  }
}
routePairsRef = routePairs;

let written = 0;
for (const name of targets) {
  const city = byName[name];
  const dir = path.join(ROOT, slug(name));
  fs.mkdirSync(dir, { recursive: true });
  writePage(path.join(dir, 'index.html'), render(city, ver));
  written++;
}
console.log(`נכתבו ${written} דפים.`);

/* ── the hub ──────────────────────────────────────────────────────────────
   Every city page's breadcrumb points here, so it has to exist — but it earns
   its place on its own: it is the one page that links to all of them, which is
   how crawl equity reaches a page nobody links to from the home page. */
function renderHub() {
  const url = SITE + '/אזורי-שירות';
  const groups = {};
  for (const n of targets) (groups[regionOf(byName[n])] ||= []).push(n);

  const order = ['dan', 'sharon', 'shfela', 'jerusalem', 'south', 'north'];
  const blocks = order.filter(k => groups[k]?.length).map(k => `
      <section class="areas__group">
        <h2>${esc(REGIONS[k].label)} <span>${groups[k].length}</span></h2>
        <ul class="areas__list">
${groups[k].sort((a, b) => a.localeCompare(b, 'he'))
    .map(n => `          <li><a href="/${slug(n)}">${esc(n)}</a></li>`).join('\n')}
        </ul>
      </section>`).join('\n');

  const title = 'אזורי שירות — משלוחים בכל הארץ | רוקט משלוחים';
  const desc = `רוקט משלוחים פועלת ב־${targets.length} יישובים בכל הארץ. בחרו את היישוב שלכם וראו מחירי משלוח, זמני איסוף והשירותים הזמינים באזור.`;

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'CollectionPage', '@id': url + '#page', name: title, description: desc, url,
        isPartOf: { '@id': SITE + '/#business' } },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'ראשי', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: 'אזורי שירות', item: url } ] },
    ],
  };

  return shell({ title, desc, url, ver, schema, body: `
<main class="city areas">
  <div class="container">
    <nav class="crumbs" aria-label="מיקום בתוך האתר">
      <a href="/">ראשי</a><span aria-hidden="true">›</span>
      <span aria-current="page">אזורי שירות</span>
    </nav>

    <h1 class="city__h1">אזורי שירות<br><em>בכל הארץ.</em></h1>
    <p class="city__lead">
      אנחנו פועלים ב־<strong>${targets.length} יישובים</strong>. לכל אחד מהם יש דף עם
      מחירי המשלוח בפועל מאותו יישוב, זמני האיסוף באזור והשירותים הזמינים בו —
      כולל מסירה משפטית ומשלוחים לעסקים.
    </p>
    <div class="city__cta">
      ${SHOW_CALCULATOR ? '<a class="btn btn--primary btn--lg" href="/#calculator">חשבו מחיר משלוח</a>' : `${waDuo()}
      ${callDuo()}`}
    </div>
${blocks}
  </div>
</main>` });
}

/* sitemap — the two originals plus everything we just built */
for (const name of legalTargets) {
  const dir = path.join(ROOT, legalSlug(name));
  fs.mkdirSync(dir, { recursive: true });
  writePage(path.join(dir, 'index.html'), renderLegal(byName[name], ver));
}
console.log(`נכתבו ${legalTargets.length} דפי מסירה משפטית.`);

for (const sv of SERVICES) {
  const dir = path.join(ROOT, sv.s);
  fs.mkdirSync(dir, { recursive: true });
  writePage(path.join(dir, 'index.html'), renderService(sv, ver));
}
console.log(`נכתבו ${SERVICES.length} דפי שירות.`);


for (const [a, b] of routePairs) {
  const dir = path.join(ROOT, routeSlug(a, b));
  fs.mkdirSync(dir, { recursive: true });
  writePage(path.join(dir, 'index.html'), renderRoute(a, b, ver));
}
console.log(`נכתבו ${routePairs.length} דפי מסלול.`);

/* the home page gets the same menu, injected between markers so the city list
   lives in exactly one place and cannot drift between the two templates */
{
  const idx = path.join(ROOT, 'index.html');
  let html = fs.readFileSync(idx, 'utf8');
  const nl = html.includes('\r\n') ? '\r\n' : '\n';
  const put = (start, end, content) => {
    const re = new RegExp(start.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') +
                          '[\\s\\S]*?' + end.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (!re.test(html)) { console.error('סימון חסר ב-index.html: ' + start); process.exit(1); }
    html = html.replace(re, start + content.split('\n').join(nl) + end);
  };
  put('<!-- MEGA:START -->', '<!-- MEGA:END -->', megaMenu(BUILT));
  put('<!-- SVC:START -->', '<!-- SVC:END -->', servicesMenu());
  put('<!-- FNAV:START -->', '<!-- FNAV:END -->', footerLinks());
  /* the drawer version — same links, same disclosure, so "שירותים" behaves
     exactly like "אזורי שירות" beside it instead of scrolling the page */
  put('<!-- SVCM:START -->', '<!-- SVCM:END -->',
      servicesMenu().replace('class="mega mega--svc"', 'class="mega mega--mobile"')
                    .replace('mega__panel mega__panel--svc', 'mega__panel'));

  const mobile = `<details class="mega mega--mobile">
        <summary>אזורי שירות</summary>
        <div class="mega__panel">
          <div class="mega__grid">
${['dan', 'sharon', 'shfela', 'jerusalem', 'south', 'north'].map(k => {
    const list = MENU_CITIES[k].filter(c => BUILT.has(c));
    return !list.length ? '' : `            <div class="mega__col">
              <p class="mega__region">${esc(REGIONS[k].label)}</p>
              <ul>
${list.map(c => `                <li><a href="/${slug(c)}">${esc(c)}</a></li>`).join('\n')}
              </ul>
            </div>`;
  }).filter(Boolean).join('\n')}
          </div>
          <a class="mega__all" href="/אזורי-שירות">כל ${BUILT.size} אזורי השירות ←</a>
        </div>
      </details>`;
  put('<!-- MEGAM:START -->', '<!-- MEGAM:END -->', mobile);

  fs.writeFileSync(idx, calcSwap(html));
  console.log('התפריט הוזרק לדף הבית.');
  for (const f of ['404.html', 'privacy.html']) {
    const p = path.join(ROOT, f);
    fs.writeFileSync(p, calcSwap(fs.readFileSync(p, 'utf8')));
  }
  console.log(SHOW_CALCULATOR ? 'המחשבון מוצג.' : 'המחשבון מוסתר, וכל הקישורים אליו הוחלפו בוואטסאפ.');
}

/* /legal — the paid-campaign landing page for the legal service. Written
   through the same shell as everything else, so it carries the site's header,
   footer, menus, Google tag and track.js without a second copy of any of them.
   Its body is its own design; see tools/legal-landing.mjs for why it is a
   separate page from /מסירה-משפטית rather than a section inside it. */
{
  const dir = path.join(ROOT, 'legal');
  fs.mkdirSync(dir, { recursive: true });
  /* The fleet and the Google reviews are lifted out of the home page rather
     than written a second time, so the two pages cannot drift: a new review
     or a changed vehicle lands on both. Three things are adjusted on the way:
     asset paths become absolute (this page lives one directory down), the
     'reveal' class goes (it is opacity:0 until app.js adds .in, and this page
     does not load app.js), and the fleet's sub-line stops pointing at a
     calculator this page does not have. */
  const home = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
  const lift = (cls, label) => {
    const m = home.match(new RegExp('<section class="[^"]*\\b' + cls + '\\b[^"]*"[\\s\\S]*?<\\/section>'));
    if (!m) { console.error('לא נמצא בדף הבית: ' + label); process.exit(1); }
    return m[0]
      .replace(/(src|srcset)="assets\//g, '$1="/assets/')
      .replace(/(class="[^"]*?)\s+reveal(?=[\s"])/g, '$1');
  };
  /* the home sub-line has two wordings (calculator on or off); either one is swapped out */
  const FLEET_SUB_RE = /הרכבים והשליחים — שלנו\. בוחרים את הרכב המתאים[^<]*/;
  let fleet = lift('fleet2', 'צי הרכבים');
  if (!FLEET_SUB_RE.test(fleet)) { console.error('שורת המשנה של צי הרכבים השתנתה — עדכנו את FLEET_SUB_RE'); process.exit(1); }
  fleet = fleet.replace(FLEET_SUB_RE,'הרכבים והשליחים — שלנו, לא קבלן משנה. מסמך דחוף יוצא בקטנוע, ארגזי תיקים ברכב פרטי, ומעבר משרד — במסחרית.');
  const reviews = lift('proof2', 'הביקורות');

  writePage(path.join(dir, 'index.html'), renderLegalLanding({
    shell, esc, SITE, WA, TEL, legalCities: legalTargets, legalSlug, ver,
    sections: { fleet, reviews },
  }));
  console.log('דף הנחיתה /legal נכתב.');

  /* /business — the business-account landing page. Same lift, its own fleet
     sub-line: the home one points at the calculator, which this page does
     not carry either. */
  const bizDir = path.join(ROOT, 'business');
  fs.mkdirSync(bizDir, { recursive: true });
  let bizFleet = lift('fleet2', 'צי הרכבים');
  bizFleet = bizFleet.replace(FLEET_SUB_RE,'הרכבים והשליחים שלנו, לא קבלן משנה. מעטפה יוצאת בקטנוע, ארגזים ברכב פרטי, וסחורה למחסן במסחרית.');
  writePage(path.join(bizDir, 'index.html'), renderBusinessLanding({
    shell, esc, SITE, WA, TEL, ver,
    /* the reviews sub-line without its dash; the quotes themselves stay as written */
    sections: { fleet: bizFleet, reviews: reviews.replace('מגוגל — לא ערכנו', 'מגוגל, לא ערכנו') },
  }));
  console.log('דף החשבון העסקי /business נכתב.');
}

const hubDir = path.join(ROOT, 'אזורי-שירות');
fs.mkdirSync(hubDir, { recursive: true });
writePage(path.join(hubDir, 'index.html'), renderHub());
console.log('דף אזורי השירות נכתב.');

const today = new Date().toISOString().slice(0, 10);
const entries = [
  { loc: SITE + '/', pri: '1.0', freq: 'weekly' },
  { loc: SITE + '/אזורי-שירות', pri: '0.9', freq: 'monthly' },
  { loc: SITE + '/legal', pri: '0.9', freq: 'monthly' },
  { loc: SITE + '/business', pri: '0.9', freq: 'monthly' },
  ...SERVICES.map(sv => ({ loc: SITE + '/' + sv.s, pri: '0.9', freq: 'monthly' })),
  ...routePairs.map(([a, b]) => ({ loc: SITE + '/' + routeSlug(a, b), pri: '0.9', freq: 'monthly' })),
  ...legalTargets.map(n => ({ loc: SITE + '/' + legalSlug(n), pri: '0.9', freq: 'monthly' })),
  ...targets.map(n => ({ loc: SITE + '/' + slug(n), pri: '0.8', freq: 'monthly' })),
  { loc: SITE + '/privacy.html', pri: '0.3', freq: 'yearly' },
];
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'),
`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map(e => `  <url>
    <loc>${e.loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${e.freq}</changefreq>
    <priority>${e.pri}</priority>
  </url>`).join('\n')}
</urlset>
`);
console.log(`sitemap.xml עודכן: ${entries.length} כתובות.`);

/* With the calculator off, no published page may still point at it. */
if (!SHOW_CALCULATOR && !DRY) {
  const left = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name.startsWith('.') || ['node_modules', 'dist', 'tools'].includes(e.name)) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.html') && /href="[^"]*#calculator"/.test(fs.readFileSync(p, 'utf8'))) left.push(path.relative(ROOT, p));
    }
  };
  walk(ROOT);
  if (left.length) { console.error('נשארו קישורים למחשבון ב: ' + left.join(', ')); process.exit(1); }
  console.log('אין קישורים למחשבון באף עמוד.');
}

/* With prices off, no published page may show a shekel figure. The calculator
   section on the home page is hidden and computes its own, so it is skipped. */
if (!SHOW_PRICES && !DRY) {
  const left = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name.startsWith('.') || ['node_modules', 'dist', 'tools', 'assets'].includes(e.name)) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.html')) {
        const h = fs.readFileSync(p, 'utf8').replace(/<section class="section calc-section"[\s\S]*?<\/section>/, '');
        if (/[0-9][0-9,.]*\s?₪|₪\s?[0-9]|"price"\s*:/.test(h)) left.push(path.relative(ROOT, p));
      }
    }
  };
  walk(ROOT);
  if (left.length) { console.error('נשארו מחירים ב: ' + left.join(', ')); process.exit(1); }
  console.log('אין מחירים באף עמוד.');
}
