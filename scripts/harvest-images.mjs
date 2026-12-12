#!/usr/bin/env node
/**
 * Pulls every supplier product photo into public/images/products/ so the
 * storefront stops hot-linking them.
 *
 * Why a browser: ganjamedseu.com sits behind SiteGround's anti-bot challenge
 * and both hosts refuse plain curl/Node requests (202 challenge page / 403).
 * A real Chromium passes the JS challenge on its own, so each image is fetched
 * from inside a page on the image's origin — same-origin, cookies attached —
 * and handed back as base64.
 *
 * Usage (Playwright is not a project dependency; install it anywhere):
 *   npm i playwright@1.61 --no-save          # or point NODE_PATH at an install
 *   node scripts/harvest-images.mjs          # skips files already on disk
 *   node scripts/harvest-images.mjs --host ganjamedseu.com
 *
 * Afterwards: node scripts/image-manifest.mjs
 *
 * Gentle on purpose: three concurrent fetches per origin and a short pause
 * between them. Hammering the host is what escalates its challenge to a
 * CAPTCHA that nothing automated can pass.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'public', 'images', 'products');
const catalogue = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'catalogue.json'), 'utf8'));

const onlyHost = process.argv.includes('--host') ? process.argv[process.argv.indexOf('--host') + 1] : null;
const CONCURRENCY = 3;
const PAUSE_MS = 120;

fs.mkdirSync(OUT, { recursive: true });
const have = new Set(fs.readdirSync(OUT).map((f) => f.replace(/\.[a-z0-9]+$/i, '')));

const extOf = (url, type) => {
  const m = url.match(/\.(jpe?g|png|webp|gif|avif)(?:$|\?)/i);
  if (m) return m[1].toLowerCase().replace('jpeg', 'jpg');
  if (/png/.test(type)) return 'png';
  if (/webp/.test(type)) return 'webp';
  if (/gif/.test(type)) return 'gif';
  return 'jpg';
};

// group the missing images by origin — one page per origin
const byOrigin = new Map();
for (const p of catalogue) {
  if (!p.image || have.has(p.slug)) continue;
  const u = new URL(p.image);
  if (onlyHost && u.host !== onlyHost) continue;
  if (!byOrigin.has(u.origin)) byOrigin.set(u.origin, []);
  byOrigin.get(u.origin).push({ slug: p.slug, url: p.image });
}

const total = [...byOrigin.values()].reduce((n, a) => n + a.length, 0);
console.log(`${total} images to fetch across ${byOrigin.size} origin(s); ${have.size} already on disk`);
if (!total) process.exit(0);

/*
 * A persistent profile, not a throwaway context. Every fresh session has to
 * solve the host's JS challenge again, and a few solves in quick succession
 * make it escalate to a CAPTCHA that nothing automated can pass. Keeping the
 * clearance cookie on disk means one solve serves every later run.
 * `AutomationControlled` off for the same reason: with it on, the challenge
 * sees `navigator.webdriver` and escalates immediately.
 */
const PROFILE = path.join(ROOT, 'node_modules', '.cache', 'harvest-profile');
fs.mkdirSync(PROFILE, { recursive: true });
const ctx = await chromium.launchPersistentContext(PROFILE, {
  headless: true,
  args: ['--disable-blink-features=AutomationControlled'],
  userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
  viewport: { width: 1280, height: 800 },
});
const browser = ctx;

const summary = { saved: 0, failed: [] };

for (const [origin, rows] of byOrigin) {
  const page = await ctx.newPage();
  // Land on the site root first so the JS challenge runs and sets its cookie.
  // Landing on an image URL would not do: the challenge page has no title to
  // detect, and its cookie never gets written, so every fetch after it 202s.
  await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
  const challenged = async () => /robot|challenge/i.test(await page.title().catch(() => ''));
  for (let i = 0; i < 8 && (await challenged()); i++) await page.waitForTimeout(5000);
  await page.waitForTimeout(1500);
  if (await challenged()) {
    console.log(`✗ ${origin}: still on the challenge page (title: ${JSON.stringify(await page.title().catch(() => ""))}) — skipping ${rows.length} images`);
    summary.failed.push(...rows.map((r) => ({ slug: r.slug, error: 'challenge' })));
    await page.close();
    continue;
  }
  console.log(`→ ${origin}: ${rows.length} images`);

  let cursor = 0;
  let done = 0;
  // Zenith reuses one photo across several products; fetch each URL once and
  // hard-link the rest (git stores identical blobs once anyway).
  const savedByUrl = new Map();
  const worker = async () => {
    while (cursor < rows.length) {
      const row = rows[cursor++];
      try {
        const dup = savedByUrl.get(row.url);
        if (dup) {
          const dst = path.join(OUT, `${row.slug}${path.extname(dup)}`);
          try { fs.linkSync(dup, dst); } catch { fs.copyFileSync(dup, dst); }
          summary.saved++;
          continue;
        }
        const r = await page.evaluate(async (url) => {
          const res = await fetch(url, { credentials: 'include', cache: 'no-store' });
          const type = res.headers.get('content-type') || '';
          if (!res.ok || !type.startsWith('image/')) return { ok: false, status: res.status, type };
          const buf = await res.arrayBuffer();
          let bin = '';
          const bytes = new Uint8Array(buf);
          for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
          return { ok: true, type, b64: btoa(bin) };
        }, row.url);
        if (!r.ok) { summary.failed.push({ slug: row.slug, status: r.status, type: r.type }); continue; }
        const buf = Buffer.from(r.b64, 'base64');
        const head = buf.subarray(0, 12).toString('latin1');
        const isImg = /^\xFF\xD8\xFF/.test(head) || head.startsWith('\x89PNG') || head.startsWith('RIFF') || head.startsWith('GIF8');
        if (buf.length < 500 || !isImg) { summary.failed.push({ slug: row.slug, error: 'not an image' }); continue; }
        const file = path.join(OUT, `${row.slug}.${extOf(row.url, r.type)}`);
        fs.writeFileSync(file, buf);
        savedByUrl.set(row.url, file);
        summary.saved++;
      } catch (e) {
        summary.failed.push({ slug: row.slug, error: String(e.message || e) });
      } finally {
        done++;
        if (done % 50 === 0) console.log(`  ${done}/${rows.length}`);
        await page.waitForTimeout(PAUSE_MS);
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  await page.close();
}

await browser.close();
console.log(`saved ${summary.saved}, failed ${summary.failed.length}`);
if (summary.failed.length) {
  fs.writeFileSync(path.join(ROOT, 'scripts', '.harvest-failed.json'), JSON.stringify(summary.failed, null, 2));
  console.log('failures written to scripts/.harvest-failed.json');
}
