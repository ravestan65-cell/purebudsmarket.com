<script>
  /** Off-canvas navigation for small screens. */
  import { SUPPORT_PHONE, SUPPORT_PHONE_TEL } from '../../config/contact.ts';

  let { region, dict, nav, path = '' } = $props();

  const t = (k) => dict[k] ?? k;

  let open = $state(false);
  let expanded = $state(null);

  function toggle(i) {
    expanded = expanded === i ? null : i;
  }

  function onKey(e) {
    if (e.key === 'Escape') open = false;
  }

  $effect(() => {
    if (typeof document === 'undefined') return;
    document.body.classList.toggle('is-locked', open);
  });

  /* The header uses backdrop-filter, which makes it the containing block for
     fixed children — so the sheet would be sized to the 56px bar. Rendering it
     on <body> keeps it full-height. */
  function portal(node) {
    document.body.appendChild(node);
    return { destroy: () => node.remove() };
  }
</script>

<svelte:window on:keydown={onKey} />

<button class="mtrigger" onclick={() => (open = true)} aria-label={t('nav.menu')} aria-expanded={open}>
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor"
       stroke-width="2" stroke-linecap="round" aria-hidden="true">
    <path d="M3.5 7h17M3.5 12h17M3.5 17h17"/>
  </svg>
</button>

