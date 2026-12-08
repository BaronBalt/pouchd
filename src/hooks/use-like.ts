import { useState } from 'react';

import { invalidateQueries, repo, type CheckIn } from '@/data';

/**
 * Like state for one check-in that updates instantly on tap.
 * The optimistic value is kept until fresh data with the new state arrives
 * (or dropped if the request fails), so the heart never flickers back.
 */
export function useLike(checkIn: CheckIn) {
  const [pending, setPending] = useState<{ liked: boolean; count: number; from: boolean } | null>(
    null,
  );
  const current =
    pending && pending.from === checkIn.likedByMe
      ? pending
      : { liked: checkIn.likedByMe, count: checkIn.likeCount };

  async function toggle() {
    const liked = !current.liked;
    setPending({
      liked,
      count: Math.max(0, current.count + (liked ? 1 : -1)),
      from: checkIn.likedByMe,
    });
    try {
      await repo.setLike(checkIn.id, liked);
      invalidateQueries();
    } catch {
      setPending(null);
    }
  }

  return { liked: current.liked, count: current.count, toggle };
}
