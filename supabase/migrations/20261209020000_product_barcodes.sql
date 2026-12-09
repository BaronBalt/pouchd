-- Barcodes on cans (EAN-8, UPC-A, EAN-13, GTIN-14), linked to products by the users who
-- scan them. The first person to scan an unknown code picks the product; everyone after
-- them lands on it directly.
--
-- One code, one product (unique). A wrong link is fixed by whoever added it, by a member
-- of the product's brand, or by the moderators after a report ('barcode' reports).
create table public.product_barcodes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[0-9]{8,14}$'),
  product_id uuid not null references public.products (id) on delete cascade,
  added_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index product_barcodes_product_idx on public.product_barcodes (product_id);

alter table public.product_barcodes enable row level security;

create policy "barcodes are visible to users" on public.product_barcodes
  for select to authenticated using (true);

create policy "users link barcodes" on public.product_barcodes
  for insert to authenticated
  with check (added_by = (select auth.uid()));

-- Changing a link is removing it and linking again, so there is no update policy.
create policy "adder or brand removes a barcode" on public.product_barcodes
  for delete to authenticated
  using (
    added_by = (select auth.uid())
    or exists (
      select 1 from public.products p
      where p.id = product_id and public.is_brand_member(p.brand)
    )
  );

-- Reports can now point at a barcode link, for "this is the wrong product".
alter table public.reports drop constraint reports_target_type_check;
alter table public.reports add constraint reports_target_type_check
  check (target_type in ('checkin', 'comment', 'user', 'barcode'));
alter table public.reports drop constraint reports_reason_check;
alter table public.reports add constraint reports_reason_check
  check (reason in ('spam', 'harassment', 'inappropriate', 'sales', 'minor', 'other', 'wrong_product'));
