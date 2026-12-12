#!/usr/bin/env node
/**
 * Dispensary importer — The Cannabis Place, MetroBud and Eaze.
 *
 * Reads the three normalised exports in
 * `~/Downloads/test rust/dispensary_products_2026-09/product_files/` (override
 * with DISPENSARY_DIR) and writes `src/data/dispensary.json`, which
 * `src/data/products.ts` appends to the Zamnesia catalogue.
 *
 *   node scripts/import-dispensary.mjs
 *
 * Every product lands in exactly one of the dispensary categories in
 * taxonomy.ts (flower, prerolls, vapes, concentrates, edibles, wellness) —
 * or, for accessories and merch, in the matching headshop / vaporizer / merch
 * subcategory — and is tagged with every other listing that fits it
 * ("live-resin", "sleep-edibles", "value-flower" …).
 *
 * Prices are USD on all three sources and the store prices in USD, so they are
 * carried over 1:1. Images stay hot-linked: The Cannabis Place directly, MetroBud
 * and Eaze through the `images_cdn` copies (their own hosts sit behind a
 * Cloudflare challenge that breaks a plain <img> hotlink).
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC = process.env.DISPENSARY_DIR
  ?? path.join(os.homedir(), 'Downloads', 'test rust', 'dispensary_products_2026-09', 'product_files');

/** USD → store base units, applied to every price. Keep in sync with dispensary.json. */
const PLACEHOLDER = '/images/placeholder.svg';

const load = (f) => JSON.parse(fs.readFileSync(path.join(SRC, f), 'utf8')).products;
const TCP = load('thecannabisplace_products.json');
const MB = load('metrobud_products.json');
const EAZE = load('eaze_flower_prerolls_products.json');

/* -------------------------------------------------------------- helpers */

const slugify = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-');
const usdPrice = (usd) => (usd == null ? null : Math.round(usd * 100) / 100);
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function strainOf(raw) {
  const s = String(raw ?? '').toLowerCase();
  if (!s || s === 'thc') return '';
  if (/cbd|1 to 1|2 to 1/.test(s)) return 'cbd';
  const ind = /indica/.test(s);
  const sat = /sativa/.test(s);
  if (ind && sat) return 'hybrid';
  if (ind) return 'indica';
  if (sat) return 'sativa';
  if (/hybrid/.test(s)) return 'hybrid';
  return '';
}

/** Grams from a name or label: "3.5g", "1/8 oz", "28g", "Ounce". */
function gramsOf(text) {
  const t = String(text ?? '').toLowerCase();
  const g = t.match(/(\d+(?:\.\d+)?)\s*(?:g|gram|grams)\b/);
  if (g) return parseFloat(g[1]);
  if (/\.5\s*g\b/.test(t)) return 0.5;
  if (/1\/8|eighth/.test(t)) return 3.5;
  if (/1\/4|quarter/.test(t)) return 7;
  if (/1\/2|half\s*(oz|ounce)/.test(t)) return 14;
  if (/\bounce|\b1\s*oz\b/.test(t)) return 28;
  return null;
}

