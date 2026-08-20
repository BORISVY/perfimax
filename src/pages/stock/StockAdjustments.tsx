import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Save } from 'lucide-react';
import { colorLabel } from '@/lib/stockColors';
import { usePermissions } from '@/hooks/usePermissions';
import ProductPicker, { type PickedProduct } from '@/components/stock/ProductPicker';
import {
  ADJUST_REASONS, fetchProductsWithBalance, fmtDateTime, productLabel, MOV_LABEL,
  type ProductRow, type StockLocation,
} from '@/lib/stockApi';

export default function StockAdjustments() {
  const { can } = usePermissions();
  const canEdit = can('estoqueMod', 'ajustes', 'edit');
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [locations, setLocations] = useState<StockLocation[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [product, setProduct] = useState<Partial<PickedProduct>>({});
  const [direction, setDirection] = useState<'pos' | 'neg'>('pos');
  const [qty, setQty] = useState<number>(0);
  const [reason, setReason] = useState(ADJUST_REASONS[0]);
  const [notes, setNotes] = useState('');
  const [locId, setLocId] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const { products, locations } = await fetchProductsWithBalance();
    setProducts(products); setLocations(locations);
    const { data } = await supabase.from('stock_movements').select('*')
      .in('mov_type', ['ajuste_positivo', 'ajuste_negativo'])
      .order('created_at', { ascending: false }).limit(100);
    setHistory((data as any) || []);
  };
  useEffect(() => { load(); }, []);

  const prodMap = useMemo(() => new Map(products.map(p => [p.id, p])), [products]);
  const current = products.find(p => p.item_name === product.item_name
    && Number(p.size_meters) === Number(product.size_meters) && p.color === product.color);

  const submit = async () => {
    if (!current) { toast.error('Selecione um produto que já exista no estoque.'); return; }
    if (!qty || qty <= 0) { toast.error('Informe a quantidade.'); return; }
    setSaving(true);
    const { error } = await supabase.rpc('sp_adjust', {
      _product: current.id, _qty: direction === 'pos' ? qty : -qty,
      _reason: reason, _notes: notes, _location: locId || null,
    });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success('Ajuste registrado.');
    setQty(0); setNotes(''); load();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Ajustes de Estoque</h1>
        <p className="text-muted-foreground">Correções com motivo obrigatório e rastreamento</p>
      </div>

      {!canEdit && <Card><CardContent className="p-4 text-muted-foreground">Você não tem permissão para ajustar o estoque.</CardContent></Card>}

      {canEdit && (
        <Card>
          <CardHeader><CardTitle className="text-lg">Novo ajuste</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <ProductPicker value={product} onChange={setProduct} />
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="space-y-1"><Label>Tipo</Label>
                <Select value={direction} onValueChange={v => setDirection(v as any)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="pos">Ajuste positivo (entrada)</SelectItem><SelectItem value="neg">Ajuste negativo (baixa)</SelectItem></SelectContent>
                </Select>
              </div>
              <div className="space-y-1"><Label>Quantidade</Label><Input type="number" min={0} value={qty || ''} onChange={e => setQty(Number(e.target.value))} /></div>
              <div className="space-y-1"><Label>Saldo atual</Label>
                <div className="h-10 flex items-center px-3 rounded-md border text-sm font-semibold">{current ? current.balance : '—'}</div>
              </div>
              <div className="space-y-1"><Label>Localização</Label>
                <Select value={locId || '__none'} onValueChange={v => setLocId(v === '__none' ? '' : v)}>
                  <SelectTrigger><SelectValue placeholder="Sem localização" /></SelectTrigger>
                  <SelectContent><SelectItem value="__none">Sem localização</SelectItem>
                    {locations.filter(l => l.active).map(l => <SelectItem key={l.id} value={l.id}>{l.code}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1"><Label>Motivo *</Label>
                <Select value={reason} onValueChange={setReason}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{ADJUST_REASONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1 md:col-span-3"><Label>Observação</Label><Textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)} /></div>
            </div>
            <div className="flex justify-end"><Button onClick={submit} disabled={saving}><Save className="h-4 w-4 mr-1" />Registrar ajuste</Button></div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle className="text-lg">Ajustes realizados</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Tipo</TableHead><TableHead>Produto</TableHead>
              <TableHead className="text-right">Qtde</TableHead><TableHead className="text-right">Saldo</TableHead>
              <TableHead>Motivo</TableHead><TableHead>Usuário</TableHead></TableRow></TableHeader>
            <TableBody>
              {history.length === 0 && <TableRow><TableCell colSpan={7} className="text-center py-6 text-muted-foreground">Nenhum ajuste registrado.</TableCell></TableRow>}
              {history.map(m => {
                const p = prodMap.get(m.product_id);
                return (
                  <TableRow key={m.id} className={m.cancelled_at ? 'opacity-60 line-through' : ''}>
                    <TableCell className="text-xs">{fmtDateTime(m.created_at)}</TableCell>
                    <TableCell><Badge className={m.mov_type === 'ajuste_positivo' ? 'bg-blue-600 text-white' : 'bg-amber-600 text-white'}>{MOV_LABEL[m.mov_type]}</Badge></TableCell>
                    <TableCell>{p ? `${productLabel(p)} · ${colorLabel(p.color)}` : '—'}</TableCell>
                    <TableCell className="text-right">{m.quantity}</TableCell>
                    <TableCell className="text-right">{m.balance_after}</TableCell>
                    <TableCell className="text-xs">{m.reason}</TableCell>
                    <TableCell className="text-xs">{m.user_name}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
