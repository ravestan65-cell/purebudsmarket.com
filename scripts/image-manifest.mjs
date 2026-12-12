#!/usr/bin/env node
/**
 * Regenerates src/data/images.json — the map of product slug → local image
 * path for every photo that has been pulled into public/images/products/.
 *
 * src/data/products.ts consults this at build time and swaps the supplier
 * hot-link for the local file wherever one exists, so a product whose photo
 * has been harvested is served from our own origin and one that has not
 * still falls back to the supplier URL.
 *
 *   node scripts/image-manifest.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIR = path.join(ROOT, 'public', 'images', 'products');
const OUT = path.join(ROOT, 'src', 'data', 'images.json');

const map = {};
if (fs.existsSync(DIR)) {
  for (const f of fs.readdirSync(DIR).sort()) {
    const m = f.match(/^([a-z0-9-]+)\.(jpe?g|png|webp|gif|avif)$/i);
    if (!m) continue;
    map[m[1]] = `/images/products/${f}`;
  }
}

fs.writeFileSync(OUT, JSON.stringify(map, null, 0) + '\n');
console.log(`${Object.keys(map).length} local product images → ${path.relative(ROOT, OUT)}`);
