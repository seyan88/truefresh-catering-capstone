import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppShell } from './components/AppShell';
import { LoginPage } from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { OrdersPage } from './pages/OrdersPage';
import { ThermalStudioPage } from './pages/ThermalStudioPage';
import { KitchenPage } from './pages/KitchenPage';
import { FinancePage } from './pages/FinancePage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { StaffPage } from './pages/StaffPage';
import { RouteAutoRestoreGuard } from './components/RouteAutoRestoreGuard';
import { InteractiveGuideTour } from './components/InteractiveGuideTour';
import { SpotlightCoachmarkTour } from './components/SpotlightCoachmarkTour';
import { useUiStore } from './stores/useUiStore';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: 1,
    },
  },
});

function ProtectedShellRoutes() {
  const { authUser, activeRole } = useUiStore();
  const isKitchenLocked = authUser?.role === 'KITCHEN' || (!authUser && activeRole === 'KITCHEN');

  if (isKitchenLocked) {
    return (
      <Routes>
        <Route path="/kitchen" element={<KitchenPage />} />
        <Route path="*" element={<Navigate to="/kitchen" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<OverviewPage />} />
      <Route path="/orders" element={<OrdersPage />} />
      <Route path="/thermal-studio" element={<ThermalStudioPage />} />
      <Route path="/kitchen" element={<KitchenPage />} />
      <Route path="/finance" element={<FinancePage />} />
      <Route path="/analytics" element={<AnalyticsPage />} />
      <Route path="/staff" element={<StaffPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route
            path="/login"
            element={
              <>
                <RouteAutoRestoreGuard />
                <LoginPage />
              </>
            }
          />
          <Route
            path="/*"
            element={
              <AppShell>
                <ProtectedShellRoutes />
              </AppShell>
            }
          />
        </Routes>
        <InteractiveGuideTour />
        <SpotlightCoachmarkTour />
      </BrowserRouter>
    </QueryClientProvider>
  );
}