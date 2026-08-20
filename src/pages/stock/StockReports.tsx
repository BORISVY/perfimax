import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { FileDown, FileSpreadsheet, Printer } from 'lucide-react';
import { PAINT_COLORS, colorLabel } from '@/lib/stockColors';
import {
  exportCsv, exportXlsx, fetchProductsWithBalance, fmtDate, fmtDateTime, docTypeLabel,
  MOV_LABEL, productLabel, type ProductRow,
} from '@/lib/stockApi';

type ReportType = 'estoque' | 'entradas' | 'saidas' | 'movimentacoes' | 'minimo' | 'inventario';

const TITLES: Record<ReportType, string> = {
  estoque: 'Estoque Atual', entradas: 'Entradas', saidas: 'Saídas',
  movimentacoes: 'Movimentações', minimo: 'Estoque Baixo / Sem Estoque', inventario: 'Inventário',
};

export default function StockReports() {
  const [type, setType] = useState<ReportType>('estoque');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [itemFilter, setItemFilter] = useState('');
  const [colorFilter, setColorFilter] = useState('');
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<(string | number)[][]>([]);
  const [docs, setDocs] = useState<any[]>([]);

  useEffect(() => {
    fetchProductsWithBalance().then(r => setProducts(r.products));
    supabase.from('stock_documents').select('*').then(({ data }) => setDocs((data as any) || []));
  }, []);

  const prodMap = useMemo(() => new Map(products.map(p => [p.id, p])), [products]);
  const docMap = useMemo(() => new Map(docs.map(d => [d.id, d])), [docs]);

  const matchProd = (p?: ProductRow) => {
    if (!p) return false;
    if (itemFilter && !p.item_name.toLowerCase().includes(itemFilter.toLowerCase())) return false;
    if (colorFilter && p.color !== colorFilter) return false;
    return true;
  };

  const generate = async () => {
    if (type === 'estoque' || type === 'minimo') {
      const list = products.filter(p => matchProd(p) && (type === 'estoque' ? true : p.status !== 'ok'));
      setHeaders(['Perfil', 'Comprimento', 'Cor', 'Quantidade', 'Pacotes', 'Mínimo', 'Situação']);
      setRows(list.map(p => [p.item_name, Number(p.size_meters).toFixed(2), colorLabel(p.color), p.balance,
        p.packagesCount, p.min_qty, p.status === 'ok' ? 'Em estoque' : p.status === 'baixo' ? 'Estoque baixo' : 'Sem estoque']));
      return;
    }
    if (type === 'inventario') {
      let q = supabase.from('stock_inventory_counts').select('*').order('created_at', { ascending: false });
      if (from) q = q.gte('created_at', from);
      if (to) q = q.lte('created_at', to + 'T23:59:59');
      const { data } = await q;
      const list = ((data as any) || []).filter((h: any) => matchProd(prodMap.get(h.product_id)));
      setHeaders(['Data', 'Produto', 'Cor', 'Esperado', 'Contado', 'Diferença', 'Motivo', 'Usuário']);
      setRows(list.map((h: any) => {
        const p = prodMap.get(h.product_id);
        return [fmtDateTime(h.created_at), p ? productLabel(p) : '—', p ? colorLabel(p.color) : '—',
          h.expected_qty, h.counted_qty, h.diff, h.reason, h.user_name];
      }));
      return;
    }
    let q = supabase.from('stock_movements').select('*').order('created_at', { ascending: false }).limit(5000);
    if (type === 'entradas') q = q.in('mov_type', ['entrada', 'ajuste_positivo']);
    if (type === 'saidas') q = q.in('mov_type', ['saida', 'ajuste_negativo']);
    if (from) q = q.gte('created_at', from);
    if (to) q = q.lte('created_at', to + 'T23:59:59');
    const { data } = await q;
    const list = ((data as any) || []).filter((m: any) => matchProd(prodMap.get(m.product_id)));
    setHeaders(['Data', 'Tipo', 'Produto', 'Cor', 'Quantidade', 'Saldo após', 'Documento', 'Usuário', 'Situação']);
    setRows(list.map((m: any) => {
      const p = prodMap.get(m.product_id);
      const d = m.document_id ? docMap.get(m.document_id) : null;
      return [fmtDateTime(m.created_at), MOV_LABEL[m.mov_type] || m.mov_type, p ? productLabel(p) : '—',
        p ? colorLabel(p.color) : '—', m.quantity, m.balance_after,
        d ? `${docTypeLabel(d.doc_type)} ${d.doc_number || ''}`.trim() : '—', m.user_name,
        m.cancelled_at ? 'Cancelada' : 'Ativa'];
    }));
  };

  useEffect(() => { if (products.length) generate(); /* eslint-disable-next-line */ }, [products, type]);

  const qtyIdx = headers.indexOf('Quantidade');
  const totalQty = qtyIdx >= 0 ? rows.reduce((s, r) => s + (Number(r[qtyIdx]) || 0), 0) : null;
  const fileName = `relatorio-${type}`;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex justify-between items-start print:hidden flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Relatórios de Estoque</h1>
          <p className="text-muted-foreground">Gere, exporte e imprima</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => exportCsv(fileName, headers, rows)}><FileDown className="h-4 w-4 mr-1" />CSV</Button>
          <Button variant="outline" onClick={() => exportXlsx(fileName, headers, rows)}><FileSpreadsheet className="h-4 w-4 mr-1" />Excel</Button>
          <Button onClick={() => window.print()}><Printer className="h-4 w-4 mr-1" />PDF / Imprimir</Button>
        </div>
      </div>

      <Card className="print:hidden">
        <CardHeader><CardTitle className="text-lg">Filtros</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
          <div className="space-y-1"><Label>Relatório</Label>
            <Select value={type} onValueChange={v => setType(v as ReportType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(TITLES).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1"><Label>Perfil (contém)</Label><Input value={itemFilter} onChange={e => setItemFilter(e.target.value)} /></div>
          <div className="space-y-1"><Label>Cor</Label>
            <Select value={colorFilter || '__all'} onValueChange={v => setColorFilter(v === '__all' ? '' : v)}>
              <SelectTrigger><SelectValue placeholder="Todas" /></SelectTrigger>
              <SelectContent><SelectItem value="__all">Todas</SelectItem>
                {PAINT_COLORS.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1"><Label>De</Label><Input type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
          <div className="space-y-1"><Label>Até</Label><Input type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
          <Button className="md:col-span-5 md:w-40" onClick={generate}>Gerar relatório</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-lg">{TITLES[type]} — {rows.length} registro(s)</CardTitle></CardHeader>
        <CardContent className="p-0 overflow-auto">
          <Table>
            <TableHeader><TableRow>{headers.map(h => <TableHead key={h} className={h === 'Quantidade' ? 'text-right' : ''}>{h}</TableHead>)}</TableRow></TableHeader>
            <TableBody>
              {rows.length === 0 && <TableRow><TableCell colSpan={headers.length || 1} className="text-center py-8 text-muted-foreground">Nenhum registro.</TableCell></TableRow>}
              {rows.map((r, i) => (
                <TableRow key={i}>
                  {r.map((c, j) => <TableCell key={j} className={headers[j] === 'Quantidade' ? 'text-right' : 'text-sm'}>{c}</TableCell>)}
                </TableRow>
              ))}
              {rows.length > 0 && totalQty != null && (
                <TableRow className="font-bold bg-muted/50">
                  {headers.map((h, j) => <TableCell key={j} className={h === 'Quantidade' ? 'text-right' : ''}>
                    {j === 0 ? 'TOTAL' : h === 'Quantidade' ? totalQty : ''}
                  </TableCell>)}
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
