<script>
  /**
   * Shop sidebar. Writes into the shared filter store that <ShopGrid/> reads.
   * On mobile it becomes a full-height drawer opened by a sticky button.
   */
  import {
    filters, baseFilter, activeCount, toggle, patch, reset,
    ensureRows, rows, readUrl, writeUrl, engaged, inSub, collectionMatch,
  } from '../../lib/shopFilters.js';
  import { local } from '../../lib/format.js';
  import { onMount } from 'svelte';

  let {
    region, dict, categories, subcategories = [], tags = [], strains = [], effects = [], flavours = [],
    showPotency = false, brands,
    lockCategory = null, lockSubcategory = null, lockCollection = null, priceCap = 300,
  } = $props();

  const t = (k, vars) => {
    let s = dict[k] ?? k;
    if (vars) for (const [key, val] of Object.entries(vars)) s = s.replaceAll(`{${key}}`, val);
    return s;
  };

  let drawer = $state(false);
  let brandQuery = $state('');
  let showAllBrands = $state(false);
  const open = $state({
    category: true, subcategory: true, tags: true, strain: true, price: true, effects: true,
    flavours: false, potency: false, brands: false, other: true,
  });

  onMount(() => {
    baseFilter.set({
      category: lockCategory ?? undefined,
      subcategory: lockSubcategory ?? undefined,
      collection: lockCollection ?? undefined,
    });
    readUrl();
    ensureRows(region.prefix);
  });

  // keep the address bar in step with the sidebar
  $effect(() => {
    if ($engaged) { $filters; writeUrl(); }
  });

  // counts come from the fetched catalogue so numbers reflect the real stock
  const scoped = $derived(($rows ?? []).filter((r) => {
    if (lockCategory && r.c !== lockCategory) return false;
    if (lockSubcategory && !inSub(r, lockSubcategory)) return false;
    if (lockCollection && !collectionMatch(r, lockCollection)) return false;
    return true;
  }));

  const countBy = (key, id) => scoped.filter((r) => (Array.isArray(r[key]) ? r[key].includes(id) : r[key] === id)).length;
  const countSub = (slug) => scoped.filter((r) => inSub(r, slug)).length;

  const brandList = $derived.by(() => {
    const m = new Map();
    for (const r of scoped) m.set(r.b, (m.get(r.b) ?? 0) + 1);
    let list = [...m.entries()].map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    if (brandQuery.trim()) {
      const n = brandQuery.trim().toLowerCase();
      list = list.filter((b) => b.name.toLowerCase().includes(n));
    }
    return showAllBrands || brandQuery.trim() ? list : list.slice(0, 10);
  });

  const priceFrom = $derived($filters.priceMin ?? 0);
  const priceTo = $derived($filters.priceMax ?? priceCap);

  const ratings = [4.5, 4, 3.5];
</script>

