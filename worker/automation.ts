import type {
  AutomationEquipment,
  AutomationOverview,
  CreateReceiptInput,
  HandlingUnit,
  WarehouseLocation,
  WarehouseTask,
} from '../src/domain/types';
import { products, warehouses } from '../src/data/fixtures';
import { HttpError, requiredInteger, requiredText } from './http';
import type { RequestContext } from './types';

interface LocationRow {
  id: string; warehouse_id: string; code: string; zone: string; location_type: string;
  capacity: number; occupied: number; status: string;
}
interface HandlingUnitRow {
  id: string; lpn: string; product_id: string; quantity: number; location_id: string; status: string; created_at: string;
}
interface EquipmentRow {
  id: string; code: string; name: string; equipment_type: string; status: AutomationEquipment['status'];
  battery: number; current_task_id: string | null; updated_at: string;
}
interface TaskRow {
  id: string; task_no: string; task_type: string; status: WarehouseTask['status']; priority: string;
  source_location_id: string; target_location_id: string; handling_unit_id: string;
  equipment_id: string | null; created_at: string; updated_at: string;
}

const mapLocation = (row: LocationRow): WarehouseLocation => ({
  id: row.id, warehouseId: row.warehouse_id, code: row.code, zone: row.zone, type: row.location_type,
  capacity: row.capacity, occupied: row.occupied, status: row.status,
});
const mapHandlingUnit = (row: HandlingUnitRow): HandlingUnit => ({
  id: row.id, lpn: row.lpn, productId: row.product_id, quantity: row.quantity,
  locationId: row.location_id, status: row.status, createdAt: row.created_at,
});
const mapEquipment = (row: EquipmentRow): AutomationEquipment => ({
  id: row.id, code: row.code, name: row.name, type: row.equipment_type, status: row.status,
  battery: row.battery, ...(row.current_task_id ? { currentTaskId: row.current_task_id } : {}), updatedAt: row.updated_at,
});
const mapTask = (row: TaskRow): WarehouseTask => ({
  id: row.id, taskNo: row.task_no, type: row.task_type, status: row.status, priority: row.priority,
  sourceLocationId: row.source_location_id, targetLocationId: row.target_location_id,
  handlingUnitId: row.handling_unit_id, ...(row.equipment_id ? { equipmentId: row.equipment_id } : {}),
  createdAt: row.created_at, updatedAt: row.updated_at,
});

export async function getAutomationOverview(context: RequestContext): Promise<AutomationOverview> {
  const [locations, handlingUnits, tasks, equipment] = await Promise.all([
    context.env.DB.prepare('SELECT * FROM warehouse_locations WHERE sandbox_id = ? ORDER BY warehouse_id, code').bind(context.sandboxId).all<LocationRow>(),
    context.env.DB.prepare('SELECT * FROM handling_units WHERE sandbox_id = ? ORDER BY created_at DESC').bind(context.sandboxId).all<HandlingUnitRow>(),
    context.env.DB.prepare("SELECT * FROM warehouse_tasks WHERE sandbox_id = ? ORDER BY CASE priority WHEN 'high' THEN 0 ELSE 1 END, created_at DESC").bind(context.sandboxId).all<TaskRow>(),
    context.env.DB.prepare('SELECT * FROM automation_equipment WHERE sandbox_id = ? ORDER BY code').bind(context.sandboxId).all<EquipmentRow>(),
  ]);
  return {
    locations: locations.results.map(mapLocation), handlingUnits: handlingUnits.results.map(mapHandlingUnit),
    tasks: tasks.results.map(mapTask), equipment: equipment.results.map(mapEquipment),
  };
}

