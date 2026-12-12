<script>
  /** Full cart page: line editing, promo codes, totals, free-shipping meter. */
  import {
    cart, cartCount, cartSubtotal, setQty, removeLine, promo, applyPromo,
  } from '../../lib/cart.js';
  import { price, local, href } from '../../lib/format.js';
  import { MIN_ORDER, minShortfall, meetsMinimum, minProgress } from '../../config/order.ts';

  let { region, dict } = $props();

  const t = (k, vars) => {
    let s = dict[k] ?? k;
    if (vars) for (const [key, val] of Object.entries(vars)) s = s.replaceAll(`{${key}}`, val);
    return s;
  };

  let code = $state('');
  let codeState = $state('');

  // Standard delivery is free on every order (see CheckoutFlow) — no threshold.


  const discount = $derived($promo ? $cartSubtotal * ($promo.percent / 100) : 0);
  const afterDiscount = $derived($cartSubtotal - discount);
  const shipping = 0;   // standard delivery; upgrades are chosen at checkout
  const tax = $derived((afterDiscount + shipping) * region.tax);
  const total = $derived(afterDiscount + shipping + tax);

  /*
   * Minimum order value — the same floor the drawer, the checkout and
   * the checkout enforces (src/config/order.ts). It is measured on the merchandise
   * subtotal, before the promo code and tax, so the number the meter counts is
   * the number the shopper sees rising as they add products.
   */
  const shortfall = $derived(minShortfall($cartSubtotal));
  const canCheckout = $derived(meetsMinimum($cartSubtotal));
  const progress = $derived(minProgress($cartSubtotal));

  function submitCode(e) {
    e.preventDefault();
    codeState = applyPromo(code) ? 'ok' : 'bad';
  }

  function fallback(e) {
    const el = e.currentTarget;
    if (el.dataset.fb) return;
    el.dataset.fb = '1';
    el.src = '/images/placeholder.svg';
  }
</script>

