// Browser tests for the Michelin page. The network is not needed (map calls go to a small stand-in for
// Leaflet in stub-leaflet.js).
//
//   node _src/michelin/build.mjs && node _src/michelin/test/run.mjs
//
// Most checks run on a page built from test/fixture.json, a frozen copy of the data (63 restaurants), so
// they keep passing as data.json grows. The last section checks the real built site.
//
// Needs Playwright (`npm i playwright`, or set PLAYWRIGHT_DIR to a node_modules folder that has it).
// Set CHROME_PATH to use an installed Chrome instead of Playwright's own browser.
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..', '..');
const require = createRequire(process.env.PLAYWRIGHT_DIR ? join(process.env.PLAYWRIGHT_DIR, '/') : import.meta.url);
const { chromium } = require('playwright');
const TMP = mkdtempSync(join(tmpdir(), 'michelin-test-'));
const SHOTS = join(TMP, 'shots') + '/';
mkdirSync(SHOTS, { recursive: true });
const url = (...parts) => pathToFileURL(join(root, ...parts)).href;
execFileSync(process.execPath, [join(here, '..', 'build.mjs'), '--data', join(here, 'fixture.json'), '--editable', join(TMP, 'fixture', 'michelin.html'), '--published', join(TMP, 'fixture', 'index.html')]);
const FILE = pathToFileURL(join(TMP, 'fixture', 'michelin.html')).href;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
const results = [];
const ok = (name, cond, extra = '') => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); };
const txt = (page, sel) => page.$eval(sel, e => e.textContent.trim());

async function open(opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1440, height: 900 }, colorScheme: opts.dark ? 'dark' : 'light', acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push('console: ' + m.text()); });
  if (opts.stub) {
    await page.route('**/leaflet.js', r => r.fulfill({ path: join(here, 'stub-leaflet.js'), contentType: 'text/javascript' }));
        await page.route('**/*.css', r => r.fulfill({ body: '', contentType: 'text/css' }));
  }
  await page.goto(opts.url || FILE);
  await page.waitForTimeout(600);
  return { ctx, page, errors };
}

