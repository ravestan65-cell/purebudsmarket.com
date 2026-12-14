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
  icon: 'bank';
}

export const PAYMENT_METHODS: PaymentMethod[] = [
  { id: 'cashapp',    labelKey: 'pay.cashApp',    noteKey: 'pay.cashAppNote',    icon: 'bank' },
  { id: 'zelle',      labelKey: 'pay.zelle',      noteKey: 'pay.zelleNote',      icon: 'bank' },
  { id: 'chime',      labelKey: 'pay.chime',      noteKey: 'pay.chimeNote',      icon: 'bank' },
  { id: 'applecash',  labelKey: 'pay.appleCash',  noteKey: 'pay.appleCashNote',  icon: 'bank' },
  { id: 'crypto',     labelKey: 'pay.crypto',     noteKey: 'pay.cryptoNote',     icon: 'bank' },
];

/** Short names for the footer's "accepted payment methods" chips. */
export const PAYMENT_CHIPS = ['Cash App', 'Zelle', 'Chime', 'Apple Cash', 'Crypto'];

/** Order value limits, in store currency. Checked on the checkout form. */
export const PAYMENT_MIN = 5;
export const PAYMENT_MAX = 10000;
