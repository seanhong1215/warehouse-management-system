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
import { ensureSandbox, getSandbox, sandboxCookie } from './db';
import { errorResponse, HttpError, json, readJson } from './http';
import type { Env, RequestContext } from './types';
import type { CreateExceptionInput, InventoryCheckInput, InventoryOperationInput, ReturnInput } from '../src/domain/types';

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
    return json(await operateInventory(context, await readJson<InventoryOperationInput>(context.request)));
  }
  const inventoryMatch = match(path, /^\/api\/inventory\/([^/]+)\/([^/]+)$/);
  if (inventoryMatch) {
    method(context.request, 'GET');
    return json(await inventoryDetail(context, inventoryMatch[0] ?? '', inventoryMatch[1] ?? ''));
  }
  if (path === '/api/orders') {
    if (context.request.method === 'GET') return json(await listShipments(context.env.DB, context.sandboxId));
    if (context.request.method === 'POST') return json(await createShipment(context, await readJson<unknown>(context.request)), 201);
    throw new HttpError(405, '此 API 不支援目前的 HTTP 方法');
  }
  const orderAction = match(path, /^\/api\/orders\/([^/]+)\/(advance|cancel|return)$/);
  if (orderAction) {
    method(context.request, 'POST');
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
    if (context.request.method === 'POST') return json(await createException(context, await readJson<CreateExceptionInput>(context.request)), 201);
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
      return json(await updateException(context, id, await readJson(context.request)));
    }
    throw new HttpError(405, '此 API 不支援目前的 HTTP 方法');
  }
  if (path === '/api/reset') {
    method(context.request, 'POST');
    return json(await resetDemo(context));
  }
  throw new HttpError(404, '找不到 API 路由');
}

async function withIdempotency(context: RequestContext, handler: () => Promise<Response>) {
  if (!['POST', 'PATCH'].includes(context.request.method)) return handler();
  const key = context.request.headers.get('idempotency-key');
  if (!key) return handler();
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(key)) throw new HttpError(400, 'Idempotency-Key 格式不正確');
  const cached = await context.env.DB.prepare(`
    SELECT response_json FROM idempotency_keys WHERE sandbox_id = ? AND key = ?
  `).bind(context.sandboxId, key).first<{ response_json: string }>();
  if (cached) return new Response(cached.response_json, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-idempotent-replay': 'true' } });
  const response = await handler();
  if (response.ok) {
    const responseJson = await response.clone().text();
    await context.env.DB.prepare(`
      INSERT OR IGNORE INTO idempotency_keys (sandbox_id, key, response_json, created_at) VALUES (?, ?, ?, ?)
    `).bind(context.sandboxId, key, responseJson, new Date().toISOString()).run();
  }
  return response;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (url.pathname === '/api/health') return json({ ok: true, service: 'flowops-worker' });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204 });

    const sandbox = getSandbox(request);
    try {
      await ensureSandbox(env.DB, sandbox.id);
      const context = { env, request, sandboxId: sandbox.id };
      const response = await withIdempotency(context, () => route(context));
      const headers = new Headers(response.headers);
      if (sandbox.isNew) headers.append('set-cookie', sandboxCookie(sandbox.id, request));
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
    } catch (error) {
      const response = errorResponse(error);
      const headers = new Headers(response.headers);
      if (sandbox.isNew) headers.append('set-cookie', sandboxCookie(sandbox.id, request));
      return new Response(response.body, { status: response.status, headers });
    }
  },

  async scheduled(_controller: ScheduledController, env: Env) {
    await env.DB.prepare('DELETE FROM sandboxes WHERE expires_at < ?').bind(new Date().toISOString()).run();
  },
} satisfies ExportedHandler<Env>;
