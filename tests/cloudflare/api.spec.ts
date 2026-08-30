import { expect, test, type APIRequestContext } from '@playwright/test';

async function login(context: APIRequestContext, email = 'demo@flowops.tw', password = 'FlowOps2026!') {
  const response = await context.post('/api/auth/login', { data: { email, password } });
  await expect(response).toBeOK();
  return response.json() as Promise<{ csrfToken: string; role: string; displayName: string }>;
}

test('API session、RBAC、CSRF、沙盒隔離、冪等與庫存版本控制', async ({ playwright, baseURL }) => {
  const firstVisitor = await playwright.request.newContext({ baseURL });
  const secondVisitor = await playwright.request.newContext({ baseURL });
  const viewer = await playwright.request.newContext({ baseURL });

  try {
    const health = await firstVisitor.get('/api/health');
    await expect(health).toBeOK();
    await expect(health.json()).resolves.toMatchObject({ ok: true, service: 'flowops-worker' });
    expect(health.headers()['x-request-id']).toBeTruthy();
    expect(health.headers()['x-content-type-options']).toBe('nosniff');

    expect((await firstVisitor.get('/api/inventory')).status()).toBe(401);

    const firstSession = await login(firstVisitor);
    const secondSession = await login(secondVisitor);
    const viewerSession = await login(viewer, 'viewer@flowops.tw', 'View2026!');
    expect(firstSession).toMatchObject({ role: 'admin', displayName: '營運管理員' });
    expect(viewerSession.role).toBe('viewer');

    const initial = await firstVisitor.get('/api/inventory/wh-north/prd-a');
    await expect(initial).toBeOK();
    await expect(initial.json()).resolves.toMatchObject({ record: { onHand: 18, available: 18, version: 1 } });

    const operation = { type: 'inbound', productId: 'prd-a', warehouseId: 'wh-north', quantity: 5, reason: 'API 正式環境模擬測試', expectedVersion: 1 };
    const missingCsrf = await firstVisitor.post('/api/inventory/operations', { data: operation, headers: { 'Idempotency-Key': 'missing_csrf_001' } });
    expect(missingCsrf.status()).toBe(403);

    const denied = await viewer.post('/api/inventory/operations', { data: operation, headers: { 'Idempotency-Key': 'viewer_denied_001', 'x-csrf-token': viewerSession.csrfToken } });
    expect(denied.status()).toBe(403);

    const idempotencyKey = 'inventory_test_0001';
    const firstPost = await firstVisitor.post('/api/inventory/operations', { data: operation, headers: { 'Idempotency-Key': idempotencyKey, 'x-csrf-token': firstSession.csrfToken } });
    await expect(firstPost).toBeOK();

    const replay = await firstVisitor.post('/api/inventory/operations', { data: operation, headers: { 'Idempotency-Key': idempotencyKey, 'x-csrf-token': firstSession.csrfToken } });
    await expect(replay).toBeOK();
    expect(replay.headers()['x-idempotent-replay']).toBe('true');

    const staleUpdate = await firstVisitor.post('/api/inventory/operations', { data: { ...operation, quantity: 1 }, headers: { 'Idempotency-Key': 'stale_version_001', 'x-csrf-token': firstSession.csrfToken } });
    expect(staleUpdate.status()).toBe(409);

    const updated = await firstVisitor.get('/api/inventory/wh-north/prd-a');
    await expect(updated.json()).resolves.toMatchObject({ record: { onHand: 23, available: 23, version: 2 }, movements: [{ quantity: 5, reason: 'API 正式環境模擬測試' }] });

    const isolated = await secondVisitor.get('/api/inventory/wh-north/prd-a');
    await expect(isolated.json()).resolves.toMatchObject({ record: { onHand: 18, available: 18, version: 1 }, movements: [] });

    const audit = await firstVisitor.get('/api/audit');
    await expect(audit).toBeOK();
    await expect(audit.json()).resolves.toEqual(expect.arrayContaining([expect.objectContaining({ actorRole: 'admin', resource: '/api/inventory/operations', statusCode: 200 })]));

    const status = await firstVisitor.get('/api/system/status');
    await expect(status).toBeOK();
    const statusBody = await status.json() as { auditCount: number; ok: boolean; database: string };
    expect(statusBody).toMatchObject({ ok: true, database: 'connected' });
    expect(statusBody.auditCount).toBeGreaterThanOrEqual(1);

    const logout = await secondVisitor.post('/api/auth/logout', { headers: { 'x-csrf-token': secondSession.csrfToken } });
    await expect(logout).toBeOK();
    expect((await secondVisitor.get('/api/inventory')).status()).toBe(401);
  } finally {
    await firstVisitor.dispose();
    await secondVisitor.dispose();
    await viewer.dispose();
  }
});
