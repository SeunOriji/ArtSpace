-- Events that artists host (exhibitions, fairs, workshops, talks), and bookings for them.

create table events (
  id           uuid primary key default gen_random_uuid(),
  host_id      text not null references profiles (user_id) on delete cascade,
  status       text not null default 'published' check (status in ('draft', 'published', 'cancelled')),
  type         text not null check (type in ('exhibition', 'fair', 'workshop', 'talk')),
  title        text not null check (char_length(btrim(title)) between 1 and 120),
  description  text not null default '' check (char_length(description) <= 2000),
  start_date   date not null,
  end_date     date not null,
  -- 24-hour "HH:MM", or empty when the time isn't set.
  start_time   text not null default '' check (start_time = '' or start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  online       boolean not null default false,
  venue        text not null default '' check (char_length(venue) <= 120),
  city         text not null default '' check (char_length(city) <= 80),
  -- Only the host and people who booked can read this (see event_stream_link below).
  stream_link  text check (stream_link is null or (stream_link ~ '^https?://' and char_length(stream_link) <= 300)),
  -- [{ "name": ..., "price": whole naira, "available": n }]; empty means free entry.
  tiers        jsonb not null default '[]' check (jsonb_typeof(tiers) = 'array' and jsonb_array_length(tiers) <= 10),
  banner_url   text check (banner_url is null or banner_url ~ '^https://[a-z0-9]+\.public\.blob\.vercel-storage\.com/events/'),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint dates_in_order check (end_date >= start_date),
  -- A listed event needs somewhere to happen.
  constraint has_a_place check (
    status = 'draft' or (online and stream_link is not null) or (not online and char_length(btrim(venue)) > 0)
  )
);
create index events_upcoming_idx on events (end_date) where status = 'published';
create index events_host_idx on events (host_id, start_date desc);

alter table events enable row level security;
grant select (id, host_id, status, type, title, description, start_date, end_date, start_time, online, venue, city,
              tiers, banner_url, created_at, updated_at) on events to app_user;
grant insert, delete on events to app_user;
grant update (status, type, title, description, start_date, end_date, start_time, online, venue, city, stream_link,
              tiers, banner_url, updated_at) on events to app_user;

create policy events_read on events for select to app_user
  using (status <> 'draft' or host_id = current_setting('app.user_id', true));
create policy events_create on events for insert to app_user
  with check (host_id = current_setting('app.user_id', true) and is_artist(host_id));
create policy events_edit on events for update to app_user
  using (host_id = current_setting('app.user_id', true))
  with check (host_id = current_setting('app.user_id', true));
create policy events_remove on events for delete to app_user
  using (host_id = current_setting('app.user_id', true));

-- Bookings so far pointed at the sample events, which no longer exist.
delete from event_bookings;
alter table event_bookings drop constraint if exists event_bookings_event_id_check;
alter table event_bookings alter column event_id type uuid using event_id::uuid;
alter table event_bookings add constraint event_bookings_event_fk foreign key (event_id) references events (id) on delete cascade;

-- Places reserved so far, counting everyone's bookings.
create function event_places_taken(e uuid) returns int language sql stable security definer set search_path = public as
  $$ select coalesce(sum(quantity), 0)::int from event_bookings where event_id = e $$;
grant execute on function event_places_taken(uuid) to app_user;

-- The streaming link, for the host and for people who have booked.
create function event_stream_link(e uuid) returns text language sql stable security definer set search_path = public as
  $$ select ev.stream_link from events ev
     where ev.id = e and ev.status = 'published'
       and (ev.host_id = current_setting('app.user_id', true)
            or exists (select 1 from event_bookings b where b.event_id = e and b.user_id = current_setting('app.user_id', true))) $$;
grant execute on function event_stream_link(uuid) to app_user;
