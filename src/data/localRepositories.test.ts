import { describe, expect, it } from 'vitest';
import { LocalCatalogRepository, LocalDashboardRepository, LocalExceptionRepository, LocalInventoryRepository, LocalShipmentRepository } from './localRepositories';

const input = {
  customerId: 'cus-001', contactId: 'ct-001', warehouseId: 'wh-north',
  pickingMethod: 'single' as const, logisticsMethod: 'black-cat' as const,
  items: [{ productId: 'prd-a', quantity: 10 }],
  recipient: { name: '林佳穎', phone: '0912-345-678', postalCode: '104', address: '台北市中山區南京東路二段 88 號' }, notes: '',
};

describe('local repositories', () => {
  it('搜尋 SKU 與商品名稱', async () => {
    const repository = new LocalCatalogRepository();
    expect(await repository.searchProducts('A1024')).toHaveLength(1);
    expect(await repository.searchProducts('收納')).toHaveLength(2);
  });
  it('依據已建立的出貨量計算剩餘庫存', async () => {
    const catalog = new LocalCatalogRepository(); const shipments = new LocalShipmentRepository();
    await shipments.create(input);
    const result = await catalog.checkInventory({ warehouseId: 'wh-north', items: [{ productId: 'prd-a', quantity: 9 }] });
    expect(result.rows[0]).toMatchObject({ available: 8, valid: false });
  });
  it('建立唯一單號、保留庫存並更新待處理統計', async () => {
    const shipments = new LocalShipmentRepository(); const dashboard = new LocalDashboardRepository();
    const created = await shipments.create(input);
    expect(created.orderNo).toBe('SO-20260828-001');
    expect(created.status).toBe('ready');
    expect((await shipments.list())).toHaveLength(1);
    expect((await dashboard.getSummary()).metrics.find((metric) => metric.id === 'pending')?.value).toBe(1);
  });
  it('入庫會增加庫存並建立流水', async () => {
    const repository = new LocalInventoryRepository(); const dashboard = new LocalDashboardRepository();
    await repository.operate({ type: 'inbound', productId: 'prd-a', warehouseId: 'wh-north', quantity: 5, reason: '測試補貨' });
    const detail = await repository.get('prd-a', 'wh-north');
    expect(detail.record).toMatchObject({ onHand: 23, available: 23 });
    expect(detail.movements[0]).toMatchObject({ type: 'inbound', quantity: 5, reason: '測試補貨' });
    expect((await dashboard.getSummary()).metrics.find((metric) => metric.id === 'inbound')?.value).toBe(5);
  });
  it('補貨後自動配置待補貨訂單並結束缺貨異常', async () => {
    const shipments = new LocalShipmentRepository(); const stock = new LocalInventoryRepository(); const exceptions = new LocalExceptionRepository();
    const waiting = await shipments.create({ ...input, items: [{ productId: 'prd-a', quantity: 19 }] });
    expect(waiting.status).toBe('awaiting_stock');
    expect((await exceptions.list())[0]).toMatchObject({ title: '訂單庫存不足', status: 'open' });
    await stock.operate({ type: 'inbound', productId: 'prd-a', warehouseId: 'wh-north', quantity: 1, reason: '訂單補貨' });
    expect(await shipments.getById(waiting.id)).toMatchObject({ status: 'ready' });
    expect((await exceptions.list())[0]).toMatchObject({ status: 'resolved' });
  });
  it('訂單進入配送中時正式扣除帳面量', async () => {
    const shipments = new LocalShipmentRepository(); const stock = new LocalInventoryRepository();
    const created = await shipments.create(input);
    await shipments.advance(created.id); await shipments.advance(created.id); await shipments.advance(created.id);
    expect((await stock.get('prd-a', 'wh-north')).record).toMatchObject({ onHand: 8, reserved: 0, available: 8 });
  });
  it('重置 Demo 資料', async () => {
    const shipments = new LocalShipmentRepository(); await shipments.create(input); await shipments.resetDemo();
    expect(await shipments.list()).toEqual([]);
  });
});
