-- Products no longer borrow the newest check-in photo as their picture: like labels on
-- Untappd, a product shows its own packshot, else its brand's logo, else the app's tile.
-- Check-in photos stay on the check-ins.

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

-- Only served the removed column.
drop index if exists public.checkins_product_photo_idx;
