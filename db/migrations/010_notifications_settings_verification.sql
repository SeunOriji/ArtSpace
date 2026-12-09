-- When each person last read their notifications, their account settings, and artist verification.

alter table profiles add column notifications_read_at timestamptz not null default now();
-- {notifications: {sales, commissions, comments, events}, payoutCurrency}
alter table profiles add column settings jsonb not null default '{}'::jsonb;
grant update (notifications_read_at, settings) on profiles to app_user;

-- Profiles are public, but settings aren't: hide the column from other people.
revoke select on profiles from app_user;
grant select (user_id, username, role, display_name, bio, avatar_url, created_at, updated_at, discipline, location,
              availability, instagram, twitter, linkedin, website, cover_url, commission_settings,
              notifications_read_at) on profiles to app_user;

create function my_settings() returns jsonb language sql stable security definer set search_path = public as
  $$ select settings from profiles where user_id = current_setting('app.user_id', true) $$;
grant execute on function my_settings() to app_user;

create table verification_requests (
  user_id        text primary key references profiles (user_id) on delete cascade,
  status         text not null default 'in_review' check (status in ('in_review', 'verified', 'rejected')),
  -- Paths in the private Blob store; only staff can open them.
  identity_path  text not null check (identity_path ~ '^verification/[^/]+/identity-'),
  studio_path    text not null check (studio_path ~ '^verification/[^/]+/studio-'),
  -- A published work of theirs whose Proof-of-Craft video shows them making it.
  craft_work_id  uuid references artworks (id) on delete set null,
  note           text not null default '' check (char_length(note) <= 1000),
  submitted_at   timestamptz not null default now(),
  reviewed_at    timestamptz
);
alter table verification_requests enable row level security;
grant select, insert on verification_requests to app_user;
grant update (status, identity_path, studio_path, craft_work_id, submitted_at) on verification_requests to app_user;

create policy verification_own_read on verification_requests for select to app_user
  using (user_id = current_setting('app.user_id', true));
create policy verification_submit on verification_requests for insert to app_user
  with check (user_id = current_setting('app.user_id', true) and status = 'in_review' and is_artist(user_id)
              and identity_path like 'verification/' || user_id || '/%'
              and studio_path like 'verification/' || user_id || '/%');
-- People can send again after a rejection, but can't mark themselves verified.
create policy verification_resubmit on verification_requests for update to app_user
  using (user_id = current_setting('app.user_id', true) and status = 'rejected')
  with check (user_id = current_setting('app.user_id', true) and status = 'in_review'
              and identity_path like 'verification/' || user_id || '/%'
              and studio_path like 'verification/' || user_id || '/%');
