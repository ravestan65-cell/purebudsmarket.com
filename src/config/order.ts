/**
 * Store-wide order rules — one source of truth.
 *
 * The shop does not accept orders below a floor value. It is enforced in four
 * places, all reading this file:
 *
 *   • CartDrawer.svelte  — live "add {x} more" meter while shopping
 *   • CartPage.svelte    — the same meter, plus a locked checkout button
 *   • CheckoutFlow.svelte— blocks validation and the place-order button
 *   • (no server check — the site does not take payment itself; the three
 *                          above all run in a browser the shopper controls
 *
 * ⚠️ Not to be confused with PAYMENT_MIN in payment-methods.ts. That one is
 * the payment floor and describes what the hand-off methods will accept;
 * this one is our own commercial floor and applies to every payment route.
 *
 * The value is in catalogue base units. The live region's rate is 1, so
 * MIN_ORDER = 100 is exactly €100; other regions see it converted at their
 * own rate by `price()`, the same way every product price is converted.
 */

/** Minimum order value, in catalogue base units (= EUR). */
export const MIN_ORDER = 100;

/**
 * What the minimum is measured against: the merchandise subtotal, before promo
 * codes, delivery and tax. That is the number the shopper is watching go up as
 * they add products, so it is the only one the meter can honestly count.
 */
export function minShortfall(subtotal: number): number {
  return Math.max(0, MIN_ORDER - subtotal);
}

export function meetsMinimum(subtotal: number): boolean {
  return subtotal >= MIN_ORDER;
}

/** 0–1, for the progress meter. */
export function minProgress(subtotal: number): number {
  return Math.max(0, Math.min(1, subtotal / MIN_ORDER));
}
