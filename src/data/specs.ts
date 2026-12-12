/**
 * Technical specification derivation.
 *
 * Shoppers buying cannabis compare on numbers — potency, dose per piece, net
 * weight, ratio — and the catalogue only carries two of those as structured
 * fields (`thc`, `cbd`), and only for part of the range: 428 of 1000 products
 * have a THC figure, none of the edibles do. Everything else the supplier
 * stated lives inside the product name, the variant label and the supplier's
 * own description.
 *
 * This module mines those three strings for measurements that are actually
 * written down, and returns them as a typed list. NOTHING HERE INVENTS A
 * NUMBER. If a product does not state a potency, it gets no potency row —
 * the card and the product page simply show the specs that do exist (format,
 * strain type, terpenes, net weight), which every product has at least three
 * of. A fabricated percentage on a cannabis listing is a labeling offense in
 * every market this store serves, so the rule is absolute: parse or omit.
 *
 * Labels are i18n keys (`spec.*` in src/i18n/ui.ts); values are formatted
 * numbers with units, which need no translating.
 */

import type { Product } from './products';

export interface Spec {
  /** Translation key, e.g. `spec.thc`. */
  key: string;
  /**
   * Verbatim label from the supplier's data sheet, for rows that have no
   * translation key of their own. The UI prints `label ?? t(key)`.
   */
  label?: string;
  /** Formatted value — already carries its unit. */
  value: string;
  /**
   * Where the figure came from, so the UI can mark parsed values as the
   * supplier's own claim rather than a lab-verified field.
   *   `field` — a structured catalogue column
   *   `stated` — parsed out of the supplier's name/description text
   */
  origin: 'field' | 'stated';
}

/* ------------------------------------------------------------------ helpers */

/** Trims a parsed number to at most 2 decimals and drops a trailing `.0`. */
function num(n: number): string {
  return String(Math.round(n * 100) / 100);
}

/** `1,000` and `1 000` both mean one thousand. */
function toNumber(raw: string): number {
  return parseFloat(raw.replace(/[,\s](?=\d{3}\b)/g, ''));
}

/** Cannabinoid names normalised to the way they are printed on a label. */
const CANNABINOID: Record<string, string> = {
  thc: 'THC', thca: 'THCA', thcv: 'THCV', thcp: 'THCP',
  cbd: 'CBD', cbda: 'CBDA', cbdv: 'CBDV',
  cbn: 'CBN', cbg: 'CBG', cbc: 'CBC',
  hhc: 'HHC', cbt: 'CBT',
  'delta-8': 'Δ8-THC', 'delta 8': 'Δ8-THC', 'delta8': 'Δ8-THC', 'd8': 'Δ8-THC',
  'delta-9': 'Δ9-THC', 'delta 9': 'Δ9-THC', 'delta9': 'Δ9-THC', 'd9': 'Δ9-THC',
  'delta-10': 'Δ10-THC', 'delta 10': 'Δ10-THC', 'delta10': 'Δ10-THC',
};

/** Matches any cannabinoid spelling above, longest alternative first. */
const CANNA_RE = 'delta[\\s-]?10|delta[\\s-]?8|delta[\\s-]?9|thcv|thcp|thca|cbda|cbdv|thc|cbd|cbn|cbg|cbc|hhc';

function canonical(raw: string): string | null {
  const k = raw.toLowerCase().replace(/\s+/g, ' ').trim();
  return CANNABINOID[k] ?? CANNABINOID[k.replace(/[\s-]/g, '')] ?? null;
}

/** Words that mark a figure as a single serving rather than a pack total. */
const PER_UNIT = 'gummy|gummies|piece|pieces|belt|belts|serving|servings|capsule|capsules|chew|chews|square|squares|drop|drops|mint|mints|bite|bites|pearl|pearls|tablet|tablets|jelly|jellies|cookie|dose|ml';

/** Supplier size slugs — shown verbatim today, which is not a size a shopper reads. */
const SIZE_SLUG: Record<string, string> = {
  half_gram: '0.5 g',
  gram: '1 g',
  eighth_ounce: '3.5 g (⅛ oz)',
  quarter_ounce: '7 g (¼ oz)',
  half_ounce: '14 g (½ oz)',
  ounce: '28 g (1 oz)',
};

