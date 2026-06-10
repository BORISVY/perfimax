// Single source of truth for modules/screens & permissions.
// Add new modules/screens here; they automatically show in the permissions dialog.

export interface ScreenDef {
  key: string;
  label: string;
  path: string;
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
    { key: 'geral', label: 'Estoque Geral', path: '/estoque-geral' },
    { key: 'entrada', label: 'Entrada', path: '/estoque-entrada' },
    { key: 'saida', label: 'Saída', path: '/estoque-saida' },
    { key: 'inventario', label: 'Inventário', path: '/estoque-inventario' },
    { key: 'relatorios', label: 'Relatórios de Estoque', path: '/estoque-relatorios' },
    { key: 'dashboard', label: 'Dashboard de Estoque', path: '/estoque-dashboard' },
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
    const s = m.screens.find(s => s.path === path);
    if (s) return { module: m, screen: s };
  }
  return null;
}
