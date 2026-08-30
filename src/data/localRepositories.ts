import { customers, dashboardFixture, inventory, products, warehouses } from './fixtures';
import type { AutomationRepository, CatalogRepository, DashboardRepository, ExceptionRepository, InventoryRepository, ShipmentRepository, SystemRepository } from './repositories';
import type { AutomationOverview, CreateExceptionInput, CreateReceiptInput, CreateShipmentInput, DashboardSummary, InventoryCheckInput, InventoryOperationInput, InventoryRecord, OperationException, ReturnInput, Shipment, ShipmentStatus, StockMovement, SystemStatus } from '../domain/types';

export const STORAGE_KEYS = { session: 'flowops.demo.session', draft: 'flowops.shipment.draft.v1', shipments: 'flowops.shipments.v1', operations: 'flowops.operations.v2' } as const;

interface OperationalState {
  schemaVersion: 2;
  inventory: InventoryRecord[];
  shipments: Shipment[];
  movements: StockMovement[];
  exceptions: OperationException[];
  automation: AutomationOverview;
}

const timestamp = () => new Date().toISOString();
const delay = async <T,>(value: T, milliseconds = 80): Promise<T> => new Promise((resolve) => window.setTimeout(() => resolve(structuredClone(value)), milliseconds));
const initialAutomation = (): AutomationOverview => ({
  locations: warehouses.flatMap((warehouse) => [
    { id: `loc:${warehouse.id}:dock`, warehouseId: warehouse.id, code: `${warehouse.code}-DOCK-IN`, zone: '收貨月台', type: 'dock', capacity: 9999, occupied: 0, status: 'available' },
    { id: `loc:${warehouse.id}:a-01`, warehouseId: warehouse.id, code: `${warehouse.code}-A-01`, zone: 'A 區', type: 'rack', capacity: 120, occupied: 0, status: 'available' },
    { id: `loc:${warehouse.id}:a-02`, warehouseId: warehouse.id, code: `${warehouse.code}-A-02`, zone: 'A 區', type: 'rack', capacity: 120, occupied: 0, status: 'available' },
  ]),
  handlingUnits: [], tasks: [],
  equipment: [
    { id: 'eq:agv-01', code: 'AGV-01', name: '自動搬運車 01', type: 'agv', status: 'idle', battery: 92, updatedAt: timestamp() },
    { id: 'eq:agv-02', code: 'AGV-02', name: '自動搬運車 02', type: 'agv', status: 'idle', battery: 78, updatedAt: timestamp() },
  ],
});
const initialState = (): OperationalState => ({ schemaVersion: 2, inventory: structuredClone(inventory), shipments: [], movements: [], exceptions: [], automation: initialAutomation() });

function writeState(state: OperationalState) { localStorage.setItem(STORAGE_KEYS.operations, JSON.stringify(state)); }

function migrateLegacy(state: OperationalState) {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.shipments);
    if (!raw) return state;
    const legacy = JSON.parse(raw) as Array<Partial<Shipment> & Pick<Shipment, 'id' | 'orderNo' | 'items' | 'warehouseId' | 'createdAt'>>;
    for (const old of legacy) {
      const statusMap: Record<string, ShipmentStatus> = { draft: 'ready', ready: 'ready', picking: 'picking', shipping: 'shipping', exception: 'awaiting_stock' };
      const status = statusMap[String(old.status)] ?? 'ready';
      const migrated = { ...old, status, updatedAt: old.updatedAt ?? old.createdAt, history: old.history ?? [{ status, label: '由第一版資料遷移', createdAt: old.createdAt }] } as Shipment;
      state.shipments.push(migrated);
      for (const item of migrated.items) {
        const record = state.inventory.find((row) => row.productId === item.productId && row.warehouseId === migrated.warehouseId);
        if (!record) continue;
        if (['shipping', 'completed'].includes(status)) record.onHand = Math.max(0, record.onHand - item.quantity);
        else if (status !== 'awaiting_stock' && status !== 'cancelled' && record.onHand - record.reserved >= item.quantity) record.reserved += item.quantity;
      }
    }
  } catch { localStorage.removeItem(STORAGE_KEYS.shipments); }
  return state;
}