// ---------- 1. numbers ----------
{
  const { ctx, page, errors } = await open();
  ok('headline', (await txt(page, '#headline')) === '63 restaurants, 115 stars.', await txt(page, '#headline'));
  ok('subline', (await txt(page, '#subline')) === '9 countries and regions, 2016 to 2026.', await txt(page, '#subline'));
  const chips = await page.$$eval('#legend .chip', els => els.map(e => e.textContent.trim()));
  ok('star chips', chips.join('|') === '3 stars63|2 stars20|1 star32', chips.join('|'));
  const countries = await page.$$eval('.crow', els => els.map(e => e.getAttribute('aria-label')));
  const expect = ['United States: 34 restaurants, 56 stars', 'Japan: 10 restaurants, 21 stars', 'China: 5 restaurants, 8 stars', 'United Kingdom: 4 restaurants, 8 stars', 'Canada: 4 restaurants, 4 stars', 'France: 3 restaurants, 9 stars', 'Italy: 1 restaurant, 3 stars', 'Spain: 1 restaurant, 3 stars', 'Taiwan: 1 restaurant, 3 stars'];
  ok('countries match Notion header', JSON.stringify([...countries].sort()) === JSON.stringify([...expect].sort()), JSON.stringify(countries));
  const caps = await page.$$eval('.col', els => els.map(e => e.querySelector('.y4').textContent + ':' + e.querySelector('.cap').textContent + '/' + e.querySelectorAll('.seg').length));
  ok('chart columns', caps.length === 11, caps.join(' '));
  ok('rows listed', (await page.$$('.row')).length === 63);
  ok('progress goals', (await page.$$eval('#goals .pg', els => els.map(e => e.querySelector('h3').textContent + ' ' + e.querySelector('.pg-num').textContent + ' / ' + e.querySelector('.pg-note').textContent).join(' | '))) === 'Stars 115 of 150 / 35 to go | Three-star restaurants 21 of 25 / 4 to go | Countries and regions 9 of 10 / 1 to go', await page.$$eval('#goals .pg', els => els.map(e => e.textContent).join(' | ')));
  ok('progress collections', (await page.$$eval('#colls .pg', els => els.map(e => e.querySelector('.pg-num').textContent + ':' + e.querySelectorAll('.blk.on').length + '/' + e.querySelectorAll('.blk').length).join(' | '))) === '8 of 16:8/16 | 4 of 11:4/11', await page.$$eval('#colls .pg', els => els.map(e => e.querySelector('.pg-num').textContent).join(' | ')));
  ok('progress lists what is left', /Still to visit: Atelier Crenn, Californios, Eleven Madison Park, Enclos, Per Se, Providence, Smyth, Sushi Sho\.$/.test(await txt(page, '#colls .pg .pg-note')), await txt(page, '#colls .pg .pg-note'));
  await page.screenshot({ path: SHOTS + 'desktop-progress.png', fullPage: true });
  await page.click('#colls .blk.on[title="Benu"]');
  ok('progress block selects the restaurant', (await txt(page, 'li.is-sel .nm')).startsWith('Benu'));
  await page.click('.row[data-id="r30"]');
  ok('country table shows both numbers', (await page.$$eval('.crow', els => els.slice(0, 2).map(e => [...e.querySelectorAll('.cnum')].map(x => x.textContent).join('/')).join(' '))) === '34/56 10/21');
  ok('default measure: stars', (await txt(page, '#yearTitle')) === 'Stars by year' && (await page.$$eval('.col .cap', els => els.map(e => e.textContent).join(','))) === '3,1,8,3,,2,15,16,29,28,10');
  await page.click('#metric [data-metric="restaurants"]');
  ok('measure: restaurants', (await txt(page, '#yearTitle')) === 'Restaurants by year' && (await page.$$eval('.col .cap', els => els.map(e => e.textContent).join(','))) === '3,1,6,3,,2,10,6,15,11,6', await page.$$eval('.col .cap', els => els.map(e => e.textContent).join(',')));
  ok('measure: chips follow', (await page.$$eval('#legend .chip', els => els.map(e => e.textContent.trim()).join('|'))) === '3 stars21|2 stars10|1 star32');
  ok('measure: country order by restaurants', (await page.$$eval('.crow .cname', els => els.slice(0, 4).map(e => e.textContent).join(','))) === 'United States,Japan,China,United Kingdom', await page.$$eval('.crow .cname', els => els.slice(0, 4).map(e => e.textContent).join(',')));
  await page.screenshot({ path: SHOTS + 'desktop-restaurants.png' });
  await page.click('#metric [data-metric="stars"]');
  ok('map fallback shown when offline', /The map didn't load/.test(await txt(page, '#mapmsg')));
  ok('edit controls visible', await page.isVisible('#addBtn'));
  await page.screenshot({ path: SHOTS + 'desktop-top.png' });
  await page.screenshot({ path: SHOTS + 'desktop-full.png', fullPage: true });

  // ---------- 2. filters ----------
  await page.click('.chip[data-stars="3"]');
  ok('filter 3 stars', (await txt(page, '#summary')) === '21 of 63 restaurants, 63 stars', await txt(page, '#summary'));
  ok('chip keeps focus', await page.evaluate(() => document.activeElement.matches('.chip[data-stars="3"]')));
  await page.click('.crow[data-value="Japan"]');
  ok('filter 3 stars + Japan', (await txt(page, '#summary')).startsWith('4 of 63 restaurants, 12 stars'), await txt(page, '#summary'));
  ok('country select synced', (await page.$eval('#fCountry', e => e.value)) === 'Japan');
  const cities = await page.$$eval('#fCity option', els => els.map(e => e.value));
  ok('city options limited to Japan', cities.join(',') === ',Tokyo,Osaka', cities.join(','));
  await page.click('#clearBtn');
  await page.click('.yr[data-year="2024"]');
  ok('filter year 2024', (await txt(page, '#summary')).startsWith('15 of 63 restaurants, 29 stars'), await txt(page, '#summary'));
  ok('dimmed segments', (await page.$$('.seg.is-dim')).length === 48);
  await page.click('#clearBtn');
  await page.fill('#q', 'sushi');
  await page.waitForTimeout(250);
  ok('search sushi', (await txt(page, '#summary')).startsWith('6 of 63 restaurants, 6 stars'), await txt(page, '#summary'));
  await page.fill('#q', 'atsushi'); await page.waitForTimeout(250);
  ok('search by chef', (await txt(page, '#summary')).startsWith('2 of 63'), await txt(page, '#summary'));
  await page.fill('#q', 'helene'); await page.waitForTimeout(250);
  ok('search ignores accents', (await txt(page, '#summary')).startsWith('1 of 63'), await txt(page, '#summary'));
  await page.fill('#q', '唐'); await page.waitForTimeout(250);
  ok('search Chinese names', (await txt(page, '#summary')).startsWith('1 of 63'), await txt(page, '#summary'));
  await page.fill('#q', 'tokyo japanese'); await page.waitForTimeout(250);
  ok('search several words', (await txt(page, '#summary')).startsWith('4 of 63'), await txt(page, '#summary'));
  await page.fill('#q', 'zzzz'); await page.waitForTimeout(250);
  ok('empty state', /No restaurants match/.test(await txt(page, '#list')));
  await page.click('#list [data-act="clear"]');
  ok('cleared', (await txt(page, '#summary')) === '63 restaurants, 115 stars');
  for (const s of ['year', 'stars', 'cuisine', 'name', 'place']) { await page.selectOption('#fSort', s); ok('sort ' + s, (await page.$$('.row')).length === 63); }

  // ---------- 2b. cuisine, favorites, map link ----------
  ok('every restaurant has a cuisine', (await page.$$eval('.row .cu', els => els.filter(e => !e.textContent.trim()).length)) === 0);
  await page.click('#facet [data-facet="cuisine"]');
  ok('breakdown by cuisine', (await txt(page, '#facetTitle')) === 'By cuisine' && (await page.$$eval('.crow .cname', els => els.map(e => e.textContent).join(','))).startsWith('French,'), await page.$$eval('.crow', els => els.map(e => e.getAttribute('aria-label')).join(' | ')));
  await page.click('.crow[data-value="Korean"]');
  ok('filter by cuisine', (await txt(page, '#summary')) === '5 of 63 restaurants, 7 stars' && (await page.$eval('#fCuisine', e => e.value)) === 'Korean', await txt(page, '#summary'));
  await page.screenshot({ path: SHOTS + 'desktop-cuisine.png' });
  await page.click('#clearBtn');
  await page.click('#facet [data-facet="country"]');
  ok('favorites chip shown, two favorites in data', await page.isVisible('#fFav') && (await page.$$('.row .heart')).length === 2);
  await page.click('.row[data-id="r39"]');
  ok('google maps link', (await page.$eval('li.is-sel .row-acts a', e => e.href)) === 'https://www.google.com/maps/search/?api=1&query=The%20French%20Laundry%2C%20Bay%20Area%2C%20United%20States', await page.$eval('li.is-sel .row-acts a', e => e.href));
  await page.click('li.is-sel [data-act="fav"]');
  ok('favorite marked', (await page.$$('li.is-sel .nm .heart')).length === 1 && await page.isVisible('#fFav') && (await page.$eval('li.is-sel [data-act="fav"]', e => e.getAttribute('aria-pressed'))) === 'true');
  await page.click('#fFav');
  ok('filter favorites', (await txt(page, '#summary')) === '3 of 63 restaurants, 7 stars', await txt(page, '#summary'));
  await page.screenshot({ path: SHOTS + 'desktop-fav.png' });
  await page.click('#clearBtn');
  await page.click('li.is-sel [data-act="fav"]');
  ok('favorite removed', (await page.$$('.row .heart')).length === 2);
  await page.click('.row[data-id="r39"]');

  // ---------- 3. select ----------
  await page.click('.row[data-id="r20"]');
  ok('row selected with actions', (await page.$eval('.row[data-id="r20"]', e => e.getAttribute('aria-pressed'))) === 'true' && await page.isVisible('li.is-sel [data-act="edit"]'));
  ok('no estimate sentence anywhere', !(await page.evaluate(() => /estimated from the address/.test(document.documentElement.outerHTML))));
  ok('chart segment marked', (await page.$$('.seg.is-sel')).length === 1);
  await page.screenshot({ path: SHOTS + 'desktop-selected.png' });
  await page.hover('.seg[data-id="r53"]');
  ok('tooltip', /Le Bernardin/.test(await txt(page, '#tip')), await txt(page, '#tip'));
  await page.screenshot({ path: SHOTS + 'desktop-tooltip.png' });

  // ---------- 4. add / edit / delete ----------
  await page.evaluate(() => scrollTo(0, 0));
  await page.click('#addBtn');
  await page.click('#form button[type=submit]');
  ok('validation message', /Enter the restaurant name/.test(await txt(page, '#formErr')));
  await page.fill('#form [name=name]', 'Test <b>Bistro</b>');
  await page.check('#form [name=stars][value="2"]', { force: true });
  await page.fill('#form [name=city]', 'Seattle');
  await page.fill('#form [name=country]', 'United States');
  await page.fill('#form [name=year]', '2026');
  await page.fill('#form [name=cuisine]', 'French');
  await page.fill('#form [name=chef]', 'Jane Doe');
  await page.check('#form [name=fav]');
  await page.fill('#form [name=notes]', 'note line');
  await page.screenshot({ path: SHOTS + 'dialog.png' });
  await page.click('#form button[type=submit]');
  ok('added', (await txt(page, '#headline')) === '64 restaurants, 117 stars.', await txt(page, '#headline'));
  ok('progress follows the data', (await txt(page, '#goals .pg .pg-num')) === '117 of 150');
  ok('html escaped', (await txt(page, 'li.is-sel .nm')).startsWith('Test <b>Bistro</b>') && !(await page.$('li.is-sel .nm b')));
  ok('chef and notes shown in row', (await page.$$eval('li.is-sel .nt', els => els.map(e => e.textContent).join('|'))) === 'Jane Doe|note line' && (await page.$$('li.is-sel .nm .heart')).length === 1);
  ok('chefs shown for existing rows', (await page.$$eval('.row .nt:not(.note)', els => els.length)) === 64, String(await page.$$eval('.row .nt:not(.note)', els => els.length)));
  await page.reload(); await page.waitForTimeout(400);
  ok('persisted after reload', (await txt(page, '#headline')) === '64 restaurants, 117 stars.');
  await page.fill('#q', 'Bistro'); await page.waitForTimeout(250);
  await page.click('.row');
  await page.click('li.is-sel [data-act="edit"]');
  ok('edit prefilled', (await page.$eval('#form [name=name]', e => e.value)) === 'Test <b>Bistro</b>' && (await page.$eval('#form [name=stars]:checked', e => e.value)) === '2' && (await page.$eval('#form [name=chef]', e => e.value)) === 'Jane Doe' && (await page.$eval('#form [name=fav]', e => e.checked)) === true);
  await page.fill('#form [name=lat]', '47.61'); await page.fill('#form [name=lng]', '-122.33');
  await page.check('#form [name=stars][value="3"]', { force: true });
  await page.click('#form button[type=submit]');
  ok('edited', (await txt(page, '#headline')) === '64 restaurants, 118 stars.', await txt(page, '#headline'));

  // ---------- 5. publish export ----------
  await page.click('#dataBtn');
  await page.screenshot({ path: SHOTS + 'menu.png' });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-do="publish"]')]);
  await dl.saveAs(join(TMP, 'index.html'));
  ok('publish filename', dl.suggestedFilename() === 'index.html');
  const [dl2] = await Promise.all([page.waitForEvent('download'), (async () => { await page.click('#dataBtn'); await page.click('[data-do="export"]'); })()]);
  await dl2.saveAs(join(TMP, 'backup.json'));

  // delete + undo
  await page.click('li.is-sel [data-act="delete"]');
  ok('deleted', (await txt(page, '#headline')) === '63 restaurants, 115 stars.');
  await page.click('#toast button');
  ok('undo delete', (await txt(page, '#headline')) === '64 restaurants, 118 stars.');
  // reset + import
  await page.click('#dataBtn'); await page.click('[data-do="reset"]');
  ok('reset', (await txt(page, '#headline')) === '63 restaurants, 115 stars.');
  await page.setInputFiles('#importFile', join(TMP, 'backup.json'));
  await page.waitForTimeout(300);
  ok('import', (await txt(page, '#headline')) === '64 restaurants, 118 stars.', await txt(page, '#toast'));
  await page.click('#dataBtn'); await page.click('[data-do="reset"]');
  ok('no js errors (main)', errors.length === 0, errors.join(' || '));
  await ctx.close();
}

