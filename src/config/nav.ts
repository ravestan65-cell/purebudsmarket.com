/**
 * Navigation model — one source of truth for the desktop mega menu, the mobile
 * off-canvas menu, the footer and the sitemap.
 *
 * The licensed-menu categories lead the bar with a panel each; the original
 * shops are grouped behind Wellness, Seeds, Gear and More shops.
 */

import type { Region } from './regions';
import { url } from './regions';
import type { Translator } from '../i18n';
import {
  CATEGORIES, COLLECTIONS, STRAIN_TYPES, tx,
  type Category, type Subcategory,
} from '../data/taxonomy';
import { PRODUCTS, SUBCATEGORY_COUNTS, subcategoryImage } from '../data/products';

const CATEGORY_COUNTS = new Map<string, number>();
const STRAIN_COUNTS = new Map<string, number>();
for (const p of PRODUCTS) {
  CATEGORY_COUNTS.set(p.category, (CATEGORY_COUNTS.get(p.category) ?? 0) + 1);
  if (p.strainType) STRAIN_COUNTS.set(`${p.category}:${p.strainType}`, (STRAIN_COUNTS.get(`${p.category}:${p.strainType}`) ?? 0) + 1);
}

export interface NavLink {
  label: string;
  href: string;
  note?: string;
  badge?: string;
  /** <Icon/> key — renders a tile beside the label in the mega menu. */
  icon?: string;
  /** Product thumbnail shown beside the label in the mega menu. */
  image?: string;
  /** Product count, printed muted after the label. */
  count?: number;
}

export interface NavColumn {
  title: string;
  links: NavLink[];
}

export interface NavItem {
  label: string;
  href: string;
  /** Present when the item opens a mega menu. */
  columns?: NavColumn[];
  /** Optional promoted card inside the mega menu. */
  promo?: { title: string; text: string; href: string; cta: string; image?: string };
}

/** Longest list a mega-menu column shows before handing over to "View all". */
const COL_MAX = 9;

const cat = (id: string): Category => CATEGORIES.find((c) => c.id === id)!;

/**
 * The bar, left to right:
 *   Shop all · Flower · Pre-rolls · Vapes · Concentrates · Edibles · Wellness
 *   · Seeds · Gear · More · Help
 *
 * The six licensed-menu categories each get their own panel (subcategory
 * columns with thumbnails + a strain column). The Zamnesia shops are grouped
 * under Wellness, Seeds, Gear and More so the bar stays one calm line.
 */
