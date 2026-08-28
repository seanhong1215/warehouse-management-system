import { CssBaseline, ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { DemoAuthProvider, useDemoAuth } from './auth/DemoAuthContext';
import { AppShell } from './components/AppShell';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { ShipmentFormPage } from './pages/ShipmentFormPage';
import { theme } from './theme';

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } });

function ProtectedRoutes() {
  const { session } = useDemoAuth();
  if (!session) return <Navigate to="/login" replace />;
  return <AppShell><Routes><Route path="/dashboard" element={<DashboardPage />} /><Route path="/shipments/new" element={<ShipmentFormPage />} /><Route path="/inventory" element={<PlaceholderPage title="庫存管理" />} /><Route path="*" element={<Navigate to="/dashboard" replace />} /></Routes></AppShell>;
}

export default function App() {
  return <QueryClientProvider client={queryClient}><ThemeProvider theme={theme}><CssBaseline /><DemoAuthProvider><HashRouter><Routes><Route path="/login" element={<LoginPage />} /><Route path="/*" element={<ProtectedRoutes />} /></Routes></HashRouter></DemoAuthProvider></ThemeProvider></QueryClientProvider>;
}
