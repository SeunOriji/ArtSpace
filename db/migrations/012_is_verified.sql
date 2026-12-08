-- Whether someone is a verified artist. Anyone may ask; the documents stay private.
create function is_verified(u text) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from verification_requests where user_id = u and status = 'verified') $$;
grant execute on function is_verified(text) to app_user;
