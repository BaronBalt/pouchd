import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const KEY = 'pouchd.ageConfirmed';

type Value = { ready: boolean; confirmed: boolean; confirm: () => void };
const AgeGateContext = createContext<Value | null>(null);

export function AgeGateProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => setConfirmed(v === '1'))
      .finally(() => setReady(true));
  }, []);

  const confirm = useCallback(() => {
    setConfirmed(true);
    AsyncStorage.setItem(KEY, '1');
  }, []);

  return (
    <AgeGateContext.Provider value={{ ready, confirmed, confirm }}>
      {children}
    </AgeGateContext.Provider>
  );
}

export function useAgeGate() {
  const ctx = useContext(AgeGateContext);
  if (!ctx) throw new Error('useAgeGate must be used inside <AgeGateProvider>');
  return ctx;
}
