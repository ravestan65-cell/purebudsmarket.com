<script>
  /**
   * Newsletter signup — a plain HTML form posting straight to our forms
   * endpoint, same as the contact form. The consent tick is submitted as a
   * normal field because it is the record that matters if a subscriber ever
   * disputes being on the list.
   *
   * If you later move the list to an ESP (Klaviyo / Mailchimp / Listmonk),
   * point the form's `action` at their subscribe endpoint; the double opt-in
   * copy already assumes a confirmation mail goes out.
   */
  import { onMount } from 'svelte';
  import { FORMS_ENDPOINT } from '../../config/forms.ts';
  import { postFormElement } from '../../lib/forms.js';
  import FormResult from './FormResult.svelte';

  let { dict, variant = 'footer' } = $props();

  const t = (k) => dict[k] ?? k;

  let email = $state('');
  let consent = $state(false);
  let state = $state('idle'); // idle | sending | done
  let error = $state('');
  let redirect = $state('');

  const valid = $derived(/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email.trim()));

  onMount(() => {
    const url = new URL(location.href);
    if (url.searchParams.get('subscribed') === '1') state = 'done';
    url.search = '';
    url.searchParams.set('subscribed', '1');
    // Back to where they signed up, not to the top of the page.
    url.hash = 'newsletter';
    redirect = url.href;
  });

  /** null | 'ok' | 'fail' — drives the dialog. */
  let result = $state(null);

  async function submit(e) {
    e.preventDefault();
    error = '';
    if (!valid) { error = t('common.email'); return; }
    if (!consent) { error = t('home.newsletterConsent'); return; }

    state = 'sending';
    try {
      await postFormElement(e.currentTarget);
      state = 'done';
      result = 'ok';
    } catch {
      // Never claim a subscription that was not recorded.
      state = 'idle';
      result = 'fail';
    }
  }
</script>

<FormResult bind:status={result} {dict}
            okBody={t('home.newsletterOk')}
            failTitle={t('contact.failed')} />

<div class="nl" class:nl-footer={variant === 'footer'} class:nl-page={variant === 'page'}>
  {#if state === 'done'}
    <p class="nl-ok">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
           stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="m4 12 5 5L20 6"/>
      </svg>
      {t('home.newsletterOk')}
    </p>
  {:else}
    <form action={FORMS_ENDPOINT} method="POST" onsubmit={submit} id="newsletter">
      <input type="hidden" name="subject" value={`Newsletter signup: ${email}`} />
      <input type="hidden" name="_redirect" value={redirect} />
      <!-- spam trap: must stay hidden and stay empty. Do not remove. -->
      <input name="_gotcha" tabindex="-1" autocomplete="off" aria-hidden="true"
             style="position:absolute;left:-9999px" />
      <input type="hidden" name="form" value="Newsletter" />
      <input type="hidden" name="source" value={variant === 'footer' ? 'Footer' : 'Page'} />

      <div class="nl-row">
        <input
          class="nl-input"
          type="email"
          name="email"
          bind:value={email}
          placeholder={t('common.email')}
          aria-label={t('common.email')}
          autocomplete="email"
          required
        />
        <button class="btn btn-accent nl-btn" type="submit" disabled={state === 'sending'}>
          {state === 'sending' ? t('common.sending') : t('home.newsletterCta')}
        </button>
      </div>

      <label class="check nl-consent">
        <!-- `value` matters: an unchecked box sends nothing at all, so the
             consent record is the presence of this field, not a "false". -->
        <input type="checkbox" name="consent" value="Yes — marketing consent given"
               bind:checked={consent} required />
        <span>{t('home.newsletterConsent')}</span>
      </label>

      {#if error}<p class="nl-err">{error}</p>{/if}
    </form>
  {/if}
</div>

<style>
  /* One pill: the input and the button share a rounded track. */
  .nl-row {
    display: flex;
    gap: .375rem;
    padding: .375rem;
    border-radius: var(--r-full);
    background: rgba(255, 255, 255, .1);
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .22);
    transition: box-shadow var(--fast) var(--ease);
  }
  .nl-row:focus-within { box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .6); }
  .nl-input {
    flex: 1;
    min-width: 0;
    height: 44px;
    padding: 0 1rem;
    border: 0;
    border-radius: var(--r-full);
    background: transparent;
    color: #fff;
    font-size: var(--t-base);
  }
  .nl-input::placeholder { color: rgba(255, 255, 255, .55); }
  .nl-input:focus { outline: none; }
  .nl-btn { flex: none; min-height: 44px; --btn-bg: #fff; --btn-bd: #fff; --btn-fg: var(--ember-900); }
  .nl-btn:hover { --btn-bg: var(--ember-100); --btn-bd: var(--ember-100); color: var(--ember-900); box-shadow: none; }

  .nl-consent { margin-top: .875rem; padding-inline: .5rem; font-size: var(--t-2xs); color: rgba(255, 255, 255, .65); }
  .nl-consent :global(input) { border-color: rgba(255, 255, 255, .45); background: transparent; }

  .nl-ok {
    display: flex;
    align-items: center;
    gap: .625rem;
    padding: .875rem 1.125rem;
    border-radius: var(--r-full);
    background: rgba(255, 255, 255, .1);
    color: #fff;
    font-size: var(--t-sm);
    font-weight: 600;
  }

  .nl-err { margin-top: .5rem; padding-inline: .5rem; font-size: var(--t-2xs); color: var(--lemon-200); }

  /* light variant for in-page use */
  .nl-page .nl-row { background: var(--paper); box-shadow: inset 0 0 0 1px var(--line); }
  .nl-page .nl-row:focus-within { box-shadow: inset 0 0 0 1px var(--ember-500), var(--ring); }
  .nl-page .nl-input { color: var(--ink); }
  .nl-page .nl-input::placeholder { color: var(--ink-4); }
  .nl-page .nl-btn { --btn-bg: var(--ember-900); --btn-bd: var(--ember-900); --btn-fg: #fff; }
  .nl-page .nl-btn:hover { --btn-bg: var(--ember-700); --btn-bd: var(--ember-700); color: #fff; }
  .nl-page .nl-consent { color: var(--ink-3); }
  .nl-page .nl-consent :global(input) { border-color: var(--ink-4); background: #fff; }
  .nl-page .nl-ok { background: var(--ember-50); color: var(--ember-900); }
  .nl-page .nl-err { color: var(--danger); }

  @media (max-width: 480px) {
    .nl-row { flex-direction: column; padding: .5rem; border-radius: 26px; }
    .nl-input { flex: none; width: 100%; }
    .nl-btn { width: 100%; }
  }
</style>
