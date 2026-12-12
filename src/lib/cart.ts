/**
 * Cart store — shared by every Svelte island on the page.
 *
 * Vite hoists this module into a single chunk, so `<CartDrawer/>`,
 * `<AddToCart/>` and the header badge all read the same instance even though
 * Astro hydrates them independently.
 *
 * Prices are stored in catalogue base units and displayed 1:1 as EUR, so a
 * cart survives a region switch without silently changing value.
 */

import { writable, derived, get } from 'svelte/store';

const KEY = 'eld.cart.v1';

export interface CartLine {
  /** product slug + variant id — the line identity */
  id: string;
  slug: string;
  name: string;
  brand: string;
  image: string;
  category: string;
  variantId: string;
  variantLabel: string;
  /** base price, catalogue units */
  price: number;
  qty: number;
  maxQty: number;
}

function load(): CartLine[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((l) => l && typeof l.id === 'string') : [];
  } catch {
    return [];
  }
}

export const cart = writable<CartLine[]>(load());

if (typeof window !== 'undefined') {
  cart.subscribe((lines) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(lines));
    } catch {
      /* quota or private mode — cart stays in memory for this session */
    }
  });

  // keep multiple tabs in sync
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) cart.set(load());
  });
}

export const cartCount = derived(cart, ($c) => $c.reduce((n, l) => n + l.qty, 0));
export const cartSubtotal = derived(cart, ($c) => $c.reduce((n, l) => n + l.price * l.qty, 0));

/** Opens the slide-out cart drawer. */
export const drawerOpen = writable(false);
/** Line most recently added — the drawer highlights it. */
export const lastAdded = writable<CartLine | null>(null);

export function addToCart(line: Omit<CartLine, 'id' | 'qty'>, qty = 1) {
  const id = `${line.slug}::${line.variantId}`;
  cart.update((lines) => {
    const found = lines.find((l) => l.id === id);
    if (found) {
      found.qty = Math.min(found.qty + qty, line.maxQty || 99);
      return [...lines];
    }
    return [...lines, { ...line, id, qty: Math.min(qty, line.maxQty || 99) }];
  });
  lastAdded.set(get(cart).find((l) => l.id === id) ?? null);
  drawerOpen.set(true);
}

export function setQty(id: string, qty: number) {
  cart.update((lines) => {
    if (qty <= 0) return lines.filter((l) => l.id !== id);
    return lines.map((l) => (l.id === id ? { ...l, qty: Math.min(qty, l.maxQty || 99) } : l));
  });
}

export function removeLine(id: string) {
  cart.update((lines) => lines.filter((l) => l.id !== id));
}

export function clearCart() {
  cart.set([]);
}

/* ------------------------------------------------------------ promo codes */

export interface Promo { code: string; percent: number; label: string; }

/** Demo promotion table — swap for your commerce backend's rules. */
const PROMOS: Promo[] = [
  { code: 'WELCOME10', percent: 10, label: 'Welcome offer' },
  { code: 'VLR15', percent: 15, label: 'Member pricing' },
  { code: 'HARVEST20', percent: 20, label: 'Harvest drop' },
];

export const promo = writable<Promo | null>(null);

export function applyPromo(code: string): boolean {
  const hit = PROMOS.find((p) => p.code === code.trim().toUpperCase());
  promo.set(hit ?? null);
  return Boolean(hit);
}
