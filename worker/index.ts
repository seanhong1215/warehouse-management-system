import {
  advanceShipment,
  cancelShipment,
  checkInventory,
  createException,
  createReturn,
  createShipment,
  getCustomers,
  getDashboard,
  getException,
  getProducts,
  getShipment,
  getWarehouses,
  inventoryDetail,
  listExceptions,
  listInventory,
  listShipments,
  operateInventory,
  resetDemo,
  updateException,
} from './api';
import { advanceTask, createReceipt, failTask, getAutomationOverview, recoverEquipment } from './automation';
import { ensureSandbox, getSandbox, sandboxCookie } from './db';
import { clearSessionCookie, getSession, login, logout, requireMutationProtection, requireRole, requireSession, sessionCookie } from './auth';
import { errorResponse, HttpError, json, readJson } from './http';
import { getSystemStatus, listAuditLogs, withSecurityHeaders, writeAudit } from './operations';
import type { Env, RequestContext } from './types';
import type { CreateExceptionInput, CreateReceiptInput, InventoryCheckInput, InventoryOperationInput, ReturnInput } from '../src/domain/types';

function method(request: Request, expected: string) {
  if (request.method !== expected) throw new HttpError(405, '此 API 不支援目前的 HTTP 方法');
}

function match(pathname: string, pattern: RegExp) {
  const result = pathname.match(pattern);
  return result?.slice(1).map((value) => decodeURIComponent(value));
}

async function route(context: RequestContext) {
  const url = new URL(context.request.url);
  const path = url.pathname;

  if (path === '/api/dashboard') {
    method(context.request, 'GET');
    return json(await getDashboard(context));
  }
  if (path === '/api/catalog/customers') {
    method(context.request, 'GET');
    return json(getCustomers());
  }
  if (path === '/api/catalog/products') {
    method(context.request, 'GET');
    return json(getProducts(url.searchParams.get('keyword') ?? ''));
  }
  if (path === '/api/catalog/warehouses') {
    method(context.request, 'GET');
    return json(getWarehouses());
  }
  if (path === '/api/catalog/check-inventory') {
    method(context.request, 'POST');
    return json(await checkInventory(context, await readJson<InventoryCheckInput>(context.request)));
  }
  if (path === '/api/inventory') {
    method(context.request, 'GET');
    return json(await listInventory(context));
  }
  if (path === '/api/inventory/operations') {
    method(context.request, 'POST');
    requireRole(context.session, ['admin', 'inventory']);
    return json(await operateInventory(context, await readJson<InventoryOperationInput>(context.request)));
  }
  if (path === '/api/automation/overview') {
    method(context.request, 'GET');
    return json(await getAutomationOverview(context));
  }
  if (path === '/api/automation/receipts') {
    method(context.request, 'POST');
    requireRole(context.session, ['admin', 'inventory']);
    return json(await createReceipt(context, await readJson<CreateReceiptInput>(context.request)), 201);
  }
  const automationTaskAction = match(path, /^\/api\/automation\/tasks\/([^/]+)\/(advance|fail)$/);
  if (automationTaskAction) {
    method(context.request, 'POST');
    requireRole(context.session, ['admin', 'inventory']);
    const [id = '', action = ''] = automationTaskAction;
    return json(action === 'advance' ? await advanceTask(context, id) : await failTask(context, id));
  }
  const equipmentAction = match(path, /^\/api\/automation\/equipment\/([^/]+)\/recover$/);
  if (equipmentAction) {
    method(context.request, 'POST');
    requireRole(context.session, ['admin', 'inventory']);
    return json(await recoverEquipment(context, equipmentAction[0] ?? ''));
  }
  const inventoryMatch = match(path, /^\/api\/inventory\/([^/]+)\/([^/]+)$/);
  if (inventoryMatch) {
    method(context.request, 'GET');
    return json(await inventoryDetail(context, inventoryMatch[0] ?? '', inventoryMatch[1] ?? ''));
  }
  if (path === '/api/orders') {
    if (context.request.method === 'GET') return json(await listShipments(context.env.DB, context.sandboxId));
    if (context.request.method === 'POST') {
      requireRole(context.session, ['admin', 'orders']);
      return json(await createShipment(context, await readJson<unknown>(context.request)), 201);
    }
    throw new HttpError(405, '此 API 不支援目前的 HTTP 方法');
  }
  const orderAction = match(path, /^\/api\/orders\/([^/]+)\/(advance|cancel|return)$/);
  if (orderAction) {
    method(context.request, 'POST');
    requireRole(context.session, ['admin', 'orders', 'inventory']);
    const [id = '', action = ''] = orderAction;
    if (action === 'advance') return json(await advanceShipment(context, id));
    if (action === 'cancel') return json(await cancelShipment(context, id));
    return json(await createReturn(context, id, await readJson<ReturnInput>(context.request)));
  }
  const orderMatch = match(path, /^\/api\/orders\/([^/]+)$/);
  if (orderMatch) {
    method(context.request, 'GET');
    const shipment = await getShipment(context.env.DB, context.sandboxId, orderMatch[0] ?? '');
    if (!shipment) throw new HttpError(404, '找不到訂單');
    return json(shipment);
  }
  if (path === '/api/exceptions') {
    if (context.request.method === 'GET') return json(await listExceptions(context.env.DB, context.sandboxId));
    if (context.request.method === 'POST') {
      requireRole(context.session, ['admin', 'orders']);
      return json(await createException(context, await readJson<CreateExceptionInput>(context.request)), 201);
    }
    throw new HttpError(405, '此 API 不支援目前的 HTTP 方法');
  }
  const exceptionMatch = match(path, /^\/api\/exceptions\/([^/]+)$/);
  if (exceptionMatch) {
    const id = exceptionMatch[0] ?? '';
    if (context.request.method === 'GET') {
      const item = await getException(context.env.DB, context.sandboxId, id);
      if (!item) throw new HttpError(404, '找不到異常案件');
      return json(item);
    }
    if (context.request.method === 'PATCH') {
      requireRole(context.session, ['admin', 'orders']);
      return json(await updateException(context, id, await readJson(context.request)));
    }
    throw new HttpError(405, '此 API 不支援目前的 HTTP 方法');
  }
  if (path === '/api/reset') {
    method(context.request, 'POST');
    requireRole(context.session, ['admin']);
    return json(await resetDemo(context));
  }
  if (path === '/api/system/status') {
    method(context.request, 'GET');
    return json(await getSystemStatus(context));
  }
  if (path === '/api/audit') {
    method(context.request, 'GET');
    requireRole(context.session, ['admin', 'viewer']);
    return json(await listAuditLogs(context, Number(url.searchParams.get('limit') ?? 50)));
  }
  throw new HttpError(404, '找不到 API 路由');
}

