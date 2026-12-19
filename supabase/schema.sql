-- FIX NOW | Supabase PostgreSQL schema
-- Run the complete script in Supabase Dashboard -> SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  role text not null default 'customer' check (role in ('customer','provider','admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text not null default '',
  icon text not null default 'wrench',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete restrict,
  provider_id uuid references public.profiles(id) on delete set null,
  service_id uuid not null references public.services(id) on delete restrict,
  address text not null,
  phone text not null,
  preferred_date date not null,
  preferred_time text not null,
  description text not null default '',
  status text not null default 'pending' check (status in ('pending','accepted','completed','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint booking_date_not_past check (preferred_date >= current_date)
);

create index if not exists bookings_customer_id_idx on public.bookings(customer_id);
create index if not exists bookings_provider_id_idx on public.bookings(provider_id);
create index if not exists bookings_status_idx on public.bookings(status);
create index if not exists bookings_date_idx on public.bookings(preferred_date);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), coalesce(new.raw_user_meta_data->>'phone',''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

alter table public.profiles enable row level security;
alter table public.services enable row level security;
alter table public.bookings enable row level security;

drop policy if exists "Profiles visible to owner or admin" on public.profiles;
create policy "Profiles visible to owner or admin" on public.profiles
for select to authenticated using (id = auth.uid() or public.is_admin());

drop policy if exists "Users can update their own basic profile" on public.profiles;
create policy "Users can update their own basic profile" on public.profiles
for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "Services are public to read" on public.services;
create policy "Services are public to read" on public.services
for select to anon, authenticated using (is_active = true or public.is_admin());

drop policy if exists "Customers read own bookings" on public.bookings;
create policy "Customers read own bookings" on public.bookings
for select to authenticated using (customer_id = auth.uid() or provider_id = auth.uid() or public.is_admin());

drop policy if exists "Customers create own bookings" on public.bookings;
create policy "Customers create own bookings" on public.bookings
for insert to authenticated with check (customer_id = auth.uid());

drop policy if exists "Customers cancel own bookings" on public.bookings;
create policy "Customers cancel own bookings" on public.bookings
for update to authenticated using (customer_id = auth.uid() or provider_id = auth.uid() or public.is_admin())
with check (customer_id = auth.uid() or provider_id = auth.uid() or public.is_admin());

-- Prevent ordinary users from changing their own role through the browser API.
revoke update on public.profiles from authenticated;
grant update (full_name, phone, updated_at) on public.profiles to authenticated;
grant select on public.profiles to authenticated;
grant select on public.services to anon, authenticated;
revoke update on public.bookings from authenticated;\ngrant select, insert on public.bookings to authenticated;

insert into public.services (name, description, icon) values
('Plumbing','Leaks, blocked drains, taps and pipe repairs.','droplet'),
('Electrical','Lighting, wiring, switches and electrical faults.','zap'),
('Air Conditioning','AC installation, cleaning and maintenance.','snowflake'),
('Appliance Repair','Washing machines, refrigerators and home appliances.','washing-machine')
on conflict (name) do update set description = excluded.description, icon = excluded.icon, is_active = true;

-- After creating your account, promote YOUR account to admin from the SQL editor:
-- update public.profiles set role = 'admin' where id = 'YOUR_AUTH_USER_UUID';
