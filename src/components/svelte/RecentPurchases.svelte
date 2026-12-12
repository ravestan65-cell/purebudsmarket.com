<script>
  /**
   * Recent-order notifications — the bottom-left social-proof toast.
   *
   * ⚠️ THE FEED IS GENERATED, NOT REAL.
   *
   * `items` is a sample of the live catalogue picked at build time; the city and
   * the "x min ago" figure are invented in the browser. Nothing here is wired to
   * an order table, so every notification is a plausible fiction.
   *
   * Presenting invented purchase activity to shoppers is prohibited in most of
   * the markets this storefront serves — it is explicitly listed as an unfair
   * practice under the FTC Act and the FTC's Endorsement Guides
   * (as amended by the Omnibus Directive) and is actionable under the FTC Act in
   * the US. Before this store takes an order, `items` must be fed from real
   * fulfilled orders. See the demo-only table in README.md.
   *
   * To wire it up: replace the `items` prop in Base.astro with a fetch of your
   * own recent-orders endpoint returning the same shape
   * ({ s: slug, n: name, i: image, p: priceEur, c: city, m: minutesAgo }).
   * Everything below already handles an empty or short feed.
   *
   * Behaviour notes:
   *  - Nothing renders until the first item is due, so there is no empty box.
   *  - Paused while the tab is hidden and while the age gate holds the page,
   *    so a returning visitor is not hit by a burst of queued toasts.
   *  - Dismissal is remembered for the session, so it never nags.
   *  - `prefers-reduced-motion` swaps the slide for a plain fade.
   */
  import { onMount } from 'svelte';
  import { price, href } from '../../lib/format.js';

  let {
    region,
    dict,
    items = [],
    /*
     * Cadence. The first toast waits just long enough to stay out of the page
     * load, then a new one lands roughly every 12 seconds: fast enough to read
     * as a busy shop, slow enough that the quiet gap is longer than the toast
     * itself — which is what keeps it feeling ambient instead of nagging.
     */
    /** ms before the first toast. */
    firstDelay = 4000,
    /** ms each toast stays up. */
    showFor = 5500,
    /** ms of quiet between toasts. */
    gap = 6500,
  } = $props();

  const KEY = 'eld.social.dismissed';

  const t = (k, vars) => {
    let s = dict[k] ?? k;
    if (vars) for (const [key, val] of Object.entries(vars)) s = s.replaceAll(`{${key}}`, val);
    return s;
  };

  let queue = $state([]);
  let index = $state(0);
  let visible = $state(false);
  let dismissed = $state(false);
  let mounted = $state(false);

  const current = $derived(queue[index] ?? null);

  /** Fisher–Yates, so the order differs on every page load. */
  function shuffle(list) {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function ago(minutes) {
    if (minutes < 60) return t('social.minsAgo', { n: minutes });
    return t('social.hoursAgo', { n: Math.round(minutes / 60) });
  }

  function dismiss() {
    dismissed = true;
    visible = false;
    try { sessionStorage.setItem(KEY, '1'); } catch { /* private mode */ }
  }

  onMount(() => {
    try { if (sessionStorage.getItem(KEY) === '1') return; } catch { /* ignore */ }
    if (!items.length) return;

    // Minutes are assigned here rather than at build time so the feed reads as
    // live, and sorted ascending so successive toasts walk back through the day
    // instead of jumping around.
    queue = shuffle(items)
      .map((item) => ({ ...item, m: item.m ?? 3 + Math.floor(Math.random() * 175) }))
      .sort((a, b) => a.m - b.m);

    mounted = true;

    let timer;
    let stopped = false;

    /** The age gate locks the page; don't queue up behind it. */
    const blocked = () =>
      document.hidden || document.body.classList.contains('is-locked');

    const step = (delay, fn) => {
      timer = setTimeout(() => {
        if (stopped) return;
        if (blocked()) { step(1500, fn); return; }
        fn();
      }, delay);
    };

    const show = () => {
      visible = true;
      step(showFor, hide);
    };

    const hide = () => {
      visible = false;
      index = (index + 1) % queue.length;
      step(gap, show);
    };

    step(firstDelay, show);

    return () => { stopped = true; clearTimeout(timer); };
  });

  function fallback(e) {
    const el = e.currentTarget;
    if (el.dataset.fb) return;
    el.dataset.fb = '1';
    el.src = '/images/placeholder.svg';
  }
</script>

{#if mounted && !dismissed && current}
  <!--
    aria-live="polite" not "assertive": this is ambient merchandising, and it
    must never interrupt someone mid-task. role="status" keeps it out of the
    tab order entirely.
  -->
  <aside
    class="sp"
    class:sp-on={visible}
    role="status"
    aria-live="polite"
    aria-atomic="true"
  >
    <a class="sp-card" href={href(region, `product/${current.s}`)} title={t('social.viewProduct')}>
      <span class="sp-media">
        <img src={current.i} alt="" width="96" height="96" loading="lazy"
             decoding="async" onerror={fallback} />
      </span>

      <span class="sp-body">
        <span class="sp-head">
          <span class="sp-dot" aria-hidden="true"></span>
          {t('social.justBought', { city: current.c })}
        </span>
        <span class="sp-name">{current.n}</span>
        <span class="sp-foot">
          <span class="sp-price">{price(current.p, region)}</span>
          <span class="sp-sep" aria-hidden="true"></span>
          <span class="sp-time">{ago(current.m)}</span>
        </span>
      </span>
    </a>

    <button class="sp-x" onclick={dismiss} aria-label={t('social.dismiss')} title={t('social.dismiss')}>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
           stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
        <path d="M6 6l12 12M18 6 6 18"/>
      </svg>
    </button>
  </aside>
{/if}

<style>
  /*
   * Sits below the header (80) and every drawer (90+), so it can never cover
   * navigation or a cart. Bottom-LEFT on purpose so it never fights the cart or nav.
   */
  .sp {
    position: fixed;
    left: clamp(.75rem, 2vw, 1.5rem);
    bottom: clamp(.75rem, 2vw, 1.5rem);
    z-index: 70;
    width: min(320px, calc(100vw - 1.5rem));

    /* Hidden state. `visibility` rather than `display` so the transition runs,
       and pointer-events off so an invisible card never eats a click. */
    opacity: 0;
    visibility: hidden;
    transform: translateY(10px);
    pointer-events: none;
    transition:
      opacity .25s var(--ease, ease),
      transform .3s var(--ease-out),
      visibility .3s;
  }
  .sp-on {
    opacity: 1;
    visibility: visible;
    transform: none;
    pointer-events: auto;
  }

  .sp-card {
    display: flex;
    align-items: center;
    gap: .625rem;
    /* right padding leaves room for the dismiss button */
    padding: .4375rem 2.5rem .4375rem .4375rem;
    border-radius: var(--r-full);
    background: rgba(255, 255, 255, .96);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    color: var(--ink);
    box-shadow: var(--shadow-lg), 0 0 0 1px var(--line-2);
    transition: box-shadow var(--fast) var(--ease), transform var(--fast) var(--ease);
  }
  .sp-card:hover { color: var(--ink); transform: translateY(-2px); box-shadow: var(--shadow-xl), 0 0 0 1px var(--line); }

  .sp-media {
    flex: none;
    width: 52px;
    height: 52px;
    overflow: hidden;
    border-radius: 50%;
    background: var(--paper-2);
  }
  /* Supplier shots are product-on-white; contain + multiply matches the cards. */
  .sp-media img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    padding: 7px;
    mix-blend-mode: multiply;
  }

  .sp-body { display: grid; gap: .0625rem; min-width: 0; }

  .sp-head {
    display: flex;
    align-items: center;
    gap: .375rem;
    font-size: var(--t-3xs);
    font-weight: 700;
    letter-spacing: .02em;
    color: var(--ember-700);
  }
  /* A quiet pulse is the only motion — it says "live" without demanding focus. */
  .sp-dot {
    width: 6px;
    height: 6px;
    flex: none;
    border-radius: 50%;
    background: var(--ember-500);
    animation: spPulse 2.4s ease-in-out infinite;
  }
  @keyframes spPulse {
    0%, 100% { box-shadow: 0 0 0 0 rgba(58, 106, 78, .45); }
    50% { box-shadow: 0 0 0 4px rgba(58, 106, 78, 0); }
  }

  .sp-name {
    font-size: var(--t-sm);
    font-weight: 700;
    letter-spacing: -.01em;
    line-height: 1.3;
    /* two lines maximum, so a 90-character supplier title cannot balloon the
       card off the bottom of a phone screen */
    display: -webkit-box;
    -webkit-line-clamp: 1;
    line-clamp: 1;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .sp-foot {
    display: flex;
    align-items: center;
    gap: .4375rem;
    margin-top: .125rem;
    font-size: var(--t-xs);
  }
  .sp-price { font-family: var(--font-display); font-weight: 700; color: var(--ink); font-variant-numeric: tabular-nums; }
  .sp-sep { width: 3px; height: 3px; border-radius: 50%; background: var(--ink-4); flex: none; }
  .sp-time { font-size: var(--t-2xs); color: var(--ink-3); }

  .sp-x {
    position: absolute;
    top: 50%;
    right: 8px;
    transform: translateY(-50%);
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: var(--r-btn);
    color: var(--ink-4);
    transition: color var(--fast) var(--ease), background var(--fast) var(--ease);
  }
  .sp-x:hover { color: var(--ink); background: var(--paper-2); }

  /* ---- mobile ---- */
  @media (max-width: 560px) {
    .sp {
      left: .625rem;
      right: .625rem;
      bottom: .625rem;
      width: auto;
    }
    .sp-card { padding: .375rem 2.5rem .375rem .375rem; gap: .5rem; }
    .sp-media { width: 44px; height: 44px; }
    .sp-name { -webkit-line-clamp: 1; line-clamp: 1; }
    /* a comfortable thumb target on a phone, without growing the card */
    .sp-x { right: 4px; width: 34px; height: 34px; }
  }

  /* Very short viewports (landscape phones) — don't cover the page. */
  @media (max-height: 420px) {
    .sp { display: none; }
  }

  @media (prefers-reduced-motion: reduce) {
    .sp { transform: none; transition: opacity .2s linear, visibility .2s; }
    .sp-dot { animation: none; }
  }
</style>
