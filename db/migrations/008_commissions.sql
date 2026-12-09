-- Commission requests from collectors to artists, the artist's quote, and progress through the work.

-- Each artist's commission settings (open or closed, price tiers, terms). Public, like the rest of a profile.
alter table profiles add column commission_settings jsonb;
grant update (commission_settings) on profiles to app_user;

create table commissions (
  id            uuid primary key default gen_random_uuid(),
  artist_id     text not null references profiles (user_id) on delete cascade,
  collector_id  text not null references profiles (user_id) on delete cascade,
  title         text not null check (char_length(btrim(title)) between 1 and 120),
  brief         text not null check (char_length(btrim(brief)) between 1 and 2000),
  budget_min    bigint check (budget_min between 1 and 1000000000),
  budget_max    bigint check (budget_max between 1 and 1000000000),
  needed_by     date,
  status        text not null default 'requested'
                check (status in ('requested', 'quoted', 'declined', 'withdrawn', 'active', 'completed')),
  -- {title, total, depositPercent, deliveryDate, revisionsIncluded, note, milestones: [{label, amount}]}
  quote         jsonb,
  -- While active: 0 deposit, 1 sketch approval, 2 making, 3 delivery.
  stage         smallint not null default 0 check (stage between 0 and 3),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  quoted_at     timestamptz,
  accepted_at   timestamptz,
  completed_at  timestamptz,
  constraint not_yourself check (artist_id <> collector_id),
  constraint budget_order check (budget_min is null or budget_max is null or budget_min <= budget_max),
  constraint quote_when_needed check (status in ('requested', 'withdrawn') or status = 'declined' or quote is not null)
);
create index commissions_artist_idx on commissions (artist_id, created_at desc);
create index commissions_collector_idx on commissions (collector_id, created_at desc);

alter table commissions enable row level security;
grant select, insert on commissions to app_user;
grant update (status, quote, stage, updated_at, quoted_at, accepted_at, completed_at) on commissions to app_user;

create function is_artist(u text) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from profiles where user_id = u and role = 'artist') $$;
grant execute on function is_artist(text) to app_user;

create policy commissions_read on commissions for select to app_user
  using (current_setting('app.user_id', true) in (artist_id, collector_id));
create policy commissions_request on commissions for insert to app_user
  with check (collector_id = current_setting('app.user_id', true) and status = 'requested'
              and quote is null and stage = 0 and is_artist(artist_id));
create policy commissions_progress on commissions for update to app_user
  using (current_setting('app.user_id', true) in (artist_id, collector_id))
  with check (current_setting('app.user_id', true) in (artist_id, collector_id));