export function buildNav(region: Region, t: Translator, categoryImage?: (id: string) => string): NavItem[] {
  const lang = region.lang;
  const catHref = (c: Category) => url(region, `category/${c.slug}`);
  const count = (slug: string) => SUBCATEGORY_COUNTS.get(slug) ?? 0;
  const catCount = (c: Category) => CATEGORY_COUNTS.get(c.id) ?? 0;

  const subLink = (c: Category, s: Subcategory, withImage = true): NavLink => ({
    label: tx(s.name, lang),
    href: url(region, `category/${c.slug}/${s.slug}`),
    image: withImage ? subcategoryImage(s.slug) : undefined,
    count: count(s.slug),
  });

  /** Cap a column and close it with a "View all" link. */
  const capped = (c: Category, links: NavLink[]): NavLink[] =>
    links.length > COL_MAX
      ? [...links.slice(0, COL_MAX - 1), { label: `${t('nav.viewAllIn')} ${tx(c.name, lang)}`, href: catHref(c) }]
      : links;

  /** A category's non-empty subcategories as columns (one per taxonomy group). */
  const columnsOf = (c: Category, withImage = true, title?: string): NavColumn[] => {
    const live = c.subcategories.filter((s) => count(s.slug) > 0);
    if (c.groups) {
      return Object.entries(c.groups).map(([g, gt]) => ({
        title: tx(gt, lang),
        links: capped(c, live.filter((s) => s.group === g).map((s) => subLink(c, s, withImage))),
      })).filter((col) => col.links.length);
    }
    return [{ title: title ?? tx(c.name, lang), links: capped(c, live.map((s) => subLink(c, s, withImage))) }];
  };

  /** "Indica / Sativa / Hybrid / CBD" filtered into a category. */
  const strainColumn = (c: Category): NavColumn => ({
    title: 'By strain',
    links: [
      ...STRAIN_TYPES
        .map((st) => ({
          label: tx(st.name, lang),
          href: `${catHref(c)}?strain=${st.id}`,
          count: STRAIN_COUNTS.get(`${c.id}:${st.id}`) ?? 0,
          icon: 'leaf',
        }))
        .filter((l) => l.count > 0),
      { label: `${t('nav.viewAllIn')} ${tx(c.name, lang)}`, href: catHref(c) },
    ],
  });

  const promoOf = (c: Category) => ({
    title: tx(c.name, lang),
    text: tx(c.blurb, lang),
    href: catHref(c),
    cta: `${t('nav.viewAllIn')} ${tx(c.name, lang)} · ${catCount(c).toLocaleString(region.locale)}`,
    image: categoryImage?.(c.id),
  });

  /** A licensed-menu category with its own panel. */
  const menuItem = (id: string): NavItem => {
    const c = cat(id);
    return {
      label: tx(c.name, lang),
      href: catHref(c),
      columns: [...columnsOf(c), strainColumn(c)],
      promo: promoOf(c),
    };
  };

  /** A column that lists whole categories, each with its thumbnail and count. */
  const catLinks = (ids: string[]): NavLink[] => ids.map((id) => {
    const c = cat(id);
    return { label: tx(c.name, lang), href: catHref(c), image: categoryImage?.(c.id), count: catCount(c) };
  });

  const seeds = cat('seeds');
  const wellness = cat('wellness');
  const health = cat('healthshop');

  return [
    // 1 — everything, grouped
    {
      label: t('nav.shop'),
      href: url(region, 'shop'),
      columns: [
        { title: 'Cannabis', links: catLinks(['flower', 'prerolls', 'vapes', 'concentrates', 'edibles', 'wellness']) },
        { title: 'Seeds & growing', links: catLinks(['seeds', 'growshop', 'mushrooms']) },
        { title: 'Gear & devices', links: catLinks(['vaporizers', 'headshop', 'merch']) },
        { title: 'Wellness & botanicals', links: catLinks(['healthshop', 'smartshop']) },
        {
          title: t('nav.featured'),
          links: COLLECTIONS.map((c) => ({ label: tx(c.name, lang), href: url(region, `collection/${c.id}`) })),
        },
      ],
      promo: {
        title: t('home.newIn'),
        text: t('home.newInSub'),
        href: url(region, 'collection/new-arrivals'),
        cta: t('common.viewAll'),
        image: categoryImage?.('flower'),
      },
    },

    // 2–6 — the licensed menu, one panel each
    menuItem('flower'),
    menuItem('prerolls'),
    menuItem('vapes'),
    menuItem('concentrates'),
    menuItem('edibles'),

    // 7 — tinctures & topicals beside the supplement shop
    {
      label: 'Wellness',
      href: catHref(wellness),
      columns: [
        ...columnsOf(wellness, true, tx(wellness.name, lang)),
        ...columnsOf(health, false).map((col) => ({ ...col, title: `${tx(health.name, lang)} · ${col.title}` })),
      ],
      promo: promoOf(wellness),
    },

    // 8 — seeds
    {
      label: tx(seeds.name, lang).replace(/^Cannabis /, ''),
      href: catHref(seeds),
      columns: [
        ...columnsOf(seeds, false),
        {
          title: 'By strain',
          links: STRAIN_TYPES.map((st) => ({ label: tx(st.name, lang), href: `${catHref(seeds)}?strain=${st.id}`, icon: 'leaf' })),
        },
      ],
      promo: promoOf(seeds),
    },

    // 9 — hardware
    {
      label: 'Gear',
      href: catHref(cat('headshop')),
      columns: [
        ...columnsOf(cat('vaporizers'), true),
        ...columnsOf(cat('headshop'), false).slice(0, 2),
        { title: tx(cat('merch').name, lang), links: catLinks(['merch']) },
      ],
      promo: promoOf(cat('headshop')),
    },

    // 10 — the remaining shops
    {
      label: 'More shops',
      href: url(region, 'shop'),
      columns: [
        { title: tx(cat('mushrooms').name, lang), links: capped(cat('mushrooms'), columnsOf(cat('mushrooms'), false).flatMap((c) => c.links)) },
        { title: tx(cat('smartshop').name, lang), links: capped(cat('smartshop'), columnsOf(cat('smartshop'), false).flatMap((c) => c.links)) },
        { title: tx(cat('growshop').name, lang), links: capped(cat('growshop'), columnsOf(cat('growshop'), false).flatMap((c) => c.links)) },
        {
          title: t('nav.featured'),
          links: [
            { label: t('nav.new'), href: url(region, 'collection/new-arrivals') },
            { label: t('nav.deals'), href: url(region, 'collection/deals') },
            { label: t('nav.blog'), href: url(region, 'blog') },
          ],
        },
      ],
    },

    // 11 — support
    {
      label: t('nav.help'),
      href: url(region, 'faq'),
      columns: [
        {
          title: t('nav.help'),
          links: [
            { label: t('nav.faq'), href: url(region, 'faq') },
            { label: t('nav.howToOrder'), href: url(region, 'how-to-order') },
            { label: t('nav.shipping'), href: url(region, 'legal/shipping-policy') },
            { label: t('nav.returns'), href: url(region, 'legal/returns-refunds') },
            { label: t('nav.trackOrder'), href: url(region, 'account') },
          ],
        },
        {
          title: t('footer.company'),
          links: [
            { label: t('nav.about'), href: url(region, 'about') },
            { label: t('nav.contact'), href: url(region, 'contact') },
            { label: t('nav.wholesale'), href: url(region, 'wholesale') },
            { label: t('nav.blog'), href: url(region, 'blog') },
          ],
        },
        {
          title: t('nav.legal'),
          links: [
            { label: t('nav.compliance'), href: url(region, 'legal/compliance') },
            { label: t('nav.legal'), href: url(region, 'legal') },
          ],
        },
      ],
    },
  ];
}

