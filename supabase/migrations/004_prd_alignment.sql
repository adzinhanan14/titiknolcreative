-- Melengkapi kebutuhan PRD yang belum ada di skema dasar.
create table if not exists public.service_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  display_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.service_categories enable row level security;

drop policy if exists "Public reads active categories" on public.service_categories;
create policy "Public reads active categories" on public.service_categories
  for select using (is_active = true);

drop policy if exists "Admin manages categories" on public.service_categories;
create policy "Admin manages categories" on public.service_categories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

alter table public.service_packages
  add column if not exists category_id uuid references public.service_categories(id) on delete set null;

create index if not exists idx_service_packages_category on public.service_packages(category_id);

alter table public.payments
  add column if not exists gateway_order_id text;

create unique index if not exists payments_gateway_order_id_unique
  on public.payments(gateway_order_id)
  where gateway_order_id is not null;

alter table public.bookings
  add column if not exists invoice_number text,
  add column if not exists slot_held_until timestamptz,
  add column if not exists expires_at timestamptz;

create unique index if not exists bookings_invoice_number_unique
  on public.bookings(invoice_number)
  where invoice_number is not null;

create table if not exists public.invoice_settings (
  id uuid primary key default gen_random_uuid(),
  prefix text not null default 'INV',
  next_number integer not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.invoice_settings enable row level security;

drop policy if exists "Admin manages invoice settings" on public.invoice_settings;
create policy "Admin manages invoice settings" on public.invoice_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

insert into public.invoice_settings(prefix, next_number)
select 'INV', 1
where not exists (select 1 from public.invoice_settings);
