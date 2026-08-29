import { customers, dashboardFixture, products, warehouses } from '../src/data/fixtures';
import { shipmentSchema } from '../src/features/shipment/shipmentSchema';
import type {
  CreateExceptionInput,
  InventoryCheckInput,
  InventoryOperationInput,
  InventoryView,
  OperationException,
  ReturnInput,
  ShipmentStatus,
  StockMovement,
} from '../src/domain/types';
import { getException, getShipment, listExceptions, listShipments, nextCaseNo, requireShipment, resetSandbox } from './db';
import { HttpError, requiredInteger, requiredText } from './http';
import type { RequestContext } from './types';

interface InventoryRow {
  sandbox_id: string;
  warehouse_id: string;
  product_id: string;
  location_id: string;
  on_hand: number;
  reserved: number;
  reorder_point: number;
  version: number;
}

interface MovementRow {
  id: string;
  type: StockMovement['type'];
  product_id: string;
  warehouse_id: string;
  location_id: string;
  quantity: number;
  balance_after: number;
  reference_no: string;
  reason: string;
  created_at: string;
}

const now = () => new Date().toISOString();
const available = (row: Pick<InventoryRow, 'on_hand' | 'reserved'>) => Math.max(0, row.on_hand - row.reserved);
const productName = (id: string) => products.find((item) => item.id === id)?.name ?? id;

function inventoryView(row: InventoryRow): InventoryView {
  return {
    productId: row.product_id,
    warehouseId: row.warehouse_id,
    locationId: row.location_id,
    onHand: row.on_hand,
    reserved: row.reserved,
    reorderPoint: row.reorder_point,
    version: row.version,
    available: available(row),
    sku: products.find((item) => item.id === row.product_id)?.sku ?? row.product_id,
    productName: productName(row.product_id),
    warehouseName: warehouses.find((item) => item.id === row.warehouse_id)?.name ?? row.warehouse_id,
  };
}

function movement(row: MovementRow): StockMovement {
  return {
    id: row.id,
    type: row.type,
    productId: row.product_id,
    warehouseId: row.warehouse_id,
    locationId: row.location_id,
    quantity: row.quantity,
    balanceAfter: row.balance_after,
    referenceNo: row.reference_no,
    reason: row.reason,
    createdAt: row.created_at,
  };
}

async function inventoryRecord(db: D1Database, sandboxId: string, warehouseId: string, productId: string) {
  return db.prepare(`
    SELECT * FROM inventory WHERE sandbox_id = ? AND warehouse_id = ? AND product_id = ?
  `).bind(sandboxId, warehouseId, productId).first<InventoryRow>();
}