<!-- mobile opener -->
<button class="fmobile only-mobile" onclick={() => (drawer = true)}>
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
       stroke-width="1.7" stroke-linejoin="round" aria-hidden="true">
    <path d="M3 5h18l-7 8v6l-4 2v-8Z"/>
  </svg>
  {t('common.filters')}
  {#if $activeCount > 0}<span class="fcount">{$activeCount}</span>{/if}
</button>

{#if drawer}
  <div class="fscrim" onclick={() => (drawer = false)} role="presentation"></div>
{/if}

<aside class="fside" class:fdrawer={drawer} aria-label={t('common.filters')}>
  <header class="fhead">
    <p class="ftitle">{t('common.filters')}</p>
    <div class="fhead-actions">
      {#if $activeCount > 0}
        <button class="flink" onclick={reset}>{t('common.clearAll')}</button>
      {/if}
      <button class="fclose only-mobile" onclick={() => (drawer = false)} aria-label={t('common.close')}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>
      </button>
    </div>
  </header>

  <div class="fbody">
    <!-- keyword -->
    <div class="fgroup">
      <input class="input fsearch" type="search" placeholder={t('common.searchPlaceholder')}
             value={$filters.q} oninput={(e) => patch({ q: e.currentTarget.value })}
             aria-label={t('common.searchPlaceholder')} />
    </div>

    <!-- category -->
    {#if !lockCategory}
      <section class="fgroup">
        <button class="flegend" onclick={() => (open.category = !open.category)} aria-expanded={open.category}>
          {t('shop.category')}
          <svg class="fchev" class:on={open.category} width="14" height="14" viewBox="0 0 24 24"
               fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
               stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
        </button>
        {#if open.category}
          <ul class="flist">
            {#each categories as c}
              <li>
                <label class="check">
                  <input type="checkbox" checked={$filters.categories.includes(c.id)}
                         onchange={() => toggle('categories', c.id)} />
                  <span class="fname">{c.name}</span>
                  <span class="fnum">{countBy('c', c.id)}</span>
                </label>
              </li>
            {/each}
          </ul>
        {/if}
      </section>
    {/if}

    <!-- subcategory: the locked category's own tree -->
    {#if subcategories.length > 0}
      <section class="fgroup">
        <button class="flegend" onclick={() => (open.subcategory = !open.subcategory)} aria-expanded={open.subcategory}>
          {t('shop.subcategory')}
          <svg class="fchev" class:on={open.subcategory} width="14" height="14" viewBox="0 0 24 24"
               fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
               stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
        </button>
        {#if open.subcategory}
          <ul class="flist flist-scroll">
            {#each subcategories as sc}
              <li>
                <label class="check">
                  <input type="checkbox" checked={$filters.subcategories.includes(sc.slug)}
                         onchange={() => toggle('subcategories', sc.slug)} />
                  <span class="fname">{sc.name}</span>
                  <span class="fnum">{countSub(sc.slug)}</span>
                </label>
              </li>
            {/each}
          </ul>
        {/if}
      </section>
    {/if}

    <!-- collections: cross-cutting listings a product can carry several of -->
    {#if tags.length > 0}
      <section class="fgroup">
        <button class="flegend" onclick={() => (open.tags = !open.tags)} aria-expanded={open.tags}>
          {t('shop.collections')}
          <svg class="fchev" class:on={open.tags} width="14" height="14" viewBox="0 0 24 24"
               fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
               stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
        </button>
        {#if open.tags}
          <div class="fchips">
            {#each tags as tg}
              <button class="fchip" class:on={$filters.tags.includes(tg.slug)}
                      onclick={() => toggle('tags', tg.slug)} aria-pressed={$filters.tags.includes(tg.slug)}>
                {tg.name} <span class="fchip-n">{countSub(tg.slug)}</span>
              </button>
            {/each}
          </div>
        {/if}
      </section>
    {/if}

    <!-- strain -->
    {#if strains.length > 0}
    <section class="fgroup">
      <button class="flegend" onclick={() => (open.strain = !open.strain)} aria-expanded={open.strain}>
        {t('shop.strainType')}
        <svg class="fchev" class:on={open.strain} width="14" height="14" viewBox="0 0 24 24"
               fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
               stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      {#if open.strain}
        <ul class="flist">
          {#each strains as s}
            <li>
              <label class="check">
                <input type="checkbox" checked={$filters.strains.includes(s.id)}
                       onchange={() => toggle('strains', s.id)} />
                <span class="fname">{s.name}</span>
                <span class="fnum">{countBy('st', s.id)}</span>
              </label>
            </li>
          {/each}
        </ul>
      {/if}
    </section>
    {/if}

    <!-- price -->
    <section class="fgroup">
      <button class="flegend" onclick={() => (open.price = !open.price)} aria-expanded={open.price}>
        {t('shop.priceRange')}
        <svg class="fchev" class:on={open.price} width="14" height="14" viewBox="0 0 24 24"
               fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
               stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      {#if open.price}
        <div class="fprice">
          <output class="fprice-out">{local(priceFrom * region.rate, region)} – {local(priceTo * region.rate, region)}</output>
          <input class="frange" type="range" min="0" max={priceCap} step="5" value={priceTo}
                 oninput={(e) => patch({ priceMax: Number(e.currentTarget.value) })}
                 aria-label={t('shop.priceRange')} />
          <div class="fprice-fields">
            <input class="input input-sm" type="number" min="0" placeholder="0" value={$filters.priceMin ?? ''}
                   oninput={(e) => patch({ priceMin: e.currentTarget.value === '' ? null : Number(e.currentTarget.value) })} />
            <span class="fdash">–</span>
            <input class="input input-sm" type="number" min="0" placeholder={String(priceCap)} value={$filters.priceMax ?? ''}
                   oninput={(e) => patch({ priceMax: e.currentTarget.value === '' ? null : Number(e.currentTarget.value) })} />
          </div>
        </div>
      {/if}
    </section>

    <!-- effects -->
    {#if effects.length > 0}
    <section class="fgroup">
      <button class="flegend" onclick={() => (open.effects = !open.effects)} aria-expanded={open.effects}>
        {t('shop.effects')}
        <svg class="fchev" class:on={open.effects} width="14" height="14" viewBox="0 0 24 24"
               fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
               stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      {#if open.effects}
        <div class="fchips">
          {#each effects as e}
            <button class="fchip" class:on={$filters.effects.includes(e.id)}
                    onclick={() => toggle('effects', e.id)} aria-pressed={$filters.effects.includes(e.id)}>
              {e.name}
            </button>
          {/each}
        </div>
      {/if}
    </section>
    {/if}

    <!-- flavours -->
    {#if flavours.length > 0}
    <section class="fgroup">
      <button class="flegend" onclick={() => (open.flavours = !open.flavours)} aria-expanded={open.flavours}>
        {t('shop.flavours')}
        <svg class="fchev" class:on={open.flavours} width="14" height="14" viewBox="0 0 24 24"
               fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
               stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      {#if open.flavours}
        <div class="fchips">
          {#each flavours as f}
            <button class="fchip" class:on={$filters.flavours.includes(f.id)}
                    onclick={() => toggle('flavours', f.id)} aria-pressed={$filters.flavours.includes(f.id)}>
              {f.name}
            </button>
          {/each}
        </div>
      {/if}
    </section>
    {/if}

    <!-- potency -->
    {#if showPotency}
    <section class="fgroup">
      <button class="flegend" onclick={() => (open.potency = !open.potency)} aria-expanded={open.potency}>
        {t('shop.potency')}
        <svg class="fchev" class:on={open.potency} width="14" height="14" viewBox="0 0 24 24"
               fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
               stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      {#if open.potency}
        <div class="fchips">
          {#each [10, 20, 30, 60, 80] as v}
            <button class="fchip" class:on={$filters.thcMin === v}
                    onclick={() => patch({ thcMin: $filters.thcMin === v ? null : v })}
                    aria-pressed={$filters.thcMin === v}>
              {v}%+
            </button>
          {/each}
        </div>
      {/if}
    </section>
    {/if}

    <!-- brands -->
    <section class="fgroup">
      <button class="flegend" onclick={() => (open.brands = !open.brands)} aria-expanded={open.brands}>
        {t('shop.brand')}
        <svg class="fchev" class:on={open.brands} width="14" height="14" viewBox="0 0 24 24"
               fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
               stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      {#if open.brands}
        <input class="input input-sm fbrandq" type="search" placeholder={t('shop.searchBrands')}
               bind:value={brandQuery} aria-label={t('shop.searchBrands')} />
        <ul class="flist flist-scroll">
          {#each brandList as b}
            <li>
              <label class="check">
                <input type="checkbox" checked={$filters.brands.includes(b.name)}
                       onchange={() => toggle('brands', b.name)} />
                <span class="fname">{b.name}</span>
                <span class="fnum">{b.count}</span>
              </label>
            </li>
          {/each}
        </ul>
        {#if !brandQuery.trim()}
          <button class="flink" onclick={() => (showAllBrands = !showAllBrands)}>
            {showAllBrands ? t('shop.hideFilters') : t('common.viewAll')}
          </button>
        {/if}
      {/if}
    </section>

    <!-- other -->
    <section class="fgroup">
      <button class="flegend" onclick={() => (open.other = !open.other)} aria-expanded={open.other}>
        {t('shop.availability')}
        <svg class="fchev" class:on={open.other} width="14" height="14" viewBox="0 0 24 24"
               fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
               stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      {#if open.other}
        <ul class="flist">
          <li>
            <label class="check">
              <input type="checkbox" checked={$filters.inStockOnly}
                     onchange={(e) => patch({ inStockOnly: e.currentTarget.checked })} />
              <span class="fname">{t('shop.inStockOnly')}</span>
            </label>
          </li>
          <li>
            <label class="check">
              <input type="checkbox" checked={$filters.onSaleOnly}
                     onchange={(e) => patch({ onSaleOnly: e.currentTarget.checked })} />
              <span class="fname">{t('shop.onSale')}</span>
            </label>
          </li>
        </ul>

        <p class="fsub">{t('shop.rating')}</p>
        <div class="fchips">
          {#each ratings as r}
            <button class="fchip" class:on={$filters.minRating === r}
                    onclick={() => patch({ minRating: $filters.minRating === r ? null : r })}
                    aria-pressed={$filters.minRating === r}>
              ★ {r}{t('shop.andUp')}
            </button>
          {/each}
        </div>
      {/if}
    </section>

    <div class="fhelp">
      <p class="tiny muted fhelp-r">
      </p>
      <p class="tiny muted">{t('region.note')}</p>
    </div>
  </div>

  <footer class="ffoot only-mobile">
    <button class="btn btn-block" onclick={() => (drawer = false)}>{t('common.apply')}</button>
  </footer>
</aside>

<style>
  /* ---- mobile opener: a full-width pill ---- */
  .fmobile {
    display: none;
    align-items: center;
    justify-content: center;
    gap: .5rem;
    width: 100%;
    height: 48px;
    padding: 0 1.25rem;
    border-radius: var(--r-full);
    background: var(--paper);
    box-shadow: inset 0 0 0 1px var(--line);
    font-size: var(--t-sm);
    font-weight: 700;
    color: var(--ink);
  }
  .fcount {
    min-width: 22px;
    height: 22px;
    padding: 0 .375rem;
    display: grid;
    place-items: center;
    border-radius: var(--r-full);
    background: var(--ember-900);
    color: #fff;
    font-size: var(--t-3xs);
    font-weight: 700;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }

  /* ---- desktop: one rounded white card ---- */
  .fside {
    position: relative;
    background: var(--paper);
    border-radius: var(--r-xl);
    padding: 1.25rem 1.25rem .75rem;
  }

  .fhead {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: .5rem;
    padding-bottom: .875rem;
  }
  .ftitle {
    font-family: var(--font-display);
    font-size: var(--t-lg);
    font-weight: 700;
    letter-spacing: -.02em;
    color: var(--ink);
  }
  .fhead-actions { display: flex; align-items: center; gap: .5rem; }
  .flink {
    font-size: var(--t-xs);
    font-weight: 600;
    color: var(--ember-700);
    border-bottom: 1px solid var(--ember-200);
    padding-bottom: 1px;
  }
  .flink:hover { color: var(--ink); border-color: var(--ink); }
  .fclose {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: var(--r-btn);
    background: var(--paper-2);
    color: var(--ink-2);
  }
  .fclose:hover { color: var(--ink); background: var(--paper-3); }

  /* facet groups separated by soft space + a faint rule */
  .fgroup { padding: .875rem 0; border-top: 1px solid var(--line-2); }
  .fgroup:first-child { border-top: 0; padding-top: 0; }

  .flegend {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    min-height: 24px;
    font-size: var(--t-sm);
    font-weight: 700;
    color: var(--ink);
  }
  .fchev {
    display: block;
    padding: 3px;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: var(--paper-2);
    color: var(--ink-2);
    flex: none;
    transition: transform var(--mid) var(--ease);
  }
  .fchev.on { transform: rotate(180deg); }

  /* checkbox rows */
  .flist { margin-top: .5rem; display: grid; gap: .125rem; }
  .flist-scroll { max-height: 236px; overflow-y: auto; padding-right: .25rem; scrollbar-width: thin; }
  .flist .check {
    min-height: 34px;
    align-items: center;
    gap: .625rem;
    padding: 0 .5rem;
    margin-inline: -.5rem;
    border-radius: var(--r-sm);
    font-size: var(--t-sm);
    color: var(--ink-2);
    transition: background var(--fast) var(--ease);
  }
  .flist .check:hover { background: var(--paper-2); color: var(--ink); }
  .flist .check input { margin-top: 0; }
  .fname { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .fnum {
    font-size: var(--t-3xs);
    font-weight: 700;
    color: var(--ink-3);
    padding: .0625rem .4375rem;
    border-radius: var(--r-full);
    background: var(--paper-2);
    font-variant-numeric: tabular-nums;
  }

  /* inputs as soft pills */
  .fsearch, .input-sm {
    min-height: 40px;
    height: 40px;
    padding: 0 1rem;
    border-radius: var(--r-full);
    background: var(--paper-2);
    border-color: transparent;
    font-size: var(--t-sm);
  }
  .fsearch:focus, .input-sm:focus { background: var(--paper); }
  .fbrandq { margin-top: .625rem; }

  /* pill chips */
  .fchips { display: flex; flex-wrap: wrap; gap: .375rem; margin-top: .625rem; }
  .fchip {
    padding: .375rem .8125rem;
    border-radius: var(--r-full);
    background: var(--paper);
    box-shadow: inset 0 0 0 1px var(--line);
    font-size: var(--t-xs);
    font-weight: 600;
    color: var(--ink-2);
    white-space: nowrap;
    transition: box-shadow var(--fast) var(--ease), background var(--fast) var(--ease), color var(--fast) var(--ease);
  }
  .fchip:hover { box-shadow: inset 0 0 0 1px var(--ink); color: var(--ink); }
  .fchip-n { margin-left: .25rem; color: var(--ink-4); font-size: var(--t-3xs); }
  .fchip.on .fchip-n { color: rgba(255, 255, 255, .7); }
  .fchip.on {
    background: var(--ember-900);
    box-shadow: none;
    color: #fff;
  }

  .fprice { margin-top: .75rem; }
  .fprice-out {
    display: inline-block;
    padding: .25rem .75rem;
    border-radius: var(--r-full);
    background: var(--ember-50);
    color: var(--ember-800);
    font-size: var(--t-xs);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    margin-bottom: .625rem;
  }
  .frange { width: 100%; accent-color: var(--ember-800); margin: 0; }
  .fprice-fields { display: flex; align-items: center; gap: .375rem; margin-top: .625rem; }
  .fdash { color: var(--ink-4); }

  .fsub {
    font-size: var(--t-xs);
    font-weight: 700;
    color: var(--ink-2);
    margin-top: .875rem;
  }

  .fhelp {
    margin-top: .75rem;
    padding: .75rem .875rem;
    border-radius: var(--r-md);
    background: var(--paper-2);
  }
  .fhelp-r { display: flex; align-items: center; gap: .375rem; }
  .fhelp-r:empty { display: none; }
  .fhelp p + p { margin-top: .25rem; }

  .ffoot { display: none; }

  /* ---- mobile: a rounded bottom sheet ---- */
  @media (max-width: 900px) {
    .fmobile { display: flex; }
    .fside {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      top: auto;
      max-height: 88vh;
      width: auto;
      background: var(--paper);
      z-index: 121;
      border-radius: var(--r-2xl) var(--r-2xl) 0 0;
      box-shadow: var(--shadow-xl);
      transform: translateY(105%);
      transition: transform .32s var(--ease-out);
      display: flex;
      flex-direction: column;
      padding: 1.5rem var(--gut) 0;
      overflow: hidden;
    }
    /* grab handle */
    .fside::before {
      content: "";
      position: absolute;
      top: .5rem;
      left: 50%;
      width: 40px;
      height: 4px;
      margin-left: -20px;
      border-radius: var(--r-full);
      background: var(--line);
    }
    .fside.fdrawer { transform: none; }
    .fhead { flex: none; }
    .fbody { flex: 1; overflow-y: auto; }
    .ffoot {
      display: block;
      flex: none;
      padding: .875rem 0 1rem;
      background: var(--paper);
    }
    .fscrim {
      position: fixed; inset: 0;
      background: rgba(16, 19, 25, .45);
      backdrop-filter: blur(3px);
      z-index: 120;
    }
  }
</style>