async function withIdempotency(context: RequestContext, handler: () => Promise<Response>) {
  if (!['POST', 'PATCH'].includes(context.request.method)) return handler();
  const key = context.request.headers.get('idempotency-key');
  if (!key) return handler();
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(key)) throw new HttpError(400, 'Idempotency-Key 格式不正確');
  const scopedKey = `${context.session.userId}:${key}`;
  const cached = await context.env.DB.prepare(`
    SELECT response_json FROM idempotency_keys WHERE sandbox_id = ? AND key = ?
  `).bind(context.sandboxId, scopedKey).first<{ response_json: string }>();
  if (cached) return new Response(cached.response_json, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-idempotent-replay': 'true' } });
  const response = await handler();
  if (response.ok) {
    const responseJson = await response.clone().text();
    await context.env.DB.prepare(`
      INSERT OR IGNORE INTO idempotency_keys (sandbox_id, key, response_json, created_at) VALUES (?, ?, ?, ?)
    `).bind(context.sandboxId, scopedKey, responseJson, new Date().toISOString()).run();
  }
  return response;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const requestId = request.headers.get('x-request-id')?.slice(0, 80) || crypto.randomUUID();
    if (!url.pathname.startsWith('/api/')) return withSecurityHeaders(await env.ASSETS.fetch(request), requestId);
    if (url.pathname === '/api/health') return withSecurityHeaders(json({ ok: true, service: 'flowops-worker', environment: env.APP_ENVIRONMENT ?? 'development', version: env.APP_VERSION ?? 'local', serverTime: new Date().toISOString() }), requestId);
    if (request.method === 'OPTIONS') return withSecurityHeaders(new Response(null, { status: 204 }), requestId);

    const sandbox = getSandbox(request);
    try {
      await ensureSandbox(env.DB, sandbox.id);
      if (url.pathname === '/api/auth/login') {
        method(request, 'POST');
        const result = await login(env.DB, sandbox.id, request, await readJson<{ email?: string; password?: string }>(request));
        const response = json(result.session);
        const headers = new Headers(response.headers);
        headers.append('set-cookie', sessionCookie(result.token, request));
        if (sandbox.isNew) headers.append('set-cookie', sandboxCookie(sandbox.id, request));
        return withSecurityHeaders(new Response(response.body, { status: response.status, headers }), requestId);
      }

      const session = await getSession(env.DB, request);
      requireSession(session);
      if (url.pathname === '/api/auth/session') {
        method(request, 'GET');
        return withSecurityHeaders(json(session), requestId);
      }
      if (url.pathname === '/api/auth/logout') {
        method(request, 'POST');
        requireMutationProtection(request, session);
        await logout(env.DB, request);
        const response = json({ ok: true });
        const headers = new Headers(response.headers);
        headers.append('set-cookie', clearSessionCookie(request));
        return withSecurityHeaders(new Response(response.body, { status: response.status, headers }), requestId);
      }
      if (['POST', 'PATCH', 'DELETE'].includes(request.method)) requireMutationProtection(request, session);

      const context: RequestContext = { env, request, sandboxId: sandbox.id, requestId, session };
      let auditBody: unknown;
      if (request.headers.get('content-type')?.includes('application/json')) {
        try { auditBody = await request.clone().json(); } catch { auditBody = undefined; }
      }
      const response = await withIdempotency(context, () => route(context));
      await writeAudit(context, response, auditBody);
      const headers = new Headers(response.headers);
      if (sandbox.isNew) headers.append('set-cookie', sandboxCookie(sandbox.id, request));
      return withSecurityHeaders(new Response(response.body, { status: response.status, statusText: response.statusText, headers }), requestId);
    } catch (error) {
      const response = errorResponse(error, requestId);
      const headers = new Headers(response.headers);
      if (sandbox.isNew) headers.append('set-cookie', sandboxCookie(sandbox.id, request));
      return withSecurityHeaders(new Response(response.body, { status: response.status, headers }), requestId);
    }
  },

  async scheduled(_controller: ScheduledController, env: Env) {
    const current = new Date().toISOString();
    await env.DB.batch([
      env.DB.prepare('DELETE FROM sandboxes WHERE expires_at < ?').bind(current),
      env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(current),
      env.DB.prepare('DELETE FROM rate_limits WHERE expires_at < ?').bind(current),
    ]);
  },
} satisfies ExportedHandler<Env>;
