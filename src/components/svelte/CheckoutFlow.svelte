<script>
  /**
   * Checkout — address, delivery, payment method, confirm.
   *
   * The site does not charge cards. Placing the order validates the form,
   * emails the order to the shop (marked UNPAID with the chosen hand-off
   * method), stashes a receipt for /order-confirmation and shows the
   * confirmation dialog. Payment is settled by the chosen method afterwards.
   * The methods offered come from src/config/payment-methods.ts.
   */
  import { onMount } from 'svelte';
  import { cart, cartCount, cartSubtotal, promo } from '../../lib/cart.js';
  import { price, href } from '../../lib/format.js';
  import { formatLines, submitForm } from '../../lib/forms.js';
  import { FORMS_ENDPOINT, ORDER_NOTIFY_ENDPOINT } from '../../config/forms.ts';
  import FormResult from './FormResult.svelte';
  import { DELIVERY_OPTIONS, DEFAULT_DELIVERY } from '../../config/delivery.ts';
  import { PAYMENT_CHIPS, PAYMENT_MIN } from '../../config/payment-methods.ts';
  import { MIN_ORDER, minShortfall, meetsMinimum } from '../../config/order.ts';

  let { region, dict } = $props();

  const t = (k, vars) => {
    let s = dict[k] ?? k;
    if (vars) for (const [key, val] of Object.entries(vars)) s = s.replaceAll(`{${key}}`, val);
    return s;
  };

  let busy = $state(false);
  let errors = $state({});
  let payError = $state('');

  const form = $state({
    email: '', phone: '',
    firstName: '', lastName: '', company: '',
    address: '', address2: '', postcode: '', city: '',
    country: 'United States', notes: '',
    shipping: DEFAULT_DELIVERY,   // the free option
    payment: '',            // the shopper picks one of the hand-off methods
  });

  /**
   * Hand-off methods only — nothing here collects credentials.
   *
   * `logo` points at a brand badge in public/media/pay/. They are plain SVG
   * files rather than inline markup so a real, licensed brand asset can be
   * dropped in over any one of them without touching this component. The
   * intrinsic size travels with the file; `w`/`h` below only keep the layout
   * from shifting while it loads, so a replacement must keep the same 56px-tall
   * proportions or those numbers need updating with it.
   */
  const PAYMENTS = $derived([
    { id: 'cashapp',    label: t('pay.cashApp'),    note: t('pay.cashAppNote'),    logo: '/media/pay/cashapp.svg',    w: 142, h: 56 },
    { id: 'zelle',      label: t('pay.zelle'),      note: t('pay.zelleNote'),      logo: '/media/pay/zelle.svg',      w: 142, h: 56 },
    { id: 'chime',      label: t('pay.chime'),      note: t('pay.chimeNote'),      logo: '/media/pay/chime.svg',      w: 142, h: 56 },
    { id: 'applecash',  label: t('pay.appleCash'),  note: t('pay.appleCashNote'),  logo: '/media/pay/applecash.svg',  w: 142, h: 56 },
  ]);

  const discount = $derived($promo ? $cartSubtotal * ($promo.percent / 100) : 0);
  const afterDiscount = $derived($cartSubtotal - discount);

  /**
   * Delivery options come from src/config/delivery.ts so the product page, the
   * buy box and the help pages quote exactly the same prices and promises.
   * Only the labels are resolved here, from the translation dictionary.
   */
  const SHIPPING = $derived(DELIVERY_OPTIONS.map((o) => ({
    id: o.id,
    cost: o.cost,
    label: t(o.labelKey),
    note: t(o.noteKey),
  })));

  /**
   * The shipping-method picker.
   *
   * Hidden, not removed. `form.shipping` stays pinned to DEFAULT_DELIVERY — the
   * free tracked option — so the order still carries a real method and a real
   * cost: `shippingMethod` and `shippingCost` are hidden inputs derived from
   * it, and the summary rail still shows the Shipping line. Nothing about
   * placing an order depends on the section being visible.
   *
   * Set this back to `true` to offer the paid upgrades again; the options
   * themselves live in src/config/delivery.ts and were left untouched.
   */
  const SHOW_SHIPPING_OPTIONS = false;

  const shippingCost = $derived(SHIPPING.find((s) => s.id === form.shipping)?.cost ?? 0);
  const tax = $derived((afterDiscount + shippingCost) * region.tax);
  const total = $derived(afterDiscount + shippingCost + tax);

  /*
   * Orders below the payment minimum are stopped here. Catching it
   * here means the shopper sees it while they can still act on it, instead of
   * completing the whole form and being refused at the last step. Only the
   * before the form is filled in saves the shopper a dead end.
   */
  const belowMinimum = $derived(total < PAYMENT_MIN);

  /*
   * The store's own order floor (src/config/order.ts), which applies to every
   * payment route. It is measured on the merchandise
   * subtotal — the same number the cart page and the drawer count towards — so
   * a promo code can never drop an order under the floor after the shopper was
   * told they had cleared it.
   */
  const shortfall = $derived(minShortfall($cartSubtotal));
  const belowStoreMinimum = $derived(!meetsMinimum($cartSubtotal));

  function validate() {
    const e = {};
    // Nothing else matters if the order is too small to be placed at all.
    if (belowStoreMinimum) e.minOrder = true;
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(form.email)) e.email = true;
    for (const k of ['phone', 'firstName', 'lastName', 'address', 'postcode', 'city']) {
      if (!form[k].trim()) e[k] = true;
    }
    if (!form.payment) e.payment = true;
    errors = e;
    return Object.keys(e).length === 0;
  }

  /* -------------------------------------------------- the order, as fields
   *
   * The checkout is a plain HTML form as a no-JavaScript fallback. In the
   * normal client-side flow, `placeOrder()` sends an explicit JSON object to
   * the forms endpoint. Posting JSON is what keeps the reply in-page; the shared
   * `submitForm()` helper owns those details and keeps this component focused
   * on the order fields.
   *
   * Everything the shopper did not type — the order number, the money, the
   * chosen method's human label, the packing list — is carried in hidden
   * inputs, because a form can only submit form controls. They are derived so
   * they stay in step with the cart as it changes.
   */

  const orderNumber = $derived(
    `ELD-${String(Math.floor(100000 + $cartSubtotal * 977) % 900000 + 100000)}`,
  );
  const paymentLabel = $derived(
    PAYMENTS.find((p) => p.id === form.payment)?.label ?? '',
  );
  const shippingLabel = $derived(SHIPPING.find((s) => s.id === form.shipping)?.label ?? '');

  /**
   * `url` is absolute on purpose. This list is read in an email client, where a
   * root-relative path is not clickable and tells whoever is packing the order
   * nothing — they need the exact product page, in the right regional prefix,
   * to check the variant and the batch.
   */
  let origin = $state('');
  const lines = $derived($cart.map((l) => ({
    name: l.name, brand: l.brand, qty: l.qty,
    variant: l.variantLabel, price: l.price, image: l.image, slug: l.slug,
    url: origin ? `${origin}${href(region, `product/${l.slug}`)}` : '',
  })));

  /** Where the endpoint returns a no-JS shopper once it has the order. */
  let redirect = $state('');

  onMount(() => {
    origin = location.origin;
    redirect = new URL(href(region, 'order-confirmation'), location.origin).href;
  });

  /** null | 'ok' | 'fail' — drives the confirmation dialog. */
  let result = $state(null);
  /**
   * Order number already emailed in this session. A failure after the
   * email is away leaves the shopper on the form with a retry button; without
   * this, every retry would mail us the same order again.
   */
  let orderEmailed = $state('');
  /** Kept so the dialog's "try again" button can resubmit the same form. */
  let formEl = $state(null);

  /**
   * Validates, emails the order, then confirms on this page. The form keeps
   * its `action` and `method` as a native fallback if JavaScript never starts.
   */
  async function placeOrder(e) {
    e.preventDefault();

    if (!validate()) {
      // send focus to the first problem rather than leaving the button dead
      const first = document.querySelector('.kmin, .input-error, .kopts-error, .kcheck-bad');
      first?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    busy = true;
    payError = '';
    formEl = e.currentTarget;

    if (orderEmailed !== orderNumber) try {
      await submitForm({
        form: 'Order',
        subject: `New order ${orderNumber} — ${price(total, region)}`,
        replyTo: form.email.trim(),
        attempts: 2,
        fields: {
          orderNumber,
          // customer
          customerName: `${form.firstName.trim()} ${form.lastName.trim()}`,
          email: form.email.trim(),
          phone: form.phone.trim(),
          // delivery address
          address1: form.address.trim(),
          address2: form.address2.trim() || '—',
          city: form.city.trim(),
          postcode: form.postcode.trim(),
          country: form.country,
          deliveryNotes: form.notes.trim() || '—',
          // readable packing list and item count
          items: formatLines(lines, region.currency),
          itemCount: $cartCount,
          // totals
          subtotal: price($cartSubtotal, region),
          discount: $promo ? `−${price(discount, region)} (${$promo.code})` : '—',
          shippingMethod: shippingLabel,
          shippingCost: price(shippingCost, region),
          tax: price(tax, region),
          total: price(total, region),
          currency: region.currency,
          // hand-off payment choice only; no payment credentials are collected
          paymentMethod: paymentLabel,
          paymentStatus: 'UNPAID — hand-off method chosen, nothing charged',
          region: region.code,
        },
      });
    } catch (err) {
      /*
       * The order did not reach us, so the shopper is not told it did and is
       * not moved on to a receipt. They stay on the filled-in form with a way
       * to retry — losing an order silently is the one failure worth blocking
       * the checkout for.
       */
      busy = false;
      payError = t('checkout.orderFailed');
      result = 'fail';
      console.error('Checkout order submission failed', err);
      return;
    }
    orderEmailed = orderNumber;

    // Fire-and-forget: also notify via Cloudflare Email Service Worker
    fetch(ORDER_NOTIFY_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderNumber,
        customerName: `${form.firstName.trim()} ${form.lastName.trim()}`,
        email: form.email.trim(),
        phone: form.phone.trim(),
        address1: form.address.trim(),
        address2: form.address2.trim() || '—',
        city: form.city.trim(),
        postcode: form.postcode.trim(),
        country: form.country,
        deliveryNotes: form.notes.trim() || '—',
        items: formatLines(lines, region.currency),
        itemCount: $cartCount,
        subtotal: price($cartSubtotal, region),
        discount: $promo ? `−${price(discount, region)} (${$promo.code})` : '—',
        shippingMethod: shippingLabel,
        shippingCost: price(shippingCost, region),
        tax: price(tax, region),
        total: price(total, region),
        currency: region.currency,
        paymentMethod: paymentLabel,
        paymentStatus: 'UNPAID — hand-off method chosen, nothing charged',
        subject: `New order ${orderNumber} — ${price(total, region)}`,
      }),
    }).catch(() => {});

    /*
     * Stashed before leaving: /order-confirmation renders from this. The cart
     * is deliberately not cleared here — the confirmation page clears it and
     * the promo on load, so clearing twice would risk emptying the basket for
     * someone who never arrives.
     */
    try {
      sessionStorage.setItem('eld.lastOrder', JSON.stringify({
        number: orderNumber,
        email: form.email,
        name: `${form.firstName} ${form.lastName}`,
        address: `${form.address}, ${form.city} ${form.postcode}`,
        country: form.country,
        payment: paymentLabel,
        shipping: shippingLabel,
        total,
        currency: region.currency,
        lines,
      }));
    } catch { /* private mode — the confirmation page degrades gracefully */ }

    result = 'ok';   // closing it continues to the receipt
  }
