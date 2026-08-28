import type { CreateShipmentInput, Customer, DashboardSummary, InventoryCheckInput, InventoryCheckResult, Product, Shipment, Warehouse } from '../domain/types';

export interface DashboardRepository { getSummary(): Promise<DashboardSummary>; }
export interface CatalogRepository {
  getCustomers(): Promise<Customer[]>;
  searchProducts(keyword?: string): Promise<Product[]>;
  getWarehouses(): Promise<Warehouse[]>;
  checkInventory(input: InventoryCheckInput): Promise<InventoryCheckResult>;
}
export interface ShipmentRepository {
  list(): Promise<Shipment[]>;
  create(input: CreateShipmentInput): Promise<Shipment>;
  resetDemo(): Promise<void>;
}