function readState(): OperationalState {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.operations);
    if (raw) {
      const parsed = JSON.parse(raw) as OperationalState;
      if (parsed.schemaVersion === 2 && Array.isArray(parsed.inventory)) {
        parsed.automation ??= initialAutomation();
        return parsed;
      }
    }
  } catch { localStorage.removeItem(STORAGE_KEYS.operations); }
  const state = migrateLegacy(initialState());
  writeState(state);
  return state;
}

const available = (record: InventoryRecord) => Math.max(0, record.onHand - record.reserved);
const productName = (id: string) => products.find((item) => item.id === id)?.name ?? id;

function addMovement(state: OperationalState, input: Omit<StockMovement, 'id' | 'createdAt'>) {
  state.movements.unshift({ ...input, id: crypto.randomUUID(), createdAt: timestamp() });
}

function addException(state: OperationalState, input: CreateExceptionInput) {
  const now = timestamp();
  const item: OperationException = { ...input, id: crypto.randomUUID(), caseNo: `EX-${String(state.exceptions.length + 1).padStart(4, '0')}`, status: 'open', assignee: '', resolution: '', createdAt: now, updatedAt: now };
  state.exceptions.unshift(item);
  return item;
}

function canAllocate(state: OperationalState, shipment: Shipment) {
  return shipment.items.every((item) => {
    const record = state.inventory.find((row) => row.productId === item.productId && row.warehouseId === shipment.warehouseId);
    return !!record && available(record) >= item.quantity;
  });
}

function reserve(state: OperationalState, shipment: Shipment) {
  for (const item of shipment.items) {
    const record = state.inventory.find((row) => row.productId === item.productId && row.warehouseId === shipment.warehouseId);
    if (record) record.reserved += item.quantity;
  }
}

function reallocateWaiting(state: OperationalState) {
  const waiting = state.shipments.filter((shipment) => shipment.status === 'awaiting_stock').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const shipment of waiting) {
    if (!canAllocate(state, shipment)) continue;
    reserve(state, shipment);
    shipment.status = 'ready';
    shipment.updatedAt = timestamp();
    shipment.history.push({ status: 'ready', label: '補貨完成，系統已配置庫存', createdAt: shipment.updatedAt });
    for (const issue of state.exceptions.filter((item) => item.shipmentId === shipment.id && item.status !== 'resolved' && item.title === '訂單庫存不足')) {
      issue.status = 'resolved'; issue.assignee = issue.assignee || '系統'; issue.resolution = '補貨完成並重新配置庫存'; issue.updatedAt = shipment.updatedAt;
    }
  }
}

export class LocalDashboardRepository implements DashboardRepository {
  async getSummary(): Promise<DashboardSummary> {
    const state = readState();
    const summary = structuredClone(dashboardFixture);
    const values: Record<string, number> = {
      outbound: state.shipments.filter((item) => ['shipping', 'completed'].includes(item.status)).reduce((sum, item) => sum + item.items.reduce((total, row) => total + row.quantity, 0), 0),
      inbound: state.movements.filter((item) => item.type === 'inbound').reduce((sum, item) => sum + item.quantity, 0),
      pending: state.shipments.filter((item) => ['awaiting_stock', 'ready', 'picking', 'ready_to_ship'].includes(item.status)).length,
      shortage: state.inventory.filter((item) => available(item) <= item.reorderPoint).length,
      shipping: state.shipments.filter((item) => item.status === 'shipping').length,
      exception: state.exceptions.filter((item) => item.status !== 'resolved').length,
    };
    for (const metric of summary.metrics) if (metric.id in values) metric.value = values[metric.id] ?? metric.value;
    return delay(summary);
  }
}

