-- Orders for works, one per artist per checkout, and event bookings.

create table orders (
  id               uuid primary key default gen_random_uuid(),
  number           text not null unique check (number ~ '^ASP-[A-Z0-9]{6}$'),
  buyer_id         text not null references profiles (user_id) on delete restrict,
  artist_id        text not null references profiles (user_id) on delete restrict,
  -- Online payment isn't connected yet: the artist confirms payment once it reaches them.
  status           text not null default 'awaiting_payment'
                   check (status in ('awaiting_payment', 'paid', 'shipped', 'delivered', 'cancelled')),
  subtotal         bigint not null check (subtotal >= 0),
  discount         bigint not null default 0 check (discount >= 0),
  shipping         bigint not null default 0 check (shipping >= 0),
  total            bigint not null check (total >= 0),
  delivery_address text not null check (char_length(btrim(delivery_address)) between 5 and 300),
  created_at       timestamptz not null default now(),
  paid_at          timestamptz,
  shipped_at       timestamptz,
  delivered_at     timestamptz,
  cancelled_at     timestamptz,
  constraint not_your_own check (buyer_id <> artist_id)
);
create index orders_buyer_idx on orders (buyer_id, created_at desc);
create index orders_artist_idx on orders (artist_id, created_at desc);

-- What was bought, as it was at the time.
create table order_items (
  order_id   uuid not null references orders (id) on delete cascade,
  work_id    uuid references artworks (id) on delete set null,
  title      text not null,
  medium     text not null default '',
  edition    text not null default '',
  image_url  text not null,
  price      bigint not null check (price >= 0),
  primary key (order_id, title, image_url)
);

alter table orders enable row level security;
alter table order_items enable row level security;
grant select, insert on orders, order_items to app_user;
grant update (status, paid_at, shipped_at, delivered_at, cancelled_at) on orders to app_user;

create policy orders_read on orders for select to app_user
  using (current_setting('app.user_id', true) in (buyer_id, artist_id));
create policy orders_place on orders for insert to app_user
  with check (buyer_id = current_setting('app.user_id', true) and status = 'awaiting_payment');
create policy orders_progress on orders for update to app_user
  using (current_setting('app.user_id', true) in (buyer_id, artist_id))
  with check (current_setting('app.user_id', true) in (buyer_id, artist_id));

create function can_see_order(o uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from orders where id = o and current_setting('app.user_id', true) in (buyer_id, artist_id)) $$;
create function owns_order(o uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from orders where id = o and buyer_id = current_setting('app.user_id', true)
                    and status = 'awaiting_payment') $$;
grant execute on function can_see_order(uuid), owns_order(uuid) to app_user;

create policy items_read on order_items for select to app_user using (can_see_order(order_id));
create policy items_add on order_items for insert to app_user with check (owns_order(order_id));

-- Event bookings. Events are still sample content, so they're keyed by the event's id in the app.
create table event_bookings (
  user_id    text not null references profiles (user_id) on delete cascade,
  event_id   text not null check (char_length(event_id) between 1 and 60),
  quantity   smallint not null check (quantity between 1 and 10),
  created_at timestamptz not null default now(),
  primary key (user_id, event_id)
);
alter table event_bookings enable row level security;
grant select, insert, update (quantity), delete on event_bookings to app_user;
create policy bookings_own on event_bookings for all to app_user
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));
