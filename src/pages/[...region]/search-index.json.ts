import type { APIRoute } from 'astro';
import { getRegion, regionPaths } from '../../config/regions';
import { localise, productsFor } from '../../data/products';
import { useTranslations } from '../../i18n';
import { LEGAL_DOCS, POSTS, L } from '../../data/content';

/** Search index for the header overlay and the /search page — one per region. */
export function getStaticPaths() {
  return regionPaths();
}

export const GET: APIRoute = ({ params }) => {
  const region = getRegion(params.region as string | undefined);
  const t = useTranslations(region.lang);
  const lang = region.lang;

  const products = productsFor(region).map((p) => ({
    s: p.slug,
    n: p.name,
    b: p.brand,
    c: p.category,
    st: `${p.strainType} ${localise(p, lang).typeLine} ${p.subtype ?? ''} ${p.subcategory ?? ''} ${p.tags.join(' ')}`.replace(/\s+/g, ' ').trim(),
    p: p.price,
    i: p.image,
    f: p.featured,
  }));

  const articles = POSTS.map((post) => ({
    s: post.slug,
    n: L(post.title, lang),
    e: L(post.excerpt, lang),
  }));

  const pages = [
    { s: 'shop', n: t('nav.shopAll') },
    { s: 'blog', n: t('blog.title') },
    { s: 'about', n: t('about.title') },
    { s: 'contact', n: t('contact.title') },
    { s: 'faq', n: t('faq.title') },
    { s: 'wholesale', n: t('wholesale.title') },
    { s: 'lab-reports', n: t('lab.title') },
    { s: 'how-to-order', n: t('nav.howToOrder') },
    { s: 'account', n: t('account.title') },
    { s: 'wishlist', n: t('wishlist.title') },
    { s: 'cart', n: t('cart.title') },
    ...LEGAL_DOCS.map((d) => ({ s: `legal/${d.slug}`, n: L(d.title, lang) })),
  ];

  return new Response(JSON.stringify({ products, articles, pages }), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
