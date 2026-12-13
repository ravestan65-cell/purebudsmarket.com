/**
 * Typed access to the editorial JSON payloads.
 *
 * The store is Europe-only and English-only, so every payload carries a single
 * `en` string. `L10n` / `L()` are kept because every page reads content
 * through them; they resolve to English and nothing else.
 */

import legalJson from './legal.json';
import blogJson from './blog.json';
import faqJson from './faq.json';
import pagesJson from './pages.json';
import type { LangCode } from '../config/regions';

export type L10n = Partial<Record<LangCode, string>>;

/* ------------------------------------------------------------------ legal */

export interface LegalSection {
  heading: string;
  body: string[];
  list?: string[];
}

export interface LegalDoc {
  slug: string;
  icon: string;
  group: 'policies' | 'compliance' | 'customer' | string;
  updated: string;
  title: L10n;
  summary: L10n;
  sections: LegalSection[];
}

export const LEGAL_DOCS = legalJson as LegalDoc[];
export const LEGAL_BY_SLUG = new Map(LEGAL_DOCS.map((d) => [d.slug, d]));

export const LEGAL_GROUPS: { id: string; label: L10n }[] = [
  { id: 'policies', label: { en: 'Store policies' } },
  { id: 'customer', label: { en: 'Buying & delivery' } },
  { id: 'compliance', label: { en: 'Compliance & safety' } },
];

/** Shown at the top of every legal page. */
export const LEGAL_LANG_NOTICE: Record<LangCode, string> = {
  en: 'This document is published in English and governed by the laws of the United States. Pure Buds Market sells and ships within the USA only.',
};

/* ------------------------------------------------------------------- blog */

export type BlockType = 'h2' | 'h3' | 'p' | 'ul' | 'quote';

export interface Block {
  type: BlockType;
  text?: string;
  items?: string[];
}

export interface Post {
  slug: string;
  topic: string;
  date: string;
  author: string;
  authorRole: L10n;
  readMinutes: number;
  title: L10n;
  excerpt: L10n;
  body: Partial<Record<LangCode, Block[]>>;
}

export const POSTS = (blogJson as Post[]).slice().sort((a, b) => b.date.localeCompare(a.date));
export const POST_BY_SLUG = new Map(POSTS.map((p) => [p.slug, p]));

export const BLOG_TOPICS: { id: string; label: L10n }[] = [
  { id: 'science', label: { en: 'Science' } },
  { id: 'guides', label: { en: 'Guides' } },
  { id: 'culture', label: { en: 'Culture' } },
  { id: 'wellness', label: { en: 'Wellness' } },
  { id: 'cultivation', label: { en: 'Cultivation' } },
];

/* -------------------------------------------------------------------- faq */

export interface FaqItem { q: L10n; a: L10n; }
export interface FaqGroup { id: string; label: L10n; items: FaqItem[]; }

export const FAQ = (faqJson as { groups: FaqGroup[] }).groups ?? [];

/* ------------------------------------------------------------------ pages */

export interface AboutContent {
  hero: L10n;
  intro: L10n;
  sections: { heading: L10n; body: L10n }[];
  values: { title: L10n; text: L10n }[];
  stats: { value: string; label: L10n }[];
  timeline: { year: string; text: L10n }[];
}

export interface WholesaleContent {
  hero: L10n;
  intro: L10n;
  benefits: { title: L10n; text: L10n }[];
  steps: { title: L10n; text: L10n }[];
  tiers: { name: string; minOrder: string; discount: string; features: Partial<Record<LangCode, string[]>> }[];
}

const pages = pagesJson as { about: AboutContent; wholesale: WholesaleContent };
export const ABOUT = pages.about;
export const WHOLESALE = pages.wholesale;

/* ---------------------------------------------------------------- helpers */

/** Resolve a localised string with an English fallback. */
export function L(value: L10n | undefined, lang: LangCode): string {
  if (!value) return '';
  return value[lang] ?? value.en ?? '';
}

/** Resolve a localised array with an English fallback. */
export function LA<T>(value: Partial<Record<LangCode, T[]>> | undefined, lang: LangCode): T[] {
  if (!value) return [];
  return value[lang] ?? value.en ?? [];
}