export class LocalCatalogRepository implements CatalogRepository {
  getCustomers() { return delay(customers); }
  getWarehouses() { return delay(warehouses); }
  searchProducts(keyword = '') {
    const normalized = keyword.trim().toLowerCase();
    return delay(products.filter((product) => !normalized || `${product.sku} ${product.name} ${product.category}`.toLowerCase().includes(normalized)));
  }
  async checkInventory(input: InventoryCheckInput) {
    const state = readState();
    const rows = input.items.map((item) => {
      const record = state.inventory.find((row) => row.productId === item.productId && row.warehouseId === input.warehouseId);
      const quantity = record ? available(record) : 0;
      return { productId: item.productId, requested: item.quantity, available: quantity, valid: item.quantity <= quantity };
    });
    return delay({ valid: rows.every((row) => row.valid), rows });
  }
}

export class LocalInventoryRepository implements InventoryRepository {
  list() {
    const state = readState();
    return delay(state.inventory.map((record) => ({ ...record, sku: products.find((item) => item.id === record.productId)?.sku ?? record.productId, productName: productName(record.productId), warehouseName: warehouses.find((item) => item.id === record.warehouseId)?.name ?? record.warehouseId, available: available(record) })));
  }
  async get(productId: string, warehouseId: string) {
    const rows = await this.list();
    const state = readState();
    return delay({ record: rows.find((row) => row.productId === productId && row.warehouseId === warehouseId), movements: state.movements.filter((row) => row.productId === productId && row.warehouseId === warehouseId) });
  }
  async operate(input: InventoryOperationInput) {
    const state = readState();
    const record = state.inventory.find((row) => row.productId === input.productId && row.warehouseId === input.warehouseId);
    if (!record) throw new Error('找不到庫存資料');
    if (!Number.isInteger(input.quantity) || input.quantity < 0 || (input.type !== 'count' && input.quantity === 0)) throw new Error('數量必須為有效整數');
    if (!input.reason.trim()) throw new Error('請填寫異動原因');
    const referenceNo = `ST-${Date.now()}`;
    if (input.type === 'inbound') {
      record.onHand += input.quantity;
      record.version += 1;
      addMovement(state, { type: 'inbound', productId: record.productId, warehouseId: record.warehouseId, locationId: record.locationId, quantity: input.quantity, balanceAfter: record.onHand, referenceNo, reason: input.reason });
    } else if (input.type === 'outbound') {
      if (input.quantity > available(record)) throw new Error('出庫數量不可超過可用庫存');
      record.onHand -= input.quantity;
      record.version += 1;
      addMovement(state, { type: 'outbound', productId: record.productId, warehouseId: record.warehouseId, locationId: record.locationId, quantity: -input.quantity, balanceAfter: record.onHand, referenceNo, reason: input.reason });
    } else if (input.type === 'count') {
      if (input.quantity < record.reserved) throw new Error('盤點數量不可低於保留量');
      const difference = input.quantity - record.onHand;
      record.onHand = input.quantity;
      record.version += 1;
      addMovement(state, { type: 'count', productId: record.productId, warehouseId: record.warehouseId, locationId: record.locationId, quantity: difference, balanceAfter: record.onHand, referenceNo, reason: input.reason });
    } else {
      if (!input.targetWarehouseId || input.targetWarehouseId === input.warehouseId) throw new Error('請選擇不同的目的倉庫');
      if (input.quantity > available(record)) throw new Error('調撥數量不可超過可用庫存');
      const target = state.inventory.find((row) => row.productId === input.productId && row.warehouseId === input.targetWarehouseId);
      if (!target) throw new Error('找不到目的倉庫庫存');
      record.onHand -= input.quantity; target.onHand += input.quantity; record.version += 1; target.version += 1;
      addMovement(state, { type: 'transfer-out', productId: record.productId, warehouseId: record.warehouseId, locationId: record.locationId, quantity: -input.quantity, balanceAfter: record.onHand, referenceNo, reason: input.reason });
      addMovement(state, { type: 'transfer-in', productId: target.productId, warehouseId: target.warehouseId, locationId: target.locationId, quantity: input.quantity, balanceAfter: target.onHand, referenceNo, reason: input.reason });
    }
    reallocateWaiting(state); writeState(state); return delay(undefined);
  }
}

