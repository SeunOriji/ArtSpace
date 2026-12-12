-- Moderation: reports, account status, hidden content and the record of what staff decided.
--
-- Account status (terms 13.4):
--   active     normal.
--   limited    first confirmed violation: can't comment or message, for 7 days.
--   suspended  second violation: can't post, list, message or sell, for 30 days. Content is hidden.
--   removed    permanent. Content is hidden and sign-in is blocked in Clerk.
-- `status_until` ends a limit or suspension by itself; account_state() is what everything reads.
--
-- The people who may do something are enforced here, in row-level security, as well as in the
-- app: a restricted account's writes fail at the database even if an action forgets to check.

alter table profiles add column status text not null default 'active'
  check (status in ('active', 'limited', 'suspended', 'removed'));
alter table profiles add column status_until timestamptz;

-- The account's state right now, with an expired limit or suspension counted as active.
create function account_state(u text) returns text language sql stable security definer set search_path = public as
  $$ select coalesce(
       (select case
                 when p.status = 'removed' then 'removed'
                 when p.status <> 'active' and (p.status_until is null or p.status_until > now()) then p.status
                 else 'active'
               end
        from profiles p where p.user_id = u),
       'active') $$;
-- May comment and message.
create function can_talk(u text) returns boolean language sql stable security definer set search_path = public as
  $$ select account_state(u) = 'active' $$;
-- May post, list, sell, book and follow. Also: whether their content is still public.
create function can_make(u text) returns boolean language sql stable security definer set search_path = public as
  $$ select account_state(u) in ('active', 'limited') $$;
grant execute on function account_state(text), can_talk(text), can_make(text) to app_user;

-- Content staff have hidden. The person who made it can still see it, with the reason.
alter table artworks add column hidden_at timestamptz;
alter table posts add column hidden_at timestamptz;
alter table work_comments add column hidden_at timestamptz;

-- A work is public when it's published, not hidden, and its artist is in good standing.
create or replace function public_work(w uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from artworks where id = w and status <> 'draft' and hidden_at is null and can_make(artist_id)) $$;

drop policy artworks_read on artworks;
create policy artworks_read on artworks for select to app_user
  using ((status <> 'draft' and hidden_at is null and can_make(artist_id)) or artist_id = current_setting('app.user_id', true));

drop policy posts_read on posts;
create policy posts_read on posts for select to app_user
  using ((hidden_at is null and can_make(author_id)) or author_id = current_setting('app.user_id', true));

drop policy comments_read on work_comments;
create policy comments_read on work_comments for select to app_user
  using (public_work(work_id) and ((hidden_at is null and can_make(author_id)) or author_id = current_setting('app.user_id', true)));

drop policy events_read on events;
create policy events_read on events for select to app_user
  using ((status <> 'draft' and can_make(host_id)) or host_id = current_setting('app.user_id', true));

-- Restrictive policies are ANDed with the existing ones, so these only ever take rights away.
do $$
declare
  r record;
begin
  for r in
    select * from (values
      ('work_comments', 'insert', 'can_talk'),
      ('messages',      'insert', 'can_talk'),
      ('conversations', 'insert', 'can_talk'),
      ('posts',         'insert', 'can_make'),
      ('artworks',      'insert', 'can_make'),
      ('artworks',      'update', 'can_make'),
      ('events',        'insert', 'can_make'),
      ('events',        'update', 'can_make'),
      ('commissions',   'insert', 'can_make'),
      ('orders',        'insert', 'can_make'),
      ('event_bookings','insert', 'can_make'),
      ('work_likes',    'insert', 'can_make'),
      ('work_saves',    'insert', 'can_make'),
      ('follows',       'insert', 'can_make'),
      ('drop_reminders','insert', 'can_make')
    ) as v(tbl, cmd, fn)
  loop
    if r.cmd = 'insert' then
      execute format(
        'create policy %I on %I as restrictive for insert to app_user with check (%I(current_setting(%L, true)))',
        'good_standing_' || r.cmd, r.tbl, r.fn, 'app.user_id');
    else
      execute format(
        'create policy %I on %I as restrictive for update to app_user using (%I(current_setting(%L, true))) with check (%I(current_setting(%L, true)))',
        'good_standing_' || r.cmd, r.tbl, r.fn, 'app.user_id', r.fn, 'app.user_id');
    end if;
  end loop;
