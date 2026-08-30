import { HttpError, requiredText } from './http';
import { getCookie } from './db';
import type { AuthSession, UserRole } from './types';

const SESSION_TTL_SECONDS = 8 * 60 * 60;
const LOGIN_WINDOW_SECONDS = 15 * 60;
const LOGIN_LIMIT = 10;

interface DemoUser {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  passwordHash: string;
}

const users: DemoUser[] = [
  { id: 'usr-admin', email: 'demo@flowops.tw', displayName: '營運管理員', role: 'admin', passwordHash: '4a09cd1daea6da9024e60f770b7abf467dd3e56ff56bd3aedcd73c97130e4b88' },
  { id: 'usr-inventory', email: 'inventory@flowops.tw', displayName: '庫存專員', role: 'inventory', passwordHash: '2e11d176373754bc403015315fca59b6654882a8cd14113150a07866079b21ec' },
  { id: 'usr-orders', email: 'orders@flowops.tw', displayName: '訂單專員', role: 'orders', passwordHash: 'd57f35f32f4aaea47e09b153276e4d382329e29ce6864096fb5badf7d5c3ae6c' },
  { id: 'usr-viewer', email: 'viewer@flowops.tw', displayName: '營運主管', role: 'viewer', passwordHash: '84bd33e1efcecc56227f908cda37a344cab0f2662819990937c2add50a0a260a' },
];

interface SessionRow {
  user_id: string;
  email: string;
  display_name: string;
  role: UserRole;
  csrf_token: string;
  expires_at: string;
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function publicSession(row: SessionRow): AuthSession {
  return {
    userId: row.user_id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    csrfToken: row.csrf_token,
    expiresAt: row.expires_at,
  };
}

function cookieAttributes(request: Request) {
  return `Path=/; HttpOnly; SameSite=Lax${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}`;
}

export function sessionCookie(token: string, request: Request) {
  return `flowops_session=${encodeURIComponent(token)}; Max-Age=${SESSION_TTL_SECONDS}; ${cookieAttributes(request)}`;
}

export function clearSessionCookie(request: Request) {
  return `flowops_session=; Max-Age=0; ${cookieAttributes(request)}`;
}

async function enforceLoginRateLimit(db: D1Database, request: Request, email: string) {
  const client = request.headers.get('cf-connecting-ip') ?? 'local';
  const key = await sha256(`${client}:${email}`);
  const now = new Date();
  const existing = await db.prepare('SELECT attempts, expires_at FROM rate_limits WHERE key = ?').bind(key).first<{ attempts: number; expires_at: string }>();
  if (existing && existing.expires_at > now.toISOString() && existing.attempts >= LOGIN_LIMIT) {
    throw new HttpError(429, '登入嘗試次數過多，請稍後再試');
  }
  const expiresAt = new Date(now.getTime() + LOGIN_WINDOW_SECONDS * 1000).toISOString();
  if (!existing || existing.expires_at <= now.toISOString()) {
    await db.prepare('INSERT OR REPLACE INTO rate_limits (key, attempts, window_started_at, expires_at) VALUES (?, 1, ?, ?)')
      .bind(key, now.toISOString(), expiresAt).run();
  } else {
    await db.prepare('UPDATE rate_limits SET attempts = attempts + 1 WHERE key = ?').bind(key).run();
  }
  return key;
}

export async function login(db: D1Database, sandboxId: string, request: Request, input: { email?: string; password?: string }) {
  const email = requiredText(input?.email, '請輸入電子信箱').toLowerCase();
  const password = requiredText(input?.password, '請輸入密碼');
  const rateLimitKey = await enforceLoginRateLimit(db, request, email);
  const user = users.find((item) => item.email === email);
  if (!user || await sha256(password) !== user.passwordHash) throw new HttpError(401, '帳號或密碼不正確');

  await db.prepare('DELETE FROM rate_limits WHERE key = ?').bind(rateLimitKey).run();
  const token = `${crypto.randomUUID()}${crypto.randomUUID()}`.replaceAll('-', '');
  const tokenHash = await sha256(token);
  const csrfToken = crypto.randomUUID().replaceAll('-', '');
  const createdAt = new Date();
  const expiresAt = new Date(createdAt.getTime() + SESSION_TTL_SECONDS * 1000).toISOString();
  await db.prepare(`
    INSERT INTO sessions
      (token_hash, sandbox_id, user_id, email, display_name, role, csrf_token, created_at, expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(tokenHash, sandboxId, user.id, user.email, user.displayName, user.role, csrfToken, createdAt.toISOString(), expiresAt).run();
  return { session: publicSession({ user_id: user.id, email: user.email, display_name: user.displayName, role: user.role, csrf_token: csrfToken, expires_at: expiresAt }), token };
}

export async function getSession(db: D1Database, request: Request) {
  const token = getCookie(request, 'flowops_session');
  if (!token || !/^[a-f0-9]{64}$/i.test(token)) return undefined;
  const row = await db.prepare(`
    SELECT user_id, email, display_name, role, csrf_token, expires_at
    FROM sessions WHERE token_hash = ? AND expires_at > ?
  `).bind(await sha256(token), new Date().toISOString()).first<SessionRow>();
  return row ? publicSession(row) : undefined;
}

export async function logout(db: D1Database, request: Request) {
  const token = getCookie(request, 'flowops_session');
  if (token) await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
}

export function requireSession(session: AuthSession | undefined): asserts session is AuthSession {
  if (!session) throw new HttpError(401, '登入狀態已失效，請重新登入');
}

export function requireMutationProtection(request: Request, session: AuthSession) {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) throw new HttpError(403, '要求來源不受信任');
  if (request.headers.get('x-csrf-token') !== session.csrfToken) throw new HttpError(403, 'CSRF 驗證失敗');
}

export function requireRole(session: AuthSession, roles: UserRole[]) {
  if (!roles.includes(session.role)) throw new HttpError(403, '目前角色沒有執行此操作的權限');
}

export function demoAccounts() {
  return users.map((user) => ({ id: user.id, email: user.email, displayName: user.displayName, role: user.role }));
}
