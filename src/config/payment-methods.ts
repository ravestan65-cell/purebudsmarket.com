/**
 * Payment methods — one source of truth.
 *
 * Checkout and the footer both read this list. The site does not process
 * payments itself: the shopper picks a method, the order is emailed to the
 * shop, and payment is settled by that method afterwards (hand-off). Add or
 * remove entries here and both places follow.
 */

import type { UIKey } from '../i18n/ui';

export interface PaymentMethod {
  /** Stable key for the glyph and copy. */
  id: string;
  labelKey: UIKey;
  noteKey: UIKey;
  /** Glyph key handled in CheckoutFlow.svelte. */
  icon: 'bank' | 'btc' | 'apple' | 'google';
}

export const PAYMENT_METHODS: PaymentMethod[] = [
  { id: 'sepa',   labelKey: 'pay.sepa',   noteKey: 'pay.sepaNote',   icon: 'bank' },
  { id: 'crypto',  labelKey: 'pay.crypto',  noteKey: 'pay.cryptoNote',  icon: 'btc' },
];

/** Short names for the footer's "accepted payment methods" chips. */
export const PAYMENT_CHIPS = ['SEPA', 'Crypto'];

/** Order value limits, in store currency. Checked on the checkout form. */
export const PAYMENT_MIN = 5;
export const PAYMENT_MAX = 10000;