end
$$;

-- Nobody can follow or commission an artist who is suspended or removed.
create policy follows_listed_artist on follows as restrictive for insert to app_user with check (can_make(artist_id));
create policy commissions_listed_artist on commissions as restrictive for insert to app_user with check (can_make(artist_id));

-- Reports. Written and read only by the server's owner connection, after it has checked who is
-- asking, so people can file a report but never read one back. Copyright notices can come from
-- people without an account, so the reporter may be empty.
create table reports (
  id               uuid primary key default gen_random_uuid(),
  reporter_id      text references profiles (user_id) on delete set null,
  -- For a notice from someone without an account: their name and email, as they gave them.
  reporter_contact text not null default '' check (char_length(reporter_contact) <= 600),
  kind             text not null check (kind in ('work', 'comment', 'post', 'message', 'profile', 'copyright')),
  -- The work, comment, post or message id, or the account's user id for a profile report.
  target_id        text not null,
  -- The account responsible for what was reported, if there is one.
  target_user_id   text references profiles (user_id) on delete set null,
  category         text not null check (category in (
                     'threats', 'doxxing', 'intimate_images', 'sexual_coercion', 'stalking', 'child_safety',
                     'harassment', 'hate', 'impersonation', 'fraud', 'copyright', 'other')),
  details          text not null default '' check (char_length(details) <= 3000),
  -- What was reported as it stood when it was reported (a message or comment can be edited or deleted).
  snapshot         text not null default '' check (char_length(snapshot) <= 3000),
  status           text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  -- Terms 4.7 and 12.7: 12 hours for the serious categories, 48 for copyright, 72 for the rest.
  due_at           timestamptz not null,
  decided_by       text,
  decided_at       timestamptz,
  decision_note    text not null default '',
  created_at       timestamptz not null default now()
);
-- One open report per person per thing; a second try is quietly the same report.
create unique index reports_one_open on reports (reporter_id, kind, target_id) where status = 'open' and reporter_id is not null;
create index reports_queue on reports (due_at) where status = 'open';
create index reports_target_user on reports (target_user_id);
alter table reports enable row level security;
revoke all on reports from app_user;

-- Move the old artwork reports over; the new table replaces them.
insert into reports (reporter_id, kind, target_id, target_user_id, category, details, due_at, created_at)
select r.user_id, 'work', r.work_id::text, a.artist_id, 'other', r.reason, r.created_at + interval '72 hours', r.created_at
from work_reports r join artworks a on a.id = r.work_id;
revoke insert on work_reports from app_user;

-- What staff did to whom, and why. The 12-month count of strikes picks the next step (terms 13.4).
create table moderation_actions (
  id         uuid primary key default gen_random_uuid(),
  report_id  uuid references reports (id) on delete set null,
  staff_id   text not null,
  user_id    text not null references profiles (user_id) on delete cascade,
  action     text not null check (action in ('content_removed', 'limited', 'suspended', 'removed', 'reinstated')),
  -- 'conduct' strikes follow the 7-day / 30-day / removal ladder; 'copyright' removes at 3 (terms 12.9).
  track      text not null check (track in ('conduct', 'copyright')),
  strike     boolean not null default true,
  category   text not null,
  note       text not null default '',
  until      timestamptz,
  created_at timestamptz not null default now()
);
create index moderation_actions_user on moderation_actions (user_id, created_at desc);
alter table moderation_actions enable row level security;
revoke all on moderation_actions from app_user;
