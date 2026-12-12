#!/usr/bin/env node
/** Merges the legal document parts written by the content agents into src/data/legal.json. */
import fs from 'node:fs';
import path from 'node:path';

const SCRATCH = '/private/tmp/claude-501/-Users-bob-Desktop-zam-to-fresh/scratchpad';
const ORDER = [
  'terms-of-service','privacy-policy','cookie-policy','shipping-policy','returns-refunds',
  'cancellation-policy','age-verification-policy','legal-disclaimer','compliance',
  'acceptable-use','payment-policy','lab-testing-policy','accessibility-statement','business-information',
];

const docs = new Map();
for (const f of ['part1.json','part2.json','part3.json','part4.json']) {
  const p = path.join(SCRATCH, f);
  if (!fs.existsSync(p)) { console.warn(`  – ${f} not present yet`); continue; }
  try {
    const arr = JSON.parse(fs.readFileSync(p, 'utf8'));
    for (const d of (Array.isArray(arr) ? arr : [arr])) docs.set(d.slug, d);
    console.log(`  ✓ ${f}`);
  } catch (e) { console.warn(`  ! ${f} failed to parse: ${e.message}`); }
}

const out = ORDER.filter(s => docs.has(s)).map(s => docs.get(s));
for (const [slug, d] of docs) if (!ORDER.includes(slug)) out.push(d);

fs.writeFileSync('src/data/legal.json', JSON.stringify(out, null, 0));
console.log(`\n  legal.json: ${out.length}/14 documents, ${out.reduce((n,d)=>n+(d.sections?.length||0),0)} sections`);
console.log(`  missing: ${ORDER.filter(s=>!docs.has(s)).join(', ') || 'none'}`);
