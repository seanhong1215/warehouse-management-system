import type { AuditLog, AutomationOverview, CreateExceptionInput, CreateReceiptInput, CreateShipmentInput, Customer, DashboardSummary, InventoryCheckInput, InventoryCheckResult, InventoryOperationInput, InventoryView, OperationException, Product, ReturnInput, Shipment, StockMovement, SystemStatus, Warehouse } from '../domain/types';

export interface DashboardRepository { getSummary(): Promise<DashboardSummary>; }
export interface CatalogRepository {
  getCustomers(): Promise<Customer[]>;
  searchProducts(keyword?: string): Promise<Product[]>;
  getWarehouses(): Promise<Warehouse[]>;
  checkInventory(input: InventoryCheckInput): Promise<InventoryCheckResult>;
}
export interface ShipmentRepository {
  list(): Promise<Shipment[]>;
  getById(id: string): Promise<Shipment | undefined>;
  create(input: CreateShipmentInput): Promise<Shipment>;
  advance(id: string): Promise<Shipment>;
  cancel(id: string): Promise<Shipment>;
  createReturn(input: ReturnInput): Promise<Shipment>;
  resetDemo(): Promise<void>;
}
export interface InventoryRepository {
  list(): Promise<InventoryView[]>;
  get(productId: string, warehouseId: string): Promise<{ record?: InventoryView; movements: StockMovement[] }>;
  operate(input: InventoryOperationInput): Promise<void>;
}
export interface ExceptionRepository {
  list(): Promise<OperationException[]>;
  getById(id: string): Promise<OperationException | undefined>;
  create(input: CreateExceptionInput): Promise<OperationException>;
  update(id: string, input: { assignee?: string; status?: OperationException['status']; resolution?: string }): Promise<OperationException>;
}
export interface SystemRepository {
  getStatus(): Promise<SystemStatus>;
  getAuditLogs(limit?: number): Promise<AuditLog[]>;
}
export interface AutomationRepository {
  getOverview(): Promise<AutomationOverview>;
  createReceipt(input: CreateReceiptInput): Promise<AutomationOverview>;
  advanceTask(id: string): Promise<AutomationOverview>;
  failTask(id: string): Promise<AutomationOverview>;
  recoverEquipment(id: string): Promise<AutomationOverview>;
}
