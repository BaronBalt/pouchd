-- Product search ignores accents and case: "jalapeno" finds "Jalapeño". The app searches
-- one normalized column holding brand and name, so "zyn cool" also finds "ZYN Cool Mint".

create extension if not exists unaccent with schema extensions;

-- unaccent() itself isn't immutable (its dictionary could change), so a stored column
-- needs this wrapper that names the dictionary explicitly.
create or replace function public.search_normalize(input text)
returns text language sql immutable parallel safe set search_path = '' as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, input));
$$;

alter table public.products
  add column search_text text
  generated always as (public.search_normalize(brand || ' ' || name)) stored;

-- The view lists p.*, so it has to be rebuilt to include the new column.
drop view public.products_with_stats;

create view public.products_with_stats with (security_invoker = true) as
select
  p.*,
  round(avg(c.rating), 2) as avg_rating,
  count(c.rating) as rating_count,
  b.logo_path as brand_logo_path,
  b.logo_url as brand_logo_url,
  b.logo_credit as brand_logo_credit,
  b.logo_credit_url as brand_logo_credit_url,
  b.verified as brand_verified
from public.products p
join public.brands b on b.name = p.brand
left join public.checkins c on c.product_id = p.id
group by p.id, b.name;
