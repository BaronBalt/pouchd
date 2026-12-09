-- Tags on check-ins: how a pouch tastes and how the pouch itself feels, picked from a fixed
-- list (the app shows them in Swedish or English). A product page shows the most common.

alter table public.checkins
  add column tags text[] not null default '{}'
  check (
    cardinality(tags) <= 12
    and tags <@ array[
      -- Flavour
      'mint', 'sweet', 'sour', 'fruit', 'berry', 'citrus', 'vanilla', 'chocolate',
      'coffee', 'licorice', 'spicy', 'cooling',
      -- Pouch
      'slim', 'thick', 'plump', 'soft', 'dry', 'moist'
    ]::text[]
  );

-- How many check-ins of a product used each tag, most used first.
create function public.product_tag_counts(p_product uuid)
returns table (tag text, count bigint)
language sql stable security invoker set search_path = '' as $$
  select t.tag, count(*)
  from public.checkins c, unnest(c.tags) as t(tag)
  where c.product_id = p_product
  group by t.tag
  order by count(*) desc, t.tag;
$$;
revoke execute on function public.product_tag_counts(uuid) from public, anon;
grant execute on function public.product_tag_counts(uuid) to authenticated;
