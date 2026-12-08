-- Likes, saves, comments and reports on published works.

create table work_likes (
  user_id    text not null references profiles (user_id) on delete cascade,
  work_id    uuid not null references artworks (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, work_id)
);
create index work_likes_work_idx on work_likes (work_id);

create table work_saves (
  user_id    text not null references profiles (user_id) on delete cascade,
  work_id    uuid not null references artworks (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, work_id)
);

create table work_comments (
  id         uuid primary key default gen_random_uuid(),
  work_id    uuid not null references artworks (id) on delete cascade,
  author_id  text not null references profiles (user_id) on delete cascade,
  body       text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index work_comments_work_idx on work_comments (work_id, created_at);

-- Reports go to ArtSpace staff; people can file them but not read them back.
create table work_reports (
  user_id    text not null references profiles (user_id) on delete cascade,
  work_id    uuid not null references artworks (id) on delete cascade,
  reason     text not null default '' check (char_length(reason) <= 500),
  created_at timestamptz not null default now(),
  primary key (user_id, work_id)
);

alter table work_likes enable row level security;
alter table work_saves enable row level security;
alter table work_comments enable row level security;
alter table work_reports enable row level security;

grant select, insert, delete on work_likes, work_saves, work_comments to app_user;
grant insert on work_reports to app_user;

-- True when the work is published (or sold), so drafts can't collect likes or comments.
create function public_work(w uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from artworks where id = w and status <> 'draft') $$;
grant execute on function public_work(uuid) to app_user;

create policy likes_read on work_likes for select to app_user using (true);
create policy likes_add on work_likes for insert to app_user
  with check (user_id = current_setting('app.user_id', true) and public_work(work_id));
create policy likes_remove on work_likes for delete to app_user
  using (user_id = current_setting('app.user_id', true));

-- Saves are private to the person who saved.
create policy saves_read on work_saves for select to app_user
  using (user_id = current_setting('app.user_id', true));
create policy saves_add on work_saves for insert to app_user
  with check (user_id = current_setting('app.user_id', true) and public_work(work_id));
create policy saves_remove on work_saves for delete to app_user
  using (user_id = current_setting('app.user_id', true));

create policy comments_read on work_comments for select to app_user using (public_work(work_id));
create policy comments_add on work_comments for insert to app_user
  with check (author_id = current_setting('app.user_id', true) and public_work(work_id));
-- Authors can delete their own comments, and artists can remove comments on their works.
create policy comments_remove on work_comments for delete to app_user
  using (
    author_id = current_setting('app.user_id', true)
    or exists (select 1 from artworks a where a.id = work_id and a.artist_id = current_setting('app.user_id', true))
  );

create policy reports_add on work_reports for insert to app_user
  with check (user_id = current_setting('app.user_id', true) and public_work(work_id));
