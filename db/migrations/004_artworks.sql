-- Artworks artists publish. Drafts are visible only to their artist.
create table artworks (
  id               uuid primary key default gen_random_uuid(),
  artist_id        text not null references profiles (user_id) on delete cascade,
  status           text not null default 'draft' check (status in ('draft', 'published', 'sold')),
  title            text not null check (char_length(btrim(title)) between 1 and 120),
  description      text not null default '' check (char_length(description) <= 2000),
  medium           text not null check (medium in ('painting', 'sculpture', 'photography', 'textile', 'ceramic', 'print', 'digital', 'mixed')),
  materials        text not null default '' check (char_length(materials) <= 80),
  year             int check (year between 1900 and 2100),
  dimensions       text not null default '' check (char_length(dimensions) <= 60),
  -- null: an original, one of one.
  edition_size     int check (edition_size between 2 and 1000),
  editions_sold    int not null default 0 check (editions_sold >= 0),
  for_sale         boolean not null default true,
  -- Whole naira.
  price            bigint check (price between 1 and 1000000000),
  image_url        text not null check (image_url ~ '^https://[a-z0-9]+\.public\.blob\.vercel-storage\.com/works/'),
  -- Up to 8 photos of the work in progress: [{ "url": ..., "label": ... }].
  process_shots    jsonb not null default '[]' check (jsonb_typeof(process_shots) = 'array' and jsonb_array_length(process_shots) <= 8),
  -- Proof-of-Craft video, in the private store. Only the artist (and ArtSpace staff) can see it.
  craft_video_path text check (craft_video_path ~ '^craft/'),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  published_at     timestamptz,
  -- A work listed for sale needs a price and a Proof-of-Craft video.
  constraint sale_needs_price_and_video check (
    status = 'draft' or not for_sale or (price is not null and craft_video_path is not null)
  )
);

create index artworks_artist_idx on artworks (artist_id, created_at desc);
create index artworks_published_idx on artworks (published_at desc) where status <> 'draft';

alter table artworks enable row level security;

-- Everything except the private video path can be read; the policy limits which rows.
grant select (id, artist_id, status, title, description, medium, materials, year, dimensions, edition_size,
              editions_sold, for_sale, price, image_url, process_shots, created_at, updated_at, published_at)
  on artworks to app_user;
grant insert (artist_id, status, title, description, medium, materials, year, dimensions, edition_size,
              for_sale, price, image_url, process_shots, craft_video_path, published_at)
  on artworks to app_user;
-- Artists can't change who made a work or how many have sold.
grant update (status, title, description, medium, materials, year, dimensions, edition_size,
              for_sale, price, image_url, process_shots, craft_video_path, updated_at, published_at)
  on artworks to app_user;
grant delete on artworks to app_user;

create policy artworks_read on artworks for select to app_user
  using (status <> 'draft' or artist_id = current_setting('app.user_id', true));

-- Only artists can add works, and only as themselves. They can't mark a work sold themselves.
create policy artworks_insert_own on artworks for insert to app_user
  with check (
    artist_id = current_setting('app.user_id', true)
    and status in ('draft', 'published')
    and exists (select 1 from profiles p where p.user_id = artist_id and p.role = 'artist')
  );
create policy artworks_update_own on artworks for update to app_user
  using (artist_id = current_setting('app.user_id', true) and status <> 'sold')
  with check (artist_id = current_setting('app.user_id', true) and status in ('draft', 'published'));
create policy artworks_delete_own on artworks for delete to app_user
  using (artist_id = current_setting('app.user_id', true) and status <> 'sold');
