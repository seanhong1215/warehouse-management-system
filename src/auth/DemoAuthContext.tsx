import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { STORAGE_KEYS } from '../data/localRepositories';

interface DemoSession { email: string; startedAt: string; }
interface DemoAuthValue {
  session: DemoSession | null;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
}

const DemoAuthContext = createContext<DemoAuthValue | null>(null);

const readSession = (): DemoSession | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.session);
    return raw ? (JSON.parse(raw) as DemoSession) : null;
  } catch { return null; }
};

export function DemoAuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<DemoSession | null>(readSession);
  const value = useMemo<DemoAuthValue>(() => ({
    session,
    login: async (email, password) => {
      await new Promise((resolve) => window.setTimeout(resolve, 420));
      if (email !== 'demo@flowops.tw' || password !== 'FlowOps2026!') return false;
      const next = { email, startedAt: new Date().toISOString() };
      localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(next));
      setSession(next);
      return true;
    },
    logout: () => { localStorage.removeItem(STORAGE_KEYS.session); setSession(null); },
  }), [session]);
  return <DemoAuthContext.Provider value={value}>{children}</DemoAuthContext.Provider>;
}

export function useDemoAuth() {
  const context = useContext(DemoAuthContext);
  if (!context) throw new Error('useDemoAuth must be used inside DemoAuthProvider');
  return context;
}