const EFFECT_MAP = {
  relax: 'relaxed', relaxed: 'relaxed', relaxing: 'relaxed', calm: 'relaxed', calming: 'relaxed', chill: 'relaxed', mellow: 'relaxed',
  euphoric: 'euphoric', euphoria: 'euphoric', blissful: 'euphoric',
  uplifted: 'uplifted', uplifting: 'uplifted', elevated: 'uplifted',
  cerebral: 'cerebral', 'clear-headed': 'cerebral', clear: 'cerebral',
  focused: 'focused', focus: 'focused',
  creative: 'creative', inspired: 'creative',
  energetic: 'energetic', energized: 'energetic', energizing: 'energetic', energy: 'energetic', motivated: 'energetic',
  happy: 'happy', giggly: 'happy', cheerful: 'happy',
  'body high': 'body-relief', physical: 'body-relief', tingly: 'body-relief', heavy: 'body-relief', 'pain relief': 'body-relief',
  sleepy: 'sleepy', sleep: 'sleepy', sedated: 'sleepy', 'couch-lock': 'sleepy', couchlock: 'sleepy',
  potent: 'strong', powerful: 'strong', strong: 'strong',
  social: 'social', sociable: 'social', talkative: 'social', chatty: 'social',
  psychedelic: 'psychedelic', trippy: 'psychedelic',
};
const FLAVOUR_MAP = {
  citrus: 'citrus', lemon: 'citrus', lime: 'citrus', orange: 'citrus', grapefruit: 'citrus', tangerine: 'citrus', tangie: 'citrus',
  fruity: 'fruity', fruit: 'fruity', grape: 'fruity', apple: 'fruity', peach: 'fruity', cherry: 'fruity', melon: 'fruity', watermelon: 'fruity',
  mango: 'tropical', pineapple: 'tropical', tropical: 'tropical', banana: 'tropical', guava: 'tropical', passion: 'tropical',
  berry: 'berry', berries: 'berry', blueberry: 'berry', strawberry: 'berry', raspberry: 'berry', blackberry: 'berry',
  sweet: 'sweet', honey: 'sweet', sugar: 'sweet',
  vanilla: 'dessert', cream: 'dessert', creamy: 'dessert', cookie: 'dessert', cookies: 'dessert', cake: 'dessert', gelato: 'dessert', pie: 'dessert', dessert: 'dessert',
  candy: 'candy', bubblegum: 'candy', gum: 'candy',
  chocolate: 'chocolate', cocoa: 'chocolate', coffee: 'coffee',
  earthy: 'earthy', earth: 'earthy', musky: 'earthy', hash: 'earthy',
  woody: 'woody', wood: 'woody', cedar: 'woody',
  pine: 'pine', piney: 'pine',
  herbal: 'herbal', herbs: 'herbal', sage: 'herbal', tea: 'herbal',
  spicy: 'spice', spice: 'spice', pepper: 'spice', peppery: 'spice',
  diesel: 'diesel', fuel: 'diesel', gas: 'diesel', gassy: 'diesel',
  skunk: 'skunk', skunky: 'skunk', pungent: 'skunk',
  kush: 'kush', cheese: 'cheese',
  floral: 'floral', lavender: 'floral', rose: 'floral',
  mint: 'mint', minty: 'mint', menthol: 'mint',
  sour: 'sour', tangy: 'sour', tart: 'sour',
};

function mapTerms(text, table) {
  const out = [];
  for (const raw of String(text ?? '').split(/[,/&+.]| and /i)) {
    const w = raw.trim().toLowerCase();
    if (!w) continue;
    const id = table[w] ?? Object.entries(table).find(([k]) => new RegExp(`\\b${k}\\b`).test(w))?.[1];
    if (id && !out.includes(id)) out.push(id);
  }
  return out;
}