// ---------- 6. exported, read-only site ----------
{
  const { ctx, page, errors } = await open({ url: pathToFileURL(join(TMP, 'index.html')).href });
  ok('published: data carried', (await txt(page, '#headline')) === '64 restaurants, 118 stars.', await txt(page, '#headline'));
  ok('published: progress carried', (await page.$$('#colls .pg')).length === 2 && (await page.$$('#goals .pg')).length === 3);
  ok('published: add hidden', !(await page.isVisible('#addBtn')) && !(await page.isVisible('#dataBtn')));
  await page.fill('#q', 'Bistro'); await page.waitForTimeout(250); await page.click('.row');
  ok('published: no edit buttons', !(await page.isVisible('li.is-sel [data-act="edit"]')));
  ok('published: no js errors', errors.length === 0, errors.join(' || '));
  await ctx.close();
  const e2 = await open({ url: pathToFileURL(join(TMP, 'index.html')).href + '?edit=1' });
  ok('published + ?edit=1 shows add', await e2.page.isVisible('#addBtn'));
  await e2.ctx.close();
}

// ---------- 7. map code paths against a Leaflet stub ----------
{
  const { ctx, page, errors } = await open({ stub: true });
  const calls = () => page.evaluate(() => window.__L.map(c => c[0]));
  const marks = () => page.evaluate(() => window.__layer._l.map(m => ({ r: m.o.radius, tip: m.tip, fill: m.o.fillColor, interactive: m.o.interactive !== false, html: m.o.icon ? m.o.icon.html : '' })));
  ok('stub: map initialised', (await calls()).includes('map') && (await calls()).includes('fitBounds'), (await calls()).join(','));
  ok('stub: esri tiles + basemap switcher', await page.evaluate(() => window.__L.some(c => c[0] === 'tiles' && /World_Light_Gray_Base/.test(c[1])) && window.__L.some(c => c[0] === 'layersControl' && c[1] === 'Simple+Streets') && !window.__L.some(c => c[0] === 'tiles' && /carto/.test(c[1]))));
  ok('stub: message hidden', !(await page.isVisible('#mapmsg')));
  let m = await marks();
  const total = m.reduce((s, x) => s + (/(\d+) restaurants?,/.test(x.tip) ? +x.tip.match(/(\d+) restaurants?,/)[1] : 1), 0);
  ok('stub: world view groups nearby restaurants', m.length < 30 && total === 63, m.length + ' marks / ' + total);
  ok('stub: bubble tooltips name the place', m.some(x => /<b>Osaka and Tokyo<\/b><br>10 restaurants, 21 stars/.test(x.tip)), m.map(x => x.tip).filter(t => /restaurants/.test(t)).join(' | '));
  ok('stub: group circles show their count', m.filter(x => x.html).length > 3 && m.filter(x => x.html).every(x => new RegExp('>' + x.tip.match(/(\d+) restaurants?,/)[1] + '</div>').test(x.html) && /text-align:center/.test(x.html) && !/var\(/.test(x.html)), JSON.stringify(m.find(x => x.html)));
  ok('stub: single dots carry no number', m.filter(x => !x.html).every(x => x.r >= 6 && x.r <= 8));
  ok('stub: street layer is keyless Esri', await page.evaluate(() => window.__L.some(c => c[0] === 'tiles' && /World_Street_Map/.test(c[1])) && !window.__L.some(c => c[0] === 'tiles' && /openstreetmap\.org/.test(c[1]))));
  ok('stub: colors resolved', m.every(x => /^#|^rgb/.test(x.fill || '#')), JSON.stringify(m[0]));
  // bubble click zooms in
  await page.evaluate(() => window.__layer._l.find(x => /New York/.test(x.tip) && /restaurants/.test(x.tip)).onclick());
  ok('stub: bubble click zooms in', await page.evaluate(() => { const c = window.__L[window.__L.length - 1]; return c[0] === 'flyTo' && c[2] === 13; }), JSON.stringify(await page.evaluate(() => window.__L[window.__L.length - 1])));
  m = await marks();
  ok('stub: zoomed in shows single dots', m.some(x => /<b>Le Bernardin<\/b>/.test(x.tip) && x.r === 8), m.map(x => x.tip).slice(0, 5).join(' | '));
  await page.evaluate(() => window.__layer._l.find(x => /Le Bernardin/.test(x.tip)).onclick());
  ok('stub: dot click selects row + popup', (await txt(page, 'li.is-sel .nm')).startsWith('Le Bernardin') && await page.evaluate(() => window.__L.some(c => c[0] === 'popup' && /Le Bernardin/.test(c[1]))));
  ok('stub: halo ring drawn', (await marks()).some(x => !x.interactive && x.r === 13));
  await page.click('.crow[data-value="Spain"]');
  ok('stub: single result setView', await page.evaluate(() => window.__L.some(c => c[0] === 'setView' && c[2] === 13)));
  await page.click('#clearBtn');
  await page.click('.row[data-id="r20"]');
  ok('stub: row click flies + opens popup', await page.evaluate(() => { const l = window.__L; return l.some(c => c[0] === 'popup' && /Myojaku/.test(c[1])) && l[l.length - 1][0] === 'flyTo'; }));
  await page.click('li.is-sel [data-act="edit"]');
  await page.click('#pickBtn');
  ok('stub: pick bar', await page.isVisible('#pickbar'));
  await page.evaluate(() => window.__map._fire('click', { latlng: { lat: 37.5, lng: -122.25 } }));
  ok('stub: picked coords filled', (await page.$eval('#form [name=lat]', e => e.value)) === '37.50000' && await page.evaluate(() => document.querySelector('#dlg').open));
  await page.click('#cancelBtn');
  await page.evaluate(() => window.__map._fire('baselayerchange', { name: 'Streets', layer: {} }));
  ok('stub: basemap choice saved', (await page.evaluate(() => localStorage.getItem('michelin-basemap'))) === 'Streets');
  await page.evaluate(() => localStorage.removeItem('michelin-basemap'));
  ok('stub: no js errors', errors.length === 0, errors.join(' || '));
  await ctx.close();
}

// ---------- 8. mobile + dark screenshots ----------
{
  const { ctx, page, errors } = await open({ viewport: { width: 390, height: 844 } });
  await page.screenshot({ path: SHOTS + 'mobile-top.png' });
  await page.screenshot({ path: SHOTS + 'mobile-full.png', fullPage: true });
  ok('mobile: no horizontal overflow', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(await page.evaluate(() => document.documentElement.scrollWidth)));
  await page.click('.viewsw [data-view="map"]');
  ok('mobile: map view', await page.isVisible('#mapwrap') && !(await page.isVisible('#list')));
  ok('mobile: no js errors', errors.length === 0, errors.join(' || '));
  await ctx.close();
  const d = await open({ dark: true });
  await d.page.screenshot({ path: SHOTS + 'dark-top.png' });
  await d.ctx.close();
}
// ---------- 9. small screens: only the last toolbar row stays pinned ----------
{
  const { ctx, page, errors } = await open({ viewport: { width: 390, height: 844 } });
  const before = await page.$eval('#toolbar', e => e.offsetHeight);
  await page.evaluate(() => scrollTo(0, document.querySelector('.explore').offsetTop + 600));
  await page.waitForTimeout(200);
  const pinned = await page.evaluate(() => { const r = document.querySelector('#toolbar').getBoundingClientRect(), q = document.querySelector('#q').getBoundingClientRect(), v = document.querySelector('.viewsw').getBoundingClientRect(); return { bottom: Math.round(r.bottom), searchGone: q.bottom <= 0, toggleVisible: v.top >= 0 && v.bottom <= r.bottom }; });
  ok('small: pinned toolbar is one row', pinned.bottom < 70 && pinned.bottom < before / 2 && pinned.searchGone && pinned.toggleVisible, JSON.stringify({ before, ...pinned }));
  await page.screenshot({ path: SHOTS + 'mobile-pinned.png' });
  await page.click('#toFilters');
  await page.waitForTimeout(700);
  ok('small: Filters brings the search back', await page.evaluate(() => { const q = document.querySelector('#q').getBoundingClientRect(); return q.top >= 0 && q.bottom <= innerHeight && document.activeElement.id === 'q'; }));
  ok('small: no js errors', errors.length === 0, errors.join(' || '));
  await ctx.close();
  const d = await open();
  ok('wide: toolbar pinned whole', (await d.page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--tb-hide').trim())) === '0px' && !(await d.page.isVisible('#toFilters')));
  await d.ctx.close();
}

// ---------- 10. the built site: homepage and published page ----------
{
  for (const [name, viewport] of [['wide', { width: 1280, height: 800 }], ['small', { width: 390, height: 844 }]]) {
    const h = await open({ url: url('index.html'), viewport });
    ok(`site ${name}: homepage links to the page`, (await h.page.$eval('.pages a', e => e.getAttribute('href'))) === 'michelin/' && !(await h.page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) && h.errors.length === 0);
    await h.ctx.close();
    const p = await open({ url: url('michelin', 'index.html'), viewport });
    ok(`site ${name}: published page is read-only`, (await p.page.$$('.row')).length > 0 && !(await p.page.isVisible('#addBtn')) && await p.page.isVisible('.brand a.home') && !(await p.page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) && p.errors.length === 0, p.errors.join(' || '));
    ok(`site ${name}: share tags filled in`, await p.page.evaluate(() => { const d = document.querySelector('meta[property="og:description"]').content; return /^\d+ Michelin-starred restaurants visited, \d+ stars/.test(d) && !!document.querySelector('link[rel="icon"]') && /og\.png$/.test(document.querySelector('meta[property="og:image"]').content); }));
    await p.ctx.close();
  }
}

await browser.close();
console.log(results.join('\n'));
console.log('Screenshots: ' + SHOTS);
const failed = results.some(r => r.startsWith('FAIL'));
console.log(failed ? '\nSOME FAILED' : '\nALL PASSED');
process.exitCode = failed ? 1 : 0;