function movementStatement(
  db: D1Database,
  sandboxId: string,
  input: Omit<StockMovement, 'id' | 'createdAt'>,
  createdAt = now(),
) {
  return db.prepare(`
    INSERT INTO stock_movements
      (id, sandbox_id, type, product_id, warehouse_id, location_id, quantity, balance_after, reference_no, reason, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    crypto.randomUUID(), sandboxId, input.type, input.productId, input.warehouseId, input.locationId,
    input.quantity, input.balanceAfter, input.referenceNo, input.reason, createdAt,
  );
}

async function reallocateWaiting(context: RequestContext) {
  const waiting = await context.env.DB.prepare(`
    SELECT id FROM orders WHERE sandbox_id = ? AND status = 'awaiting_stock' ORDER BY created_at
  `).bind(context.sandboxId).all<{ id: string }>();

  for (const row of waiting.results) {
    const shipment = await getShipment(context.env.DB, context.sandboxId, row.id);
    if (!shipment) continue;
    const records = await Promise.all(shipment.items.map((item) => inventoryRecord(
      context.env.DB, context.sandboxId, shipment.warehouseId, item.productId,
    )));
    if (!records.every((record, index) => record && available(record) >= (shipment.items[index]?.quantity ?? 0))) continue;
    const updatedAt = now();
    await context.env.DB.batch([
      ...shipment.items.map((item) => context.env.DB.prepare(`
        UPDATE inventory SET reserved = reserved + ?, version = version + 1
        WHERE sandbox_id = ? AND warehouse_id = ? AND product_id = ?
      `).bind(item.quantity, context.sandboxId, shipment.warehouseId, item.productId)),
      context.env.DB.prepare(`UPDATE orders SET status = 'ready', updated_at = ? WHERE sandbox_id = ? AND id = ?`)
        .bind(updatedAt, context.sandboxId, shipment.id),
      context.env.DB.prepare(`INSERT INTO order_history (order_id, status, label, created_at) VALUES (?, 'ready', ?, ?)`)
        .bind(shipment.id, '補貨完成，系統已配置庫存', updatedAt),
      context.env.DB.prepare(`
        UPDATE exceptions SET status = 'resolved', assignee = CASE WHEN assignee = '' THEN '系統' ELSE assignee END,
          resolution = '補貨完成並重新配置庫存', updated_at = ?
        WHERE sandbox_id = ? AND shipment_id = ? AND title = '訂單庫存不足' AND status != 'resolved'
      `).bind(updatedAt, context.sandboxId, shipment.id),
    ]);
  }
}

export function getCustomers() { return customers; }
export function getWarehouses() { return warehouses; }
export function getProducts(keyword = '') {
  const normalized = keyword.trim().toLowerCase();
  return products.filter((product) => !normalized || `${product.sku} ${product.name} ${product.category}`.toLowerCase().includes(normalized));
}

export async function checkInventory(context: RequestContext, input: InventoryCheckInput) {
  requiredText(input?.warehouseId, '請選擇倉庫');
  if (!Array.isArray(input?.items) || !input.items.length) throw new HttpError(400, '至少需要一項商品');
  const rows = await Promise.all(input.items.map(async (item) => {
    const record = await inventoryRecord(context.env.DB, context.sandboxId, input.warehouseId, item.productId);
    const quantity = record ? available(record) : 0;
    return { productId: item.productId, requested: item.quantity, available: quantity, valid: item.quantity <= quantity };
  }));
  return { valid: rows.every((row) => row.valid), rows };
}

export async function listInventory(context: RequestContext) {
  const result = await context.env.DB.prepare(`
    SELECT * FROM inventory WHERE sandbox_id = ? ORDER BY warehouse_id, product_id
  `).bind(context.sandboxId).all<InventoryRow>();
  return result.results.map(inventoryView);
}

export async function inventoryDetail(context: RequestContext, warehouseId: string, productId: string) {
  const record = await inventoryRecord(context.env.DB, context.sandboxId, warehouseId, productId);
  const result = await context.env.DB.prepare(`
    SELECT * FROM stock_movements
    WHERE sandbox_id = ? AND warehouse_id = ? AND product_id = ? ORDER BY created_at DESC
  `).bind(context.sandboxId, warehouseId, productId).all<MovementRow>();
  return { record: record ? inventoryView(record) : undefined, movements: result.results.map(movement) };
}

export async function operateInventory(context: RequestContext, input: InventoryOperationInput) {
  const type = input?.type;
  if (!['inbound', 'outbound', 'count', 'transfer'].includes(type)) throw new HttpError(400, '庫存異動類型不正確');
  const productId = requiredText(input.productId, '請選擇商品');
  const warehouseId = requiredText(input.warehouseId, '請選擇作業倉庫');
  const reason = requiredText(input.reason, '請填寫異動原因');
  const quantity = requiredInteger(input.quantity, '數量必須為有效整數', type === 'count' ? 0 : 1);
  const expectedVersion = requiredInteger(input.expectedVersion, '庫存版本已失效，請重新整理後再試', 1);
  const source = await inventoryRecord(context.env.DB, context.sandboxId, warehouseId, productId);
  if (!source) throw new HttpError(404, '找不到庫存資料');
  const referenceNo = `ST-${Date.now()}`;
  const createdAt = now();
  const movements: D1PreparedStatement[] = [];

  const assertUpdated = (changes: number | undefined) => {
    if (!changes) throw new HttpError(409, '庫存已由其他作業更新，請重新整理後再試');
  };

  if (type === 'inbound') {
    const balanceAfter = source.on_hand + quantity;
    const updated = await context.env.DB.prepare(`UPDATE inventory SET on_hand = on_hand + ?, version = version + 1 WHERE sandbox_id = ? AND warehouse_id = ? AND product_id = ? AND version = ?`)
      .bind(quantity, context.sandboxId, warehouseId, productId, expectedVersion).run();
    assertUpdated(updated.meta.changes);
    movements.push(movementStatement(context.env.DB, context.sandboxId, { type: 'inbound', productId, warehouseId, locationId: source.location_id, quantity, balanceAfter, referenceNo, reason }, createdAt));
  } else if (type === 'outbound') {
    if (quantity > available(source)) throw new HttpError(409, '出庫數量不可超過可用庫存');
    const balanceAfter = source.on_hand - quantity;
    const updated = await context.env.DB.prepare(`UPDATE inventory SET on_hand = on_hand - ?, version = version + 1 WHERE sandbox_id = ? AND warehouse_id = ? AND product_id = ? AND version = ? AND (on_hand - reserved) >= ?`)
      .bind(quantity, context.sandboxId, warehouseId, productId, expectedVersion, quantity).run();
    assertUpdated(updated.meta.changes);
    movements.push(movementStatement(context.env.DB, context.sandboxId, { type: 'outbound', productId, warehouseId, locationId: source.location_id, quantity: -quantity, balanceAfter, referenceNo, reason }, createdAt));
  } else if (type === 'count') {
    if (quantity < source.reserved) throw new HttpError(409, '盤點數量不可低於保留量');
    const updated = await context.env.DB.prepare(`UPDATE inventory SET on_hand = ?, version = version + 1 WHERE sandbox_id = ? AND warehouse_id = ? AND product_id = ? AND version = ? AND reserved <= ?`)
      .bind(quantity, context.sandboxId, warehouseId, productId, expectedVersion, quantity).run();
    assertUpdated(updated.meta.changes);
    movements.push(movementStatement(context.env.DB, context.sandboxId, { type: 'count', productId, warehouseId, locationId: source.location_id, quantity: quantity - source.on_hand, balanceAfter: quantity, referenceNo, reason }, createdAt));
  } else {
    const targetWarehouseId = requiredText(input.targetWarehouseId, '請選擇目的倉庫');
    if (targetWarehouseId === warehouseId) throw new HttpError(400, '請選擇不同的目的倉庫');
    if (quantity > available(source)) throw new HttpError(409, '調撥數量不可超過可用庫存');
    const target = await inventoryRecord(context.env.DB, context.sandboxId, targetWarehouseId, productId);
    if (!target) throw new HttpError(404, '找不到目的倉庫庫存');
    const targetExpectedVersion = requiredInteger(input.targetExpectedVersion, '目的倉庫版本已失效，請重新整理後再試', 1);
    const updated = await context.env.DB.prepare(`
      UPDATE inventory
      SET on_hand = CASE WHEN warehouse_id = ? THEN on_hand - ? ELSE on_hand + ? END, version = version + 1
      WHERE sandbox_id = ? AND product_id = ? AND warehouse_id IN (?, ?)
        AND EXISTS (SELECT 1 FROM inventory source WHERE source.sandbox_id = ? AND source.product_id = ? AND source.warehouse_id = ? AND source.version = ? AND (source.on_hand - source.reserved) >= ?)
        AND EXISTS (SELECT 1 FROM inventory target WHERE target.sandbox_id = ? AND target.product_id = ? AND target.warehouse_id = ? AND target.version = ?)
    `).bind(
      warehouseId, quantity, quantity, context.sandboxId, productId, warehouseId, targetWarehouseId,
      context.sandboxId, productId, warehouseId, expectedVersion, quantity,
      context.sandboxId, productId, targetWarehouseId, targetExpectedVersion,
    ).run();
    if (updated.meta.changes !== 2) throw new HttpError(409, '來源或目的庫存已更新，請重新整理後再試');
    movements.push(
      movementStatement(context.env.DB, context.sandboxId, { type: 'transfer-out', productId, warehouseId, locationId: source.location_id, quantity: -quantity, balanceAfter: source.on_hand - quantity, referenceNo, reason }, createdAt),
      movementStatement(context.env.DB, context.sandboxId, { type: 'transfer-in', productId, warehouseId: targetWarehouseId, locationId: target.location_id, quantity, balanceAfter: target.on_hand + quantity, referenceNo, reason }, createdAt),
    );
  }

  await context.env.DB.batch(movements);
  await reallocateWaiting(context);
  return { ok: true };
}

export async function getDashboard(context: RequestContext) {
  const [outbound, inbound, pending, shortage, shipping, exceptions] = await Promise.all([
    context.env.DB.prepare(`SELECT COALESCE(SUM(oi.quantity), 0) total FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.sandbox_id = ? AND o.status IN ('shipping', 'completed')`).bind(context.sandboxId).first<{ total: number }>(),
    context.env.DB.prepare(`SELECT COALESCE(SUM(quantity), 0) total FROM stock_movements WHERE sandbox_id = ? AND type = 'inbound'`).bind(context.sandboxId).first<{ total: number }>(),
    context.env.DB.prepare(`SELECT COUNT(*) total FROM orders WHERE sandbox_id = ? AND status IN ('awaiting_stock', 'ready', 'picking', 'ready_to_ship')`).bind(context.sandboxId).first<{ total: number }>(),
    context.env.DB.prepare(`SELECT COUNT(*) total FROM inventory WHERE sandbox_id = ? AND (on_hand - reserved) <= reorder_point`).bind(context.sandboxId).first<{ total: number }>(),
    context.env.DB.prepare(`SELECT COUNT(*) total FROM orders WHERE sandbox_id = ? AND status = 'shipping'`).bind(context.sandboxId).first<{ total: number }>(),
    context.env.DB.prepare(`SELECT COUNT(*) total FROM exceptions WHERE sandbox_id = ? AND status != 'resolved'`).bind(context.sandboxId).first<{ total: number }>(),
  ]);
  const summary = structuredClone(dashboardFixture);
  const values: Record<string, number> = {
    outbound: outbound?.total ?? 0,
    inbound: inbound?.total ?? 0,
    pending: pending?.total ?? 0,
    shortage: shortage?.total ?? 0,
    shipping: shipping?.total ?? 0,
    exception: exceptions?.total ?? 0,
  };
  for (const metric of summary.metrics) if (metric.id in values) metric.value = values[metric.id] ?? metric.value;
  return summary;
}

export async function createShipment(context: RequestContext, raw: unknown) {
  const parsed = shipmentSchema.safeParse(raw);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? '訂單內容不正確');
  const input = parsed.data;
  const count = await context.env.DB.prepare('SELECT COUNT(*) total FROM orders WHERE sandbox_id = ?').bind(context.sandboxId).first<{ total: number }>();
  const id = crypto.randomUUID();
  const orderNo = `SO-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${String((count?.total ?? 0) + 1).padStart(3, '0')}`;
  const createdAt = now();
  const records = await Promise.all(input.items.map((item) => inventoryRecord(context.env.DB, context.sandboxId, input.warehouseId, item.productId)));
  const allocated = records.every((record, index) => record && available(record) >= (input.items[index]?.quantity ?? 0));
  const status: ShipmentStatus = allocated ? 'ready' : 'awaiting_stock';
  const statements: D1PreparedStatement[] = [
    context.env.DB.prepare(`
      INSERT INTO orders
        (id, sandbox_id, order_no, customer_id, contact_id, warehouse_id, picking_method, logistics_method,
         recipient_name, recipient_phone, recipient_postal_code, recipient_address, notes, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(id, context.sandboxId, orderNo, input.customerId, input.contactId, input.warehouseId, input.pickingMethod, input.logisticsMethod,
      input.recipient.name, input.recipient.phone, input.recipient.postalCode, input.recipient.address, input.notes, status, createdAt, createdAt),
    ...input.items.map((item) => context.env.DB.prepare(`INSERT INTO order_items (id, order_id, product_id, quantity) VALUES (?, ?, ?, ?)`)
      .bind(crypto.randomUUID(), id, item.productId, item.quantity)),
    context.env.DB.prepare(`INSERT INTO order_history (order_id, status, label, created_at) VALUES (?, ?, ?, ?)`)
      .bind(id, status, allocated ? '訂單建立並完成庫存配置' : '庫存不足，等待補貨', createdAt),
  ];
  if (allocated) {
    statements.push(...input.items.map((item) => context.env.DB.prepare(`
      UPDATE inventory SET reserved = reserved + ?, version = version + 1
      WHERE sandbox_id = ? AND warehouse_id = ? AND product_id = ?
    `).bind(item.quantity, context.sandboxId, input.warehouseId, item.productId)));
  } else {
    const caseNo = await nextCaseNo(context.env.DB, context.sandboxId);
    statements.push(context.env.DB.prepare(`
      INSERT INTO exceptions
        (id, sandbox_id, case_no, shipment_id, title, description, severity, status, assignee, resolution, created_at, updated_at)
      VALUES (?, ?, ?, ?, '訂單庫存不足', ?, 'high', 'open', '', '', ?, ?)
    `).bind(crypto.randomUUID(), context.sandboxId, caseNo, id, `${orderNo} 無法完成全部商品配置`, createdAt, createdAt));
  }
  await context.env.DB.batch(statements);
  return requireShipment(context.env.DB, context.sandboxId, id);
}

export async function advanceShipment(context: RequestContext, id: string) {
  const shipment = await requireShipment(context.env.DB, context.sandboxId, id);
  const issue = await context.env.DB.prepare(`SELECT id FROM exceptions WHERE sandbox_id = ? AND shipment_id = ? AND status != 'resolved' LIMIT 1`)
    .bind(context.sandboxId, id).first();
  if (issue) throw new HttpError(409, '訂單仍有未結案異常');
  const transitions: Partial<Record<ShipmentStatus, ShipmentStatus>> = { ready: 'picking', picking: 'ready_to_ship', ready_to_ship: 'shipping', shipping: 'completed' };
  const next = transitions[shipment.status];
  if (!next) throw new HttpError(409, shipment.status === 'awaiting_stock' ? '訂單尚待補貨' : '目前狀態無法繼續推進');
  const updatedAt = now();
  const labels: Record<ShipmentStatus, string> = { awaiting_stock: '等待補貨', ready: '待揀貨', picking: '開始揀貨', ready_to_ship: '揀貨完成，等待出貨', shipping: '已交付物流配送', completed: '訂單完成', cancelled: '訂單取消' };
  const statements: D1PreparedStatement[] = [];
  if (next === 'shipping') {
    for (const item of shipment.items) {
      const record = await inventoryRecord(context.env.DB, context.sandboxId, shipment.warehouseId, item.productId);
      if (!record || record.reserved < item.quantity) throw new HttpError(409, '保留庫存資料不一致');
      statements.push(
        context.env.DB.prepare(`
          UPDATE inventory SET reserved = reserved - ?, on_hand = on_hand - ?, version = version + 1
          WHERE sandbox_id = ? AND warehouse_id = ? AND product_id = ?
        `).bind(item.quantity, item.quantity, context.sandboxId, shipment.warehouseId, item.productId),
        movementStatement(context.env.DB, context.sandboxId, { type: 'outbound', productId: item.productId, warehouseId: shipment.warehouseId, locationId: record.location_id, quantity: -item.quantity, balanceAfter: record.on_hand - item.quantity, referenceNo: shipment.orderNo, reason: '訂單出貨' }, updatedAt),
      );
    }
  }
  statements.push(
    context.env.DB.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE sandbox_id = ? AND id = ?').bind(next, updatedAt, context.sandboxId, id),
    context.env.DB.prepare('INSERT INTO order_history (order_id, status, label, created_at) VALUES (?, ?, ?, ?)').bind(id, next, labels[next], updatedAt),
  );
  await context.env.DB.batch(statements);
  return requireShipment(context.env.DB, context.sandboxId, id);
}

export async function cancelShipment(context: RequestContext, id: string) {
  const shipment = await requireShipment(context.env.DB, context.sandboxId, id);
  if (['shipping', 'completed', 'cancelled'].includes(shipment.status)) throw new HttpError(409, '目前狀態無法取消');
  const updatedAt = now();
  const statements: D1PreparedStatement[] = [];
  if (shipment.status !== 'awaiting_stock') statements.push(...shipment.items.map((item) => context.env.DB.prepare(`
    UPDATE inventory SET reserved = MAX(0, reserved - ?), version = version + 1
    WHERE sandbox_id = ? AND warehouse_id = ? AND product_id = ?
  `).bind(item.quantity, context.sandboxId, shipment.warehouseId, item.productId)));
  statements.push(
    context.env.DB.prepare(`UPDATE orders SET status = 'cancelled', updated_at = ? WHERE sandbox_id = ? AND id = ?`).bind(updatedAt, context.sandboxId, id),
    context.env.DB.prepare(`INSERT INTO order_history (order_id, status, label, created_at) VALUES (?, 'cancelled', ?, ?)`).bind(id, '訂單已取消並釋放保留庫存', updatedAt),
  );
  await context.env.DB.batch(statements);
  return requireShipment(context.env.DB, context.sandboxId, id);
}

export async function createReturn(context: RequestContext, id: string, input: ReturnInput) {
  const shipment = await requireShipment(context.env.DB, context.sandboxId, id);
  if (shipment.status !== 'completed') throw new HttpError(409, '僅已完成訂單可辦理退貨');
  if (shipment.returnedAt) throw new HttpError(409, '此訂單已完成退貨');
  const updatedAt = now();
  const statements: D1PreparedStatement[] = [];
  const firstQuarantineCaseNo = await nextCaseNo(context.env.DB, context.sandboxId);
  let quarantineCaseSequence = Number(firstQuarantineCaseNo.slice(3));
  for (const item of shipment.items) {
    const disposition = input?.dispositions?.find((row) => row.productId === item.productId)?.disposition ?? 'restock';
    if (!['restock', 'quarantine', 'scrap'].includes(disposition)) throw new HttpError(400, '退貨處置方式不正確');
    const record = await inventoryRecord(context.env.DB, context.sandboxId, shipment.warehouseId, item.productId);
    if (!record) continue;
    const balanceAfter = record.on_hand + (disposition === 'restock' ? item.quantity : 0);
    if (disposition === 'restock') statements.push(context.env.DB.prepare(`
      UPDATE inventory SET on_hand = on_hand + ?, version = version + 1 WHERE sandbox_id = ? AND warehouse_id = ? AND product_id = ?
    `).bind(item.quantity, context.sandboxId, shipment.warehouseId, item.productId));
    statements.push(movementStatement(context.env.DB, context.sandboxId, {
      type: disposition === 'scrap' ? 'scrap' : 'return', productId: item.productId, warehouseId: shipment.warehouseId,
      locationId: disposition === 'quarantine' ? `${shipment.warehouseId}-QUARANTINE` : record.location_id,
      quantity: disposition === 'restock' ? item.quantity : 0, balanceAfter, referenceNo: `RT-${shipment.orderNo}`,
      reason: disposition === 'restock' ? '退貨良品回庫' : disposition === 'quarantine' ? '退貨瑕疵隔離' : '退貨報廢',
    }, updatedAt));
    if (disposition === 'quarantine') {
      const caseNo = `EX-${String(quarantineCaseSequence).padStart(4, '0')}`;
      quarantineCaseSequence += 1;
      statements.push(context.env.DB.prepare(`
        INSERT INTO exceptions
          (id, sandbox_id, case_no, shipment_id, title, description, severity, status, assignee, resolution, created_at, updated_at)
        VALUES (?, ?, ?, ?, '退貨瑕疵待處理', ?, 'medium', 'open', '', '', ?, ?)
      `).bind(crypto.randomUUID(), context.sandboxId, caseNo, shipment.id, `${productName(item.productId)} 已移至異常隔離區`, updatedAt, updatedAt));
    }
  }
  statements.push(
    context.env.DB.prepare('UPDATE orders SET returned_at = ?, updated_at = ? WHERE sandbox_id = ? AND id = ?').bind(updatedAt, updatedAt, context.sandboxId, id),
    context.env.DB.prepare(`INSERT INTO order_history (order_id, status, label, created_at) VALUES (?, 'completed', '退貨驗收完成', ?)`).bind(id, updatedAt),
  );
  await context.env.DB.batch(statements);
  return requireShipment(context.env.DB, context.sandboxId, id);
}

export async function createException(context: RequestContext, input: CreateExceptionInput) {
  const shipmentId = requiredText(input?.shipmentId, '請選擇關聯訂單');
  await requireShipment(context.env.DB, context.sandboxId, shipmentId);
  const title = requiredText(input.title, '請填寫異常標題');
  const description = requiredText(input.description, '請填寫問題說明');
  if (!['low', 'medium', 'high'].includes(input.severity)) throw new HttpError(400, '嚴重度不正確');
  const id = crypto.randomUUID();
  const caseNo = await nextCaseNo(context.env.DB, context.sandboxId);
  const createdAt = now();
  await context.env.DB.prepare(`
    INSERT INTO exceptions
      (id, sandbox_id, case_no, shipment_id, title, description, severity, status, assignee, resolution, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'open', '', '', ?, ?)
  `).bind(id, context.sandboxId, caseNo, shipmentId, title, description, input.severity, createdAt, createdAt).run();
  return getException(context.env.DB, context.sandboxId, id);
}

export async function updateException(
  context: RequestContext,
  id: string,
  input: { assignee?: string; status?: OperationException['status']; resolution?: string },
) {
  const item = await getException(context.env.DB, context.sandboxId, id);
  if (!item) throw new HttpError(404, '找不到異常案件');
  const status = input.status ?? item.status;
  const assignee = input.assignee ?? item.assignee;
  const resolution = input.resolution ?? item.resolution;
  if (!['open', 'in_progress', 'resolved'].includes(status)) throw new HttpError(400, '案件狀態不正確');
  if (status !== 'open' && !assignee.trim()) throw new HttpError(400, '開始處理前必須指定負責人');
  if (status === 'resolved' && !resolution.trim()) throw new HttpError(400, '結案前必須填寫處理結果');
  await context.env.DB.prepare(`
    UPDATE exceptions SET status = ?, assignee = ?, resolution = ?, updated_at = ?
    WHERE sandbox_id = ? AND id = ?
  `).bind(status, assignee, resolution, now(), context.sandboxId, id).run();
  return getException(context.env.DB, context.sandboxId, id);
}

export async function resetDemo(context: RequestContext) {
  await resetSandbox(context.env.DB, context.sandboxId);
  return { ok: true };
}

export { getException, getShipment, listExceptions, listShipments };
