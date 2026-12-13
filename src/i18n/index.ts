/**
 * Translation + formatting helpers.
 *
 * Usage inside an Astro page or component:
 *   const region = getRegion(Astro.params.region);
 *   const t = useTranslations(region.lang);
 *   t('common.addToCart')
 *   t('age.title', { age: region.minAge })
 */

import { dictionaries, en, type Dictionary, type UIKey } from './ui';
import type { LangCode, Region } from '../config/regions';

export type { UIKey } from './ui';

export type Translator = (key: UIKey, vars?: Record<string, string | number>) => string;

function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name) =>
    name in vars ? String(vars[name]) : match,
  );
}

export function useTranslations(lang: LangCode): Translator {
  const dict: Dictionary = dictionaries[lang] ?? {};
  return (key, vars) => interpolate(dict[key] ?? en[key] ?? key, vars);
}

/** Plain object of every resolved string. Prefer `dictSubset` for islands. */
export function dictFor(lang: LangCode): Record<string, string> {
  const dict: Dictionary = dictionaries[lang] ?? {};
  const out: Record<string, string> = {};
  for (const key of Object.keys(en) as UIKey[]) out[key] = dict[key] ?? en[key];
  return out;
}

/**
 * Only the strings an island actually needs.
 *
 * Astro serialises every island prop into the HTML, so handing each component
 * the full ~260-key catalogue costs tens of kilobytes per island. Passing a
 * prefix-filtered subset keeps pages small — the homepage drops from ~370 kB to
 * well under half that.
 */
export function dictSubset(lang: LangCode, prefixes: string[]): Record<string, string> {
  const dict: Dictionary = dictionaries[lang] ?? {};
  const out: Record<string, string> = {};
  for (const key of Object.keys(en) as UIKey[]) {
    if (prefixes.some((p) => (p.endsWith('.') ? key.startsWith(p) : key === p))) {
      out[key] = dict[key] ?? en[key];
    }
  }
  return out;
}

/** Prefix sets for each hydrated component. */
export const DICT_KEYS = {
  ageGate: [
    'age.', 'region.current', 'common.back',
    'announce.labTested', 'product.discreet',
  ],
  search: ['search.', 'common.searchPlaceholder', 'common.searchLong', 'common.close',
    'common.loading', 'nav.search'],
  cart: ['cart.', 'common.subtotal', 'common.checkout', 'common.remove', 'common.close',
    'common.quantity', 'nav.cart', 'common.continueShopping'],
  region: ['region.', 'common.close'],
  social: ['social.'],
  mobileNav: ['nav.', 'region.', 'common.close'],
  newsletter: ['home.newsletter', 'home.newsletterSub', 'home.newsletterCta', 'home.newsletterOk',
    'home.newsletterConsent', 'common.email', 'common.sending'],
  shop: ['shop.', 'common.', 'region.current', 'region.note', 'product.addWishlist', 'nav.categories', 'spec.title', 'form.'],
  checkout: ['checkout.', 'ship.', 'pay.', 'cart.', 'common.', 'confirm.'],
  account: ['account.', 'common.', 'wishlist.'],
  faq: ['faq.', 'common.'],
  contact: ['contact.', 'common.'],
  lab: ['lab.', 'common.'],
} as const;

/* -------------------------------------------------------------- formatting */

/** Catalogue price -> dollar string. */
export function formatPrice(base: number, region: Region): string {
  return formatLocal(base * region.rate, region);
}

/** Already-local amount (e.g. a shipping threshold) -> currency string. */
export function formatLocal(input: number, region: Region): string {
  // Every price on this storefront is a whole dollar — see the pricing block in
  // src/data/products.ts. Rounding here as well means any figure derived from
  // one (a discounted subtotal, a tax line) also lands on `.00` rather than
  // exposing a stray cent.
  const value = Math.round(input);
  // US dollars: always two decimals, symbol tight against the number.
  const amount = value.toLocaleString(region.locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${region.symbol}${amount}`;
}

export function formatDate(iso: string, region: Region): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(region.locale, { year: 'numeric', month: 'long', day: 'numeric' });
}

export function formatNumber(n: number, region: Region): string {
  return n.toLocaleString(region.locale);
}
