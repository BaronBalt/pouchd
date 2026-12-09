-- Where a check-in was made, as free text the user types ("Södermalm, Stockholm").
-- Optional. The app never reads the device's location.
alter table public.checkins
  add column location text check (char_length(location) between 1 and 80);
