/**
 * Product taxonomy — the client's real shop tree, mirrored.
 *
 * The catalogue is Zamnesia's own (scripts/scrape-zamnesia.mjs), so the
 * categories are Zamnesia's seven shops plus its merchandise range, and every
 * subcategory below carries the numeric id it has on zamnesia.com. The
 * importer (`scripts/import-products.mjs`) lands each product in exactly one
 * subcategory and tags it with every other listing it appears in, so the
 * storefront can filter on both.
 *
 * `Localised` values only require English; the other six dictionaries are
 * optional and fall back to English through `tx()`.
 */

import type { LangCode } from '../config/regions';

export type Localised = { en: string } & Partial<Record<LangCode, string>>;

export interface Subcategory {
  /** Zamnesia category id — the number in the listing URL. */
  zid: number;
  /** URL slug on both sites. */
  slug: string;
  name: Localised;
  /**
   * Column the mega menu / category page groups this under. Optional; a
   * category with no groups renders one flat list.
   */
  group?: string;
}

export interface Category {
  id: string;
  slug: string;
  /** Zamnesia root category id. */
  zid: number;
  /** Emoji-free monochrome icon key used by <Icon/>. */
  icon: string;
  name: Localised;
  blurb: Localised;
  /** Column titles, in order, when the subcategories carry `group`. */
  groups?: Record<string, Localised>;
  subcategories: Subcategory[];
}

const sub = (zid: number, slug: string, en: string, group?: string): Subcategory =>
  group ? { zid, slug, name: { en }, group } : { zid, slug, name: { en } };