export class LocalShipmentRepository implements ShipmentRepository {
  list() { return delay(readState().shipments); }
  getById(id: string) { return delay(readState().shipments.find((item) => item.id === id)); }
  async create(input: CreateShipmentInput) {
    const state = readState(); const now = timestamp(); const sequence = String(state.shipments.length + 1).padStart(3, '0');
    const shipment: Shipment = { ...input, id: crypto.randomUUID(), orderNo: `SO-20260828-${sequence}`, items: input.items.map((item) => ({ ...item, id: crypto.randomUUID() })), status: 'awaiting_stock', createdAt: now, updatedAt: now, history: [] };
    if (canAllocate(state, shipment)) { reserve(state, shipment); shipment.status = 'ready'; shipment.history.push({ status: 'ready', label: '訂單建立並完成庫存配置', createdAt: now }); }
    else { shipment.history.push({ status: 'awaiting_stock', label: '庫存不足，等待補貨', createdAt: now }); addException(state, { shipmentId: shipment.id, title: '訂單庫存不足', description: `${shipment.orderNo} 無法完成全部商品配置`, severity: 'high' }); }
    state.shipments.unshift(shipment); writeState(state); return delay(shipment);
  }
  async advance(id: string) {
    const state = readState(); const shipment = state.shipments.find((item) => item.id === id);
    if (!shipment) throw new Error('找不到訂單');
    if (state.exceptions.some((item) => item.shipmentId === id && item.status !== 'resolved')) throw new Error('訂單仍有未結案異常');
    const transitions: Partial<Record<ShipmentStatus, ShipmentStatus>> = { ready: 'picking', picking: 'ready_to_ship', ready_to_ship: 'shipping', shipping: 'completed' };
    const next = transitions[shipment.status];
    if (!next) throw new Error(shipment.status === 'awaiting_stock' ? '訂單尚待補貨' : '目前狀態無法繼續推進');
    if (next === 'shipping') {
      for (const item of shipment.items) {
        const record = state.inventory.find((row) => row.productId === item.productId && row.warehouseId === shipment.warehouseId);
        if (!record || record.reserved < item.quantity) throw new Error('保留庫存資料不一致');
        record.reserved -= item.quantity; record.onHand -= item.quantity;
        addMovement(state, { type: 'outbound', productId: item.productId, warehouseId: shipment.warehouseId, locationId: record.locationId, quantity: -item.quantity, balanceAfter: record.onHand, referenceNo: shipment.orderNo, reason: '訂單出貨' });
      }
    }
    shipment.status = next; shipment.updatedAt = timestamp();
    const labels: Record<ShipmentStatus, string> = { awaiting_stock: '等待補貨', ready: '待揀貨', picking: '開始揀貨', ready_to_ship: '揀貨完成，等待出貨', shipping: '已交付物流配送', completed: '訂單完成', cancelled: '訂單取消' };
    shipment.history.push({ status: next, label: labels[next], createdAt: shipment.updatedAt }); writeState(state); return delay(shipment);
  }
  async cancel(id: string) {
    const state = readState(); const shipment = state.shipments.find((item) => item.id === id);
    if (!shipment) throw new Error('找不到訂單');
    if (['shipping', 'completed', 'cancelled'].includes(shipment.status)) throw new Error('目前狀態無法取消');
    if (shipment.status !== 'awaiting_stock') for (const item of shipment.items) { const record = state.inventory.find((row) => row.productId === item.productId && row.warehouseId === shipment.warehouseId); if (record) record.reserved = Math.max(0, record.reserved - item.quantity); }
    shipment.status = 'cancelled'; shipment.updatedAt = timestamp(); shipment.history.push({ status: 'cancelled', label: '訂單已取消並釋放保留庫存', createdAt: shipment.updatedAt }); writeState(state); return delay(shipment);
  }
  async createReturn(input: ReturnInput) {
    const state = readState(); const shipment = state.shipments.find((item) => item.id === input.shipmentId);
    if (!shipment || shipment.status !== 'completed') throw new Error('僅已完成訂單可辦理退貨');
    if (shipment.returnedAt) throw new Error('此訂單已完成退貨');
    for (const item of shipment.items) {
      const disposition = input.dispositions.find((row) => row.productId === item.productId)?.disposition ?? 'restock';
      const record = state.inventory.find((row) => row.productId === item.productId && row.warehouseId === shipment.warehouseId); if (!record) continue;
      if (disposition === 'restock') record.onHand += item.quantity;
      addMovement(state, { type: disposition === 'scrap' ? 'scrap' : 'return', productId: item.productId, warehouseId: shipment.warehouseId, locationId: disposition === 'quarantine' ? `${shipment.warehouseId}-QUARANTINE` : record.locationId, quantity: disposition === 'restock' ? item.quantity : 0, balanceAfter: record.onHand, referenceNo: `RT-${shipment.orderNo}`, reason: disposition === 'restock' ? '退貨良品回庫' : disposition === 'quarantine' ? '退貨瑕疵隔離' : '退貨報廢' });
      if (disposition === 'quarantine') addException(state, { shipmentId: shipment.id, title: '退貨瑕疵待處理', description: `${productName(item.productId)} 已移至異常隔離區`, severity: 'medium' });
    }
    shipment.returnedAt = timestamp(); shipment.updatedAt = shipment.returnedAt; shipment.history.push({ status: 'completed', label: '退貨驗收完成', createdAt: shipment.returnedAt }); writeState(state); return delay(shipment);
  }
  async resetDemo() { localStorage.removeItem(STORAGE_KEYS.operations); localStorage.removeItem(STORAGE_KEYS.shipments); localStorage.removeItem(STORAGE_KEYS.draft); await delay(undefined); }
}

