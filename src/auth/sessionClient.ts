import type { UserSession } from '../domain/types';

let csrfToken: string | undefined;

async function parseSession(response: Response) {
  if (response.status === 401) return null;
  if (!response.ok) throw new Error('登入服務暫時無法使用');
  const session = await response.json() as UserSession;
  csrfToken = session.csrfToken;
  return session;
}

export function mutationSecurityHeaders(): Record<string, string> {
  return csrfToken ? { 'x-csrf-token': csrfToken } : {};
}

export async function loadApiSession() {
  return parseSession(await fetch('/api/auth/session', { credentials: 'same-origin', headers: { accept: 'application/json' } }));
}

export async function loginApi(email: string, password: string) {
  return parseSession(await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  }));
}

export async function logoutApi() {
  await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { accept: 'application/json', ...mutationSecurityHeaders() },
  });
  csrfToken = undefined;
}
