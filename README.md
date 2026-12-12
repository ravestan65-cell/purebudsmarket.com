# Pure Buds Market

A USA cannabis dispensary storefront — **Astro 5 + Svelte 5**, statically
generated. One market, one language, one currency: United States, English, USD.

```bash
npm install
npm run dev       # http://localhost:4321
npm run build     # static output in dist/
npm run preview   # serve the build locally
```

---

## What's in the box

| | |
|---|---|
| **Market** | United States only, USD, at the site root. No other market exists in the codebase. |
| **Language** | English only. There is one dictionary and no translation layer. |
| **Products** | ~4,900 real Zamnesia products, 8 shops, 130 subcategories |
| **Pages built** | ~1,050 static HTML files (8s cold build) |
| **Legal documents** | 14, 177 sections |
| **Journal articles** | 6, written for the US market |
| **FAQ** | 30 questions |
| **Server code** | None — fully static, no Worker |
| **JS shipped** | ~40 kB gzipped, only on pages that need it |
| **Page weight** | ~19 kB gzipped for a product page |

---

## Architecture

### One page file → every region

Every route lives under `src/pages/[...region]/`. Astro's rest parameter matches
**zero** segments as well as one, so a single file generates both the root
English storefront and all twelve prefixed markets:

```
src/pages/[...region]/shop.astro
  → /shop  /de/shop  /fr/shop  /es/shop … /za/shop
```

`getStaticPaths()` calls `regionPaths()` from `src/config/regions.ts`. Add a
market there and every page, sitemap entry and hreflang tag follows
automatically — no page files change.

### Region configuration

`src/config/regions.ts` is the single source of truth per market: URL prefix,
BCP-47 locale, currency + symbol placement, sales-tax rate, free
shipping threshold, shipping fee, delivery window, minimum age and the
compliance note shown in the footer and on product pages.

Catalogue prices are stored **once, in USD,** and rendered as-is, so a
cart survives a region switch without silently changing value.

### Translation

`src/i18n/ui.ts` holds ~270 UI strings. English defines the key set; the other
six languages are `Partial` of it, so a missing key falls back to English rather
than breaking the build.

```astro
const t = useTranslations(region.lang);
t('common.addToCart')
t('age.title', { age: region.minAge })
```

**Passing strings to Svelte islands:** use `dictSubset(lang, [...])`, never the
full dictionary. Astro serialises every island prop into the HTML — handing all
eight islands the complete catalogue cost 222 kB per page. Prefix-filtered
subsets brought the homepage from 370 kB to 173 kB.

### Product copy is generated, not translated

Supplier descriptions arrive in English only. Rather than shipping English copy
into six other storefronts, `localise()` in `src/data/products.ts` composes a
genuine localised description per language from translated taxonomy terms:

> **de** — 710 Labs Rambutan #1 x Melon Soda #24 ist ein Produkt vom Typ Hybrid
> aus unserem Sortiment Konzentrate mit gemessenen 61,8 % THC. Häufig
> beschriebene Wirkung: entspannt und euphorisch. Aromanoten: erdig und süß.

Decimal separators, French spacing before colons, Italian euphonic *ed* and
Spanish *e* are all handled. The original supplier text still appears on the
product page under a clearly-labelled "Supplier description" heading noting it
is reproduced in English, unedited.

### Islands

Nine Svelte components, hydrated only where used:

| Island | Loads | Purpose |
|---|---|---|
| `AgeGate` | `load` | 21+ gate, 30-day remember, focus trap |
| `CartDrawer` | `idle` | Drawer **+ delegated add-to-cart for the whole page** |
| `SearchOverlay` | `idle` | ⌘K / `/` instant search over a per-region index |
| `RegionSwitcher` | `idle` | Keeps you on the same page across markets |
| `MobileNav` | `idle` | Off-canvas menu |
| `ShopFilters` + `ShopGrid` | `idle` | Sidebar + results, sharing one store |
| `ProductPanel` | `load` | Variant picker, quantity, add to cart |
| `CheckoutFlow` | `load` | Three-step checkout |
| `Accordion`, `ContactForm`, `NewsletterForm`, `LabReports`, `WishlistPage`, `SearchPage`, `AccountPanel`, `OrderConfirm` | `visible` / `load` | Page-specific |