/** Human-readable variant label — `eighth_ounce` is a database key, not a size. */
export function sizeLabel(label: string): string | null {
  if (!label) return null;
  const slug = SIZE_SLUG[label.toLowerCase()];
  if (slug) return slug;
  if (/^(each|default|n\/a|none)$/i.test(label)) return null;
  if (/^\d+[-\s]?pack$/i.test(label)) return label.replace(/[-_]/g, ' ');
  if (/^\d+ (seeds?|pcs)$/i.test(label)) return label;
  return label;
}

/* ---------------------------------------------------------------- extraction */

interface Mined {
  /** Pack totals in mg, keyed by canonical cannabinoid name. */
  totals: Map<string, number>;
  /** Per-serving dose in mg, keyed by canonical cannabinoid name. */
  perUnit: Map<string, number>;
  /**
   * Percentages, keyed by canonical cannabinoid name. `text` is what gets
   * printed — a single figure or the stated range.
   */
  percent: Map<string, { lo: number; top: number; text: string }>;
  /** Units in the pack. */
  count: number | null;
  /** Net weight in grams. */
  grams: number | null;
  /** Fill volume in millilitres. */
  ml: number | null;
  /** A size the supplier stated in ounces, reprinted verbatim — see below. */
  ounces: string | null;
  /** Paper/cone length in millimetres. */
  mm: number | null;
  /** e.g. `1:1`, `20:1`, `2:1:1`. */
  ratio: string | null;
  /** What the ratio counts, e.g. `CBD:THC`. */
  ratioOf: string | null;
  /** Stated terpene content, e.g. `4–7%`. */
  terpenePct: string | null;
  /** A stated Δ9 compliance ceiling, e.g. `<0.3%`. */
  hempCompliant: boolean;
  /** An unattributed mg figure — a total dose with no cannabinoid named. */
  bareMg: number | null;
}

