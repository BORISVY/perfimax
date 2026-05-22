import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import Login from "./pages/Login";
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
import StockOverview from "./pages/stock/StockOverview";
import StockMovements from "./pages/stock/StockMovements";
import StockInventory from "./pages/stock/StockInventory";
import StockLabels from "./pages/stock/StockLabels";
import StockLocations from "./pages/stock/StockLocations";
import StockReports from "./pages/stock/StockReports";
import StockLabelsPrint from "./pages/stock/StockLabelsPrint";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, isApproved, isAdmin } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center bg-background"><div className="text-center space-y-3"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" /><p className="text-muted-foreground">Carregando...</p></div></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (!isApproved && !isAdmin) return <div className="min-h-screen flex items-center justify-center bg-background p-4"><div className="text-center space-y-4 max-w-md"><div className="h-16 w-16 rounded-full bg-status-andamento/20 flex items-center justify-center mx-auto"><span className="text-2xl">⏳</span></div><h2 className="text-xl font-bold text-foreground">Aguardando Aprovação</h2><p className="text-muted-foreground">Sua conta foi criada, mas ainda precisa ser aprovada por um administrador.</p></div></div>;
  return <AppLayout>{children}</AppLayout>;
}

function BarePrint({ children }: { children: React.ReactNode }) {
  const { loading } = useAuth();
  if (loading) return <div className="p-8 text-sm text-muted-foreground">Carregando etiquetas...</div>;
  return <>{children}</>;
}

function AppRoutes() {
  const { user, loading } = useAuth();
  if (loading) return null;
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/notas" replace /> : <Login />} />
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
      <Route path="/usuarios" element={<ProtectedRoute><UsersManagement /></ProtectedRoute>} />

      {/* Estoque */}
      <Route path="/estoque-geral" element={<ProtectedRoute><StockOverview /></ProtectedRoute>} />
      <Route path="/estoque-movimentacoes" element={<ProtectedRoute><StockMovements /></ProtectedRoute>} />
      <Route path="/estoque-inventario" element={<ProtectedRoute><StockInventory /></ProtectedRoute>} />
      <Route path="/estoque-etiquetas" element={<ProtectedRoute><StockLabels /></ProtectedRoute>} />
      <Route path="/estoque-enderecos" element={<ProtectedRoute><StockLocations /></ProtectedRoute>} />
      <Route path="/estoque-relatorios" element={<ProtectedRoute><StockReports /></ProtectedRoute>} />
      <Route path="/estoque-etiquetas/imprimir" element={<BarePrint><StockLabelsPrint /></BarePrint>} />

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
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
