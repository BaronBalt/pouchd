// Builds supabase/seed.sql from supabase/catalog.csv, the editable product catalog, plus
// src/data/catalog.generated.json, the same catalog for the app's demo mode.
//
//   npm run build-seed
//
// catalog.csv columns: brand, name, type (snus|nicotine|nicotine_free|caffeine), format (mini|slim|original|large),
// strength_mg (nicotine or caffeine per pouch), flavor, image_url, image_credit, image_credit_url,
// verified (yes|no), source. image_url is for freely licensed photos (e.g. Wikimedia Commons);
// image_credit is shown under the photo, as licences like CC BY-SA require.
// Rows with verified=no have not been checked against the can yet.
//
// brands.csv columns: brand, logo_url, logo_credit, logo_credit_url, source. Only for logos
// under a free licence (e.g. public-domain text logos on Wikimedia Commons); brands that have
// claimed their page upload their own logo in the app instead. Every catalog brand gets a row
// in public.brands either way.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const TYPES = ['snus', 'nicotine', 'nicotine_free', 'caffeine'];
const FORMATS = ['mini', 'slim', 'original', 'large'];
const FLAVORS = ['mint', 'fruit', 'berry', 'citrus', 'tobacco', 'coffee', 'licorice', 'spicy', 'other'];

/** Minimal CSV parser: commas, double-quoted fields, "" escapes. */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') field += text[++i];
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') (row.push(field), (field = ''));
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      if (row.some((f) => f !== '')) rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field || row.length) rows.push([...row, field]);
  const [header, ...body] = rows;
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? '').trim()])));
}

const flavorText = {
  mint: ['mint', 'mintsmak'],
  fruit: ['fruit', 'fruktsmak'],
  berry: ['berry', 'bärsmak'],
  citrus: ['citrus', 'citrussmak'],
  tobacco: ['tobacco', 'tobakssmak'],
  coffee: ['coffee', 'kaffesmak'],
  licorice: ['liquorice', 'lakritssmak'],
  spicy: ['spicy', 'kryddig smak'],
  other: [null, null],
};
const formatText = {
  mini: ['mini', 'miniformat'],
  slim: ['slim', 'slimformat'],
  original: ['original', 'originalformat'],
  large: ['large', 'storformat'],
};

/** A short, factual description built from the product's own data. */
function describe(p) {
  const [fEn, fSv] = flavorText[p.flavor];
  const [sEn, sSv] = formatText[p.format];
  const mg = String(p.strength_mg).replace('.', ',');
  if (p.type === 'snus') {
    return [
      `Swedish portion snus in ${sEn} format${fEn ? ` with a ${fEn} flavour` : ''}. ${p.strength_mg} mg nicotine per pouch.`,
      `Svenskt portionssnus i ${sSv}${fSv ? ` med ${fSv}` : ''}. ${mg} mg nikotin per portion.`,
    ];
  }
  if (p.type === 'nicotine_free') {
    return [
      `Pouch without nicotine or caffeine, in ${sEn} format${fEn ? ` with a ${fEn} flavour` : ''}.`,
      `Portion utan nikotin och koffein, i ${sSv}${fSv ? ` med ${fSv}` : ''}.`,
    ];
  }
  if (p.type === 'caffeine') {
    return [
      `Nicotine-free caffeine pouch in ${sEn} format${fEn ? ` with a ${fEn} flavour` : ''}. ${p.strength_mg} mg caffeine per pouch.`,
      `Nikotinfri koffeinportion i ${sSv}${fSv ? ` med ${fSv}` : ''}. ${mg} mg koffein per portion.`,
    ];
  }
  return [
    `Tobacco-free nicotine pouch in ${sEn} format${fEn ? ` with a ${fEn} flavour` : ''}. ${p.strength_mg} mg nicotine per pouch.`,
    `Tobaksfri nikotinportion i ${sSv}${fSv ? ` med ${fSv}` : ''}. ${mg} mg nikotin per portion.`,
  ];
}

const sql = (s) => `'${String(s).replace(/'/g, "''")}'`;
const sqlOrNull = (s) => (s ? sql(s) : 'null');

const products = parseCsv(readFileSync(join(root, 'supabase', 'catalog.csv'), 'utf8'));
const errors = [];
const seen = new Set();
products.forEach((p, i) => {
  const line = i + 2;
  if (!p.brand || !p.name) errors.push(`line ${line}: brand and name are required`);
  if (!TYPES.includes(p.type)) errors.push(`line ${line}: unknown type "${p.type}"`);
  if (!FORMATS.includes(p.format)) errors.push(`line ${line}: unknown format "${p.format}"`);
  if (!FLAVORS.includes(p.flavor)) errors.push(`line ${line}: unknown flavor "${p.flavor}"`);
  const mg = Number(p.strength_mg);
  if (!Number.isFinite(mg) || mg < 0 || mg >= 10000) errors.push(`line ${line}: bad strength "${p.strength_mg}"`);
  if (Math.abs(Math.round(mg * 100) - mg * 100) > 1e-6) {
    errors.push(`line ${line}: strength has more than two decimals`);
  }
  for (const col of ['image_url', 'image_credit_url']) {
    if (p[col] && !p[col].startsWith('https://')) errors.push(`line ${line}: ${col} must be https`);
  }
  if (p.image_url && !p.image_credit) errors.push(`line ${line}: image_url needs an image_credit`);
  if (p.type === 'nicotine_free' && mg !== 0) errors.push(`line ${line}: nicotine_free needs strength 0`);
  const key = `${p.brand}|${p.name}|${mg}`.toLowerCase();
  if (seen.has(key)) errors.push(`line ${line}: duplicate ${p.brand} ${p.name} ${mg} mg`);
  seen.add(key);
});
const brandLogos = parseCsv(readFileSync(join(root, 'supabase', 'brands.csv'), 'utf8'));
const catalogBrands = new Set(products.map((p) => p.brand));
brandLogos.forEach((b, i) => {
  const line = `brands.csv line ${i + 2}`;
  if (!catalogBrands.has(b.brand)) errors.push(`${line}: "${b.brand}" is not in the catalog`);
  for (const col of ['logo_url', 'logo_credit_url']) {
    if (b[col] && !b[col].startsWith('https://')) errors.push(`${line}: ${col} must be https`);
  }
  if (b.logo_url && !b.logo_credit) errors.push(`${line}: logo_url needs a logo_credit`);
});
const logoOf = new Map(brandLogos.filter((b) => b.logo_url).map((b) => [b.brand, b]));

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}