/** "Black Mamba | 1g | AIO" → "Black Mamba · 1g · AIO". */
function tidyName(name, brand) {
  let n = clean(name).replace(/^[-–\s]+/, '');
  if (brand) n = n.replace(new RegExp(`\\s*\\|\\s*${brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i'), '');
  return n.split(/\s*\|\s*/).filter(Boolean).join(' · ').replace(/\s+–\s+/, ' — ');
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const paras = (text) => String(text ?? '').split(/\n{2,}|\n/).map(clean).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join('');

/* ------------------------------------------------------ classification */

/**
 * The one place that decides where a product lives. `hint` is the source's
 * own category; `text` is name + subcategory + menu group, lower-cased.
 * Returns { category, subcategory, tags[] } or null to skip.
 */
function classify(hint, text, grams) {
  const h = hint.toLowerCase();
  const t = text.toLowerCase();
  const tags = [];
  const has = (re) => re.test(t);

  if (/membership/.test(h) && !/shirt|hoodie|beanie|jogger|tank/.test(t)) return null;

  // accessories and merch go to the original shops
  if (/merch|membership/.test(h)) return { category: 'merch', subcategory: 'merchandise', tags };
  if (/accessor/.test(h)) {
    if (has(/gift certificate|gift card/)) return { category: 'merch', subcategory: 'merchandise', tags };
    if (has(/airo|510 battery|battery|stylus|pax era|\bera\b|ispire|device/)) return { category: 'vapes', subcategory: 'vape-batteries', tags };
    if (has(/dry herb vaporizer|vaporizer|puffco|proxy|ripple glass/)) return { category: 'vaporizers', subcategory: 'vaporizers', tags };
    if (has(/hot knife|dab tool|dabber|banger|carb cap|e-?rig/)) return { category: 'headshop', subcategory: 'dabbing', tags };
    if (has(/tray/)) return { category: 'headshop', subcategory: 'rolling-trays', tags };
    if (has(/cone|wrap|blunt|rolling paper|papers|leaves|glass tip|tips|filter|king palm|rollies|rolls\b|roller|hemp wick|\braw\b|elements|slim|king size|mini tubes/)) return { category: 'headshop', subcategory: 'cones-wraps', tags };
    if (has(/lighter|torch/)) return { category: 'headshop', subcategory: 'lighter', tags };
    if (has(/tray/)) return { category: 'headshop', subcategory: 'rolling-trays', tags };
    if (has(/grinder/)) return { category: 'headshop', subcategory: 'weed-grinder', tags };
    if (has(/pipe|one hitter|bat\b|chillum|bubbler/)) return { category: 'headshop', subcategory: 'smoking-pipe', tags };
    if (has(/bong|water pipe|rig\b/)) return { category: 'headshop', subcategory: 'bong', tags };
    if (has(/jar|stash|case|bag|container|storage|humid/)) return { category: 'headshop', subcategory: 'stash-gear', tags };
    if (has(/ashtray/)) return { category: 'headshop', subcategory: 'ashtray', tags };
    if (has(/clean/)) return { category: 'headshop', subcategory: 'cleaning', tags };
    return { category: 'headshop', subcategory: 'gifts-gadgets', tags };
  }

  // pre-rolls before flower: "preroll pack" mentions grams too
  if (/pre-?roll|blunt/.test(h) || has(/pre-?roll|\bjoint|blunt|dogwalker|infused preroll/)) {
    const infused = has(/infused|diamond|kief|hash|rosin|resin|moonrock|caviar|coated/);
    // a pack is two or more joints: "5pk", "10-Pack", "10x1g", "7 ct" — "1pk" is a single
    const count = Number(t.match(/(\d+)\s*(?:-\s*)?(?:pk|pack|ct|count|pcs?|pieces|x\s*[\d.]+\s*g)\b/)?.[1] ?? NaN);
    const pack = Number.isNaN(count) ? (/pack/.test(h) || has(/multi|pack/)) : count >= 2;
    if (has(/blunt/) && !has(/infused preroll/)) return { category: 'prerolls', subcategory: 'blunts', tags: infused ? ['infused-prerolls'] : tags };
    if (infused) return { category: 'prerolls', subcategory: pack ? 'infused-preroll-packs' : 'infused-prerolls', tags: pack ? ['preroll-packs'] : [] };
    return { category: 'prerolls', subcategory: pack ? 'preroll-packs' : 'preroll-singles', tags };
  }

  if (/flower/.test(h)) {
    if (has(/pre-?ground|shake|ground flower|smalls? ground|popcorn ground/)) tags.push('pre-ground-flower');
    if (has(/infused/)) tags.push('infused-flower');
    const g = grams ?? gramsOf(t);
    let sub = 'flower-eighths';
    if (g != null) {
      if (g <= 2.6) sub = 'flower-grams';
      else if (g <= 4.6) sub = 'flower-eighths';
      else if (g >= 6 && g <= 8) sub = 'flower-quarters';
      else if (g >= 12 && g <= 16) sub = 'flower-half-ounces';
      else if (g >= 25 && g <= 30) sub = 'flower-ounces';
      else sub = 'flower-bulk';
    }
    return { category: 'flower', subcategory: sub, tags };
  }

  if (/vape|cart/.test(h)) {
    if (has(/live resin|live rosin|rosin|liquid diamonds|live/)) tags.push('live-resin-vapes');
    else tags.push('distillate-vapes');
    if (has(/battery|device|stylus/) && !has(/\d+(\.\d+)?\s*g\b/)) return { category: 'vapes', subcategory: 'vape-batteries', tags: [] };
    if (has(/\bpod\b|pods|airo|pax|era\b|ispire|\bplug\b/)) return { category: 'vapes', subcategory: 'vape-pods', tags };
    if (has(/aio|all[-\s]?in[-\s]?one|disposable|traveler|ready to use|rechargeable/)) return { category: 'vapes', subcategory: 'disposable-vapes', tags };
    if (has(/510|cart|cartridge/)) return { category: 'vapes', subcategory: 'vape-cartridges', tags };
    return { category: 'vapes', subcategory: /disposable/.test(t) ? 'disposable-vapes' : 'vape-cartridges', tags };
  }

  if (/concentrate/.test(h)) {
    if (has(/rosin|solventless|temple ball|bubble hash|ice water/)) tags.push('live-rosin');
    if (has(/live resin/)) tags.push('live-resin');
    let sub = 'badder-sugar';
    if (has(/diamond/) && !has(/diamond sauce/)) sub = 'diamonds';
    else if (has(/hash|charas|temple ball/)) sub = 'hash';
    else if (has(/crumble|shatter|wax/)) sub = 'crumble-shatter';
    else if (has(/rso|oil|distillate|syringe|dablicator/)) sub = 'rso-oils';
    else if (has(/rosin/) && !has(/badder|sugar|sauce|jam/)) sub = 'badder-sugar';
    return { category: 'concentrates', subcategory: sub, tags: tags.filter((x) => x !== sub) };
  }

  if (/edible|beverage|drink/.test(h)) {
    if (has(/rso|syringe|dablicator/)) return { category: 'concentrates', subcategory: 'rso-oils', tags };
    if (has(/tincture|drops\b/)) return { category: 'wellness', subcategory: 'tinctures', tags };
    if (has(/sleep|cbn|night|dream|goodnight/)) tags.push('sleep-edibles');
    if (has(/rosin/)) tags.push('rosin-edibles');
    const mg = Math.max(0, ...[...t.matchAll(/(\d+)\s*mg/g)].map((m) => Number(m[1])));
    if (mg >= 300) tags.push('high-dose-edibles');
    let sub = 'gummies';
    if (/beverage|drink/.test(h) || has(/beverage|seltzer|soda|\bcan\b|drink|lemonade can|shot\b/)) sub = 'cannabis-drinks';
    else if (has(/syrup|honey|butter|cooking|sugar packet|enhancer/)) sub = 'syrups-cooking';
    else if (has(/chocolate|cacao|cocoa/)) sub = 'chocolates';
    else if (has(/tablet|capsule|caps\b|softgel|pill/)) sub = 'tablets-capsules';
    else if (has(/gumm|gummies|jelly|jellies/)) sub = 'gummies';
    else if (has(/chew|mint|candy|lozenge|hard candy|taffy|caramel|lollipop|cookie|brownie|bar\b/)) sub = 'chews-candy';
    return { category: 'edibles', subcategory: sub, tags };
  }

  if (/tincture/.test(h)) return { category: 'wellness', subcategory: 'tinctures', tags };
  if (/topical/.test(h)) return { category: 'wellness', subcategory: 'topicals', tags };
  if (/pet/.test(h)) return { category: 'wellness', subcategory: 'pet-cbd', tags };
  if (/cbd/.test(h)) {
    if (has(/pet|dog|cat\b/)) return { category: 'wellness', subcategory: 'pet-cbd', tags };
    if (has(/cream|lotion|balm|roll on|roll-on|bath|salve|topical/)) return { category: 'wellness', subcategory: 'topicals', tags: ['cbd-hemp'] };
    if (has(/tincture|oil|drops/)) return { category: 'wellness', subcategory: 'tinctures', tags: ['cbd-hemp'] };
    if (has(/beverage|single|can\b/)) return { category: 'edibles', subcategory: 'cannabis-drinks', tags: [] };
    return { category: 'wellness', subcategory: 'cbd-hemp', tags };
  }
  return null;
}

/** The short type chip on the card ("Cartridge", "Infused", "Gummies"). */
const SHORT = {
  'flower-grams': 'Flower', 'flower-eighths': 'Flower', 'flower-quarters': 'Flower', 'flower-half-ounces': 'Flower',
  'flower-ounces': 'Flower', 'flower-bulk': 'Bulk flower',
  'preroll-singles': 'Pre-roll', 'preroll-packs': 'Multi-pack', 'infused-prerolls': 'Infused',
  'infused-preroll-packs': 'Infused pack', blunts: 'Blunt',
  'vape-cartridges': 'Cartridge', 'disposable-vapes': 'Disposable', 'vape-pods': 'Pod', 'vape-batteries': 'Battery',
  'badder-sugar': 'Badder / sugar', diamonds: 'Diamonds', hash: 'Hash', 'crumble-shatter': 'Crumble', 'rso-oils': 'RSO / oil',
  gummies: 'Gummies', chocolates: 'Chocolate', 'chews-candy': 'Candy', 'tablets-capsules': 'Tablets',
  'cannabis-drinks': 'Drink', 'syrups-cooking': 'Syrup',
  tinctures: 'Tincture', topicals: 'Topical', 'cbd-hemp': 'CBD', 'pet-cbd': 'Pet CBD',
};

/* ------------------------------------------------------------ builders */

const out = [];
const seen = new Set();
const skipped = [];

const zamSlugs = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'catalogue.json'), 'utf8')).map((p) => p.slug));
const usedSlugs = new Set(zamSlugs);
function uniqueSlug(base) {
  let s = slugify(base) || 'product';
  if (usedSlugs.has(s)) { let i = 2; while (usedSlugs.has(`${s}-${i}`)) i++; s = `${s}-${i}`; }
  usedSlugs.add(s);
  return s;
}

function push(rec, source) {
  const key = `${rec.brand}|${rec.name}`.toLowerCase();
  if (seen.has(key)) return;
  seen.add(key);
  const cls = classify(rec.hint, rec.text, rec.grams);
  if (!cls) { skipped.push(`${source}: ${rec.name} (${rec.hint})`); return; }
  const image = rec.images.find(Boolean) ?? PLACEHOLDER;
  const slug = uniqueSlug(rec.slugBase);
  const price = rec.price;
  const compareAt = rec.compareAt != null && rec.compareAt > price ? rec.compareAt : null;
  const specs = {};
  if (rec.thc != null) specs.THC = `${rec.thcText ?? rec.thc + '%'}`;
  if (rec.cbd) specs.CBD = `${rec.cbd}%`;
  if (rec.grams) specs.Weight = `${rec.grams}g`;
  if (rec.strainName) specs.Strain = rec.strainName;
  if (rec.terpenes.length) specs.Terpenes = rec.terpenes.slice(0, 4).join(', ');
  if (rec.totalTerps) specs['Total terpenes'] = `${rec.totalTerps}%`;
  if (rec.store) specs['Stocked at'] = rec.store;
  const tags = [...new Set(cls.tags)].filter((x) => x !== cls.subcategory);
  // Value flower: an eighth-equivalent at or under $22
  if (cls.category === 'flower' && rec.grams && price / rec.grams * 3.5 <= 22) tags.push('value-flower');

  out.push({
    slug,
    name: rec.name,
    brand: rec.brand || 'House',
    category: cls.category,
    subcategory: cls.subcategory,
    subtype: (cls.subcategory.startsWith('flower') && tags.includes('pre-ground-flower') ? 'Pre-ground'
      : cls.subcategory.startsWith('flower') && tags.includes('infused-flower') ? 'Infused flower'
      : SHORT[cls.subcategory]) ?? null,
    tags,
    strainType: rec.strain,
    description: rec.description,
    bullets: [],
    longHtml: rec.longHtml || null,
    specs,
    price: Number(price),
    compareAt,
    variants: [{ id: slugify(rec.variantLabel || 'each') || 'each', label: rec.variantLabel || 'each', price }],
    thc: rec.thc != null && Number.isFinite(Number(rec.thc)) ? Number(rec.thc) : null,
    cbd: rec.cbd || null,
    terpenes: rec.terpenes,
    effects: rec.effects,
    flavours: rec.flavours,
    rating: Number(rec.rating) || 0,
    reviewCount: Number(rec.reviewCount) || 0,
    stock: Math.max(1, Math.min(rec.stock ?? 25, 50)),
    inStock: rec.inStock !== false,
    onSale: compareAt != null,
    isNew: Boolean(rec.isNew),
    featured: false,
    image,
    images: rec.images.length ? rec.images : [image],
    sourceUrl: rec.url,
    sourceName: rec.sourceName,
    sourceSite: rec.sourceSite,
    sku: rec.sku,
    batch: rec.batch || rec.sku,
    weight: (hash(slug) % 100000) / 100000,
    source: source,
  });
}

/* ---- The Cannabis Place ---- */
for (const p of TCP) {
  const nameless = !clean(p.name).replace(/^[-–\s]+/, '');
  const brand = nameless ? 'The Cannabis Place' : clean(p.brand);
  const rawName = nameless ? clean(p.brand).replace(/\s*\|\s*$/, '') : clean(p.name);
  const name = tidyName(rawName, brand);
  const v0 = p.variants?.[0] ?? {};
  const reg = v0.price_regular ?? p.price_regular;
  const sale = v0.price_sale ?? p.price_sale;
  if (!reg) { skipped.push(`tcp: ${name} (no price)`); continue; }
  const thcPct = p.potency?.thc?.unit === '%' ? p.potency.thc.value : null;
  const cbdPct = p.potency?.cbd?.unit === '%' ? p.potency.cbd.value : null;
  const grams = p.unit_weight && /flower|pre|vape|concentrate/i.test(p.category) ? p.unit_weight : gramsOf(rawName);
  push({
    hint: p.category === 'Prerolls' && /multi/i.test(p.subcategory) ? 'prerolls pack' : p.category,
    text: `${rawName} ${brand} ${p.subcategory} ${p.category}`,
    name, brand, grams,
    slugBase: p.slug,
    price: usdPrice(sale && sale < reg ? sale : reg),
    compareAt: sale && sale < reg ? usdPrice(reg) : null,
    thc: thcPct ? Math.round(thcPct * 10) / 10 : null,
    cbd: cbdPct ? Math.round(cbdPct * 10) / 10 : null,
    strain: strainOf(p.strain_type),
    strainName: p.strain_type || null,
    terpenes: p.top_terpenes ?? [],
    totalTerps: p.total_terpenes_pct || null,
    effects: [],
    flavours: mapTerms(rawName, FLAVOUR_MAP).slice(0, 3),
    description: clean(p.description).slice(0, 400),
    longHtml: paras(p.description),
    images: p.images ?? [],
    variantLabel: grams ? `${grams}g` : 'each',
    stock: p.stock_qty,
    inStock: p.in_stock,
    url: p.url,
    sku: p.sku || `TCP-${p.source_id}`,
    batch: p.batch_name_metrc || null,
    store: p.store?.name === 'New York' ? 'Queens, NY' : p.store?.name === 'New Jersey' ? 'Jersey City, NJ' : null,
    sourceName: 'The Cannabis Place',
    sourceSite: 'https://thecannabisplace.org',
  }, 'tcp');
}

/* ---- MetroBud ---- */
for (const p of MB) {
  const brand = clean(p.brand) || 'MetroBud';
  const name = tidyName(p.name, brand);
  const reg = p.price_regular ?? p.price_current;
  const now = p.price_current ?? p.price_sale ?? reg;
  if (!now) { skipped.push(`metrobud: ${name} (no price)`); continue; }
  const sec = p.description_sections ?? {};
  const long = Object.entries(sec)
    .filter(([k]) => !/strain\/product name/i.test(k))
    .map(([k, v]) => `<h2>${esc(k)}</h2>${paras(v)}`).join('');
  const grams = gramsOf(p.weight) ?? gramsOf(p.name);
  const crumbs = (p.breadcrumbs ?? []).join(' ');
  push({
    hint: p.category,
    text: `${p.name} ${crumbs} ${(p.collections ?? []).join(' ')}`,
    name, brand, grams,
    slugBase: `metrobud-${p.slug}`,
    price: usdPrice(now),
    compareAt: reg && reg > now ? usdPrice(reg) : null,
    thc: p.potency?.thc?.max ?? null,
    thcText: p.potency?.thc?.display ?? null,
    cbd: null,
    strain: strainOf(p.strain_type),
    strainName: p.strain_type || null,
    terpenes: p.terpenes ?? [],
    effects: mapTerms(sec.Effects ?? '', EFFECT_MAP).slice(0, 4),
    flavours: mapTerms(sec['Aroma/Flavor'] ?? '', FLAVOUR_MAP).slice(0, 4),
    description: clean(p.short_description).slice(0, 400),
    longHtml: long || paras(p.description),
    images: p.images_cdn?.length ? p.images_cdn : [],
    variantLabel: p.weight || 'each',
    stock: p.low_stock_remaining ?? 25,
    inStock: p.in_stock,
    isNew: (p.badges ?? []).some((b) => /new/i.test(b)),
    rating: p.average_rating || 0,
    reviewCount: p.review_count || 0,
    url: p.url,
    sku: p.sku || `MB-${p.source_id}`,
    store: 'New York, NY',
    sourceName: 'MetroBud',
    sourceSite: 'https://metrobudnyc.com',
  }, 'metrobud');
}

/* ---- Eaze ---- */
for (const p of EAZE) {
  const brand = clean(p.brand);
  const name = tidyName(p.name.replace(/\s+-\s+(\d)/, ' · $1'), brand);
  const reg = p.price_regular;
  if (!reg) { skipped.push(`eaze: ${name} (no price)`); continue; }
  const desc = String(p.description ?? '');
  const feel = desc.match(/You May Feel:\s*([^\n]+)/i)?.[1] ?? '';
  const notes = desc.match(/Tasting Notes:\s*([^\n]+)/i)?.[1] ?? '';
  const body = desc.replace(/\(License No\.[^)]*\)/gi, '').replace(/You May Feel:[^\n]*|Tasting Notes:[^\n]*/gi, '').trim();
  const typeFx = (p.strain_type_effects ?? []).map((e) => e.name).join(', ');
  const grams = p.weight_g ?? gramsOf(p.name);
  push({
    hint: /preroll|blunt/i.test(p.subcategory) ? `prerolls ${p.subcategory}` : 'flower',
    text: `${p.name} ${p.subcategory} ${(p.menu_groups ?? []).map((m) => m.name).join(' ')}`,
    name, brand, grams,
    slugBase: `${p.brand_slug ?? slugify(brand)}-${p.slug}`,
    price: usdPrice(p.price_sale && p.price_sale < reg ? p.price_sale : reg),
    compareAt: p.price_sale && p.price_sale < reg ? usdPrice(reg) : null,
    thc: p.potency?.thc?.value != null ? Math.round(p.potency.thc.value * 10) / 10 : null,
    cbd: p.potency?.cbd?.value ? Math.round(p.potency.cbd.value * 10) / 10 : null,
    strain: strainOf(p.strain_type),
    strainName: p.strain_type || null,
    terpenes: [],
    effects: mapTerms(feel || typeFx, EFFECT_MAP).slice(0, 4),
    flavours: mapTerms(notes, FLAVOUR_MAP).slice(0, 4),
    description: clean(body).slice(0, 400),
    longHtml: paras(body) + (feel ? `<p><strong>You may feel:</strong> ${esc(feel)}</p>` : '') + (notes ? `<p><strong>Tasting notes:</strong> ${esc(notes)}</p>` : ''),
    images: p.images_cdn?.length ? p.images_cdn : [],
    variantLabel: grams ? `${grams}g` : 'each',
    stock: p.variants?.[0]?.qty_max ?? p.max_quantity ?? 10,
    inStock: p.in_stock,
    rating: p.rating || 0,
    url: p.url,
    sku: `EAZE-${p.menu_product_id ?? p.source_id}`,
    store: 'California delivery',
    sourceName: 'Eaze',
    sourceSite: 'https://www.eaze.com',
  }, 'eaze');
}

/* ------------------------------------------------------------- output */

const CAT_ORDER = ['flower', 'prerolls', 'vapes', 'concentrates', 'edibles', 'wellness', 'vaporizers', 'headshop', 'merch'];
const realImg = (p) => (p.image === PLACEHOLDER ? 0 : 1);
out.sort((a, b) =>
  CAT_ORDER.indexOf(a.category) - CAT_ORDER.indexOf(b.category)
  || realImg(b) - realImg(a)
  || Number(b.onSale) - Number(a.onSale)
  || (b.source === 'tcp') - (a.source === 'tcp')
  || (b.thc ?? 0) - (a.thc ?? 0));
for (const p of out) delete p.source;

fs.writeFileSync(path.join(ROOT, 'src', 'data', 'dispensary.json'), JSON.stringify(out));

const byCat = {};
const bySub = {};
for (const p of out) {
  byCat[p.category] = (byCat[p.category] || 0) + 1;
  bySub[`${p.category}/${p.subcategory}`] = (bySub[`${p.category}/${p.subcategory}`] || 0) + 1;
}
console.log(`${out.length} products written (${TCP.length + MB.length + EAZE.length} in the exports, ${skipped.length} skipped, ${TCP.length + MB.length + EAZE.length - out.length - skipped.length} duplicates merged)`);
console.log(byCat);
console.log(Object.entries(bySub).sort().map(([k, v]) => `  ${k}: ${v}`).join('\n'));
if (skipped.length) console.log('skipped:\n  ' + skipped.join('\n  '));
