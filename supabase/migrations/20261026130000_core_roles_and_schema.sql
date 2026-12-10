create schema if not exists extensions;
create extension if not exists postgis with schema extensions;
grant usage on schema extensions to anon, authenticated;

create type public.app_role as enum ('buyer', 'store_owner', 'admin');
create type public.store_status as enum ('pending', 'active', 'suspended');
create type public.store_application_status as enum ('pending', 'approved', 'rejected');
create type public.product_status as enum ('draft', 'pending', 'live', 'expired', 'sold', 'rejected');
create type public.ledger_type as enum ('purchase', 'spend', 'refund');
create type public.payment_status as enum ('pending', 'confirmed', 'rejected');
create type public.event_type as enum (
  'product_view',
  'search',
  'favorite',
  'unfavorite',
  'call_tap',
  'whatsapp_tap',
  'chat_tap',
  'directions_tap',
  'review',
  'mark_sold'
);
create type public.report_target_type as enum ('product', 'store', 'user', 'review');
create type public.report_status as enum ('open', 'reviewing', 'resolved', 'dismissed');
create type public.review_status as enum ('pending', 'approved', 'rejected');

create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null default 'buyer',
  language text not null default 'ar' check (language in ('ar', 'en')),
  city text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table public.user_private (
  user_id uuid primary key references public.users(id) on delete cascade,
  real_name text,
  email text,
  phone text,
  updated_at timestamptz not null default now()
);

create table public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete restrict,
  name text not null check (length(trim(name)) between 2 and 120),
  logo text,
  cover text,
  description text not null default '',
  phone text,
  whatsapp text,
  city text not null,
  geo extensions.geography(point, 4326),
  address text not null default '',
  hours jsonb not null default '{}'::jsonb,
  delivery_enabled boolean not null default false,
  delivery_areas text[] not null default '{}',
  delivery_fee numeric(12, 2) not null default 0 check (delivery_fee >= 0),
  pickup_enabled boolean not null default true,
  status public.store_status not null default 'pending',
  verified_badge boolean not null default false,
  rating_avg numeric(3, 2) not null default 0 check (rating_avg between 0 and 5),
  response_rate numeric(5, 4) not null default 0 check (response_rate between 0 and 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index stores_geo_gix on public.stores using gist (geo);
create index stores_owner_id_idx on public.stores (owner_id);
create index stores_active_city_idx on public.stores (city) where status = 'active';

create table public.store_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  proposed_name text not null check (length(trim(proposed_name)) between 2 and 120),
  city text not null,
  document_paths text[] not null default '{}',
  status public.store_application_status not null default 'pending',
  reviewed_by uuid references public.users(id) on delete set null,
  review_note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create unique index store_applications_one_pending_per_user_idx
  on public.store_applications (user_id)
  where status = 'pending';

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories(id) on delete restrict,
  name_ar text not null,
  name_en text not null,
  icon text,
  ad_base_fee numeric(12, 2) not null default 0 check (ad_base_fee >= 0),
  attributes_schema jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete restrict,
  category_id uuid not null references public.categories(id) on delete restrict,
  title text not null check (length(trim(title)) between 2 and 180),
  description text not null default '',
  price numeric(14, 2) not null check (price >= 0),
  currency text not null default 'SDG' check (currency ~ '^[A-Z]{3}$'),
  price_updated_at timestamptz not null default now(),
  condition text not null check (condition in ('new', 'used', 'refurbished')),
  stock_status text not null check (stock_status in ('in_stock', 'low_stock', 'out_of_stock')),
  images text[] not null default '{}',
  attributes jsonb not null default '{}'::jsonb,
  status public.product_status not null default 'draft',
  expires_at timestamptz,
  boost_level smallint not null default 0 check (boost_level between 0 and 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index products_live_category_idx on public.products (category_id, created_at desc)
  where status = 'live';
create index products_live_store_idx on public.products (store_id, created_at desc)
  where status = 'live';
create index products_live_price_idx on public.products (price)
  where status = 'live';

create table public.ad_plans (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete restrict,
  duration_days integer not null check (duration_days > 0),
  price numeric(12, 2) not null check (price >= 0),
  boost_level smallint not null default 0 check (boost_level between 0 and 3),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (category_id, duration_days, boost_level)
);

create table public.credits_ledger (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete restrict,
  amount numeric(14, 2) not null,
  type public.ledger_type not null,
  ref text,
  created_at timestamptz not null default now(),
  check (
    (type = 'spend' and amount < 0)
    or (type in ('purchase', 'refund') and amount > 0)
  )
);

create index credits_ledger_store_created_idx
  on public.credits_ledger (store_id, created_at desc);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete restrict,
  method text not null,
  amount numeric(14, 2) not null check (amount > 0),
  receipt_image text,
  status public.payment_status not null default 'pending',
  confirmed_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete set null,
  anon_id text,
  type public.event_type not null,
  product_id uuid references public.products(id) on delete set null,
  store_id uuid references public.stores(id) on delete set null,
  category_id uuid references public.categories(id) on delete set null,
  query text,
  dwell_ms integer check (dwell_ms is null or dwell_ms between 0 and 3600000),
  created_at timestamptz not null default now(),
  constraint events_identity_check check (
    (user_id is not null and anon_id is null)
    or (user_id is null and anon_id is not null and length(anon_id) between 16 and 128)
  ),
  constraint events_query_check check (type <> 'search' or query is not null)
);

create index events_created_type_idx on public.events (created_at desc, type);
create index events_product_created_idx on public.events (product_id, created_at desc)
  where product_id is not null;
create index events_category_query_idx on public.events (category_id, created_at desc)
  where type = 'search';

create table public.favorites (
  user_id uuid not null references public.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create table public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  query text not null check (length(trim(query)) between 1 and 200),
  filters jsonb not null default '{}'::jsonb,
  notifications_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id, query, filters)
);

