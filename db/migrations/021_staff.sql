-- ArtSpace staff, managed from the site. The owner(s) named in STAFF_USER_IDS can always get in
-- and are the only people who can add or remove staff; everyone else here is a moderator.
-- Only the server's owner connection reads or writes these tables.

create table staff (
  user_id    text primary key references profiles (user_id) on delete cascade,
  role       text not null default 'moderator' check (role in ('moderator')),
  added_by   text not null,
  created_at timestamptz not null default now()
);
alter table staff enable row level security;
revoke all on staff from app_user;

-- Who gave or took away access, and when.
create table staff_log (
  id         bigint generated always as identity primary key,
  actor_id   text not null,
  target_id  text not null,
  action     text not null check (action in ('added', 'removed')),
  at         timestamptz not null default now()
);
alter table staff_log enable row level security;
revoke all on staff_log from app_user;