**Product cards ship zero JavaScript.** Add-to-cart and wishlist buttons are
plain HTML carrying a `data-add` / `data-wish` payload; a single delegated
listener inside `CartDrawer` handles every card on the page. A 24-product grid
costs one island, not twenty-four.

### Shop filtering is progressive

Astro server-renders the first 24 products into `#eld-ssr-grid` — real HTML,
fully indexable, works with JavaScript disabled. `ShopGrid` only takes the grid
over once the visitor actually touches a filter or sort control, at which point
it hides the server-rendered block. The catalogue is fetched once from
`/[region]/catalogue.json` and shared across the shop, every category and every
collection page.

Filters sync to the URL (`/shop?strain=indica&effect=relaxed`), so filtered
views are shareable and survive a reload.

---

## The catalogue

The catalogue is the client's own: every product on **zamnesia.com**, in its
real shop tree. Two scripts, run in order:

```bash
node scripts/scrape-zamnesia.mjs     # pulls the live site into ~/Downloads/zamnesia-scrape/
node scripts/import-products.mjs     # writes src/data/catalogue.json + category-copy.json
```

### Scraping

`scrape-zamnesia.mjs` walks the sitemap (about 5,000 products, 240 category
listings). Listings give subcategory membership, "New" badges and the
category's own intro paragraph; product pages give name, brand, USD prices,
pack-size combinations and stock, the short bullets, the long description,
the full data sheet (Genetics, THC, Flowering Time, Yield…), the gallery and
the aggregate rating. Review text is deliberately not captured. It is
resumable and gentle (four in flight, a pause between requests).

### Classification

`import-products.mjs` lands every product in exactly one of the eight shops
(`category`) and one subcategory (`subcategory`), and tags it with every other
listing it appears in (`tags`), so the storefront can filter on both:

| Shop | Subcategories | Example tags |
|---|---|---|
| Cannabis seeds | feminized · autoflowering · regular · F1 · CBD | high-thc-strains, cup-winners, haze-seeds |
| Headshop | bongs · pipes · grinders · papers · storage … | raw, us-products |
| Vaporizers | devices · spare parts & accessories | — |
| Shroomshop | grow kits · truffles · spores · supplies | — |
| Smartshop | kratom · kanna · microdosing · herbs … | — |
| Healthshop | by goal (sleep, mood…) and by type (CBD, vitamins…) | — |
| Growshop | tents · LED · nutrients · propagation · plant seeds | — |
| Merchandise | all merchandise | — |

For seeds the subcategory comes from the data sheet (Flowering Type / Sex),
because Zamnesia's own breadcrumb points at the seed bank; the seed bank
becomes the `brand`. Strain type, THC, effects and flavours are only set when
the data sheet states them. Products in any of Zamnesia's Top 10 lists are
`featured`; anything with a "New" badge is `isNew`.

The taxonomy the importer reads (ids, slugs, Zamnesia category numbers) lives
in `src/data/taxonomy.ts` — edit it there and re-run the importer.

### Prices and media

Prices are USD, tax included, exactly as listed; the one live market prices
1:1 on the catalogue figures so nothing is converted. A product's own reduction is carried as
`compareAt`. `SITE_DISCOUNT` in `src/data/products.ts` is 0.

Product photos are **hot-linked from zamnesia.com** (the client's own CDN, no
anti-bot layer); nothing is mirrored into `public/images/products/`, and
`src/data/images.json` is empty. `scripts/harvest-images.mjs` +
`image-manifest.mjs` are still here if a mirror is ever wanted.

---

## Design system

