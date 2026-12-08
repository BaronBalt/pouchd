import { router } from 'expo-router';
import { useCallback } from 'react';

import { useAuth } from './use-auth';

/** Opens someone's profile page; your own opens the Profile tab instead. */
export function useOpenProfile() {
  const { profile } = useAuth();
  const myId = profile?.id;
  return useCallback(
    (userId: string) => {
      if (userId === myId) router.navigate('/profile');
      else router.push({ pathname: '/user/[id]', params: { id: userId } });
    },
    [myId],
  );
}
