-- New notification kinds for comment replies and @mentions. On their own: a new enum value
-- can't be used in the same transaction that adds it (see the next migration).

alter type public.notification_kind add value if not exists 'comment_reply';
alter type public.notification_kind add value if not exists 'mention';