`src/styles/global.css` — design system v3, "Ember". No framework, no utility
classes. Four ideas hold it together:

- **No radius.** Every surface is a rectangle — cards, buttons, inputs, tags,
  drawers, avatars. The `--r-*` scale still exists so nothing has to be
  rewritten, but every value is `0`. Structure comes from hairlines: product
  grids (`.pgrid`, `.grid-hair`, `.blocks`) are 1px-gapped tiles on a
  line-coloured background, so the grid itself draws the borders.
- **One hot colour.** `--ember-*` (tangerine) is the brand and the only
  saturated colour that appears at scale. `--cobalt-*` carries commerce —
  prices, add-to-bag, links, in-stock — so money never reads as decoration.
  `--lemon-*` is reserved for highlights: badges, the deals tile, the age mark.
  Nothing on the site is green. The v2 names (`--leaf-*`, `--sun-*`,
  `--grape-*`, `--brand-*`, `--accent-*`) survive as aliases onto the new hues.
- **Density.** 14px body, 12–13px UI, tight section rhythm, five-up product
  grids (`.pgrid`), two-line clamped card titles so rows align. Detail is the
  aesthetic: every stated figure is set in mono like a data sheet.
- **Type trio.** **Archivo** for display (wide, blunt, sits well in caps),
  **Inter** for text, **IBM Plex Mono** for figures, labels and eyebrows. One
  Google Fonts request, `display=swap`, only the weights in use.

Also built in: strain colour-coding (`--indica-*` / `--sativa-*` / `--hybrid-*` /
`--cbd-*`, plus the `.sw` square swatch) used identically on cards, PDP and
filters; `.kv` key/value rows and `.stat-tile` for spec sheets; `.subnav` for
sticky in-page anchors; WCAG AA on every text/background pair at its intended
size; reduced-motion, print styles, focus-visible rings and a skip link.

Two things worth knowing before editing:

- **`.blocks` and `.grid-hair` are hairline meshes.** Children get no border of
  their own; the 1px gap on a `--line` background draws it. A product card
  placed outside such a grid needs `.pcard-bordered`.
- **Overlays state their colours outright.** The cart drawer, search panel and
  mobile menu paint over the page but are DOM descendants of whichever bar
  opened them — including the dark utility bar. Any of them that inherits
  `color` ends up with grey text on white.

Product-card CSS lives in `global.css` rather than the component, because both
the Astro card (`ProductCard.astro`) and the Svelte card (`PCard.svelte`) render
it — Astro scopes component styles, which would break the client-rendered twin.

---

## Recent-order notifications

A bottom-left social-proof toast (`RecentPurchases.svelte`), mounted once in
`Base.astro`. It cycles a sample of the live catalogue: real product name, image,
localised price, and a link to the real product page.

- **Suppressed on `noindex` routes** — cart, checkout, account, order
  confirmation. Social proof belongs on the way *into* a basket; once someone is
  entering an address it is a distraction that costs conversions.
- **Bottom-left on purpose** — live chat owns bottom-right. `z-index: 70` keeps
  it under the header (80) and every drawer (90+), so it can never cover
  navigation or a cart.
- **Paused** while the tab is hidden and while the age gate holds the page, so a
  returning visitor is not hit by a burst of queued toasts.
- **Dismissable**, remembered for the session.
- Cities come from `Region.cities`, so a Swedish shopper sees Swedish cities.
- Cadence is props on the component (`firstDelay`, `showFor`, `gap`) — currently
  first toast at 4s, then one roughly every 12s.

Read the header comment in the component before shipping it; see the demo-only
table below.

---

## Single market, single currency

The storefront is configured for **one market: United States, English, USD**,
at the site root with no URL prefix. It ships domestically only.

Everything that made it multi-market is still present and still typed — the
twelve other markets sit in `ARCHIVED_REGIONS` in `src/config/regions.ts`, and
`src/archive/regions.astro` holds the "choose your region" page. `MULTI_MARKET`
is the single flag that governs the region switcher, the region links and the
hreflang alternates, so the store can never end up half-localised. Full
switch-back instructions are in the header comment of `src/config/regions.ts`.

