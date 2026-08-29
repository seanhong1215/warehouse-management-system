import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { STORAGE_KEYS } from '../data/localRepositories';
import { dataMode } from '../data/repositoryProvider';
import type { UserRole, UserSession } from '../domain/types';
import { loadApiSession, loginApi, logoutApi } from './sessionClient';

interface DemoAuthValue {
  session: UserSession | null;
  initializing: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  can: (...roles: UserRole[]) => boolean;
}

const DemoAuthContext = createContext<DemoAuthValue | null>(null);

const readSession = (): UserSession | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.session);
    return raw ? (JSON.parse(raw) as UserSession) : null;
  } catch { return null; }
};

export function DemoAuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<UserSession | null>(() => dataMode === 'local' ? readSession() : null);
  const [initializing, setInitializing] = useState(dataMode === 'api');
  useEffect(() => {
    if (dataMode !== 'api') return;
    loadApiSession().then(setSession).catch(() => setSession(null)).finally(() => setInitializing(false));
  }, []);
  const value = useMemo<DemoAuthValue>(() => ({
    session,
    initializing,
    login: async (email, password) => {
      if (dataMode === 'api') {
        try {
          const next = await loginApi(email, password);
          setSession(next);
          return Boolean(next);
        } catch { return false; }
      }
      await new Promise((resolve) => window.setTimeout(resolve, 420));
      if (email !== 'demo@flowops.tw' || password !== 'FlowOps2026!') return false;
      const next: UserSession = { userId: 'local-admin', email, displayName: '營運管理員', role: 'admin', expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString() };
      localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(next));
      setSession(next);
      return true;
    },
    logout: async () => {
      if (dataMode === 'api') await logoutApi();
      localStorage.removeItem(STORAGE_KEYS.session);
      setSession(null);
    },
    can: (...roles) => Boolean(session && (session.role === 'admin' || roles.includes(session.role))),
  }), [initializing, session]);
  return <DemoAuthContext.Provider value={value}>{children}</DemoAuthContext.Provider>;
}

export function useDemoAuth() {
  const context = useContext(DemoAuthContext);
  if (!context) throw new Error('useDemoAuth must be used inside DemoAuthProvider');
  return context;
}