export const CATEGORIES: Category[] = [
  /* ---- dispensary: licensed-menu cannabis, imported by scripts/import-dispensary.mjs ---- */
  {
    id: 'flower',
    slug: 'flower',
    zid: 9100,
    icon: 'leaf',
    name: { en: 'Flower' },
    blurb: { en: 'Lab-tested indica, sativa and hybrid buds — from single grams and eighths up to ounces and bulk.' },
    groups: {
      size: { en: 'By size' },
      style: { en: 'By style' },
    },
    subcategories: [
      sub(9101, 'flower-grams', 'Grams & minis (1–2.5g)', 'size'),
      sub(9102, 'flower-eighths', 'Eighths (3.5g)', 'size'),
      sub(9103, 'flower-quarters', 'Quarters (7g)', 'size'),
      sub(9104, 'flower-half-ounces', 'Half ounces (14g)', 'size'),
      sub(9105, 'flower-ounces', 'Ounces (28g)', 'size'),
      sub(9106, 'flower-bulk', 'Bulk flower (5–20g)', 'size'),
      sub(9107, 'pre-ground-flower', 'Pre-ground & shake', 'style'),
      sub(9108, 'infused-flower', 'Infused flower', 'style'),
      sub(9109, 'value-flower', 'Value picks', 'style'),
    ],
  },
  {
    id: 'prerolls',
    slug: 'pre-rolls',
    zid: 9200,
    icon: 'roll',
    name: { en: 'Pre-rolls' },
    blurb: { en: 'Ready-to-light joints: singles, multi-packs, infused pre-rolls and blunts.' },
    subcategories: [
      sub(9201, 'preroll-singles', 'Singles'),
      sub(9202, 'preroll-packs', 'Multi-packs'),
      sub(9203, 'infused-prerolls', 'Infused singles'),
      sub(9204, 'infused-preroll-packs', 'Infused packs'),
      sub(9205, 'blunts', 'Blunts'),
    ],
  },
  {
    id: 'vapes',
    slug: 'vapes',
    zid: 9300,
    icon: 'vape',
    name: { en: 'Vapes' },
    blurb: { en: '510 cartridges, all-in-one disposables, pods and the batteries to run them.' },
    groups: {
      format: { en: 'By format' },
      extract: { en: 'By extract' },
    },
    subcategories: [
      sub(9301, 'vape-cartridges', 'Cartridges (510)', 'format'),
      sub(9302, 'disposable-vapes', 'Disposables & all-in-ones', 'format'),
      sub(9303, 'vape-pods', 'Pods', 'format'),
      sub(9304, 'vape-batteries', 'Batteries & devices', 'format'),
      sub(9305, 'live-resin-vapes', 'Live resin & rosin', 'extract'),
      sub(9306, 'distillate-vapes', 'Distillate', 'extract'),
    ],
  },
  {
    id: 'concentrates',
    slug: 'concentrates',
    zid: 9400,
    icon: 'jar',
    name: { en: 'Concentrates' },
    blurb: { en: 'Badder, sugar, sauce, diamonds, live rosin and hash for dabbing.' },
    groups: {
      texture: { en: 'By texture' },
      extract: { en: 'By extract' },
    },
    subcategories: [
      sub(9401, 'badder-sugar', 'Badder, sugar & sauce', 'texture'),
      sub(9402, 'diamonds', 'Diamonds', 'texture'),
      sub(9403, 'hash', 'Hash', 'texture'),
      sub(9404, 'crumble-shatter', 'Crumble & shatter', 'texture'),
      sub(9405, 'rso-oils', 'RSO & oils', 'texture'),
      sub(9406, 'live-rosin', 'Live rosin & solventless', 'extract'),
      sub(9407, 'live-resin', 'Live resin', 'extract'),
    ],
  },
  {
    id: 'edibles',
    slug: 'edibles',
    zid: 9500,
    icon: 'gummy',
    name: { en: 'Edibles' },
    blurb: { en: 'Gummies, chocolate, tablets and cannabis drinks, dosed to the milligram.' },
    groups: {
      type: { en: 'By type' },
      effect: { en: 'By effect' },
    },
    subcategories: [
      sub(9501, 'gummies', 'Gummies', 'type'),
      sub(9502, 'chocolates', 'Chocolate', 'type'),
      sub(9503, 'chews-candy', 'Chews, mints & candy', 'type'),
      sub(9504, 'tablets-capsules', 'Tablets & capsules', 'type'),
      sub(9505, 'cannabis-drinks', 'Drinks', 'type'),
      sub(9506, 'syrups-cooking', 'Syrups & cooking', 'type'),
      sub(9507, 'sleep-edibles', 'Sleep (CBN)', 'effect'),
      sub(9508, 'rosin-edibles', 'Live rosin edibles', 'effect'),
      sub(9509, 'high-dose-edibles', 'High dose (300mg+)', 'effect'),
    ],
  },
  {
    id: 'wellness',
    slug: 'tinctures-topicals',
    zid: 9600,
    icon: 'drop',
    name: { en: 'Tinctures & Topicals' },
    blurb: { en: 'Tinctures and drops, balms and creams, CBD and hemp wellness, and calming CBD for pets.' },
    subcategories: [
      sub(9601, 'tinctures', 'Tinctures & drops'),
      sub(9602, 'topicals', 'Balms, creams & bath'),
      sub(9603, 'cbd-hemp', 'CBD & hemp'),
      sub(9604, 'pet-cbd', 'CBD for pets'),
    ],
  },
  /* ---- the original shops ---- */
  {
    id: 'seeds',
    slug: 'cannabis-seeds',
    zid: 35,
    icon: 'leaf',
    name: { en: 'Cannabis Seeds' },
    blurb: {
      en: 'Feminized, autoflowering, regular and CBD genetics from over a hundred seed banks.',
    },
    groups: {
      type: { en: 'By seed type' },
      collection: { en: 'Collections' },
      strain: { en: 'Popular strains' },
    },
    subcategories: [
      sub(295, 'feminized-cannabis-seeds', 'Feminized seeds', 'type'),
      sub(294, 'autoflowering-cannabis-seeds', 'Autoflowering seeds', 'type'),
      sub(296, 'regular-cannabis-seeds', 'Regular seeds', 'type'),
      sub(634, 'f1-seeds', 'F1 hybrid seeds', 'type'),
      sub(297, 'cbd-cannabis-seeds', 'CBD seeds', 'type'),
      sub(368, 'zamnesia-seeds', 'Zamnesia Seeds', 'collection'),
      sub(615, 'beginner-strains', 'Beginner strains', 'collection'),
      sub(434, 'high-thc-strains', 'High THC strains', 'collection'),
      sub(433, 'high-cbd-strains', 'High CBD strains', 'collection'),
      sub(450, 'below-1-thc', 'Below 1% THC', 'collection'),
      sub(575, 'fast-flowering-strains', 'Fast flowering', 'collection'),
      sub(572, 'cup-winners', 'Cup winners', 'collection'),
      sub(477, 'classic-cannabis-strains', 'Classic strains', 'collection'),
      sub(465, 'us-cannabis-seedbanks', 'USA strains', 'collection'),
      sub(668, 'mix-packs', 'Mix packs', 'collection'),
      sub(508, 'zamnesia-exclusive-collabs', 'Exclusive collabs', 'collection'),
      sub(798, 'zamnesia-experimental', 'Zamnesia Experimental', 'collection'),
      sub(544, 'amnesia-seeds', 'Amnesia', 'strain'),
      sub(554, 'blueberry-seeds', 'Blueberry', 'strain'),
      sub(753, 'blue-dream-seeds', 'Blue Dream', 'strain'),
      sub(758, 'bruce-banner-seeds', 'Bruce Banner', 'strain'),
      sub(803, 'cali-weed-seeds', 'Cali weed', 'strain'),
      sub(557, 'cheese-seeds', 'Cheese', 'strain'),
      sub(772, 'chemdawg-seeds', 'Chemdawg', 'strain'),
      sub(559, 'diesel-seeds', 'Diesel', 'strain'),
      sub(759, 'gelato-seeds', 'Gelato', 'strain'),
      sub(766, 'girl-scout-cookies-seeds-gsc-seeds', 'Girl Scout Cookies', 'strain'),
      sub(542, 'gorilla-glue-seeds', 'Gorilla Glue', 'strain'),
      sub(751, 'granddaddy-purple-seeds', 'Granddaddy Purple', 'strain'),
      sub(546, 'haze-seeds', 'Haze', 'strain'),
      sub(775, 'hindu-kush-seeds', 'Hindu Kush', 'strain'),
      sub(763, 'jack-herer-seeds', 'Jack Herer', 'strain'),
      sub(550, 'kush-seeds', 'Kush', 'strain'),
      sub(756, 'lemon-haze-seeds', 'Lemon Haze', 'strain'),
      sub(778, 'mimosa-seeds', 'Mimosa', 'strain'),
      sub(748, 'northern-lights-seeds', 'Northern Lights', 'strain'),
      sub(752, 'og-kush-seeds', 'OG Kush', 'strain'),
      sub(771, 'pineapple-express-seeds', 'Pineapple Express', 'strain'),
      sub(553, 'purple-strains-seeds', 'Purple strains', 'strain'),
      sub(548, 'skunk-seeds', 'Skunk', 'strain'),
      sub(762, 'sour-diesel-seeds', 'Sour Diesel', 'strain'),
      sub(768, 'wedding-cake-seeds', 'Wedding Cake', 'strain'),
      sub(561, 'white-widow-seeds', 'White Widow', 'strain'),
      sub(769, 'zkittlez-seeds', 'Zkittlez', 'strain'),
    ],
  },
  {
    id: 'headshop',
    slug: 'headshop',
    zid: 33,
    icon: 'roll',
    name: { en: 'Headshop' },
    blurb: {
      en: 'Bongs, pipes, grinders, papers, storage and everything else around the session.',
    },
    groups: {
      smoke: { en: 'Smoking gear' },
      prep: { en: 'Prep & storage' },
      more: { en: 'More' },
    },
    subcategories: [
      sub(38, 'bong', 'Bongs', 'smoke'),
      sub(66, 'smoking-pipe', 'Pipes', 'smoke'),
      sub(150, 'chillum', 'Chillums', 'smoke'),
      sub(305, 'dabbing', 'Dabbing', 'smoke'),
      sub(629, 'shisha', 'Shishas', 'smoke'),
      sub(68, 'rolling-papers', 'Rolling papers & accessories', 'smoke'),
      sub(421, 'raw', 'RAW', 'smoke'),
      sub(72, 'lighter', 'Lighters', 'smoke'),
      sub(73, 'ashtray', 'Ashtrays', 'smoke'),
      sub(65, 'weed-grinder', 'Grinders', 'prep'),
      sub(427, 'rolling-trays', 'Rolling trays', 'prep'),
      sub(69, 'scales', 'Scales', 'prep'),
      sub(70, 'stash-gear', 'Storage', 'prep'),
      sub(74, 'cleaning', 'Cleaning', 'prep'),
      sub(442, 'pure-terpenes', 'Terpenes', 'prep'),
      sub(93, 'gifts-gadgets', 'Gifts & gadgets', 'more'),
      sub(656, 'party', 'Party', 'more'),
      sub(91, 'cannabis-food', 'Cannabis food', 'more'),
      sub(534, 'hot-sauces', 'Hot sauces', 'more'),
      sub(537, 'dried-chillies-seasonings-more', 'Dried chillies & seasonings', 'more'),
      sub(416, 'brewing', 'Homebrewing', 'more'),
      sub(392, 'books', 'Books', 'more'),
      sub(475, 'us-products', 'USA products', 'more'),
      sub(9701, 'cones-wraps', 'Cones & wraps', 'smoke'),
    ],
  },
  {
    id: 'vaporizers',
    slug: 'vaporizers',
    zid: 67,
    icon: 'vape',
    name: { en: 'Vaporizers' },
    blurb: {
      en: 'Portable and desktop vaporizers from Storz & Bickel, Arizer, PAX, DynaVap and more — plus every spare part.',
    },
    subcategories: [
      sub(67, 'vaporizers', 'Vaporizers'),
      sub(151, 'vaporizer-spare-parts-accessories', 'Spare parts & accessories'),
    ],
  },
  {
    id: 'mushrooms',
    slug: 'magic-mushrooms',
    zid: 94,
    icon: 'flask',
    name: { en: 'Shroomshop' },
    blurb: {
      en: 'Magic truffles, grow kits, spore prints, syringes and the supplies to run your own flush.',
    },
    subcategories: [
      sub(97, 'magic-mushroom-grow-kit', 'Magic mushroom grow kits'),
      sub(96, 'magic-truffles', 'Magic truffles'),
      sub(658, 'liquid-culture-syringes', 'Liquid culture syringes'),
      sub(98, 'magic-mushroom-spore-syringes', 'Spore syringes'),
      sub(292, 'magic-mushroom-spore-prints', 'Spore prints'),
      sub(307, 'sporemate', 'Spore vials'),
      sub(159, 'mushroom-grow-supplies', 'Mushroom growing supplies'),
    ],
  },
  {
    id: 'smartshop',
    slug: 'smartshop',
    zid: 34,
    icon: 'sparkle',
    name: { en: 'Smartshop' },
    blurb: {
      en: 'Natural highs: kratom, kanna, blue lotus, mescaline cacti, microdosing, herbs, extracts and party essentials.',
    },
    groups: {
      botanicals: { en: 'Botanicals' },
      mind: { en: 'Mind & mood' },
      more: { en: 'More' },
    },
    subcategories: [
      sub(164, 'kratom', 'Kratom', 'botanicals'),
      sub(167, 'kanna', 'Kanna', 'botanicals'),
      sub(346, 'blue-lotus', 'Blue Lotus', 'botanicals'),
      sub(163, 'salvia', 'Salvia divinorum', 'botanicals'),
      sub(308, 'mescaline-cactus', 'Mescaline cacti', 'botanicals'),
      sub(168, 'lsa-seeds', 'LSA seeds', 'botanicals'),
      sub(80, 'herbs-seeds', 'Herbs & seeds', 'botanicals'),
      sub(437, 'smartseeds', 'Smart seeds', 'botanicals'),
      sub(157, 'extract', 'Extracts', 'botanicals'),
      sub(414, 'vape-herbs', 'Vape herbs', 'botanicals'),
      sub(569, 'herbal-tea', 'Herbal tea', 'botanicals'),
      sub(458, 'microdosing', 'Microdosing', 'mind'),
      sub(457, 'nootropics', 'Nootropics', 'mind'),
      sub(81, 'stimulants', 'Stimulants', 'mind'),
      sub(170, 'relaxing', 'Relaxing', 'mind'),
      sub(318, 'dream-herbs', 'Dream herbs', 'mind'),
      sub(95, 'aphrodisiac', 'Aphrodisiacs', 'mind'),
      sub(445, 'happy-caps', 'Happy Caps', 'mind'),
      sub(169, 'after-party', 'After party', 'mind'),
      sub(82, 'supplement', 'Supplements', 'more'),
      sub(321, 'tincture', 'Tinctures', 'more'),
      sub(500, 'aromatherapy', 'Aromatherapy', 'more'),
      sub(181, 'incense', 'Incense', 'more'),
      sub(695, 'gemstones', 'Crystals & gemstones', 'more'),
      sub(100, 'drug-test', 'Drug tests', 'more'),
      sub(160, 'capsule-machines', 'Capsule machines', 'more'),
      sub(378, 'gift-card', 'Gift cards', 'more'),
    ],
  },
  {
    id: 'healthshop',
    slug: 'healthshop',
    zid: 337,
    icon: 'pipette',
    name: { en: 'Healthshop' },
    blurb: {
      en: 'CBD, functional mushrooms, vitamins, minerals and herbal supplements for sleep, mood, energy and immunity.',
    },
    groups: {
      goal: { en: 'By goal' },
      kind: { en: 'By type' },
    },
    subcategories: [
      sub(583, 'sleep', 'Sleep', 'goal'),
      sub(586, 'relax', 'Relax', 'goal'),
      sub(588, 'mood', 'Mood', 'goal'),
      sub(589, 'brain', 'Brain', 'goal'),
      sub(580, 'energy', 'Energy', 'goal'),
      sub(594, 'immune', 'Immune', 'goal'),
      sub(599, 'longevity', 'Longevity', 'goal'),
      sub(603, 'blood-hearth-vessels', 'Blood, heart & vessels', 'goal'),
      sub(684, 'bone-joints', 'Bone & joints', 'goal'),
      sub(681, 'digestion', 'Digestion', 'goal'),
      sub(595, 'weight', 'Weight', 'goal'),
      sub(592, 'sex', 'Sex', 'goal'),
      sub(680, 'beauty', 'Beauty', 'goal'),
      sub(359, 'cbd-oil', 'CBD', 'kind'),
      sub(514, 'mushroom-supplements', 'Mushrooms', 'kind'),
      sub(606, 'herbs', 'Herbs', 'kind'),
      sub(610, 'ayurveda', 'Ayurveda', 'kind'),
      sub(602, 'vitamins', 'Vitamins', 'kind'),
      sub(605, 'minerals', 'Minerals', 'kind'),
      sub(659, 'superfood', 'Superfood', 'kind'),
      sub(685, 'daily-essentials', 'Daily essentials', 'kind'),
      sub(611, 'tools-equipment', 'Tools & equipment', 'kind'),
    ],
  },
  {
    id: 'growshop',
    slug: 'growshop',
    zid: 531,
    icon: 'gear',
    name: { en: 'Growshop' },
    blurb: {
      en: 'Tents, LED lights, climate control, nutrients, propagation and harvest gear for growing at home.',
    },
    subcategories: [
      sub(724, 'grow-tents', 'Grow tents'),
      sub(799, 'grow-tent-kit', 'Grow tent kits'),
      sub(727, 'led-grow-lights', 'LED grow lights'),
      sub(738, 'climate-control', 'Climate control'),
      sub(476, 'fertilizer', 'Fertilizer'),
      sub(258, 'propagation', 'Propagation'),
      sub(524, 'accessories-grow-supplies', 'Accessories & grow supplies'),
      sub(730, 'harvest-dry-cure', 'Harvest, dry & cure'),
      sub(266, 'after-harvest', 'After harvest'),
      sub(732, 'plant-seeds', 'Plant seeds'),
    ],
  },
  {
    id: 'merch',
    slug: 'merchandise',
    zid: 304,
    icon: 'package',
    name: { en: 'Merchandise' },
    blurb: {
      en: 'Zamnesia-branded grinders, stash bags, curing containers, apparel and gear.',
    },
    subcategories: [
      sub(304, 'merchandise', 'All merchandise'),
    ],
  },
];

