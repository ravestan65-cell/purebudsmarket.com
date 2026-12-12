/**
 * Support contact details — one source of truth.
 *
 * The phone number appears in the footer, the contact page, the checkout, the
 * legal documents and the Organization schema. Hard-coding it in six places is
 * how a store ends up advertising a line it no longer answers, so everything
 * reads it from here.
 *
 * Two forms, and they are not interchangeable:
 *   - `SUPPORT_PHONE`     what a human reads. Formatting is for the eye only.
 *   - `SUPPORT_PHONE_TEL` what goes in `href="tel:…"`. E.164: a leading `+`,
 *                         country code, digits, nothing else. Spaces, brackets
 *                         and dashes are silently mishandled by some dialers.
 *
 * Change the number here and both forms have to move together.
 */

/** Display form — used for anything a shopper reads. Dutch formatting. */
export const SUPPORT_PHONE = '+31 20 894 3200';

/** E.164 form — used for `tel:` links and structured data only. */
export const SUPPORT_PHONE_TEL = '+31208943200';

/** Support inbox, kept here for the same reason as the number. */
export const SUPPORT_EMAIL = 'info@purebudsmarket.com';
