<script>
  /**
   * The dialog every form on the site ends in.
   *
   * It exists because a plain HTML form hands the browser to the form
   * processor, and the shopper lands on whatever page that processor decides to
   * show — including its raw error text on a blank white page. That is not
   * something a customer should ever see on the way out of a checkout.
   *
   * So the forms post in the background and finish here instead: a thank-you on
   * success, and on failure an honest "we could not send it" with the way to
   * reach us. It never says thank you for something that did not arrive —
   * telling someone their order is placed when nobody received it is the one
   * outcome worse than showing them an error.
   */
  let {
    /**
     * null = closed, 'ok' = thank-you, 'fail' = could not send.
     *
     * Deliberately NOT called `state`: a prop of that name shadows the `$state`
     * rune inside this component, so `$state(null)` below compiles to a store
     * read and the whole page dies at render with "store_get is not a function".
     */
    status = $bindable(null),
    dict = {},
    /** Headline and body for the success case. */
    okTitle = '',
    okBody = '',
    /** Headline for the failure case; the body is a shared explanation. */
    failTitle = '',
    /** Called when the shopper asks to try again. */
    onretry = null,
    /** Called after a successful send is acknowledged — e.g. go to the receipt. */
    oncontinue = null,
  } = $props();

  const t = (k) => dict[k] ?? k;

  let dialog = $state(null);

  // Focus the dialog when it opens so a screen reader announces it and Escape
  // has something to close.
  $effect(() => {
    if (status && dialog) dialog.focus();
  });

  function close() {
    const wasOk = status === 'ok';
    status = null;
    if (wasOk && oncontinue) oncontinue();
  }

  function onkeydown(e) {
    if (e.key === 'Escape') close();
  }
</script>

<svelte:window onkeydown={status ? onkeydown : null} />

{#if status}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <div class="fr-back" onclick={close} role="presentation"></div>

  <div
    class="fr"
    class:fr-fail={status === 'fail'}
    bind:this={dialog}
    role="alertdialog"
    aria-modal="true"
    aria-labelledby="fr-title"
    tabindex="-1"
  >
    <span class="fr-ico" aria-hidden="true">
      {#if status === 'ok'}
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m4 12 5 5L20 6"/></svg>
      {:else}
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 8v5"/><path d="M12 16.5v.01"/>
          <path d="M10.3 3.9 2.4 17.4A1.9 1.9 0 0 0 4 20.3h16a1.9 1.9 0 0 0 1.6-2.9L13.7 3.9a1.9 1.9 0 0 0-3.4 0Z"/>
        </svg>
      {/if}
    </span>

    <h2 class="h4 fr-title" id="fr-title">
      {status === 'ok' ? (okTitle || t('form.thanks')) : failTitle}
    </h2>

    <p class="fr-body">
      {status === 'ok' ? okBody : t('form.failHelp')}
    </p>

    <div class="fr-actions">
      {#if status === 'fail' && onretry}
        <button class="btn" type="button" onclick={() => { status = null; onretry(); }}>
          {t('form.retry')}
        </button>
      {/if}
      <button class="btn btn-ghost" type="button" onclick={close}>
        {t('common.close')}
      </button>
    </div>
  </div>
{/if}

<style>
  .fr-back {
    position: fixed;
    inset: 0;
    z-index: 90;
    background: rgba(16, 19, 25, .42);
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
    animation: fr-fade .18s ease;
  }
  .fr {
    position: fixed;
    z-index: 91;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    width: min(26rem, calc(100vw - 2rem));
    padding: 2rem 1.75rem 1.75rem;
    border-radius: var(--r-2xl);
    text-align: center;
    background: var(--bg);
    color: var(--ink);
    box-shadow: var(--shadow-xl);
    animation: fr-in .2s var(--ease-out);
  }
  .fr:focus { outline: none; }

  .fr-ico {
    display: grid;
    place-items: center;
    width: 64px;
    height: 64px;
    margin: 0 auto 1.25rem;
    border-radius: var(--r-btn);
    background: var(--ember-700);
    color: #fff;
    box-shadow: 0 0 0 8px var(--ember-50);
  }
  .fr-ico svg { width: 22px; height: 22px; }
  .fr-fail .fr-ico { background: var(--danger); color: #fff; box-shadow: 0 0 0 8px var(--danger-bg); }

  .fr-title { margin-bottom: .5rem; font-size: 1.375rem; letter-spacing: -.03em; }
  .fr-body { font-size: var(--t-sm); color: var(--ink-2); line-height: 1.6; }

  .fr-actions {
    display: flex;
    gap: .5rem;
    margin-top: 1.5rem;
  }
  .fr-actions .btn { flex: 1 1 0; justify-content: center; }

  @keyframes fr-fade { from { opacity: 0 } }
  @keyframes fr-in {
    from { opacity: 0; transform: translate(-50%, calc(-50% + 8px)) }
  }
  @media (prefers-reduced-motion: reduce) {
    .fr, .fr-back { animation: none; }
  }
</style>
