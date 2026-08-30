import { lazy, Suspense } from 'react';
import { Box, CircularProgress, CssBaseline, ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { DemoAuthProvider, useDemoAuth } from './auth/DemoAuthContext';
import { AppShell } from './components/AppShell';
import { LoginPage } from './pages/LoginPage';
import { theme } from './theme';

const DashboardPage = lazy(() => import('./pages/DashboardPage').then((module) => ({ default: module.DashboardPage })));
const ShipmentFormPage = lazy(() => import('./pages/ShipmentFormPage').then((module) => ({ default: module.ShipmentFormPage })));
const InventoryPage = lazy(() => import('./pages/InventoryPage').then((module) => ({ default: module.InventoryPage })));
const InventoryDetailPage = lazy(() => import('./pages/InventoryDetailPage').then((module) => ({ default: module.InventoryDetailPage })));
const OrdersPage = lazy(() => import('./pages/OrdersPage').then((module) => ({ default: module.OrdersPage })));
const OrderDetailPage = lazy(() => import('./pages/OrderDetailPage').then((module) => ({ default: module.OrderDetailPage })));
const ExceptionsPage = lazy(() => import('./pages/ExceptionsPage').then((module) => ({ default: module.ExceptionsPage })));
const ExceptionDetailPage = lazy(() => import('./pages/ExceptionDetailPage').then((module) => ({ default: module.ExceptionDetailPage })));
const SystemPage = lazy(() => import('./pages/SystemPage').then((module) => ({ default: module.SystemPage })));
const AutomationPage = lazy(() => import('./pages/AutomationPage').then((module) => ({ default: module.AutomationPage })));

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } });

function ProtectedRoutes() {
  const { session, initializing, can } = useDemoAuth();
  if (initializing) return <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}><CircularProgress /></Box>;
  if (!session) return <Navigate to="/login" replace />;
  return <AppShell><Suspense fallback={<Box sx={{ minHeight: '60vh', display: 'grid', placeItems: 'center' }}><CircularProgress /></Box>}><Routes><Route path="/dashboard" element={<DashboardPage />} /><Route path="/shipments/new" element={can('orders') ? <ShipmentFormPage /> : <Navigate to="/dashboard" replace />} /><Route path="/inventory" element={<InventoryPage />} /><Route path="/inventory/:warehouseId/:productId" element={<InventoryDetailPage />} /><Route path="/automation" element={<AutomationPage />} /><Route path="/orders" element={<OrdersPage />} /><Route path="/orders/:orderId" element={<OrderDetailPage />} /><Route path="/exceptions" element={<ExceptionsPage />} /><Route path="/exceptions/:exceptionId" element={<ExceptionDetailPage />} /><Route path="/system" element={<SystemPage />} /><Route path="*" element={<Navigate to="/dashboard" replace />} /></Routes></Suspense></AppShell>;
}

export default function App() {
  return <QueryClientProvider client={queryClient}><ThemeProvider theme={theme}><CssBaseline /><DemoAuthProvider><HashRouter><Routes><Route path="/login" element={<LoginPage />} /><Route path="/*" element={<ProtectedRoutes />} /></Routes></HashRouter></DemoAuthProvider></ThemeProvider></QueryClientProvider>;
}
