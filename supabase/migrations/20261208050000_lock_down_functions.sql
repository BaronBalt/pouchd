-- Postgres lets everyone (PUBLIC) execute new functions, so the security-definer helpers
-- were callable through /rest/v1/rpc. Trigger functions can't really run that way, but they
-- shouldn't be listed either: triggers still fire without EXECUTE.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.sync_display_name() from public, anon, authenticated;
revoke execute on function public.ensure_brand() from public, anon, authenticated;
revoke execute on function public.end_friendship_on_block() from public, anon, authenticated;

-- Signed-in users only. is_blocked_between is used by RLS policies; the set_* functions are
-- the app's brand tools and check membership themselves; is_brand_member is called by them.
revoke execute on function public.is_blocked_between(uuid, uuid) from public, anon;
revoke execute on function public.is_brand_member(text) from public, anon;
revoke execute on function public.set_product_image(uuid, text) from public, anon;
revoke execute on function public.set_brand_logo(text, text) from public, anon;
