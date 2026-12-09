-- Emails waiting to go out. Written and read only by the server's owner connection, never by app_user,
-- so nobody can read someone else's mail or queue mail as someone else.

create table email_outbox (
  id          uuid primary key default gen_random_uuid(),
  user_id     text not null references profiles (user_id) on delete cascade,
  kind        text not null,
  -- The same notice is only queued once, e.g. 'order-paid:<order id>'.
  dedupe_key  text not null unique,
  subject     text not null,
  html        text not null,
  body_text   text not null,
  status      text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'skipped')),
  attempts    int not null default 0,
  last_error  text,
  created_at  timestamptz not null default now(),
  sent_at     timestamptz
);
create index email_outbox_pending on email_outbox (created_at) where status = 'pending';
-- For "don't email about every message": the latest email of a kind to a person.
create index email_outbox_recent on email_outbox (user_id, kind, created_at desc);
alter table email_outbox enable row level security;
revoke all on email_outbox from app_user;
