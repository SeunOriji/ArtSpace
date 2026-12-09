-- Profile photos: an image in ArtSpace's public file store, or none.
alter table profiles
  add column avatar_url text
  check (avatar_url is null or avatar_url ~ '^https://[a-z0-9]+\.public\.blob\.vercel-storage\.com/');

grant update (avatar_url) on profiles to app_user;