export const CATEGORY_BY_ID = new Map(CATEGORIES.map((c) => [c.id, c]));
export const CATEGORY_BY_SLUG = new Map(CATEGORIES.map((c) => [c.slug, c]));

export interface SubcategoryRef extends Subcategory {
  categoryId: string;
}

/** Every subcategory, flattened, with its parent id. */
export const SUBCATEGORIES: SubcategoryRef[] = CATEGORIES.flatMap((c) =>
  c.subcategories.map((s) => ({ ...s, categoryId: c.id })),
);
export const SUBCATEGORY_BY_SLUG = new Map(SUBCATEGORIES.map((s) => [s.slug, s]));
export const SUBCATEGORY_BY_ZID = new Map(SUBCATEGORIES.map((s) => [s.zid, s]));

/* ------------------------------------------------------------ strain types */

export interface StrainType {
  id: string;
  name: Localised;
  /** Short one-liner shown on the shop sidebar and PDP. */
  note: Localised;
}

/** Seeds and dispensary cannabis carry a strain type; gear and supplements leave it empty. */
export const STRAIN_TYPES: StrainType[] = [
  {
    id: 'indica',
    name: { en: 'Indica' },
    note: {
      en: 'Indica-dominant — typically compact plants and a heavier, more physical effect.',
    },
  },
  {
    id: 'sativa',
    name: { en: 'Sativa' },
    note: {
      en: 'Sativa-dominant — taller plants, longer flowering and a brighter, more cerebral effect.',
    },
  },
  {
    id: 'hybrid',
    name: { en: 'Hybrid' },
    note: {
      en: 'A balanced cross — the parents and terpene profile matter more than the label.',
    },
  },
  {
    id: 'cbd',
    name: { en: 'CBD-rich' },
    note: {
      en: 'Bred for CBD — balanced 1:1 ratios and low-THC strains.',
    },
  },
];