</script>

<FormResult bind:status={result} {dict}
            okTitle={t('checkout.orderPlaced')}
            okBody={t('checkout.orderPlacedBody', { n: orderNumber })}
            failTitle={t('checkout.orderFailedTitle')}
            onretry={() => formEl?.requestSubmit()}
            oncontinue={() => { window.location.href = href(region, 'order-confirmation'); }} />

{#if $cart.length === 0}
  <div class="kempty">
    <h2 class="h3">{t('cart.empty')}</h2>
    <p class="muted">{t('cart.emptyBody')}</p>
    <a class="btn btn-lg" href={href(region, 'shop')}>{t('cart.emptyCta')}</a>
  </div>
{:else}
  <form class="klayout" action={FORMS_ENDPOINT} method="POST" onsubmit={placeOrder}>
    <!--
      Everything the shopper did not type. A form can only submit form
      controls, so the order number, the money and the packing list travel as
      hidden inputs. `_redirect` brings a no-JavaScript checkout back to our
      confirmation page; the normal JSON flow handles success in this page.
    -->
    <input type="hidden" name="subject" value={`New order ${orderNumber} — ${price(total, region)}`} />
    <input type="hidden" name="_redirect" value={redirect} />
    <!-- spam trap: must stay hidden and stay empty. Do not remove. -->
    <input name="_gotcha" tabindex="-1" autocomplete="off" aria-hidden="true"
           style="position:absolute;left:-9999px" />
    <input type="hidden" name="form" value="Order" />
    <input type="hidden" name="orderNumber" value={orderNumber} />
    <input type="hidden" name="items" value={formatLines(lines, region.currency)} />
    <input type="hidden" name="itemCount" value={$cartCount} />
    <input type="hidden" name="subtotal" value={price($cartSubtotal, region)} />
    <input type="hidden" name="discount" value={$promo ? `−${price(discount, region)} (${$promo.code})` : '—'} />
    <input type="hidden" name="shippingMethod" value={shippingLabel} />
    <input type="hidden" name="shippingCost" value={price(shippingCost, region)} />
    <input type="hidden" name="tax" value={price(tax, region)} />
    <input type="hidden" name="total" value={price(total, region)} />
    <input type="hidden" name="currency" value={region.currency} />
    <input type="hidden" name="paymentMethod" value={paymentLabel} />
    <input type="hidden" name="paymentStatus" value="UNPAID — hand-off method chosen, nothing charged" />
    <input type="hidden" name="region" value={region.code} />
    <input type="hidden" name="country" value={form.country} />

    <div class="kmain">
      <div class="kdelivery-notice" role="status">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <circle cx="10" cy="10" r="9" stroke="currentColor" stroke-width="1.5"/>
          <path d="M10 5v5l3.5 2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        {t('checkout.deliveryNotice')}
      </div>
      <!--
        The order floor, stated before the form rather than after it. Someone
        who deep-links here with a small basket should learn the order cannot
        be placed while they can still fix it, not after typing an address.
      -->
      {#if belowStoreMinimum}
        <section class="kcard kminbox">
          <h2 class="h4 kh kmin-h">{t('cart.minOrder', { min: price(MIN_ORDER, region) })}</h2>
          <p class="small kmin-lead">
            {t('cart.minOrderProgress', {
              amount: price(shortfall, region),
              min: price(MIN_ORDER, region),
            })}
          </p>
          <dl class="kmin-calc tiny">
            <div><dt>{t('common.subtotal')} ({$cartCount})</dt><dd>{price($cartSubtotal, region)}</dd></div>
            <div><dt>{t('cart.minOrderLabel')}</dt><dd>{price(MIN_ORDER, region)}</dd></div>
            <div class="kmin-gap"><dt>{t('cart.minOrderGap')}</dt><dd>{price(shortfall, region)}</dd></div>
          </dl>
          <a class="btn kmin-cta" href={href(region, 'shop')}>{t('cart.emptyCta')} →</a>
        </section>
      {/if}

      <!-- ─────────────────────────────────────────────── 1. where it goes -->
      <section class="kcard">
        <h2 class="h4 kh"><span class="kstep" aria-hidden="true">1</span>{t('checkout.contact')}</h2>
        <div class="field-row">
          <div class="field">
            <label class="label" for="email">{t('common.email')}</label>
            <input id="email" name="email" class="input" class:input-error={errors.email} type="email"
                   bind:value={form.email} autocomplete="email" inputmode="email" required />
            {#if errors.email}<p class="error-text">{t('checkout.errorRequired')}</p>{/if}
          </div>
          <div class="field">
            <label class="label" for="phone">{t('common.phone')}</label>
            <input id="phone" name="phone" class="input" class:input-error={errors.phone} type="tel"
                   bind:value={form.phone} autocomplete="tel" inputmode="tel" required />
            {#if errors.phone}<p class="error-text">{t('checkout.errorRequired')}</p>{/if}
          </div>
        </div>
      </section>

      <section class="kcard">
        <h2 class="h4 kh"><span class="kstep" aria-hidden="true">2</span>{t('checkout.delivery')}</h2>
        <div class="field-row">
          <div class="field">
            <label class="label" for="fn">{t('common.firstName')}</label>
            <input id="fn" name="firstName" class="input" class:input-error={errors.firstName}
                   bind:value={form.firstName} autocomplete="given-name" required />
          </div>
          <div class="field">
            <label class="label" for="ln">{t('common.lastName')}</label>
            <input id="ln" name="lastName" class="input" class:input-error={errors.lastName}
                   bind:value={form.lastName} autocomplete="family-name" required />
          </div>
        </div>
        <div class="field">
          <label class="label" for="ad">{t('common.address')}</label>
          <input id="ad" name="address1" class="input" class:input-error={errors.address}
                 bind:value={form.address} autocomplete="address-line1" required />
        </div>
        <div class="field">
          <label class="label" for="ad2">{t('common.address2')}</label>
          <input id="ad2" name="address2" class="input" bind:value={form.address2} autocomplete="address-line2" />
        </div>
        <div class="field-row">
          <div class="field">
            <label class="label" for="ci">{t('common.city')}</label>
            <input id="ci" name="city" class="input" class:input-error={errors.city}
                   bind:value={form.city} autocomplete="address-level2" required />
          </div>
          <div class="field">
            <label class="label" for="pc">{t('common.postcode')}</label>
            <input id="pc" name="postcode" class="input" class:input-error={errors.postcode}
                   bind:value={form.postcode} autocomplete="postal-code" inputmode="numeric" required />
          </div>
        </div>
        <div class="field">
          <label class="label" for="nt">
            {t('common.notes')} <span class="opt">({t('common.optional')})</span>
          </label>
          <textarea id="nt" name="deliveryNotes" class="textarea knotes" bind:value={form.notes}></textarea>
        </div>
      </section>

      <!-- ──────────────────────────────────────────── 2. how fast it goes -->
      {#if SHOW_SHIPPING_OPTIONS}
      <section class="kcard">
        <h2 class="h4 kh"><span class="kstep" aria-hidden="true">2</span>{t('checkout.shippingMethod')}</h2>
        <p class="khint">{t('ship.freeSelected')}</p>
        <div class="kopts">
          {#each SHIPPING as s}
            <label class="kopt" class:on={form.shipping === s.id}>
              <input type="radio" bind:group={form.shipping} value={s.id} name="shippingChoice" />
              <span class="kopt-body">
                <span class="kopt-l">{s.label}</span>
                <span class="kopt-n">{s.note}</span>
              </span>
              <span class="kopt-p" class:kopt-free={s.cost === 0}>
                {s.cost === 0 ? t('common.free') : price(s.cost, region)}
              </span>
            </label>
          {/each}
        </div>
      </section>
      {/if}

      <!-- ───────────────────────────────────────────── 3. how they'll pay -->
      <section class="kcard" class:kopts-error={errors.payment}>
        <h2 class="h4 kh"><span class="kstep" aria-hidden="true">3</span>{t('pay.method')}</h2>
        <p class="khint">{t('pay.methodSub')}</p>
        <div class="kopts kopts-pay">
          {#each PAYMENTS as p}
            <!--
              The brand badge leads and the radio sits in the opposite corner, so
              the card is scanned by logo first — that is what a shopper is
              actually looking for — and the whole card stays the click target.
            -->
            <label class="kopt kpay" class:on={form.payment === p.id}>
              <span class="kpay-top">
                <img class="kpay-logo" src={p.logo} alt="" width={p.w} height={p.h} loading="lazy" decoding="async" />
                <!-- `required` on a radio group makes the browser enforce that one
                     is chosen, which is what a form without JavaScript relies on. -->
                <input type="radio" bind:group={form.payment} value={p.id} name="paymentChoice" required />
              </span>
              <span class="kopt-body">
                <span class="kopt-l kpay-l">{p.label}</span>
                  <span class="kopt-n kpay-n">{p.note}</span>
              </span>
            </label>
          {/each}
        </div>
        {#if errors.payment}<p class="error-text">{t('checkout.errorRequired')}</p>{/if}

        <!--
          Sits directly under the methods because that is where the question
          arises: having picked one, the shopper wants to know what happens
          when they press the button.
        -->
        <p class="kpay-help">
          <svg class="kpay-help-i" width="15" height="15" viewBox="0 0 24 24" fill="none"
               stroke="currentColor" stroke-width="1.8" stroke-linecap="round"
               stroke-linejoin="round" aria-hidden="true">
            <rect x="4" y="10.5" width="16" height="10.5" rx="2.5"/>
            <path d="M8 10.5V7.2a4 4 0 0 1 8 0v3.3"/>
          </svg>
          <span>{t('pay.emailDetailsNote')}</span>
        </p>
      </section>



      <!-- The payment error lives beside the button that causes it. -->
      {#if belowStoreMinimum}
        <p class="notice notice-danger kpay-error kmin">
          {t('checkout.minOrderBlocked', {
            min: price(MIN_ORDER, region),
            subtotal: price($cartSubtotal, region),
            amount: price(shortfall, region),
          })}
        </p>
      {:else if belowMinimum}
        <p class="notice kpay-error">{t('checkout.belowMinimum', { min: PAYMENT_MIN })}</p>
      {:else if payError}
        <p class="notice notice-danger kpay-error">{payError}</p>
      {/if}

      <div class="knav">
        <a class="btn btn-ghost" href={href(region, 'cart')}>← {t('checkout.backToCart')}</a>
        <!-- A real submit button, so the no-JavaScript fallback works: the
             browser posts the form, nothing here intercepts it. -->
        <button class="btn btn-grape btn-lg kplace" type="submit"
                disabled={busy || belowMinimum || belowStoreMinimum}>
          {#if belowStoreMinimum}
            {t('cart.minOrderLocked', { amount: price(shortfall, region) })}
          {:else}
            {busy
              ? t('checkout.processing')
              : `${t('checkout.placeOrder')} · ${price(total, region)}`}
          {/if}
        </button>
      </div>
      <p class="tiny muted kplace-note">{t('checkout.placeOrderNote')}</p>
    </div>

    <!-- summary rail — permanent context, not a step -->
    <aside class="ksum">
      <h2 class="h4 kh">{t('cart.orderSummary')}</h2>
      <ul class="ksum-lines">
        {#each $cart as line (line.id)}
          <li>
            <span class="ksum-img">
              <img src={line.image} alt="" width="48" height="48" loading="lazy"
                   onerror={(e) => { if (!e.currentTarget.dataset.fb) { e.currentTarget.dataset.fb = '1'; e.currentTarget.src = '/images/placeholder.svg'; } }} />
              <span class="ksum-q">{line.qty}</span>
            </span>
            <span class="ksum-n">{line.name}</span>
            <span class="ksum-p">{price(line.price * line.qty, region)}</span>
          </li>
        {/each}
      </ul>
      <dl class="ktotals">
        <div><dt>{t('common.subtotal')} ({$cartCount})</dt><dd>{price($cartSubtotal, region)}</dd></div>
        {#if discount > 0}
          <div class="ktot-save"><dt>{t('common.discount')}</dt><dd>−{price(discount, region)}</dd></div>
        {/if}
        <div><dt>{t('common.shipping')}</dt><dd>{shippingCost === 0 ? t('common.free') : price(shippingCost, region)}</dd></div>
        {#if region.tax > 0}
          <div><dt>{t('common.tax')} ({Math.round(region.tax * 100)}%)</dt><dd>{price(tax, region)}</dd></div>
        {/if}
        <div class="ktot-grand"><dt>{t('common.total')}</dt><dd>{price(total, region)}</dd></div>
      </dl>

      <div class="kaccept">
        <p class="kaccept-k">{t('pay.accepted')}</p>
        <ul class="kaccept-list">
          {#each PAYMENT_CHIPS as chip}<li>{chip}</li>{/each}
        </ul>
      </div>

      <p class="tiny muted tc">{t('cart.secure')}</p>
    </aside>
  </form>
{/if}

<style>
  .kempty {
    display: grid;
    justify-items: center;
    gap: .75rem;
    padding: clamp(2.5rem, 7vw, 5rem) 1.5rem;
    text-align: center;
    border-radius: var(--r-2xl);
    background: var(--paper);
  }
  .kempty .btn { margin-top: .5rem; }

  .kdelivery-notice {
    display: flex;
    align-items: center;
    gap: .625rem;
    padding: .875rem 1.25rem;
    border-radius: var(--r-xl);
    background: var(--green-50, #e8f5e9);
    color: var(--green-900, #1b5e20);
    font-weight: 600;
    font-size: .9375rem;
    margin-bottom: 1rem;
  }
  .kdelivery-notice svg { flex-shrink: 0; }

  .klayout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 400px;
    gap: clamp(1.25rem, 3vw, 2.5rem);
    align-items: start;
  }
  /* grid items default to min-width:auto — see the note in global.css */
  .klayout > * { min-width: 0; }
  @media (max-width: 960px) { .klayout { grid-template-columns: minmax(0, 1fr); } }

  /* rounded step cards, stacked with space */
  .kcard {
    border-radius: var(--r-xl);
    background: var(--paper);
    padding: clamp(1.25rem, 3vw, 2rem);
    margin-bottom: 1rem;
    box-shadow: var(--shadow-xs);
  }
  .kh {
    display: flex;
    align-items: center;
    gap: .75rem;
    margin-bottom: 1.25rem;
    font-size: 1.25rem;
    letter-spacing: -.025em;
  }
  /* round numbered step */
  .kstep {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    flex: none;
    border-radius: var(--r-btn);
    background: var(--ember-900);
    color: #fff;
    font-family: var(--font-sans);
    font-size: var(--t-xs);
    font-weight: 700;
    letter-spacing: 0;
  }
  .khint {
    font-size: var(--t-sm);
    color: var(--ink-3);
    line-height: 1.55;
    margin: -.5rem 0 1rem;
  }
  .knotes { min-height: 5rem; }

  /* ---- option tiles: delivery + payment ---- */
  .kopts { display: grid; gap: .625rem; }
  .kopts-pay { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .75rem; }
  @media (max-width: 560px) { .kopts-pay { grid-template-columns: minmax(0, 1fr); } }
  .kopts-error .kopts { outline: 2px solid var(--danger); outline-offset: 4px; border-radius: var(--r-lg); }

  .kopt {
    display: flex;
    align-items: center;
    gap: .75rem;
    padding: .875rem 1rem;
    border-radius: var(--r-lg);
    background: var(--paper-2);
    box-shadow: inset 0 0 0 1px transparent;
    cursor: pointer;
    transition: box-shadow var(--fast) var(--ease), background var(--fast) var(--ease);
  }
  .kopt:hover { box-shadow: inset 0 0 0 1px var(--ink-4); }
  /* selected: forest edge on white */
  .kopt.on { background: var(--paper); box-shadow: inset 0 0 0 2px var(--ember-700), var(--shadow-sm); }
  .kopt input {
    appearance: none;
    width: 20px;
    height: 20px;
    flex: none;
    border-radius: 50%;
    border: 1.5px solid var(--ink-4);
    background: #fff;
    cursor: pointer;
    transition: border-color var(--fast) var(--ease), box-shadow var(--fast) var(--ease);
  }
  .kopt input:checked {
    border-color: var(--ember-700);
    background: var(--ember-700);
    box-shadow: inset 0 0 0 4px #fff;
  }
  .kopt input:focus-visible { outline: 2px solid var(--ember-500); outline-offset: 2px; }

  /* ---- payment tiles ---- */
  .kpay {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: .75rem;
    padding: 1.125rem 1.125rem 1rem;
  }
  .kpay-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: .625rem;
  }
  .kpay-logo { height: 30px; width: auto; display: block; flex: none; border-radius: var(--r-full); }
  .kpay .kopt-body { flex: 1; gap: .1875rem; }
  .kpay-l { font-size: var(--t-base); }
  .kpay-n { font-size: var(--t-xs); }
  .kpay-top input { margin-top: .25rem; }

  /* reassurance note */
  .kpay-help {
    display: flex;
    align-items: flex-start;
    gap: .625rem;
    margin-top: 1rem;
    padding: .875rem 1rem;
    border-radius: var(--r-md);
    background: var(--ember-50);
    font-size: var(--t-xs);
    line-height: 1.55;
    color: var(--ink-2);
  }
  .kpay-help-i { flex: none; margin-top: .0625rem; color: var(--ember-700); }

  .kopt-body { flex: 1; display: grid; gap: .125rem; min-width: 0; }
  .kopt-l { font-size: var(--t-sm); font-weight: 700; }
  .kopt-n { font-size: var(--t-xs); color: var(--ink-3); line-height: 1.45; }
  .kopt-p {
    flex: none;
    font-family: var(--font-display);
    font-weight: 700;
    font-size: var(--t-base);
    font-variant-numeric: tabular-nums;
    color: var(--ink);
  }
  .kopt-free {
    padding: .1875rem .625rem;
    border-radius: var(--r-full);
    background: var(--ember-100);
    color: var(--ember-800);
    font-family: var(--font-sans);
    font-size: var(--t-3xs);
    font-weight: 700;
    letter-spacing: .04em;
  }

  .kpay-error { margin-top: 1rem; }

  .kcheck { margin-bottom: .75rem; padding: .875rem 1rem; border-radius: var(--r-md); background: var(--paper-2); }
  .kcheck-bad { color: var(--danger); box-shadow: inset 0 0 0 1px var(--danger); }

  .knav {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: .75rem;
    flex-wrap: wrap;
    margin-top: 1.25rem;
  }
  .kplace { flex: 1 1 auto; min-width: 0; min-height: 60px; justify-content: center; font-size: var(--t-md); }
  .kplace:not(:disabled):hover { box-shadow: var(--shadow-leaf); }
  .kplace-note { margin-top: .75rem; text-align: right; }
  @media (max-width: 560px) {
    .knav { flex-direction: column-reverse; align-items: stretch; }
    .kplace-note { text-align: center; }
  }

  /* ---- summary rail ---- */
  .ksum {
    border-radius: var(--r-xl);
    background: var(--paper);
    padding: clamp(1.25rem, 2.5vw, 1.75rem);
    box-shadow: var(--shadow);
    position: sticky;
    top: calc(var(--header-h) + 1.25rem);
  }
  @media (max-width: 960px) { .ksum { position: static; } }
  .ksum .kh { margin-bottom: 1rem; }
  .ksum-lines { display: grid; gap: .75rem; margin-bottom: 1.25rem; max-height: 340px; overflow-y: auto; }
  .ksum-lines li {
    display: flex;
    align-items: center;
    gap: .875rem;
    font-size: var(--t-sm);
  }
  .ksum-img { position: relative; flex: none; width: 56px; height: 56px; border-radius: var(--r-sm); background: var(--paper-2); }
  .ksum-img img { width: 100%; height: 100%; object-fit: contain; padding: 6px; mix-blend-mode: multiply; }
  .ksum-q {
    position: absolute;
    top: -6px;
    right: -6px;
    min-width: 20px;
    height: 20px;
    padding: 0 5px;
    display: grid;
    place-items: center;
    border-radius: var(--r-full);
    background: var(--ink);
    color: #fff;
    font-size: var(--t-3xs);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .ksum-n { flex: 1; min-width: 0; font-weight: 600; line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .ksum-p { flex: none; font-weight: 700; font-variant-numeric: tabular-nums; }

  .ktotals { display: grid; padding-top: 1rem; border-top: 1px solid var(--line-2); }
  .ktotals > div {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 1rem;
    padding: .4375rem 0;
    font-size: var(--t-sm);
  }
  .ktotals dt { color: var(--ink-3); }
  .ktotals dd { margin: 0; font-size: var(--t-sm); font-weight: 600; font-variant-numeric: tabular-nums; }
  .ktot-save dd { color: var(--lemon-700); }
  .ktot-grand { border-top: 1px solid var(--line); margin-top: .5rem; padding-top: 1rem !important; }
  .ktot-grand dt { font-weight: 700; color: var(--ink); font-size: var(--t-base); }
  .ktot-grand dd {
    font-family: var(--font-display);
    font-size: 1.75rem;
    font-weight: 700;
    letter-spacing: -.03em;
    color: var(--ink);
  }

  .kaccept {
    margin-block: 1.25rem .75rem;
    padding: 1rem;
    border-radius: var(--r-md);
    background: var(--paper-2);
  }
  .kaccept-k {
    font-size: var(--t-3xs);
    font-weight: 700;
    letter-spacing: .14em;
    text-transform: uppercase;
    color: var(--ink-3);
    margin-bottom: .5rem;
  }
  .kaccept-list { display: flex; flex-wrap: wrap; gap: .375rem; }
  .kaccept-list li {
    padding: .25rem .75rem;
    border-radius: var(--r-full);
    background: var(--paper);
    font-size: var(--t-2xs);
    font-weight: 600;
    color: var(--ink-2);
  }

  /* ------------------------------------------------ minimum order value */
  .kminbox { background: var(--lemon-50); box-shadow: inset 0 0 0 1px var(--lemon-100); }
  .kmin-h { color: var(--lemon-900); }
  .kmin-lead { color: var(--lemon-900); font-weight: 700; margin-bottom: .75rem; }
  .kmin-calc { display: grid; max-width: 340px; }
  .kmin-calc > div { display: flex; justify-content: space-between; gap: 1rem; padding: .3125rem 0; border-bottom: 1px solid var(--lemon-100); }
  .kmin-calc dt { color: var(--ink-2); }
  .kmin-calc dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; }
  .kmin-gap { border-bottom: 0 !important; }
  .kmin-gap dt, .kmin-gap dd { color: var(--lemon-900); font-weight: 700; }
  .kmin-cta { margin-top: 1rem; }
  .kplace:disabled { opacity: .5; cursor: not-allowed; }
  .kpay-off {
    display: inline-flex;
    width: fit-content;
    align-self: start;
    margin-top: .375rem;
    padding: .1875rem .625rem;
    border-radius: var(--r-full);
    background: var(--ember-900);
    color: #fff;
    font-size: var(--t-2xs);
    font-weight: 700;
    white-space: nowrap;
  }
  .kaccept-perks {
    margin-top: .75rem;
    font-size: var(--t-xs);
    font-weight: 700;
    color: var(--ember-700);
    line-height: 1.5;
  }
</style>
