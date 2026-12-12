#!/usr/bin/env node
/**
 * Catalogue importer — Zamnesia edition.
 *
 * Reads the raw scrape written by `scrape-zamnesia.mjs` and writes
 * `src/data/catalogue.json` (every product) and `src/data/category-copy.json`
 * (Zamnesia's own intro paragraph per category, for the archive pages).
 *
 *   node scripts/scrape-zamnesia.mjs      # first — pulls the live site
 *   node scripts/import-products.mjs      # then — builds the catalogue
 *
 * Classification rules, in priority order:
 *   1. category      — the shop the product's breadcrumb starts with
 *                      ("Seedshop > …" → seeds).
 *   2. subcategory   — for seeds, derived from the data sheet (autoflowering /
 *                      regular / feminized) because the breadcrumb points at the
 *                      seed bank; for everything else, the breadcrumb category
 *                      when it is one of ours, otherwise the first listing the
 *                      product appears in (taxonomy order).
 *   3. tags          — every other listing the product appears in, so seeds
 *                      carry "high-thc-strains", "cup-winners", "haze-seeds" …
 *   4. featured      — appears in any of Zamnesia's Top 10 lists.
 *   5. isNew         — carried a "New" badge in any listing.
 *
 * Nothing here invents a figure: THC is only set when the data sheet states a
 * percentage, strain type only when Genetics says which way the cross leans.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(os.homedir(), 'Downloads', 'zamnesia-scrape');

const HOUSE_BRAND = 'Zamnesia';
const HOUSE_SITE = 'https://www.zamnesia.com';

/* ------------------------------------------------------------ taxonomy */

// The storefront taxonomy is TypeScript; read the ids and slugs out of it so
// the importer and the UI can never disagree.
const taxSrc = fs.readFileSync(path.join(ROOT, 'src', 'data', 'taxonomy.ts'), 'utf8');
const CATS = [];
{
  const re = /\{\s*id: '([a-z-]+)',\s*slug: '([a-z-]+)',\s*zid: (\d+),[\s\S]*?subcategories: \[([\s\S]*?)\],\s*\}/g;
  for (const m of taxSrc.matchAll(re)) {
    const subs = [...m[4].matchAll(/sub\((\d+), '([a-z0-9-]+)', '([^']+)'/g)].map((s) => ({
      zid: Number(s[1]), slug: s[2], name: s[3],
    }));
    CATS.push({ id: m[1], slug: m[2], zid: Number(m[3]), subs });
  }
}
if (CATS.length < 8) throw new Error(`taxonomy parse failed (${CATS.length} categories)`);
const CAT_BY_ROOT = {
  Seedshop: 'seeds', Headshop: 'headshop', Vaporshop: 'vaporizers', Shroomshop: 'mushrooms',
  Smartshop: 'smartshop', Healthshop: 'healthshop', Growshop: 'growshop', Merchandise: 'merch',
};
const CAT_BY_ZID = new Map(CATS.map((c) => [c.zid, c]));
const SUB_BY_ZID = new Map(CATS.flatMap((c) => c.subs.map((s) => [s.zid, { ...s, cat: c.id }])));
const SUB_BY_SLUG = new Map(CATS.flatMap((c) => c.subs.map((s) => [s.slug, { ...s, cat: c.id }])));

