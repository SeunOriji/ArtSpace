-- Blocking (Terms 4.5). A block stops the blocked person from seeing the blocker's work, posts,
-- events and comments, and from following, commissioning or messaging them.
create table blocks (
  blocker_id text not null references profiles (user_id) on delete cascade,
  blocked_id text not null references profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint cannot_block_self check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on blocks (blocked_id);

alter table blocks enable row level security;
grant select, insert, delete on blocks to app_user;
-- People see and manage only their own list. Nobody can read who has blocked them.
create policy blocks_read on blocks for select to app_user using (blocker_id = current_setting('app.user_id', true));
create policy blocks_add on blocks for insert to app_user with check (blocker_id = current_setting('app.user_id', true));
create policy blocks_remove on blocks for delete to app_user using (blocker_id = current_setting('app.user_id', true));

-- Has `owner` blocked `other`? (Security definer, so a blocked person can't read the table directly.)
create function has_blocked(owner text, other text) returns boolean language sql stable security definer set search_path = public as
  $$ select coalesce(other, '') <> '' and exists (select 1 from blocks where blocker_id = owner and blocked_id = other) $$;
-- Has the person acting (app.user_id) been blocked by `owner`?
create function blocked_by(owner text) returns boolean language sql stable security definer set search_path = public as
  $$ select has_blocked(owner, current_setting('app.user_id', true)) $$;
-- Has either of two people blocked the other?
create function blocked_between(a text, b text) returns boolean language sql stable security definer set search_path = public as
  $$ select has_blocked(a, b) or has_blocked(b, a) $$;
create function conversation_blocked(c uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from conversations where id = c and blocked_between(user_a, user_b)) $$;
grant execute on function has_blocked(text, text), blocked_by(text), blocked_between(text, text), conversation_blocked(uuid) to app_user;

-- Hide the blocker's content from the blocked person.
create or replace function public_work(w uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from artworks where id = w and status <> 'draft' and hidden_at is null and can_make(artist_id) and not blocked_by(artist_id)) $$;

drop policy artworks_read on artworks;
create policy artworks_read on artworks for select to app_user
  using ((status <> 'draft' and hidden_at is null and can_make(artist_id) and not blocked_by(artist_id)) or artist_id = current_setting('app.user_id', true));

drop policy posts_read on posts;
create policy posts_read on posts for select to app_user
  using ((hidden_at is null and can_make(author_id) and not blocked_by(author_id)) or author_id = current_setting('app.user_id', true));

drop policy comments_read on work_comments;
create policy comments_read on work_comments for select to app_user
  using (public_work(work_id) and ((hidden_at is null and can_make(author_id) and not blocked_by(author_id)) or author_id = current_setting('app.user_id', true)));

drop policy events_read on events;
create policy events_read on events for select to app_user
  using ((status <> 'draft' and can_make(host_id) and not blocked_by(host_id)) or host_id = current_setting('app.user_id', true));

-- Restrictive policies only ever take rights away.
create policy follows_not_blocked on follows as restrictive for insert to app_user with check (not blocked_by(artist_id));
create policy commissions_not_blocked on commissions as restrictive for insert to app_user with check (not blocked_by(artist_id));
create policy conversations_not_blocked on conversations as restrictive for insert to app_user with check (not blocked_between(user_a, user_b));
create policy messages_not_blocked on messages as restrictive for insert to app_user with check (not conversation_blocked(conversation_id));
