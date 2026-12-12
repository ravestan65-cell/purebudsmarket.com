import type { APIRoute } from 'astro';
import { getRegion, regionPaths } from '../../config/regions';
import { localise, productsFor } from '../../data/products';
import { cardSpecs, sizeLabel } from '../../data/specs';

/**
 * Compact catalogue for the client-side shop filters — one file per region,
 * fetched once and reused across the shop, every category and every collection.
 * Field names are short on purpose; the payload is downloaded by every shopper.
 */
export function getStaticPaths() {
  return regionPaths();
}

export const GET: APIRoute = ({ params }) => {
  const region = getRegion(params.region as string | undefined);
  const rows = productsFor(region).map((p) => {
    const l = localise(p, region.lang);
    return {
      s: p.slug,
      n: p.name,
      b: p.brand,
      c: p.category,
      sc: p.subcategory,
      tg: p.tags,
      st: p.strainType,
      ty: l.typeLine,
      // the two chip labels the card prints, already translated
      sn: l.strainName || null,
      fm: p.subtype ?? l.categoryName,
      e: p.effects,
      f: p.flavours,
      p: p.price,
      cp: p.compareAt,
      t: p.thc,
      cb: p.cbd,
      r: p.rating,
      rc: p.reviewCount,
      i: p.image,
      ns: p.inStock,
      nw: p.isNew,
      sl: p.onSale,
      ft: p.featured,
      // the spec pills the card prints, derived once at build time so the
      // browser never has to parse supplier prose
      sp: cardSpecs(p, 4).filter((s) => s !== p.subtype).slice(0, 3),
      vc: p.variants.length,
      vi: p.variants[0].id,
      vl: p.variants[0].label,
      // shopper-readable size; `vl` stays the raw id the cart is keyed on
      vs: sizeLabel(p.variants[0].label),
      mq: Math.max(1, Math.min(p.stock, 20)),
      w: Math.round(p.weight * 1000) / 1000,
    };
  });

  return new Response(JSON.stringify(rows), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
