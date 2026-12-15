<script>
  /**
   * Results column: toolbar + active-filter chips + the filtered product grid.
   *
   * Progressive by design. Astro server-renders the unfiltered first page into
   * `#eld-ssr-grid` for SEO and no-JS visitors; this island takes the grid over
   * as soon as the catalogue JSON has loaded (so pagination and filters are
   * always available), at which point it hides the server-rendered markup.
   */
  import { onMount } from 'svelte';
  import {
    filters, sort, view, page, perPage, results, activeCount, loading,
    engaged, reset, toggle, patch, rows, ensureRows,
  } from '../../lib/shopFilters.js';
  import PCard from './PCard.svelte';

  let { region, dict, labels, total } = $props();

  const t = (k, vars) => {
    let s = dict[k] ?? k;
    if (vars) for (const [key, val] of Object.entries(vars)) s = s.replaceAll(`{${key}}`, val);
    return s;
  };

  const SORTS = [
    ['featured', 'shop.sortFeatured'],
    ['newest', 'shop.sortNewest'],
    ['price-asc', 'shop.sortPriceAsc'],
    ['price-desc', 'shop.sortPriceDesc'],
    ['rating', 'shop.sortRating'],
    ['potency', 'shop.sortPotency'],
    ['name', 'shop.sortName'],
  ];

  const list = $derived($results ?? []);
  const totalPages = $derived(Math.max(1, Math.ceil(list.length / perPage)));
  const shown = $derived(list.slice(($page - 1) * perPage, $page * perPage));
  const takeover = $derived($results !== null);

  // hand the grid over from the server-rendered markup to this island
  $effect(() => {
    if (typeof document === 'undefined') return;
    const ssr = document.getElementById('eld-ssr-grid');
    if (ssr) ssr.hidden = takeover;
  });

  onMount(() => {
    // load the catalogue so the grid + pagination render even before any
    // control is touched (guarded, so a duplicate call from the sidebar is a no-op)
    ensureRows(region.prefix);
  });

  function chipLabel(kind, id) {
    const table = labels[kind] ?? {};
    return table[id] ?? id;
  }

  function goPage(n) {
    page.set(n);
    const grid = document.querySelector('.acol-main');
    if (grid) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const pageNums = $derived.by(() => {
    const p = $page;
    const last = totalPages;
    if (last <= 7) return Array.from({ length: last }, (_, i) => i + 1);
    const nums = new Set([1, 2, p - 1, p, p + 1, last - 1, last]);
    const sorted = [...nums].filter(n => n >= 1 && n <= last).sort((a, b) => a - b);
    const out = [];
    for (let i = 0; i < sorted.length; i++) {
      if (i > 0 && sorted[i] - sorted[i - 1] > 1) out.push(null);
      out.push(sorted[i]);
    }
    return out;
  });

  const chips = $derived.by(() => {
    const out = [];
    for (const id of $filters.categories) out.push({ kind: 'categories', id, label: chipLabel('categories', id) });
    for (const id of $filters.subcategories) out.push({ kind: 'subcategories', id, label: chipLabel('subcategories', id) });
    for (const id of $filters.tags) out.push({ kind: 'tags', id, label: chipLabel('tags', id) });
    for (const id of $filters.strains) out.push({ kind: 'strains', id, label: chipLabel('strains', id) });
    for (const id of $filters.effects) out.push({ kind: 'effects', id, label: chipLabel('effects', id) });
    for (const id of $filters.flavours) out.push({ kind: 'flavours', id, label: chipLabel('flavours', id) });
    for (const id of $filters.brands) out.push({ kind: 'brands', id, label: id });
    return out;
  });
</script>

<div class="stoolbar">
  <p class="scount">
    {#if takeover}
      <strong>{list.length}</strong> {t('common.products')}
    {:else}
      <strong>{total}</strong> {t('common.products')}
    {/if}
  </p>

  <div class="scontrols">
    <label class="ssort">
      <span class="sr-only">{t('common.sortBy')}</span>
      <select class="select select-sm" value={$sort}
              onchange={(e) => { sort.set(e.currentTarget.value); engaged.set(true); page.set(1); }}>
        {#each SORTS as [value, key]}
          <option {value}>{t(key)}</option>
        {/each}
      </select>
    </label>

    <div class="sview" role="group" aria-label={t('shop.grid')}>
      <button class:on={$view === 'grid'} onclick={() => view.set('grid')} aria-label={t('shop.grid')}
              aria-pressed={$view === 'grid'}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
          <rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>
        </svg>
      </button>
      <button class:on={$view === 'list'} onclick={() => view.set('list')} aria-label={t('shop.list')}
              aria-pressed={$view === 'list'}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             stroke-width="1.8" stroke-linecap="round">
          <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>
        </svg>
      </button>
    </div>
  </div>
</div>

{#if chips.length || $activeCount > 0}
  <div class="schips">
    {#each chips as c}
      <button class="schip" onclick={() => toggle(c.kind, c.id)}>
        {c.label}
        <span aria-hidden="true">×</span>
      </button>
    {/each}
    {#if $filters.thcMin != null}
      <button class="schip" onclick={() => patch({ thcMin: null })}>THC {$filters.thcMin}%+ <span aria-hidden="true">×</span></button>
    {/if}
    {#if $filters.onSaleOnly}
      <button class="schip" onclick={() => patch({ onSaleOnly: false })}>{t('shop.onSale')} <span aria-hidden="true">×</span></button>
    {/if}
    {#if $filters.inStockOnly}
      <button class="schip" onclick={() => patch({ inStockOnly: false })}>{t('shop.inStockOnly')} <span aria-hidden="true">×</span></button>
    {/if}
    {#if $filters.minRating != null}
      <button class="schip" onclick={() => patch({ minRating: null })}>★ {$filters.minRating}+ <span aria-hidden="true">×</span></button>
    {/if}
    {#if $activeCount > 0}
      <button class="sclear" onclick={reset}>{t('common.clearAll')}</button>
    {/if}
  </div>
{/if}

{#if takeover}
  {#if $loading}
    <p class="sstate">{t('common.loading')}</p>
  {:else if list.length === 0}
    <div class="sempty">
      <p class="h3">{t('common.noResults')}</p>
      <p class="muted">{t('common.noResultsHelp')}</p>
      <button class="btn" onclick={reset}>{t('common.clearAll')}</button>
    </div>
  {:else}
    <div class="pgrid" class:slist={$view === 'list'}>
      {#each shown as row, i (row.s)}
        <PCard {row} {region} {dict} layout={$view} eager={i < 4} />
      {/each}
    </div>

    {#if totalPages > 1}
      <nav class="spag" aria-label="Pagination">
        <p class="spag-info tiny muted">
          {($page - 1) * perPage + 1}–{Math.min($page * perPage, list.length)} {t('common.of')} {list.length}
        </p>
        <div class="spag-row">
          <button class="spag-btn spag-arr" disabled={$page <= 1}
                  onclick={() => goPage($page - 1)} aria-label={t('common.previous')}>
            ‹
          </button>
          {#each pageNums as n}
            {#if n === null}
              <span class="spag-dots">…</span>
            {:else}
              <button class="spag-btn" class:spag-cur={n === $page}
                      onclick={() => goPage(n)} aria-label="{t('common.page')} {n}"
                      aria-current={n === $page ? 'page' : undefined}>
                {n}
              </button>
            {/if}
          {/each}
          <button class="spag-btn spag-arr" disabled={$page >= totalPages}
                  onclick={() => goPage($page + 1)} aria-label={t('common.next')}>
            ›
          </button>
        </div>
      </nav>
    {/if}
  {/if}
{/if}

<style>
  /* toolbar: count on the left, pill sort + segmented view toggle on the right */
  .stoolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: .75rem;
    margin-bottom: 1rem;
  }
  .scount {
    font-size: var(--t-sm);
    color: var(--ink-3);
    white-space: nowrap;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .scount strong {
    font-family: var(--font-display);
    font-size: var(--t-lg);
    font-weight: 700;
    letter-spacing: -.02em;
    color: var(--ink);
    margin-right: .25rem;
  }

  .scontrols { display: flex; align-items: center; gap: .5rem; flex: none; }
  .ssort { display: flex; }
  .select-sm {
    min-height: 44px;
    height: 44px;
    width: auto;
    padding: 0 2.5rem 0 1.125rem;
    border: 0;
    border-radius: var(--r-full);
    background-color: var(--paper);
    box-shadow: inset 0 0 0 1px var(--line-2);
    font-size: var(--t-sm);
    font-weight: 600;
  }
  .select-sm:hover { box-shadow: inset 0 0 0 1px var(--ink-4); }
  .select-sm:focus { box-shadow: inset 0 0 0 1px var(--ember-500), var(--ring); }

  .sview {
    display: flex;
    gap: .25rem;
    padding: .25rem;
    border-radius: var(--r-full);
    background: var(--paper);
    box-shadow: inset 0 0 0 1px var(--line-2);
  }
  .sview button {
    width: 36px;
    height: 36px;
    display: grid;
    place-items: center;
    border-radius: var(--r-btn);
    color: var(--ink-3);
    transition: background var(--fast) var(--ease), color var(--fast) var(--ease);
  }
  .sview button:hover { color: var(--ink); background: var(--paper-2); }
  .sview button.on { background: var(--ember-900); color: #fff; }
  .sview svg rect { rx: 1.5px; }

  /* phones: count on its own line, sort stretches beside the view toggle */
  @media (max-width: 560px) {
    .stoolbar { flex-wrap: wrap; }
    .scontrols { flex: 1 1 100%; min-width: 0; }
    .ssort { flex: 1; min-width: 0; }
    .select-sm { width: 100%; min-width: 0; }
  }

  /* active-filter chips: removable pills */
  .schips { display: flex; flex-wrap: wrap; align-items: center; gap: .375rem; margin-bottom: 1rem; }
  .schip {
    display: inline-flex;
    align-items: center;
    gap: .5rem;
    padding: .375rem .375rem .375rem .875rem;
    border-radius: var(--r-full);
    background: var(--ember-50);
    color: var(--ember-900);
    font-size: var(--t-xs);
    font-weight: 600;
    white-space: nowrap;
    transition: background var(--fast) var(--ease);
  }
  .schip:hover { background: var(--ember-100); }
  .schip span {
    display: grid;
    place-items: center;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: rgba(255, 255, 255, .8);
    font-size: var(--t-sm);
    line-height: 1;
    color: var(--ink-2);
  }
  .schip:hover span { background: var(--danger); color: #fff; }
  .sclear {
    margin-left: .375rem;
    font-size: var(--t-xs);
    font-weight: 600;
    color: var(--ink-2);
    border-bottom: 1px solid currentColor;
  }
  .sclear:hover { color: var(--ember-700); }

  /* the results use the global .pgrid; list view collapses it to one column */
  .pgrid.slist { grid-template-columns: minmax(0, 1fr); }

  .sstate { padding: 3rem 0; text-align: center; color: var(--ink-3); font-size: var(--t-sm); }

  .sempty {
    padding: clamp(2.5rem, 7vw, 5rem) 1.5rem;
    text-align: center;
    border-radius: var(--r-xl);
    background: var(--paper);
    display: grid;
    gap: .75rem;
    justify-items: center;
  }

  .spag {
    display: grid;
    justify-items: center;
    gap: .625rem;
    padding-top: 2rem;
  }
  .spag-info { font-weight: 600; }
  .spag-row {
    display: flex;
    align-items: center;
    gap: .25rem;
    flex-wrap: wrap;
    justify-content: center;
  }
  .spag-btn {
    min-width: 40px;
    height: 40px;
    display: inline-grid;
    place-items: center;
    border-radius: var(--r-btn);
    font-size: var(--t-sm);
    font-weight: 600;
    color: var(--ink-2);
    transition: background var(--fast) var(--ease), color var(--fast) var(--ease);
  }
  .spag-btn:hover:not(:disabled) { background: var(--paper-2); color: var(--ink); }
  .spag-btn:disabled { opacity: .3; cursor: default; }
  .spag-cur {
    background: var(--ember-900);
    color: #fff;
    pointer-events: none;
  }
  .spag-cur:hover { background: var(--ember-900); color: #fff; }
  .spag-arr { font-size: var(--t-lg); }
  .spag-dots {
    min-width: 28px;
    text-align: center;
    color: var(--ink-3);
    font-size: var(--t-sm);
    user-select: none;
  }
</style>
