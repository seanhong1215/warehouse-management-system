import { inventory as initialInventory } from '../src/data/fixtures';
import type { OperationException, Shipment, ShipmentStatus } from '../src/domain/types';
import { HttpError } from './http';

const SANDBOX_TTL_HOURS = 24;

interface OrderRow {
  id: string;
  order_no: string;
  customer_id: string;
  contact_id: string;
  warehouse_id: string;
  picking_method: Shipment['pickingMethod'];
  logistics_method: Shipment['logisticsMethod'];
  recipient_name: string;
  recipient_phone: string;
  recipient_postal_code: string;
  recipient_address: string;
  notes: string;
  status: ShipmentStatus;
  returned_at: string | null;
  created_at: string;
  updated_at: string;
}

interface ItemRow {
  id: string;
  product_id: string;
  quantity: number;
}

interface HistoryRow {
  status: ShipmentStatus;
  label: string;
  created_at: string;
}

interface ExceptionRow {
  id: string;
  case_no: string;
  shipment_id: string;
  title: string;
  description: string;
  severity: OperationException['severity'];
  status: OperationException['status'];
  assignee: string;
  resolution: string;
  created_at: string;
  updated_at: string;
}

export function getCookie(request: Request, name: string) {
  const cookies = request.headers.get('cookie') ?? '';
  for (const value of cookies.split(';')) {
    const [key, ...parts] = value.trim().split('=');
    if (key === name) return decodeURIComponent(parts.join('='));
  }
  return undefined;
}

export function getSandbox(request: Request) {
  const existing = getCookie(request, 'flowops_sandbox');
  if (existing && /^[0-9a-f-]{36}$/i.test(existing)) return { id: existing, isNew: false };
  return { id: crypto.randomUUID(), isNew: true };
}

export function sandboxCookie(id: string, request: Request) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `flowops_sandbox=${encodeURIComponent(id)}; Path=/; Max-Age=${SANDBOX_TTL_HOURS * 3600}; HttpOnly; SameSite=Lax${secure}`;
}