export class LocalExceptionRepository implements ExceptionRepository {
  list() { return delay(readState().exceptions); }
  getById(id: string) { return delay(readState().exceptions.find((item) => item.id === id)); }
  async create(input: CreateExceptionInput) { const state = readState(); const item = addException(state, input); writeState(state); return delay(item); }
  async update(id: string, input: { assignee?: string; status?: OperationException['status']; resolution?: string }) {
    const state = readState(); const item = state.exceptions.find((row) => row.id === id); if (!item) throw new Error('找不到異常案件');
    const assignee = input.assignee ?? item.assignee;
    if (input.status && input.status !== 'open' && !assignee.trim()) throw new Error('開始處理前必須指定負責人');
    if (input.status === 'resolved' && !(input.resolution ?? item.resolution).trim()) throw new Error('結案前必須填寫處理結果');
    Object.assign(item, input, { assignee, updatedAt: timestamp() }); writeState(state); return delay(item);
  }
}

export class LocalSystemRepository implements SystemRepository {
  getStatus() {
    const status: SystemStatus = { ok: true, service: 'flowops-local', environment: 'local', version: 'browser', database: 'connected', serverTime: timestamp(), sandboxExpiresAt: '', auditCount: 0 };
    return delay(status);
  }
  getAuditLogs() { return delay([]); }
}

