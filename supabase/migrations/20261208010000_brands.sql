-- Brands: a logo per brand, and companies claiming their brand to upload their own images.
--
-- Logos come from two places, the same way product photos do:
--   * logo_url: a freely licensed logo linked by URL (e.g. a public-domain text logo on
--     Wikimedia Commons), with the credit its licence requires. Set by the seed.
--   * logo_path: uploaded by the brand itself into the product-images bucket. Wins over logo_url.
--
-- Claims work like Untappd's brewery claims: a member of the company files a claim in the
-- app, a moderator checks it (dashboard, service role) and approves it with
-- approve_brand_claim(). Approved members can then replace the product photos and the logo
-- of their brand through set_product_image() / set_brand_logo(), and nothing else.

create table public.brands (
  name text primary key,
  logo_path text,
  logo_url text check (logo_url is null or logo_url like 'https://%'),
  logo_credit text,
  logo_credit_url text check (logo_credit_url is null or logo_credit_url like 'https://%'),
  -- True once a claim by the company has been approved.
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.brands enable row level security;
create policy "brands are public" on public.brands for select using (true);

insert into public.brands (name) select distinct brand from public.products;

-- New products create their brand on the fly, so adding a product needs no extra step.
create function public.ensure_brand()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.brands (name) values (new.brand) on conflict (name) do nothing;
  return new;
end;
$$;

create trigger products_ensure_brand
  before insert or update of brand on public.products
  for each row execute function public.ensure_brand();

alter table public.products
  add constraint products_brand_fkey foreign key (brand)
  references public.brands (name) on update cascade;

-- The view gains the brand's logo, so lists get it without a second request.
drop view public.products_with_stats;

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
  ) as community_photo_path,
  b.logo_path as brand_logo_path,
  b.logo_url as brand_logo_url,
  b.logo_credit as brand_logo_credit,
  b.logo_credit_url as brand_logo_credit_url,
  b.verified as brand_verified
from public.products p
join public.brands b on b.name = p.brand
left join public.checkins c on c.product_id = p.id
group by p.id, b.name;

-- Claims ----------------------------------------------------------------------
create table public.brand_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  brand text not null references public.brands (name) on update cascade on delete cascade,
  company text not null check (char_length(company) between 2 and 120),
  contact_email text not null
    check (char_length(contact_email) <= 254 and contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  job_title text check (char_length(job_title) <= 120),
  message text check (char_length(message) <= 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  unique (user_id, brand)
);
create index brand_claims_pending_idx on public.brand_claims (created_at) where status = 'pending';

alter table public.brand_claims enable row level security;

-- You can file a claim and see your own; only moderators (service role) change its status.
create policy "file brand claims" on public.brand_claims
  for insert to authenticated with check (
    (select auth.uid()) = user_id and status = 'pending' and reviewed_at is null
  );
create policy "see own brand claims" on public.brand_claims
  for select to authenticated using ((select auth.uid()) = user_id);
-- A rejected claim may be withdrawn and filed again.
create policy "withdraw own brand claims" on public.brand_claims
  for delete to authenticated using ((select auth.uid()) = user_id and status <> 'approved');

create table public.brand_members (
  brand text not null references public.brands (name) on update cascade on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (brand, user_id)
);
create index brand_members_user_idx on public.brand_members (user_id);

alter table public.brand_members enable row level security;
create policy "see own brand memberships" on public.brand_members
  for select to authenticated using ((select auth.uid()) = user_id);

-- For moderators: select public.approve_brand_claim('<claim id>');
create function public.approve_brand_claim(claim_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  c public.brand_claims;
begin
  update public.brand_claims set status = 'approved', reviewed_at = now()
  where id = claim_id returning * into c;
  if c.id is null then
    raise exception 'No brand claim %', claim_id;
  end if;
  insert into public.brand_members (brand, user_id) values (c.brand, c.user_id)
  on conflict do nothing;
  update public.brands set verified = true where name = c.brand;
end;
$$;
revoke execute on function public.approve_brand_claim(uuid) from public, anon, authenticated;

create function public.is_brand_member(b text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.brand_members where brand = b and user_id = (select auth.uid())
  );
$$;
revoke execute on function public.is_brand_member(text) from public, anon;
grant execute on function public.is_brand_member(text) to authenticated;

-- Uploads -----------------------------------------------------------------------
-- Brand members upload into their own folder of product-images ("<user id>/<file>.jpg"),
-- then point a product or their brand at the file through the functions below. The
-- functions check both the folder and the membership, so a member can only ever touch
-- their own brand, with their own files.
create policy "brand members upload product images" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.brand_members m where m.user_id = (select auth.uid()))
  );

create policy "brand members delete own uploads" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create function public.set_product_image(p_product_id uuid, p_path text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  b text;
begin
  select brand into b from public.products where id = p_product_id;
  if b is null then
    raise exception 'No product %', p_product_id;
  end if;
  if not public.is_brand_member(b) then
    raise exception 'Not a member of brand %', b using errcode = '42501';
  end if;
  if p_path is null or p_path not like (select auth.uid())::text || '/%' then
    raise exception 'Image must be in your own folder' using errcode = '42501';
  end if;
  update public.products set image_path = p_path where id = p_product_id;
end;
$$;
revoke execute on function public.set_product_image(uuid, text) from public, anon;
grant execute on function public.set_product_image(uuid, text) to authenticated;

create function public.set_brand_logo(p_brand text, p_path text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_brand_member(p_brand) then
    raise exception 'Not a member of brand %', p_brand using errcode = '42501';
  end if;
  if p_path is null or p_path not like (select auth.uid())::text || '/%' then
    raise exception 'Image must be in your own folder' using errcode = '42501';
  end if;
  update public.brands set logo_path = p_path where name = p_brand;
end;
$$;
revoke execute on function public.set_brand_logo(text, text) from public, anon;
grant execute on function public.set_brand_logo(text, text) to authenticated;
