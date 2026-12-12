<script>
  /**
   * Contact form — used by both /contact and /wholesale, which pass different
   * subject lists.
   *
   * PLAIN HTML FORM: a real `action`, `method="POST"`, a `name` on every field
   * and a real `type="submit"` button. With JavaScript off it submits the
   * ordinary way and the endpoint redirects back here (`_redirect`).
   *
   * With JavaScript on, the same form is posted in the background so the
   * shopper stays here and gets our own thank-you dialog. Same fields, same
   * destination; only the final screen differs.
   */
  import { onMount } from 'svelte';
  import { FORMS_ENDPOINT } from '../../config/forms.ts';
  import { postFormElement } from '../../lib/forms.js';
  import FormResult from './FormResult.svelte';

  let { dict, subjects, formName = 'Contact' } = $props();

  const t = (k) => dict[k] ?? k;

  const form = $state({ name: '', email: '', subject: subjects[0], order: '', message: '' });
  let state = $state('idle'); // idle | sending | done
  let errors = $state({});

  /** Absolute URL the endpoint returns a no-JS shopper to. Only knowable in the browser. */
  let redirect = $state('');

  onMount(() => {
    const url = new URL(location.href);
    // A return trip from the endpoint is what marks the message as sent.
    if (url.searchParams.get('sent') === '1') state = 'done';
    url.search = '';
    url.searchParams.set('sent', '1');
    redirect = url.href;
  });

  /** null | 'ok' | 'fail' — drives the dialog. */
  let result = $state(null);

  async function submit(e) {
    e.preventDefault();

    const err = {};
    if (!form.name.trim()) err.name = true;
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(form.email)) err.email = true;
    if (form.message.trim().length < 10) err.message = true;
    errors = err;
    if (Object.keys(err).length) return;

    state = 'sending';
    try {
      await postFormElement(e.currentTarget);
      state = 'done';
      result = 'ok';
    } catch {
      // Back to the filled-in form, with the reason in a dialog — not a
      // thank-you for a message that never arrived.
      state = 'idle';
      result = 'fail';
    }
  }
</script>

<FormResult bind:status={result} {dict}
            okBody={t('contact.sent')}
            failTitle={t('contact.failed')}
            onretry={() => document.querySelector('form')?.requestSubmit()} />

{#if state === 'done'}
  <div class="cfok">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
         stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="m4 12 5 5L20 6"/>
    </svg>
    <p>{t('contact.sent')}</p>
  </div>
{:else}
  <form action={FORMS_ENDPOINT} method="POST" onsubmit={submit}>
    <!-- Endpoint control fields. No key, no recipient — the worker derives both. -->
    <input type="hidden" name="subject" value={`${formName}: ${form.subject}`} />
    <input type="hidden" name="_redirect" value={redirect} />
    <!-- spam trap: must stay hidden and stay empty. Do not remove. -->
    <input name="_gotcha" tabindex="-1" autocomplete="off" aria-hidden="true"
           style="position:absolute;left:-9999px" />
    <input type="hidden" name="form" value={formName} />

    <div class="field-row">
      <div class="field">
        <label class="label" for="cf-name">{t('common.firstName')}</label>
        <input id="cf-name" name="name" class="input" class:input-error={errors.name}
               bind:value={form.name} autocomplete="name" required />
      </div>
      <div class="field">
        <label class="label" for="cf-email">{t('common.email')}</label>
        <input id="cf-email" name="email" class="input" class:input-error={errors.email} type="email"
               bind:value={form.email} autocomplete="email" required />
      </div>
    </div>

    <div class="field">
      <label class="label" for="cf-sub">{t('contact.subject')}</label>
      <select id="cf-sub" name="topic" class="select" bind:value={form.subject}>
        {#each subjects as s}<option value={s}>{s}</option>{/each}
      </select>
    </div>

    <div class="field">
      <label class="label" for="cf-ord">
        {t('confirm.orderNumber')} <span class="opt">({t('common.optional')})</span>
      </label>
      <input id="cf-ord" name="orderNumber" class="input" bind:value={form.order} placeholder="ELD-000000" />
    </div>

    <div class="field">
      <label class="label" for="cf-msg">{t('common.message')}</label>
      <textarea id="cf-msg" name="message" class="textarea" class:input-error={errors.message}
                bind:value={form.message} required></textarea>
      {#if errors.message}<p class="error-text">{t('common.required')}</p>{/if}
    </div>

    <button class="btn btn-lg" type="submit" disabled={state === 'sending'}>
      {state === 'sending' ? t('common.sending') : t('common.submit')}
    </button>
  </form>
{/if}

<style>
  .cfok {
    display: flex;
    align-items: center;
    gap: .875rem;
    padding: 1.25rem 1.5rem;
    border-radius: var(--r-lg);
    background: var(--ember-50);
    color: var(--ember-900);
    font-size: var(--t-base);
    font-weight: 600;
  }
  .cfok svg {
    flex: none;
    width: 40px;
    height: 40px;
    padding: 9px;
    border-radius: 50%;
    background: var(--ember-800);
    color: #fff;
  }
  form .btn { margin-top: 1.5rem; min-width: 200px; }
  @media (max-width: 560px) { form .btn { width: 100%; } }
</style>
