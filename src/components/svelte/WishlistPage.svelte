<script>
  /** Wishlist grid — resolves saved slugs against the region catalogue. */
  import { onMount } from 'svelte';
  import { wishlist } from '../../lib/wishlist.js';
  import { addToCart } from '../../lib/cart.js';
  import { href } from '../../lib/format.js';
  import PCard from './PCard.svelte';

  let { region, dict } = $props();

  const t = (k) => dict[k] ?? k;

  let rows = $state(null);

  onMount(async () => {
    try {
      const res = await fetch(`${region.prefix}/catalogue.json`);
      rows = await res.json();
    } catch {
      rows = [];
    }
  });

  const saved = $derived(rows ? rows.filter((r) => $wishlist.includes(r.s)) : null);

  function addAll() {
    for (const r of saved ?? []) {
      if (!r.ns) continue;
      addToCart({
        slug: r.s, name: r.n, brand: r.b, image: r.i, category: r.c,
        variantId: r.vi, variantLabel: r.vl, price: r.p, maxQty: r.mq,
      }, 1);
    }
  }
</script>

{#if saved === null}
  <p class="muted">{t('common.loading')}</p>
{:else if saved.length === 0}
  <div class="wempty">
    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor"
         stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 20s-7.5-4.6-7.5-9.8A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z"/>
    </svg>
    <h2 class="h3">{t('wishlist.empty')}</h2>
    <p class="muted">{t('wishlist.emptyBody')}</p>
    <a class="btn btn-lg" href={href(region, 'shop')}>{t('cart.emptyCta')}</a>
  </div>
{:else}
  <div class="wbar">
    <p class="small"><strong>{saved.length}</strong> {t('common.products')}</p>
    <button class="btn btn-sm" onclick={addAll}>{t('wishlist.moveAll')}</button>
  </div>
  <div class="pgrid">
    {#each saved as row (row.s)}
      <PCard {row} {region} {dict} />
    {/each}
  </div>
{/if}

<style>
  .wempty {
    display: grid; justify-items: center; gap: .75rem;
    padding: clamp(2.5rem, 7vw, 5rem) 1.5rem;
    text-align: center;
    border-radius: var(--r-2xl);
    background: var(--paper);
  }
  .wempty svg {
    width: 88px;
    height: 88px;
    padding: 22px;
    border-radius: 50%;
    background: var(--lemon-50);
    color: var(--lemon-600);
    margin-bottom: .5rem;
  }
  .wempty .btn { margin-top: .75rem; }

  .wbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    margin-bottom: 1rem;
  }
  .wbar .small { font-size: var(--t-sm); color: var(--ink-3); }
  .wbar strong {
    font-family: var(--font-display);
    font-size: var(--t-lg);
    font-weight: 700;
    letter-spacing: -.02em;
    color: var(--ink);
    margin-right: .25rem;
  }
</style>
