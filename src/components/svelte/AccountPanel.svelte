<script>
  /**
   * Account area — tabbed shell with a demo sign-in.
   *
   * There is no real authentication here: the "session" is a flag in
   * sessionStorage so the client can walk through the logged-in views. Replace
   * `signIn()` and the order list with calls to your commerce backend.
   *
   * ⚠️ DELIBERATELY NOT WIRED TO THE FORMS ENDPOINT, unlike every other form on the
   * site. This one collects a password, and a password must never be posted to
   * a form-to-email inbox — it would arrive in plain text and sit in a mailbox
   * forever. Sign-in belongs to an auth provider; src/lib/forms.ts rejects any
   * payload carrying a credential-shaped field name for the same reason.
   */
  import { onMount } from 'svelte';
  import { local, href } from '../../lib/format.js';

  let { region, dict } = $props();

  const t = (k, vars) => {
    let s = dict[k] ?? k;
    if (vars) for (const [key, val] of Object.entries(vars)) s = s.replaceAll(`{${key}}`, val);
    return s;
  };

  let signedIn = $state(false);
  let mode = $state('in');   // in | up
  let tab = $state('orders');
  let email = $state('');
  let password = $state('');
  let busy = $state(false);

  onMount(() => {
    try {
      signedIn = sessionStorage.getItem('eld.demoSession') === '1';
      email = sessionStorage.getItem('eld.demoEmail') ?? '';
    } catch { /* ignore */ }
  });

  async function signIn(e) {
    e.preventDefault();
    busy = true;
    await new Promise((r) => setTimeout(r, 450));
    try {
      sessionStorage.setItem('eld.demoSession', '1');
      sessionStorage.setItem('eld.demoEmail', email);
    } catch { /* ignore */ }
    signedIn = true;
    busy = false;
  }

  function signOut() {
    try {
      sessionStorage.removeItem('eld.demoSession');
    } catch { /* ignore */ }
    signedIn = false;
  }

  // demo order history
  const orders = [
    { n: 'ELD-482911', date: '2026-07-02', status: 'delivered', items: 3, total: 128.4 },
    { n: 'ELD-471004', date: '2026-05-19', status: 'delivered', items: 1, total: 42.9 },
    { n: 'ELD-465220', date: '2026-04-08', status: 'shipped', items: 5, total: 214.75 },
  ];

  const TABS = $derived([
    ['orders', t('account.orders')],
    ['addresses', t('account.addresses')],
    ['details', t('account.details')],
    ['rewards', t('account.rewards')],
  ]);

  function statusLabel(s) {
    return s === 'delivered' ? t('account.delivered')
      : s === 'shipped' ? t('account.shipped')
      : t('account.processingOrder');
  }
</script>

<p class="notice ademo">{t('account.demoNote')}</p>

