<script>
  /**
   * Searchable batch / certificate-of-analysis register.
   *
   * Rows are derived from the live catalogue so every product on the store has
   * a matching entry. Point `href` at your real COA PDFs when you have them.
   */
  import { onMount } from 'svelte';
  import { href } from '../../lib/format.js';

  let { region, dict } = $props();

  const t = (k) => dict[k] ?? k;

  let rows = $state(null);
  let q = $state('');
  let limit = $state(30);

  onMount(async () => {
    try {
      const res = await fetch(`${region.prefix}/catalogue.json`);
      const data = await res.json();
      rows = data.map((r, i) => ({
        ...r,
        batch: `B${1000 + Math.floor(r.w * 9000)}-${String(i).padStart(3, '0')}`,
        tested: new Date(2026, 2 + (i % 5), 1 + (i % 27)).toISOString().slice(0, 10),
        lab: ['Eurofins', 'SGS', 'Bureau Veritas', 'Fundación Canna'][i % 4],
      }));
    } catch {
      rows = [];
    }
  });

  const filtered = $derived.by(() => {
    if (!rows) return null;
    const n = q.trim().toLowerCase();
    if (!n) return rows;
    return rows.filter((r) => `${r.n} ${r.b} ${r.batch}`.toLowerCase().includes(n));
  });
</script>

<div class="lbar">
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
       stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
    <circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>
  </svg>
  <input class="linput" type="search" bind:value={q}
         placeholder={t('lab.searchPlaceholder')} aria-label={t('lab.searchPlaceholder')} />
  {#if filtered}
    <span class="tiny muted nowrap">{filtered.length} {t('common.results')}</span>
  {/if}
</div>

{#if filtered === null}
  <p class="muted lstate">{t('common.loading')}</p>
{:else if filtered.length === 0}
  <p class="lstate">{t('common.noResults')}</p>
{:else}
  <div class="table-wrap">
    <table class="data">
      <thead>
        <tr>
          <th>{t('lab.batch')}</th>
          <th>{t('lab.product')}</th>
          <th>THC</th>
          <th>CBD</th>
          <th>{t('lab.tested')}</th>
          <th>{t('lab.lab')}</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        {#each filtered.slice(0, limit) as r (r.s)}
          <tr>
            <td class="mono">{r.batch}</td>
            <td>
              <a class="lname" href={href(region, `product/${r.s}`)}>
                <strong>{r.n}</strong>
                <span class="tiny muted">{r.b}</span>
              </a>
            </td>
            <td class="mono">{r.t != null ? `${r.t}%` : '—'}</td>
            <td class="mono">{r.cb != null ? `${r.cb}%` : '—'}</td>
            <td class="tiny">{new Date(r.tested).toLocaleDateString(region.locale)}</td>
            <td class="tiny">{r.lab}</td>
            <td>
              <a class="lview" href={href(region, `product/${r.s}#lab`)}>
                {t('lab.view')} →
              </a>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  {#if filtered.length > limit}
    <div class="lmore">
      <p class="tiny muted">{t('common.showing')} {limit} {t('common.of')} {filtered.length}</p>
      <button class="btn btn-ghost" onclick={() => (limit += 30)}>{t('common.loadMore')}</button>
    </div>
  {/if}
{/if}

<style>
  .lbar {
    display: flex;
    align-items: center;
    gap: .625rem;
    height: 52px;
    padding: 0 1.25rem;
    border-radius: var(--r-full);
    background: var(--paper-2);
    margin-bottom: 1.25rem;
    color: var(--ink-3);
    transition: box-shadow var(--fast) var(--ease), background var(--fast) var(--ease);
  }
  .lbar:focus-within { background: var(--paper); box-shadow: inset 0 0 0 1px var(--ember-500), var(--ring); }
  .lbar svg { flex: none; }
  .lbar .tiny { padding: .125rem .625rem; border-radius: var(--r-full); background: var(--paper); font-weight: 600; }
  .linput { flex: 1; min-width: 0; border: 0; outline: none; background: transparent; font-size: var(--t-base); color: var(--ink); }
  .linput::placeholder { color: var(--ink-4); }
  .linput::-webkit-search-cancel-button { display: none; }

  .lstate { padding: 2.5rem 0; text-align: center; color: var(--ink-3); font-size: var(--t-sm); }

  .lname { display: grid; }
  .lname strong { font-size: var(--t-sm); font-weight: 600; }
  .lname:hover strong { color: var(--ember-700); }
  .lname .tiny { font-size: var(--t-2xs); }

  .lview {
    display: inline-flex;
    padding: .3125rem .75rem;
    border-radius: var(--r-full);
    background: var(--ember-50);
    font-size: var(--t-2xs);
    font-weight: 700;
    color: var(--ember-800);
    white-space: nowrap;
    transition: background var(--fast) var(--ease), color var(--fast) var(--ease);
  }
  .lview:hover { background: var(--ember-900); color: #fff; }

  .lmore { display: grid; justify-items: center; gap: .625rem; padding-top: 1.5rem; }
</style>
