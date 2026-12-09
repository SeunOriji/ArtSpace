-- Who follows which artist. Public, like a follower count; people only add or remove their own follows.

create table follows (
  follower_id text not null references profiles (user_id) on delete cascade,
  artist_id   text not null references profiles (user_id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, artist_id),
  constraint follow_not_self check (follower_id <> artist_id)
);
create index follows_by_artist on follows (artist_id);
alter table follows enable row level security;
grant select, insert, delete on follows to app_user;

create policy follows_read on follows for select to app_user using (true);
create policy follows_add on follows for insert to app_user
  with check (follower_id = current_setting('app.user_id', true) and is_artist(artist_id));
create policy follows_remove on follows for delete to app_user
  using (follower_id = current_setting('app.user_id', true));
