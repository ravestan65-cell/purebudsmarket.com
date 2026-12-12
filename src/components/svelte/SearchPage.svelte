<script>
  /** Full search results page — reads ?q= and searches the region catalogue. */
  import { onMount } from 'svelte';
  import { href } from '../../lib/format.js';
  import PCard from './PCard.svelte';

  let { region, dict, popular = [] } = $props();

  const t = (k, vars) => {
    let s = dict[k] ?? k;
    if (vars) for (const [key, val] of Object.entries(vars)) s = s.replaceAll(`{${key}}`, val);
    return s;
  };

  let q = $state('');
  let rows = $state(null);
  let inputEl = $state(null);

  onMount(async () => {
    const sp = new URLSearchParams(location.search);
    q = sp.get('q') ?? '';
    try {
      const res = await fetch(`${region.prefix}/catalogue.json`);
      rows = await res.json();
    } catch {
      rows = [];
    }
    if (!q) inputEl?.focus();
  });

  function norm(s) {
    return String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
  }

  const needles = $derived(norm(q).split(/\s+/).filter((w) => w.length > 1));

  const results = $derived.by(() => {
    if (!rows || !needles.length) return [];
    return rows
      .map((r) => {
        const hay = norm(`${r.n} ${r.b} ${r.c} ${r.st} ${r.ty}`);
        let score = 0;
        for (const n of needles) {
          const at = hay.indexOf(n);
          if (at === -1) return null;
          score += at === 0 ? 12 : hay[at - 1] === ' ' ? 8 : 3;
        }
        return { r, score: score * (r.ft ? 1.15 : 1) };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.r);
  });

  function submit(e) {
    e.preventDefault();
    const url = new URL(location.href);
    url.searchParams.set('q', q);
    history.replaceState(null, '', url);
  }
</script>

<form class="qbar" onsubmit={submit}>
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
       stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
    <circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>
  </svg>
  <input bind:this={inputEl} bind:value={q} class="qinput" type="search"
         placeholder={t('common.searchLong')} aria-label={t('search.title')} autocomplete="off" />
  <button class="btn" type="submit">{t('nav.search')}</button>
</form>

{#if rows === null}
  <p class="muted qstate">{t('common.loading')}</p>
{:else if !needles.length}
  <div class="qhint">
    <p class="qlabel">{t('search.popular')}</p>
    <div class="qchips">
      {#each popular as term}
        <button class="pill" onclick={() => (q = term)}>{term}</button>
      {/each}
    </div>
  </div>
{:else if results.length === 0}
  <div class="qnone">
    <h2 class="h3">{t('search.none', { q })}</h2>
    <p class="muted">{t('search.noneHelp')}</p>
    <a class="btn" href={href(region, 'shop')}>{t('nav.shopAll')}</a>
  </div>
{:else}
  <p class="qcount">
    <strong>{results.length}</strong> {t('common.results')} — {t('search.resultsFor', { q })}
  </p>
  <div class="pgrid">
    {#each results.slice(0, 48) as row (row.s)}
      <PCard {row} {region} {dict} />
    {/each}
  </div>
  {#if results.length > 48}
    <p class="qmore tiny muted">{t('common.showing')} 48 {t('common.of')} {results.length}</p>
  {/if}
{/if}

<style>
  /* one big search pill with the button inside it */
  .qbar {
    display: flex;
    align-items: center;
    gap: .75rem;
    min-height: 64px;
    padding: .5rem .5rem .5rem 1.375rem;
    border-radius: var(--r-full);
    background: var(--paper);
    box-shadow: inset 0 0 0 1px var(--line-2), var(--shadow-sm);
    margin-bottom: 1.75rem;
    color: var(--ember-700);
    transition: box-shadow var(--fast) var(--ease);
  }
  .qbar:focus-within { box-shadow: inset 0 0 0 1px var(--ember-500), var(--ring), var(--shadow-sm); }
  .qbar > svg { flex: none; }
  .qbar .btn { flex: none; min-height: 48px; }
  .qinput {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: none;
    font-family: var(--font-display);
    font-size: clamp(1.0625rem, 2vw, 1.25rem);
    font-weight: 700;
    letter-spacing: -.015em;
    background: transparent;
    color: var(--ink);
  }
  .qinput::placeholder { color: var(--ink-4); font-weight: 600; }
  .qinput::-webkit-search-cancel-button { display: none; }

  .qstate, .qmore { padding-block: 2rem; text-align: center; font-size: var(--t-sm); }
  .qmore { font-weight: 600; }
  .qhint { padding-block: .5rem 2rem; }
  .qlabel {
    font-size: var(--t-3xs);
    font-weight: 700;
    letter-spacing: .16em;
    text-transform: uppercase;
    color: var(--ink-3);
    margin-bottom: .75rem;
  }
  .qchips { display: flex; flex-wrap: wrap; gap: .5rem; }
  .qchips :global(.pill) { padding: .5625rem 1.125rem; font-size: var(--t-sm); font-weight: 600; color: var(--ink); }
  .qchips :global(.pill:hover) { background: var(--ember-900); color: #fff; border-color: var(--ember-900); }

  .qnone {
    display: grid; justify-items: center; gap: .75rem;
    padding: clamp(2.5rem, 7vw, 5rem) 1.5rem;
    text-align: center;
    border-radius: var(--r-xl);
    background: var(--paper);
  }
  .qnone .btn { margin-top: .5rem; }

  .qcount {
    margin-bottom: 1rem;
    font-size: var(--t-sm);
    color: var(--ink-3);
  }
  .qcount strong {
    font-family: var(--font-display);
    font-size: var(--t-lg);
    font-weight: 700;
    letter-spacing: -.02em;
    color: var(--ink);
    margin-right: .25rem;
  }

  @media (max-width: 520px) {
    .qbar { padding-left: 1rem; }
    .qbar .btn { padding-inline: 1rem; }
  }
</style>
