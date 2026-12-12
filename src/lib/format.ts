/**
 * Client-safe formatting helpers.
 *
 * Svelte islands receive a plain `RegionInfo` object as a prop rather than the
 * full Region config, so this module has no server-only imports.
 */

export interface RegionInfo {
  code: string;
  prefix: string;
  locale: string;
  currency: string;
  symbol: string;
  symbolPosition: 'before' | 'after';
  rate: number;
  freeShipping: number;
  shippingFee: number;
  tax: number;
  minAge: number;
  deliveryMin: number;
  deliveryMax: number;
}

function decimalsFor(currency: string): number {
  return currency === 'SEK' || currency === 'ZAR' ? 0 : 2;
}

/** Catalogue price -> localised string. */
export function price(baseEur: number, r: RegionInfo): string {
  return local(baseEur * r.rate, r);
}

/**
 * Already-local amount -> localised string.
 *
 * Rounded to whole units to match the server formatter: catalogue prices are
 * stored as whole euros, so anything derived from them (line totals, cart
 * subtotals, shipping) prints `.00` instead of a stray cent.
 */
export function local(input: number, r: RegionInfo): string {
  const value = Math.round(input);
  const d = decimalsFor(r.currency);
  const amount = value.toLocaleString(r.locale, {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
  const gap = /^[A-Za-z]{3,}$/.test(r.symbol) ? ' ' : '';
  return r.symbolPosition === 'before'
    ? `${r.symbol}${gap}${amount}`
    : `${amount} ${r.symbol}`;
}

/** Region-aware URL builder: href(r, 'shop') -> '/shop'. */
export function href(r: RegionInfo, path = ''): string {
  const clean = path.replace(/^\/+|\/+$/g, '');
  if (!clean) return r.prefix || '/';
  return `${r.prefix}/${clean}`;
}

/** Fallback for hot-linked supplier images that 404. */
export const FALLBACK_IMAGE = '/images/placeholder.svg';

export function onImageError(e: Event) {
  const el = e.currentTarget as HTMLImageElement;
  if (el.dataset.fellBack) return;
  el.dataset.fellBack = '1';
  el.src = FALLBACK_IMAGE;
}
