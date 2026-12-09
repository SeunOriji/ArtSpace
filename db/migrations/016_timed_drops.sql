-- Timed drops: an edition can be listed ahead of its release, and bought only from release_at on.
-- Collectors can ask to be emailed when it's released.

alter table artworks add column release_at timestamptz;
alter table artworks add constraint release_only_for_editions check (release_at is null or edition_size is not null);
grant select (release_at), insert (release_at), update (release_at) on artworks to app_user;
create index artworks_upcoming on artworks (release_at) where release_at is not null;

create table drop_reminders (
  user_id     text not null references profiles (user_id) on delete cascade,
  work_id     uuid not null references artworks (id) on delete cascade,
  created_at  timestamptz not null default now(),
  -- Set when the "it's live" email was queued, so each person is told once.
  notified_at timestamptz,
  primary key (user_id, work_id)
);
alter table drop_reminders enable row level security;
grant select, insert, delete on drop_reminders to app_user;

create policy reminders_own_read on drop_reminders for select to app_user
  using (user_id = current_setting('app.user_id', true));
-- Only for works that are published and not released yet.
create policy reminders_add on drop_reminders for insert to app_user
  with check (user_id = current_setting('app.user_id', true) and notified_at is null
              and exists (select 1 from artworks a where a.id = work_id and a.status = 'published' and a.release_at > now()));
create policy reminders_remove on drop_reminders for delete to app_user
  using (user_id = current_setting('app.user_id', true));
