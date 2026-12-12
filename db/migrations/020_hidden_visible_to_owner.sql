-- Lets an artist's own pages show that ArtSpace hid one of their works (the read policy already
-- limits who can see a hidden work to its artist).
grant select (hidden_at) on artworks to app_user;
