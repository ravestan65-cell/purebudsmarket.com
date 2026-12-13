/**
 * Delivery options — one source of truth.
 *
 * These were hard-coded inside CheckoutFlow.svelte, which meant the product
 * page, the buy box and the help pages each advertised their own idea of how
 * fast we deliver. Everything that mentions delivery now reads from here, so a
 * price or a promise can only be changed in one place.
 *
 * Costs are whole dollars because the store stores money in whole dollars — see
 * the pricing block in src/data/products.ts.
 *
 * Labels live in the i18n catalogue rather than here so they stay translatable;
 * this file owns the ids, the money and the ordering.
 */

import type { UIKey } from '../i18n/ui';

export interface DeliveryOption {
  id: string;
  /** Whole dollars. `0` is free. */
  cost: number;
  /**
   * i18n key for the option name.
   *
   * Typed as UIKey, not string, so a typo or a deleted catalogue entry is a
   * build error here rather than a raw "ship.standard" rendered to a shopper.
   */
  labelKey: UIKey;
  /** i18n key for the one-line explanation. */
  noteKey: UIKey;
}

/**
 * Ordered slowest → fastest, which is also cheapest → dearest. The first entry
 * is free and is what checkout pre-selects.
 */
export const DELIVERY_OPTIONS: DeliveryOption[] = [
  { id: 'standard',  cost: 0,  labelKey: 'ship.standard',  noteKey: 'ship.standardNote' },
  { id: 'scheduled', cost: 10, labelKey: 'ship.scheduled', noteKey: 'ship.scheduledNote' },
  { id: 'nextday',   cost: 13, labelKey: 'ship.nextDay',   noteKey: 'ship.nextDayNote' },
  { id: 'priority',  cost: 20, labelKey: 'ship.priority',  noteKey: 'ship.priorityNote' },
];

/** The option checkout starts on — the free one. */
export const DEFAULT_DELIVERY = DELIVERY_OPTIONS[0].id;

/** Same-day, the headline upgrade quoted on product pages. */
export const SAME_DAY = DELIVERY_OPTIONS.find((o) => o.id === 'priority')!;