create table public.follows (
  user_id uuid not null references public.users(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, store_id)
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references public.users(id) on delete restrict,
  store_id uuid not null references public.stores(id) on delete restrict,
  product_id uuid references public.products(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (buyer_id, store_id, product_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.users(id) on delete restrict,
  body text not null check (length(trim(body)) between 1 and 5000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index messages_conversation_created_idx
  on public.messages (conversation_id, created_at);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete restrict,
  store_id uuid not null references public.stores(id) on delete restrict,
  rating smallint not null check (rating between 1 and 5),
  text text not null default '' check (length(text) <= 3000),
  status public.review_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, store_id)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.users(id) on delete restrict,
  target_type public.report_target_type not null,
  target_id uuid not null,
  reason text not null check (length(trim(reason)) between 3 and 2000),
  status public.report_status not null default 'open',
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

create table public.banners (
  id uuid primary key default gen_random_uuid(),
  title_ar text not null,
  title_en text not null,
  image text not null,
  target_url text,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);

create table public.store_analytics_daily (
  store_id uuid not null references public.stores(id) on delete cascade,
  day date not null,
  product_views bigint not null default 0 check (product_views >= 0),
  saves bigint not null default 0 check (saves >= 0),
  contacts bigint not null default 0 check (contacts >= 0),
  directions bigint not null default 0 check (directions >= 0),
  primary key (store_id, day)
);

create function public.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select u.role
  from public.users as u
  where u.id = (select auth.uid())
$$;

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select coalesce(public.current_app_role() = 'admin'::public.app_role, false)
$$;

create function public.owns_store(target_store_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.stores as s
    where s.id = target_store_id
      and s.owner_id = (select auth.uid())
  )
$$;

create function public.can_access_conversation(target_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.conversations as c
    join public.stores as s on s.id = c.store_id
    where c.id = target_conversation_id
      and (
        c.buyer_id = (select auth.uid())
        or (
          s.owner_id = (select auth.uid())
          and public.current_app_role() = 'store_owner'::public.app_role
        )
      )
  )
$$;

revoke all on function public.current_app_role() from public, anon;
revoke all on function public.is_admin() from public;
revoke all on function public.owns_store(uuid) from public;
revoke all on function public.can_access_conversation(uuid) from public, anon;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.owns_store(uuid) to anon, authenticated;
grant execute on function public.current_app_role() to anon, authenticated;
grant execute on function public.can_access_conversation(uuid) to authenticated;

create function public.create_user_profile()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  insert into public.users (id, role)
  values (new.id, 'buyer'::public.app_role)
  on conflict (id) do nothing;

  insert into public.user_private (user_id, email)
  values (new.id, new.email)
  on conflict (user_id) do update set email = excluded.email;

  return new;
end
$$;

create trigger auth_user_profile_created
after insert on auth.users
for each row execute function public.create_user_profile();

insert into public.users (id, role)
select id, 'buyer'::public.app_role
from auth.users
on conflict (id) do nothing;

insert into public.user_private (user_id, email)
select id, email
from auth.users
on conflict (user_id) do nothing;

create function public.guard_user_role()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if (select auth.uid()) is not null
     and not public.is_admin()
     and new.role is distinct from old.role then
    raise exception 'Only an administrator can change a user role';
  end if;
  if (select auth.uid()) is not null and not public.is_admin() then
    new.created_at = old.created_at;
    new.last_seen_at = now();
  end if;
  return new;
end
$$;

create trigger users_role_guard
before update on public.users
for each row execute function public.guard_user_role();

create function public.guard_store_owner_changes()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if (select auth.uid()) is null or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.owner_id <> (select auth.uid())
       or new.status <> 'pending'::public.store_status
       or new.verified_badge then
      raise exception 'Store owners may only create pending, unverified stores for themselves';
    end if;
    new.created_at = now();
  elsif new.created_at is distinct from old.created_at
     or new.owner_id is distinct from old.owner_id
     or new.status is distinct from old.status
     or new.verified_badge is distinct from old.verified_badge
     or new.rating_avg is distinct from old.rating_avg
     or new.response_rate is distinct from old.response_rate then
    raise exception 'Store status, verification, and ratings are administrator-managed';
  end if;

  return new;
end
$$;

create trigger stores_owner_guard
before insert or update on public.stores
for each row execute function public.guard_store_owner_changes();

create function public.guard_store_application_changes()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if (select auth.uid()) is null or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.user_id <> (select auth.uid())
       or new.status <> 'pending'::public.store_application_status
       or new.reviewed_by is not null
       or new.reviewed_at is not null
       or new.review_note is not null then
      raise exception 'Store applications must be submitted as pending by their applicant';
    end if;
    new.created_at = now();
  elsif new.user_id is distinct from old.user_id
     or new.status is distinct from old.status
     or new.reviewed_by is distinct from old.reviewed_by
     or new.reviewed_at is distinct from old.reviewed_at
     or new.review_note is distinct from old.review_note
     or new.created_at is distinct from old.created_at then
    raise exception 'Only administrators can review or reassign store applications';
  end if;

  return new;
end
$$;

create trigger store_applications_owner_guard
before insert or update on public.store_applications
for each row execute function public.guard_store_application_changes();

create function public.promote_approved_store_applicant()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if old.status <> 'approved'::public.store_application_status
     and new.status = 'approved'::public.store_application_status then
    update public.users
      set role = 'store_owner'::public.app_role
      where id = new.user_id;
    new.reviewed_by = coalesce(new.reviewed_by, (select auth.uid()));
    new.reviewed_at = coalesce(new.reviewed_at, now());
  end if;
  return new;
end
$$;

create trigger store_application_approval_promotes_role
before update of status on public.store_applications
for each row execute function public.promote_approved_store_applicant();

create function public.guard_product_owner_changes()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if (select auth.uid()) is null or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status not in ('draft'::public.product_status, 'pending'::public.product_status)
       or new.boost_level <> 0
       or new.expires_at is not null then
      raise exception 'New store products must be unboosted drafts or submitted for approval';
    end if;
  else
    new.created_at = old.created_at;
    if new.boost_level is distinct from old.boost_level
       or new.expires_at is distinct from old.expires_at then
      raise exception 'Only administrators or trusted billing operations can set boosts and expiry';
    end if;
    if new.status is distinct from old.status
       and not (
         (old.status = 'draft' and new.status = 'pending')
         or (old.status = 'pending' and new.status = 'draft')
         or (old.status = 'live' and new.status in ('pending', 'sold'))
         or (old.status = 'expired' and new.status in ('draft', 'pending'))
       ) then
      raise exception 'This product status transition requires administrator approval';
    end if;
  end if;

  return new;
end
$$;

create trigger products_owner_guard
before insert or update on public.products
for each row execute function public.guard_product_owner_changes();

create function public.set_product_price_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'INSERT' then
    new.price_updated_at = now();
    new.created_at = now();
  elsif new.price is distinct from old.price
     or new.currency is distinct from old.currency then
    new.price_updated_at = now();
    new.created_at = old.created_at;
  else
    new.price_updated_at = old.price_updated_at;
    new.created_at = old.created_at;
  end if;
  new.updated_at = now();
  return new;
end
$$;

create trigger products_price_updated
before insert or update on public.products
for each row execute function public.set_product_price_updated_at();

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  new.updated_at = now();
  return new;
end
$$;

create trigger stores_updated_at
before update on public.stores
for each row execute function public.set_updated_at();
create trigger user_private_updated_at
before update on public.user_private
for each row execute function public.set_updated_at();
create trigger payments_updated_at
before update on public.payments
for each row execute function public.set_updated_at();
create trigger conversations_updated_at
before update on public.conversations
for each row execute function public.set_updated_at();

create function public.guard_conversation_participants()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if new.buyer_id is distinct from old.buyer_id
     or new.store_id is distinct from old.store_id
     or new.product_id is distinct from old.product_id
     or new.created_at is distinct from old.created_at then
    raise exception 'Conversation participants and subject cannot be changed';
  end if;
  return new;
end
$$;

create trigger conversations_participants_immutable
before update on public.conversations
for each row execute function public.guard_conversation_participants();

create function public.guard_message_update()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'INSERT' then
    if (select auth.uid()) is not null and not public.is_admin() then
      new.created_at = now();
      new.read_at = null;
    end if;
    return new;
  end if;

  if new.conversation_id is distinct from old.conversation_id
     or new.sender_id is distinct from old.sender_id
     or new.body is distinct from old.body
     or new.created_at is distinct from old.created_at then
    raise exception 'Messages cannot be edited or reassigned';
  end if;
  return new;
end
$$;

create trigger messages_read_marker_only
before insert or update on public.messages
for each row execute function public.guard_message_update();

create function public.guard_review_update()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'INSERT' then
    if (select auth.uid()) is not null and not public.is_admin() then
      new.created_at = now();
      new.updated_at = now();
    end if;
    return new;
  end if;

  if new.user_id is distinct from old.user_id
     or new.store_id is distinct from old.store_id then
    raise exception 'Review author and store cannot be changed';
  end if;
  new.created_at = old.created_at;
  return new;
end
$$;

create trigger reviews_author_store_immutable
before insert or update on public.reviews
for each row execute function public.guard_review_update();

create function public.guard_notification_update()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if new.user_id is distinct from old.user_id
     or new.type is distinct from old.type
     or new.payload is distinct from old.payload
     or new.created_at is distinct from old.created_at then
    raise exception 'Notifications can only be marked as read';
  end if;
  return new;
end
$$;

create trigger notifications_read_marker_only
before update on public.notifications
for each row execute function public.guard_notification_update();
create trigger reviews_updated_at
before update on public.reviews
for each row execute function public.set_updated_at();

create function public.prevent_ledger_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  raise exception 'Credits ledger entries are append-only';
end
$$;

create trigger credits_ledger_append_only
before update or delete on public.credits_ledger
for each row execute function public.prevent_ledger_mutation();

revoke all on function public.create_user_profile() from public, anon, authenticated;
revoke all on function public.guard_user_role() from public, anon, authenticated;
revoke all on function public.guard_store_owner_changes() from public, anon, authenticated;
revoke all on function public.guard_store_application_changes() from public, anon, authenticated;
revoke all on function public.promote_approved_store_applicant() from public, anon, authenticated;
revoke all on function public.guard_product_owner_changes() from public, anon, authenticated;
revoke all on function public.set_product_price_updated_at() from public, anon, authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.guard_conversation_participants() from public, anon, authenticated;
revoke all on function public.guard_message_update() from public, anon, authenticated;
revoke all on function public.guard_review_update() from public, anon, authenticated;
revoke all on function public.guard_notification_update() from public, anon, authenticated;
revoke all on function public.prevent_ledger_mutation() from public, anon, authenticated;

alter table public.users enable row level security;
alter table public.user_private enable row level security;
alter table public.stores enable row level security;
alter table public.store_applications enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.ad_plans enable row level security;
alter table public.credits_ledger enable row level security;
alter table public.payments enable row level security;
alter table public.events enable row level security;
alter table public.favorites enable row level security;
alter table public.saved_searches enable row level security;
alter table public.follows enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.reviews enable row level security;
alter table public.reports enable row level security;
alter table public.notifications enable row level security;
alter table public.banners enable row level security;
alter table public.store_analytics_daily enable row level security;

create policy "Public profiles are readable"
  on public.users for select
  using (
    (select auth.uid()) is null
    or id = (select auth.uid())
    or (select public.current_app_role()) = 'buyer'::public.app_role
    or public.is_admin()
  );
create policy "Users update their own profile"
  on public.users for update
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
create policy "Admins manage profiles"
  on public.users for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Users read their own private data"
  on public.user_private for select
  using (user_id = (select auth.uid()) or public.is_admin());
create policy "Users update their own private data"
  on public.user_private for update
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Admins manage private data"
  on public.user_private for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Active stores are public"
  on public.stores for select
  using (
    (
      status = 'active'
      and (
        (select auth.uid()) is null
        or (select public.current_app_role()) = 'buyer'::public.app_role
      )
    )
    or owner_id = (select auth.uid())
    or public.is_admin()
  );
create policy "Owners create their pending store"
  on public.stores for insert
  with check (
    owner_id = (select auth.uid())
    and status = 'pending'
    and not verified_badge
    and (select public.current_app_role()) = 'store_owner'::public.app_role
  );
create policy "Owners update their store profile"
  on public.stores for update
  using (
    owner_id = (select auth.uid())
    and (select public.current_app_role()) = 'store_owner'::public.app_role
  )
  with check (
    owner_id = (select auth.uid())
    and (select public.current_app_role()) = 'store_owner'::public.app_role
  );
create policy "Admins manage stores"
  on public.stores for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Applicants read their application"
  on public.store_applications for select
  using (user_id = (select auth.uid()) or public.is_admin());
create policy "Buyers submit store applications"
  on public.store_applications for insert
  with check (
    user_id = (select auth.uid())
    and (select public.current_app_role()) = 'buyer'::public.app_role
    and status = 'pending'
  );
create policy "Applicants update pending applications"
  on public.store_applications for update
  using (user_id = (select auth.uid()) and status = 'pending')
  with check (user_id = (select auth.uid()) and status = 'pending');
create policy "Admins manage store applications"
  on public.store_applications for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Active categories are public"
  on public.categories for select
  using (active or public.is_admin());
create policy "Admins manage categories"
  on public.categories for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Live products from active stores are public"
  on public.products for select
  using (
    (
      status = 'live'
      and (
        (select auth.uid()) is null
        or (select public.current_app_role()) = 'buyer'::public.app_role
      )
      and exists (
        select 1 from public.stores s
        where s.id = store_id and s.status = 'active'
      )
    )
    or public.owns_store(store_id)
    or public.is_admin()
  );
create policy "Store owners create their products"
  on public.products for insert
  with check (
    public.owns_store(store_id)
    and (select public.current_app_role()) = 'store_owner'::public.app_role
    and status in ('draft'::public.product_status, 'pending'::public.product_status)
  );
create policy "Store owners update their products"
  on public.products for update
  using (
    public.owns_store(store_id)
    and (select public.current_app_role()) = 'store_owner'::public.app_role
  )
  with check (
    public.owns_store(store_id)
    and (select public.current_app_role()) = 'store_owner'::public.app_role
  );
create policy "Admins manage products"
  on public.products for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Active ad plans are public"
  on public.ad_plans for select
  using (active or public.is_admin());
create policy "Admins manage ad plans"
  on public.ad_plans for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Store owners read their credits ledger"
  on public.credits_ledger for select
  using (
    (
      public.owns_store(store_id)
      and (select public.current_app_role()) = 'store_owner'::public.app_role
    )
    or public.is_admin()
  );
create policy "Trusted backend adds credit ledger entries"
  on public.credits_ledger for insert
  with check (public.is_admin());
create policy "Admins read ledger"
  on public.credits_ledger for select
  using (public.is_admin());

create policy "Store owners read their payments"
  on public.payments for select
  using (
    (
      public.owns_store(store_id)
      and (select public.current_app_role()) = 'store_owner'::public.app_role
    )
    or public.is_admin()
  );
create policy "Store owners submit pending payments"
  on public.payments for insert
  with check (
    public.owns_store(store_id)
    and (select public.current_app_role()) = 'store_owner'::public.app_role
    and status = 'pending'
    and confirmed_by is null
  );
create policy "Admins manage payments"
  on public.payments for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins read analytics events"
  on public.events for select
  using (public.is_admin());

create policy "Users manage their favorites"
  on public.favorites for all
  using (
    user_id = (select auth.uid())
    and (select public.current_app_role()) = 'buyer'::public.app_role
  )
  with check (
    user_id = (select auth.uid())
    and (select public.current_app_role()) = 'buyer'::public.app_role
  );
create policy "Admins manage favorites"
  on public.favorites for all
  using (public.is_admin())
  with check (public.is_admin());
create policy "Users manage their saved searches"
  on public.saved_searches for all
  using (
    user_id = (select auth.uid())
    and (select public.current_app_role()) = 'buyer'::public.app_role
  )
  with check (
    user_id = (select auth.uid())
    and (select public.current_app_role()) = 'buyer'::public.app_role
  );
create policy "Admins manage saved searches"
  on public.saved_searches for all
  using (public.is_admin())
  with check (public.is_admin());
create policy "Users manage their follows"
  on public.follows for all
  using (
    user_id = (select auth.uid())
    and (select public.current_app_role()) = 'buyer'::public.app_role
  )
  with check (
    user_id = (select auth.uid())
    and (select public.current_app_role()) = 'buyer'::public.app_role
  );
create policy "Admins manage follows"
  on public.follows for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Participants read conversations"
  on public.conversations for select
  using (
    buyer_id = (select auth.uid())
    or (
      public.owns_store(store_id)
      and (select public.current_app_role()) = 'store_owner'::public.app_role
    )
    or public.is_admin()
  );
create policy "Buyers start conversations with active stores"
  on public.conversations for insert
  with check (
    buyer_id = (select auth.uid())
    and (select public.current_app_role()) = 'buyer'::public.app_role
    and exists (
      select 1 from public.stores s
      where s.id = store_id and s.status = 'active'
    )
    and (
      product_id is null
      or exists (
        select 1 from public.products p
        where p.id = conversations.product_id
          and p.store_id = conversations.store_id
          and p.status = 'live'
      )
    )
  );
create policy "Participants update conversations"
  on public.conversations for update
  using (
    buyer_id = (select auth.uid())
    or (
      public.owns_store(store_id)
      and (select public.current_app_role()) = 'store_owner'::public.app_role
    )
  )
  with check (
    buyer_id = (select auth.uid())
    or (
      public.owns_store(store_id)
      and (select public.current_app_role()) = 'store_owner'::public.app_role
    )
  );
create policy "Admins manage conversations"
  on public.conversations for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Participants read messages"
  on public.messages for select
  using (
    public.can_access_conversation(conversation_id)
    or public.is_admin()
  );
create policy "Participants send messages as themselves"
  on public.messages for insert
  with check (
    sender_id = (select auth.uid())
    and public.can_access_conversation(conversation_id)
  );
create policy "Participants mark messages read"
  on public.messages for update
  using (public.can_access_conversation(conversation_id))
  with check (public.can_access_conversation(conversation_id));
create policy "Admins manage messages"
  on public.messages for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Approved reviews are public"
  on public.reviews for select
  using (
    (
      status = 'approved'
      and (
        (select auth.uid()) is null
        or (select public.current_app_role()) = 'buyer'::public.app_role
      )
    )
    or user_id = (select auth.uid())
    or public.owns_store(store_id)
    or public.is_admin()
  );
create policy "Buyers submit pending reviews"
  on public.reviews for insert
  with check (
    user_id = (select auth.uid())
    and (select public.current_app_role()) = 'buyer'::public.app_role
    and status = 'pending'
    and exists (
      select 1 from public.stores s
      where s.id = store_id and s.status = 'active'
    )
  );
create policy "Users update their pending reviews"
  on public.reviews for update
  using (user_id = (select auth.uid()) and status = 'pending')
  with check (user_id = (select auth.uid()) and status = 'pending');
create policy "Admins manage reviews"
  on public.reviews for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Users read their own reports"
  on public.reports for select
  using (reporter_id = (select auth.uid()) or public.is_admin());
create policy "Users submit open reports"
  on public.reports for insert
  with check (
    reporter_id = (select auth.uid())
    and (select public.current_app_role()) = 'buyer'::public.app_role
    and status = 'open'
    and resolved_at is null
  );
create policy "Admins manage reports"
  on public.reports for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Users read their notifications"
  on public.notifications for select
  using (user_id = (select auth.uid()) or public.is_admin());
create policy "Users mark their notifications read"
  on public.notifications for update
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Admins manage notifications"
  on public.notifications for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Current banners are public"
  on public.banners for select
  using (
    active
    and starts_at <= now()
    and (ends_at is null or ends_at > now())
  );
create policy "Admins manage banners"
  on public.banners for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Store owners read their aggregate analytics"
  on public.store_analytics_daily for select
  using (
    (
      public.owns_store(store_id)
      and (select public.current_app_role()) = 'store_owner'::public.app_role
    )
    or public.is_admin()
  );
create policy "Trusted backend writes aggregate analytics"
  on public.store_analytics_daily for all
  using (public.is_admin())
  with check (public.is_admin());

revoke insert, update, delete on public.events from anon, authenticated;
revoke update, delete on public.credits_ledger from anon, authenticated;

grant select (id, role, language, city, created_at) on public.users to anon;
grant select on public.stores, public.categories, public.products,
  public.ad_plans, public.reviews, public.banners to anon, authenticated;
grant select, update on public.users to authenticated;
grant select, update on public.user_private to authenticated;
grant select, insert, update on public.stores to authenticated;
grant select, insert, update on public.store_applications to authenticated;
grant select, insert, update on public.products to authenticated;
grant select on public.ad_plans to authenticated;
grant select, insert on public.credits_ledger to authenticated;
grant select, insert on public.payments to authenticated;
grant select on public.events to authenticated;
grant select, insert, delete on public.favorites, public.saved_searches, public.follows
  to authenticated;
grant select, insert, update on public.conversations to authenticated;
grant select, insert on public.messages to authenticated;
grant update (read_at) on public.messages to authenticated;
grant select, insert, update on public.reviews to authenticated;
grant select, insert on public.reports to authenticated;
grant select, update on public.notifications to authenticated;
grant select on public.store_analytics_daily to authenticated;

grant insert, update, delete on public.users, public.user_private, public.stores,
  public.store_applications, public.categories, public.products, public.ad_plans,
  public.credits_ledger, public.payments, public.events, public.favorites,
  public.saved_searches, public.follows, public.conversations, public.messages,
  public.reviews, public.reports, public.notifications, public.banners,
  public.store_analytics_daily to authenticated;
revoke insert, update, delete on public.events from anon, authenticated;
revoke update, delete on public.credits_ledger from anon, authenticated;
grant all on public.users, public.user_private, public.stores, public.store_applications,
  public.categories, public.products, public.ad_plans, public.credits_ledger,
  public.payments, public.events, public.favorites, public.saved_searches,
  public.follows, public.conversations, public.messages, public.reviews,
  public.reports, public.notifications, public.banners, public.store_analytics_daily
  to service_role;
