export type ShipmentStatus = 'awaiting_stock' | 'ready' | 'picking' | 'ready_to_ship' | 'shipping' | 'completed' | 'cancelled';
export type PickingMethod = 'single' | 'batch' | 'zone';
export type LogisticsMethod = 'black-cat' | 'hct' | 'self-pickup';
export type StockMovementType = 'inbound' | 'outbound' | 'count' | 'transfer-in' | 'transfer-out' | 'return' | 'scrap';
export type ExceptionStatus = 'open' | 'in_progress' | 'resolved';
export type ExceptionSeverity = 'low' | 'medium' | 'high';
export type ReturnDisposition = 'restock' | 'quarantine' | 'scrap';
export type UserRole = 'admin' | 'inventory' | 'orders' | 'viewer';

export interface UserSession {
  userId: string;
  email: string;
  displayName: string;
  role: UserRole;
  csrfToken?: string;
  expiresAt: string;
}

export interface AuditLog {
  id: string;
  requestId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  resource: string;
  details: Record<string, unknown>;
  statusCode: number;
  createdAt: string;
}

export interface SystemStatus {
  ok: boolean;
  service: string;
  environment: string;
  version: string;
  database: 'connected';
  serverTime: string;
  sandboxExpiresAt: string;
  auditCount: number;
}

export type WarehouseTaskStatus = 'queued' | 'assigned' | 'in_progress' | 'blocked' | 'completed';
export interface WarehouseLocation { id: string; warehouseId: string; code: string; zone: string; type: string; capacity: number; occupied: number; status: string; }
export interface HandlingUnit { id: string; lpn: string; productId: string; quantity: number; locationId: string; status: string; createdAt: string; }
export interface AutomationEquipment { id: string; code: string; name: string; type: string; status: 'idle' | 'busy' | 'fault'; battery: number; currentTaskId?: string; updatedAt: string; }
export interface WarehouseTask { id: string; taskNo: string; type: string; status: WarehouseTaskStatus; priority: string; sourceLocationId: string; targetLocationId: string; handlingUnitId: string; equipmentId?: string; createdAt: string; updatedAt: string; }
export interface AutomationOverview { locations: WarehouseLocation[]; handlingUnits: HandlingUnit[]; tasks: WarehouseTask[]; equipment: AutomationEquipment[]; }
export interface CreateReceiptInput { warehouseId: string; productId: string; quantity: number; targetLocationId: string; priority: 'normal' | 'high'; }

export interface Contact {
  id: string;
  name: string;
  phone: string;
  postalCode: string;
  address: string;
}

export interface Customer {
  id: string;
  code: string;
  name: string;
  tier: 'A' | 'B' | 'C';
  contacts: Contact[];
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  region: string;
}

export interface InventoryRecord {
  productId: string;
  warehouseId: string;
  locationId: string;
  onHand: number;
  reserved: number;
  reorderPoint: number;
  version: number;
}

export interface InventoryView extends InventoryRecord {
  sku: string;
  productName: string;
  warehouseName: string;
  available: number;
}

export interface StockMovement {
  id: string;
  type: StockMovementType;
  productId: string;
  warehouseId: string;
  locationId: string;
  quantity: number;
  balanceAfter: number;
  referenceNo: string;
  reason: string;
  createdAt: string;
}

export interface InventoryOperationInput {
  type: 'inbound' | 'outbound' | 'count' | 'transfer';
  productId: string;
  warehouseId: string;
  quantity: number;
  reason: string;
  targetWarehouseId?: string;
  expectedVersion?: number;
  targetExpectedVersion?: number;
}

export interface ShipmentItem {
  id: string;
  productId: string;
  quantity: number;
}

export interface ShipmentRecipient {
  name: string;
  phone: string;
  postalCode: string;
  address: string;
}

export interface Shipment {
  id: string;
  orderNo: string;
  customerId: string;
  items: ShipmentItem[];
  warehouseId: string;
  pickingMethod: PickingMethod;
  logisticsMethod: LogisticsMethod;
  recipient: ShipmentRecipient;
  notes: string;
  status: ShipmentStatus;
  createdAt: string;
  updatedAt: string;
  history: Array<{ status: ShipmentStatus; label: string; createdAt: string }>;
  returnedAt?: string;
}

export interface CreateShipmentInput {
  customerId: string;
  contactId: string;
  items: Array<{ productId: string; quantity: number }>;
  warehouseId: string;
  pickingMethod: PickingMethod;
  logisticsMethod: LogisticsMethod;
  recipient: ShipmentRecipient;
  notes: string;
}

export interface DashboardSummary {
  metrics: Array<{
    id: string;
    label: string;
    value: number;
    unit: string;
    delta: number;
    tone: 'accent' | 'blue' | 'green' | 'amber' | 'purple' | 'red';
  }>;
  outboundTrend: Array<{ date: string; outbound: number; inbound: number }>;
  warehouseDistribution: Array<{ name: string; value: number; capacity: number }>;
  logisticsDistribution: Array<{ name: string; value: number; color: string }>;
  regionalDelivery: Array<{ region: string; amount: number }>;
  returnRate: Array<{ month: string; rate: number }>;
  deliveryPerformance: Array<{ method: string; hours: number; target: number }>;
}

export interface InventoryCheckInput {
  warehouseId: string;
  items: Array<{ productId: string; quantity: number }>;
}

export interface InventoryCheckResult {
  valid: boolean;
  rows: Array<{ productId: string; requested: number; available: number; valid: boolean }>;
}

export interface OperationException {
  id: string;
  caseNo: string;
  shipmentId: string;
  title: string;
  description: string;
  severity: ExceptionSeverity;
  status: ExceptionStatus;
  assignee: string;
  resolution: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateExceptionInput {
  shipmentId: string;
  title: string;
  description: string;
  severity: ExceptionSeverity;
}

export interface ReturnInput {
  shipmentId: string;
  dispositions: Array<{ productId: string; disposition: ReturnDisposition }>;
}
