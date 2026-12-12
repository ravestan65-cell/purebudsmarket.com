<script>
  /**
   * Client-side twin of ProductCard.astro, used wherever the grid is rendered
   * by Svelte (filtered shop results, wishlist, search page). It inherits the
   * same global `.pcard` styles, so switching a filter never flickers the grid
   * into a different design.
   *
   * Keep the DOM order in step with ProductCard.astro:
   *   media → brand → name → chips → rating → price → action
   */
  import { price, href } from '../../lib/format.js';
  import { wishlist, toggleWish } from '../../lib/wishlist.js';
  import { addToCart } from '../../lib/cart.js';

  let { row, region, dict, layout = 'grid', eager = false } = $props();

  const t = (k) => dict[k] ?? k;

  const link = $derived(href(region, `product/${row.s}`));
  const off = $derived(row.cp && row.cp > row.p ? Math.round(((row.cp - row.p) / row.cp) * 100) : null);
  const saved = $derived($wishlist.includes(row.s));
  const size = $derived(row.vs ?? null);
  const specs = $derived(row.sp ?? []);

  let added = $state(false);

  function add(e) {
    e.preventDefault();
    e.stopPropagation();
    addToCart({
      slug: row.s, name: row.n, brand: row.b, image: row.i, category: row.c,
      variantId: row.vi, variantLabel: row.vl, price: row.p, maxQty: row.mq,
    }, 1);
    added = true;
    setTimeout(() => (added = false), 1400);
  }

  function fallback(e) {
    const el = e.currentTarget;
    if (el.dataset.fb) return;
    el.dataset.fb = '1';
    el.src = '/images/placeholder.svg';
  }
</script>

<article class="pcard" class:pcard-list={layout === 'list'}>
  <div class="pcard-media">
    <a class="pcard-imglink" href={link} tabindex="-1" aria-hidden="true">
      <img src={row.i} alt={`${row.b} ${row.n}`} width="600" height="600"
           loading={eager ? 'eager' : 'lazy'} decoding="async" onerror={fallback} />
    </a>

    <div class="pcard-badges">
      {#if off !== null}<span class="badge badge-sale">−{off}%</span>{/if}
      {#if row.nw}<span class="badge badge-new">{t('common.new')}</span>{/if}
      {#if row.ft && !row.nw}<span class="badge badge-best">{t('common.bestseller')}</span>{/if}
      {#if !row.ns}<span class="badge badge-out">{t('common.outOfStock')}</span>{/if}
    </div>

    <button class="pcard-wish" aria-pressed={saved} aria-label={t('product.addWishlist')}
            onclick={(e) => { e.preventDefault(); toggleWish(row.s); }}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill={saved ? 'currentColor' : 'none'}
           stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 20s-7.5-4.6-7.5-9.8A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z"/>
      </svg>
    </button>
  </div>

  <div class="pcard-body">
    <p class="pcard-brand">{row.b}</p>
    <h3 class="pcard-name"><a href={link}>{row.n}</a></h3>

    <div class="pcard-meta">
      {#if row.st}
        <span class="chip chip-strain chip-{row.st}"><i class="sw sw-{row.st}" aria-hidden="true"></i>{row.sn ?? row.st}</span>
      {/if}
      {#if row.fm}<span class="chip chip-format">{row.fm}</span>{/if}
      {#each specs as s}<span class="chip chip-spec">{s}</span>{/each}
    </div>

    <div class="pcard-rating" class:pcard-rating-none={!row.rc}>
      <span class="pcard-star" aria-hidden="true">★</span>
      <span class="mono">{row.r.toFixed(1)}</span>
      <span class="pcard-rc">({row.rc})</span>
    </div>

    <div class="pcard-foot">
      {#if row.cp}<s class="pcard-was">{price(row.cp, region)}</s>{/if}
      <div class="pcard-price">
        {#if row.vc > 1}<span class="pcard-from">{t('common.from')}</span>{/if}
        <span class="pcard-now">{price(row.p, region)}</span>
        {#if size}<span class="pcard-size">{size}</span>{/if}
      </div>
    </div>
  </div>

  {#if row.ns}
    <button class="pcard-add" data-added={added ? '1' : undefined} onclick={add}
            aria-label={`${t('common.addToBag')}: ${row.n}`}>
      {#if added}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m4 12 5 5L20 6"/></svg>
        <span class="pcard-add-l">{t('common.added')}</span>
      {:else}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>
        <span class="pcard-add-l">{t('common.addToBag')}</span>
      {/if}
    </button>
  {:else}
    <span class="pcard-oos">{t('common.outOfStock')}</span>
  {/if}
</article>

<style>
  .pcard-star { color: var(--lemon-500); font-size: var(--t-xs); line-height: 1; }
  .pcard-rc { color: var(--ink-4); }
  .pcard-meta .chip-strain .sw { width: 6px; height: 6px; }
</style>
