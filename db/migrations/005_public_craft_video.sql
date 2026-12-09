-- The Proof-of-Craft video plays publicly on the work's page, so it lives in the
-- public store next to the work's photos instead of as a private path.
alter table artworks drop constraint sale_needs_price_and_video;
alter table artworks drop column craft_video_path;
alter table artworks add column craft_video_url text
  check (craft_video_url ~ '^https://[a-z0-9]+\.public\.blob\.vercel-storage\.com/works/');
alter table artworks add constraint sale_needs_price_and_video check (
  status = 'draft' or not for_sale or (price is not null and craft_video_url is not null)
);

grant select (craft_video_url), insert (craft_video_url), update (craft_video_url) on artworks to app_user;
