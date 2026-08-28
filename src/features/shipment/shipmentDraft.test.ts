import { describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '../../data/localRepositories';
import { emptyShipment } from './shipmentSchema';
import { clearShipmentDraft, readShipmentDraft, saveShipmentDraft } from './shipmentDraft';

describe('shipment draft', () => {
  it('保存並恢復草稿與步驟', () => {
    const values = { ...emptyShipment, customerId: 'cus-001' };
    saveShipmentDraft(values, 2);
    expect(readShipmentDraft()).toMatchObject({ schemaVersion: 1, activeStep: 2, values: { customerId: 'cus-001' } });
  });
  it('遇到損壞資料時回復初始狀態', () => {
    localStorage.setItem(STORAGE_KEYS.draft, '{broken');
    expect(readShipmentDraft().activeStep).toBe(0);
    expect(localStorage.getItem(STORAGE_KEYS.draft)).toBeNull();
  });
  it('可以清除草稿', () => {
    saveShipmentDraft(emptyShipment, 1); clearShipmentDraft();
    expect(localStorage.getItem(STORAGE_KEYS.draft)).toBeNull();
  });
});