export async function createReceipt(context: RequestContext, input: CreateReceiptInput) {
  const warehouseId = requiredText(input.warehouseId, '請選擇倉庫');
  const productId = requiredText(input.productId, '請選擇商品');
  const targetLocationId = requiredText(input.targetLocationId, '請選擇上架儲位');
  const quantity = requiredInteger(input.quantity, '收貨數量必須為正整數', 1);
  if (!warehouses.some((item) => item.id === warehouseId)) throw new HttpError(400, '倉庫不存在');
  if (!products.some((item) => item.id === productId)) throw new HttpError(400, '商品不存在');
  if (!['normal', 'high'].includes(input.priority)) throw new HttpError(400, '任務優先級無效');
  const [target, source] = await Promise.all([
    context.env.DB.prepare('SELECT * FROM warehouse_locations WHERE sandbox_id = ? AND id = ?').bind(context.sandboxId, targetLocationId).first<LocationRow>(),
    context.env.DB.prepare("SELECT * FROM warehouse_locations WHERE sandbox_id = ? AND warehouse_id = ? AND location_type = 'dock' LIMIT 1").bind(context.sandboxId, warehouseId).first<LocationRow>(),
  ]);
  if (!target || target.warehouse_id !== warehouseId || target.location_type !== 'rack') throw new HttpError(400, '目標儲位與倉庫不符');
  if (target.status !== 'available' || target.occupied + quantity > target.capacity) throw new HttpError(409, '目標儲位容量不足');
  if (!source) throw new HttpError(409, '倉庫未設定收貨月台');

  const now = new Date().toISOString();
  const count = await context.env.DB.prepare('SELECT COUNT(*) AS total FROM warehouse_tasks WHERE sandbox_id = ?').bind(context.sandboxId).first<{ total: number }>();
  const sequence = String((count?.total ?? 0) + 1).padStart(4, '0');
  const date = now.slice(0, 10).replaceAll('-', '');
  const handlingUnitId = crypto.randomUUID();
  const taskId = crypto.randomUUID();
  const lpn = `LPN-${date}-${sequence}`;
  const taskNo = `PUT-${date}-${sequence}`;
  await context.env.DB.batch([
    context.env.DB.prepare(`INSERT INTO handling_units
      (id, sandbox_id, lpn, product_id, quantity, location_id, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 'received', ?)`)
      .bind(handlingUnitId, context.sandboxId, lpn, productId, quantity, source.id, now),
    context.env.DB.prepare(`INSERT INTO warehouse_tasks
      (id, sandbox_id, task_no, task_type, status, priority, source_location_id, target_location_id, handling_unit_id, equipment_id, created_at, updated_at)
      VALUES (?, ?, ?, 'putaway', 'queued', ?, ?, ?, ?, NULL, ?, ?)`)
      .bind(taskId, context.sandboxId, taskNo, input.priority, source.id, target.id, handlingUnitId, now, now),
    context.env.DB.prepare("INSERT INTO task_events (task_id, status, message, created_at) VALUES (?, 'queued', '收貨驗收完成，等待自動上架', ?)").bind(taskId, now),
  ]);
  return getAutomationOverview(context);
}

async function requireTask(context: RequestContext, id: string) {
  const task = await context.env.DB.prepare('SELECT * FROM warehouse_tasks WHERE sandbox_id = ? AND id = ?').bind(context.sandboxId, id).first<TaskRow>();
  if (!task) throw new HttpError(404, '倉儲任務不存在');
  return task;
}

