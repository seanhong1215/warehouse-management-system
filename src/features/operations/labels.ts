import type { ExceptionSeverity, ExceptionStatus, ShipmentStatus, StockMovementType } from '../../domain/types';

export const shipmentStatusLabels: Record<ShipmentStatus, string> = {
  awaiting_stock: '待補貨', ready: '待揀貨', picking: '揀貨中', ready_to_ship: '待出貨', shipping: '配送中', completed: '已完成', cancelled: '已取消',
};
export const shipmentStatusColors: Record<ShipmentStatus, 'default' | 'warning' | 'info' | 'primary' | 'secondary' | 'success' | 'error'> = {
  awaiting_stock: 'warning', ready: 'info', picking: 'primary', ready_to_ship: 'secondary', shipping: 'primary', completed: 'success', cancelled: 'default',
};
export const exceptionStatusLabels: Record<ExceptionStatus, string> = { open: '待處理', in_progress: '處理中', resolved: '已結案' };
export const exceptionSeverityLabels: Record<ExceptionSeverity, string> = { low: '低', medium: '中', high: '高' };
export const movementLabels: Record<StockMovementType, string> = { inbound: '入庫', outbound: '出庫', count: '盤點', 'transfer-in': '調撥入', 'transfer-out': '調撥出', return: '退貨', scrap: '報廢' };