Because there is one currency, prices are **stored** in it: catalogue figures are
displayed 1:1 as USD and the market `rate` is `1`. Display rounds every figure
to whole dollars, which is what guarantees every total lands on `.00`.

## The sale

A site-wide markdown is applied in the pricing block of `src/data/products.ts`:

```ts
export const SITE_DISCOUNT = 0.1;   // 10% off everything
```

The pre-sale price becomes each product's `compareAt`, so the discount flows
through the sale plumbing that already existed — the struck-through price on
cards and the PDP, the sale badges, `discountPct()`, and the deals collection.
Set it to `0` to end the sale: prices revert to list, badges disappear and the
deals collection empties on its own. Remove the first entry from the `ticker`
array in `Header.astro` at the same time.

Note that the badge percentage is computed per product, so whole-dollar rounding
makes it read 8–12% on low-priced items rather than a flat 10%. That is
deliberate — the badge states what the shopper actually saves on that item, and
the headline figures use "up to".

## Logo

v3 replaced the supplied green PNG artwork with a typeset wordmark: a solid
ember square carrying the leaf/Rx glyph, and "EVER LEAF DISPENSARY" in Archivo 800
with "Cannabis" in ember. It is CSS + inline SVG (`.brandmark`, `.brandmark-tile`,
`.brandmark-word` in `global.css`), so it recolours with the theme, is crisp at
any size and costs no request. Add `.brandmark-light` on dark surfaces; size it
by height with `--brand-h`.

Because Svelte islands cannot import an Astro component, the lockup is a small
markup pattern repeated in `Header.astro`, `Footer.astro`, `MobileNav.svelte`
and `AgeGate.svelte` — keep the four in step.

The PNG files in `public/media/` (`logo*.png`) are still shipped: the social
card, manifest icons and JSON-LD `logo` point at them. Regenerate them with
`scripts/make-brand-assets.py` when new artwork exists.

## Icons and the social card

Everything derived from the logo — lockups, favicons, PWA icons and the share
card — is cut from **one** source image by a single script, so there are no
unexplained binaries in the repo:

```bash
python3 scripts/make-brand-assets.py path/to/logo.png
```

It needs Pillow, ImageMagick, and network access on the first run to fetch Outfit
and Plus Jakarta Sans from the Google Fonts CDN — the same files the site loads,
so the share card's type matches the site exactly. They cache under
`node_modules/.cache/brand-fonts`.

| Output | Notes |
|---|---|
| `favicon.ico` | 16/32/48 multi-resolution. Still worth shipping — Google's search results and older browsers reach for it by convention before reading any `<link>`. |
| `favicon-16x16.png`, `favicon-32x32.png` | **Not** downscales of the big icon. The logo's leaf is an outline with ~6px strokes, which fall below one device pixel at tab size and turn to mush; these use a dilated glyph so the shape survives. |
| `apple-touch-icon.png` | 180², opaque, full-bleed. iOS applies its own rounding and ignores alpha, so artwork carrying the tile's rounded corners renders as a rounded shape inside a rounded mask. |
| `icons/icon-192.png`, `icons/icon-512.png` | PWA, purpose `any`. |
| `icons/icon-maskable-512.png` | PWA, purpose `maskable` — glyph kept inside a 40% safe zone, because Android may crop 20% off each edge. |
| `media/og.jpg` / `og.png` | 1200×630 social card. |
| `site.webmanifest` | Hand-written, references the three PWA icons. |

**Which pages share the card.** Pages with a subject of their own — a product, a
journal post — pass `image` to `Base.astro` and share a photo of that thing,
which outperforms a branded card. Everything else falls back to `og.jpg`. Before
this, those pages defaulted to a random supplier product photo that had nothing
to do with the page. `og:image:width`/`height` are declared only for the card,
since that is the only image whose dimensions are known at build time — and
declaring them stops Facebook rejecting a first share as "too small".

