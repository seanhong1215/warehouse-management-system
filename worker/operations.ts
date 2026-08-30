import type { AuditLog, SystemStatus } from '../src/domain/types';
import type { RequestContext } from './types';

interface AuditRow {
  id: string;
  request_id: string;
  actor_name: string;
  actor_role: AuditLog['actorRole'];
  action: string;
  resource: string;
  details_json: string;
  status_code: number;
  created_at: string;
}

function auditDetails(path: string, body: unknown) {
  if (!body || typeof body !== 'object') return {};
  const input = body as Record<string, unknown>;
  if (path === '/api/inventory/operations') {
    return { type: input.type, productId: input.productId, warehouseId: input.warehouseId, targetWarehouseId: input.targetWarehouseId, quantity: input.quantity, reason: input.reason };
  }
  if (path === '/api/orders') {
    return { customerId: input.customerId, warehouseId: input.warehouseId, itemCount: Array.isArray(input.items) ? input.items.length : 0, logisticsMethod: input.logisticsMethod };
  }
  if (path === '/api/automation/receipts') {
    return { warehouseId: input.warehouseId, productId: input.productId, quantity: input.quantity, targetLocationId: input.targetLocationId, priority: input.priority };
  }
  if (path.startsWith('/api/automation/')) return { simulation: true };
  if (path.includes('/return')) return { dispositionCount: Array.isArray(input.dispositions) ? input.dispositions.length : 0 };
  if (path.startsWith('/api/exceptions')) return { title: input.title, severity: input.severity, status: input.status, assignee: input.assignee };
  return {};
}

export async function writeAudit(context: RequestContext, response: Response, body: unknown) {
  if (!['POST', 'PATCH', 'DELETE'].includes(context.request.method) || !response.ok) return;
  const path = new URL(context.request.url).pathname;
  if (path.startsWith('/api/auth/')) return;
  await context.env.DB.prepare(`
    INSERT INTO audit_logs
      (id, sandbox_id, request_id, user_id, actor_name, actor_role, action, resource, details_json, status_code, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    crypto.randomUUID(), context.sandboxId, context.requestId, context.session.userId,
    context.session.displayName, context.session.role, `${context.request.method} ${path}`, path,
    JSON.stringify(auditDetails(path, body)), response.status, new Date().toISOString(),
  ).run();
}

export async function listAuditLogs(context: RequestContext, limit = 50): Promise<AuditLog[]> {
  const safeLimit = Math.min(100, Math.max(1, Math.trunc(limit)));
  const rows = await context.env.DB.prepare(`
    SELECT id, request_id, actor_name, actor_role, action, resource, details_json, status_code, created_at
    FROM audit_logs WHERE sandbox_id = ? ORDER BY created_at DESC LIMIT ?
  `).bind(context.sandboxId, safeLimit).all<AuditRow>();
  return rows.results.map((row) => ({
    id: row.id,
    requestId: row.request_id,
    actorName: row.actor_name,
    actorRole: row.actor_role,
    action: row.action,
    resource: row.resource,
    details: JSON.parse(row.details_json) as Record<string, unknown>,
    statusCode: row.status_code,
    createdAt: row.created_at,
  }));
}

export async function getSystemStatus(context: RequestContext): Promise<SystemStatus> {
  const [sandbox, audit] = await Promise.all([
    context.env.DB.prepare('SELECT expires_at FROM sandboxes WHERE id = ?').bind(context.sandboxId).first<{ expires_at: string }>(),
    context.env.DB.prepare('SELECT COUNT(*) AS total FROM audit_logs WHERE sandbox_id = ?').bind(context.sandboxId).first<{ total: number }>(),
  ]);
  return {
    ok: true,
    service: 'flowops-worker',
    environment: context.env.APP_ENVIRONMENT ?? 'development',
    version: context.env.APP_VERSION ?? 'local',
    database: 'connected',
    serverTime: new Date().toISOString(),
    sandboxExpiresAt: sandbox?.expires_at ?? '',
    auditCount: audit?.total ?? 0,
  };
}

export function withSecurityHeaders(response: Response, requestId: string) {
  const headers = new Headers(response.headers);
  headers.set('x-request-id', requestId);
  headers.set('x-content-type-options', 'nosniff');
  headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=()');
  headers.set('content-security-policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
