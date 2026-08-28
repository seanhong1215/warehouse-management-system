import { describe, expect, it } from 'vitest';
import { LocalCatalogRepository, LocalDashboardRepository, LocalShipmentRepository } from './localRepositories';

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
  it('建立唯一單號並更新 Dashboard', async () => {
    const shipments = new LocalShipmentRepository(); const dashboard = new LocalDashboardRepository();
    const created = await shipments.create(input);
    expect(created.orderNo).toBe('SO-20260828-001');
    expect((await shipments.list())).toHaveLength(1);
    expect((await dashboard.getSummary()).metrics.find((metric) => metric.id === 'outbound')?.value).toBe(1285);
  });
  it('重置 Demo 資料', async () => {
    const shipments = new LocalShipmentRepository(); await shipments.create(input); await shipments.resetDemo();
    expect(await shipments.list()).toEqual([]);
  });
});

