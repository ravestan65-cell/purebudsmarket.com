/**
 * Form submitter — the one place any form on the site is sent from.
 *
 * Posts JSON to our shared forms endpoint (forms.mails.click), which answers
 * `{ok:true}` instead of redirecting, so every caller stays on our page and
 * renders its own success state. The recipient inbox is derived from the
 * site's domain on the worker side — nothing here says where mail goes.
 *
 * Failures are thrown, never swallowed. A form that reports success when the
 * message did not arrive is worse than one that reports the error: the shopper
 * walks away believing they have contacted us, and on the checkout it would
 * mean an order nobody ever receives.
 */

import { FORMS_ENDPOINT } from '../config/forms';
// Pure helper; specs.ts imports nothing at runtime, so this does not drag the
// catalogue into the client bundle.
import { sizeLabel } from '../data/specs';

export interface SubmitOptions {
  /**
   * Which form this is. Sent as a field and used as the email subject prefix,
   * so a full inbox can be sorted without opening anything.
   */
  form: string;
  /** Subject line for the notification email. */
  subject: string;
  /** The form's own fields. Keys become the labels in the notification. */
  fields: Record<string, unknown>;
  /** Shopper's address, so a reply goes back to them rather than to nobody. */
  replyTo?: string;
  /** Attempts, including the first. Orders retry; a newsletter signup need not. */
  attempts?: number;
}

/** Fields we refuse to transmit no matter who asks — see src/config/forms.ts. */
const NEVER_SEND = /pass(word|phrase)|card|cvv|cvc|iban|routing|account.?number|ssn|secret|token|pin\b/i;

function assertSafe(fields: Record<string, unknown>): void {
  const offender = Object.keys(fields).find((k) => NEVER_SEND.test(k));
  if (offender) {
    throw new Error(
      `Refusing to send "${offender}" to the forms endpoint: credentials and ` +
      'payment details must not be posted to a form inbox. See src/config/forms.ts.',
    );
  }
}

/**
 * Sends one submission. Resolves when the endpoint has accepted it; rejects
 * with the HTTP status otherwise, so the caller can show a real error and let
 * the person try again.
 */
export async function submitForm(opts: SubmitOptions): Promise<void> {
  const { form, subject, fields, replyTo, attempts = 1 } = opts;
  assertSafe(fields);

  const payload = {
    subject,
    // The `email` field becomes the notification's Reply-To on the worker.
    ...(replyTo && !('email' in fields) ? { email: replyTo } : {}),
    form,
    ...fields,
    // Context that makes an entry actionable without asking the sender
    page: typeof location !== 'undefined' ? location.href : '',
    submittedAt: new Date().toISOString(),
  };

  let lastError: unknown;
  for (let i = 0; i < Math.max(1, attempts); i++) {
    // Space out retries a little; a second immediate attempt usually fails the
    // same way a first one did.
    if (i > 0) await new Promise((r) => setTimeout(r, 900 * i));
    try {
      const res = await fetch(FORMS_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const result = await res.json().catch(() => ({})) as { ok?: boolean; msg?: string };
      if (res.ok && result.ok === true) return;
      const detail = result.msg ? `: ${result.msg}` : '';
      // 4xx is a bad request — a rejected payload, a missing Origin — and
      // repeating it will not fix it. Only server-side faults are retried.
      if (res.status < 500) {
        throw new Error(`The forms endpoint rejected the submission (${res.status})${detail}`);
      }
      lastError = new Error(`The forms endpoint is unavailable (${res.status})${detail}`);
    } catch (err) {
      lastError = err;
      // A 4xx already decided not to retry; rethrow instead of looping.
      if (err instanceof Error && /rejected the submission/.test(err.message)) throw err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Submission failed');
}

/**
 * Posts a real `<form>` element in the background as JSON, so the endpoint
 * answers `{ok:true}` instead of issuing the native-fallback redirect.
 *
 * The markup keeps its `action` and `method`, so if this script never runs the
 * form still submits the ordinary way. This enhances the form; it doesn't
 * replace it.
 */
export async function postFormElement(form: HTMLFormElement): Promise<void> {
  const payload: Record<string, string> = {};
  for (const [key, value] of new FormData(form).entries()) {
    // No form on this site accepts files.
    if (typeof value === 'string') payload[key] = value;
  }

  // `_redirect` is for the native no-JS fallback only; over AJAX the success
  // state is rendered in-page.
  delete payload._redirect;

  const res = await fetch(FORMS_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const result = await res.json().catch(() => ({})) as { ok?: boolean; msg?: string };
  if (!res.ok || result.ok !== true) {
    throw new Error(`${res.status} ${result.msg ?? 'Submission failed'}`.trim());
  }
}

/**
 * Formats cart lines as a readable block. Form inboxes render nested arrays as
 * raw JSON, which is unreadable when the thing you need is "what do I pack" —
 * so the order also carries this plain-text version.
 *
 * Each item is followed by its own product URL on the next line. Whoever picks
 * the order needs to open the exact listing to check the variant, the batch and
 * the supplier, and a name alone does not identify a SKU in a catalogue with
 * several "Watermelon Z" entries in different formats.
 */
export interface OrderLine {
  name: string;
  brand?: string;
  qty: number;
  variant?: string;
  price: number;
  /** Absolute product URL — must be absolute to be clickable in a mail client. */
  url?: string;
}

export function formatLines(lines: OrderLine[], currency: string): string {
  return lines
    .map((l) => {
      // `eighth_ounce` is a database key; whoever packs the order needs "3.5 g".
      const label = l.variant ? sizeLabel(l.variant) : null;
      // separator rather than brackets — the label can carry its own ("3.5 g (⅛ oz)")
      const size = label ? ` · ${label}` : '';
      const brand = l.brand ? `${l.brand} ` : '';
      const head = `${l.qty} × ${brand}${l.name}${size} — ${currency} ${(l.price * l.qty).toFixed(2)}`;
      return l.url ? `${head}\n    ${l.url}` : head;
    })
    .join('\n\n');
}
