<script>
  /** Buy box: variant picker, quantity stepper, add to cart, wishlist. */
  import { addToCart } from '../../lib/cart.js';
  import { wishlist, toggleWish } from '../../lib/wishlist.js';
  import { price, local } from '../../lib/format.js';
  import { SUPPORT_PHONE, SUPPORT_PHONE_TEL } from '../../config/contact.ts';

  let { product, region, dict, sameDayCost } = $props();

  const t = (k, vars) => {
    let s = dict[k] ?? k;
    if (vars) for (const [key, val] of Object.entries(vars)) s = s.replaceAll(`{${key}}`, val);
    return s;
  };

  let variantId = $state(product.variants[0].id);
  let qty = $state(1);
  let added = $state(false);

  const variant = $derived(product.variants.find((v) => v.id === variantId) ?? product.variants[0]);
  const saved = $derived($wishlist.includes(product.slug));
  const maxQty = $derived(Math.max(1, Math.min(product.stock, 20)));
  const lineTotal = $derived(variant.price * qty);
  const compare = $derived(product.compareAt && product.compareAt > variant.price ? product.compareAt : null);
  const off = $derived(compare ? Math.round(((compare - variant.price) / compare) * 100) : null);

  // Standard delivery is free on every order now (see CheckoutFlow), so this
  // assurance is unconditional rather than gated on a basket threshold.
  const qualifies = true;

  function add() {
    addToCart({
      slug: product.slug,
      name: product.name,
      brand: product.brand,
      image: product.image,
      category: product.category,
      variantId: variant.id,
      variantLabel: variant.label,
      price: variant.price,
      maxQty,
    }, qty);
    added = true;
    setTimeout(() => (added = false), 1600);
  }
</script>

