import { customers, dashboardFixture, inventory, products, warehouses } from './fixtures';
import type { CatalogRepository, DashboardRepository, ShipmentRepository } from './repositories';
import type { CreateShipmentInput, DashboardSummary, InventoryCheckInput, Shipment } from '../domain/types';

export const STORAGE_KEYS = {
  session: 'flowops.demo.session',
  draft: 'flowops.shipment.draft.v1',
  shipments: 'flowops.shipments.v1',
} as const;

const delay = async <T,>(value: T, milliseconds = 260): Promise<T> =>
  new Promise((resolve) => window.setTimeout(() => resolve(structuredClone(value)), milliseconds));

const readShipments = (): Shipment[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.shipments);
    return raw ? (JSON.parse(raw) as Shipment[]) : [];
  } catch {
    localStorage.removeItem(STORAGE_KEYS.shipments);
    return [];
  }
};

export class LocalDashboardRepository implements DashboardRepository {
  async getSummary(): Promise<DashboardSummary> {
    const shipmentCount = readShipments().length;
    const summary = structuredClone(dashboardFixture);
    const outbound = summary.metrics.find((metric) => metric.id === 'outbound');
    const pending = summary.metrics.find((metric) => metric.id === 'pending');
    if (outbound) outbound.value += shipmentCount;
    if (pending) pending.value = Math.max(0, pending.value - shipmentCount);
    return delay(summary);
  }
}

export class LocalCatalogRepository implements CatalogRepository {
  getCustomers() { return delay(customers); }
  getWarehouses() { return delay(warehouses); }
  searchProducts(keyword = '') {
    const normalized = keyword.trim().toLowerCase();
    return delay(products.filter((product) => !normalized || `${product.sku} ${product.name} ${product.category}`.toLowerCase().includes(normalized)), 180);
  }
  async checkInventory(input: InventoryCheckInput) {
    const shipments = readShipments().filter((shipment) => shipment.warehouseId === input.warehouseId);
    const rows = input.items.map((item) => {
      const base = inventory.find((record) => record.productId === item.productId && record.warehouseId === input.warehouseId)?.available ?? 0;
      const reserved = shipments.flatMap((shipment) => shipment.items).filter((entry) => entry.productId === item.productId).reduce((sum, entry) => sum + entry.quantity, 0);
      const available = Math.max(0, base - reserved);
      return { productId: item.productId, requested: item.quantity, available, valid: item.quantity <= available };
    });
    return delay({ valid: rows.every((row) => row.valid), rows }, 320);
  }
}

export class LocalShipmentRepository implements ShipmentRepository {
  list() { return delay(readShipments()); }
  async create(input: CreateShipmentInput) {
    const existing = readShipments();
    const sequence = String(existing.length + 1).padStart(3, '0');
    const shipment: Shipment = {
      ...input,
      id: crypto.randomUUID(),
      orderNo: `SO-20260828-${sequence}`,
      items: input.items.map((item) => ({ ...item, id: crypto.randomUUID() })),
      status: 'ready',
      createdAt: new Date('2026-08-28T10:00:00+08:00').toISOString(),
    };
    localStorage.setItem(STORAGE_KEYS.shipments, JSON.stringify([shipment, ...existing]));
    return delay(shipment, 520);
  }
  async resetDemo() {
    localStorage.removeItem(STORAGE_KEYS.shipments);
    localStorage.removeItem(STORAGE_KEYS.draft);
    await delay(undefined, 220);
  }
}

export const repositories = {
  dashboard: new LocalDashboardRepository(),
  catalog: new LocalCatalogRepository(),
  shipments: new LocalShipmentRepository(),
};
