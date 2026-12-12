<script>
  /**
   * Instant search overlay.
   *
   * The index is a static JSON file generated per region at build time and only
   * fetched the first time the overlay opens, so it costs nothing on page load.
   * Scoring is a simple weighted prefix/substring match — fast enough for a few
   * thousand entries and completely offline.
   */
  import { price, href } from '../../lib/format.js';

  let { region, dict, popular = [] } = $props();

  const t = (k, vars) => {
    let s = dict[k] ?? k;
    if (vars) for (const [key, val] of Object.entries(vars)) s = s.replaceAll(`{${key}}`, val);
    return s;
  };

  let open = $state(false);
  let q = $state('');
  let index = $state(null);
  let loading = $state(false);
  let cursor = $state(-1);
  let inputEl = $state(null);

  async function load() {
    if (index || loading) return;
    loading = true;
    try {
      const res = await fetch(`${region.prefix}/search-index.json`);
      index = await res.json();
    } catch {
      index = { products: [], articles: [], pages: [] };
    }
    loading = false;
  }

  function show() {
    open = true;
    load();
    queueMicrotask(() => inputEl?.focus());
  }

  function hide() {
    open = false;
    cursor = -1;
  }

  /*
   * The header uses backdrop-filter, which makes it the containing block for
   * fixed children — without this the scrim and panel would be sized to the
   * masthead bar. Rendering them on <body> keeps them full-viewport.
   */
  function portal(node) {
    document.body.appendChild(node);
    return { destroy: () => node.remove() };
  }

  function norm(s) {
    return String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
  }

  function score(hay, needles) {
    const h = norm(hay);
    let total = 0;
    for (const n of needles) {
      const at = h.indexOf(n);
      if (at === -1) return 0;
      total += at === 0 ? 12 : h[at - 1] === ' ' ? 8 : 3;
    }
    return total;
  }

  const needles = $derived(norm(q).split(/\s+/).filter((w) => w.length > 1));

  const results = $derived.by(() => {
    if (!index || !needles.length) return { products: [], articles: [], pages: [], total: 0 };

    const products = index.products
      .map((p) => ({ p, s: score(`${p.n} ${p.b} ${p.c} ${p.st}`, needles) * (p.f ? 1.15 : 1) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 8)
      .map((x) => x.p);

    const articles = index.articles
      .map((a) => ({ a, s: score(`${a.n} ${a.e}`, needles) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 3)
      .map((x) => x.a);

    const pages = index.pages
      .map((p) => ({ p, s: score(p.n, needles) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 4)
      .map((x) => x.p);

    return { products, articles, pages, total: products.length + articles.length + pages.length };
  });

  const flat = $derived([
    ...results.products.map((p) => href(region, `product/${p.s}`)),
    ...results.articles.map((a) => href(region, `blog/${a.s}`)),
    ...results.pages.map((p) => href(region, p.s)),
  ]);

  function onKey(e) {
    if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      open ? hide() : show();
      return;
    }
    if (e.key === '/' && !open && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) {
      e.preventDefault();
      show();
      return;
    }
    if (!open) return;
    if (e.key === 'Escape') { hide(); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); cursor = Math.min(cursor + 1, flat.length - 1); }
    if (e.key === 'ArrowUp') { e.preventDefault(); cursor = Math.max(cursor - 1, -1); }
    if (e.key === 'Enter') {
      if (cursor >= 0 && flat[cursor]) { window.location.href = flat[cursor]; }
      else if (q.trim()) { window.location.href = `${href(region, 'search')}?q=${encodeURIComponent(q)}`; }
    }
  }

  $effect(() => {
    if (typeof document === 'undefined') return;
    document.body.classList.toggle('is-locked', open);
  });
</script>

<svelte:window on:keydown={onKey} />

<!-- the header's search affordance -->
<button class="strigger" onclick={show} aria-label={t('nav.search')}>
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
       stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
    <circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>
  </svg>
  <span class="strigger-text">{t('common.searchPlaceholder')}</span>
  <kbd class="strigger-kbd">/</kbd>
</button>

{#if open}
  <div class="sscrim" use:portal onclick={hide} role="presentation"></div>
  <div class="spanel" use:portal role="dialog" aria-modal="true" aria-label={t('search.title')}>
    <div class="sbar">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
           stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>
      </svg>
      <input
        bind:this={inputEl}
        bind:value={q}
        class="sinput"
        type="search"
        placeholder={t('common.searchLong')}
        autocomplete="off"
        spellcheck="false"
        aria-label={t('search.title')}
      />
      <button class="sclose" onclick={hide} aria-label={t('common.close')}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>
      </button>
    </div>

    <div class="sbody">
      {#if !needles.length}
        <p class="slabel">{t('search.popular')}</p>
        <div class="schips">
          {#each popular as term}
            <button class="pill" onclick={() => { q = term; }}>{term}</button>
          {/each}
        </div>
        <p class="shint tiny muted">{t('search.typeToSearch')}</p>
      {:else if loading}
        <p class="shint">{t('common.loading')}</p>
      {:else if results.total === 0}
        <p class="snone">{t('search.none', { q })}</p>
        <p class="tiny muted">{t('search.noneHelp')}</p>
      {:else}
        {#if results.products.length}
          <p class="slabel">{t('search.inProducts')}</p>
          <ul class="slist">
            {#each results.products as p, i}
              <li>
                <a class="srow" class:on={cursor === i} href={href(region, `product/${p.s}`)}>
                  <img src={p.i} alt="" width="44" height="44" loading="lazy"
                       onerror={(e) => { e.currentTarget.src = '/images/placeholder.svg'; }} />
                  <span class="srow-main">
                    <span class="srow-brand">{p.b}</span>
                    <span class="srow-name">{p.n}</span>
                  </span>
                  <span class="srow-price">{price(p.p, region)}</span>
                </a>
              </li>
            {/each}
          </ul>
        {/if}

        {#if results.articles.length}
          <p class="slabel">{t('search.inArticles')}</p>
          <ul class="slist">
            {#each results.articles as a, i}
              <li>
                <a class="srow srow-text" class:on={cursor === results.products.length + i}
                   href={href(region, `blog/${a.s}`)}>
                  <span class="srow-main">
                    <span class="srow-name">{a.n}</span>
                    <span class="srow-brand">{a.e}</span>
                  </span>
                </a>
              </li>
            {/each}
          </ul>
        {/if}

        {#if results.pages.length}
          <p class="slabel">{t('search.inPages')}</p>
          <ul class="slist">
            {#each results.pages as p, i}
              <li>
                <a class="srow srow-text"
                   class:on={cursor === results.products.length + results.articles.length + i}
                   href={href(region, p.s)}>
                  <span class="srow-name">{p.n}</span>
                </a>
              </li>
            {/each}
          </ul>
        {/if}

        <a class="sall" href={`${href(region, 'search')}?q=${encodeURIComponent(q)}`}>
          {t('search.viewAllResults', { n: results.total })}
        </a>
      {/if}
    </div>
  </div>
{/if}

<style>
  /* header affordance: a full-width, input-look button. The header sizes it. */
  .strigger {
    display: flex;
    align-items: center;
    gap: .625rem;
    width: 100%;
    height: 44px;
    padding: 0 .5rem 0 1rem;
    border-radius: var(--r-full);
    background: var(--paper);
    box-shadow: inset 0 0 0 1px var(--line-2), var(--shadow-xs);
    color: var(--ink-2);
    font-size: var(--t-sm);
    text-align: left;
    transition: box-shadow var(--fast) var(--ease);
  }
  .strigger:hover { box-shadow: inset 0 0 0 1px var(--ink-4), var(--shadow-sm); }
  .strigger svg { flex: none; }
  .strigger-text { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ink-3); }
  .strigger-kbd {
    flex: none;
    display: grid;
    place-items: center;
    height: 26px;
    min-width: 26px;
    padding: 0 .375rem;
    border-radius: var(--r-full);
    font-family: var(--font-sans);
    font-size: var(--t-3xs);
    font-weight: 700;
    line-height: 1;
    color: var(--ink-3);
    background: var(--paper-2);
  }

  .sscrim {
    position: fixed;
    inset: 0;
    background: rgba(10, 15, 5, .42);
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
    z-index: 150;
    animation: sf .2s ease;
  }
  @keyframes sf { from { opacity: 0 } }

  /* floating rounded panel, centred near the top of the viewport */
  .spanel {
    position: fixed;
    top: clamp(.75rem, 6vh, 4rem);
    left: 50%;
    width: min(760px, calc(100% - 1.5rem));
    max-height: min(80vh, 720px);
    transform: translateX(-50%);
    background: var(--paper);
    color: var(--ink);
    border-radius: var(--r-xl);
    z-index: 151;
    display: flex;
    flex-direction: column;
    box-shadow: var(--shadow-xl);
    overflow: hidden;
    animation: sp .28s var(--ease-out);
  }
  @keyframes sp { from { transform: translate(-50%, -10px) scale(.98); opacity: 0 } }

  .sbar, .sbody { width: 100%; padding-inline: clamp(1rem, 3vw, 1.5rem); }
  .sbar {
    display: flex;
    align-items: center;
    gap: .75rem;
    padding-block: 1rem;
    border-bottom: 1px solid var(--line-2);
    color: var(--ink-3);
  }
  .sbar > svg { flex: none; color: var(--ember-700); }
  .sinput {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: none;
    padding: .375rem 0;
    font-family: var(--font-display);
    font-size: clamp(1.125rem, 2.4vw, 1.375rem);
    font-weight: 700;
    letter-spacing: -.02em;
    background: transparent;
    color: var(--ink);
  }
  .sinput::placeholder { color: var(--ink-4); font-weight: 600; }
  .sinput::-webkit-search-cancel-button { display: none; }
  .sclose {
    flex: none;
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: var(--r-btn);
    background: var(--paper-2);
    color: var(--ink-2);
    transition: background var(--fast) var(--ease), color var(--fast) var(--ease);
  }
  .sclose:hover { color: #fff; background: var(--ember-900); }

  .sbody { overflow-y: auto; padding-block: .5rem 1.25rem; }

  .slabel {
    font-size: var(--t-3xs);
    font-weight: 700;
    letter-spacing: .16em;
    text-transform: uppercase;
    color: var(--ink-3);
    padding: 1rem 0 .5rem;
  }
  .schips { display: flex; flex-wrap: wrap; gap: .375rem; }
  .schips :global(.pill) { background: var(--paper-2); border-color: transparent; font-weight: 600; color: var(--ink); }
  .schips :global(.pill:hover) { background: var(--ember-900); color: #fff; border-color: transparent; }
  .shint, .snone { padding: .875rem 0 .25rem; font-size: var(--t-sm); }
  .snone { font-weight: 700; }
  .sbody .tiny { font-size: var(--t-xs); }

  /* result rows: rounded hover cards */
  .slist { display: grid; gap: .125rem; }
  .srow {
    display: flex;
    align-items: center;
    gap: .875rem;
    padding: .5rem .625rem;
    margin-inline: -.625rem;
    border-radius: var(--r-md);
    transition: background var(--fast) var(--ease);
  }
  .srow:hover, .srow.on { background: var(--paper-2); color: var(--ink); }
  .srow img {
    width: 52px;
    height: 52px;
    object-fit: contain;
    padding: 5px;
    mix-blend-mode: multiply;
    flex: none;
    border-radius: var(--r-sm);
    background: var(--paper-2);
  }
  .srow:hover img, .srow.on img { background: var(--paper-3); }
  .srow-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .srow-brand {
    font-size: var(--t-3xs);
    font-weight: 700;
    letter-spacing: .12em;
    text-transform: uppercase;
    color: var(--ink-3);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .srow-name {
    font-size: var(--t-sm);
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .srow-price {
    flex: none;
    font-family: var(--font-display);
    font-size: var(--t-md);
    font-weight: 700;
    letter-spacing: -.02em;
    font-variant-numeric: tabular-nums;
  }
  .srow-text { padding-block: .625rem; }

  .sall {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 48px;
    margin-top: 1rem;
    border-radius: var(--r-full);
    background: var(--ember-900);
    font-size: var(--t-sm);
    font-weight: 700;
    color: #fff;
    transition: background var(--fast) var(--ease);
  }
  .sall:hover { background: var(--ember-700); color: #fff; }

  @media (max-width: 600px) {
    .spanel { top: 0; width: 100%; max-height: 100vh; border-radius: 0 0 var(--r-xl) var(--r-xl); }
  }
</style>
