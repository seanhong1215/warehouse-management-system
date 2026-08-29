import type { Customer, DashboardSummary, InventoryRecord, Product, Warehouse } from '../domain/types';

export const customers: Customer[] = [
  { id: 'cus-001', code: 'C-24018', name: '森野生活選物', tier: 'A', contacts: [{ id: 'ct-001', name: '林佳穎', phone: '0912-345-678', postalCode: '104', address: '台北市中山區南京東路二段 88 號' }] },
  { id: 'cus-002', code: 'C-24027', name: '日光家居股份有限公司', tier: 'A', contacts: [{ id: 'ct-002', name: '陳志豪', phone: '0922-168-520', postalCode: '407', address: '台中市西屯區台灣大道三段 99 號' }] },
  { id: 'cus-003', code: 'C-24041', name: '好日子商行', tier: 'B', contacts: [{ id: 'ct-003', name: '王品涵', phone: '0988-204-116', postalCode: '802', address: '高雄市苓雅區四維三路 16 號' }] },
];

export const products: Product[] = [
  { id: 'prd-a', sku: 'SKU-A1024', name: '商品 A｜輕量收納箱', category: '居家收納', unit: '箱' },
  { id: 'prd-b', sku: 'SKU-B0520', name: '商品 B｜模組層架', category: '家具用品', unit: '組' },
  { id: 'prd-c', sku: 'SKU-C2088', name: '商品 C｜防潮整理袋', category: '居家收納', unit: '袋' },
  { id: 'prd-d', sku: 'SKU-D4072', name: '耐衝擊包材組', category: '包裝耗材', unit: '組' },
  { id: 'prd-e', sku: 'SKU-E1804', name: '冷藏保鮮箱', category: '冷鏈包材', unit: '箱' },
];

export const warehouses: Warehouse[] = [
  { id: 'wh-north', code: 'WH-N01', name: '北區物流中心', region: '北區' },
  { id: 'wh-central', code: 'WH-C01', name: '中區智慧倉', region: '中區' },
  { id: 'wh-south', code: 'WH-S01', name: '南區轉運中心', region: '南區' },
];

export const inventory: InventoryRecord[] = warehouses.flatMap((warehouse, warehouseIndex) =>
  products.map((product, productIndex) => ({
    warehouseId: warehouse.id,
    productId: product.id,
    locationId: `${warehouse.code}-A-${String(productIndex + 1).padStart(2, '0')}`,
    onHand: 18 + warehouseIndex * 16 + productIndex * 9,
    reserved: 0,
    reorderPoint: 24,
    version: 1,
  })),
);

export const dashboardFixture: DashboardSummary = {
  metrics: [
    { id: 'outbound', label: '今日出貨', value: 1284, unit: '件', delta: 12.4, tone: 'accent' },
    { id: 'inbound', label: '今日入庫', value: 876, unit: '件', delta: 5.8, tone: 'blue' },
    { id: 'pending', label: '待處理訂單', value: 46, unit: '筆', delta: -8.2, tone: 'amber' },
    { id: 'shortage', label: '庫存不足', value: 12, unit: '項', delta: -14.3, tone: 'red' },
    { id: 'shipping', label: '配送中', value: 318, unit: '件', delta: 9.6, tone: 'purple' },
    { id: 'exception', label: '異常件', value: 7, unit: '件', delta: -22.2, tone: 'green' },
  ],
  outboundTrend: [
    { date: '08/22', outbound: 980, inbound: 720 }, { date: '08/23', outbound: 1080, inbound: 810 },
    { date: '08/24', outbound: 940, inbound: 680 }, { date: '08/25', outbound: 1240, inbound: 920 },
    { date: '08/26', outbound: 1160, inbound: 840 }, { date: '08/27', outbound: 1360, inbound: 1010 },
    { date: '08/28', outbound: 1284, inbound: 876 },
  ],
  warehouseDistribution: [
    { name: '北區物流中心', value: 18420, capacity: 78 },
    { name: '中區智慧倉', value: 12680, capacity: 61 },
    { name: '南區轉運中心', value: 8940, capacity: 49 },
  ],
  logisticsDistribution: [
    { name: '黑貓宅急便', value: 46, color: '#ef6a5b' },
    { name: '新竹物流', value: 34, color: '#5e8cf5' },
    { name: '客戶自取', value: 20, color: '#33b69f' },
  ],
  regionalDelivery: [
    { region: '台北', amount: 412 }, { region: '桃園', amount: 286 }, { region: '台中', amount: 338 },
    { region: '台南', amount: 174 }, { region: '高雄', amount: 246 },
  ],
  returnRate: [
    { month: '3月', rate: 2.7 }, { month: '4月', rate: 2.4 }, { month: '5月', rate: 2.8 },
    { month: '6月', rate: 2.1 }, { month: '7月', rate: 1.9 }, { month: '8月', rate: 1.6 },
  ],
  deliveryPerformance: [
    { method: '黑貓', hours: 22, target: 24 }, { method: '新竹', hours: 27, target: 30 }, { method: '自取', hours: 4, target: 6 },
  ],
};
