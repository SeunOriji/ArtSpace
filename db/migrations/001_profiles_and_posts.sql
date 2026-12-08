-- Profiles (public username, display name, bio) and posts.
--
-- Security model: the app connects as the database owner, but every query from a
-- request runs inside a transaction that switches to the restricted `app_user`
-- role and records who is asking in `app.user_id` (see lib/db.ts). Row-level
-- security below then decides what that person may read or change, so a bug in
-- the app's own checks still can't touch another user's rows.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'app_user') then
    create role app_user nologin;
  end if;
end
$$;

-- Lets the owner connection switch to app_user with SET LOCAL ROLE.
grant app_user to current_user;
grant usage on schema public to app_user;

create table profiles (
  user_id      text primary key,                       -- Clerk user id
  username     text not null unique,
  role         text not null check (role in ('artist', 'collector', 'admin')),
  display_name text not null default '' check (char_length(display_name) <= 80),
  bio          text not null default '' check (char_length(bio) <= 280),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  -- 3–24 characters: lowercase letters, numbers, underscores and single dots, not at either end.
  constraint username_format check (
    username ~ '^[a-z0-9_][a-z0-9_.]{1,22}[a-z0-9_]$' and username !~ '\.\.'
  )
);

create table posts (
  id         uuid primary key default gen_random_uuid(),
  author_id  text not null references profiles (user_id) on delete cascade,
  body       text not null default '' check (char_length(body) <= 1000),
  -- Only images stored in ArtSpace's own public file store.
  image_url  text check (image_url is null or image_url ~ '^https://[a-z0-9]+\.public\.blob\.vercel-storage\.com/'),
  created_at timestamptz not null default now(),
  constraint post_not_empty check (char_length(btrim(body)) > 0 or image_url is not null)
);

create index posts_author_created_idx on posts (author_id, created_at desc);

-- Row-level security ---------------------------------------------------------

alter table profiles enable row level security;
alter table posts enable row level security;

-- Profiles are public. People can create only their own, as artist or collector
-- (never admin), and change only their own username, display name and bio.
grant select, insert on profiles to app_user;
grant update (username, display_name, bio, updated_at) on profiles to app_user;

create policy profiles_read on profiles for select to app_user using (true);
create policy profiles_insert_own on profiles for insert to app_user
  with check (user_id = current_setting('app.user_id', true) and role in ('artist', 'collector'));
create policy profiles_update_own on profiles for update to app_user
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));

-- Posts are public. People can publish and delete only their own.
grant select, insert, delete on posts to app_user;

create policy posts_read on posts for select to app_user using (true);
create policy posts_insert_own on posts for insert to app_user
  with check (author_id = current_setting('app.user_id', true));
create policy posts_delete_own on posts for delete to app_user
  using (author_id = current_setting('app.user_id', true));
