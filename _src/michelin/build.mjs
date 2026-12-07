// Builds the Michelin page from template.html + data.json.
//   node _src/michelin/build.mjs
// Writes:
//   michelin/index.html         read-only page that GitHub Pages serves at /michelin/
//   _src/michelin/michelin.html editable copy to open locally (adds Add / Edit / Data controls)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const template = readFileSync(join(here, 'template.html'), 'utf8');
const raw = JSON.parse(readFileSync(join(here, 'data.json'), 'utf8'));
const restaurants = Array.isArray(raw) ? raw : raw.restaurants;
if (!Array.isArray(restaurants) || !restaurants.length) throw new Error('data.json has no restaurants');
if (!template.includes('__SEED__')) throw new Error('template.html is missing the __SEED__ placeholder');

const exportedAt = new Date().toISOString();
const page = readonly => template.replace('__SEED__', () =>
  JSON.stringify({ version: 1, exportedAt, readonly, goals: raw.goals || [], collections: raw.collections || [], restaurants }).replace(/</g, '\\u003c'));

mkdirSync(join(root, 'michelin'), { recursive: true });
writeFileSync(join(root, 'michelin', 'index.html'), page(true));
writeFileSync(join(here, 'michelin.html'), page(false));

const stars = restaurants.reduce((sum, r) => sum + r.stars, 0);
console.log(`Built ${restaurants.length} restaurants, ${stars} stars.`);
