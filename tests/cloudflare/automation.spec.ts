import { expect, test, type APIRequestContext } from '@playwright/test';

async function login(context: APIRequestContext, email = 'demo@flowops.tw', password = 'FlowOps2026!') {
  const response = await context.post('/api/auth/login', { data: { email, password } });
  await expect(response).toBeOK();
  return response.json() as Promise<{ csrfToken: string; role: string }>;
}

function mutationHeaders(csrfToken: string, suffix: string) {
  return { 'x-csrf-token': csrfToken, 'idempotency-key': `automation_${suffix}_${Date.now()}` };
}

test('收貨、LPN、AGV 上架與設備故障形成完整閉環', async ({ playwright, baseURL }) => {
  const admin = await playwright.request.newContext({ baseURL });
  const viewer = await playwright.request.newContext({ baseURL });
  try {
    const session = await login(admin);
    const viewerSession = await login(viewer, 'viewer@flowops.tw', 'View2026!');
    const initialOverview = await admin.get('/api/automation/overview');
    await expect(initialOverview).toBeOK();
    const initial = await initialOverview.json() as { locations: Array<{ id: string; code: string }>; equipment: unknown[] };
    expect(initial.equipment).toHaveLength(2);
    const targetLocationId = initial.locations.find((item) => item.code === 'WH-N01-A-01')?.id;
    expect(targetLocationId).toBeTruthy();

    const receipt = { warehouseId: 'wh-north', productId: 'prd-a', quantity: 5, targetLocationId, priority: 'high' };
    const denied = await viewer.post('/api/automation/receipts', { data: receipt, headers: mutationHeaders(viewerSession.csrfToken, 'viewer') });
    expect(denied.status()).toBe(403);

    const createdResponse = await admin.post('/api/automation/receipts', { data: receipt, headers: mutationHeaders(session.csrfToken, 'receipt') });
    expect(createdResponse.status()).toBe(201);
    const created = await createdResponse.json() as { tasks: Array<{ id: string; taskNo: string; status: string }>; handlingUnits: Array<{ lpn: string; status: string }> };
    expect(created.tasks[0]).toMatchObject({ status: 'queued' });
    expect(created.tasks[0]?.taskNo).toMatch(/^PUT-/);
    expect(created.handlingUnits[0]).toMatchObject({ status: 'received' });
    expect(created.handlingUnits[0]?.lpn).toMatch(/^LPN-/);
    const taskId = created.tasks[0]?.id ?? '';

    const before = await admin.get('/api/inventory/wh-north/prd-a');
    await expect(before.json()).resolves.toMatchObject({ record: { onHand: 18, version: 1 } });

    for (const [index, status] of ['assigned', 'in_progress', 'completed'].entries()) {
      const response = await admin.post(`/api/automation/tasks/${taskId}/advance`, { headers: mutationHeaders(session.csrfToken, `advance_${index}`) });
      await expect(response).toBeOK();
      const body = await response.json() as { tasks: Array<{ id: string; status: string }>; equipment: Array<{ status: string }> };
      expect(body.tasks.find((item) => item.id === taskId)?.status).toBe(status);
      if (status === 'completed') expect(body.equipment.some((item) => item.status === 'idle')).toBeTruthy();
    }

    const completedInventory = await admin.get('/api/inventory/wh-north/prd-a');
    await expect(completedInventory.json()).resolves.toMatchObject({
      record: { onHand: 23, version: 2 },
      movements: [expect.objectContaining({ quantity: 5, reason: '自動上架完成' })],
    });

    const secondReceipt = await admin.post('/api/automation/receipts', { data: { ...receipt, quantity: 3, priority: 'normal' }, headers: mutationHeaders(session.csrfToken, 'receipt_fault') });
    const second = await secondReceipt.json() as { tasks: Array<{ id: string; status: string }> };
    const secondTaskId = second.tasks.find((item) => item.status === 'queued')?.id ?? '';
    await admin.post(`/api/automation/tasks/${secondTaskId}/advance`, { headers: mutationHeaders(session.csrfToken, 'assign_fault') });
    const failedResponse = await admin.post(`/api/automation/tasks/${secondTaskId}/fail`, { headers: mutationHeaders(session.csrfToken, 'fail') });
    const failed = await failedResponse.json() as { tasks: Array<{ id: string; status: string }>; equipment: Array<{ id: string; status: string; currentTaskId?: string }> };
    expect(failed.tasks.find((item) => item.id === secondTaskId)?.status).toBe('blocked');
    const faultyEquipment = failed.equipment.find((item) => item.currentTaskId === secondTaskId);
    expect(faultyEquipment?.status).toBe('fault');

    const recoveredResponse = await admin.post(`/api/automation/equipment/${faultyEquipment?.id}/recover`, { headers: mutationHeaders(session.csrfToken, 'recover') });
    const recovered = await recoveredResponse.json() as { tasks: Array<{ id: string; status: string }>; equipment: Array<{ id: string; status: string }> };
    expect(recovered.tasks.find((item) => item.id === secondTaskId)?.status).toBe('queued');
    expect(recovered.equipment.find((item) => item.id === faultyEquipment?.id)?.status).toBe('idle');
  } finally {
    await admin.dispose();
    await viewer.dispose();
  }
});
