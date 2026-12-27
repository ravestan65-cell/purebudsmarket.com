/**
 * Store notice — today's opening message.
 *
 * Shown in two places: in full inside the 21+ pop-up, and summarised in the
 * notice bar that stays pinned to the top of every page.
 *
 *   - Back to normal hours?  Set `enabled` to false and redeploy. The pop-up
 *     goes back to asking age only and the bar shows the standard store line.
 *   - New message?  Edit the text AND change `id`. A visitor who already
 *     confirmed their age is remembered for 30 days; a new `id` shows them the
 *     pop-up once more so they see the update.
 */
export const STORE_NOTICE = {
  enabled: true,
  id: '2026-12-27-delivery-only',
  /** The notice bar: a bold lead, one line of detail, and the badge. */
  title: 'Open today for delivery only',
  text: 'Order online and enter your delivery location. Walk-ins welcome next week.',
  badge: 'Arrives in 10 to 20 minutes',
  /** The detail for phones, beside the badge. About 20 characters fit. */
  textShort: 'Walk-ins next week',
  /** The pop-up, one entry per paragraph. */
  paragraphs: [
    'Dear client, we’re open today, but for delivery only. We’re not accepting walk-in customers today, but you’re welcome to visit us Next Week.',
    'If you’d like to order today, please go to our website, place your order, and enter your delivery location. Your order should arrive within 10 to 20 minutes.',
  ],
};