export async function advanceTask(context: RequestContext, id: string) {
  const task = await requireTask(context, id);
  const now = new Date().toISOString();
  if (task.status === 'queued') {
    const equipment = await context.env.DB.prepare("SELECT * FROM automation_equipment WHERE sandbox_id = ? AND status = 'idle' ORDER BY battery DESC LIMIT 1").bind(context.sandboxId).first<EquipmentRow>();
    if (!equipment) throw new HttpError(409, '目前沒有可用的 AGV');
    await context.env.DB.batch([
      context.env.DB.prepare("UPDATE warehouse_tasks SET status = 'assigned', equipment_id = ?, updated_at = ? WHERE id = ? AND status = 'queued'").bind(equipment.id, now, task.id),
      context.env.DB.prepare("UPDATE automation_equipment SET status = 'busy', current_task_id = ?, updated_at = ? WHERE id = ? AND status = 'idle'").bind(task.id, now, equipment.id),
      context.env.DB.prepare("INSERT INTO task_events (task_id, status, message, created_at) VALUES (?, 'assigned', ?, ?)").bind(task.id, `${equipment.code} 已接受任務`, now),
    ]);
    return getAutomationOverview(context);
  }
  if (task.status === 'assigned') {
    await context.env.DB.batch([
      context.env.DB.prepare("UPDATE warehouse_tasks SET status = 'in_progress', updated_at = ? WHERE id = ? AND status = 'assigned'").bind(now, task.id),
      context.env.DB.prepare("INSERT INTO task_events (task_id, status, message, created_at) VALUES (?, 'in_progress', 'AGV 已取貨並開始搬運', ?)").bind(task.id, now),
    ]);
    return getAutomationOverview(context);
  }
  if (task.status !== 'in_progress') throw new HttpError(409, task.status === 'blocked' ? '請先復原故障設備' : '任務已完成');

  const [handlingUnit, target, inventory] = await Promise.all([
    context.env.DB.prepare('SELECT * FROM handling_units WHERE id = ? AND sandbox_id = ?').bind(task.handling_unit_id, context.sandboxId).first<HandlingUnitRow>(),
    context.env.DB.prepare('SELECT * FROM warehouse_locations WHERE id = ? AND sandbox_id = ?').bind(task.target_location_id, context.sandboxId).first<LocationRow>(),
    context.env.DB.prepare(`SELECT on_hand FROM inventory WHERE sandbox_id = ? AND warehouse_id = (
      SELECT warehouse_id FROM warehouse_locations WHERE id = ?
    ) AND product_id = (SELECT product_id FROM handling_units WHERE id = ?)`)
      .bind(context.sandboxId, task.target_location_id, task.handling_unit_id).first<{ on_hand: number }>(),
  ]);
  if (!handlingUnit || !target || !inventory) throw new HttpError(409, '任務關聯資料不完整');
  if (target.status !== 'available' || target.occupied + handlingUnit.quantity > target.capacity) throw new HttpError(409, '目標儲位容量不足');
  const balanceAfter = inventory.on_hand + handlingUnit.quantity;
  await context.env.DB.batch([
    context.env.DB.prepare("UPDATE handling_units SET location_id = ?, status = 'stored' WHERE id = ?").bind(target.id, handlingUnit.id),
    context.env.DB.prepare('UPDATE warehouse_locations SET occupied = occupied + ? WHERE id = ?').bind(handlingUnit.quantity, target.id),
    context.env.DB.prepare('UPDATE inventory SET on_hand = on_hand + ?, version = version + 1 WHERE sandbox_id = ? AND warehouse_id = ? AND product_id = ?')
      .bind(handlingUnit.quantity, context.sandboxId, target.warehouse_id, handlingUnit.product_id),
    context.env.DB.prepare(`INSERT INTO stock_movements
      (id, sandbox_id, type, product_id, warehouse_id, location_id, quantity, balance_after, reference_no, reason, created_at)
      VALUES (?, ?, 'inbound', ?, ?, ?, ?, ?, ?, '自動上架完成', ?)`)
      .bind(crypto.randomUUID(), context.sandboxId, handlingUnit.product_id, target.warehouse_id, target.code, handlingUnit.quantity, balanceAfter, task.task_no, now),
    context.env.DB.prepare("UPDATE warehouse_tasks SET status = 'completed', updated_at = ? WHERE id = ? AND status = 'in_progress'").bind(now, task.id),
    context.env.DB.prepare("UPDATE automation_equipment SET status = 'idle', current_task_id = NULL, battery = MAX(0, battery - 5), updated_at = ? WHERE id = ?").bind(now, task.equipment_id),
    context.env.DB.prepare("INSERT INTO task_events (task_id, status, message, created_at) VALUES (?, 'completed', '到達目標儲位，庫存已完成入帳', ?)").bind(task.id, now),
  ]);
  return getAutomationOverview(context);
}

export async function failTask(context: RequestContext, id: string) {
  const task = await requireTask(context, id);
  if (!['assigned', 'in_progress'].includes(task.status) || !task.equipment_id) throw new HttpError(409, '此任務目前無法模擬設備故障');
  const now = new Date().toISOString();
  await context.env.DB.batch([
    context.env.DB.prepare("UPDATE warehouse_tasks SET status = 'blocked', updated_at = ? WHERE id = ?").bind(now, task.id),
    context.env.DB.prepare("UPDATE automation_equipment SET status = 'fault', updated_at = ? WHERE id = ?").bind(now, task.equipment_id),
    context.env.DB.prepare("INSERT INTO task_events (task_id, status, message, created_at) VALUES (?, 'blocked', 'AGV 回報故障，任務暫停', ?)").bind(task.id, now),
  ]);
  return getAutomationOverview(context);
}

export async function recoverEquipment(context: RequestContext, id: string) {
  const equipment = await context.env.DB.prepare('SELECT * FROM automation_equipment WHERE sandbox_id = ? AND id = ?').bind(context.sandboxId, id).first<EquipmentRow>();
  if (!equipment) throw new HttpError(404, '設備不存在');
  if (equipment.status !== 'fault') throw new HttpError(409, '設備目前不是故障狀態');
  const now = new Date().toISOString();
  const task = equipment.current_task_id ? await requireTask(context, equipment.current_task_id) : undefined;
  const statements = [
    context.env.DB.prepare("UPDATE automation_equipment SET status = 'idle', current_task_id = NULL, updated_at = ? WHERE id = ?").bind(now, equipment.id),
  ];
  if (task?.status === 'blocked') {
    statements.push(
      context.env.DB.prepare("UPDATE warehouse_tasks SET status = 'queued', equipment_id = NULL, updated_at = ? WHERE id = ?").bind(now, task.id),
      context.env.DB.prepare("INSERT INTO task_events (task_id, status, message, created_at) VALUES (?, 'queued', '設備復原，任務已重新排隊', ?)").bind(task.id, now),
    );
  }
  await context.env.DB.batch(statements);
  return getAutomationOverview(context);
}
