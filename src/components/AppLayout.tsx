import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { usePermissions } from '@/hooks/usePermissions';
import { MODULES } from '@/lib/permissions';
import {
  FileText, Package, BarChart3, Download, Settings, LogOut, Menu, X,
  ClipboardList, Users, ChevronLeft, ChevronRight, ListChecks, Recycle, FileSpreadsheet,
  ClipboardCheck, ChevronDown, Boxes, Layers, ScanLine, ArrowDownUp, ArrowUp, ArrowDown, ShoppingCart, Sun, Moon
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useTheme } from '@/hooks/useTheme';

// Icons per screen path
const SCREEN_ICONS: Record<string, any> = {
  '/cadastro': Settings, '/estoque': Package,
  '/notas': FileText, '/recebimentos': ClipboardList, '/acompanhamento': ListChecks,
  '/estoque-dashboard': BarChart3, '/estoque-geral': Boxes, '/estoque-entrada': ArrowDown,
  '/estoque-saida': ArrowUp, '/estoque-pacotes': Package, '/estoque-movimentacoes': ArrowDownUp,
  '/estoque-inventario': ScanLine, '/estoque-ajustes': Settings, '/estoque-relatorios': Download,
  '/estoque-config': Settings,
  '/compras/solicitacoes': ClipboardList, '/compras/fornecedores': ShoppingCart, '/compras/config': Settings,
  '/compras/cotacoes': FileSpreadsheet, '/compras/mapa': BarChart3,
  '/sucata': Recycle, '/conferencia': ClipboardCheck,
  '/dashboard': BarChart3, '/relatorios': Download, '/importacao': FileSpreadsheet,
};

const MODULE_ICONS: Record<string, any> = {
  itens: Layers, notas: FileText, estoqueMod: Boxes, compras: ShoppingCart, sucata: Recycle, conferencia: ClipboardCheck, acompMod: BarChart3,
};
const MODULE_LABEL_OVERRIDE: Record<string, string> = {
  estoqueMod: 'Estoque (Em Desenvolvimento)',
};



export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { theme, toggleTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { signOut, profile, isAdmin } = useAuth();
  const { can } = usePermissions();
  const location = useLocation();
  const navigate = useNavigate();

  const [open, setOpen] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('sidebar:open');
      if (saved) return JSON.parse(saved);
    } catch {}
    const init: Record<string, boolean> = {};
    MODULES.forEach(m => { init[m.key] = m.screens.some(c => location.pathname === c.path); });
    return init;
  });

  useEffect(() => {
    setOpen(prev => {
      const next = { ...prev };
      MODULES.forEach(m => { if (m.screens.some(c => c.path === location.pathname)) next[m.key] = true; });
      return next;
    });
  }, [location.pathname]);

  useEffect(() => { try { localStorage.setItem('sidebar:open', JSON.stringify(open)); } catch {} }, [open]);

  const toggle = (id: string) => setOpen(p => ({ ...p, [id]: !p[id] }));
  const handleSignOut = async () => { await signOut(); navigate('/login'); };

  return (
    <div className="flex h-screen overflow-hidden">
      {mobileOpen && <div className="fixed inset-0 z-40 bg-foreground/20 lg:hidden" onClick={() => setMobileOpen(false)} />}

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
          {MODULES.map(mod => {
            const visible = mod.screens.filter(s => !s.hidden && can(mod.key, s.key, 'view'));
            if (visible.length === 0) return null;
            const ModIcon = MODULE_ICONS[mod.key] || Boxes;
            const isOpen = open[mod.key];
            const hasActive = visible.some(c => c.path === location.pathname);
            const label = MODULE_LABEL_OVERRIDE[mod.key] || mod.label;
            return (
              <div key={mod.key}>
                <button onClick={() => collapsed ? setCollapsed(false) : toggle(mod.key)}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-semibold transition-colors",
                    hasActive ? "text-sidebar-primary" : "text-sidebar-foreground hover:bg-sidebar-accent"
                  )}>
                  <ModIcon className="h-5 w-5 shrink-0" />
                  {!collapsed && (<><span className="flex-1 text-left">{label}</span><ChevronDown className={cn("h-4 w-4 transition-transform", isOpen ? "" : "-rotate-90")} /></>)}
                </button>
                {(isOpen || collapsed) && (
                  <div className={cn("space-y-0.5 mt-0.5", !collapsed && "ml-1")}>
                    {visible.map(leaf => {
                      const Icon = SCREEN_ICONS[leaf.path] || Boxes;
                      const isActive = location.pathname === leaf.path;
                      return (
                        <Link key={leaf.path} to={leaf.path} onClick={() => setMobileOpen(false)}
                          className={cn(
                            "flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors",
                            collapsed ? "justify-center" : "pl-9",
                            isActive ? "bg-sidebar-primary text-sidebar-primary-foreground font-medium" : "text-sidebar-foreground hover:bg-sidebar-accent"
                          )}>
                          <Icon className="h-4 w-4 shrink-0" />
                          {!collapsed && <span>{leaf.label}</span>}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {isAdmin && (
            <Link to="/usuarios" onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-semibold transition-colors mt-2",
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
          <Button variant="ghost" size={collapsed ? "icon" : "default"} onClick={toggleTheme}
            title={theme === 'dark' ? 'Modo claro' : 'Modo escuro'}
            className="w-full mb-2 text-sidebar-foreground hover:bg-sidebar-accent">
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {!collapsed && (theme === 'dark' ? ' Modo claro' : ' Modo escuro')}
          </Button>
          <Button variant="ghost" size={collapsed ? "icon" : "default"} onClick={handleSignOut}
            className="w-full text-sidebar-foreground hover:bg-sidebar-accent">
            <LogOut className="h-4 w-4" />
            {!collapsed && <span className="ml-2">Sair</span>}
          </Button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="flex items-center gap-3 p-4 border-b bg-card lg:hidden">
          <Button variant="ghost" size="icon" onClick={() => setMobileOpen(true)}><Menu className="h-5 w-5" /></Button>
          <h1 className="font-semibold text-foreground">PerfMax</h1>
          <Button variant="ghost" size="icon" onClick={toggleTheme} className="ml-auto"
            title={theme === 'dark' ? 'Modo claro' : 'Modo escuro'}>
            {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>
        </header>
        <div className="flex-1 overflow-auto p-4 lg:p-6">{children}</div>
      </main>
    </div>
  );
}