The card's URL is resolved to absolute in `Base.astro`; every scraper requires
that, and a relative path silently produces no preview at all.

---

## Hero video

`public/media/hero.mp4` — 959 kB, 1024×576, silent, `+faststart`. Re-encode
replacements the same way; the audio track is stripped because the hero is a
muted loop and the AAC stream was a third of the file size:

```bash
ffmpeg -i source.mp4 -an -c:v libx264 -crf 26 -preset slow \
  -pix_fmt yuv420p -movflags +faststart public/media/hero.mp4
ffmpeg -ss 0.6 -i source.mp4 -frames:v 1 -q:v 4 public/media/hero-poster.jpg
```

The hero is a full-bleed 35/65 split: compact copy on dark green, video edge to
edge. On mobile it flips — video first at its native 16:9 so the whole frame is
visible rather than centre-cropped, then the copy, with the section filling
`100svh`. A short inline script freezes the video on its poster frame when the
visitor prefers reduced motion; there is no declarative way to stop autoplay.

---

## Delivery options

`src/config/delivery.ts` is the single source of truth. The options were
hard-coded inside `CheckoutFlow.svelte`, which meant the buy box, the product
page and the help pages each advertised their own idea of how fast we deliver.
Everything that quotes a delivery price or promise now reads from that file:

| Option | Price | Note |
|---|---|---|
| Free standard tracked | **Free** | 2–5 working days · pre-selected at checkout |
| Scheduled local | $10 | Choose your preferred window |
| Next-day | $13 | Estimated tomorrow |
| Priority same-day | $20 | 1–3 hours where available |

Labels stay in the i18n catalogue so they remain translatable; the config owns
the ids, the money and the ordering. Prices are whole dollars for the same
reason everything else is — see the pricing block in `src/data/products.ts`.

Standard is free on **every** order rather than above a threshold, so the old
"spend $X more for free shipping" meters in the cart and drawer were removed —
they were advertising a condition the checkout does not apply.

## Animated stat counters

The trust stats in the "why" band count up when they scroll into view
(`src/pages/[...region]/index.astro`, inline script). Three things make it safe:

- **The final value is server-rendered.** The script animates *to* the value
  already in the DOM and writes that exact string back on the last frame, so the
  end state can never drift from SSR — and with no JavaScript, a stalled
  `IntersectionObserver`, or `prefers-reduced-motion`, the correct number is
  simply there from the start.
- **It fires on scroll-in, not on load.** The band sits well down the page; a
  counter that finished before you arrived is just a number.
- **The animating span is `aria-hidden`** with a static screen-reader copy
  beside it, so assistive tech never reads a half-counted figure.

Two of the four figures are real, read off the catalogue at build time (brands
stocked, batches lab tested). **Orders delivered and average rating are
placeholders** — see the demo-only table below.

---

## What is demo-only

This is a complete storefront, not a complete business. These parts are
front-end only and need wiring:

| Area | File | What to connect |
|---|---|---|
| Checkout / payment | `CheckoutFlow.svelte` | A backend that emails the payment details for the chosen method and records the order. **No payment is taken and no credentials are collected** — every method is a hand-off by design, and the checkout says so to the customer. The developer-facing "demo storefront" banner was removed from the UI; this table is where that caveat lives now. |
| Accounts | `AccountPanel.svelte` | Real auth; the session is a `sessionStorage` flag |
| Newsletter | `NewsletterForm.svelte` | Your ESP endpoint |
| Contact / wholesale forms | `ContactForm.svelte` | Helpdesk or serverless function |
| Order history | `AccountPanel.svelte` | Your OMS |
| Lab certificates | `LabReports.svelte` | Real batch records and COA PDFs — batch numbers and test dates are generated |
| Promo codes | `src/lib/cart.ts` | `PROMOS` is a hard-coded demo table (`WELCOME10`, `VLR15`, `HARVEST20`) |
| Stock levels | `catalogue.json` | Live inventory |
| Homepage stats | `index.astro` | "184,000+ orders delivered" and "4.8 / 5 average rating" are invented. The other two counters (brands stocked, batches lab tested) are real, derived from the catalogue. Replace the two placeholders with real figures before launch — an animated counter draws the eye to them. |
| Recent-order toasts | `RecentPurchases.svelte` + `recentOrderSample()` | **Real fulfilled orders.** The products shown are genuine catalogue items, but the city and the "x min ago" are invented. Inventing consumer activity is a deceptive practice under the FTC Act and the FTC's Endorsement Guides — wire this to an order feed or remove it from `Base.astro` before taking money. |

