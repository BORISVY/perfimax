import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import {
  FileText, Package, BarChart3, Download, Settings, LogOut, Menu, X,
  ClipboardList, Users, ChevronLeft, ChevronRight, ListChecks, Recycle, FileSpreadsheet,
  ClipboardCheck, ChevronDown, Boxes, Layers, MapPin, Tag, ScanLine, ArrowDownUp
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type NavLeaf = { path: string; label: string; icon: any; adminOnly?: boolean };
type NavModule = { id: string; label: string; icon: any; adminOnly?: boolean; children: NavLeaf[] };

const modules: NavModule[] = [
  { id: 'itens', label: 'Itens', icon: Layers, children: [
    { path: '/cadastro', label: 'Cadastro de Itens', icon: Settings, adminOnly: true },
    { path: '/estoque', label: 'Resumo de Itens', icon: Package },
  ]},
  { id: 'notas', label: 'Notas Fiscais', icon: FileText, children: [
    { path: '/notas', label: 'Notas Fiscais', icon: FileText },
    { path: '/recebimentos', label: 'Recebimentos', icon: ClipboardList },
    { path: '/acompanhamento', label: 'Acompanhamento', icon: ListChecks },
  ]},
  { id: 'estoqueMod', label: 'Estoque (Em Desenvolvimento)', icon: Boxes, children: [
    { path: '/estoque-geral', label: 'Estoque Geral', icon: Boxes },
    { path: '/estoque-movimentacoes', label: 'Movimentações', icon: ArrowDownUp },
    { path: '/estoque-inventario', label: 'Inventário', icon: ScanLine },
    { path: '/estoque-etiquetas', label: 'Etiquetas', icon: Tag },
    { path: '/estoque-enderecos', label: 'Endereçamentos', icon: MapPin },
    { path: '/estoque-relatorios', label: 'Relatórios de Estoque', icon: Download },
  ]},
  { id: 'sucata', label: 'Sucata', icon: Recycle, children: [
    { path: '/sucata', label: 'Venda de Sucata', icon: Recycle },
  ]},
  { id: 'conferencia', label: 'Conferência', icon: ClipboardCheck, children: [
    { path: '/conferencia', label: 'Gerar Conferência', icon: ClipboardCheck },
  ]},
  { id: 'acompMod', label: 'Acompanhamento', icon: BarChart3, children: [
    { path: '/dashboard', label: 'Dashboard', icon: BarChart3 },
    { path: '/relatorios', label: 'Relatórios', icon: Download },
    { path: '/importacao', label: 'Importar / Exportar', icon: FileSpreadsheet },
  ]},
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { signOut, profile, isAdmin } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [open, setOpen] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('sidebar:open');
      if (saved) return JSON.parse(saved);
    } catch {}
    const init: Record<string, boolean> = {};
    modules.forEach(m => { init[m.id] = m.children.some(c => location.pathname === c.path); });
    return init;
  });

  useEffect(() => {
    // auto-open module containing current route
    setOpen(prev => {
      const next = { ...prev };
      modules.forEach(m => { if (m.children.some(c => c.path === location.pathname)) next[m.id] = true; });
      return next;
    });
  }, [location.pathname]);

  useEffect(() => { try { localStorage.setItem('sidebar:open', JSON.stringify(open)); } catch {} }, [open]);

  const toggle = (id: string) => setOpen(p => ({ ...p, [id]: !p[id] }));

  const handleSignOut = async () => { await signOut(); navigate('/login'); };

  const renderLeaf = (leaf: NavLeaf) => {
    if (leaf.adminOnly && !isAdmin) return null;
    const isActive = location.pathname === leaf.path;
    return (
      <Link key={leaf.path} to={leaf.path} onClick={() => setMobileOpen(false)}
        className={cn(
          "flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors",
          collapsed ? "justify-center" : "pl-9",
          isActive ? "bg-sidebar-primary text-sidebar-primary-foreground font-medium" : "text-sidebar-foreground hover:bg-sidebar-accent"
        )}>
        <leaf.icon className="h-4 w-4 shrink-0" />
        {!collapsed && <span>{leaf.label}</span>}
      </Link>
    );
  };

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
          {modules.map(mod => {
            const visibleChildren = mod.children.filter(c => !c.adminOnly || isAdmin);
            if (visibleChildren.length === 0) return null;
            const isOpen = open[mod.id];
            const hasActive = visibleChildren.some(c => c.path === location.pathname);
            return (
              <div key={mod.id}>
                <button onClick={() => collapsed ? setCollapsed(false) : toggle(mod.id)}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-semibold transition-colors",
                    hasActive ? "text-sidebar-primary" : "text-sidebar-foreground hover:bg-sidebar-accent"
                  )}>
                  <mod.icon className="h-5 w-5 shrink-0" />
                  {!collapsed && (
                    <>
                      <span className="flex-1 text-left">{mod.label}</span>
                      <ChevronDown className={cn("h-4 w-4 transition-transform", isOpen ? "" : "-rotate-90")} />
                    </>
                  )}
                </button>
                {(isOpen || collapsed) && (
                  <div className={cn("space-y-0.5 mt-0.5", !collapsed && "ml-1")}>
                    {visibleChildren.map(renderLeaf)}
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
          <Button variant="ghost" size={collapsed ? "icon" : "default"} onClick={handleSignOut}
            className="w-full text-sidebar-foreground hover:bg-sidebar-accent">
            <LogOut className="h-4 w-4" />
            {!collapsed && <span className="ml-2">Sair</span>}
          </Button>
        </div>
      </aside>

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
