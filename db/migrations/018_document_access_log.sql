-- Every time a staff member opens an artist's verification document. The privacy policy (5.2)
-- promises that each access is logged. Only the server's owner connection writes or reads it.

create table document_access_log (
  id         bigint generated always as identity primary key,
  staff_id   text not null,
  artist_id  text not null,
  item       text not null check (item in ('identity', 'studio')),
  at         timestamptz not null default now()
);
create index document_access_log_artist on document_access_log (artist_id, at desc);
alter table document_access_log enable row level security;
revoke all on document_access_log from app_user;
