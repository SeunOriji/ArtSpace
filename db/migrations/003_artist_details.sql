-- Public details artists show on their profile.
alter table profiles
  add column discipline   text not null default '' check (char_length(discipline) <= 60),
  add column location     text not null default '' check (char_length(location) <= 80),
  add column availability text not null default 'open' check (availability in ('open', 'enquiries', 'closed')),
  add column instagram    text not null default '' check (instagram ~ '^[A-Za-z0-9_.]{0,30}$'),
  add column twitter      text not null default '' check (twitter ~ '^[A-Za-z0-9_]{0,15}$'),
  add column linkedin     text not null default '' check (char_length(linkedin) <= 200),
  add column website      text not null default '' check (char_length(website) <= 200),
  add column cover_url    text check (cover_url is null or cover_url ~ '^https://[a-z0-9]+\.public\.blob\.vercel-storage\.com/');

grant update (discipline, location, availability, instagram, twitter, linkedin, website, cover_url) on profiles to app_user;