---

## Compliance — read this before launch

**The 14 legal documents in `src/data/legal.json` are a professional template,
not legal advice.** They were drafted to be a serious starting point and cover
terms, CCPA/state-law privacy, cookies, shipping, returns, a voluntary 30-day
cancellation policy, age verification, medical-claim disclaimers, acceptable use,
payments, ISO 17025 lab testing, accessibility, business information, and a
market-by-market legal-status page.

Before this store takes a single order:

1. **Have counsel licensed in each state you ship to review and adapt every document.**
2. **Fill in every bracketed placeholder** — `[COMPANY LEGAL NAME]`,
   `[REGISTERED ADDRESS]`, `[EIN]`, `[ENTITY NUMBER]`,
   `[OFFICER NAME AND TITLE]`, `[REGULATOR]` and others. Nothing
   company-specific was invented.
3. **Set the per-market assortment.** `REGION_ASSORTMENT` in
   `src/data/products.ts` currently shows the full catalogue in every region.
   The mechanism to restrict by category or cap THC is implemented and
   documented inline — it is deliberately left permissive because only your
   counsel can decide what each state may receive.
4. **Decide the minimum age.** Set to 21 everywhere, in `regions.ts` — above
   the federal minimum for several categories and uniform across all states.

Legal documents are **English only**, governed by US federal and state law,
and every legal page states that English is the authoritative version. This is
deliberate — machine-adjacent translation of binding legal text is a liability, and
certified translation should be commissioned per market.

Editorial content carries no medical or therapeutic claims, never asserts
legality in a named country (readers are pointed to `/legal/compliance`), and
closes with harm-reduction guidance.

---

## Project layout

```
src/
  config/
    regions.ts        the one US market — single source of truth
    nav.ts            menu model (mega menu, mobile, footer, sitemap)
  i18n/
    ui.ts             ~270 English strings
    index.ts          useTranslations, dictSubset, price/date formatting
  data/
    catalogue.json    generated — do not edit by hand
    products.ts       product model, region assortment, localised copy
    taxonomy.ts       categories, strain types, effects, flavours, collections
    legal.json        14 documents
    blog.json         6 articles
    faq.json          30 Q&A
    pages.json        about + wholesale copy
    content.ts        typed access to the JSON payloads
  lib/
    cart.ts           cart store, promo codes (shared across islands)
    wishlist.ts       wishlist store
    shopFilters.ts    filter state shared by the two shop islands
    format.ts         client-safe price/URL helpers
  components/         Astro components + components/svelte/ islands
  layouts/Base.astro  head, hreflang, JSON-LD, age gate, header, footer
  pages/[...region]/  every route
scripts/
  import-products.mjs catalogue importer
  merge-legal.mjs     legal document assembler
```

## SEO

Canonical URLs (no hreflang — single market, single language),
Open Graph and Twitter cards, and JSON-LD for Organization, WebSite +
SearchAction, BreadcrumbList, Product (with offers and aggregate rating),
BlogPosting and FAQPage. `robots.txt` and a sitemap index are generated.
Cart, checkout, account, wishlist, search and order confirmation are `noindex`.
