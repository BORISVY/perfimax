import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Ban, Eye, FileDown, RefreshCw } from 'lucide-react';
import { colorLabel } from '@/lib/stockColors';
import { usePermissions } from '@/hooks/usePermissions';
import {
  exportCsv, fetchProductsWithBalance, fmtDateTime, MOV_LABEL, productLabel, docTypeLabel,
  type ProductRow,
} from '@/lib/stockApi';

const TYPE_CLS: Record<string, string> = {
  entrada: 'bg-green-600 text-white', saida: 'bg-destructive text-destructive-foreground',
  ajuste_positivo: 'bg-blue-600 text-white', ajuste_negativo: 'bg-amber-600 text-white',
  transferencia: 'bg-muted text-foreground', cancelamento: 'bg-zinc-700 text-white',
};

export default function StockMovements() {
  const { can } = usePermissions();
  const canCancel = can('estoqueMod', 'movimentacoes', 'edit');
  const [movs, setMovs] = useState<any[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [docs, setDocs] = useState<any[]>([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [type, setType] = useState('');
  const [prod, setProd] = useState('');
  const [userQ, setUserQ] = useState('');
  const [docQ, setDocQ] = useState('');
  const [page, setPage] = useState(1);
  const [cancelTarget, setCancelTarget] = useState<any | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [detail, setDetail] = useState<any | null>(null);
  const [detailRows, setDetailRows] = useState<any[]>([]);
  const PER = 30;

  const load = async () => {
    const { products } = await fetchProductsWithBalance();
    setProducts(products);
    const { data } = await supabase.from('stock_movements').select('*').order('created_at', { ascending: false }).limit(2000);
    setMovs((data as any) || []);
    const { data: d } = await supabase.from('stock_documents').select('*');
    setDocs((d as any) || []);
  };
  useEffect(() => { load(); }, []);

  const prodMap = useMemo(() => new Map(products.map(p => [p.id, p])), [products]);
  const docMap = useMemo(() => new Map(docs.map(d => [d.id, d])), [docs]);

  const filtered = movs.filter(m => {
    if (from && new Date(m.created_at) < new Date(from)) return false;
    if (to && new Date(m.created_at) > new Date(to + 'T23:59:59')) return false;
    if (type && m.mov_type !== type) return false;
    if (prod && m.product_id !== prod) return false;
    if (userQ && !(m.user_name || '').toLowerCase().includes(userQ.toLowerCase())) return false;
    if (docQ) {
      const d = m.document_id ? docMap.get(m.document_id) : null;
      if (!d || !`${d.doc_number} ${d.doc_series}`.toLowerCase().includes(docQ.toLowerCase())) return false;
    }
    return true;
  });
  const pages = Math.max(1, Math.ceil(filtered.length / PER));
  const paged = filtered.slice((page - 1) * PER, page * PER);
  useEffect(() => { setPage(1); }, [from, to, type, prod, userQ, docQ]);

  const openDetail = async (m: any) => {
    setDetail(m);
    if (m.document_id) {
      const { data } = await supabase.from('stock_movements').select('*').eq('document_id', m.document_id).order('created_at');
      setDetailRows((data as any) || []);
    } else setDetailRows([m]);
  };

  const doCancel = async () => {
    if (!cancelReason.trim()) { toast.error('Informe o motivo do cancelamento.'); return; }
    const { error } = await supabase.rpc('sp_cancel_movement', { _movement: cancelTarget.id, _reason: cancelReason });
    if (error) { toast.error(error.message); return; }
    toast.success('Movimentação cancelada e estornada.');
    setCancelTarget(null); setCancelReason(''); load();
  };

  const label = (id: string) => {
    const p = prodMap.get(id);
    return p ? `${productLabel(p)} · ${colorLabel(p.color)}` : '—';
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Movimentações</h1>
          <p className="text-muted-foreground">Histórico completo e rastreável do estoque</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={load}><RefreshCw className="h-4 w-4 mr-1" />Atualizar</Button>
          <Button variant="outline" onClick={() => exportCsv('movimentacoes',
            ['Data', 'Tipo', 'Produto', 'Qtde', 'Saldo antes', 'Saldo depois', 'Documento', 'Usuário', 'Motivo', 'Cancelada'],
            filtered.map(m => {
              const d = m.document_id ? docMap.get(m.document_id) : null;
              return [fmtDateTime(m.created_at), MOV_LABEL[m.mov_type] || m.mov_type, label(m.product_id), m.quantity,
                m.balance_before, m.balance_after, d ? `${docTypeLabel(d.doc_type)} ${d.doc_number}` : '—',
                m.user_name, m.reason || m.notes || '', m.cancelled_at ? 'Sim' : 'Não'];
            }))}>
            <FileDown className="h-4 w-4 mr-1" />Exportar
          </Button>
        </div>
      </div>

      <Card><CardContent className="pt-4 grid grid-cols-1 md:grid-cols-6 gap-3">
        <div className="space-y-1"><Label>De</Label><Input type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
        <div className="space-y-1"><Label>Até</Label><Input type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
        <div className="space-y-1"><Label>Tipo</Label>
          <Select value={type || '__all'} onValueChange={v => setType(v === '__all' ? '' : v)}>
            <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
            <SelectContent><SelectItem value="__all">Todos</SelectItem>
              {Object.entries(MOV_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1"><Label>Produto</Label>
          <Select value={prod || '__all'} onValueChange={v => setProd(v === '__all' ? '' : v)}>
            <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
            <SelectContent className="max-h-72"><SelectItem value="__all">Todos</SelectItem>
              {products.map(p => <SelectItem key={p.id} value={p.id}>{productLabel(p)} · {colorLabel(p.color)}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1"><Label>Documento</Label><Input value={docQ} onChange={e => setDocQ(e.target.value)} placeholder="Número" /></div>
        <div className="space-y-1"><Label>Usuário</Label><Input value={userQ} onChange={e => setUserQ(e.target.value)} /></div>
      </CardContent></Card>

      <Card><CardContent className="p-0">
        <Table>
          <TableHeader><TableRow>
            <TableHead>Data</TableHead><TableHead>Tipo</TableHead><TableHead>Produto</TableHead>
            <TableHead className="text-right">Qtde</TableHead><TableHead className="text-right">Antes</TableHead>
            <TableHead className="text-right">Depois</TableHead><TableHead>Documento</TableHead>
            <TableHead>Usuário</TableHead><TableHead></TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {paged.length === 0 && <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">Nenhuma movimentação encontrada.</TableCell></TableRow>}
            {paged.map(m => {
              const d = m.document_id ? docMap.get(m.document_id) : null;
              return (
                <TableRow key={m.id} className={m.cancelled_at ? 'opacity-60' : ''}>
                  <TableCell className="text-xs">{fmtDateTime(m.created_at)}</TableCell>
                  <TableCell><Badge className={TYPE_CLS[m.mov_type]}>{MOV_LABEL[m.mov_type] || m.mov_type}</Badge></TableCell>
                  <TableCell className="text-sm">{label(m.product_id)}</TableCell>
                  <TableCell className="text-right font-semibold">{m.quantity}</TableCell>
                  <TableCell className="text-right">{m.balance_before}</TableCell>
                  <TableCell className="text-right">{m.balance_after}</TableCell>
                  <TableCell className="text-xs">{d ? `${docTypeLabel(d.doc_type)} ${d.doc_number || ''}` : '—'}</TableCell>
                  <TableCell className="text-xs">{m.user_name}</TableCell>
                  <TableCell className="flex gap-1">
                    <Button variant="ghost" size="icon" onClick={() => openDetail(m)}><Eye className="h-4 w-4" /></Button>
                    {canCancel && !m.cancelled_at && m.mov_type !== 'cancelamento' && (
                      <Button variant="ghost" size="icon" onClick={() => setCancelTarget(m)}><Ban className="h-4 w-4 text-destructive" /></Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent></Card>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Anterior</Button>
          <span className="text-sm text-muted-foreground">Página {page} de {pages}</span>
          <Button variant="outline" size="sm" disabled={page === pages} onClick={() => setPage(p => p + 1)}>Próxima</Button>
        </div>
      )}

      <Dialog open={!!detail} onOpenChange={o => !o && setDetail(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader><DialogTitle>Documento / Movimentação</DialogTitle></DialogHeader>
          {detail && (
            <div className="space-y-3">
              {detail.document_id && docMap.get(detail.document_id) && (
                <div className="text-sm grid grid-cols-2 gap-2">
                  <div><span className="text-muted-foreground">Tipo: </span>{docTypeLabel(docMap.get(detail.document_id).doc_type)}</div>
                  <div><span className="text-muted-foreground">Número: </span>{docMap.get(detail.document_id).doc_number || '—'}</div>
                  <div><span className="text-muted-foreground">Parte: </span>{docMap.get(detail.document_id).party || '—'}</div>
                  <div><span className="text-muted-foreground">Observação: </span>{docMap.get(detail.document_id).notes || '—'}</div>
                </div>
              )}
              <Table>
                <TableHeader><TableRow><TableHead>Produto</TableHead><TableHead>Tipo</TableHead>
                  <TableHead className="text-right">Qtde</TableHead><TableHead className="text-right">Saldo</TableHead></TableRow></TableHeader>
                <TableBody>
                  {detailRows.map(r => (
                    <TableRow key={r.id} className={r.cancelled_at ? 'line-through opacity-60' : ''}>
                      <TableCell>{label(r.product_id)}</TableCell>
                      <TableCell>{MOV_LABEL[r.mov_type] || r.mov_type}</TableCell>
                      <TableCell className="text-right">{r.quantity}</TableCell>
                      <TableCell className="text-right">{r.balance_after}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!cancelTarget} onOpenChange={o => !o && setCancelTarget(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Cancelar movimentação</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">
            O efeito da movimentação será estornado e ficará registrado no histórico. A movimentação original não é apagada.
          </p>
          <div className="space-y-1"><Label>Motivo *</Label>
            <Input value={cancelReason} onChange={e => setCancelReason(e.target.value)} placeholder="Ex.: lançamento incorreto" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelTarget(null)}>Voltar</Button>
            <Button variant="destructive" onClick={doCancel}>Cancelar movimentação</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
