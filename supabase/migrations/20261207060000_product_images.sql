-- Product photos (packshots of the can itself, not marketing images), and two-decimal strengths.
-- Official photos are uploaded by an admin with the service role (scripts/upload-product-images.mjs);
-- until a product has one, the app shows the newest check-in photo of it instead.

drop view public.products_with_stats;

alter table public.products drop column image_url;
-- Some pouches are labelled with two decimals (e.g. 11.25 mg).
alter table public.products alter column strength_mg type numeric(6, 2);
alter table public.products add column image_path text;

-- Public read; no insert/update/delete policies, so only the service role can write.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create view public.products_with_stats with (security_invoker = true) as
select
  p.*,
  round(avg(c.rating), 2) as avg_rating,
  count(c.rating) as rating_count,
  (
    select c2.photo_path from public.checkins c2
    where c2.product_id = p.id and c2.photo_path is not null
    order by c2.created_at desc
    limit 1
  ) as community_photo_path
from public.products p
left join public.checkins c on c.product_id = p.id
group by p.id;

create index checkins_product_photo_idx on public.checkins (product_id, created_at desc)
  where photo_path is not null;
