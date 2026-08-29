export type UserRole = 'admin' | 'inventory' | 'orders' | 'viewer';

export interface AuthSession {
  userId: string;
  email: string;
  displayName: string;
  role: UserRole;
  csrfToken: string;
  expiresAt: string;
}

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  APP_ENVIRONMENT?: string;
  APP_VERSION?: string;
}

export interface RequestContext {
  env: Env;
  request: Request;
  sandboxId: string;
  requestId: string;
  session: AuthSession;
}
