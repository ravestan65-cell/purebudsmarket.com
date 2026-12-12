<script>
  /**
   * Reads the order summary CheckoutFlow stashed before handing the shopper to
   * the hosted checkout, and clears the basket.
   *
   * The cart is emptied HERE rather than at checkout on purpose: the shopper
   * leaves the site to pay, and if they abandon that page they should come back
   * to a full basket, not an empty one. Arriving here means they came back from
   * the provider.
   *
   * Note this page is not proof of payment — it only proves they returned.
   * Fulfilment is manual: the order email is the record of the sale.
   */
  import { onMount } from 'svelte';
  import { local, href } from '../../lib/format.js';
  import { clearCart, promo } from '../../lib/cart.js';

  let { region, dict } = $props();

  const t = (k, vars) => {
    let s = dict[k] ?? k;
    if (vars) for (const [key, val] of Object.entries(vars)) s = s.replaceAll(`{${key}}`, val);
    return s;
  };

  let order = $state(null);
  let ready = $state(false);

  onMount(() => {
    try {
      const raw = sessionStorage.getItem('eld.lastOrder');
      if (raw) {
        order = JSON.parse(raw);
        // they made it back from the provider — the basket has served its purpose
        clearCart();
        promo.set(null);
      }
    } catch { /* ignore */ }
    ready = true;
  });

  const today = new Date().toLocaleDateString(region.locale, {
    year: 'numeric', month: 'long', day: 'numeric',
  });

  function fallback(e) {
    const el = e.currentTarget;
    if (el.dataset.fb) return;
    el.dataset.fb = '1';
    el.src = '/images/placeholder.svg';
  }
</script>