{#if !signedIn}
  <div class="aauth">
    <div class="aauth-tabs">
      <button class:on={mode === 'in'} onclick={() => (mode = 'in')}>{t('account.signIn')}</button>
      <button class:on={mode === 'up'} onclick={() => (mode = 'up')}>{t('account.signUp')}</button>
    </div>

    <form class="aauth-form" onsubmit={signIn}>
      <div class="field">
        <label class="label" for="a-email">{t('common.email')}</label>
        <input id="a-email" class="input" type="email" bind:value={email} autocomplete="email" required />
      </div>
      <div class="field">
        <label class="label" for="a-pass">{t('account.password')}</label>
        <input id="a-pass" class="input" type="password" bind:value={password}
               autocomplete={mode === 'in' ? 'current-password' : 'new-password'} required />
      </div>
      {#if mode === 'up'}
        <div class="field">
          <label class="label" for="a-pass2">{t('account.confirmPassword')}</label>
          <input id="a-pass2" class="input" type="password" autocomplete="new-password" />
        </div>
        <label class="check aconsent">
          <input type="checkbox" required />
          <span>{t('checkout.ageConfirmBody', { age: region.minAge })}</span>
        </label>
      {/if}

      <button class="btn btn-lg btn-block" type="submit" disabled={busy}>
        {busy ? t('common.loading') : mode === 'in' ? t('account.signIn') : t('account.signUp')}
      </button>

      {#if mode === 'in'}
        <p class="tiny tc aalt"><a href="#forgot">{t('account.forgot')}</a></p>
      {/if}
    </form>
  </div>
{:else}
  <div class="alayout">
    <nav class="aside" aria-label={t('account.title')}>
      <p class="aside-user">
        <strong>{email || 'demo@purebudsmarket.com'}</strong>
        <span class="tiny muted aside-region">
        </span>
      </p>
      <ul>
        {#each TABS as [id, label]}
          <li>
            <button class="aside-btn" class:on={tab === id} onclick={() => (tab = id)}>{label}</button>
          </li>
        {/each}
        <li><a class="aside-btn" href={href(region, 'wishlist')}>{t('account.wishlistTab')}</a></li>
      </ul>
      <button class="aside-out" onclick={signOut}>{t('account.signOut')}</button>
    </nav>

    <div class="amain">
      {#if tab === 'orders'}
        <h2 class="h4 ah">{t('account.orderHistory')}</h2>
        <div class="table-wrap">
          <table class="data">
            <thead>
              <tr>
                <th>{t('confirm.orderNumber')}</th>
                <th>{t('confirm.orderDate')}</th>
                <th>{t('common.products')}</th>
                <th>{t('account.status')}</th>
                <th class="tr">{t('common.total')}</th>
              </tr>
            </thead>
            <tbody>
              {#each orders as o}
                <tr>
                  <td class="mono">{o.n}</td>
                  <td>{new Date(o.date).toLocaleDateString(region.locale)}</td>
                  <td>{o.items}</td>
                  <td><span class="astatus astatus-{o.status}">{statusLabel(o.status)}</span></td>
                  <td class="tr"><strong>{local(o.total * region.rate, region)}</strong></td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {:else if tab === 'addresses'}
        <h2 class="h4 ah">{t('account.addresses')}</h2>
        <div class="acards">
          <div class="acard">
            <p class="acard-t">{t('checkout.delivery')}</p>
            <p class="acard-b">Demo Customer<br />[STREET AND NUMBER]<br />[CITY], [STATE] [ZIP]</p>
          </div>
          <div class="acard">
            <p class="acard-t">{t('checkout.billing')}</p>
            <p class="acard-b">{t('checkout.sameAddress')}</p>
          </div>
        </div>
      {:else if tab === 'details'}
        <h2 class="h4 ah">{t('account.details')}</h2>
        <div class="field-row">
          <div class="field">
            <label class="label" for="d-fn">{t('common.firstName')}</label>
            <input id="d-fn" class="input" value="Demo" />
          </div>
          <div class="field">
            <label class="label" for="d-ln">{t('common.lastName')}</label>
            <input id="d-ln" class="input" value="Customer" />
          </div>
        </div>
        <div class="field">
          <label class="label" for="d-em">{t('common.email')}</label>
          <input id="d-em" class="input" type="email" value={email} />
        </div>
        <button class="btn">{t('common.submit')}</button>
      {:else}
        <h2 class="h4 ah">{t('account.rewards')}</h2>
        <div class="arewards">
          <p class="arew-n">1,240</p>
          <p class="muted small">points · 10 points per {local(1 * region.rate, region)} spent</p>
          <div class="arew-bar"><i style="width:62%"></i></div>
          <p class="tiny muted">760 points to the next tier</p>
        </div>
      {/if}
    </div>
  </div>
{/if}

<style>
  .ademo { margin-bottom: 1.25rem; }

  .aauth { max-width: 440px; margin-inline: auto; padding: clamp(1.25rem, 4vw, 2rem); border-radius: var(--r-2xl); background: var(--paper); box-shadow: var(--shadow); }
  /* segmented pill switch */
  .aauth-tabs { display: flex; gap: .25rem; padding: .3125rem; border-radius: var(--r-full); background: var(--paper-2); }
  .aauth-tabs button {
    flex: 1;
    padding: .625rem;
    border-radius: var(--r-full);
    font-size: var(--t-sm);
    font-weight: 700;
    color: var(--ink-3);
    transition: background var(--fast) var(--ease), color var(--fast) var(--ease);
  }
  .aauth-tabs button:hover { color: var(--ink); }
  .aauth-tabs button.on { color: #fff; background: var(--ember-900); }
  .aauth-form { padding-top: 1.5rem; }
  .aauth-form .btn { margin-top: 1.25rem; }
  .aconsent { margin-top: 1rem; }
  .aalt { margin-top: 1rem; }
  .aalt a { color: var(--ink); font-weight: 600; border-bottom: 1px solid var(--line); }
  .aalt a:hover { color: var(--ember-700); border-color: var(--ember-700); }

  .alayout { display: grid; grid-template-columns: 260px minmax(0, 1fr); gap: clamp(1rem, 2.5vw, 1.75rem); align-items: start; }
  @media (max-width: 780px) { .alayout { grid-template-columns: 1fr; } }

  .aside { padding: .75rem; border-radius: var(--r-xl); background: var(--paper); }
  .aside-user { display: grid; gap: .125rem; padding: .75rem .875rem 1rem; margin-bottom: .5rem; border-bottom: 1px solid var(--line-2); }
  .aside-user strong { font-size: var(--t-sm); font-weight: 700; overflow: hidden; text-overflow: ellipsis; }
  .aside-region { display: flex; align-items: center; gap: .3125rem; }
  .aside ul { display: grid; gap: .125rem; }
  .aside-btn {
    display: block;
    width: 100%;
    text-align: left;
    padding: .625rem .875rem;
    border-radius: var(--r-full);
    font-size: var(--t-sm);
    font-weight: 500;
    color: var(--ink-2);
    transition: background var(--fast) var(--ease), color var(--fast) var(--ease);
  }
  .aside-btn:hover { background: var(--paper-2); color: var(--ink); }
  .aside-btn.on { background: var(--ember-900); color: #fff; font-weight: 700; }
  .aside-out {
    display: block;
    width: 100%;
    text-align: left;
    margin-top: .5rem;
    padding: .625rem .875rem;
    border-radius: var(--r-full);
    font-size: var(--t-xs);
    font-weight: 600;
    color: var(--ink-3);
  }
  .aside-out:hover { color: var(--danger); background: var(--danger-bg); }

  .amain { border-radius: var(--r-xl); background: var(--paper); padding: clamp(1.25rem, 3vw, 2rem); }
  .ah { margin-bottom: 1.25rem; font-size: 1.375rem; letter-spacing: -.03em; }
  .amain .btn { margin-top: 1rem; }

  .astatus {
    display: inline-block;
    padding: .1875rem .625rem;
    border-radius: var(--r-full);
    font-size: var(--t-3xs);
    font-weight: 700;
    letter-spacing: .02em;
  }
  .astatus-delivered { background: var(--ember-50); color: var(--ember-800); }
  .astatus-shipped { background: var(--lemon-50); color: var(--lemon-800); }

  .acards { display: grid; grid-template-columns: 1fr 1fr; gap: .75rem; }
  @media (max-width: 560px) { .acards { grid-template-columns: 1fr; } }
  .acard { border-radius: var(--r-lg); background: var(--paper-2); padding: 1.125rem 1.25rem; }
  .acard-t { font-size: var(--t-3xs); font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: var(--ink-3); margin-bottom: .5rem; }
  .acard-b { font-size: var(--t-sm); line-height: 1.6; color: var(--ink-2); }

  .arewards { text-align: center; padding: 1.5rem 1rem; border-radius: var(--r-lg); background: var(--ember-50); }
  .arew-n { font-family: var(--font-display); font-size: 3rem; font-weight: 800; letter-spacing: -.045em; color: var(--ember-900); font-variant-numeric: tabular-nums; }
  .arew-bar { height: 8px; border-radius: var(--r-full); overflow: hidden; background: var(--ember-100); margin: 1rem auto .625rem; max-width: 340px; }
  .arew-bar i { display: block; height: 100%; border-radius: var(--r-full); background: var(--ember-600); }
</style>
