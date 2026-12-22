-- Clearing your notifications hides them instead of deleting them. The rows still keep the
-- "notify once" rules working (a like, unlike and like again; an edited note that still
-- mentions the same people), so clearing never brings old notifications back.

alter table public.notifications add column cleared_at timestamptz;

grant update (cleared_at) on public.notifications to authenticated;

-- The list and the unread count only look at notifications you haven't cleared.
create index notifications_recipient_visible_idx
  on public.notifications (recipient_id, created_at desc)
  where cleared_at is null;
