<script>
  /**
   * 21+ age gate.
   *
   * Rebuilt as a centred modal rather than the old full-bleed split screen. A
   * split screen reads as a marketing landing page; this is a compliance
   * control and should look like one — one card, one question, the brand and the
   * market it applies to stated plainly, and the trust claims that justify
   * asking sitting right under the buttons.
   *
   * Renders nothing until it has checked storage, so a verified visitor never
   * sees a flash of the overlay. The "remember me" choice controls whether the
   * pass is written to localStorage (30 days) or sessionStorage (this tab only).
   */
  import { onMount } from 'svelte';

  let { region, dict } = $props();

  const KEY = 'eld.age.v1';
  const DAYS = 30;

  let ready = $state(false);
  let open = $state(false);
  let denied = $state(false);
  let remember = $state(true);

  const t = (k, vars) => {
    let s = dict[k] ?? k;
    if (vars) for (const [key, val] of Object.entries(vars)) s = s.replaceAll(`{${key}}`, val);
    return s;
  };

  function verified() {
    try {
      const raw = sessionStorage.getItem(KEY) || localStorage.getItem(KEY);
      if (!raw) return false;
      const { exp } = JSON.parse(raw);
      return !exp || Date.now() < exp;
    } catch {
      return false;
    }
  }

  onMount(() => {
    open = !verified();
    ready = true;
  });

  function accept() {
    const record = JSON.stringify({
      ok: true,
      exp: remember ? Date.now() + DAYS * 864e5 : null,
    });
    try {
      if (remember) localStorage.setItem(KEY, record);
      else sessionStorage.setItem(KEY, record);
    } catch { /* private mode — the gate reappears next visit */ }
    open = false;
  }

  function reject() {
    denied = true;
  }

  $effect(() => {
    if (typeof document === 'undefined') return;
    document.body.classList.toggle('is-locked', ready && open);
  });

  // keep focus inside the dialog while it is up
  function trap(node) {
    const sel = 'button, a[href], input, [tabindex]:not([tabindex="-1"])';
    const onKey = (e) => {
      if (e.key !== 'Tab') return;
      const items = [...node.querySelectorAll(sel)].filter((el) => !el.disabled && el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    node.addEventListener('keydown', onKey);
    const target = node.querySelector('.ag-yes') ?? node.querySelector(sel);
    target?.focus();
    return { destroy: () => node.removeEventListener('keydown', onKey) };
  }
</script>

{#if ready && open}
  <div class="ag-scrim" role="dialog" aria-modal="true" aria-labelledby="ag-title" use:trap>
    <div class="ag-card" class:ag-card-no={denied}>
      <!-- header band: brand + the market this gate applies to -->
      <div class="ag-head">
        <span class="brandmark ag-brand" aria-label="Pure Buds Market">
          <span class="brandmark-tile" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.9 4 10.3V21h16V10.3Z"/><path d="M12 21v-4.6"/><path d="M12 16.6c0-1.9 1.4-3.6 3.3-4 .4 2-1 4-3.3 4Z"/><path d="M12 16.6c0-1.9-1.4-3.6-3.3-4-.4 2 1 4 3.3 4Z"/></svg>
          </span>
          <span class="brandmark-word"><span class="brandmark-name">Pure Buds <i>Market</i></span><span class="brandmark-sub">Botanical goods</span></span>
        </span>
        {#if region.label}
          <span class="ag-market">{region.label}{#if region.currency} · {region.currency}{/if}</span>
        {/if}
      </div>

      <div class="ag-body">
        <p class="ag-age" aria-hidden="true">{region.minAge}+</p>
        <p class="eyebrow ag-eyebrow">Age verification</p>

        {#if !denied}
          <h1 class="ag-title" id="ag-title">{t('age.title', { age: region.minAge })}</h1>
          <p class="ag-text">{t('age.body', { age: region.minAge })}</p>

          <label class="check ag-remember">
            <input type="checkbox" bind:checked={remember} />
            <span>{t('age.remember')}</span>
          </label>

          <div class="ag-actions">
            <button class="btn btn-block ag-yes" onclick={accept}>
              {t('age.yes', { age: region.minAge })}
            </button>
            <button class="btn btn-ghost btn-block" onclick={reject}>
              {t('age.no')}
            </button>
          </div>

          <p class="ag-fine">{t('age.disclaimer')}</p>

          <!-- The three claims that earn the right to ask. Icons are inlined
               because Svelte islands cannot import Icon.astro. -->
          <ul class="ag-trust">
            <li>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                   stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M9 3h6"/><path d="M10 3v6l-5.2 8.4A2 2 0 0 0 6.5 21h11a2 2 0 0 0 1.7-3.6L14 9V3"/>
                <path d="M7.5 15h9"/>
              </svg>
              {t('announce.labTested')}
            </li>
            <li>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                   stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 3 5 6v6c0 4.2 2.9 7.8 7 9 4.1-1.2 7-4.8 7-9V6Z"/><path d="m9 12 2 2 4-4"/>
              </svg>
              {t('product.discreet')}
            </li>
          </ul>
        {:else}
          <h1 class="ag-title" id="ag-title">{t('age.denied', { age: region.minAge })}</h1>
          <p class="ag-text">{t('age.deniedBody', { age: region.minAge })}</p>
          <div class="ag-actions">
            <button class="btn btn-ghost btn-block" onclick={() => { denied = false; }}>
              {t('common.back')}
            </button>
          </div>
        {/if}
      </div>
    </div>
  </div>
{/if}

<style>
  .ag-scrim {
    position: fixed;
    inset: 0;
    z-index: 200;
    display: grid;
    place-items: center;
    padding: clamp(1rem, 4vw, 2rem);
    overflow-y: auto;
    background: rgba(10, 15, 5, .72);
    backdrop-filter: blur(18px) saturate(1.2);
    -webkit-backdrop-filter: blur(18px) saturate(1.2);
    animation: agIn .3s ease;
  }
  @keyframes agIn { from { opacity: 0 } }

  .ag-card {
    width: 100%;
    max-width: 460px;
    background: var(--bg);
    color: var(--ink);
    border-radius: var(--r-2xl);
    overflow: hidden;
    box-shadow: var(--shadow-xl);
    text-align: center;
    animation: agCard .4s var(--ease-out);
  }
  @keyframes agCard { from { opacity: 0; transform: translateY(16px) scale(.98) } }

  /* ---- header: brand + the market this gate applies to ---- */
  .ag-head {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: .875rem;
    padding: 2rem 1.5rem 0;
  }
  .ag-brand { --brand-h: 44px; }
  .ag-market {
    flex: none;
    padding: .25rem .75rem;
    border-radius: var(--r-full);
    background: var(--paper);
    font-size: var(--t-3xs);
    font-weight: 700;
    letter-spacing: .08em;
    text-transform: uppercase;
    color: var(--ink-2);
    white-space: nowrap;
  }

  /* ---- body ---- */
  .ag-body { padding: 1.5rem clamp(1.25rem, 5vw, 2.25rem) 2rem; }
  .ag-age {
    display: grid;
    place-items: center;
    width: 76px;
    height: 76px;
    margin: 0 auto 1rem;
    border-radius: var(--r-btn);
    background: var(--ember-900);
    color: #fff;
    font-family: var(--font-display);
    font-size: 1.625rem;
    font-weight: 800;
    letter-spacing: -.04em;
    box-shadow: 0 0 0 8px var(--ember-50);
  }
  .ag-card-no .ag-age { background: var(--danger); box-shadow: 0 0 0 8px var(--danger-bg); }
  .ag-eyebrow { margin-bottom: .75rem; }
  .ag-card-no .ag-eyebrow { color: var(--danger); }

  .ag-title { font-size: clamp(1.5rem, 4vw, 1.875rem); letter-spacing: -.03em; margin-bottom: .75rem; }
  .ag-text { color: var(--ink-2); font-size: var(--t-sm); line-height: 1.6; }

  .ag-remember { justify-content: center; margin: 1.25rem 0 1rem; font-size: var(--t-xs); color: var(--ink-2); text-align: left; }

  .ag-actions { display: grid; gap: .5rem; }
  .ag-actions .btn { min-height: 52px; font-size: var(--t-md); }

  .ag-fine { margin-top: 1rem; font-size: var(--t-2xs); color: var(--ink-3); line-height: 1.55; }

  .ag-trust {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: .375rem;
    margin-top: 1.25rem;
  }
  .ag-trust li {
    display: inline-flex;
    align-items: center;
    gap: .375rem;
    padding: .375rem .75rem;
    border-radius: var(--r-full);
    background: var(--paper);
    font-size: var(--t-2xs);
    font-weight: 600;
    color: var(--ink-2);
  }
  .ag-trust svg { color: var(--ember-600); flex: none; }
</style>
