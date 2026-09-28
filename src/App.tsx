import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { PermissionsProvider, usePermissions } from "@/hooks/usePermissions";
import { findScreen } from "@/lib/permissions";
import AppLayout from "@/components/AppLayout";
import Login from "./pages/Login";
import ResetPassword from "./pages/ResetPassword";

import Invoices from "./pages/Invoices";
import Receiving from "./pages/Receiving";
import StockSummary from "./pages/StockSummary";
import DashboardPage from "./pages/DashboardPage";
import Reports from "./pages/Reports";
import ItemsCatalog from "./pages/ItemsCatalog";
import UsersManagement from "./pages/UsersManagement";
import ReceivingTracker from "./pages/ReceivingTracker";
import ScrapSales from "./pages/ScrapSales";
import ImportExport from "./pages/ImportExport";
import Conferences from "./pages/Conferences";
import StockGeneral from "./pages/stock/StockGeneral";
import StockEntry from "./pages/stock/StockEntry";
import StockExit from "./pages/stock/StockExit";
import StockPackages from "./pages/stock/StockPackages";
import StockMovements from "./pages/stock/StockMovements";
import StockInventory from "./pages/stock/StockInventory";
import StockAdjustments from "./pages/stock/StockAdjustments";
import StockReports from "./pages/stock/StockReports";
import StockSettings from "./pages/stock/StockSettings";
import StockDashboard from "./pages/stock/StockDashboard";
import Suppliers from "./pages/compras/Suppliers";
import PurchaseRequests from "./pages/compras/PurchaseRequests";
import ComprasSettings from "./pages/compras/ComprasSettings";
import Quotations from "./pages/compras/Quotations";
import QuotationMap from "./pages/compras/QuotationMap";


import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

function ProtectedRoute({ children, adminOnly }: { children: React.ReactNode; adminOnly?: boolean }) {
  const { user, loading, isApproved, isAdmin } = useAuth();
  const location = useLocation();
  if (loading) return <div className="min-h-screen flex items-center justify-center bg-background"><div className="text-center space-y-3"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" /><p className="text-muted-foreground">Carregando...</p></div></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (!isApproved && !isAdmin) return <div className="min-h-screen flex items-center justify-center bg-background p-4"><div className="text-center space-y-4 max-w-md"><div className="h-16 w-16 rounded-full bg-status-andamento/20 flex items-center justify-center mx-auto"><span className="text-2xl">⏳</span></div><h2 className="text-xl font-bold text-foreground">Aguardando Aprovação</h2><p className="text-muted-foreground">Sua conta foi criada, mas ainda precisa ser aprovada por um administrador.</p></div></div>;
  if (adminOnly && !isAdmin) return <Navigate to="/notas" replace />;
  return <AppLayout><PermissionGuard path={location.pathname}>{children}</PermissionGuard></AppLayout>;
}

function PermissionGuard({ path, children }: { path: string; children: React.ReactNode }) {
  const { isAdmin } = useAuth();
  const { can, loading } = usePermissions();
  if (isAdmin) return <>{children}</>;
  if (loading) return null;
  const found = findScreen(path);
  if (!found) return <>{children}</>; // unknown route, fall through
  if (!can(found.module.key, found.screen.key, 'view')) {
    return <div className="flex items-center justify-center h-64 text-muted-foreground">Você não tem permissão para acessar esta tela.</div>;
  }
  return <>{children}</>;
}

function AppRoutes() {
  const { user, loading } = useAuth();
  if (loading) return null;
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/notas" replace /> : <Login />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route path="/" element={<Navigate to="/notas" replace />} />
      <Route path="/notas" element={<ProtectedRoute><Invoices /></ProtectedRoute>} />
      <Route path="/recebimentos" element={<ProtectedRoute><Receiving /></ProtectedRoute>} />
      <Route path="/acompanhamento" element={<ProtectedRoute><ReceivingTracker /></ProtectedRoute>} />
      <Route path="/estoque" element={<ProtectedRoute><StockSummary /></ProtectedRoute>} />
      <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
      <Route path="/relatorios" element={<ProtectedRoute><Reports /></ProtectedRoute>} />
      <Route path="/cadastro" element={<ProtectedRoute><ItemsCatalog /></ProtectedRoute>} />
      <Route path="/sucata" element={<ProtectedRoute><ScrapSales /></ProtectedRoute>} />
      <Route path="/conferencia" element={<ProtectedRoute><Conferences /></ProtectedRoute>} />
      <Route path="/importacao" element={<ProtectedRoute><ImportExport /></ProtectedRoute>} />
      <Route path="/usuarios" element={<ProtectedRoute adminOnly><UsersManagement /></ProtectedRoute>} />

      {/* Estoque */}
      <Route path="/estoque-dashboard" element={<ProtectedRoute><StockDashboard /></ProtectedRoute>} />
      <Route path="/estoque-geral" element={<ProtectedRoute><StockGeneral /></ProtectedRoute>} />
      <Route path="/estoque-entrada" element={<ProtectedRoute><StockEntry /></ProtectedRoute>} />
      <Route path="/estoque-saida" element={<ProtectedRoute><StockExit /></ProtectedRoute>} />
      <Route path="/estoque-pacotes" element={<ProtectedRoute><StockPackages /></ProtectedRoute>} />
      <Route path="/estoque-movimentacoes" element={<ProtectedRoute><StockMovements /></ProtectedRoute>} />
      <Route path="/estoque-inventario" element={<ProtectedRoute><StockInventory /></ProtectedRoute>} />
      <Route path="/estoque-ajustes" element={<ProtectedRoute><StockAdjustments /></ProtectedRoute>} />
      <Route path="/estoque-relatorios" element={<ProtectedRoute><StockReports /></ProtectedRoute>} />
      <Route path="/estoque-config" element={<ProtectedRoute><StockSettings /></ProtectedRoute>} />

      {/* Compras */}
      <Route path="/compras/solicitacoes" element={<ProtectedRoute><PurchaseRequests /></ProtectedRoute>} />
      <Route path="/compras/fornecedores" element={<ProtectedRoute><Suppliers /></ProtectedRoute>} />
      <Route path="/compras/cotacoes" element={<ProtectedRoute><Quotations /></ProtectedRoute>} />
      <Route path="/compras/mapa" element={<ProtectedRoute><QuotationMap /></ProtectedRoute>} />
      <Route path="/compras/config" element={<ProtectedRoute><ComprasSettings /></ProtectedRoute>} />




      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <PermissionsProvider>
            <AppRoutes />
          </PermissionsProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
