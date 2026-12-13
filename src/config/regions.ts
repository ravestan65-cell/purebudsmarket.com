/**
 * Pure Buds Market — market configuration.
 *
 * ┌─────────────────────────────────────────────────────────────────────────┐
 * │ THE STORE SELLS IN EUROPE ONLY. ENGLISH, PRICED IN US DOLLARS.          │
 * └─────────────────────────────────────────────────────────────────────────┘
 *
 * `REGIONS` holds the one market — Europe — at the site root with no URL
 * prefix. There is no second market, no second language and no second
 * currency anywhere in the codebase: nothing ships outside Europe, nothing is
 * quoted in a foreign currency, and no overseas storefront is generated.
 *
 * The region machinery below is kept because every route is written as
 * `[...region]` and the helpers give pages a single typed place to read the
 * store's currency, shipping thresholds, tax rate and age limit from. It
 * resolves to the European market and nothing else, and there is no region
 * switcher, no "choose your region" page and no hreflang alternate anywhere in
 * the build.
 *
 * Prices are stored and displayed in US dollars, so `rate` is 1 and every total is
 * exact integer arithmetic. Nothing else in the codebase hard-codes a
 * currency.
 */

/** The storefront is English-only. */
export type LangCode = 'en';

export interface Region {
  /** URL segment + internal id. */
  code: string;
  /** URL prefix, '' for the root storefront. */
  prefix: string;
  /** Market name shown in store chrome. */
  label: string;
  /** Country name, used in structured data and admin-facing copy. */
  country: string;
  /** Translation dictionary this region reads from. */
  lang: LangCode;
  /** BCP-47 tag emitted in <html lang>. */
  locale: string;
  currency: string;
  symbol: string;
  /** Symbol placement. */
  symbolPosition: 'before' | 'after';
  /**
   * Store currency multiplier applied to catalogue prices. Always 1: the
   * catalogue is priced in US dollars and displayed in US dollars, so money is stored in
   * the currency it is shown in.
   */
  rate: number;
  /** Emoji flag — retained as a text fallback only. */
  flag: string;
  /** ISO 3166-1 alpha-2 code for the SVG flag in /images/flags/. */
  flagCode: string;
  /** Free-shipping threshold, USD. */
  freeShipping: number;
  /** Flat shipping fee below the threshold, USD. */
  shippingFee: number;
  /** Typical delivery window, working days. */
  delivery: [number, number];
  /** Tax added at checkout. Zero: catalogue prices already include VAT. */
  tax: number;
  /** Minimum legal purchase age enforced by the age gate. */
  minAge: number;
  /** Shown in the compliance banner + on the compliance page. */
  legalNote: string;
  /**
   * Cities used by the recent-order notifications. European cities only — the
   * store ships within Europe, so these are the only places an order can come
   * from.
   */
  cities: string[];
}

export const REGIONS: Region[] = [
  /*
   * The one market. Orders ship from our Dutch fulfilment centre to European
   * addresses, priced in US dollars with VAT already included in every figure
   * shown — hence `tax: 0`, which keeps checkout from adding it twice.
   */
  {
    code: 'eu', prefix: '', label: 'Europe', country: 'Europe',
    lang: 'en', locale: 'en-US', currency: 'USD', symbol: '$', symbolPosition: 'before',
    rate: 1, flag: '🇪🇺', flagCode: 'eu', freeShipping: 75, shippingFee: 5.95, delivery: [2, 5],
    tax: 0.0, minAge: 21,
    legalNote: 'Ships to European addresses only, in countries where the listed products are lawful. You must be 21 or older. Compliance is verified on every order.',
    cities: [
      'Amsterdam', 'Berlin', 'Paris', 'Madrid', 'Milan',
      'Vienna', 'Lisbon', 'Copenhagen', 'Dublin', 'Prague',
    ],
  },
];

export const DEFAULT_REGION = REGIONS[0];

const REGION_BY_CODE = new Map(REGIONS.map((r) => [r.code, r]));

/** Resolve the `[...region]` route param (undefined at the site root). */
export function getRegion(code?: string | undefined): Region {
  if (!code) return DEFAULT_REGION;
  return REGION_BY_CODE.get(code) ?? DEFAULT_REGION;
}

/**
 * Path list for `getStaticPaths()`. One entry, un-prefixed: the European
 * storefront sits at the site root.
 */
export function regionPaths() {
  return REGIONS.map((r) => ({
    params: { region: r.code === DEFAULT_REGION.code ? undefined : r.code },
    props: { regionCode: r.code },
  }));
}

/** Build a store URL: url(region, 'shop') -> '/shop'. */
export function url(region: Region, path = ''): string {
  const clean = path.replace(/^\/+|\/+$/g, '');
  if (!clean) return region.prefix || '/';
  return `${region.prefix}/${clean}`;
}

/**
 * hreflang alternates — always empty.
 *
 * There is one storefront in one language for one market. A lone
 * self-referential hreflang plus an x-default pointing at the same URL tells
 * search engines nothing, and Google treats a one-entry cluster as a mistake.
 * The canonical tag in Base.astro is doing the whole job on its own.
 */
export function alternates(_path = ''): { hreflang: string; href: string }[] {
  return [];
}