/** Footer link columns. */
export function buildFooter(region: Region, t: Translator): NavColumn[] {
  const lang = region.lang;
  return [
    {
      title: 'Cannabis',
      links: [
        ...CATEGORIES.filter((c) => c.zid >= 9000).map((c) => ({
          label: tx(c.name, lang),
          href: url(region, `category/${c.slug}`),
        })),
        { label: t('nav.deals'), href: url(region, 'collection/deals') },
      ],
    },
    {
      title: t('footer.shop'),
      links: [
        { label: t('nav.shopAll'), href: url(region, 'shop') },
        ...CATEGORIES.filter((c) => c.zid < 9000).map((c) => ({
          label: tx(c.name, lang),
          href: url(region, `category/${c.slug}`),
        })),
      ],
    },
    {
      title: t('footer.company'),
      links: [
        { label: t('nav.about'), href: url(region, 'about') },
        { label: t('nav.blog'), href: url(region, 'blog') },
        { label: t('nav.wholesale'), href: url(region, 'wholesale') },
        { label: t('nav.contact'), href: url(region, 'contact') },
      ],
    },
    {
      title: t('footer.support'),
      links: [
        { label: t('nav.faq'), href: url(region, 'faq') },
        { label: t('nav.howToOrder'), href: url(region, 'how-to-order') },
        { label: t('nav.shipping'), href: url(region, 'legal/shipping-policy') },
        { label: t('nav.returns'), href: url(region, 'legal/returns-refunds') },
        { label: t('nav.account'), href: url(region, 'account') },
        { label: t('nav.wishlist'), href: url(region, 'wishlist') },
      ],
    },
  ];
}
