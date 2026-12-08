-- Nicotine-free pouches (no nicotine and no caffeine), with their own section in the app.
-- Their strength_mg is 0.
alter type public.pouch_type add value if not exists 'nicotine_free' before 'caffeine';
