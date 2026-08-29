import { expect, test } from '@playwright/test';

test('匿名 sandbox 隔離資料且冪等重送不重複過帳', async ({ playwright, baseURL }) => {
  const firstVisitor = await playwright.request.newContext({ baseURL });
  const secondVisitor = await playwright.request.newContext({ baseURL });

  try {
    const health = await firstVisitor.get('/api/health');
    await expect(health).toBeOK();
    await expect(health.json()).resolves.toMatchObject({ ok: true, service: 'flowops-worker' });

    const initial = await firstVisitor.get('/api/inventory/wh-north/prd-a');
    await expect(initial).toBeOK();
    await expect(initial.json()).resolves.toMatchObject({ record: { onHand: 18, available: 18 } });

    const operation = {
      type: 'inbound',
      productId: 'prd-a',
      warehouseId: 'wh-north',
      quantity: 5,
      reason: 'API 冪等測試',
    };
    const idempotencyKey = 'inventory_test_0001';
    const firstPost = await firstVisitor.post('/api/inventory/operations', {
      data: operation,
      headers: { 'Idempotency-Key': idempotencyKey },
    });
    await expect(firstPost).toBeOK();

    const replay = await firstVisitor.post('/api/inventory/operations', {
      data: operation,
      headers: { 'Idempotency-Key': idempotencyKey },
    });
    await expect(replay).toBeOK();
    expect(replay.headers()['x-idempotent-replay']).toBe('true');

    const updated = await firstVisitor.get('/api/inventory/wh-north/prd-a');
    await expect(updated.json()).resolves.toMatchObject({
      record: { onHand: 23, available: 23 },
      movements: [{ quantity: 5, reason: 'API 冪等測試' }],
    });

    const isolated = await secondVisitor.get('/api/inventory/wh-north/prd-a');
    await expect(isolated.json()).resolves.toMatchObject({ record: { onHand: 18, available: 18 }, movements: [] });
  } finally {
    await firstVisitor.dispose();
    await secondVisitor.dispose();
  }
});