{#if $cart.length === 0}
  <div class="cempty">
    <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor"
         stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.6L21 8H6"/>
      <circle cx="10" cy="20" r="1.2"/><circle cx="18" cy="20" r="1.2"/>
    </svg>
    <h2 class="h3">{t('cart.empty')}</h2>
    <p class="muted">{t('cart.emptyBody')}</p>
    <a class="btn btn-lg" href={href(region, 'shop')}>{t('cart.emptyCta')}</a>
  </div>
{:else}
  <div class="clayout">
    <div class="clines">
      {#if canCheckout}
        <div class="cship">
          <p class="small cship-ok">{t('cart.minOrderMet')}</p>
          <p class="small cship-ok">{t('cart.freeShipUnlocked')}</p>
        </div>
      {:else}
        <div class="cship cship-min">
          <p class="small cship-need">
            {t('cart.minOrderProgress', {
              amount: price(shortfall, region),
              min: price(MIN_ORDER, region),
            })}
          </p>
          <div class="cship-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100"
               aria-valuenow={Math.round(progress * 100)}
               aria-label={t('cart.minOrder', { min: price(MIN_ORDER, region) })}>
            <span style={`width:${progress * 100}%`}></span>
          </div>
          <!-- the arithmetic spelled out, so the shortfall is checkable -->
          <dl class="cmin-calc tiny">
            <div><dt>{t('common.subtotal')}</dt><dd>{price($cartSubtotal, region)}</dd></div>
            <div><dt>{t('cart.minOrderLabel')}</dt><dd>{price(MIN_ORDER, region)}</dd></div>
            <div class="cmin-gap">
              <dt>{t('cart.minOrderGap')}</dt>
              <dd>{price(shortfall, region)}</dd>
            </div>
          </dl>
          <a class="btn btn-ghost btn-sm cmin-cta" href={href(region, 'shop')}>{t('cart.emptyCta')} →</a>
        </div>
      {/if}

      <table class="ctable">
        <thead>
          <tr>
            <th colspan="2">{t('common.products')}</th>
            <th>{t('common.price')}</th>
            <th>{t('common.quantity')}</th>
            <th class="tr">{t('common.total')}</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {#each $cart as line (line.id)}
            <tr class="cline">
              <td class="cline-img">
                <a href={href(region, `product/${line.slug}`)}>
                  <img src={line.image} alt={line.name} width="56" height="56" loading="lazy" onerror={fallback} />
                </a>
              </td>
              <td class="cline-info">
                <p class="cline-brand">{line.brand}</p>
                <a class="cline-name" href={href(region, `product/${line.slug}`)}>{line.name}</a>
                <p class="tiny muted">{line.variantLabel}</p>
              </td>
              <td class="cline-price">{price(line.price, region)}</td>
              <td>
                <div class="cstep">
                  <button onclick={() => setQty(line.id, line.qty - 1)} aria-label="−">−</button>
                  <span>{line.qty}</span>
                  <button onclick={() => setQty(line.id, line.qty + 1)} aria-label="+">+</button>
                </div>
              </td>
              <td class="tr cline-total">{price(line.price * line.qty, region)}</td>
              <td class="tr">
                <button class="cline-x" onclick={() => removeLine(line.id)} aria-label={t('common.remove')}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                       stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M4 7h16"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                    <path d="M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13"/>
                  </svg>
                </button>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>

      <a class="btn btn-ghost ccontinue" href={href(region, 'shop')}>
        ← {t('common.continueShopping')}
      </a>
    </div>

    <aside class="csum">
      <h2 class="h4 csum-title">{t('cart.orderSummary')}</h2>

      <form class="cpromo" onsubmit={submitCode}>
        <label class="label" for="promo">{t('cart.promo')}</label>
        <div class="cpromo-row">
          <input id="promo" class="input" bind:value={code} placeholder="WELCOME10" autocomplete="off" />
          <button class="btn btn-ghost" type="submit">{t('cart.promoApply')}</button>
        </div>
        {#if codeState === 'ok' && $promo}
          <p class="cpromo-ok tiny">{t('cart.promoOk')}: {$promo.label} (−{$promo.percent}%)</p>
        {:else if codeState === 'bad'}
          <p class="cpromo-bad tiny">{t('cart.promoInvalid')}</p>
        {/if}
      </form>

      <dl class="ctotals">
        <div>
          <dt>{t('common.subtotal')} ({$cartCount})</dt>
          <dd>{price($cartSubtotal, region)}</dd>
        </div>
        {#if discount > 0}
          <div class="ctotals-save">
            <dt>{t('common.discount')}</dt>
            <dd>−{price(discount, region)}</dd>
          </div>
        {/if}
        <div>
          <dt>{t('common.shipping')}</dt>
          <dd>{shipping === 0 ? t('common.free') : price(shipping, region)}</dd>
        </div>
        <div>
          <dt>{t('common.tax')} ({Math.round(region.tax * 100)}%)</dt>
          <dd>{price(tax, region)}</dd>
        </div>
        <div class="ctotals-grand">
          <dt>{t('common.total')}</dt>
          <dd>{price(total, region)}</dd>
        </div>
        <div class="ctotals-min" class:ctotals-min-bad={!canCheckout}>
          <dt>{t('cart.minOrderLabel')}</dt>
          <dd>{price(MIN_ORDER, region)}</dd>
        </div>
      </dl>

      <!-- Below the floor this is a disabled <button>, never a styled link: a
           link stays followable by keyboard and middle-click, and this one must
           not reach the checkout at all. -->
      {#if canCheckout}
        <a class="btn btn-block btn-lg" href={href(region, 'checkout')}>{t('common.checkout')}</a>
      {:else}
        <button class="btn btn-block btn-lg" type="button" disabled>
          {t('cart.minOrderLocked', { amount: price(shortfall, region) })}
        </button>
        <p class="tiny cmin-hint">
          {t('cart.minOrderNote', {
            min: price(MIN_ORDER, region),
            subtotal: price($cartSubtotal, region),
          })}
        </p>
      {/if}
      <p class="tiny muted tc csecure">{t('cart.secure')}</p>
    </aside>
  </div>
{/if}

<style>
  .cempty {
    display: grid;
    justify-items: center;
    gap: .75rem;
    padding: clamp(2.5rem, 7vw, 5rem) 1.5rem;
    text-align: center;
    border-radius: var(--r-2xl);
    background: var(--paper);
  }
  .cempty svg {
    width: 88px;
    height: 88px;
    padding: 22px;
    border-radius: 50%;
    background: var(--ember-50);
    color: var(--ember-700);
    margin-bottom: .5rem;
  }
  .cempty .btn { margin-top: .75rem; }

  .clayout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 380px;
    gap: clamp(1.25rem, 3vw, 2.5rem);
    align-items: start;
  }
  @media (max-width: 960px) { .clayout { grid-template-columns: minmax(0, 1fr); } }

  /* order floor: forest once met, clay while it is a condition to clear */
  .cship {
    padding: 1rem 1.25rem;
    border-radius: var(--r-lg);
    background: var(--ember-50);
    margin-bottom: 1rem;
  }
  .cship-ok { display: flex; align-items: center; gap: .5rem; color: var(--ember-800); font-weight: 700; }
  .cship-ok::before {
    content: "";
    width: 18px;
    height: 18px;
    flex: none;
    border-radius: 50%;
    background: var(--ember-600) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='8' viewBox='0 0 12 10'%3E%3Cpath d='M1 5l3.5 3.5L11 1.5' stroke='white' stroke-width='2' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center / 10px no-repeat;
  }
  .cship-ok + .cship-ok { margin-top: .375rem; }
  .cship-bar { height: 8px; border-radius: var(--r-full); overflow: hidden; background: var(--ember-100); margin-top: .75rem; }
  .cship-bar span { display: block; height: 100%; border-radius: var(--r-full); background: var(--ember-600); transition: width .4s var(--ease-out); }
  .cship-min { background: var(--lemon-50); box-shadow: inset 0 0 0 1px var(--lemon-100); }
  .cship-need { color: var(--lemon-900); font-weight: 700; }
  .cship-min .cship-bar { background: var(--lemon-100); }
  .cship-min .cship-bar span { background: var(--lemon-500); }

  .cmin-calc { display: grid; margin-top: .75rem; max-width: 340px; }
  .cmin-calc > div { display: flex; justify-content: space-between; gap: 1rem; padding: .3125rem 0; border-bottom: 1px solid var(--lemon-100); }
  .cmin-calc dt { color: var(--ink-2); }
  .cmin-calc dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; }
  .cmin-gap { border-bottom: 0 !important; }
  .cmin-gap dt, .cmin-gap dd { color: var(--lemon-900); font-weight: 700; }
  .cmin-cta { margin-top: .875rem; }

  .csum .btn:disabled { opacity: .5; cursor: not-allowed; }
  .cmin-hint { color: var(--lemon-900); margin-top: .625rem; text-align: center; }
  .ctotals-min { margin-top: .125rem; }
  .ctotals-min dt, .ctotals-min dd { color: var(--ink-3); }
  .ctotals-min-bad dt, .ctotals-min-bad dd { color: var(--lemon-900); }

  /* each line is its own rounded white card */
  .ctable { width: 100%; border-collapse: separate; border-spacing: 0 .625rem; margin-top: -.625rem; }
  .ctable thead th {
    text-align: left;
    padding: .5rem 1rem 0;
    font-size: var(--t-3xs);
    font-weight: 700;
    letter-spacing: .14em;
    text-transform: uppercase;
    color: var(--ink-3);
  }
  .ctable thead th.tr { text-align: right; }
  .cline td { padding: 1rem; background: var(--paper); vertical-align: middle; }
  .cline td:first-child { border-radius: var(--r-lg) 0 0 var(--r-lg); padding-left: .875rem; }
  .cline td:last-child { border-radius: 0 var(--r-lg) var(--r-lg) 0; padding-right: .875rem; }
  .cline-img { width: 96px; padding-right: 0 !important; }
  .cline-img img {
    width: 84px;
    height: 84px;
    object-fit: contain;
    padding: 8px;
    border-radius: var(--r-md);
    mix-blend-mode: multiply;
    background: var(--paper-2);
  }
  .cline-brand {
    font-size: var(--t-3xs);
    font-weight: 700;
    letter-spacing: .14em;
    text-transform: uppercase;
    color: var(--ink-3);
  }
  .cline-name { font-size: var(--t-base); font-weight: 600; display: block; line-height: 1.35; margin-top: .125rem; }
  .cline-name:hover { color: var(--ember-600); }
  .cline-info .tiny { font-size: var(--t-2xs); margin-top: .125rem; }
  .cline-price { font-size: var(--t-sm); color: var(--ink-2); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .cline-total { font-family: var(--font-display); font-weight: 700; font-size: var(--t-md); letter-spacing: -.02em; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .cline-x {
    display: inline-grid;
    place-items: center;
    width: 34px;
    height: 34px;
    border-radius: var(--r-btn);
    color: var(--ink-4);
    transition: background var(--fast) var(--ease), color var(--fast) var(--ease);
  }
  .cline-x:hover { color: var(--danger); background: var(--danger-bg); }

  /* pill qty stepper */
  .cstep { display: inline-flex; align-items: center; gap: .125rem; padding: .1875rem; border-radius: var(--r-full); background: var(--paper-2); }
  .cstep button {
    width: 32px;
    height: 32px;
    display: grid;
    place-items: center;
    border-radius: var(--r-btn);
    font-size: var(--t-md);
    color: var(--ink-2);
    transition: background var(--fast) var(--ease), color var(--fast) var(--ease);
  }
  .cstep button:hover { background: var(--paper); color: var(--ink); box-shadow: var(--shadow-xs); }
  .cstep span {
    min-width: 28px;
    text-align: center;
    font-size: var(--t-sm);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .ccontinue { margin-top: .75rem; }

  .csum {
    padding: clamp(1.25rem, 2.5vw, 1.75rem);
    border-radius: var(--r-xl);
    background: var(--paper);
    box-shadow: var(--shadow);
    position: sticky;
    top: calc(var(--header-h) + 1.25rem);
  }
  @media (max-width: 960px) { .csum { position: static; } }
  .csum-title { font-size: 1.375rem; letter-spacing: -.03em; margin-bottom: 1.25rem; }

  .cpromo { padding: 1rem; margin-bottom: 1rem; border-radius: var(--r-md); background: var(--paper-2); }
  .cpromo-row { display: flex; gap: .375rem; }
  .cpromo-row .input { flex: 1; min-width: 0; min-height: 44px; border-radius: var(--r-full); font-size: var(--t-sm); letter-spacing: .06em; text-transform: uppercase; }
  .cpromo-row .btn { flex: none; min-height: 44px; }
  .cpromo-ok { color: var(--ember-700); margin-top: .5rem; font-weight: 700; }
  .cpromo-bad { color: var(--danger); margin-top: .5rem; }

  .ctotals { display: grid; margin-bottom: 1.25rem; }
  .ctotals > div {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 1rem;
    padding: .5rem 0;
    font-size: var(--t-sm);
  }
  .ctotals dt { color: var(--ink-3); }
  .ctotals dd { margin: 0; font-size: var(--t-sm); font-weight: 600; font-variant-numeric: tabular-nums; }
  .ctotals-save dd { color: var(--lemon-700); }
  .ctotals-grand { border-top: 1px solid var(--line); margin-top: .5rem; padding-top: 1rem !important; }
  .ctotals-grand dt { font-weight: 700; color: var(--ink); font-size: var(--t-base); }
  .ctotals-grand dd {
    font-family: var(--font-display);
    font-size: 1.75rem;
    font-weight: 700;
    letter-spacing: -.03em;
  }
  .csum .btn-lg { min-height: 56px; }
  .csecure { margin-top: .75rem; }

  @media (max-width: 620px) {
    .ctable thead { display: none; }
    .ctable, .ctable tbody { display: grid; gap: .625rem; }
    .ctable { margin-top: 0; }
    .cline {
      display: grid;
      grid-template-columns: 72px 1fr auto;
      gap: .5rem .875rem;
      align-items: center;
      padding: .75rem;
      border-radius: var(--r-lg);
      background: var(--paper);
    }
    .cline td, .cline td:first-child, .cline td:last-child { border-radius: 0; padding: 0; background: none; }
    .cline-img { width: 72px; grid-row: span 2; }
    .cline-img img { width: 72px; height: 72px; }
    .cline-info { grid-column: 2 / 4; }
    .cline-price { display: none; }
  }
</style>