const values = products.map((p) => {
  const [en, sv] = describe(p);
  const note = p.verified === 'yes' ? '' : ' -- unverified';
  const image = [p.image_url, p.image_credit, p.image_credit_url].map(sqlOrNull).join(', ');
  return `  (${[p.brand, p.name, p.type, p.format].map(sql).join(', ')}, ${Number(p.strength_mg)}, ${sql(p.flavor)}, ${sql(en)}, ${sql(sv)}, ${image})${note}`;
});
// A trailing comment must not swallow the comma: put commas before the comment.
const body = values
  .map((v, i) => {
    const sep = i < values.length - 1 ? ',' : '';
    const at = v.indexOf(' -- ');
    return at < 0 ? v + sep : v.slice(0, at) + sep + v.slice(at);
  })
  .join('\n');

const brandValues = [...catalogBrands]
  .sort()
  .map((name) => {
    const b = logoOf.get(name);
    return `  (${sql(name)}, ${[b?.logo_url, b?.logo_credit, b?.logo_credit_url].map(sqlOrNull).join(', ')})`;
  })
  .join(',\n');

const unverified = products.filter((p) => p.verified !== 'yes').length;
const out = `-- GENERATED by scripts/build-seed.mjs from supabase/catalog.csv. Edit the CSV, not this file.
-- ${products.length} products; ${unverified} marked "-- unverified" still need checking against the can.
-- Re-running is safe: existing products are updated in place.

-- Linked free logos only; logos uploaded by a brand (logo_path) are left alone.
insert into public.brands (name, logo_url, logo_credit, logo_credit_url) values
${brandValues}
on conflict (name) do update set
  logo_url = excluded.logo_url,
  logo_credit = excluded.logo_credit,
  logo_credit_url = excluded.logo_credit_url;

insert into public.products (brand, name, type, format, strength_mg, flavor, description_en, description_sv, image_url, image_credit, image_credit_url) values
${body}
on conflict (brand, name, strength_mg) do update set
  type = excluded.type,
  format = excluded.format,
  flavor = excluded.flavor,
  description_en = excluded.description_en,
  description_sv = excluded.description_sv,
  image_url = excluded.image_url,
  image_credit = excluded.image_credit,
  image_credit_url = excluded.image_credit_url;

-- Products no longer in the catalog (renamed, discontinued or never real) are removed,
-- unless someone has checked in to them: those stay so no check-in loses its product.
delete from public.products p
where (p.brand, p.name, p.strength_mg) not in (
${products.map((p) => `  (${sql(p.brand)}, ${sql(p.name)}, ${Number(p.strength_mg)})`).join(',\n')}
)
  and not exists (select 1 from public.checkins c where c.product_id = p.id);
`;
writeFileSync(join(root, 'supabase', 'seed.sql'), out);

/** Stable demo id, e.g. "zyn-cool-mint-6". */
const demoId = (p) =>
  `${p.brand} ${p.name} ${Number(p.strength_mg)}`
    .toLowerCase()
    .replace(/[åä]/g, 'a')
    .replace(/ö/g, 'o')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const demo = products.map((p) => {
  const [en, sv] = describe(p);
  return {
    id: demoId(p),
    brand: p.brand,
    name: p.name,
    type: p.type,
    format: p.format,
    strengthMg: Number(p.strength_mg),
    flavor: p.flavor,
    description: { en, sv },
    imageUrl: p.image_url || null,
    imageCredit: p.image_credit ? { text: p.image_credit, url: p.image_credit_url || null } : null,
    brandLogo: logoOf.has(p.brand)
      ? {
          url: logoOf.get(p.brand).logo_url,
          credit: { text: logoOf.get(p.brand).logo_credit, url: logoOf.get(p.brand).logo_credit_url || null },
        }
      : null,
  };
});
writeFileSync(
  join(root, 'src', 'data', 'catalog.generated.json'),
  JSON.stringify(demo, null, 2) + '\n',
);
console.log(
  `Wrote supabase/seed.sql and src/data/catalog.generated.json: ${products.length} products (${unverified} unverified), ${catalogBrands.size} brands (${logoOf.size} with a logo).`,
);
