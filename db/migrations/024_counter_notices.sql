-- Counter-notices (Terms 12.8). When someone's work is taken down after a copyright notice they can say it was a mistake.
-- If the person who sent the notice doesn't tell us within 14 days that they've gone to court, the work comes back.
create table counter_notices (
  id             uuid primary key default gen_random_uuid(),
  user_id        text not null references profiles (user_id) on delete cascade,
  report_id      uuid not null references reports (id) on delete cascade,
  full_name      text not null check (char_length(full_name) between 2 and 120),
  address        text not null check (char_length(address) between 5 and 300),
  email          text not null check (char_length(email) between 5 and 200),
  statement      text not null check (char_length(statement) between 10 and 2000),
  status         text not null default 'waiting' check (status in ('waiting', 'restored', 'court')),
  restore_after  timestamptz not null,
  decided_by     text,
  created_at     timestamptz not null default now()
);
create unique index counter_notice_one_per_notice on counter_notices (report_id);
create index counter_notice_due on counter_notices (restore_after) where status = 'waiting';
alter table counter_notices enable row level security;
revoke all on counter_notices from app_user;
