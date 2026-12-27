/**
 * Shop filter state.
 *
 * Shared by two islands — <ShopFilters/> in the sidebar and <ShopGrid/> in the
 * main column. Vite hoists this module into a single chunk so both islands read
 * and write the same store despite hydrating independently.
 *
 * The catalogue itself is fetched once from a per-region static JSON endpoint
 * and cached in memory, so the shop, every category, every subcategory and
 * every collection page share one download.
 */

import { writable, derived, get } from 'svelte/store';

/** Categories on the licensed menu; mirrors DISPENSARY_CATEGORIES in src/data/products.ts. */
const MENU = new Set(['flower', 'prerolls', 'vapes', 'concentrates', 'edibles', 'wellness']);

/** Compact product record served by /[region]/catalogue.json */
export interface Row {
  s: string;   // slug
  n: string;   // name
  b: string;   // brand
  c: string;   // category id
  sc: string | null; // subcategory slug
  tg: string[]; // other listing slugs (collections / strain families)
  st: string;  // strain type id ('' for non-seeds)
  ty: string;  // localised type line
  e: string[]; // effect ids
  f: string[]; // flavour ids
  p: number;   // price (USD, 1:1)
  cp: number | null; // compare-at
  t: number | null;  // THC %
  cb: number | null; // CBD %
  r: number;   // rating
  rc: number;  // review count
  i: string;   // image url
  ns: boolean; // in stock
  nw: boolean; // is new
  sl: boolean; // on sale
  ft: boolean; // featured
  vc: number;  // variant count
  vi: string;  // first variant id
  vl: string;  // first variant label
  mq: number;  // max qty
  w: number;   // stable sort weight
}

export interface Filters {
  categories: string[];
  subcategories: string[];
  tags: string[];
  strains: string[];
  effects: string[];
  flavours: string[];
  brands: string[];
  priceMin: number | null;
  priceMax: number | null;
  thcMin: number | null;
  inStockOnly: boolean;
  onSaleOnly: boolean;
  minRating: number | null;
  q: string;
}

export type ListKey = 'categories' | 'subcategories' | 'tags' | 'strains' | 'effects' | 'flavours' | 'brands';

export const EMPTY: Filters = {
  categories: [], subcategories: [], tags: [], strains: [], effects: [], flavours: [], brands: [],
  priceMin: null, priceMax: null, thcMin: null,
  inStockOnly: false, onSaleOnly: false, minRating: null, q: '',
};

/** Filters locked by the page itself (a category, subcategory or collection archive). */
export const baseFilter = writable<{ category?: string; subcategory?: string; collection?: string }>({});
export const filters = writable<Filters>({ ...EMPTY });
export const sort = writable<string>('featured');
export const view = writable<'grid' | 'list'>('grid');
export const page = writable<number>(1);
export const perPage = 24;

export const rows = writable<Row[] | null>(null);
export const loading = writable(false);
/** True once the visitor has actually touched a control. */
export const engaged = writable(false);

let fetched = false;

export async function ensureRows(prefix: string) {
  if (fetched) return;
  fetched = true;
  loading.set(true);
  try {
    const res = await fetch(`${prefix}/catalogue.json`);
    rows.set(await res.json());
  } catch {
    rows.set([]);
  }
  loading.set(false);
}

/* ------------------------------------------------------------- filtering */

/** A product "is in" a subcategory when it is its home or it is tagged with it. */
export function inSub(r: Row, slug: string): boolean {
  return r.sc === slug || (r.tg ?? []).includes(slug);
}

export function collectionMatch(r: Row, id: string): boolean {
  switch (id) {
    case 'new-arrivals': return r.nw;
    case 'deals': return r.sl;
    case 'top-picks': return r.ft;
    case 'cbd': return r.st === 'cbd' || r.sc === 'cbd-oil' || /\bcbd\b/i.test(r.n);
    case 'best-sellers': return true; // ordering handles this
    default: return true;
  }
}

