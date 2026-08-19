import { supabase } from '@/integrations/supabase/client';

export interface StockLocation { id: string; code: string; description: string; active: boolean; }
export interface StockProduct {
  id: string; catalog_item_id: string | null; item_name: string; size_meters: number;
  color: string; unit: string; min_qty: number; last_movement_at: string | null;
}
export interface StockPackage {
  id: string; package_code: string; product_id: string; initial_qty: number; current_qty: number;
  location_id: string | null; entry_document_id: string | null; entry_date: string; notes: string; status: string;
}
export interface StockDocument {
  id: string; kind: string; doc_type: string; doc_number: string; doc_series: string;
  doc_date: string | null; movement_date: string; party: string; responsible: string;
  notes: string; status: string; user_name: string; created_at: string;
}
export interface StockMovement {
  id: string; mov_type: string; product_id: string; quantity: number; document_id: string | null;
  party: string; balance_before: number; balance_after: number; reason: string; notes: string;
  user_name: string; cancelled_at: string | null; cancels_movement_id: string | null; created_at: string;
}

export interface ProductRow extends StockProduct {
  balance: number;
  packagesCount: number;
  locations: string[];
  status: 'sem' | 'baixo' | 'ok';
}

export const DOC_TYPES_IN = [
  { value: 'nota_fiscal', label: 'Nota Fiscal' },
  { value: 'pedido', label: 'Pedido' },
  { value: 'transferencia', label: 'Transferência' },
  { value: 'devolucao', label: 'Devolução' },
  { value: 'producao', label: 'Produção' },
  { value: 'outros', label: 'Outros' },
];
export const DOC_TYPES_OUT = [
  { value: 'nota_fiscal', label: 'Nota Fiscal' },
  { value: 'pedido', label: 'Pedido' },
  { value: 'transferencia', label: 'Transferência' },
  { value: 'consumo', label: 'Consumo Interno' },
  { value: 'perda', label: 'Perda / Avaria' },
  { value: 'outros', label: 'Outros' },
];
export const ADJUST_REASONS = [
  'Inventário físico', 'Perda', 'Avaria', 'Erro de lançamento', 'Diferença de contagem', 'Outros',
];

export const MOV_LABEL: Record<string, string> = {
  entrada: 'Entrada', saida: 'Saída', ajuste_positivo: 'Ajuste +', ajuste_negativo: 'Ajuste −',
  transferencia: 'Transferência', cancelamento: 'Cancelamento',
};
export const PKG_STATUS_LABEL: Record<string, string> = {
  disponivel: 'Disponível', parcial: 'Parcial', zerado: 'Zerado', cancelado: 'Cancelado',
};

export const docTypeLabel = (v: string) =>
  [...DOC_TYPES_IN, ...DOC_TYPES_OUT].find(d => d.value === v)?.label || v || '—';

export async function fetchLocations(): Promise<StockLocation[]> {
  const { data } = await supabase.from('stock_locations').select('*').order('code');
  return (data as any) || [];
}

export async function fetchProductsWithBalance(): Promise<{ products: ProductRow[]; packages: StockPackage[]; locations: StockLocation[] }> {
  const [{ data: prods }, { data: pkgs }, locations] = await Promise.all([
    supabase.from('stock_products').select('*').order('item_name'),
    supabase.from('stock_packages').select('*').neq('status', 'cancelado'),
    fetchLocations(),
  ]);
  const locMap = new Map(locations.map(l => [l.id, l.code]));
  const packages = ((pkgs as any) || []) as StockPackage[];
  const products = (((prods as any) || []) as StockProduct[]).map(p => {
    const mine = packages.filter(k => k.product_id === p.id && k.current_qty > 0);
    const balance = mine.reduce((s, k) => s + k.current_qty, 0);
    const locs = Array.from(new Set(mine.map(k => (k.location_id && locMap.get(k.location_id)) || '—')));
    const status: ProductRow['status'] = balance <= 0 ? 'sem' : (p.min_qty > 0 && balance <= p.min_qty ? 'baixo' : 'ok');
    return { ...p, balance, packagesCount: mine.length, locations: locs, status };
  });
  return { products, packages, locations };
}

export function productLabel(p: { item_name: string; size_meters: number }) {
  return `${p.item_name} — ${Number(p.size_meters).toFixed(2)}m`;
}

export function exportCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const csv = [headers, ...rows]
    .map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';'))
    .join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${filename}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export async function exportXlsx(filename: string, headers: string[], rows: (string | number)[][]) {
  const XLSX = await import('xlsx');
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Dados');
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

export const fmtDate = (v?: string | null) => v ? new Date(v).toLocaleDateString('pt-BR') : '—';
export const fmtDateTime = (v?: string | null) => v ? new Date(v).toLocaleString('pt-BR') : '—';