<div class="buy">
  <div class="buy-price">
    <span class="buy-now">{price(variant.price, region)}</span>
    {#if compare}
      <s class="buy-was">{price(compare, region)}</s>
      <span class="badge badge-sale">−{off}%</span>
    {/if}
  </div>
  <p class="buy-tax tiny muted">
    {t('common.tax')} {Math.round(region.tax * 100)}% · {t('cart.taxNote')}
  </p>

  {#if product.variants.length > 1}
    <fieldset class="buy-variants">
      <legend class="buy-label">{t('product.chooseSize')}</legend>
      <div class="buy-opts">
        {#each product.variants as v}
          <button
            class="buy-opt"
            class:on={v.id === variantId}
            onclick={() => (variantId = v.id)}
            aria-pressed={v.id === variantId}
          >
            <span class="buy-opt-l">{v.label}</span>
            <span class="buy-opt-p">{price(v.price, region)}</span>
          </button>
        {/each}
      </div>
    </fieldset>
  {/if}

  <div class="buy-stock">
    {#if !product.inStock}
      <span class="stock stock-out">{t('common.outOfStock')}</span>
    {:else if product.stock <= 10}
      <span class="stock stock-low">{t('common.lowStock', { n: product.stock })}</span>
    {:else}
      <span class="stock stock-ok">{t('common.inStock')}</span>
    {/if}
  </div>

  <div class="buy-actions">
    <div class="buy-qty">
      <button onclick={() => (qty = Math.max(1, qty - 1))} aria-label="−" disabled={qty <= 1}>−</button>
      <input
        type="number"
        min="1"
        max={maxQty}
        bind:value={qty}
        aria-label={t('common.quantity')}
        oninput={() => { qty = Math.min(maxQty, Math.max(1, Number(qty) || 1)); }}
      />
      <button onclick={() => (qty = Math.min(maxQty, qty + 1))} aria-label="+" disabled={qty >= maxQty}>+</button>
    </div>

    <button class="btn btn-accent btn-lg buy-add" onclick={add} disabled={!product.inStock}>
      {#if added}
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m4 12 5 5L20 6"/></svg>
        {t('common.added')}
      {:else}
        {t('common.addToBag')} · {price(lineTotal, region)}
      {/if}
    </button>
  </div>

  <a class="btn btn-ghost btn-block buy-call" href={`tel:${SUPPORT_PHONE_TEL}`}>
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
    {t('product.callToOrder')} · {SUPPORT_PHONE}
  </a>

  <button class="buy-wish" onclick={() => toggleWish(product.slug)} aria-pressed={saved}>
    <svg width="16" height="16" viewBox="0 0 24 24" fill={saved ? 'currentColor' : 'none'}
         stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 20s-7.5-4.6-7.5-9.8A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z"/>
    </svg>
    {saved ? t('product.inWishlist') : t('product.addWishlist')}
  </button>

  <ul class="buy-assure">
    <li class:on={qualifies}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
           stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 6h11v10H3Z"/><path d="M14 9h4l3 3v4h-7Z"/>
        <circle cx="7" cy="18" r="1.6"/><circle cx="17.5" cy="18" r="1.6"/>
      </svg>
      {t('product.freeShipOver', { amount: local(region.freeShipping, region) })}
    </li>
    <li>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
           stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 3 5 6v6c0 4.2 2.9 7.8 7 9 4.1-1.2 7-4.8 7-9V6Z"/><path d="m9 12 2 2 4-4"/>
      </svg>
      {t('product.discreet')}
    </li>
    <li>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
           stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>
      </svg>
      {t('product.securePay')}
    </li>
    <li class="on">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
           stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12Z"/>
      </svg>
      {t('ship.sameDayFrom', { amount: local(sameDayCost, region) })}
    </li>
  </ul>
</div>

<style>
  /* Big bold price; clay only when something is reduced. */
  .buy-price { display: flex; align-items: center; gap: .625rem; flex-wrap: wrap; }
  .buy-now {
    font-family: var(--font-display);
    font-size: clamp(2rem, 3.4vw, 2.625rem);
    font-weight: 800;
    letter-spacing: -.04em;
    line-height: 1;
    font-variant-numeric: tabular-nums;
    color: var(--ink);
  }
  .buy-was {
    font-size: var(--t-md);
    color: var(--ink-3);
    text-decoration: line-through;
    text-decoration-thickness: 1px;
    font-variant-numeric: tabular-nums;
  }
  .buy-tax { margin-top: .5rem; font-size: var(--t-2xs); }

  .buy-variants { border: 0; padding: 0; margin: 1.5rem 0 0; min-width: 0; }
  .buy-label {
    display: block;
    font-size: var(--t-sm);
    font-weight: 700;
    color: var(--ink);
    padding: 0;
    margin-bottom: .625rem;
  }
  .buy-opts {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
    gap: .5rem;
  }
  .buy-opt {
    display: grid;
    gap: .125rem;
    padding: .75rem .875rem;
    border-radius: var(--r-md);
    background: var(--paper);
    box-shadow: inset 0 0 0 1px var(--line);
    text-align: left;
    min-width: 0;
    transition: background var(--fast) var(--ease), box-shadow var(--fast) var(--ease);
  }
  .buy-opt:hover { box-shadow: inset 0 0 0 1px var(--ink-4); }
  .buy-opt.on { background: var(--ember-50); box-shadow: inset 0 0 0 2px var(--ember-800); }
  .buy-opt-l { font-family: var(--font-display); font-size: var(--t-sm); font-weight: 700; letter-spacing: -.01em; }
  .buy-opt-p { font-size: var(--t-2xs); font-weight: 600; color: var(--ink-3); font-variant-numeric: tabular-nums; }
  .buy-opt.on .buy-opt-p { color: var(--ember-700); }

  .buy-stock { margin-top: 1.25rem; }
  .stock {
    display: inline-flex;
    align-items: center;
    gap: .5rem;
    padding: .3125rem .75rem .3125rem .625rem;
    border-radius: var(--r-full);
    font-size: var(--t-xs);
    font-weight: 700;
  }
  .stock::before { content: ""; width: 8px; height: 8px; flex: none; border-radius: 50%; }
  .stock-ok { color: var(--ember-800); background: var(--ember-50); }
  .stock-ok::before { background: var(--ember-500); box-shadow: 0 0 0 3px var(--ember-100); }
  .stock-low { color: var(--lemon-800); background: var(--lemon-50); }
  .stock-low::before { background: var(--lemon-500); }
  .stock-out { color: var(--ink-3); background: var(--paper-2); }
  .stock-out::before { background: var(--ink-4); }

  .buy-actions { display: flex; align-items: stretch; gap: .5rem; margin-top: 1rem; }
  /* pill stepper */
  .buy-qty {
    display: flex;
    align-items: center;
    height: 52px;
    padding: .25rem;
    border-radius: var(--r-full);
    background: var(--paper-2);
    flex: none;
  }
  .buy-qty button {
    width: 44px;
    height: 44px;
    display: grid;
    place-items: center;
    border-radius: var(--r-btn);
    font-size: var(--t-lg);
    color: var(--ink);
    transition: background var(--fast) var(--ease);
  }
  .buy-qty button:hover:not(:disabled) { background: var(--paper); box-shadow: var(--shadow-xs); }
  .buy-qty button:disabled { opacity: .3; cursor: not-allowed; }
  .buy-qty input {
    width: 36px;
    border: 0;
    text-align: center;
    font-size: var(--t-md);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    -moz-appearance: textfield;
    appearance: textfield;
    background: transparent;
  }
  .buy-qty input:focus { outline: none; }
  .buy-qty input::-webkit-outer-spin-button,
  .buy-qty input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
  .buy-add { flex: 1 1 0; min-width: 0; font-weight: 700; }

  .buy-wish {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: .5rem;
    width: 100%;
    min-height: 48px;
    margin-top: .5rem;
    padding: .5rem 1rem;
    border-radius: var(--r-full);
    box-shadow: inset 0 0 0 1px var(--line);
    font-size: var(--t-sm);
    font-weight: 600;
    color: var(--ink-2);
    transition: box-shadow var(--fast) var(--ease), color var(--fast) var(--ease),
      background var(--fast) var(--ease);
  }
  .buy-wish:hover { color: var(--ink); box-shadow: inset 0 0 0 1px var(--ink); }
  .buy-wish[aria-pressed="true"] {
    color: var(--lemon-700);
    background: var(--lemon-50);
    box-shadow: inset 0 0 0 1px var(--lemon-200);
  }

  /* assurances: a soft 2×2 grid */
  .buy-assure {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: .75rem 1rem;
    margin-top: 1.5rem;
    padding: 1rem 1.125rem;
    border-radius: var(--r-lg);
    background: var(--paper-2);
  }
  .buy-assure li {
    display: flex;
    align-items: center;
    gap: .5rem;
    font-size: var(--t-2xs);
    line-height: 1.4;
    color: var(--ink-2);
    min-width: 0;
  }
  .buy-assure svg { color: var(--ink-3); flex: none; }
  .buy-assure li.on { color: var(--ink); font-weight: 600; }
  .buy-assure li.on svg { color: var(--ember-600); }
  @media (max-width: 420px) {
    .buy-assure { grid-template-columns: 1fr; }
    .buy-actions { flex-wrap: wrap; }
    .buy-add { flex-basis: 100%; }
  }
  .buy-call { margin-top: .75rem; gap: .5rem; }
  .buy-call svg { flex: none; }
</style>