function mine(p: Product): Mined {
  const name = p.name ?? '';
  const variants = p.variants.map((v) => v.label).join(' ');
  const desc = p.description ?? '';
  // Name and variant label are the supplier's own labeling and are dense with
  // real figures; the description is prose and needs the stricter patterns.
  const label = `${name} ${variants}`;
  const all = `${label} ${desc}`;

  const out: Mined = {
    totals: new Map(), perUnit: new Map(), percent: new Map(),
    count: null, grams: null, ml: null, mm: null, ounces: null,
    ratio: null, ratioOf: null, terpenePct: null,
    hempCompliant: false, bareMg: null,
  };

  /* ---- milligram figures ------------------------------------------------ */
  // "600mg THC", "100mg CBD/100mg THC", "300mg CBG / 100mg THC"
  for (const m of all.matchAll(new RegExp(`(\\d[\\d,. ]*?)\\s*mg\\s*(?:of\\s+)?(${CANNA_RE})`, 'gi'))) {
    const c = canonical(m[2]);
    const v = toNumber(m[1]);
    if (!c || !isFinite(v) || v <= 0) continue;
    // "CBD:300MG THC:15MG" — the 300 belongs to the CBD in front of it, and the
    // THC that follows is the label of the *next* figure. Suppliers write doses
    // both ways round, so a number already claimed by a leading cannabinoid is
    // skipped here and picked up by the reversed pattern below.
    if (new RegExp(`(?:${CANNA_RE})\\s*[:=]\\s*$`, 'i').test(all.slice(Math.max(0, m.index - 12), m.index))) continue;
    // Look just past the match for "per gummy" / "each" — that makes it a
    // serving, not a pack total.
    const tail = all.slice(m.index + m[0].length, m.index + m[0].length + 28);
    const isServing = new RegExp(`^\\s*(?:per|/|each|a)\\s*(?:${PER_UNIT})`, 'i').test(tail);
    const bucket = isServing ? out.perUnit : out.totals;
    bucket.set(c, Math.max(bucket.get(c) ?? 0, v));
  }

  // "Dosage: 100mg THC" written the other way round — "THC: 100mg", "THC 25 mg"
  for (const m of all.matchAll(new RegExp(`(${CANNA_RE})\\s*[:\\s]\\s*(\\d[\\d,. ]*?)\\s*mg`, 'gi'))) {
    const c = canonical(m[1]);
    const v = toNumber(m[2]);
    if (!c || !isFinite(v) || v <= 0) continue;
    if (!out.totals.has(c) && !out.perUnit.has(c)) out.totals.set(c, v);
  }

  // "60mg per piece", "10mg per gummy", "5mg each" — no cannabinoid named, so
  // it is the serving size of whatever the pack is dosed with.
  const serving = all.match(new RegExp(`(\\d[\\d,. ]*?)\\s*mg\\s*(?:per|/|each)\\s*(?:${PER_UNIT})`, 'i'));
  if (serving) {
    const v = toNumber(serving[1]);
    if (isFinite(v) && v > 0 && out.perUnit.size === 0) out.perUnit.set('', v);
  }

  // A lone "(1000mg)" or a "500 mg" variant label: a stated dose with no
  // cannabinoid attached to it.
  if (out.totals.size === 0) {
    const bare = label.match(/(?:\(|\[|^|\s)(\d[\d,. ]*?)\s*mg\b/i);
    if (bare) {
      const v = toNumber(bare[1]);
      if (isFinite(v) && v > 0) out.bareMg = v;
    }
  }

  /* ---- percentages ------------------------------------------------------ */
  // Suppliers state potency as a single figure or as the range the batch fell
  // in ("THC 15-17%"). Both are kept verbatim — narrowing a range to its top
  // end would overstate the product.
  // Matches "24%", "15-17%" and "23% – 30%" — suppliers write the range both
  // with one percent sign and with two. Includes the trailing sign.
  //
  // The `\.\d+` alternative is not cosmetic: hemp listings write their Δ9
  // ceiling as "<.3% Delta-9 THC" with no leading zero, and a pattern that
  // demands a leading digit matches the "3%" instead — turning "less than a
  // third of a percent" into "three percent" on the page.
  const N = '(?:\\d{1,2}(?:\\.\\d+)?|\\.\\d+)';
  const RANGE = `(${N})\\s*%?\\s*(?:[-–]\\s*(${N}))?\\s*%`;
  const record = (c: string | null, lo: string, hi: string | undefined, ceiling = false) => {
    const v = parseFloat(lo);
    if (!c || !isFinite(v) || v < 0) return;
    const top = hi ? parseFloat(hi) : v;
    // "CBD 0-1%" is a real statement; a bare "0%" is a parse artefact.
    if (!(top > 0)) return;
    /*
     * "<.3% Delta-9 THC" and "less than 0.3% THC" state a legal ceiling the
     * batch stays under, not what is in it. Printing a ceiling as a potency
     * overstates the product — for a Δ9 limit it means hemp compliance, and
     * for anything else the honest answer is to say nothing.
     */
    if (ceiling) {
      // Only a Δ9 ceiling is the hemp claim, and only at the legal threshold.
      // Reading any capped THC figure as compliance printed "< 0.3% Δ9-THC" on
      // a shatter whose copy says "CBD CONTENT <1-2% THC CONTENT 81.2%" — the
      // cap there belongs to the CBD, and the claim was false either way.
      if (c === 'Δ9-THC' && top <= 0.3) out.hempCompliant = true;
      return;
    }
    // Same figure written without the "<": a sub-0.3% Δ9 reading is the hemp
    // ceiling being quoted rather than this product's potency.
    if (c === 'Δ9-THC' && top <= 0.3) { out.hempCompliant = true; return; }
    const prev = out.percent.get(c);
    if (prev && prev.top >= top) return;
    out.percent.set(c, { lo: v, top, text: hi ? `${num(v)}–${num(top)}%` : `${num(v)}%` });
  };

  /**
   * True when a figure is capped rather than stated — either the qualifier sits
   * just before the match ("<.3% Delta-9") or inside it, between the
   * cannabinoid name and the number ("Delta-9 THC: less than 0.3%").
   */
  const CEILING = '(?:<|≤|under|below|less\\s+than|no\\s+more\\s+than|max(?:imum)?(?:\\s+of)?)';
  const BEFORE = new RegExp(`${CEILING}\\s*$`, 'i');
  const WITHIN = new RegExp(CEILING, 'i');
  const capped = (m: RegExpExecArray | RegExpMatchArray) =>
    BEFORE.test(all.slice(Math.max(0, (m.index ?? 0) - 18), m.index)) || WITHIN.test(m[0]);

  // "20% Total Delta-8", "90% THC", "15-17% THC"
  for (const m of all.matchAll(new RegExp(`${RANGE}\\s*(?:total\\s+)?(${CANNA_RE})`, 'gi'))) {
    // Same collision as the milligram figures: in "THC 15-17%CBD 0-1%" the
    // 15-17 is the THC in front of it, and the CBD after the percent sign
    // labels the figure that follows. Leave it to the reversed pattern.
    if (new RegExp(`(?:${CANNA_RE})\\s*(?:content|level)?\\s*[:=]?\\s*$`, 'i').test(all.slice(Math.max(0, m.index - 16), m.index))) continue;
    record(canonical(m[3]), m[1], m[2], capped(m));
  }
  // "THC: 24%", "Total THC 24.5 %", "THC 15-17%"
  for (const m of all.matchAll(new RegExp(`(?:total\\s+)?(${CANNA_RE})\\s*(?:content|level)?\\s*[:\\s]\\s*${RANGE}`, 'gi'))) {
    if (!out.percent.has(canonical(m[1]) ?? '')) record(canonical(m[1]), m[2], m[3], capped(m));
  }
  // `0?\.3` because hemp listings drop the leading zero as often as not.
  if (/less than 0?\.30?\s*%|<\s*0?\.30?\s*%|0?\.30?%\s*(?:delta[\s-]?9|thc)|farm bill compliant/i.test(all)) {
    out.hempCompliant = true;
  }

  // "contains approximately 4-7% terpenes"
  const terp = all.match(/(\d{1,2}(?:\.\d+)?(?:\s*[-–]\s*\d{1,2}(?:\.\d+)?)?)\s*%\s*(?:total\s+)?terpene/i);
  if (terp) out.terpenePct = `${terp[1].replace(/\s*[-–]\s*/, '–')}%`;

  /* ---- counts ----------------------------------------------------------- */
  const count =
    label.match(/\[(\d{1,3})\s*(?:pk|pack|ct|count)\]/i) ??
    label.match(/\b(\d{1,3})\s*[-–]?\s*(?:piece|pieces|pcs|pack|pk|count|ct)\b/i) ??
    all.match(/\b(?:jar|pack|box|tin|tube)\s+of\s+(\d{1,3})\b/i) ??
    // `PER_UNIT` minus `ml`: a millilitre is a volume, not a thing you can have
    // five of. Left in, ".5 ML" reads as a five-piece pack.
    all.match(new RegExp(`\\b(\\d{1,3})\\s+(?:${PER_UNIT.replace(/\|ml$/, '')}|joints|pre[\\s-]?rolls|cones|papers|leaves)\\b`, 'i'));
  if (count) {
    const v = parseInt(count[1], 10);
    if (v > 1 && v <= 500) out.count = v;
  }

  /* ---- weight, volume, length ------------------------------------------- */
  for (const raw of p.variants.map((v) => v.label)) {
    const slug = SIZE_SLUG[raw.toLowerCase()];
    const g = (slug ?? raw).match(/^(\d*\.?\d+)\s*g\b/i);
    if (g) { out.grams = parseFloat(g[1]); break; }
  }
  if (out.grams == null) {
    const g =
      name.match(/\[\s*(\d*\.?\d+)\s*g\s*\]/i) ??
      name.match(/\b(\d*\.?\d+)\s*g(?:ram)?s?\b(?![a-z])/i) ??
      desc.match(/\b(\d*\.?\d+)\s*g(?:ram)?s?\s+(?:of\s+)?(?:flower|bud|hash|rosin|resin|concentrate|net)\b/i);
    if (g) {
      const v = parseFloat(g[1]);
      if (isFinite(v) && v > 0 && v <= 1000) out.grams = v;
    }
  }
  /*
   * Ounces are quoted, never converted. "12oz" on a soda and "1oz" on a balm
   * stick are the same three characters but different quantities — one is a
   * fluid ounce, the other is mass — and the supplier's copy does not say
   * which. Multiplying by 28.35 regardless printed "Net weight 340.2 g" for a
   * can of drink. Reprinting the label makes no claim we cannot support.
   */
  const oz = label.match(/\[?\s*(\d*\.?\d+)\s*oz\b/i);
  if (oz) {
    const v = parseFloat(oz[1]);
    if (isFinite(v) && v > 0) out.ounces = `${num(v)} oz`;
  }

  const ml = label.match(/(\d*\.?\d+)\s*ml\b/i) ?? desc.match(/(\d*\.?\d+)\s*ml\b/i);
  if (ml) {
    const v = parseFloat(ml[1]);
    if (isFinite(v) && v > 0) out.ml = v;
  }

  const mm = label.match(/(\d{2,3})\s*mm\b/i);
  if (mm) out.mm = parseInt(mm[1], 10);

  /* ---- ratio ------------------------------------------------------------ */
  const ratio =
    all.match(new RegExp(`\\b(\\d{1,3}:\\d{1,3}(?::\\d{1,3})?)\\s*(${CANNA_RE})\\s*:\\s*(${CANNA_RE})`, 'i')) ??
    label.match(/(?:^|[\s(\[])(\d{1,3}:\d{1,3}(?::\d{1,3})?)(?=[\s)\]]|$)/);
  if (ratio) {
    out.ratio = ratio[1];
    if (ratio[2] && ratio[3]) {
      const a = canonical(ratio[2]);
      const b = canonical(ratio[3]);
      if (a && b) out.ratioOf = `${a}:${b}`;
    }
  }
  // No fallback hunt for "CBD:THC" elsewhere in the prose: a ratio label found
  // in a different sentence from the ratio itself is as likely to invert it as
  // to explain it, and a wrong ratio is worse than a bare one.

  return out;
}

/* -------------------------------------------------------------- composition */

/** Cached — the PDP, the card and the catalogue endpoint all ask for the same product. */
const CACHE = new Map<string, Spec[]>();

/**
 * Every technical detail the supplier states for this product, ordered the way
 * a buyer reads a label: potency first, then dose, then physical size, then
 * composition, then provenance.
 */
/**
 * Data-sheet rows that have a translation key of their own. Everything else
 * on the sheet is shown under its supplier label.
 */
const SHEET_KEYS: Record<string, string> = {
  THC: 'product.thc',
  CBD: 'product.cbd',
  Genetics: 'spec.genetics',
  'Flowering Time': 'spec.floweringTime',
  'Flowering Type': 'spec.floweringType',
  'Yield (Indoor)': 'spec.yieldIndoor',
  'Yield (Outdoor)': 'spec.yieldOutdoor',
  'Height (Indoor)': 'spec.heightIndoor',
  'Height (Outdoor)': 'spec.heightOutdoor',
  Sex: 'spec.sex',
  'Grow difficulty': 'spec.difficulty',
  Parents: 'spec.parents',
  Terpenes: 'product.terpenes',
  Material: 'spec.material',
  Length: 'spec.length',
  Volume: 'spec.volume',
  Weight: 'spec.netWeight',
  Size: 'spec.size',
  Format: 'spec.format',
  Quantity: 'spec.count',
};

/** Sheet rows that duplicate what the card and chips already print. */
const SHEET_SKIP = new Set(['Brand', 'Available as', 'Effects', 'Taste / Aroma', 'Awards', 'Suitable for', 'Climate suitability:']);

/** The supplier's data sheet as typed spec rows, in the sheet's own order. */
function sheetSpecs(p: Product): Spec[] {
  const out: Spec[] = [];
  for (const [label, raw] of Object.entries(p.specs ?? {})) {
    const value = raw.trim();
    if (!value || SHEET_SKIP.has(label)) continue;
    // a bare "Medium"/"Low" potency is a supplier grade, not a figure — keep it,
    // but a cannabinoid row only counts as potency when it states a percentage
    const key = SHEET_KEYS[label];
    if ((label === 'THC' || label === 'CBD') && !/%/.test(value)) {
      out.push({ key: 'spec.sheet', label, value, origin: 'stated' });
      continue;
    }
    out.push(key ? { key, value, origin: 'stated' } : { key: 'spec.sheet', label, value, origin: 'stated' });
  }
  return out;
}

export function productSpecs(p: Product): Spec[] {
  const hit = CACHE.get(p.slug);
  if (hit) return hit;

  // The supplier's data sheet is the source of truth wherever there is one;
  // text-mining below is only the fallback for products without a sheet.
  if (p.specs && Object.keys(p.specs).length) {
    const sheet = sheetSpecs(p);
    // potency first, the way a buyer reads a seed pack
    const order = (k: string) => (k === 'product.thc' ? 0 : k === 'product.cbd' ? 1 : 2);
    sheet.sort((a, b) => order(a.key) - order(b.key));
    CACHE.set(p.slug, sheet);
    return sheet;
  }

  const m = mine(p);
  const specs: Spec[] = [];
  const push = (key: string, value: string | null | undefined, origin: Spec['origin'] = 'stated') => {
    if (value) specs.push({ key, value, origin });
  };

  /* potency — structured columns win, parsed text fills the gaps */
  /*
   * Where the supplier's own copy states a percentage, that wins over the
   * catalogue column: the column was itself derived from this text by the
   * importer, and every conflict inspected was the importer having grabbed the
   * wrong figure out of a run-together line ("THC 15-17%CBD 0-1%" became
   * cbd: 17). The source beats its own derivative, and a stated range is kept
   * as a range rather than being flattened to its top end.
   */
  const statedThc = m.percent.get('THC');
  const statedCbd = m.percent.get('CBD');
  if (statedThc) push('product.thc', statedThc.text);
  else if (p.thc != null) push('product.thc', `${num(p.thc)}%`, 'field');

  if (statedCbd) push('product.cbd', statedCbd.text);
  else if (p.cbd != null) push('product.cbd', `${num(p.cbd)}%`, 'field');

  // any other cannabinoid stated as a percentage — Δ8 flower is the common case
  for (const [c, v] of m.percent) {
    if (c === 'THC' || c === 'CBD') continue;
    push('spec.cannabinoid', `${c} ${v.text}`);
  }

  /* dose */
  const totals = [...m.totals.entries()].sort((a, b) => b[1] - a[1]);
  if (totals.length) {
    push('spec.dosePack', totals.map(([c, v]) => `${num(v)} mg ${c}`).join(' · '));
  } else if (m.bareMg != null) {
    push('spec.dosePack', `${num(m.bareMg)} mg`);
  }

  const per = [...m.perUnit.entries()].sort((a, b) => b[1] - a[1]);
  if (per.length) {
    push('spec.doseUnit', per.map(([c, v]) => (c ? `${num(v)} mg ${c}` : `${num(v)} mg`)).join(' · '));
  }

  if (m.ratio) push('spec.ratio', m.ratioOf ? `${m.ratio} ${m.ratioOf}` : m.ratio);

  /* physical size */
  if (m.count != null) push('spec.count', String(m.count));
  if (m.grams != null) push('spec.netWeight', `${num(m.grams)} g`);
  if (m.ml != null) push('spec.volume', `${num(m.ml)} ml`);
  // Quoted, not converted — the label does not say whether it means mass or fluid.
  if (m.grams == null && m.ml == null && m.ounces) push('spec.size', m.ounces);
  if (m.mm != null) push('spec.length', `${m.mm} mm`);

  const size = sizeLabel(p.variants[0]?.label ?? '');
  // Only when it adds something the rows above did not already state.
  if (size && m.grams == null && m.ml == null && m.count == null && !m.ounces && !/mg/i.test(size)) {
    push('spec.size', size);
  }

  /* composition */
  if (p.subtype) push('spec.format', p.subtype, 'field');
  if (m.terpenePct) push('spec.terpeneContent', m.terpenePct);
  if (p.terpenes.length) push('product.terpenes', p.terpenes.join(', '), 'field');
  if (m.hempCompliant) push('spec.hemp', '< 0.3% Δ9-THC');

  CACHE.set(p.slug, specs);
  return specs;
}

/**
 * The two or three figures that belong on a product card.
 *
 * Returned as self-describing strings — "THC 24%", "10 × 60 mg", "3.5 g" —
 * rather than label/value pairs. A card has room for the number or for the word
 * explaining it, not both, and a value that carries its own unit reads
 * identically everywhere, so nothing here needs translating.
 *
 * The list is never padded to a fixed length: a card showing one real figure
 * beats a card showing one real figure and two filler rows.
 */
export function cardSpecs(p: Product, limit = 3): string[] {
  const all = productSpecs(p);
  const sheet = p.specs ?? {};

  // licensed-menu cannabis: potency, size, then the lead terpene
  if (['flower', 'prerolls', 'vapes', 'concentrates'].includes(p.category)) {
    // size is printed beside the price, so it is not repeated as a chip
    const out = [
      sheet.THC ? `THC ${sheet.THC}` : null,
      p.terpenes[0] ?? null,
      sheet.CBD ? `CBD ${sheet.CBD}` : null,
    ].filter((v): v is string => Boolean(v));
    if (out.length) return [...new Set(out)].slice(0, limit);
  }

  if (Object.keys(sheet).length && !['edibles', 'wellness'].includes(p.category)) {
    const weeks = (v: string) => v.replace(/\s*weeks?\b/i, ' wks').replace(/\s*days?\b/i, ' d');
    const short = (v: string) => (v.length > 22 ? `${v.slice(0, 20).trim()}…` : v);
    const picks: (string | null)[] = p.category === 'seeds'
      ? [
        /%/.test(sheet.THC ?? '') ? `THC ${sheet.THC}` : null,
        sheet['Flowering Time'] ? weeks(sheet['Flowering Time']) : null,
        sheet.Sex ?? null,
        /%/.test(sheet.CBD ?? '') ? `CBD ${sheet.CBD}` : null,
        sheet['Flowering Type'] ?? null,
      ]
      : ['Material', 'Pipe Material', 'Length', 'Height', 'Volume', 'Weight', 'Size', 'Type', 'Format', 'Quantity', 'Diameter', 'Number of caps', 'Cactus', 'For Vaporizer']
        .map((k) => (sheet[k] ? short(sheet[k]) : null));
    const out = picks.filter((v): v is string => Boolean(v));
    if (out.length) return [...new Set(out)].slice(0, limit);
  }

  const val = (k: string) => all.find((s) => s.key === k)?.value ?? null;

  const count = val('spec.count');
  const perUnit = val('spec.doseUnit');
  const pack = val('spec.dosePack');

  // "10 × 60 mg" says pack size and serving size in one figure, the way the
  // box does. Falling back to either alone when only one is stated.
  const dose = count && perUnit ? `${count} × ${perUnit}` : (pack ?? perUnit ?? null);

  const thc = val('product.thc');
  const out = [
    thc ? `THC ${thc}` : null,
    // Δ8/Δ10 products state their potency under that name, never as "THC"
    thc ? null : val('spec.cannabinoid'),
    dose,
    val('product.cbd') ? `CBD ${val('product.cbd')}` : null,
    val('spec.netWeight') ?? val('spec.volume') ?? val('spec.size'),
    val('spec.ratio'),
    val('spec.length'),
    // last resorts, so no card is ever completely specless: the format and the
    // dominant terpene are real facts stated for every product in the catalogue
    val('spec.format'),
    p.terpenes[0] ?? null,
  ].filter((v): v is string => Boolean(v));

  return [...new Set(out)].slice(0, limit);
}