export const STRAIN_BY_ID = new Map(STRAIN_TYPES.map((s) => [s.id, s]));

/* ----------------------------------------------------------------- effects */

/** Breeder-stated effects, as Zamnesia's data sheets word them. */
export const EFFECTS: { id: string; name: Localised }[] = [
  { id: 'relaxed', name: { en: 'Relaxing' } },
  { id: 'euphoric', name: { en: 'Euphoric' } },
  { id: 'uplifted', name: { en: 'Uplifting' } },
  { id: 'cerebral', name: { en: 'Cerebral' } },
  { id: 'focused', name: { en: 'Focused' } },
  { id: 'creative', name: { en: 'Creative' } },
  { id: 'energetic', name: { en: 'Energetic' } },
  { id: 'happy', name: { en: 'Happy' } },
  { id: 'body-relief', name: { en: 'Physical' } },
  { id: 'sleepy', name: { en: 'Couch-lock' } },
  { id: 'strong', name: { en: 'Strong' } },
  { id: 'social', name: { en: 'Sociable' } },
  { id: 'psychedelic', name: { en: 'Psychedelic' } },
];

export const EFFECT_BY_ID = new Map(EFFECTS.map((e) => [e.id, e]));

/* ---------------------------------------------------------------- flavours */

export const FLAVOURS: { id: string; name: Localised }[] = [
  { id: 'citrus', name: { en: 'Citrus' } },
  { id: 'fruity', name: { en: 'Fruity' } },
  { id: 'berry', name: { en: 'Berry' } },
  { id: 'tropical', name: { en: 'Tropical' } },
  { id: 'sweet', name: { en: 'Sweet' } },
  { id: 'candy', name: { en: 'Candy' } },
  { id: 'dessert', name: { en: 'Dessert' } },
  { id: 'chocolate', name: { en: 'Chocolate' } },
  { id: 'coffee', name: { en: 'Coffee' } },
  { id: 'earthy', name: { en: 'Earthy' } },
  { id: 'woody', name: { en: 'Woody' } },
  { id: 'pine', name: { en: 'Pine' } },
  { id: 'herbal', name: { en: 'Herbal' } },
  { id: 'spice', name: { en: 'Spicy' } },
  { id: 'diesel', name: { en: 'Diesel' } },
  { id: 'skunk', name: { en: 'Skunk' } },
  { id: 'haze', name: { en: 'Haze' } },
  { id: 'kush', name: { en: 'Kush' } },
  { id: 'cheese', name: { en: 'Cheese' } },
  { id: 'floral', name: { en: 'Floral' } },
  { id: 'mint', name: { en: 'Mint' } },
  { id: 'sour', name: { en: 'Sour' } },
];

