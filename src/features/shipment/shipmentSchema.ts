import { z } from 'zod';

export const shipmentSchema = z.object({
  customerId: z.string().min(1, '請選擇客戶'),
  contactId: z.string().min(1, '請選擇聯絡人'),
  items: z.array(z.object({
    productId: z.string().min(1, '請選擇商品'),
    quantity: z.number({ error: '請輸入數量' }).int('數量須為整數').min(1, '數量至少為 1').max(999, '單筆數量不可超過 999'),
  })).min(1, '至少加入一項商品').superRefine((items, context) => {
    const seen = new Set<string>();
    items.forEach((item, index) => {
      if (item.productId && seen.has(item.productId)) context.addIssue({ code: 'custom', message: '不可重複加入相同商品', path: [index, 'productId'] });
      seen.add(item.productId);
    });
  }),
  warehouseId: z.string().min(1, '請選擇出貨倉庫'),
  pickingMethod: z.enum(['single', 'batch', 'zone'], { error: '請選擇揀貨方式' }),
  logisticsMethod: z.enum(['black-cat', 'hct', 'self-pickup'], { error: '請選擇物流方式' }),
  recipient: z.object({
    name: z.string().min(2, '請輸入完整收件人姓名'),
    phone: z.string().regex(/^09\d{2}-?\d{3}-?\d{3}$/, '請輸入有效的台灣手機號碼'),
    postalCode: z.string().regex(/^\d{3,5}$/, '郵遞區號須為 3–5 碼'),
    address: z.string().min(8, '請輸入完整收件地址'),
  }),
  notes: z.string().max(300, '備註不可超過 300 字'),
});

export type ShipmentFormValues = z.infer<typeof shipmentSchema>;

export const emptyShipment: ShipmentFormValues = {
  customerId: '', contactId: '', items: [{ productId: '', quantity: 1 }], warehouseId: '',
  pickingMethod: 'single', logisticsMethod: 'black-cat',
  recipient: { name: '', phone: '', postalCode: '', address: '' }, notes: '',
};

