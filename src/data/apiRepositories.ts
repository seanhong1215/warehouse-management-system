import type {
  CreateExceptionInput,
  CreateShipmentInput,
  DashboardSummary,
  InventoryCheckInput,
  InventoryCheckResult,
  InventoryOperationInput,
  InventoryView,
  OperationException,
  Product,
  ReturnInput,
  Shipment,
  StockMovement,
  Warehouse,
  Customer,
  AuditLog,
  SystemStatus,
  AutomationOverview,
  CreateReceiptInput,
} from '../domain/types';
import type { AutomationRepository, CatalogRepository, DashboardRepository, ExceptionRepository, InventoryRepository, ShipmentRepository, SystemRepository } from './repositories';
import { mutationSecurityHeaders } from '../auth/sessionClient';

interface ApiErrorBody { error?: string }

function idempotencyKey() {
  return crypto.randomUUID().replaceAll('-', '');
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set('accept', 'application/json');
  if (init?.body) headers.set('content-type', 'application/json');
  if (init?.method && ['POST', 'PATCH'].includes(init.method)) headers.set('idempotency-key', idempotencyKey());
  if (init?.method && ['POST', 'PATCH', 'DELETE'].includes(init.method)) {
    for (const [name, value] of Object.entries(mutationSecurityHeaders())) headers.set(name, value);
  }
  const response = await fetch(path, { ...init, headers, credentials: 'same-origin' });
  if (!response.ok) {
    let message = `API 要求失敗（${response.status}）`;
    try {
      const body = await response.json() as ApiErrorBody;
      if (body.error) message = `${body.error}${response.headers.get('x-request-id') ? `（Request ID: ${response.headers.get('x-request-id')}）` : ''}`;
    } catch { /* 使用預設錯誤訊息 */ }
    throw new Error(message);
  }
  return response.json() as Promise<T>;
}

function post<T>(path: string, body?: unknown) {
  return request<T>(path, { method: 'POST', ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}

export class ApiDashboardRepository implements DashboardRepository {
  getSummary() { return request<DashboardSummary>('/api/dashboard'); }
}

export class ApiCatalogRepository implements CatalogRepository {
  getCustomers() { return request<Customer[]>('/api/catalog/customers'); }
  getWarehouses() { return request<Warehouse[]>('/api/catalog/warehouses'); }
  searchProducts(keyword = '') { return request<Product[]>(`/api/catalog/products?keyword=${encodeURIComponent(keyword)}`); }
  checkInventory(input: InventoryCheckInput) { return post<InventoryCheckResult>('/api/catalog/check-inventory', input); }
}

export class ApiInventoryRepository implements InventoryRepository {
  list() { return request<InventoryView[]>('/api/inventory'); }
  get(productId: string, warehouseId: string) {
    return request<{ record?: InventoryView; movements: StockMovement[] }>(`/api/inventory/${encodeURIComponent(warehouseId)}/${encodeURIComponent(productId)}`);
  }
  async operate(input: InventoryOperationInput) { await post<{ ok: true }>('/api/inventory/operations', input); }
}

export class ApiShipmentRepository implements ShipmentRepository {
  list() { return request<Shipment[]>('/api/orders'); }
  async getById(id: string) {
    try { return await request<Shipment>(`/api/orders/${encodeURIComponent(id)}`); }
    catch (error) { if (error instanceof Error && error.message === '找不到訂單') return undefined; throw error; }
  }
  create(input: CreateShipmentInput) { return post<Shipment>('/api/orders', input); }
  advance(id: string) { return post<Shipment>(`/api/orders/${encodeURIComponent(id)}/advance`); }
  cancel(id: string) { return post<Shipment>(`/api/orders/${encodeURIComponent(id)}/cancel`); }
  createReturn(input: ReturnInput) { return post<Shipment>(`/api/orders/${encodeURIComponent(input.shipmentId)}/return`, input); }
  async resetDemo() {
    await post<{ ok: true }>('/api/reset');
    localStorage.removeItem('flowops.shipment.draft.v1');
  }
}

export class ApiExceptionRepository implements ExceptionRepository {
  list() { return request<OperationException[]>('/api/exceptions'); }
  async getById(id: string) {
    try { return await request<OperationException>(`/api/exceptions/${encodeURIComponent(id)}`); }
    catch (error) { if (error instanceof Error && error.message === '找不到異常案件') return undefined; throw error; }
  }
  create(input: CreateExceptionInput) { return post<OperationException>('/api/exceptions', input); }
  update(id: string, input: { assignee?: string; status?: OperationException['status']; resolution?: string }) {
    return request<OperationException>(`/api/exceptions/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(input) });
  }
}

export class ApiSystemRepository implements SystemRepository {
  getStatus() { return request<SystemStatus>('/api/system/status'); }
  getAuditLogs(limit = 50) { return request<AuditLog[]>(`/api/audit?limit=${limit}`); }
}

export class ApiAutomationRepository implements AutomationRepository {
  getOverview() { return request<AutomationOverview>('/api/automation/overview'); }
  createReceipt(input: CreateReceiptInput) { return post<AutomationOverview>('/api/automation/receipts', input); }
  advanceTask(id: string) { return post<AutomationOverview>(`/api/automation/tasks/${encodeURIComponent(id)}/advance`); }
  failTask(id: string) { return post<AutomationOverview>(`/api/automation/tasks/${encodeURIComponent(id)}/fail`); }
  recoverEquipment(id: string) { return post<AutomationOverview>(`/api/automation/equipment/${encodeURIComponent(id)}/recover`); }
}

export const apiRepositories = {
  dashboard: new ApiDashboardRepository(),
  catalog: new ApiCatalogRepository(),
  inventory: new ApiInventoryRepository(),
  shipments: new ApiShipmentRepository(),
  exceptions: new ApiExceptionRepository(),
  system: new ApiSystemRepository(),
  automation: new ApiAutomationRepository(),
};
