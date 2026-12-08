-- Freely licensed product photos (e.g. from Wikimedia Commons) linked by URL, with the
-- photographer and licence, which licences like CC BY-SA require us to show.

drop view public.products_with_stats;

alter table public.products
  add column image_url text check (image_url is null or image_url like 'https://%'),
  add column image_credit text,
  add column image_credit_url text check (image_credit_url is null or image_credit_url like 'https://%');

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
