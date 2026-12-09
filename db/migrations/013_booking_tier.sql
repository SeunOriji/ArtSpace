-- Which ticket tier a booking is for; empty for free events.
alter table event_bookings add column tier text not null default '' check (char_length(tier) <= 60);
grant update (tier) on event_bookings to app_user;
