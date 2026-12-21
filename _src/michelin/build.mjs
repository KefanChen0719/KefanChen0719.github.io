// Builds the Michelin page from template.html + data.json.
//   node _src/michelin/build.mjs
// Optional, used by the tests: --data <file> --editable <file> --published <file>
// Writes:
//   michelin/index.html         read-only page that GitHub Pages serves at /michelin/
//   _src/michelin/michelin.html editable copy to open locally (adds Add / Edit / Data controls)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const template = readFileSync(join(here, 'template.html'), 'utf8');
const arg = name => { const i = process.argv.indexOf('--' + name); return i > -1 ? process.argv[i + 1] : null; };
const dataFile = arg('data') || join(here, 'data.json');
const editableFile = arg('editable') || join(here, 'michelin.html');
const publishedFile = arg('published') || join(root, 'michelin', 'index.html');
const raw = JSON.parse(readFileSync(dataFile, 'utf8'));
const restaurants = Array.isArray(raw) ? raw : raw.restaurants;
if (!Array.isArray(restaurants) || !restaurants.length) throw new Error('data.json has no restaurants');
if (!template.includes('__SEED__')) throw new Error('template.html is missing the __SEED__ placeholder');

const exportedAt = new Date().toISOString();
const starTotal = restaurants.reduce((sum, r) => sum + r.stars, 0);
const countries = new Set(restaurants.map(r => r.country).filter(Boolean)).size;
const summary = `${restaurants.length} Michelin-starred restaurants visited, ${starTotal} stars, ${countries} countries and regions. By year, place, cuisine and chef, with a map.`;
const page = readonly => template.replaceAll('__SUMMARY__', summary).replace('__SEED__', () =>
  JSON.stringify({ version: 1, exportedAt, readonly, goals: raw.goals || [], collections: raw.collections || [], restaurants }).replace(/</g, '\\u003c'));

for (const f of [editableFile, publishedFile]) mkdirSync(dirname(f), { recursive: true });
writeFileSync(publishedFile, page(true));
writeFileSync(editableFile, page(false));

const stars = restaurants.reduce((sum, r) => sum + r.stars, 0);
console.log(`Built ${restaurants.length} restaurants, ${stars} stars.`);