export const results = derived(
  [rows, filters, baseFilter, sort],
  ([$rows, $f, $base, $sort]) => {
    if (!$rows) return null;
    let out = $rows;

    if ($base.category) out = out.filter((r) => r.c === $base.category);
    if ($base.subcategory) out = out.filter((r) => inSub(r, $base.subcategory!));
    if ($base.collection) out = out.filter((r) => collectionMatch(r, $base.collection!));

    if ($f.categories.length) out = out.filter((r) => $f.categories.includes(r.c));
    if ($f.subcategories.length) out = out.filter((r) => $f.subcategories.some((s) => inSub(r, s)));
    if ($f.tags.length) out = out.filter((r) => $f.tags.some((s) => inSub(r, s)));
    if ($f.strains.length) out = out.filter((r) => $f.strains.includes(r.st));
    if ($f.effects.length) out = out.filter((r) => $f.effects.some((e) => r.e.includes(e)));
    if ($f.flavours.length) out = out.filter((r) => $f.flavours.some((x) => r.f.includes(x)));
    if ($f.brands.length) out = out.filter((r) => $f.brands.includes(r.b));
    if ($f.priceMin != null) out = out.filter((r) => r.p >= $f.priceMin!);
    if ($f.priceMax != null) out = out.filter((r) => r.p <= $f.priceMax!);
    if ($f.thcMin != null) out = out.filter((r) => (r.t ?? 0) >= $f.thcMin!);
    if ($f.inStockOnly) out = out.filter((r) => r.ns);
    if ($f.onSaleOnly) out = out.filter((r) => r.sl);
    if ($f.minRating != null) out = out.filter((r) => r.r >= $f.minRating!);

    if ($f.q.trim()) {
      const needle = $f.q.trim().toLowerCase();
      out = out.filter((r) => `${r.n} ${r.b} ${r.ty}`.toLowerCase().includes(needle));
    }

    const sorted = [...out];
    switch ($sort) {
      case 'price-asc': sorted.sort((a, b) => a.p - b.p); break;
      case 'price-desc': sorted.sort((a, b) => b.p - a.p); break;
      case 'rating': sorted.sort((a, b) => b.r - a.r || b.rc - a.rc); break;
      case 'potency': sorted.sort((a, b) => (b.t ?? -1) - (a.t ?? -1)); break;
      case 'name': sorted.sort((a, b) => a.n.localeCompare(b.n)); break;
      case 'newest': sorted.sort((a, b) => Number(b.nw) - Number(a.nw) || b.w - a.w); break;
      case 'bestselling': sorted.sort((a, b) => b.rc - a.rc); break;
      // the licensed menu leads, matching the server-rendered first page
      default: sorted.sort((a, b) => Number(MENU.has(b.c)) - Number(MENU.has(a.c)) || Number(b.ft) - Number(a.ft) || b.rc - a.rc || b.r - a.r);
    }
    return sorted;
  },
);

/** Number of user-applied (not page-locked) filters. */
export const activeCount = derived(filters, ($f) => {
  let n = 0;
  n += $f.categories.length + $f.subcategories.length + $f.tags.length + $f.strains.length
    + $f.effects.length + $f.flavours.length + $f.brands.length;
  if ($f.priceMin != null || $f.priceMax != null) n++;
  if ($f.thcMin != null) n++;
  if ($f.inStockOnly) n++;
  if ($f.onSaleOnly) n++;
  if ($f.minRating != null) n++;
  if ($f.q.trim()) n++;
  return n;
});

export function toggle(key: ListKey, value: string) {
  filters.update((f) => {
    const list = f[key];
    return {
      ...f,
      [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value],
    };
  });
  engaged.set(true);
  page.set(1);
}

export function patch(part: Partial<Filters>) {
  filters.update((f) => ({ ...f, ...part }));
  engaged.set(true);
  page.set(1);
}

export function reset() {
  filters.set({ ...EMPTY });
  page.set(1);
  engaged.set(true);
}

/* ------------------------------------------------------------- url sync */

const URL_KEYS: [ListKey, string][] = [
  ['categories', 'category'], ['subcategories', 'sub'], ['tags', 'tag'],
  ['strains', 'strain'], ['effects', 'effect'], ['flavours', 'flavour'], ['brands', 'brand'],
];

/** Read ?category=…&sub=…&strain=… into the store. Call once on mount. */
export function readUrl() {
  if (typeof location === 'undefined') return;
  const sp = new URLSearchParams(location.search);
  const next: Filters = { ...EMPTY };
  let any = false;
  for (const [key, param] of URL_KEYS) {
    const vals = sp.getAll(param).flatMap((v) => v.split(','));
    if (vals.length && vals[0]) { (next[key] as string[]) = vals; any = true; }
  }
  const q = sp.get('q');
  if (q) { next.q = q; any = true; }
  if (sp.get('sale') === '1') { next.onSaleOnly = true; any = true; }
  const s = sp.get('sort');
  if (s) sort.set(s);
  if (any) { filters.set(next); engaged.set(true); }
}

/** Reflect the current filters back into the address bar. */
export function writeUrl() {
  if (typeof history === 'undefined') return;
  const f = get(filters);
  const sp = new URLSearchParams();
  for (const [key, param] of URL_KEYS) {
    const list = f[key] as string[];
    if (list.length) sp.set(param, list.join(','));
  }
  if (f.q.trim()) sp.set('q', f.q.trim());
  if (f.onSaleOnly) sp.set('sale', '1');
  const s = get(sort);
  if (s !== 'featured') sp.set('sort', s);
  const qs = sp.toString();
  history.replaceState(null, '', qs ? `${location.pathname}?${qs}` : location.pathname);
}
