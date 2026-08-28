import { describe, expect, it } from 'vitest';
import { emptyShipment, shipmentSchema } from './shipmentSchema';

const validShipment = {
  ...emptyShipment,
  customerId: 'cus-001', contactId: 'ct-001', warehouseId: 'wh-north',
  items: [{ productId: 'prd-a', quantity: 10 }, { productId: 'prd-b', quantity: 5 }],
  recipient: { name: '林佳穎', phone: '0912-345-678', postalCode: '104', address: '台北市中山區南京東路二段 88 號' },
};

describe('shipmentSchema', () => {
  it('接受完整的多商品出貨單', () => expect(shipmentSchema.safeParse(validShipment).success).toBe(true));
  it('拒絕重複商品', () => {
    const result = shipmentSchema.safeParse({ ...validShipment, items: [{ productId: 'prd-a', quantity: 1 }, { productId: 'prd-a', quantity: 2 }] });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues.some((issue) => issue.message.includes('不可重複'))).toBe(true);
  });
  it('拒絕超過上限或非正整數的數量', () => {
    expect(shipmentSchema.safeParse({ ...validShipment, items: [{ productId: 'prd-a', quantity: 0 }] }).success).toBe(false);
    expect(shipmentSchema.safeParse({ ...validShipment, items: [{ productId: 'prd-a', quantity: 2.5 }] }).success).toBe(false);
  });
  it('驗證台灣手機號碼與地址', () => {
    expect(shipmentSchema.safeParse({ ...validShipment, recipient: { ...validShipment.recipient, phone: '123', address: '台北' } }).success).toBe(false);
  });
});