{#if !ready}
  <p class="muted">{t('common.loading')}</p>
{:else if !order}
  <div class="onone">
    <h2 class="h3">{t('cart.empty')}</h2>
    <p class="muted">{t('cart.emptyBody')}</p>
    <a class="btn btn-lg" href={href(region, 'shop')}>{t('cart.emptyCta')}</a>
  </div>
{:else}
  <div class="ohead">
    <span class="otick" aria-hidden="true">
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor"
           stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m4 12 5 5L20 6"/></svg>
    </span>
    <h1 class="h2">{t('confirm.title')}</h1>
    <p class="lede">{t('confirm.sub', { email: order.email, order: order.number })}</p>
  </div>

  <div class="ogrid">
    <div class="ocard">
      <dl class="kv ometa">
        <div><dt>{t('confirm.orderNumber')}</dt><dd class="mono">{order.number}</dd></div>
        <div><dt>{t('confirm.orderDate')}</dt><dd>{today}</dd></div>
        <div><dt>{t('confirm.orderTotal')}</dt><dd><strong>{local(order.total * region.rate, region)}</strong></dd></div>
        <div><dt>{t('confirm.paymentMethod')}</dt><dd>{order.payment}</dd></div>
        <div><dt>{t('checkout.shippingMethod')}</dt><dd>{order.shipping}</dd></div>
        <div><dt>{t('confirm.deliverTo')}</dt><dd>{order.name}, {order.address}, {order.country}</dd></div>
      </dl>

      <ul class="olines">
        {#each order.lines as line}
          <li>
            <img src={line.image} alt="" width="48" height="48" loading="lazy" onerror={fallback} />
            <span class="oline-b">
              <span class="oline-brand">{line.brand}</span>
              <span class="oline-n">{line.name}</span>
              <span class="tiny muted">{line.variant} · {line.qty} ×</span>
            </span>
            <span class="oline-p">{local(line.price * line.qty * region.rate, region)}</span>
          </li>
        {/each}
      </ul>

      <div class="oactions">
        <a class="btn" href={href(region, 'shop')}>{t('confirm.keepShopping')}</a>
        <a class="btn btn-ghost" href={href(region, 'account')}>{t('confirm.trackOrder')}</a>
      </div>
    </div>

    <aside class="onext">
      <h2 class="h4 onext-h">{t('confirm.next')}</h2>
      <!-- Payment is a hand-off (SEPA / Bitcoin / Apple Pay / Google Pay), so the
           very first thing the customer needs to know is that the details are
           coming by email. Without this they are waiting for nothing. -->
      <ol class="osteps">
        <li class="ostep-pay">
          <span class="ostep-n">1</span>
          <span><strong>{t('confirm.nextPay')}</strong><em>{t('confirm.nextPayBody')}</em></span>
        </li>
        <li>
          <span class="ostep-n">2</span>
          <span><strong>{t('confirm.next1')}</strong><em>{t('confirm.next1Body')}</em></span>
        </li>
        <li>
          <span class="ostep-n">3</span>
          <span><strong>{t('confirm.next2')}</strong><em>{t('confirm.next2Body')}</em></span>
        </li>
        <li>
          <span class="ostep-n">4</span>
          <span><strong>{t('confirm.next3')}</strong><em>{t('confirm.next3Body')}</em></span>
        </li>
      </ol>
    </aside>
  </div>
{/if}

<style>
  .onone { display: grid; justify-items: center; gap: .75rem; padding: clamp(2.5rem, 7vw, 5rem) 1.5rem; text-align: center; border-radius: var(--r-2xl); background: var(--paper); }
  .onone .btn { margin-top: .5rem; }

  .ohead { text-align: center; padding-bottom: clamp(1.5rem, 4vw, 2.5rem); }
  .otick {
    display: grid; place-items: center;
    width: 76px; height: 76px;
    margin: 0 auto 1.25rem;
    border-radius: var(--r-btn);
    background: var(--ember-700);
    color: #fff;
    box-shadow: 0 0 0 10px var(--ember-50);
  }
  .otick svg { width: 30px; height: 30px; }
  .ohead .lede { margin: .75rem auto 0; }

  .ogrid { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: clamp(1rem, 2.5vw, 1.75rem); align-items: start; }
  @media (max-width: 900px) { .ogrid { grid-template-columns: minmax(0, 1fr); } }

  .ocard { border-radius: var(--r-xl); background: var(--paper); padding: clamp(1.25rem, 3vw, 2rem); box-shadow: var(--shadow-xs); }
  /* .kv rows; long values (the address) wrap on the right */
  .ometa { padding: .5rem 1.125rem; border-radius: var(--r-lg); background: var(--paper-2); }
  .ometa dd { max-width: 62%; overflow-wrap: anywhere; }
  .ometa dd strong { font-family: var(--font-display); font-size: var(--t-md); font-weight: 700; }

  .olines { display: grid; gap: .75rem; padding-block: 1.25rem; }
  .olines li { display: flex; align-items: center; gap: .875rem; }
  .olines img { width: 60px; height: 60px; object-fit: contain; padding: 6px; border-radius: var(--r-md); mix-blend-mode: multiply; background: var(--paper-2); flex: none; }
  .oline-b { flex: 1; min-width: 0; display: grid; }
  .oline-brand {
    font-size: var(--t-3xs);
    font-weight: 700;
    letter-spacing: .14em;
    text-transform: uppercase;
    color: var(--ink-3);
  }
  .oline-n { font-size: var(--t-sm); font-weight: 600; line-height: 1.35; }
  .oline-b .tiny { font-size: var(--t-2xs); }
  .oline-p { font-family: var(--font-display); font-weight: 700; font-size: var(--t-base); font-variant-numeric: tabular-nums; white-space: nowrap; }

  .oactions { display: flex; gap: .5rem; flex-wrap: wrap; padding-top: 1.25rem; border-top: 1px solid var(--line-2); }

  .onext { border-radius: var(--r-xl); background: var(--dark); color: #fff; padding: clamp(1.25rem, 3vw, 2rem); }
  .onext-h { color: #fff; font-size: 1.25rem; letter-spacing: -.025em; margin-bottom: 1.25rem; }
  .osteps { display: grid; gap: 1rem; }
  .osteps li { display: flex; gap: .875rem; }
  .ostep-n {
    width: 30px; height: 30px; flex: none;
    display: grid; place-items: center;
    border-radius: var(--r-btn);
    background: rgba(255, 255, 255, .1);
    color: #fff;
    font-size: var(--t-xs);
    font-weight: 700;
  }
  /* the step the customer must act on */
  .ostep-pay .ostep-n { background: var(--lemon-500); color: #fff; }
  .osteps strong { display: block; font-size: var(--t-sm); color: #fff; }
  .osteps em { display: block; font-style: normal; font-size: var(--t-xs); color: rgba(255, 255, 255, .65); line-height: 1.55; margin-top: .1875rem; }
</style>