{#if open}
  <div class="mscrim" use:portal onclick={() => (open = false)} role="presentation"></div>
  <nav class="mpanel" use:portal aria-label={t('nav.menu')}>
    <header class="mhead">
      <a class="brandmark mbrand" href={region.prefix || '/'} aria-label="Pure Buds Market — home">
        <span class="brandmark-tile">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
               stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 2.9 4 10.3V21h16V10.3Z"/><path d="M12 21v-4.6"/><path d="M12 16.6c0-1.9 1.4-3.6 3.3-4 .4 2-1 4-3.3 4Z"/><path d="M12 16.6c0-1.9-1.4-3.6-3.3-4-.4 2 1 4 3.3 4Z"/>
          </svg>
        </span>
        <span class="brandmark-word"><span class="brandmark-name">Pure Buds <i>Market</i></span></span>
      </a>
      <button class="mclose" onclick={() => (open = false)} aria-label={t('common.close')}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>
      </button>
    </header>

    <div class="mbody">
      <ul class="mlist">
        {#each nav as item, i}
          <li class="mitem">
            {#if item.columns}
              <button class="mrow" onclick={() => toggle(i)} aria-expanded={expanded === i}>
                <span>{item.label}</span>
                <span class="mind" class:on={expanded === i} aria-hidden="true"></span>
              </button>
              {#if expanded === i}
                <div class="msub">
                  {#each item.columns as col}
                    <p class="mcol">{col.title}</p>
                    <ul>
                      {#each col.links as link}
                        <li><a class="msublink" href={link.href}>{link.label}</a></li>
                      {/each}
                    </ul>
                  {/each}
                </div>
              {/if}
            {:else}
              <a class="mrow" href={item.href}>{item.label}</a>
            {/if}
          </li>
        {/each}
      </ul>

      <div class="mactions">
        <a class="btn btn-block" href={`${region.prefix}/shop`}>{t('nav.shopAll')}</a>
        <a class="btn btn-block mcall" href={`tel:${SUPPORT_PHONE_TEL}`}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
          {t('nav.callToOrder')} · {SUPPORT_PHONE}
        </a>
        <div class="mgrid">
          <a class="mmini" href={`${region.prefix}/account`}>{t('nav.account')}</a>
          <a class="mmini" href={`${region.prefix}/wishlist`}>{t('nav.wishlist')}</a>
        </div>
      </div>

    </div>
  </nav>
{/if}

<style>
  .mtrigger {
    display: grid;
    place-items: center;
    width: 46px;
    height: 46px;
    border-radius: var(--r-btn);
    color: inherit;
    transition: background var(--fast) var(--ease);
  }
  .mtrigger:hover { background: var(--paper); }

  .mscrim {
    position: fixed; inset: 0;
    background: rgba(10, 15, 5, .42);
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
    z-index: 170;
    animation: mf .25s ease;
  }
  @keyframes mf { from { opacity: 0 } }

  /* full-height bone sheet */
  .mpanel {
    position: fixed;
    top: .5rem; right: .5rem; bottom: .5rem;
    width: min(420px, calc(100vw - 1rem));
    background: var(--bg);
    color: var(--ink);
    border-radius: var(--r-xl);
    box-shadow: var(--shadow-xl);
    z-index: 171;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    animation: ms .35s var(--ease-out);
  }
  @keyframes ms { from { transform: translateX(calc(100% + 1rem)) } }

  .mhead {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1rem 1rem 1rem 1.25rem;
  }
  .mbrand { --brand-h: 34px; }
  .mclose {
    display: grid;
    place-items: center;
    width: 42px;
    height: 42px;
    border-radius: var(--r-btn);
    background: var(--paper);
    color: var(--ink-2);
    box-shadow: var(--shadow-xs);
    transition: color var(--fast) var(--ease), background var(--fast) var(--ease);
  }
  .mclose:hover { color: #fff; background: var(--ink); }

  .mbody { flex: 1; overflow-y: auto; padding: .25rem .75rem 1rem; }

  .mlist { display: grid; gap: .25rem; }

  /* big bold rows */
  .mrow {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: .75rem;
    width: 100%;
    padding: .875rem .875rem .875rem 1rem;
    border-radius: var(--r-md);
    font-family: var(--font-display);
    font-size: 1.25rem;
    font-weight: 700;
    letter-spacing: -.025em;
    text-align: left;
    color: var(--ink);
    transition: background var(--fast) var(--ease);
  }
  .mrow:hover { background: var(--paper); color: var(--ink); }
  .mrow[aria-expanded="true"] { background: var(--paper); border-radius: var(--r-md) var(--r-md) 0 0; }

  /* round +/− indicator */
  .mind {
    position: relative;
    flex: none;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: var(--paper-2);
    color: var(--ink-2);
    transition: background var(--fast) var(--ease), color var(--fast) var(--ease), transform var(--mid) var(--ease);
  }
  .mind::before, .mind::after {
    content: "";
    position: absolute;
    background: currentColor;
    border-radius: 2px;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
  }
  .mind::before { width: 11px; height: 1.75px; }
  .mind::after { width: 1.75px; height: 11px; }
  .mind.on { background: var(--ember-900); color: #fff; transform: rotate(180deg); }
  .mind.on::after { display: none; }

  .msub {
    padding: 0 1rem 1rem;
    margin-bottom: .25rem;
    background: var(--paper);
    border-radius: 0 0 var(--r-md) var(--r-md);
  }
  .mcol {
    font-size: var(--t-3xs);
    font-weight: 700;
    letter-spacing: .16em;
    text-transform: uppercase;
    color: var(--ink-3);
    margin: .875rem 0 .25rem;
  }
  .msublink {
    display: block;
    padding: .4375rem 0;
    font-size: var(--t-base);
    font-weight: 500;
    color: var(--ink-2);
  }
  .msublink:hover { color: var(--ember-700); }

  .mactions { padding: 1rem .25rem 0; display: grid; gap: .5rem; }
  .mactions .btn { min-height: 52px; font-size: var(--t-md); }
  .mgrid { display: grid; grid-template-columns: 1fr 1fr; gap: .5rem; }
  .mmini {
    padding: .75rem;
    text-align: center;
    border-radius: var(--r-full);
    background: var(--paper);
    font-size: var(--t-sm);
    font-weight: 600;
    color: var(--ink);
    transition: background var(--fast) var(--ease), color var(--fast) var(--ease);
  }
  .mmini:hover { background: var(--ink); color: #fff; }
  .mcall { margin-top: .5rem; gap: .5rem; }
  .mcall svg { flex: none; }
</style>
