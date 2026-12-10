import { useAuth } from './use-auth';

/** Whether the signed-in user has Pouchd Plus. */
export function usePremium() {
  return useAuth().profile?.premium ?? false;
}
