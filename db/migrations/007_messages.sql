-- One-to-one conversations between two people, and their messages.

create table conversations (
  id              uuid primary key default gen_random_uuid(),
  -- The pair is stored in sorted order so each pair has one conversation.
  user_a          text not null references profiles (user_id) on delete cascade,
  user_b          text not null references profiles (user_id) on delete cascade,
  created_at      timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  constraint pair_sorted check (user_a < user_b),
  constraint one_per_pair unique (user_a, user_b)
);
create index conversations_b_idx on conversations (user_b);

create table messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations (id) on delete cascade,
  sender_id       text not null references profiles (user_id) on delete cascade,
  body            text not null default '' check (char_length(body) <= 2000),
  shared_work_id  uuid references artworks (id) on delete set null,
  created_at      timestamptz not null default now(),
  constraint message_not_empty check (char_length(btrim(body)) > 0 or shared_work_id is not null)
);
create index messages_conversation_idx on messages (conversation_id, created_at);

-- When each person last read each conversation, for unread counts.
create table conversation_reads (
  conversation_id uuid not null references conversations (id) on delete cascade,
  user_id         text not null references profiles (user_id) on delete cascade,
  last_read_at    timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

alter table conversations enable row level security;
alter table messages enable row level security;
alter table conversation_reads enable row level security;

grant select, insert on conversations to app_user;
grant update (last_message_at) on conversations to app_user;
grant select, insert on messages to app_user;
grant select, insert, update on conversation_reads to app_user;

create function in_conversation(c uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from conversations where id = c
       and current_setting('app.user_id', true) in (user_a, user_b)) $$;
grant execute on function in_conversation(uuid) to app_user;

create policy conversations_read on conversations for select to app_user
  using (current_setting('app.user_id', true) in (user_a, user_b));
create policy conversations_start on conversations for insert to app_user
  with check (current_setting('app.user_id', true) in (user_a, user_b));
create policy conversations_touch on conversations for update to app_user
  using (current_setting('app.user_id', true) in (user_a, user_b));

create policy messages_read on messages for select to app_user using (in_conversation(conversation_id));
create policy messages_send on messages for insert to app_user
  with check (sender_id = current_setting('app.user_id', true) and in_conversation(conversation_id));

create policy reads_own on conversation_reads for all to app_user
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true) and in_conversation(conversation_id));
