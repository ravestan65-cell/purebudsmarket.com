/** Wishlist store — slug-only, persisted to localStorage. */

import { writable } from 'svelte/store';

const KEY = 'eld.wishlist.v1';

function load(): string[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((s) => typeof s === 'string') : [];
  } catch {
    return [];
  }
}

export const wishlist = writable<string[]>(load());

if (typeof window !== 'undefined') {
  wishlist.subscribe((slugs) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(slugs));
    } catch {
      /* ignore */
    }
  });
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) wishlist.set(load());
  });
}

export function toggleWish(slug: string) {
  wishlist.update((s) => (s.includes(slug) ? s.filter((x) => x !== slug) : [...s, slug]));
}
