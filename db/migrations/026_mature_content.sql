-- Mature Content (Terms 5.3). An Artist marks a work or post as Mature. It is shown only to people who have confirmed
-- they are 18 or older and chosen to see it, and to its owner. Everyone else, including signed-out visitors and link
-- previews, doesn't receive it at all.
alter table artworks add column mature boolean not null default false;
alter table posts add column mature boolean not null default false;
grant select (mature), insert (mature), update (mature) on artworks to app_user;

-- Who has confirmed they are 18+ and asked to see Mature Content. Private to each person.
create table adult_confirmations (
  user_id      text primary key references profiles (user_id) on delete cascade,
  confirmed_at timestamptz not null default now()
);
alter table adult_confirmations enable row level security;
grant select, insert, delete on adult_confirmations to app_user;
create policy adult_own on adult_confirmations for all to app_user
  using (user_id = current_setting('app.user_id', true)) with check (user_id = current_setting('app.user_id', true));

create function sees_mature(owner text) returns boolean language sql stable security definer set search_path = public as
  $$ select current_setting('app.user_id', true) = owner
       or exists (select 1 from adult_confirmations where user_id = current_setting('app.user_id', true)) $$;
grant execute on function sees_mature(text) to app_user;

create or replace function public_work(w uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from artworks where id = w and status <> 'draft' and hidden_at is null and can_make(artist_id)
                      and not blocked_by(artist_id) and (not mature or sees_mature(artist_id))) $$;

drop policy artworks_read on artworks;
create policy artworks_read on artworks for select to app_user
  using ((status <> 'draft' and hidden_at is null and can_make(artist_id) and not blocked_by(artist_id) and (not mature or sees_mature(artist_id)))
         or artist_id = current_setting('app.user_id', true));

drop policy posts_read on posts;
create policy posts_read on posts for select to app_user
  using ((hidden_at is null and can_make(author_id) and not blocked_by(author_id) and (not mature or sees_mature(author_id)))
         or author_id = current_setting('app.user_id', true));
