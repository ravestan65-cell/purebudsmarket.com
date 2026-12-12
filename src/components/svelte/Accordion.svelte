<script>
  /** FAQ accordion with a live keyword filter across all groups. */
  let { groups, dict, showFilter = true } = $props();

  const t = (k) => dict[k] ?? k;

  let query = $state('');
  let openKey = $state(null);

  const filtered = $derived.by(() => {
    const n = query.trim().toLowerCase();
    if (!n) return groups;
    return groups
      .map((g) => ({ ...g, items: g.items.filter((i) => `${i.q} ${i.a}`.toLowerCase().includes(n)) }))
      .filter((g) => g.items.length);
  });

  const hits = $derived(filtered.reduce((n, g) => n + g.items.length, 0));
</script>

{#if showFilter}
  <div class="fqbar">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
         stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>
    </svg>
    <input class="fqinput" type="search" bind:value={query}
           placeholder={t('common.searchPlaceholder')} aria-label={t('faq.title')} />
    {#if query.trim()}
      <span class="tiny muted">{hits} {t('common.results')}</span>
    {/if}
  </div>
{/if}

{#if filtered.length === 0}
  <p class="fqnone">{t('common.noResults')}</p>
{/if}

{#each filtered as group (group.id)}
  <section class="fqgroup">
    <h2 class="h4 fqh" id={`faq-${group.id}`}>{group.label}</h2>
    <div class="fqlist">
      {#each group.items as item, i}
        {@const key = `${group.id}-${i}`}
        <div class="fqitem" class:on={openKey === key}>
          <h3>
            <button class="fqq" aria-expanded={openKey === key}
                    onclick={() => (openKey = openKey === key ? null : key)}>
              <span>{item.q}</span>
              <span class="fqtog" aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                     stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
                     stroke-linejoin="round"><path d="M5 12h14"/><path class="fqtog-v" d="M12 5v14"/></svg>
              </span>
            </button>
          </h3>
          {#if openKey === key}
            <div class="fqa"><p>{item.a}</p></div>
          {/if}
        </div>
      {/each}
    </div>
  </section>
{/each}

<style>
  .fqbar {
    display: flex;
    align-items: center;
    gap: .625rem;
    height: 52px;
    padding: 0 1.25rem;
    border-radius: var(--r-full);
    background: var(--paper);
    box-shadow: inset 0 0 0 1px var(--line-2), var(--shadow-xs);
    margin-bottom: 2rem;
    color: var(--ink-3);
    transition: box-shadow var(--fast) var(--ease);
  }
  .fqbar:focus-within { box-shadow: inset 0 0 0 1px var(--ember-500), var(--ring); }
  .fqbar svg { flex: none; }
  .fqbar .tiny { white-space: nowrap; padding: .125rem .625rem; border-radius: var(--r-full); background: var(--paper-2); font-weight: 600; }
  .fqinput { flex: 1; min-width: 0; border: 0; outline: none; background: transparent; font-size: var(--t-base); color: var(--ink); }
  .fqinput::placeholder { color: var(--ink-4); }
  .fqinput::-webkit-search-cancel-button { display: none; }

  .fqnone { padding: 2rem; border-radius: var(--r-xl); background: var(--paper); text-align: center; color: var(--ink-3); font-size: var(--t-sm); }

  .fqgroup + .fqgroup { margin-top: 2.5rem; }
  .fqh {
    margin-bottom: 1rem;
    font-size: clamp(1.25rem, 2vw, 1.5rem);
    letter-spacing: -.025em;
  }

  .fqlist { display: grid; gap: .5rem; }
  .fqitem {
    border-radius: var(--r-lg);
    background: var(--paper);
    transition: box-shadow var(--mid) var(--ease);
  }
  .fqitem:hover { box-shadow: var(--shadow-sm); }
  .fqitem.on { box-shadow: var(--shadow); }
  .fqq {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    width: 100%;
    padding: 1.125rem 1.25rem 1.125rem 1.5rem;
    text-align: left;
    font-size: var(--t-base);
    font-weight: 600;
    line-height: 1.45;
    color: var(--ink);
    border-radius: var(--r-lg);
  }
  .fqtog {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    flex: none;
    border-radius: var(--r-btn);
    background: var(--paper-2);
    color: var(--ink-2);
    transition: background var(--fast) var(--ease), color var(--fast) var(--ease), transform var(--mid) var(--ease);
  }
  .fqtog-v { transition: opacity var(--fast) var(--ease); }
  .fqq:hover .fqtog { background: var(--ember-50); color: var(--ember-800); }
  .fqitem.on .fqtog { background: var(--ember-900); color: #fff; transform: rotate(180deg); }
  .fqitem.on .fqtog-v { opacity: 0; }
  .fqa { padding: 0 4.5rem 1.375rem 1.5rem; }
  .fqa p { font-size: var(--t-sm); line-height: 1.75; color: var(--ink-2); max-width: 72ch; }
  @media (max-width: 560px) { .fqa { padding-right: 1.5rem; } }
</style>
