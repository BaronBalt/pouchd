-- Account deletion moved to the delete-account Edge Function, which revokes the
-- Sign in with Apple authorization before deleting. Remove the direct RPC so
-- nobody can delete an account without that step.
drop function if exists public.delete_account();
