-- Appeals (Terms 13.8). One appeal per decision. Written and read only by the server after it has
-- checked who is asking, like reports, so app_user has no access at all.
create table appeals (
  id            uuid primary key default gen_random_uuid(),
  user_id       text not null references profiles (user_id) on delete cascade,
  -- The report whose decision is being appealed.
  report_id     uuid not null references reports (id) on delete cascade,
  message       text not null check (char_length(message) between 10 and 3000),
  status        text not null default 'open' check (status in ('open', 'upheld', 'rejected')),
  decided_by    text,
  decided_at    timestamptz,
  decision_note text not null default '',
  created_at    timestamptz not null default now()
);
-- "Each decision may be appealed once."
create unique index appeals_one_per_decision on appeals (report_id);
create index appeals_queue on appeals (created_at) where status = 'open';
create index appeals_by_user on appeals (user_id);
alter table appeals enable row level security;
revoke all on appeals from app_user;