export class LocalAutomationRepository implements AutomationRepository {
  getOverview() { return delay(readState().automation); }
  async createReceipt(input: CreateReceiptInput) {
    const state = readState();
    const target = state.automation.locations.find((item) => item.id === input.targetLocationId && item.warehouseId === input.warehouseId && item.type === 'rack');
    const source = state.automation.locations.find((item) => item.warehouseId === input.warehouseId && item.type === 'dock');
    if (!target || !source) throw new Error('目標儲位與倉庫不符');
    if (!Number.isInteger(input.quantity) || input.quantity < 1) throw new Error('收貨數量必須為正整數');
    if (target.occupied + input.quantity > target.capacity) throw new Error('目標儲位容量不足');
    const now = timestamp(); const sequence = String(state.automation.tasks.length + 1).padStart(4, '0'); const date = now.slice(0, 10).replaceAll('-', '');
    const handlingUnitId = crypto.randomUUID();
    state.automation.handlingUnits.unshift({ id: handlingUnitId, lpn: `LPN-${date}-${sequence}`, productId: input.productId, quantity: input.quantity, locationId: source.id, status: 'received', createdAt: now });
    state.automation.tasks.unshift({ id: crypto.randomUUID(), taskNo: `PUT-${date}-${sequence}`, type: 'putaway', status: 'queued', priority: input.priority, sourceLocationId: source.id, targetLocationId: target.id, handlingUnitId, createdAt: now, updatedAt: now });
    writeState(state); return delay(state.automation);
  }
  async advanceTask(id: string) {
    const state = readState(); const task = state.automation.tasks.find((item) => item.id === id); const now = timestamp();
    if (!task) throw new Error('倉儲任務不存在');
    if (task.status === 'queued') {
      const equipment = state.automation.equipment.filter((item) => item.status === 'idle').sort((a, b) => b.battery - a.battery)[0];
      if (!equipment) throw new Error('目前沒有可用的 AGV');
      task.status = 'assigned'; task.equipmentId = equipment.id; task.updatedAt = now; equipment.status = 'busy'; equipment.currentTaskId = task.id; equipment.updatedAt = now;
    } else if (task.status === 'assigned') { task.status = 'in_progress'; task.updatedAt = now; }
    else if (task.status === 'in_progress') {
      const handlingUnit = state.automation.handlingUnits.find((item) => item.id === task.handlingUnitId);
      const target = state.automation.locations.find((item) => item.id === task.targetLocationId);
      const equipment = state.automation.equipment.find((item) => item.id === task.equipmentId);
      if (!handlingUnit || !target || !equipment) throw new Error('任務關聯資料不完整');
      if (target.occupied + handlingUnit.quantity > target.capacity) throw new Error('目標儲位容量不足');
      const record = state.inventory.find((item) => item.warehouseId === target.warehouseId && item.productId === handlingUnit.productId);
      if (!record) throw new Error('庫存資料不存在');
      handlingUnit.locationId = target.id; handlingUnit.status = 'stored'; target.occupied += handlingUnit.quantity;
      record.onHand += handlingUnit.quantity; record.version += 1;
      addMovement(state, { type: 'inbound', productId: record.productId, warehouseId: record.warehouseId, locationId: target.code, quantity: handlingUnit.quantity, balanceAfter: record.onHand, referenceNo: task.taskNo, reason: '自動上架完成' });
      task.status = 'completed'; task.updatedAt = now; equipment.status = 'idle'; delete equipment.currentTaskId; equipment.battery = Math.max(0, equipment.battery - 5); equipment.updatedAt = now;
      reallocateWaiting(state);
    } else throw new Error(task.status === 'blocked' ? '請先復原故障設備' : '任務已完成');
    writeState(state); return delay(state.automation);
  }
  async failTask(id: string) {
    const state = readState(); const task = state.automation.tasks.find((item) => item.id === id);
    const equipment = state.automation.equipment.find((item) => item.id === task?.equipmentId);
    if (!task || !equipment || !['assigned', 'in_progress'].includes(task.status)) throw new Error('此任務目前無法模擬設備故障');
    const now = timestamp(); task.status = 'blocked'; task.updatedAt = now; equipment.status = 'fault'; equipment.updatedAt = now;
    writeState(state); return delay(state.automation);
  }
  async recoverEquipment(id: string) {
    const state = readState(); const equipment = state.automation.equipment.find((item) => item.id === id);
    if (!equipment || equipment.status !== 'fault') throw new Error('設備目前不是故障狀態');
    const task = state.automation.tasks.find((item) => item.id === equipment.currentTaskId); const now = timestamp();
    equipment.status = 'idle'; equipment.updatedAt = now; delete equipment.currentTaskId;
    if (task?.status === 'blocked') { task.status = 'queued'; delete task.equipmentId; task.updatedAt = now; }
    writeState(state); return delay(state.automation);
  }
}

export const repositories = { dashboard: new LocalDashboardRepository(), catalog: new LocalCatalogRepository(), inventory: new LocalInventoryRepository(), shipments: new LocalShipmentRepository(), exceptions: new LocalExceptionRepository(), system: new LocalSystemRepository(), automation: new LocalAutomationRepository() };
