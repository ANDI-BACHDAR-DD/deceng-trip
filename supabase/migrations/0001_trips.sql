-- Optional. The app works completely without it. With it, somebody who signs in finds the same trips on a second device.
-- Ticket files are not part of it: they never leave the device on which they were saved.
-- Every row belongs to one person, and row level security lets nobody else see it.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  created_at timestamptz not null default now()
);

create table public.trips (
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  name text not null default '' check (char_length(name) <= 120),
  kind text not null default 'leisure' check (kind in ('study', 'race', 'leisure')),
  start_date date,
  end_date date,
  base_currency text not null default 'IDR' check (base_currency in ('IDR', 'CHF', 'EUR', 'USD', 'SGD', 'JPY')),
  -- Places, members, limits and budget, in the shape in which the app keeps them.
  data jsonb not null default '{}' check (pg_column_size(data) <= 32768),
  updated_at bigint not null,
  deleted boolean not null default false,
  changed_at timestamptz not null default now(),
  primary key (owner_id, id)
);

create table public.itinerary_items (
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  trip_id text not null,
  data jsonb not null default '{}' check (pg_column_size(data) <= 32768),
  updated_at bigint not null,
  deleted boolean not null default false,
  changed_at timestamptz not null default now(),
  primary key (owner_id, id)
);
create table public.packing_items (like public.itinerary_items including all, foreign key (owner_id) references auth.users (id) on delete cascade);
create table public.trip_expenses (like public.itinerary_items including all, foreign key (owner_id) references auth.users (id) on delete cascade);
create table public.trip_milestones (like public.itinerary_items including all, foreign key (owner_id) references auth.users (id) on delete cascade);

-- The newest change wins, whichever device reports first. The time of arrival is what other devices ask for.
create function public.keep_newest() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  new.changed_at := clock_timestamp();
  return new;
end;
$$;

do $$
declare
  name text;
begin
  foreach name in array array['trips', 'itinerary_items', 'packing_items', 'trip_expenses', 'trip_milestones'] loop
    execute format('create index %I on public.%I (owner_id, changed_at)', name || '_changed', name);
    execute format('create trigger keep_newest before insert or update on public.%I for each row execute function public.keep_newest()', name);
    execute format('alter table public.%I enable row level security', name);
    execute format('create policy "Owners read" on public.%I for select to authenticated using ((select auth.uid()) = owner_id)', name);
    execute format('create policy "Owners add" on public.%I for insert to authenticated with check ((select auth.uid()) = owner_id)', name);
    execute format('create policy "Owners change" on public.%I for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id)', name);
    execute format('create policy "Owners delete" on public.%I for delete to authenticated using ((select auth.uid()) = owner_id)', name);
    execute format('revoke all on public.%I from anon', name);
    execute format('grant select, insert, update, delete on public.%I to authenticated', name);
  end loop;
end;
$$;

alter table public.profiles enable row level security;
create policy "Own profile, read" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "Own profile, change" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
revoke all on public.profiles from anon;
grant select, update on public.profiles to authenticated;

create function public.add_profile() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end;
$$;
revoke execute on function public.add_profile() from public, anon, authenticated;
create trigger add_profile after insert on auth.users for each row execute function public.add_profile();