export const FLAVOUR_BY_ID = new Map(FLAVOURS.map((f) => [f.id, f]));

/* ------------------------------------------------------------- collections */

/** Curated landing pages that cut across categories. */
export interface Collection {
  id: string;
  name: Localised;
  blurb: Localised;
}

export const COLLECTIONS: Collection[] = [
  {
    id: 'new-arrivals',
    name: { en: 'New arrivals' },
    blurb: { en: 'The latest additions to the catalogue.' },
  },
  {
    id: 'best-sellers',
    name: { en: 'Best sellers' },
    blurb: { en: 'The products our customers review and reorder most.' },
  },
  {
    id: 'top-picks',
    name: { en: 'Top 10 picks' },
    blurb: { en: 'Every product that made one of our Top 10 lists.' },
  },
  {
    id: 'deals',
    name: { en: 'Deals' },
    blurb: { en: 'Everything currently reduced.' },
  },
  {
    id: 'cbd',
    name: { en: 'CBD' },
    blurb: { en: 'CBD seeds, oils, capsules and edibles across every shop.' },
  },
];

export const COLLECTION_BY_ID = new Map(COLLECTIONS.map((c) => [c.id, c]));

/** Read the English string out of a Localised value. */
export function tx(value: Localised | undefined, lang: LangCode): string {
  if (!value) return '';
  return value[lang] ?? value.en ?? '';
}
