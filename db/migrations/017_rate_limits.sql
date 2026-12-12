-- One row each time someone does something that could be used to spam others: comment, message,
-- request a commission, report, follow, post, order, book, upload. lib/rate-limit.ts counts recent
-- rows before letting the action go ahead. Only the server's owner connection reads or writes it.

create table rate_hits (
  user_id  text not null,
  action   text not null,
  at       timestamptz not null default now()
);
create index rate_hits_recent on rate_hits (user_id, action, at desc);
alter table rate_hits enable row level security;
revoke all on rate_hits from app_user;
