<script>
  /**
   * Cart drawer + global cart bridge.
   *
   * Mounted once per page by the layout. Besides rendering the slide-out
   * drawer it delegates clicks for every `[data-add]` and `[data-wish]` button
   * on the page, so product cards themselves stay pure HTML.
   */
  import { onMount } from 'svelte';
  import {
    cart, cartCount, cartSubtotal, drawerOpen, setQty, removeLine,
  } from '../../lib/cart.js';
  import { wishlist, toggleWish } from '../../lib/wishlist.js';
  import { price, local, href } from '../../lib/format.js';
  import { MIN_ORDER, minShortfall, meetsMinimum, minProgress } from '../../config/order.ts';

  let { region, dict } = $props();

  const t = (k, vars) => {
    let s = dict[k] ?? k;
    if (vars) for (const [key, val] of Object.entries(vars)) s = s.replaceAll(`{${key}}`, val);
    return s;
  };

  // Standard delivery is free on every order (see CheckoutFlow), so there is no
  // threshold left to make progress towards — the benefit is simply stated.

  /*
   * Minimum order value. The shopper meets it here or not at all: the drawer is
   * the surface they are looking at while they add products, so the shortfall
   * is counted live and the checkout button stays locked until it is zero.
   * Measured on the merchandise subtotal — see src/config/order.ts.
   */
  const shortfall = $derived(minShortfall($cartSubtotal));
  const canCheckout = $derived(meetsMinimum($cartSubtotal));
  const progress = $derived(minProgress($cartSubtotal));


  function close() { drawerOpen.set(false); }

  function onKey(e) {
    if (e.key === 'Escape' && $drawerOpen) close();
  }

  /*
   * The header uses backdrop-filter, which makes it the containing block for
   * fixed children — without this the scrim and drawer would be sized to the
   * masthead bar. Rendering them on <body> keeps them full-viewport.
   */
  function portal(node) {
    document.body.appendChild(node);
    return { destroy: () => node.remove() };
  }

  onMount(() => {
    // ---- delegated add-to-cart + wishlist for the whole page
    const onClick = (e) => {
      const addBtn = e.target.closest?.('[data-add]');
      if (addBtn) {
        e.preventDefault();
        try {
          const payload = JSON.parse(addBtn.dataset.add);
          import('../../lib/cart.js').then((m) => m.addToCart(payload, 1));
          addBtn.dataset.added = '1';
          setTimeout(() => delete addBtn.dataset.added, 1200);
        } catch { /* malformed payload — ignore */ }
        return;
      }
      const wishBtn = e.target.closest?.('[data-wish]');
      if (wishBtn) {
        e.preventDefault();
        toggleWish(wishBtn.dataset.wish);
      }
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  });

  // reflect wishlist state onto every heart button currently in the DOM
  $effect(() => {
    const saved = $wishlist;
    if (typeof document === 'undefined') return;
    for (const el of document.querySelectorAll('[data-wish]')) {
      el.setAttribute('aria-pressed', saved.includes(el.dataset.wish) ? 'true' : 'false');
    }
  });

  // lock the page behind the drawer
  $effect(() => {
    if (typeof document === 'undefined') return;
    document.body.classList.toggle('is-locked', $drawerOpen);
  });
</script>

<svelte:window on:keydown={onKey} />

<!-- header badge is rendered by this island too so the count is always live -->
<a
  class="cartlink"
  href={href(region, 'cart')}
  aria-label={`${t('nav.cart')} (${$cartCount}) — ${price($cartSubtotal, region)}`}
  onclick={(e) => { if ($cartCount > 0) { e.preventDefault(); drawerOpen.set(true); } }}
>
  <span class="cartlink-ico">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
         stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.6L21 8H6"/>
      <circle cx="10" cy="20" r="1.2"/><circle cx="18" cy="20" r="1.2"/>
    </svg>
    <span class="cartlink-n">{$cartCount}</span>
  </span>
  <span class="cartlink-total">{price($cartSubtotal, region)}</span>
</a>

{#if $drawerOpen}
  <div class="scrim" use:portal onclick={close} role="presentation"></div>

  <aside class="drawer" use:portal role="dialog" aria-modal="true" aria-label={t('cart.title')}>
    <header class="drawer-head">
      <div class="drawer-headline">
        <h2 class="drawer-title">{t('cart.title')}</h2>
        <span class="drawer-count">{t($cartCount === 1 ? 'cart.item' : 'cart.items', { n: $cartCount })}</span>
      </div>
      <button class="iconbtn" onclick={close} aria-label={t('common.close')}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             stroke-width="1.7" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>
      </button>
    </header>

    {#if $cart.length === 0}
      <div class="drawer-empty">
        <p class="h4">{t('cart.empty')}</p>
        <p class="small muted">{t('cart.emptyBody')}</p>
        <a class="btn btn-block" href={href(region, 'shop')}>{t('cart.emptyCta')}</a>
      </div>
    {:else}
      {#if canCheckout}
        <div class="ship">
          <p class="tiny ship-ok">{t('cart.minOrderMet')}</p>
          <p class="tiny ship-ok">{t('cart.freeShipUnlocked')}</p>
        </div>
      {:else}
        <div class="ship ship-min">
          <p class="tiny ship-need">
            {t('cart.minOrderProgress', {
              amount: price(shortfall, region),
              min: price(MIN_ORDER, region),
            })}
          </p>
          <div class="ship-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100"
               aria-valuenow={Math.round(progress * 100)}
               aria-label={t('cart.minOrder', { min: price(MIN_ORDER, region) })}>
            <span style={`width:${progress * 100}%`}></span>
          </div>
          <p class="tiny ship-note">
            {t('cart.minOrderNote', {
              min: price(MIN_ORDER, region),
              subtotal: price($cartSubtotal, region),
            })}
          </p>
        </div>
      {/if}

      <ul class="lines">
        {#each $cart as line (line.id)}
          <li class="line">
            <a class="line-img" href={href(region, `product/${line.slug}`)}>
              <img src={line.image} alt={line.name} width="56" height="56" loading="lazy"
                   onerror={(e) => { if (!e.currentTarget.dataset.fb) { e.currentTarget.dataset.fb = '1'; e.currentTarget.src = '/images/placeholder.svg'; } }} />
            </a>
            <div class="line-body">
              <p class="line-brand">{line.brand}</p>
              <a class="line-name" href={href(region, `product/${line.slug}`)}>{line.name}</a>
              <p class="tiny muted">{line.variantLabel}</p>
              <div class="line-foot">
                <div class="stepper">
                  <button onclick={() => setQty(line.id, line.qty - 1)} aria-label="−">−</button>
                  <span>{line.qty}</span>
                  <button onclick={() => setQty(line.id, line.qty + 1)} aria-label="+">+</button>
                </div>
                <span class="line-price">{price(line.price * line.qty, region)}</span>
              </div>
            </div>
            <button class="line-x" onclick={() => removeLine(line.id)} aria-label={t('common.remove')}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                   stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>
            </button>
          </li>
        {/each}
      </ul>

      <footer class="drawer-foot">
        <div class="row">
          <span>{t('common.subtotal')}</span>
          <strong>{price($cartSubtotal, region)}</strong>
        </div>
        <p class="tiny muted">{t('cart.taxNote')}</p>
        <!-- Below the floor the button is a disabled <button>, not a dead link:
             an <a> with aria-disabled is still followable by keyboard and by
             middle-click, and this one must not reach the checkout at all. -->
        {#if canCheckout}
          <a class="btn btn-block" href={href(region, 'checkout')}>{t('common.checkout')}</a>
        {:else}
          <button class="btn btn-block" type="button" disabled>
            {t('cart.minOrderLocked', { amount: price(shortfall, region) })}
          </button>
          <a class="btn btn-ghost btn-block" href={href(region, 'shop')}>{t('cart.emptyCta')}</a>
        {/if}
        <a class="btn btn-ghost btn-block" href={href(region, 'cart')}>{t('cart.title')}</a>
        <p class="tiny muted tc">{t('cart.secure')}</p>
      </footer>
    {/if}
  </aside>
{/if}

<style>
  /* header trigger: a round forest button with a clay count badge */
  /* Header bag: a rectangle split in two — forest icon cell with the count,
     then the running total on no background. */
  .cartlink {
    display: inline-flex;
    align-items: stretch;
    height: 40px;
    border: 1.5px solid var(--ember-900);
    border-radius: 4px;
    overflow: hidden;
    color: var(--ink);
    transition: box-shadow var(--fast) var(--ease);
  }
  .cartlink:hover { color: var(--ink); box-shadow: var(--shadow-leaf); }
  .cartlink-ico {
    display: inline-flex;
    align-items: center;
    gap: .375rem;
    padding: 0 .625rem;
    background: var(--ember-900);
    color: #fff;
  }
  .cartlink-n {
    font-size: var(--t-xs);
    font-weight: 700;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }
  .cartlink-total {
    display: inline-flex;
    align-items: center;
    padding: 0 .75rem;
    background: none;
    font-size: var(--t-sm);
    font-weight: 700;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  @media (max-width: 420px) { .cartlink-total { display: none; } }

  .scrim {
    position: fixed;
    inset: 0;
    background: rgba(10, 15, 5, .42);
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
    z-index: 90;
    animation: fade .25s ease;
  }
  @keyframes fade { from { opacity: 0 } }

  /* floating rounded sheet, inset from the viewport edge */
  .drawer {
    position: fixed;
    top: .75rem;
    right: .75rem;
    bottom: .75rem;
    width: min(440px, calc(100vw - 1.5rem));
    background: var(--bg);
    color: var(--ink);
    border-radius: var(--r-xl);
    overflow: hidden;
    z-index: 91;
    display: flex;
    flex-direction: column;
    box-shadow: var(--shadow-xl);
    animation: slide .35s var(--ease-out);
  }
  @keyframes slide { from { transform: translateX(calc(100% + 1rem)); } }
  @media (max-width: 520px) {
    .drawer { top: auto; left: .5rem; right: .5rem; bottom: .5rem; width: auto; max-height: calc(100dvh - 1rem); height: 88dvh; }
    @keyframes slide { from { transform: translateY(100%); } }
  }

  .drawer-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 1.25rem 1.25rem 1rem 1.5rem;
  }
  .drawer-headline { display: flex; align-items: baseline; gap: .625rem; min-width: 0; }
  .drawer-title {
    font-family: var(--font-display);
    font-size: 1.5rem;
    font-weight: 700;
    letter-spacing: -.03em;
  }
  .drawer-count {
    font-size: var(--t-2xs);
    font-weight: 700;
    color: var(--ink-3);
    padding: .1875rem .5625rem;
    border-radius: var(--r-full);
    background: var(--paper-2);
    white-space: nowrap;
  }

  .drawer-empty {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: .625rem;
    padding: 2rem 1.5rem;
    text-align: center;
  }
  .drawer-empty .h4 { font-size: 1.25rem; }
  .drawer-empty .btn { margin-top: .75rem; max-width: 260px; }

  /* order-floor card: forest once the floor is met, clay while it is a condition to clear */
  .ship {
    margin: 0 1.25rem .75rem;
    padding: .875rem 1rem;
    border-radius: var(--r-md);
    background: var(--ember-50);
  }
  .ship-ok { display: flex; align-items: center; gap: .5rem; color: var(--ember-800); font-weight: 700; }
  .ship-ok::before {
    content: "";
    width: 16px;
    height: 16px;
    flex: none;
    border-radius: 50%;
    background: var(--ember-600) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='8' viewBox='0 0 12 10'%3E%3Cpath d='M1 5l3.5 3.5L11 1.5' stroke='white' stroke-width='2' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center / 9px no-repeat;
  }
  .ship-ok + .ship-ok { margin-top: .25rem; }
  .ship-bar { height: 6px; border-radius: var(--r-full); overflow: hidden; background: var(--ember-100); margin-top: .625rem; }
  .ship-bar span { display: block; height: 100%; border-radius: var(--r-full); background: var(--ember-600); transition: width .4s var(--ease-out); }
  .ship-min { background: var(--lemon-50); box-shadow: inset 0 0 0 1px var(--lemon-100); }
  .ship-need { color: var(--lemon-900); font-weight: 700; }
  .ship-min .ship-bar { background: var(--lemon-100); }
  .ship-min .ship-bar span { background: var(--lemon-500); }
  .ship-note { color: var(--ink-2); margin-top: .5rem; }

  .drawer-foot .btn:disabled { opacity: .5; cursor: not-allowed; }

  .lines {
    flex: 1;
    overflow-y: auto;
    padding: 0 1.25rem .75rem;
    display: grid;
    align-content: start;
    gap: .5rem;
  }
  .line {
    display: flex;
    gap: .875rem;
    padding: .75rem;
    border-radius: var(--r-lg);
    background: var(--paper);
    position: relative;
  }
  .line-img { flex: none; width: 76px; height: 76px; border-radius: var(--r-md); overflow: hidden; background: var(--paper-2); }
  .line-img img { width: 100%; height: 100%; object-fit: contain; padding: 8px; mix-blend-mode: multiply; }
  .line-body { flex: 1; min-width: 0; padding-right: 1.75rem; }
  .line-brand {
    font-size: var(--t-3xs);
    font-weight: 700;
    letter-spacing: .14em;
    text-transform: uppercase;
    color: var(--ink-3);
  }
  .line-name {
    display: block;
    font-size: var(--t-sm);
    font-weight: 600;
    line-height: 1.35;
    margin-top: .125rem;
  }
  .line-name:hover { color: var(--ember-600); }
  .line-body .tiny { font-size: var(--t-2xs); margin-top: .125rem; }
  .line-foot { display: flex; align-items: center; justify-content: space-between; margin-top: .625rem; gap: .5rem; }

  /* pill qty stepper */
  .stepper {
    display: inline-flex;
    align-items: center;
    gap: .125rem;
    padding: .1875rem;
    border-radius: var(--r-full);
    background: var(--paper-2);
  }
  .stepper button {
    width: 28px;
    height: 28px;
    display: grid;
    place-items: center;
    border-radius: var(--r-btn);
    font-size: var(--t-md);
    line-height: 1;
    color: var(--ink-2);
    transition: background var(--fast) var(--ease), color var(--fast) var(--ease);
  }
  .stepper button:hover { background: var(--paper); color: var(--ink); box-shadow: var(--shadow-xs); }
  .stepper span {
    min-width: 24px;
    text-align: center;
    font-size: var(--t-xs);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .line-price {
    font-family: var(--font-display);
    font-weight: 700;
    font-size: var(--t-base);
    letter-spacing: -.02em;
    font-variant-numeric: tabular-nums;
  }

  .line-x {
    position: absolute;
    top: .625rem;
    right: .625rem;
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: var(--r-btn);
    color: var(--ink-4);
    transition: background var(--fast) var(--ease), color var(--fast) var(--ease);
  }
  .line-x:hover { color: var(--danger); background: var(--danger-bg); }

  .drawer-foot {
    position: sticky;
    bottom: 0;
    margin: 0 .75rem .75rem;
    padding: 1.125rem 1.125rem 1rem;
    border-radius: var(--r-lg);
    background: var(--paper);
    box-shadow: var(--shadow-sm);
    display: grid;
    gap: .5rem;
  }
  .drawer-foot .btn { min-height: 48px; }
  .drawer-foot .btn:not(.btn-ghost) { min-height: 54px; font-size: var(--t-md); }
  .drawer-foot .btn-ghost { --btn-bd: transparent; --btn-bg: var(--paper-2); }
  .drawer-foot .btn-ghost:hover { --btn-bd: var(--ink); --btn-bg: var(--paper); }
  .row { display: flex; justify-content: space-between; align-items: baseline; font-size: var(--t-sm); font-weight: 600; }
  .row strong {
    font-family: var(--font-display);
    font-size: 1.5rem;
    font-weight: 700;
    letter-spacing: -.03em;
    font-variant-numeric: tabular-nums;
  }
</style>
