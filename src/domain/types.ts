export type ShipmentStatus = 'draft' | 'ready' | 'picking' | 'shipping' | 'exception';
export type PickingMethod = 'single' | 'batch' | 'zone';
export type LogisticsMethod = 'black-cat' | 'hct' | 'self-pickup';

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
  available: number;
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

