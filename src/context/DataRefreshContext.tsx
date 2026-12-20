import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { useAuth } from '@/src/context/AuthContext';

export type DataRefreshScope =
  | 'all'
  | 'home'
  | 'library'
  | 'profile'
  | 'book'
  | 'author';

type DataRefreshContextValue = {
  /** Monotonic bump; include in load deps / useFocusEffect. */
  generation: number;
  /** Scopes touched by the latest invalidate (includes 'all' when broad). */
  lastScopes: DataRefreshScope[];
  invalidate: (scopes?: DataRefreshScope | DataRefreshScope[]) => void;
  /** True if latest invalidate affects this screen. */
  matches: (...scopes: DataRefreshScope[]) => boolean;
};

const DataRefreshContext = createContext<DataRefreshContextValue | undefined>(undefined);

function normalizeScopes(
  scopes?: DataRefreshScope | DataRefreshScope[]
): DataRefreshScope[] {
  if (scopes == null) return ['all'];
  const list = Array.isArray(scopes) ? scopes : [scopes];
  return list.length === 0 ? ['all'] : list;
}

export function DataRefreshProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [generation, setGeneration] = useState(0);
  const [lastScopes, setLastScopes] = useState<DataRefreshScope[]>(['all']);

  // Drop previous account's stale refresh generation on user switch / logout.
  useEffect(() => {
    setGeneration((g) => g + 1);
    setLastScopes(['all']);
  }, [user?.username ?? null]);

  const invalidate = useCallback((scopes?: DataRefreshScope | DataRefreshScope[]) => {
    const next = normalizeScopes(scopes);
    setLastScopes(next);
    setGeneration((g) => g + 1);
  }, []);

  const matches = useCallback(
    (...scopes: DataRefreshScope[]) => {
      if (lastScopes.includes('all')) return true;
      return scopes.some((s) => lastScopes.includes(s) || s === 'all');
    },
    [lastScopes]
  );

  const value = useMemo(
    () => ({ generation, lastScopes, invalidate, matches }),
    [generation, lastScopes, invalidate, matches]
  );

  return (
    <DataRefreshContext.Provider value={value}>{children}</DataRefreshContext.Provider>
  );
}

export function useDataRefresh(): DataRefreshContextValue {
  const ctx = useContext(DataRefreshContext);
  if (!ctx) {
    throw new Error('useDataRefresh must be used within DataRefreshProvider');
  }
  return ctx;
}
