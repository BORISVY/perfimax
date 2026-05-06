import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import {
  FileText, Package, BarChart3, Download, Settings, LogOut, Menu, X,
  ClipboardList, Users, ChevronLeft, ChevronRight, ListChecks, Recycle, FileSpreadsheet, ClipboardCheck
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const navItems = [
  { path: '/notas', label: 'Notas Fiscais', icon: FileText },
  { path: '/recebimentos', label: 'Recebimentos', icon: ClipboardList },
  { path: '/acompanhamento', label: 'Acompanhamento', icon: ListChecks },
  { path: '/cadastro', label: 'Cadastro de Itens', icon: Settings, adminOnly: true },
  { path: '/estoque', label: 'Resumo de Itens', icon: Package },
  { path: '/sucata', label: 'Venda de Sucata', icon: Recycle },
  { path: '/conferencia', label: 'Gerar Conferência', icon: ClipboardCheck },
  { path: '/dashboard', label: 'Dashboard', icon: BarChart3 },
  { path: '/relatorios', label: 'Relatórios', icon: Download },
  { path: '/importacao', label: 'Importar / Exportar', icon: FileSpreadsheet },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { signOut, profile, isAdmin } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-foreground/20 lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={cn(
        "fixed lg:static z-50 flex flex-col h-full bg-sidebar text-sidebar-foreground transition-all duration-300",
        collapsed ? "w-16" : "w-64",
        mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      )}>
        <div className="flex items-center justify-between p-4 border-b border-sidebar-border">
          {!collapsed && <h1 className="text-lg font-bold text-sidebar-primary">PerfMax</h1>}
          <Button variant="ghost" size="icon" onClick={() => setCollapsed(!collapsed)} className="hidden lg:flex text-sidebar-foreground hover:bg-sidebar-accent">
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setMobileOpen(false)} className="lg:hidden text-sidebar-foreground">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            if ((item as any).adminOnly && !isAdmin) return null;
            const isActive = location.pathname === item.path;
            return (
              <Link key={item.path} to={item.path} onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors",
                  isActive ? "bg-sidebar-primary text-sidebar-primary-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent"
                )}>
                <item.icon className="h-5 w-5 shrink-0" />
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}

          {isAdmin && (
            <Link to="/usuarios" onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors",
                location.pathname === '/usuarios' ? "bg-sidebar-primary text-sidebar-primary-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent"
              )}>
              <Users className="h-5 w-5 shrink-0" />
              {!collapsed && <span>Usuários</span>}
            </Link>
          )}
        </nav>

        <div className="p-3 border-t border-sidebar-border">
          {!collapsed && (
            <div className="mb-2 px-2">
              <p className="text-xs text-sidebar-foreground/70 truncate">{profile?.full_name || profile?.email}</p>
              <p className="text-xs text-sidebar-foreground/50">{isAdmin ? 'Administrador' : 'Usuário'}</p>
            </div>
          )}
          <Button variant="ghost" size={collapsed ? "icon" : "default"} onClick={handleSignOut}
            className="w-full text-sidebar-foreground hover:bg-sidebar-accent">
            <LogOut className="h-4 w-4" />
            {!collapsed && <span className="ml-2">Sair</span>}
          </Button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="flex items-center gap-3 p-4 border-b bg-card lg:hidden">
          <Button variant="ghost" size="icon" onClick={() => setMobileOpen(true)}>
            <Menu className="h-5 w-5" />
          </Button>
          <h1 className="font-semibold text-foreground">PerfMax</h1>
        </header>
        <div className="flex-1 overflow-auto p-4 lg:p-6">
          {children}
        </div>
      </main>
    </div>
  );
}
