// Single source of truth for modules/screens & permissions.
// Add new modules/screens here; they automatically show in the permissions dialog.

export interface ScreenDef {
  key: string;
  label: string;
  path: string;
  hidden?: boolean; // permissão sem tela própria no menu
}

export interface ModuleDef {
  key: string;
  label: string;
  screens: ScreenDef[];
}

export const MODULES: ModuleDef[] = [
  { key: 'itens', label: 'Itens', screens: [
    { key: 'cadastro', label: 'Cadastro de Itens', path: '/cadastro' },
    { key: 'resumo', label: 'Resumo de Itens', path: '/estoque' },
  ]},
  { key: 'notas', label: 'Notas Fiscais', screens: [
    { key: 'notas', label: 'Notas Fiscais', path: '/notas' },
    { key: 'recebimentos', label: 'Recebimentos', path: '/recebimentos' },
    { key: 'acompanhamento', label: 'Acompanhamento', path: '/acompanhamento' },
  ]},
  { key: 'estoqueMod', label: 'Estoque', screens: [
    { key: 'dashboard', label: 'Dashboard de Estoque', path: '/estoque-dashboard' },
    { key: 'geral', label: 'Estoque Atual', path: '/estoque-geral' },
    { key: 'entrada', label: 'Entradas', path: '/estoque-entrada' },
    { key: 'saida', label: 'Saídas', path: '/estoque-saida' },
    { key: 'pacotes', label: 'Pacotes', path: '/estoque-pacotes' },
    { key: 'movimentacoes', label: 'Movimentações', path: '/estoque-movimentacoes' },
    { key: 'inventario', label: 'Inventário', path: '/estoque-inventario' },
    { key: 'ajustes', label: 'Ajustes', path: '/estoque-ajustes' },
    { key: 'relatorios', label: 'Relatórios de Estoque', path: '/estoque-relatorios' },
    { key: 'config', label: 'Configurações de Estoque', path: '/estoque-config' },
  ]},

  { key: 'compras', label: 'Compras', screens: [
    { key: 'solicitacoes', label: 'Solicitações de Compra', path: '/compras/solicitacoes' },
    { key: 'cotacoes', label: 'Cotações', path: '/compras/cotacoes' },
    { key: 'mapa', label: 'Mapa de Cotações', path: '/compras/mapa' },
    { key: 'fornecedores', label: 'Fornecedores', path: '/compras/fornecedores' },
    { key: 'config', label: 'Configurações de Compras', path: '/compras/config' },
    { key: 'financeiro', label: 'Dados financeiros do fornecedor', path: '', hidden: true },
  ]},

  { key: 'sucata', label: 'Sucata', screens: [
    { key: 'venda', label: 'Venda de Sucata', path: '/sucata' },
  ]},

  { key: 'conferencia', label: 'Conferência', screens: [
    { key: 'gerar', label: 'Gerar Conferência', path: '/conferencia' },
  ]},
  { key: 'acompMod', label: 'Acompanhamento', screens: [
    { key: 'dashboard', label: 'Dashboard', path: '/dashboard' },
    { key: 'relatorios', label: 'Relatórios', path: '/relatorios' },
    { key: 'importacao', label: 'Importar / Exportar', path: '/importacao' },
  ]},
];

export type PermLevel = 'view' | 'edit';

// Map a route path back to module/screen
export function findScreen(path: string): { module: ModuleDef; screen: ScreenDef } | null {
  for (const m of MODULES) {
    const s = m.screens.find(s => s.path && s.path === path);
    if (s) return { module: m, screen: s };
  }
  return null;
}
