// Uploads official product photos (packshots of the can) and links them to products.
//
//   npm run upload-product-images            # upload everything in product-images/
//   npm run upload-product-images -- --dry-run
//
// Name each file after the product: "<brand>-<name>.jpg", e.g. "zyn-cool-mint.jpg" (used for
// every strength), or add the strength for one variant: "zyn-cool-mint-6.jpg".
// Letters are lowercased, å/ä→a, ö→o, and anything else becomes "-". jpg, png and webp work.
// Square images around 800×800 px look best.
//
// Needs EXPO_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (in .env or the environment).
// The service role key bypasses all security rules: keep it out of the app and out of git.

import { readdir, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

import { createClient } from '@supabase/supabase-js';

const DIR = join(import.meta.dirname, '..', 'product-images');
const BUCKET = 'product-images';
const TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const dryRun = process.argv.includes('--dry-run');

const url = process.env.SUPABASE_URL ?? process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Set EXPO_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (e.g. in .env).');
  process.exit(1);
}
const supabase = createClient(url, key, { auth: { persistSession: false } });

const slug = (...parts) =>
  parts
    .join(' ')
    .toLowerCase()
    .replace(/[åä]/g, 'a')
    .replace(/ö/g, 'o')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const { data: products, error } = await supabase
  .from('products')
  .select('id, brand, name, strength_mg');
if (error) throw error;

// "zyn-cool-mint" → every strength; "zyn-cool-mint-6" → just that one.
const byName = new Map();
const byStrength = new Map();
for (const p of products) {
  const name = slug(p.brand, p.name);
  const strength = slug(p.brand, p.name, String(Number(p.strength_mg)));
  byName.set(name, [...(byName.get(name) ?? []), p]);
  byStrength.set(strength, [...(byStrength.get(strength) ?? []), p]);
}

const files = (await readdir(DIR)).filter((f) => TYPES[extname(f).toLowerCase()]);
if (!files.length) console.log(`No images in ${DIR}`);

let linked = 0;
const unmatched = [];
for (const file of files) {
  const ext = extname(file).toLowerCase();
  const base = slug(file.slice(0, -ext.length));
  const matches = byStrength.get(base) ?? byName.get(base);
  if (!matches) {
    unmatched.push(file);
    continue;
  }
  const path = `${base}${ext === '.jpeg' ? '.jpg' : ext}`;
  const names = matches.map((p) => `${p.brand} ${p.name} ${Number(p.strength_mg)} mg`).join(', ');
  if (dryRun) {
    console.log(`would link ${file} → ${names}`);
    continue;
  }
  const bytes = await readFile(join(DIR, file));
  const up = await supabase.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType: TYPES[ext], upsert: true });
  if (up.error) throw up.error;
  const upd = await supabase
    .from('products')
    .update({ image_path: path })
    .in(
      'id',
      matches.map((p) => p.id),
    );
  if (upd.error) throw upd.error;
  linked += matches.length;
  console.log(`linked ${file} → ${names}`);
}

if (unmatched.length) {
  console.log(`\nNo product matched (check the spelling against the catalog):`);
  for (const f of unmatched) console.log(`  ${f}`);
}
if (!dryRun) console.log(`\nDone: ${linked} product(s) updated.`);
