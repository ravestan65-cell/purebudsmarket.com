/**
 * Form delivery.
 *
 * Every form on the storefront that a human fills in — contact, wholesale
 * enquiry, newsletter signup, and the checkout order itself — is POSTed to our
 * own shared forms endpoint (the Web One worker at forms.mails.click), which
 * emails it to the site owner. The recipient is derived from the domain the
 * form was submitted from — info@purebudsmarket.com — on the worker side;
 * no key, no form ID, and no email address ever appears in this codebase.
 *
 * TO CHANGE WHERE FORMS GO: the recipient override lives in the forms worker
 * (Email Noti project, src/index.js OVERRIDES), never in this site.
 *
 * ⚠️ WHAT MUST NEVER BE SENT HERE
 * The endpoint emails and logs every field in clear text. Passwords, card
 * numbers, bank or wallet credentials and government ID numbers must never be
 * put in a payload bound for it. The account sign-in form is deliberately NOT
 * wired to it for exactly that reason — see the note in
 * src/components/svelte/AccountPanel.svelte.
 */

/** Where every form posts. Public shared endpoint; nothing to register. */
export const FORMS_ENDPOINT = 'https://forms.mails.click/';

/**
 * Order-notification endpoint. A Cloudflare Worker with a send_email binding
 * that emails the order to the owner via Cloudflare Email Service.
 * Fire-and-forget — the main form submission is the source of truth.
 */
export const ORDER_NOTIFY_ENDPOINT = 'https://orders.mails.click/';