export async function ensureSandbox(db: D1Database, sandboxId: string) {
  const existing = await db.prepare('SELECT id FROM sandboxes WHERE id = ?').bind(sandboxId).first();
  const now = new Date();
  if (!existing) {
    const expiresAt = new Date(now.getTime() + SANDBOX_TTL_HOURS * 3600_000).toISOString();
    await db.batch([
      db.prepare('INSERT OR IGNORE INTO sandboxes (id, created_at, expires_at) VALUES (?, ?, ?)').bind(sandboxId, now.toISOString(), expiresAt),
      ...initialInventory.map((record) => db.prepare(`
        INSERT OR IGNORE INTO inventory
          (sandbox_id, warehouse_id, product_id, location_id, on_hand, reserved, reorder_point)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).bind(sandboxId, record.warehouseId, record.productId, record.locationId, record.onHand, record.reserved, record.reorderPoint)),
    ]);
  }

  const locationSeeds = [
    ['wh-north', 'WH-N01-DOCK-IN', '收貨月台', 'dock', 9999],
    ['wh-north', 'WH-N01-A-01', 'A 區', 'rack', 120],
    ['wh-north', 'WH-N01-A-02', 'A 區', 'rack', 120],
    ['wh-central', 'WH-C01-DOCK-IN', '收貨月台', 'dock', 9999],
    ['wh-central', 'WH-C01-A-01', 'A 區', 'rack', 120],
    ['wh-central', 'WH-C01-A-02', 'A 區', 'rack', 120],
    ['wh-south', 'WH-S01-DOCK-IN', '收貨月台', 'dock', 9999],
    ['wh-south', 'WH-S01-A-01', 'A 區', 'rack', 120],
    ['wh-south', 'WH-S01-A-02', 'A 區', 'rack', 120],
  ] as const;
  await db.batch([
    ...locationSeeds.map(([warehouseId, code, zone, type, capacity]) => db.prepare(`
      INSERT OR IGNORE INTO warehouse_locations
        (id, sandbox_id, warehouse_id, code, zone, location_type, capacity, occupied, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'available')
    `).bind(`${sandboxId}:loc:${code}`, sandboxId, warehouseId, code, zone, type, capacity)),
    db.prepare(`INSERT OR IGNORE INTO automation_equipment
      (id, sandbox_id, code, name, equipment_type, status, battery, current_task_id, updated_at)
      VALUES (?, ?, 'AGV-01', '自動搬運車 01', 'agv', 'idle', 92, NULL, ?)`)
      .bind(`${sandboxId}:eq:agv-01`, sandboxId, now.toISOString()),
    db.prepare(`INSERT OR IGNORE INTO automation_equipment
      (id, sandbox_id, code, name, equipment_type, status, battery, current_task_id, updated_at)
      VALUES (?, ?, 'AGV-02', '自動搬運車 02', 'agv', 'idle', 78, NULL, ?)`)
      .bind(`${sandboxId}:eq:agv-02`, sandboxId, now.toISOString()),
  ]);
}

export async function resetSandbox(db: D1Database, sandboxId: string) {
  await db.batch([
    db.prepare('DELETE FROM warehouse_tasks WHERE sandbox_id = ?').bind(sandboxId),
    db.prepare('DELETE FROM handling_units WHERE sandbox_id = ?').bind(sandboxId),
    db.prepare("UPDATE warehouse_locations SET occupied = 0, status = 'available' WHERE sandbox_id = ?").bind(sandboxId),
    db.prepare("UPDATE automation_equipment SET status = 'idle', current_task_id = NULL, battery = CASE code WHEN 'AGV-01' THEN 92 ELSE 78 END, updated_at = ? WHERE sandbox_id = ?").bind(new Date().toISOString(), sandboxId),
    db.prepare('DELETE FROM orders WHERE sandbox_id = ?').bind(sandboxId),
    db.prepare('DELETE FROM stock_movements WHERE sandbox_id = ?').bind(sandboxId),
    db.prepare('DELETE FROM inventory WHERE sandbox_id = ?').bind(sandboxId),
    db.prepare('DELETE FROM idempotency_keys WHERE sandbox_id = ?').bind(sandboxId),
    ...initialInventory.map((record) => db.prepare(`
      INSERT INTO inventory
        (sandbox_id, warehouse_id, product_id, location_id, on_hand, reserved, reorder_point)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).bind(sandboxId, record.warehouseId, record.productId, record.locationId, record.onHand, record.reserved, record.reorderPoint)),
  ]);
}

export async function getShipment(db: D1Database, sandboxId: string, id: string): Promise<Shipment | undefined> {
  const row = await db.prepare('SELECT * FROM orders WHERE sandbox_id = ? AND id = ?').bind(sandboxId, id).first<OrderRow>();
  if (!row) return undefined;
  const [items, history] = await Promise.all([
    db.prepare('SELECT id, product_id, quantity FROM order_items WHERE order_id = ? ORDER BY rowid').bind(id).all<ItemRow>(),
    db.prepare('SELECT status, label, created_at FROM order_history WHERE order_id = ? ORDER BY id').bind(id).all<HistoryRow>(),
  ]);
  return {
    id: row.id,
    orderNo: row.order_no,
    customerId: row.customer_id,
    items: items.results.map((item) => ({ id: item.id, productId: item.product_id, quantity: item.quantity })),
    warehouseId: row.warehouse_id,
    pickingMethod: row.picking_method,
    logisticsMethod: row.logistics_method,
    recipient: { name: row.recipient_name, phone: row.recipient_phone, postalCode: row.recipient_postal_code, address: row.recipient_address },
    notes: row.notes,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    history: history.results.map((item) => ({ status: item.status, label: item.label, createdAt: item.created_at })),
    ...(row.returned_at ? { returnedAt: row.returned_at } : {}),
  };
}

export async function listShipments(db: D1Database, sandboxId: string) {
  const rows = await db.prepare('SELECT id FROM orders WHERE sandbox_id = ? ORDER BY created_at DESC').bind(sandboxId).all<{ id: string }>();
  const shipments = await Promise.all(rows.results.map((row) => getShipment(db, sandboxId, row.id)));
  return shipments.filter((shipment): shipment is Shipment => Boolean(shipment));
}

export function mapException(row: ExceptionRow): OperationException {
  return {
    id: row.id,
    caseNo: row.case_no,
    shipmentId: row.shipment_id,
    title: row.title,
    description: row.description,
    severity: row.severity,
    status: row.status,
    assignee: row.assignee,
    resolution: row.resolution,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getException(db: D1Database, sandboxId: string, id: string) {
  const row = await db.prepare('SELECT * FROM exceptions WHERE sandbox_id = ? AND id = ?').bind(sandboxId, id).first<ExceptionRow>();
  return row ? mapException(row) : undefined;
}

export async function listExceptions(db: D1Database, sandboxId: string) {
  const rows = await db.prepare('SELECT * FROM exceptions WHERE sandbox_id = ? ORDER BY updated_at DESC').bind(sandboxId).all<ExceptionRow>();
  return rows.results.map(mapException);
}

export async function nextCaseNo(db: D1Database, sandboxId: string) {
  const row = await db.prepare('SELECT COUNT(*) AS total FROM exceptions WHERE sandbox_id = ?').bind(sandboxId).first<{ total: number }>();
  return `EX-${String((row?.total ?? 0) + 1).padStart(4, '0')}`;
}

export async function requireShipment(db: D1Database, sandboxId: string, id: string) {
  const shipment = await getShipment(db, sandboxId, id);
  if (!shipment) throw new HttpError(404, '找不到訂單');
  return shipment;
}
