/**
 * Pure Buds Market — market configuration.
 *
 * ┌─────────────────────────────────────────────────────────────────────────┐
 * │ THE STORE SELLS IN THE USA ONLY. ENGLISH, PRICED IN US DOLLARS.         │
 * └─────────────────────────────────────────────────────────────────────────┘
 *
 * `REGIONS` holds the one market — USA — at the site root with no URL
 * prefix. There is no second market, no second language and no second
 * currency anywhere in the codebase: nothing ships outside the USA, nothing is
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
   * catalogue is priced in USD and displayed in USD.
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
}

export const REGIONS: Region[] = [
  /*
   * The one market. Orders ship within the USA, priced in US dollars.
   * `tax: 0` keeps checkout from adding tax on top of catalogue prices.
   */
  {
    code: 'us', prefix: '', label: 'United States', country: 'United States',
    lang: 'en', locale: 'en-US', currency: 'USD', symbol: '$', symbolPosition: 'before',
    rate: 1, flag: '🇺🇸', flagCode: 'us', freeShipping: 75, shippingFee: 5.95, delivery: [2, 5],
    tax: 0.0, minAge: 21,
    legalNote: 'Ships to US addresses only, in states where the listed products are lawful. You must be 21 or older. Compliance is verified on every order.',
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
 * Path list for `getStaticPaths()`. One entry, un-prefixed: the US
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
 * There is one storefront in one language for one market.
 */
export function alternates(_path = ''): { hreflang: string; href: string }[] {
  return [];
}