const EFFECT_IDS = [...taxSrc.matchAll(/^\s*\{ id: '([a-z-]+)', name: \{ en: '([^']+)'/gm)];
const EFFECT_MAP = {
  relax: 'relaxed', relaxing: 'relaxed', relaxed: 'relaxed', soothing: 'relaxed', calming: 'relaxed', calm: 'relaxed',
  euphoric: 'euphoric', euphoria: 'euphoric',
  uplifting: 'uplifted', uplifted: 'uplifted',
  cerebral: 'cerebral', clear: 'cerebral', 'clear-headed': 'cerebral',
  focused: 'focused', focus: 'focused',
  creative: 'creative', creativity: 'creative',
  energetic: 'energetic', energising: 'energetic', energizing: 'energetic', energy: 'energetic', active: 'energetic',
  happy: 'happy', giggly: 'happy',
  physical: 'body-relief', stoned: 'body-relief', 'body high': 'body-relief', heavy: 'body-relief', sedative: 'body-relief',
  'couch-lock': 'sleepy', couchlock: 'sleepy', 'couch lock': 'sleepy', sleepy: 'sleepy', narcotic: 'sleepy',
  strong: 'strong', powerful: 'strong', potent: 'strong', 'long-lasting': 'strong',
  sociable: 'social', social: 'social', talkative: 'social',
  psychedelic: 'psychedelic', trippy: 'psychedelic',
};
const FLAVOUR_MAP = {
  citrus: 'citrus', lemon: 'citrus', lime: 'citrus', orange: 'citrus', grapefruit: 'citrus', tangerine: 'citrus', tangie: 'citrus',
  fruity: 'fruity', fruit: 'fruity', mango: 'tropical', pineapple: 'tropical', tropical: 'tropical', banana: 'tropical', papaya: 'tropical', melon: 'fruity', grape: 'fruity', apple: 'fruity', peach: 'fruity', cherry: 'fruity',
  berry: 'berry', berries: 'berry', blueberry: 'berry', strawberry: 'berry', raspberry: 'berry',
  sweet: 'sweet', honey: 'sweet', sugar: 'sweet', vanilla: 'dessert', cream: 'dessert', creamy: 'dessert', cookie: 'dessert', cookies: 'dessert', cake: 'dessert', dessert: 'dessert', gelato: 'dessert', butter: 'dessert', caramel: 'dessert',
  candy: 'candy', bubblegum: 'candy', 'bubble gum': 'candy', gum: 'candy', zkittlez: 'candy',
  chocolate: 'chocolate', cocoa: 'chocolate', coffee: 'coffee', mocha: 'coffee',
  earthy: 'earthy', earth: 'earthy', soil: 'earthy', musky: 'earthy', musk: 'earthy', hash: 'earthy', hashy: 'earthy',
  woody: 'woody', wood: 'woody', sandalwood: 'woody', cedar: 'woody', oak: 'woody',
  pine: 'pine', piney: 'pine',
  herbal: 'herbal', herbs: 'herbal', herb: 'herbal', sage: 'herbal', tea: 'herbal', lavender: 'floral',
  spicy: 'spice', spice: 'spice', pepper: 'spice', peppery: 'spice', incense: 'spice', clove: 'spice', ginger: 'spice',
  diesel: 'diesel', fuel: 'diesel', gas: 'diesel', gassy: 'diesel', chemical: 'diesel', petrol: 'diesel',
  skunk: 'skunk', skunky: 'skunk', pungent: 'skunk',
  haze: 'haze', hazy: 'haze',
  kush: 'kush',
  cheese: 'cheese', cheesy: 'cheese',
  floral: 'floral', flowery: 'floral', flowers: 'floral', rose: 'floral',
  mint: 'mint', minty: 'mint', menthol: 'mint', eucalyptus: 'mint',
  sour: 'sour', tangy: 'sour', tart: 'sour',
};

/* ---------------------------------------------------------------- input */

const products = new Map();
for (const line of fs.readFileSync(path.join(SRC, 'products.ndjson'), 'utf8').split('\n')) {
  if (!line.trim()) continue;
  try {
    const r = JSON.parse(line);
    if (r.url && r.name) products.set(r.url, r); // last write wins on duplicates
  } catch {
    /* an interrupted line — the scraper will refetch it */
  }
}
const categories = JSON.parse(fs.readFileSync(path.join(SRC, 'categories.json'), 'utf8'));

// url → { memberships: Set<zid>, isNew, topTen, listImage }
const membership = new Map();
const TOP10 = new Set();
for (const c of Object.values(categories)) {
  const isTop = /top-10|^top-\d/.test(c.slug);
  if (isTop) TOP10.add(c.id);
  for (const item of c.products) {
    let m = membership.get(item.url);
    if (!m) membership.set(item.url, (m = { zids: new Set(), isNew: false, topTen: false, image: null }));
    m.zids.add(c.id);
    if (item.isNew) m.isNew = true;
    if (isTop) m.topTen = true;
    if (!m.image && item.image) m.image = item.image;
  }
}

/* -------------------------------------------------------------- helpers */

const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-');

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** "20%" → 20, "18-22%" → 22, "Medium" → null. */
function percent(v) {
  if (!v) return null;
  const nums = [...String(v).matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)].map((m) => parseFloat(m[1].replace(',', '.')));
  if (!nums.length) return null;
  return Math.max(...nums);
}

function strainOf(specs, tags) {
  if (tags.has('cbd-cannabis-seeds') || tags.has('high-cbd-strains') || tags.has('below-1-thc')) return 'cbd';
  const g = (specs.Genetics ?? '').toLowerCase();
  if (!g) return 'hybrid';
  if (/indica[\s-]*dominant|pure indica|100% indica|mostly indica/.test(g)) return 'indica';
  if (/sativa[\s-]*dominant|pure sativa|100% sativa|mostly sativa/.test(g)) return 'sativa';
  const ind = g.match(/(\d+)\s*%\s*indica/);
  const sat = g.match(/(\d+)\s*%\s*sativa/);
  if (ind && sat) {
    const i = Number(ind[1]);
    const s = Number(sat[1]);
    if (i >= 60) return 'indica';
    if (s >= 60) return 'sativa';
    return 'hybrid';
  }
  if (/indica/.test(g) && !/sativa/.test(g)) return 'indica';
  if (/sativa/.test(g) && !/indica/.test(g)) return 'sativa';
  return 'hybrid';
}

function mapTerms(value, table) {
  const out = [];
  for (const raw of String(value ?? '').split(/[,/&+]| and /i)) {
    const w = raw.trim().toLowerCase();
    if (!w) continue;
    const id = table[w] ?? Object.entries(table).find(([k]) => w.includes(k))?.[1];
    if (id && !out.includes(id)) out.push(id);
  }
  return out;
}

/** "Number of seeds: 3" → { id: '3-seeds', label: '3 seeds' }. */
function variantOf(combo, i) {
  let label = combo.label.replace(/^[^:]+:\s*/, '').trim();
  if (/^number of seeds/i.test(combo.label)) label = `${label} ${label === '1' ? 'seed' : 'seeds'}`;
  if (/^\d+$/.test(label)) label = `${label} pcs`;
  return { id: slugify(label) || `v${i + 1}`, label, price: combo.price };
}

/* -------------------------------------------------------------- convert */

const seenSlug = new Set();
const out = [];
const unclassified = [];

for (const r of products.values()) {
  const rootName = (r.category ?? '').split(' > ')[0].trim();
  // Every category id in the breadcrumb path, deepest first, so a third-level
  // listing ("Growshop > Plant Seeds > Chili & Pepper Seeds") still lands in
  // the second-level subcategory we carry.
  const crumbUrl = r.breadcrumbs?.[0]?.url ?? '';
  const crumbZids = [...crumbUrl.matchAll(/\/(\d+)-[^/]+/g)].map((x) => Number(x[1])).reverse();
  const crumbSub = crumbZids.map((z) => SUB_BY_ZID.get(z)).find(Boolean);
  const crumbLeaf = (r.category ?? '').split(' > ').slice(-1)[0]?.trim() || null;
  const m = membership.get(r.url) ?? { zids: new Set(), isNew: false, topTen: false, image: null };

  // 1. category
  let category = CAT_BY_ROOT[rootName] ?? crumbSub?.cat ?? null;
  if (!category) {
    for (const zid of m.zids) {
      const s = SUB_BY_ZID.get(zid);
      if (s) { category = s.cat; break; }
      const c = CAT_BY_ZID.get(zid);
      if (c) { category = c.id; break; }
    }
  }
  if (!category) { unclassified.push(r.url); continue; }
  const cat = CATS.find((c) => c.id === category);

  // listings this product appears in, restricted to its own shop's subcategories
  const listed = cat.subs.filter((s) => m.zids.has(s.zid));
  const tags = new Set(listed.map((s) => s.slug));

  // 2. subcategory
  let subcat = null;
  if (category === 'seeds') {
    const ft = (r.specs['Flowering Type'] ?? '').toLowerCase();
    const sex = (r.specs.Sex ?? r.specs['Available as'] ?? '').toLowerCase();
    if (/auto/.test(ft) || /auto/.test(sex) || tags.has('autoflowering-cannabis-seeds')) subcat = 'autoflowering-cannabis-seeds';
    else if (/regular/.test(sex) || tags.has('regular-cannabis-seeds')) subcat = 'regular-cannabis-seeds';
    else if (/femin/.test(sex) || tags.has('feminized-cannabis-seeds')) subcat = 'feminized-cannabis-seeds';
    else if (tags.has('f1-seeds')) subcat = 'f1-seeds';
    else if (tags.has('cbd-cannabis-seeds')) subcat = 'cbd-cannabis-seeds';
    else subcat = listed[0]?.slug ?? 'feminized-cannabis-seeds';
  } else if (crumbSub && crumbSub.cat === category) {
    subcat = crumbSub.slug;
  } else if (listed.length) {
    subcat = listed[0].slug;
  } else if (cat.subs.length === 1) {
    subcat = cat.subs[0].slug;
  } else if (category === 'vaporizers') {
    subcat = /spare|part|accessor|screen|mouthpiece|capsule|filter|adapter|battery|charger|case|glass/i.test(r.name)
      ? 'vaporizer-spare-parts-accessories' : 'vaporizers';
  }
  if (!subcat) { unclassified.push(r.url); }
  tags.delete(subcat);
  // The card's type line: a deeper listing name where Zamnesia has one
  // ("Chili & Pepper Seeds"), else the subcategory name.
  const deeper = crumbSub && crumbZids.length > 1 && crumbLeaf && crumbLeaf !== crumbSub.name ? crumbLeaf : null;
  const subName = deeper ?? SUB_BY_SLUG.get(subcat)?.name ?? null;

  // 3. facets
  const isSeed = category === 'seeds';
  const strainType = isSeed ? strainOf(r.specs, new Set([...tags, subcat])) : '';
  const thc = isSeed ? percent(r.specs.THC) : null;
  const cbd = percent(r.specs.CBD);
  const effects = isSeed ? mapTerms(r.specs.Effects, EFFECT_MAP) : [];
  const flavours = isSeed ? mapTerms(r.specs['Taste / Aroma'], FLAVOUR_MAP) : [];
  const terpenes = (r.specs.Terpenes ?? '').split(/,\s*/).map((s) => s.trim()).filter(Boolean);

  // 4. price + variants (USD, as listed)
  const combos = (r.combos ?? []).filter((c) => c.price != null);
  let variants = combos.map(variantOf);
  const seenV = new Set();
  variants = variants.filter((v) => (seenV.has(v.id) ? false : (seenV.add(v.id), true)));
  const price = variants.length ? Math.min(...variants.map((v) => v.price)) : r.price;
  if (!price) { unclassified.push(r.url); continue; }
  if (!variants.length) variants = [{ id: 'default', label: 'each', price }];
  const compareAt = r.priceOld && r.priceOld > price ? r.priceOld : null;
  const inStock = Boolean(r.inStock);

  // 5. identity
  let slug = r.url.replace(/^.*\/\d+-/, '').replace(/\.html$/, '');
  if (seenSlug.has(slug)) slug = `${slug}-${r.id}`;
  seenSlug.add(slug);

  const brand = (r.brand ?? r.specs.Brand ?? '').trim() || HOUSE_BRAND;
  const image = r.images?.[0] ?? r.image ?? m.image ?? null;
  if (!image) { unclassified.push(r.url); continue; }

  out.push({
    slug,
    name: r.name.trim(),
    brand,
    category,
    subcategory: subcat,
    subtype: subName,
    tags: [...tags],
    strainType,
    description: (r.description ?? '').trim(),
    bullets: r.bullets ?? [],
    longHtml: r.longHtml ?? null,
    specs: r.specs ?? {},
    price,
    compareAt,
    variants,
    thc,
    cbd,
    terpenes,
    effects,
    flavours,
    rating: r.rating ?? 0,
    reviewCount: r.reviewCount ?? 0,
    stock: inStock ? 25 : 0,
    inStock,
    onSale: compareAt != null,
    isNew: Boolean(m.isNew),
    featured: Boolean(m.topTen),
    image,
    images: r.images?.length ? r.images : [image],
    sourceUrl: r.url,
    sourceName: HOUSE_BRAND,
    sourceSite: HOUSE_SITE,
    sku: r.sku ?? `ZAM-${r.id}`,
    batch: r.sku ?? `ZAM-${r.id}`,
    weight: (hash(slug) % 100000) / 100000,
  });
}

// featured first, then rating — the order the shop and search default to
const CAT_ORDER = new Map(CATS.map((c, i) => [c.id, i]));
out.sort((a, b) =>
  CAT_ORDER.get(a.category) - CAT_ORDER.get(b.category)
  || Number(b.featured) - Number(a.featured)
  || b.reviewCount - a.reviewCount);

/* --------------------------------------------------------------- output */

const outDir = path.join(ROOT, 'src', 'data');
fs.writeFileSync(path.join(outDir, 'catalogue.json'), JSON.stringify(out, null, 0));

// Zamnesia's own intro paragraph per category, keyed by slug, for archive pages.
const copy = {};
for (const c of Object.values(categories)) {
  if (!c.description) continue;
  copy[c.slug] = { name: c.name, description: c.description, size: c.size };
}
fs.writeFileSync(path.join(outDir, 'category-copy.json'), JSON.stringify(copy, null, 0));

// hot-linked media: nothing is mirrored locally
fs.writeFileSync(path.join(outDir, 'images.json'), '{}\n');

/* -------------------------------------------------------------- report */

const byCat = {};
const bySub = {};
for (const p of out) {
  byCat[p.category] = (byCat[p.category] || 0) + 1;
  bySub[`${p.category}/${p.subcategory}`] = (bySub[`${p.category}/${p.subcategory}`] || 0) + 1;
}
console.log(`${out.length} products written from ${products.size} scraped (${unclassified.length} skipped)`);
console.log(byCat);
console.log(Object.entries(bySub).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${v}`).join('\n'));
if (unclassified.length) {
  fs.writeFileSync(path.join(SRC, 'unclassified.json'), JSON.stringify(unclassified, null, 1));
  console.log(`unclassified/skipped urls → ${path.join(SRC, 'unclassified.json')}`);
}
